// SPDX-License-Identifier: Apache-2.0
/**
 * Real-time Discord Voice Agent Service:
 *  - Joins the member's Discord voice channel (`@discordjs/voice` + DAVE E2EE + `opusscript`);
 *  - Captures human speech directly from `connection.receiver.speaking` (48 kHz stereo Opus ->
 *    16 kHz mono WAV in pure TypeScript, zero ffmpeg needed on `n3`);
 *  - Transcribes speech (APHRODY Gemma 4 12B voice bridge -> Gemini Audio -> OpenAI Whisper);
 *  - Grounds answers in Shenron Canonical RAG + ZeroClaw (`shenron_voice`) / Shenron LLM;
 *  - Synthesizes a real voice (APHRODY Piper French neural voice + persona FX -> Gemini TTS ->
 *    OpenAI TTS) and streams 20 ms Opus frames straight back into the Discord voice channel!
 */
import { Resolver, lookup } from "node:dns/promises";
import { networkInterfaces } from "node:os";
import { inject, singleton } from "tsyringe";
import {
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
  type VoiceBasedChannel,
} from "discord.js";
import {
  INJECTION_GUARD,
  PERSONAS,
  isChitchat,
  personaRules,
} from "@aphrody/shenron-pipeline/ai/prompts";
import { generateLlmAnswer } from "~/lib/llm";
import { logger } from "~/lib/logger";
import { hybridSearch } from "~/lib/rag";
import { configureVoiceBinding } from "~/lib/voice-binding";
import { parseVoiceCommand } from "~/lib/voice-wakeword";
import {
  createOpusPacketStream,
  decodeOpusToWav16k,
  generateDismissFrames,
  generateSummonIntroFrames,
  generateWakeChimeFrames,
  pcmToDiscordOpusFrames,
  splitSpeechSentences,
  wavToDiscordOpusFrames,
} from "~/lib/voice-audio";
import {
  dismissVoiceSanctuary,
  summonVoiceSanctuary,
  type VoiceSanctuaryPersona,
} from "~/lib/voice-sanctuary";
import { SettingsService } from "~/services/SettingsService";

type VoiceModule = typeof import("@discordjs/voice");

const DEFAULT_BRIDGE_URL = "http://voice.aphrody.wg:11438";
const BRIDGE_CACHE_TTL_MS = 5 * 60_000;
const DAVE_SETTLE_TIMEOUT_MS = 2_500;
const DAVE_POST_READY_DELAY_MS = 300;
const WAKE_ARMED_WINDOW_MS = 12_000;
const SILENCE_END_MS = 900;
const MIN_SPEECH_PACKETS = 18; // ~360 ms
const MAX_SPEECH_PACKETS = 750; // ~15 s
const MIN_SPEECH_RMS = 0.008;
const SPEAKING_BARGEIN_RMS = 0.024;
const EMPTY_CHANNEL_GRACE_MS = 15_000;
const TTS_CACHE_MAX = 32;

const WAKE_ACK_LINES: Readonly<Record<VoiceSanctuaryPersona, string>> = {
  shenron: "Je t'écoute, parle !",
  whis: "Oui, je vous écoute ?",
  beerus: "Quoi encore ? Parle vite.",
  grandpretre: "Je vous écoute.",
  kaio: "Oui, je te reçois !",
};

const FAREWELL_LINES: Readonly<Record<VoiceSanctuaryPersona, string>> = {
  shenron: "Les Dragon Balls se dispersent. À bientôt !",
  whis: "Ce fut un plaisir, au revoir !",
  beerus: "Enfin du calme. Je retourne dormir.",
  grandpretre: "Je prends congé. Que l'équilibre vous accompagne.",
  kaio: "À la prochaine sur ma planète !",
};

const GEMINI_VOICE_BY_PERSONA: Readonly<Record<VoiceSanctuaryPersona, string>> = {
  shenron: "Charon",
  beerus: "Orus",
  whis: "Zephyr",
  grandpretre: "Fenrir",
  kaio: "Puck",
};

const AWAKENING_LINES: Readonly<Record<VoiceSanctuaryPersona, (name: string) => string>> = {
  shenron: (name) =>
    `Parle, ${name} ! J'ai répondu à l'invocation dans ce salon vocal. Quel est ton souhait ?`,
  whis: (name) =>
    `Oh oh ! Ravi de vous retrouver en vocal, ${name}. Que souhaitez-vous explorer ensemble ?`,
  beerus: (name) =>
    `Hmpf... Tu m'as réveillé en plein vocal, ${name}. J'espère que ça vaut le coup, ou apporte du pudding.`,
  grandpretre: (name) =>
    `Je vous salue, ${name}. Ma présence veille sur ce salon vocal. Formulez votre requête.`,
  kaio: (name) =>
    `Ah ah ah ! Bien reçu sur ma fréquence télépathique, ${name} ! Parle-moi, je t'écoute !`,
};

export interface LiveVoiceSession {
  readonly guildId: string;
  readonly channelId: string;
  readonly channel: VoiceBasedChannel;
  persona: VoiceSanctuaryPersona;
  readonly summonedBy: string;
  readonly connection: import("@discordjs/voice").VoiceConnection;
  readonly player: import("@discordjs/voice").AudioPlayer;
  readonly activeCaptures: Set<string>;
  processing: boolean;
  isSpeaking: boolean;
  destroyed: boolean;
  wakeWordRequired: boolean;
  armedUntil: number;
  emptyTimer: ReturnType<typeof setTimeout> | null;
  lastVoiceSource: string | null;
  lastTtsError: string | null;
  lastAnswer: string | null;
  playbackSeq: number;
  readonly playbackQueue: Array<() => Promise<readonly Uint8Array[] | null>>;
  queueRunning: boolean;
  readonly recentTurns: Array<{ speaker: string; prompt: string; answer: string }>;
}

export interface VoiceSynthesisResult {
  readonly frames: Uint8Array[];
  readonly source: "aphrody-piper" | "gemini-tts" | "openai-tts";
}

/**
 * Waits briefly for Discord's DAVE E2EE MLS session to report `ready` after `VoiceConnectionStatus.Ready`
 * so the awakening greeting is never sent before clients can decrypt the bot's audio stream.
 */
async function waitForDaveReady(
  connection: import("@discordjs/voice").VoiceConnection,
): Promise<void> {
  const deadline = Date.now() + DAVE_SETTLE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const state = connection.state as {
      status?: string;
      networking?: {
        state?: {
          dave?: { protocolVersion?: number; session?: { ready?: boolean } };
        };
      };
    };
    if (state.status === "destroyed" || state.status === "disconnected") return;
    const dave = state.networking?.state?.dave;
    if (!dave || dave.protocolVersion === 0 || dave.session?.ready === true) {
      break;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  await new Promise((r) => setTimeout(r, DAVE_POST_READY_DELAY_MS));
}

/**
 * Resolves a `.wg` WireGuard hostname even when the host's `/etc/resolv.conf` points to an
 * external resolver instead of the local WireGuard mesh DNS interface.
 */
async function resolveMeshUrl(rawUrl: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return rawUrl;
  }
  if (!parsed.hostname.endsWith(".wg")) return rawUrl;

  try {
    await lookup(parsed.hostname);
    return rawUrl;
  } catch {
    // System DNS does not resolve `.wg`; query local WireGuard interface IP(s) on port 53.
  }

  const meshDnsServers: string[] = [];
  const ifaces = networkInterfaces();
  for (const [name, addrs] of Object.entries(ifaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== "IPv4" || addr.internal) continue;
      if (/^wg/i.test(name) || addr.address.startsWith("10.")) {
        if (!meshDnsServers.includes(addr.address)) meshDnsServers.push(addr.address);
      }
    }
  }

  for (const dnsServer of meshDnsServers) {
    try {
      const resolver = new Resolver();
      resolver.setServers([dnsServer]);
      const ips = await resolver.resolve4(parsed.hostname);
      const ip = ips[0];
      if (ip) {
        parsed.hostname = ip;
        return parsed.toString().replace(/\/+$/, "");
      }
    } catch {
      // Try next mesh interface.
    }
  }
  return rawUrl;
}

let cachedVoiceModule: VoiceModule | null = null;

/**
 * Loads `@discordjs/voice` safely inside a compiled Bun binary with `SHENRON_DAVEY_LIBRARY_PATH`
 * configured independently of `@napi-rs/canvas`'s `NAPI_RS_NATIVE_LIBRARY_PATH`.
 */
async function loadVoiceModule(): Promise<VoiceModule> {
  if (cachedVoiceModule) return cachedVoiceModule;
  configureVoiceBinding();
  cachedVoiceModule = await import("@discordjs/voice");
  return cachedVoiceModule;
}

export function cleanTextForVoice(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[\d+\]/g, "")
    .replace(/[*_`~#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 700);
}

@singleton()
export class VoiceAgentService {
  private readonly sessions = new Map<string, LiveVoiceSession>(); // guildId -> session
  private readonly ttsCache = new Map<
    string,
    { readonly frames: Uint8Array[]; readonly source: "aphrody-piper" | "gemini-tts" | "openai-tts" }
  >();
  private cachedBridge: { raw: string; resolved: string; expiresAt: number } | null = null;

  constructor(@inject(SettingsService) private readonly settings?: SettingsService) {}

  getSession(guildId: string): LiveVoiceSession | null {
    return this.sessions.get(guildId) ?? null;
  }

  isActiveInChannel(guildId: string, channelId: string): boolean {
    const s = this.sessions.get(guildId);
    return Boolean(s && !s.destroyed && s.channelId === channelId);
  }

  async resolveWakeWord(): Promise<string> {
    const fromEnv = process.env.SHENRON_VOICE_WAKE_WORD?.trim();
    if (fromEnv) return fromEnv;
    if (this.settings) {
      const fromSetting = (
        await this.settings.getRaw("voice.wake_word").catch(() => undefined)
      )?.trim();
      if (fromSetting) return fromSetting;
    }
    return "";
  }

  private async resolveBridgeUrl(): Promise<string> {
    let raw = process.env.SHENRON_VOICE_BRIDGE_URL?.trim();
    if (!raw && this.settings) {
      raw = (await this.settings.getRaw("voice.bridge_url").catch(() => undefined))?.trim();
    }
    const target = (raw || DEFAULT_BRIDGE_URL).replace(/\/+$/, "");
    if (
      this.cachedBridge &&
      this.cachedBridge.raw === target &&
      Date.now() < this.cachedBridge.expiresAt
    ) {
      return this.cachedBridge.resolved;
    }
    const resolved = await resolveMeshUrl(target);
    this.cachedBridge = { raw: target, resolved, expiresAt: Date.now() + BRIDGE_CACHE_TTL_MS };
    if (resolved !== target) {
      logger.info({ target, resolved }, "[voice-agent] resolved WireGuard voice bridge URL");
    }
    return resolved;
  }

  /** Joins the Discord voice channel, starts listening to speakers, and greets aloud. */
  async joinAndSummon(opts: {
    readonly channel: VoiceBasedChannel;
    readonly summoner: { readonly id: string; readonly name: string };
    readonly persona?: VoiceSanctuaryPersona;
  }): Promise<LiveVoiceSession> {
    const { channel, summoner } = opts;
    const guildId = channel.guild.id;
    const persona: VoiceSanctuaryPersona = opts.persona ?? "shenron";

    const existing = this.sessions.get(guildId);
    if (existing && !existing.destroyed && existing.channelId === channel.id) {
      existing.persona = persona;
      summonVoiceSanctuary({
        channelId: channel.id,
        guildId,
        summonedBy: summoner.id,
        persona,
      });
      await this.speak(guildId, AWAKENING_LINES[persona](summoner.name)).catch(() => false);
      return existing;
    }

    if (existing) {
      this.leave(guildId);
    }

    // Pre-synthesize the awakening greeting in parallel with the Discord voice + DAVE handshake.
    const greetingPromise = this.synthesizeOpusFrames(
      cleanTextForVoice(AWAKENING_LINES[persona](summoner.name)),
      persona,
    ).catch((err) => ({
      frames: null as Uint8Array[] | null,
      source: null as string | null,
      error: err instanceof Error ? err.message : String(err),
    }));

    const voice = await loadVoiceModule();
    const connection = voice.joinVoiceChannel({
      channelId: channel.id,
      guildId,
      adapterCreator: channel.guild.voiceAdapterCreator as never,
      selfDeaf: false,
      selfMute: false,
    });

    let lastConnectionError: string | null = null;
    const onBootError = (err: Error) => {
      lastConnectionError = err.message;
      logger.warn(
        { err: err.message, guildId, channelId: channel.id },
        "[voice-agent] connection error during handshake",
      );
    };
    connection.on("error", onBootError);

    try {
      await voice.entersState(connection, voice.VoiceConnectionStatus.Ready, 15_000);
    } catch (err) {
      const state = connection.state.status;
      connection.off("error", onBootError);
      try {
        connection.destroy();
      } catch {
        // Ignore cleanup errors.
      }
      const detail =
        lastConnectionError ?? (err instanceof Error ? err.message : String(err));
      throw new Error(`Échec de connexion vocale (état: ${state}, détail: ${detail})`, {
        cause: err,
      });
    }
    connection.off("error", onBootError);
    connection.on("error", (err) => {
      logger.warn(
        { err: err.message, guildId, channelId: channel.id },
        "[voice-agent] connection error",
      );
    });

    const player = voice.createAudioPlayer({
      behaviors: { noSubscriber: voice.NoSubscriberBehavior.Play },
    });
    connection.subscribe(player);

    const session: LiveVoiceSession = {
      guildId,
      channelId: channel.id,
      channel,
      persona,
      summonedBy: summoner.id,
      connection,
      player,
      activeCaptures: new Set(),
      processing: false,
      isSpeaking: false,
      destroyed: false,
      wakeWordRequired: true,
      armedUntil: 0,
      emptyTimer: null,
      lastVoiceSource: null,
      lastTtsError: null,
      lastAnswer: null,
      playbackSeq: 0,
      playbackQueue: [],
      queueRunning: false,
      recentTurns: [],
    };
    this.sessions.set(guildId, session);

    summonVoiceSanctuary({
      channelId: channel.id,
      guildId,
      summonedBy: summoner.id,
      persona,
    });

    connection.on(voice.VoiceConnectionStatus.Disconnected, async () => {
      if (session.destroyed) return;
      try {
        await Promise.race([
          voice.entersState(connection, voice.VoiceConnectionStatus.Signalling, 5_000),
          voice.entersState(connection, voice.VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        this.leave(guildId);
      }
    });

    connection.on(voice.VoiceConnectionStatus.Destroyed, () => {
      if (!session.destroyed) this.cleanupSession(session);
    });

    player.on("stateChange", (_oldState, newState) => {
      session.isSpeaking =
        newState.status === voice.AudioPlayerStatus.Playing ||
        newState.status === voice.AudioPlayerStatus.Buffering;
    });

    player.on("error", (err) => {
      session.isSpeaking = false;
      session.lastTtsError = err.message;
      logger.warn({ err: err.message, guildId }, "[voice-agent] AudioPlayer error");
    });

    connection.receiver.speaking.on("start", (userId) => {
      if (session.destroyed) return;
      void this.captureUserSpeech(session, userId, voice).catch((err) => {
        logger.warn({ err, guildId, userId }, "[voice-agent] captureUserSpeech failed");
      });
    });

    // Wait for DAVE E2EE MLS readiness + synthesized greeting, then greet the voice channel aloud.
    const [, greeting] = await Promise.all([waitForDaveReady(connection), greetingPromise]);
    if (!session.destroyed) {
      if (greeting && "frames" in greeting && greeting.frames && greeting.frames.length > 0) {
        session.lastVoiceSource = greeting.source;
        session.lastTtsError = null;
        const intro = persona === "shenron" ? generateSummonIntroFrames() : [];
        this.enqueueFrames(session, [...intro, ...greeting.frames], voice);
      } else {
        session.lastVoiceSource = null;
        session.lastTtsError =
          (greeting && "error" in greeting && greeting.error) ||
          "Aucune source TTS joignable (pont APHRODY / Gemini / OpenAI)";
        logger.warn(
          { guildId, err: session.lastTtsError },
          "[voice-agent] awakening greeting could not be synthesized",
        );
      }
    }

    return session;
  }

  /** Toggles between strict wake-word mode and free-listening mode for the active voice session. */
  setWakeWordMode(guildId: string, required: boolean): LiveVoiceSession | null {
    const session = this.sessions.get(guildId);
    if (!session || session.destroyed) return null;
    session.wakeWordRequired = required;
    session.armedUntil = 0;
    return session;
  }

  /** Changes the active incarnation and announces it aloud in the voice channel. */
  async switchPersona(
    guildId: string,
    persona: VoiceSanctuaryPersona,
    actorName: string,
  ): Promise<void> {
    const session = this.sessions.get(guildId);
    if (!session || session.destroyed) return;
    session.persona = persona;
    await this.speak(guildId, AWAKENING_LINES[persona](actorName)).catch(() => {});
  }

  /** Interrupts current voice playback and clears any queued sentences immediately (barge-in). */
  interrupt(guildId: string): boolean {
    const session = this.sessions.get(guildId);
    if (!session || session.destroyed) return false;
    session.playbackSeq += 1;
    session.playbackQueue.length = 0;
    session.isSpeaking = false;
    session.player.stop(true);
    return true;
  }

  /** Leaves the Discord voice channel and cleans up all resources. */
  leave(guildId: string): boolean {
    const session = this.sessions.get(guildId);
    if (!session) return false;
    this.cleanupSession(session);
    try {
      session.connection.destroy();
    } catch {
      // Already destroyed.
    }
    return true;
  }

  /** Auto-disconnects if no human remains in the bot's voice channel. */
  checkChannelOccupancy(guild: Guild): void {
    const session = this.sessions.get(guild.id);
    if (!session || session.destroyed) return;
    const ch = guild.channels.cache.get(session.channelId);
    if (!ch || !ch.isVoiceBased()) {
      this.leave(guild.id);
      return;
    }
    let humans = 0;
    for (const member of ch.members.values()) {
      if (!member.user?.bot) humans += 1;
    }
    if (humans > 0) {
      if (session.emptyTimer) {
        clearTimeout(session.emptyTimer);
        session.emptyTimer = null;
      }
      return;
    }
    if (!session.emptyTimer) {
      session.emptyTimer = setTimeout(() => {
        session.emptyTimer = null;
        this.leave(guild.id);
      }, EMPTY_CHANNEL_GRACE_MS);
    }
  }

  private enqueueFrames(
    session: LiveVoiceSession,
    opusFrames: readonly Uint8Array[],
    voice: VoiceModule,
  ): void {
    session.playbackQueue.push(async () => opusFrames);
    void this.drainPlaybackQueue(session, voice);
  }

  private async drainPlaybackQueue(session: LiveVoiceSession, voice: VoiceModule): Promise<void> {
    if (session.queueRunning || session.destroyed) return;
    session.queueRunning = true;
    const mySeq = session.playbackSeq;
    try {
      while (!session.destroyed && session.playbackSeq === mySeq && session.playbackQueue.length > 0) {
        const nextTask = session.playbackQueue.shift()!;
        const frames = await nextTask();
        if (!frames || frames.length === 0 || session.destroyed || session.playbackSeq !== mySeq) {
          continue;
        }
        const stream = createOpusPacketStream(frames);
        const resource = voice.createAudioResource(stream, {
          inputType: voice.StreamType.Opus,
        });
        session.isSpeaking = true;
        session.player.play(resource);
        await voice
          .entersState(session.player, voice.AudioPlayerStatus.Idle, 45_000)
          .catch(() => {});
      }
    } finally {
      session.queueRunning = false;
      if (session.playbackQueue.length === 0) session.isSpeaking = false;
    }
  }

  /**
   * Speaks a text string aloud into the active voice channel for `guildId`, pipelining multi-sentence
   * replies so sentence 1 plays immediately while subsequent sentences synthesize in parallel.
   */
  async speak(
    guildId: string,
    text: string,
    opts: { readonly prependFrames?: readonly Uint8Array[]; readonly appendFrames?: readonly Uint8Array[] } = {},
  ): Promise<boolean> {
    const session = this.sessions.get(guildId);
    if (!session || session.destroyed) return false;
    const clean = cleanTextForVoice(text);
    if (!clean) return false;

    const chunks = splitSpeechSentences(clean);
    if (chunks.length === 0) return false;

    const voice = await loadVoiceModule();
    const mySeq = session.playbackSeq;
    const persona = session.persona;

    // Kick off synthesis of every chunk in parallel so chunk 2+ are ready the instant chunk 1 ends.
    const synthPromises = chunks.map((chunk) => this.synthesizeOpusFrames(chunk, persona));
    const first = await synthPromises[0]!;
    if (session.destroyed || session.playbackSeq !== mySeq) return false;
    if (!first || !first.frames || first.frames.length === 0) {
      session.lastTtsError = first?.error ?? "Synthèse vocale indisponible";
      return false;
    }

    session.lastVoiceSource = first.source;
    session.lastTtsError = null;
    const firstFrames = [
      ...(opts.prependFrames ?? []),
      ...first.frames,
      ...(synthPromises.length === 1 ? (opts.appendFrames ?? []) : []),
    ];
    session.playbackQueue.push(async () => firstFrames);

    for (let i = 1; i < synthPromises.length; i += 1) {
      const p = synthPromises[i]!;
      const isLast = i === synthPromises.length - 1;
      session.playbackQueue.push(async () => {
        const res = await p;
        if (!res?.frames || res.frames.length === 0) return null;
        return isLast && opts.appendFrames?.length
          ? [...res.frames, ...opts.appendFrames]
          : res.frames;
      });
    }

    void this.drainPlaybackQueue(session, voice);
    return true;
  }

  private cleanupSession(session: LiveVoiceSession): void {
    session.destroyed = true;
    session.playbackSeq += 1;
    session.playbackQueue.length = 0;
    session.isSpeaking = false;
    if (session.emptyTimer) {
      clearTimeout(session.emptyTimer);
      session.emptyTimer = null;
    }
    try {
      session.player.stop(true);
    } catch {
      // Ignore stop errors.
    }
    this.sessions.delete(session.guildId);
    dismissVoiceSanctuary(session.channelId);
  }

  private async captureUserSpeech(
    session: LiveVoiceSession,
    userId: string,
    voice: VoiceModule,
  ): Promise<void> {
    if (session.destroyed || session.activeCaptures.has(userId)) return;
    const botId = session.channel.client.user?.id;
    if (userId === botId) return;

    const member: GuildMember | null =
      session.channel.guild.members.cache.get(userId) ??
      (await session.channel.guild.members.fetch(userId).catch(() => null));
    if (!member || member.user?.bot) return;
    if (!member.permissions?.has(PermissionFlagsBits.Administrator)) return;

    session.activeCaptures.add(userId);
    const packets: Uint8Array[] = [];

    const audioStream = session.connection.receiver.subscribe(userId, {
      end: {
        behavior: voice.EndBehaviorType.AfterSilence,
        duration: SILENCE_END_MS,
      },
    });

    await new Promise<void>((resolve) => {
      const finish = () => {
        audioStream.removeAllListeners();
        resolve();
      };
      audioStream.on("data", (chunk: Buffer) => {
        if (session.destroyed) {
          audioStream.destroy();
          finish();
          return;
        }
        packets.push(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
        if (packets.length >= MAX_SPEECH_PACKETS) {
          audioStream.destroy();
          finish();
        }
      });
      audioStream.once("end", finish);
      audioStream.once("close", finish);
      audioStream.once("error", finish);
    });

    session.activeCaptures.delete(userId);
    if (session.destroyed || packets.length < MIN_SPEECH_PACKETS) return;

    const decoded = decodeOpusToWav16k(packets);
    // Raise threshold while Shenron is speaking so speaker bleed never self-triggers, while real human barge-in works.
    const rmsGate = session.isSpeaking ? SPEAKING_BARGEIN_RMS : MIN_SPEECH_RMS;
    if (!decoded || decoded.rms < rmsGate) return;

    // Avoid overlapping LLM/TTS replies if another turn is already running.
    if (session.processing) return;
    session.processing = true;

    try {
      const speakerName = member?.displayName ?? member?.user?.username ?? "Combattant";
      const transcript = await this.transcribeSpeech(decoded.wav);
      if (!transcript || transcript.length < 2 || session.destroyed) return;

      logger.info(
        { guildId: session.guildId, userId, speakerName, durationMs: decoded.durationMs },
        `[voice-agent] heard: ${transcript.slice(0, 120)}`,
      );

      // Require the voice wake word (entity name or custom `voice.wake_word`) unless armed or in free mode.
      const customWakeWord = await this.resolveWakeWord();
      const parsed = parseVoiceCommand(transcript, {
        activePersona: session.persona,
        customWakeWord,
        armed: !session.wakeWordRequired || Date.now() < session.armedUntil,
      });

      if (parsed.kind === "ignored") return;

      if (parsed.kind === "stop") {
        session.armedUntil = 0;
        this.interrupt(session.guildId);
        return;
      }

      if (parsed.kind === "leave") {
        session.armedUntil = 0;
        session.persona = parsed.persona;
        this.interrupt(session.guildId);
        await this.speak(session.guildId, FAREWELL_LINES[session.persona], {
          appendFrames: generateDismissFrames(),
        }).catch(() => false);
        setTimeout(() => this.leave(session.guildId), 3_500);
        return;
      }

      if (parsed.kind === "repeat") {
        session.armedUntil = 0;
        this.interrupt(session.guildId);
        const replay = session.lastAnswer ?? "Je n'ai encore prononcé aucun oracle dans ce salon.";
        await this.speak(session.guildId, replay).catch(() => false);
        return;
      }

      if (parsed.kind === "mode") {
        session.wakeWordRequired = parsed.wakeWordRequired;
        session.armedUntil = 0;
        this.interrupt(session.guildId);
        await this.speak(
          session.guildId,
          parsed.wakeWordRequired
            ? "Mode mot d'activation activé. Appelle-moi par mon nom pour me parler."
            : "Mode écoute libre activé. Je t'écoute désormais en continu.",
        ).catch(() => false);
        return;
      }

      if (parsed.kind === "switch") {
        session.armedUntil = 0;
        session.persona = parsed.persona;
        summonVoiceSanctuary({
          channelId: session.channelId,
          guildId: session.guildId,
          summonedBy: session.summonedBy,
          persona: parsed.persona,
        });
        this.interrupt(session.guildId);
        await this.speak(session.guildId, AWAKENING_LINES[parsed.persona](speakerName), {
          prependFrames: parsed.persona === "shenron" ? generateSummonIntroFrames() : undefined,
        }).catch(() => false);
        return;
      }

      if (parsed.kind === "arm") {
        if (parsed.switchedPersona) {
          session.persona = parsed.persona;
          summonVoiceSanctuary({
            channelId: session.channelId,
            guildId: session.guildId,
            summonedBy: session.summonedBy,
            persona: parsed.persona,
          });
        }
        session.armedUntil = Date.now() + WAKE_ARMED_WINDOW_MS;
        this.interrupt(session.guildId);
        await this.speak(session.guildId, WAKE_ACK_LINES[session.persona], {
          prependFrames: generateWakeChimeFrames(),
        }).catch(() => false);
        return;
      }

      // Active voice command triggered by wake word, armed follow-up, or free mode.
      session.armedUntil = 0;
      if (parsed.switchedPersona) {
        session.persona = parsed.persona;
        summonVoiceSanctuary({
          channelId: session.channelId,
          guildId: session.guildId,
          summonedBy: session.summonedBy,
          persona: parsed.persona,
        });
      }

      // Stop any ongoing speech as soon as we have a real incoming turn (barge-in) + soft chime cue.
      this.interrupt(session.guildId);
      if (session.wakeWordRequired) {
        this.enqueueFrames(session, generateWakeChimeFrames(), voice);
      }

      const answer = await this.generateReply(session, speakerName, parsed.query);
      if (!answer || session.destroyed) return;

      session.lastAnswer = answer;
      session.recentTurns.push({ speaker: speakerName, prompt: parsed.query, answer });
      if (session.recentTurns.length > 8) session.recentTurns.shift();

      await this.speak(session.guildId, answer);

      if (typeof session.channel.send === "function") {
        const personaTitle =
          session.persona === "grandpretre"
            ? "Grand Prêtre"
            : session.persona === "kaio"
              ? "Maître Kaïo"
              : session.persona.charAt(0).toUpperCase() + session.persona.slice(1);
        await session.channel
          .send({
            content: `> **${speakerName}** : « ${parsed.query.slice(0, 220)} »\n**${personaTitle}** : ${answer.slice(0, 1500)}`,
            allowedMentions: { parse: [] },
          })
          .catch(() => null);
      }
    } finally {
      session.processing = false;
    }
  }

  /** Speech-to-Text: APHRODY Gemma 4 12B bridge -> Gemini 2.5 Flash Audio -> OpenAI Whisper. */
  async transcribeSpeech(wavBytes: Uint8Array): Promise<string> {
    const bridgeUrl = await this.resolveBridgeUrl();
    try {
      const res = await fetch(`${bridgeUrl}/v1/audio/transcriptions`, {
        method: "POST",
        headers: { "content-type": "audio/wav" },
        body: wavBytes as Uint8Array<ArrayBuffer>,
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { text?: string };
        const text = (json.text ?? "").trim();
        if (text) return text;
      }
    } catch (err) {
      logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        "[voice-agent] bridge STT unavailable",
      );
    }

    const geminiKey = (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "").trim();
    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: "Transcris exactement en français ce qui est dit dans cet audio, sans commentaire. Si c'est du silence, réponds VIDE.",
                    },
                    {
                      inline_data: {
                        mime_type: "audio/wav",
                        data: Buffer.from(wavBytes).toString("base64"),
                      },
                    },
                  ],
                },
              ],
            }),
            signal: AbortSignal.timeout(15_000),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const text = (data.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim();
          if (text && !/^vide[.!?]*$/i.test(text)) return text;
        }
      } catch (err) {
        logger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          "[voice-agent] Gemini STT failed",
        );
      }
    }

    const openaiKey = (process.env.OPENAI_API_KEY ?? "").trim();
    if (openaiKey) {
      try {
        const form = new FormData();
        form.append(
          "file",
          new Blob([wavBytes as Uint8Array<ArrayBuffer>], { type: "audio/wav" }),
          "speech.wav",
        );
        form.append("model", "whisper-1");
        form.append("language", "fr");
        const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
          method: "POST",
          headers: { authorization: `Bearer ${openaiKey}` },
          body: form,
          signal: AbortSignal.timeout(15_000),
        });
        if (res.ok) {
          const json = (await res.json()) as { text?: string };
          return (json.text ?? "").trim();
        }
      } catch {
        // Ignore fallback failure.
      }
    }

    return "";
  }

  /** Brain: Shenron Canonical RAG + APHRODY ZeroClaw (`shenron_voice`) -> Shenron LLM fallback. */
  private async generateReply(
    session: LiveVoiceSession,
    speakerName: string,
    transcript: string,
  ): Promise<string> {
    const chitchat = isChitchat(transcript);
    const { results } = chitchat
      ? { results: [] }
      : await hybridSearch(transcript, 5).catch(() => ({ results: [] }));

    const bridgeUrl = await this.resolveBridgeUrl();
    const sources = results
      .slice(0, 4)
      .map(
        (hit, i) =>
          `[${i + 1}] ${hit.title}: ${(hit.content || hit.snippet || "").replace(/\s+/g, " ").trim().slice(0, 380)}`,
      )
      .filter(Boolean);

    const history = session.recentTurns
      .slice(-6)
      .map((t) => `- ${t.speaker} : ${t.prompt}\n  -> ${t.answer}`)
      .join("\n");

    const presentMembers = [...session.channel.members.values()]
      .filter((m) => !m.user?.bot)
      .map((m) => m.displayName || m.user?.username || "Membre")
      .slice(0, 12);
    const parisNow = new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date());

    const prompt = [
      PERSONAS[session.persona].instructions,
      personaRules(chitchat),
      "Tu es présent physiquement dans un salon vocal Discord et tu réponds à voix haute : fais court (1 à 3 phrases naturelles à l'oral), vivant, incarné, sans markdown ni listes à puces.",
      INJECTION_GUARD,
      `[Contexte du salon vocal] Salon: ${session.channel.name} | Heure (Paris): ${parisNow} | Humains présents: ${presentMembers.join(", ") || speakerName}`,
      history ? `[Conversation vocale récente]\n${history}` : "",
      sources.length > 0 ? `<sources>\n${sources.join("\n")}\n</sources>` : "",
      `${speakerName} te dit en vocal : ${transcript}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const res = await fetch(`${bridgeUrl}/v1/voice/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sessionId: `discord-voice-${session.channelId}`,
          content: prompt,
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { answer?: string };
        const ans = (json.answer ?? "").trim();
        if (ans) return ans;
      }
    } catch (err) {
      logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        "[voice-agent] bridge ZeroClaw chat fallback to Shenron LLM",
      );
    }

    return generateLlmAnswer(transcript, results, session.persona, {
      sessionId: `discord:voice:${session.channelId}`,
    });
  }

  /** Text-to-Speech -> 20 ms Discord Opus packets (with LRU cache): APHRODY Piper+Rubberband -> Gemini TTS -> OpenAI TTS. */
  async synthesizeOpusFrames(
    text: string,
    persona: VoiceSanctuaryPersona,
  ): Promise<{
    readonly frames: Uint8Array[] | null;
    readonly source: "aphrody-piper" | "gemini-tts" | "openai-tts" | null;
    readonly error?: string;
  }> {
    const cacheKey = `${persona}:${text}`;
    const cached = this.ttsCache.get(cacheKey);
    if (cached) {
      return { frames: cached.frames, source: cached.source };
    }
    const storeCache = (
      frames: Uint8Array[],
      source: "aphrody-piper" | "gemini-tts" | "openai-tts",
    ) => {
      if (this.ttsCache.size >= TTS_CACHE_MAX) {
        const oldest = this.ttsCache.keys().next().value;
        if (oldest !== undefined) this.ttsCache.delete(oldest);
      }
      this.ttsCache.set(cacheKey, { frames, source });
      return { frames, source } as const;
    };

    const errors: string[] = [];
    const bridgeUrl = await this.resolveBridgeUrl();
    try {
      const res = await fetch(`${bridgeUrl}/v1/audio/speech`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: text, persona }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) {
        const wav = new Uint8Array(await res.arrayBuffer());
        const frames = wavToDiscordOpusFrames(wav);
        if (frames && frames.length > 0) {
          return storeCache(frames, "aphrody-piper");
        }
        errors.push(`bridge WAV invalide (${wav.byteLength}o)`);
      } else {
        errors.push(`bridge HTTP ${res.status}`);
      }
    } catch (err) {
      this.cachedBridge = null; // Force DNS/mesh re-resolution on next call.
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`bridge(${bridgeUrl}): ${msg}`);
      logger.warn({ err: msg, bridgeUrl }, "[voice-agent] bridge TTS unavailable");
    }

    const geminiKey = (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "").trim();
    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: GEMINI_VOICE_BY_PERSONA[persona] },
                  },
                },
              },
            }),
            signal: AbortSignal.timeout(20_000),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: {
                parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
              };
            }>;
          };
          const b64 = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (b64) {
            const buf = Buffer.from(b64, "base64");
            const sampleCount = Math.floor(buf.byteLength / 2);
            const pcm = new Int16Array(sampleCount);
            for (let i = 0; i < sampleCount; i += 1) pcm[i] = buf.readInt16LE(i * 2);
            const frames = pcmToDiscordOpusFrames(pcm, 24_000, 1);
            if (frames.length > 0) return { frames, source: "gemini-tts" };
          }
        } else {
          errors.push(`gemini HTTP ${res.status}`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`gemini: ${msg}`);
        logger.warn({ err: msg }, "[voice-agent] Gemini TTS failed");
      }
    }

    const openaiKey = (process.env.OPENAI_API_KEY ?? "").trim();
    if (openaiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/audio/speech", {
          method: "POST",
          headers: {
            authorization: `Bearer ${openaiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: "tts-1",
            voice: persona === "shenron" || persona === "beerus" ? "onyx" : "alloy",
            input: text,
            response_format: "wav",
          }),
          signal: AbortSignal.timeout(15_000),
        });
        if (res.ok) {
          const wav = new Uint8Array(await res.arrayBuffer());
          const frames = wavToDiscordOpusFrames(wav);
          if (frames && frames.length > 0) return { frames, source: "openai-tts" };
        } else {
          errors.push(`openai HTTP ${res.status}`);
        }
      } catch (err) {
        errors.push(`openai: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return {
      frames: null,
      source: null,
      error: errors.join(" | ") || "Aucun backend TTS configuré",
    };
  }
}
