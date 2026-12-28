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
import { existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { inject, singleton } from "tsyringe";
import type { Guild, GuildMember, VoiceBasedChannel } from "discord.js";
import { isCompiledBinary } from "@aphrody/shenron-discord-kit";
import {
  INJECTION_GUARD,
  PERSONAS,
  isChitchat,
  personaRules,
} from "@aphrody/shenron-pipeline/ai/prompts";
import { generateLlmAnswer } from "~/lib/llm";
import { logger } from "~/lib/logger";
import { hybridSearch } from "~/lib/rag";
import {
  createOpusPacketStream,
  decodeOpusToWav16k,
  pcmToDiscordOpusFrames,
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
const SILENCE_END_MS = 900;
const MIN_SPEECH_PACKETS = 18; // ~360 ms
const MAX_SPEECH_PACKETS = 750; // ~15 s
const MIN_SPEECH_RMS = 0.008;
const EMPTY_CHANNEL_GRACE_MS = 15_000;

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
  destroyed: boolean;
  emptyTimer: ReturnType<typeof setTimeout> | null;
  readonly recentTurns: Array<{ speaker: string; prompt: string; answer: string }>;
}

let cachedVoiceModule: VoiceModule | null = null;

/**
 * Loads `@discordjs/voice` safely inside a compiled Bun binary without colliding with
 * `@napi-rs/canvas`'s `NAPI_RS_NATIVE_LIBRARY_PATH` environment variable.
 */
async function loadVoiceModule(): Promise<VoiceModule> {
  if (cachedVoiceModule) return cachedVoiceModule;
  const previousNapiPath = process.env.NAPI_RS_NATIVE_LIBRARY_PATH;
  let swapped = false;
  if (isCompiledBinary()) {
    const target =
      process.platform === "win32"
        ? `win32-${process.arch}-msvc`
        : process.platform === "linux"
          ? `linux-${process.arch}-gnu`
          : null;
    if (target) {
      const candidates = [dirname(process.execPath)];
      try {
        const realDir = dirname(realpathSync(process.execPath));
        if (!candidates.includes(realDir)) candidates.push(realDir);
      } catch {
        // Ignore realpath failure on virtual paths.
      }
      const daveyPath = candidates
        .map((dir) => join(dir, `davey.${target}.node`))
        .find((path) => existsSync(path));
      if (daveyPath) {
        process.env.NAPI_RS_NATIVE_LIBRARY_PATH = daveyPath;
        swapped = true;
      }
    }
  }
  try {
    cachedVoiceModule = await import("@discordjs/voice");
    return cachedVoiceModule;
  } finally {
    if (swapped) {
      if (previousNapiPath === undefined) delete process.env.NAPI_RS_NATIVE_LIBRARY_PATH;
      else process.env.NAPI_RS_NATIVE_LIBRARY_PATH = previousNapiPath;
    }
  }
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

  constructor(@inject(SettingsService) private readonly settings?: SettingsService) {}

  getSession(guildId: string): LiveVoiceSession | null {
    return this.sessions.get(guildId) ?? null;
  }

  isActiveInChannel(guildId: string, channelId: string): boolean {
    const s = this.sessions.get(guildId);
    return Boolean(s && !s.destroyed && s.channelId === channelId);
  }

  private async resolveBridgeUrl(): Promise<string> {
    const fromEnv = process.env.SHENRON_VOICE_BRIDGE_URL?.trim();
    if (fromEnv) return fromEnv.replace(/\/+$/, "");
    if (this.settings) {
      const fromSetting = (
        await this.settings.getRaw("voice.bridge_url").catch(() => undefined)
      )?.trim();
      if (fromSetting) return fromSetting.replace(/\/+$/, "");
    }
    return DEFAULT_BRIDGE_URL;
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
      void this.speak(guildId, AWAKENING_LINES[persona](summoner.name)).catch(() => {});
      return existing;
    }

    if (existing) {
      this.leave(guildId);
    }

    const voice = await loadVoiceModule();
    const connection = voice.joinVoiceChannel({
      channelId: channel.id,
      guildId,
      adapterCreator: channel.guild.voiceAdapterCreator as never,
      selfDeaf: false,
      selfMute: false,
    });

    try {
      await voice.entersState(connection, voice.VoiceConnectionStatus.Ready, 12_000);
    } catch (err) {
      try {
        connection.destroy();
      } catch {
        // Ignore cleanup errors.
      }
      throw new Error(
        `Impossible de rejoindre le salon vocal (${err instanceof Error ? err.message : String(err)})`,
        { cause: err },
      );
    }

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
      destroyed: false,
      emptyTimer: null,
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

    player.on("error", (err) => {
      logger.warn({ err: err.message, guildId }, "[voice-agent] AudioPlayer error");
    });

    connection.receiver.speaking.on("start", (userId) => {
      if (session.destroyed) return;
      void this.captureUserSpeech(session, userId, voice).catch((err) => {
        logger.warn({ err, guildId, userId }, "[voice-agent] captureUserSpeech failed");
      });
    });

    // Greet the voice channel aloud immediately upon arrival.
    void this.speak(guildId, AWAKENING_LINES[persona](summoner.name)).catch((err) => {
      logger.warn({ err, guildId }, "[voice-agent] awakening greeting speech failed");
    });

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

  /** Interrupts current voice playback immediately (barge-in). */
  interrupt(guildId: string): boolean {
    const session = this.sessions.get(guildId);
    if (!session || session.destroyed) return false;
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

  /** Speaks a text string aloud into the active voice channel for `guildId`. */
  async speak(guildId: string, text: string): Promise<boolean> {
    const session = this.sessions.get(guildId);
    if (!session || session.destroyed) return false;
    const clean = cleanTextForVoice(text);
    if (!clean) return false;

    const opusFrames = await this.synthesizeOpusFrames(clean, session.persona);
    if (!opusFrames || opusFrames.length === 0 || session.destroyed) return false;

    const voice = await loadVoiceModule();
    const stream = createOpusPacketStream(opusFrames);
    const resource = voice.createAudioResource(stream, {
      inputType: voice.StreamType.Opus,
    });
    session.player.play(resource);
    return true;
  }

  private cleanupSession(session: LiveVoiceSession): void {
    session.destroyed = true;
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
    if (member?.user?.bot) return;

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
    if (!decoded || decoded.rms < MIN_SPEECH_RMS) return;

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

      // Stop any ongoing speech as soon as we have a real incoming turn (barge-in).
      session.player.stop(true);

      const answer = await this.generateReply(session, speakerName, transcript);
      if (!answer || session.destroyed) return;

      session.recentTurns.push({ speaker: speakerName, prompt: transcript, answer });
      if (session.recentTurns.length > 6) session.recentTurns.shift();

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
            content: `> **${speakerName}** : « ${transcript.slice(0, 220)} »\n**${personaTitle}** : ${answer.slice(0, 1500)}`,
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
      .slice(-4)
      .map((t) => `- ${t.speaker} : ${t.prompt}\n  -> ${t.answer}`)
      .join("\n");

    const prompt = [
      PERSONAS[session.persona].instructions,
      personaRules(chitchat),
      "Tu es présent physiquement dans un salon vocal Discord et tu réponds à voix haute : fais court (1 à 3 phrases naturelles à l'oral), vivant, incarné, sans markdown.",
      INJECTION_GUARD,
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

  /** Text-to-Speech -> 20 ms Discord Opus packets: APHRODY Piper bridge -> Gemini TTS -> OpenAI TTS. */
  async synthesizeOpusFrames(
    text: string,
    persona: VoiceSanctuaryPersona,
  ): Promise<Uint8Array[] | null> {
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
        if (frames && frames.length > 0) return frames;
      }
    } catch (err) {
      logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        "[voice-agent] bridge TTS unavailable",
      );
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
            return pcmToDiscordOpusFrames(pcm, 24_000, 1);
          }
        }
      } catch (err) {
        logger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          "[voice-agent] Gemini TTS failed",
        );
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
          return wavToDiscordOpusFrames(wav);
        }
      } catch {
        // Ignore fallback failure.
      }
    }

    return null;
  }
}
