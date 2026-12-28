// SPDX-License-Identifier: Apache-2.0
import "./setup";
import { describe, expect, test } from "bun:test";
import { ChannelType, OverwriteType, PermissionFlagsBits } from "discord.js";
import { RACE_ROLE_IDS, RACES } from "@aphrody/shenron-config/races";
import { BackendClient } from "~/lib/backend-client";
import { CronRegistry } from "~/lib/cron-registry";
import { env } from "~/lib/env";
import { VocalCommands } from "~/commands/vocal/Vocal";
import { VoiceXPEvent } from "~/events/VoiceXP";
import {
  decodeOpusToWav16k,
  encodeWavPcm16,
  generateDismissFrames,
  generateSummonIntroFrames,
  generateWakeChimeFrames,
  parseWavPcm,
  splitSpeechSentences,
  wavToDiscordOpusFrames,
} from "~/lib/voice-audio";
import { smokeVoice } from "~/lib/voice-binding";
import { parseVoiceCommand } from "~/lib/voice-wakeword";
import { activeVoiceSanctuaries, getActiveVoiceSanctuary } from "~/lib/voice-sanctuary";
import {
  DEFAULT_ENMA_ROLE_ID,
  VocalTempoService,
  buildVocalControlPanel,
  extractChannelIndex,
  formatTempoChannelName,
  pickLowestChannelIndex,
} from "~/services/VocalTempoService";
import {
  RaidTracker,
  SpamTracker,
  detectMassMention,
  detectScamLink,
  isGhostPing,
} from "~/events/AutoModShield";
import {
  KARIN_FLOORS,
  computeGravityOverloadRisk,
  computeGravityReward,
  computeTowerStats,
  renderGravityCard,
  renderKarinTowerCard,
} from "~/lib/level-games";
import { renderWelcomeCard } from "~/lib/welcome-card";
import { renderPollBar } from "~/commands/utility/ServerUtilities";
import { TICKET_BANNER_URL, buildTicketPanelMessage } from "~/commands/ticket/Ticket";
import { activeGravity } from "~/commands/games/LevelGames";
import {
  RPG_MAX_ENERGY,
  RPG_RELICS,
  RPG_ZONES,
  computeRefreshedEnergy,
  computeRpgCombatStats,
  emptyRpgGlobalState,
  getUnlockedZones,
  grantRpgXp,
  pickEventForZone,
  renderRpgBattleCard,
  renderRpgHubCard,
} from "~/lib/rpg-engine";

describe("Vocal Tempo v2 — naming, Enma isolation, and de-facto images", () => {
  test("never puts creator username in channel name and picks lowest free #N", async () => {
    const backend = BackendClient.withOptions({ transport: "direct", databaseUrl: "" });
    const vts = new VocalTempoService(backend);

    let createdPayload: Record<string, unknown> | undefined;
    const guild = {
      id: env.GUILD_ID,
      members: { me: { id: "bot-1" } },
      client: { user: { id: "bot-1" } },
      channels: {
        cache: new Map([
          ["existing-1", { id: "existing-1", name: "🔊・Vocal #1" }],
          ["existing-3", { id: "existing-3", name: "🐉・Sanctuaire #3" }],
        ]),
        fetch: async () => null,
        create: async (opts: Record<string, unknown>) => {
          createdPayload = opts;
          return {
            id: "tempo-new",
            name: String(opts.name),
            type: ChannelType.GuildVoice,
            delete: async () => {},
          };
        },
      },
    };
    await backend.rpc("vocalTempo.create", { channelId: "existing-1", ownerId: "u-a" });
    await backend.rpc("vocalTempo.create", { channelId: "existing-3", ownerId: "u-b" });

    const owner = {
      id: "owner-weird",
      displayName: "xX_TrollPseudo999_Xx",
      user: { username: "trolluser123", bot: false },
    };

    await vts.createFor(guild as never, owner as never, undefined);

    const name = String(createdPayload?.name ?? "");
    expect(name).toBe("🔊・Vocal #2");
    expect(name.toLowerCase()).not.toContain("troll");
    expect(name.toLowerCase()).not.toContain("pseudo");

    const overwrites = createdPayload?.permissionOverwrites as Array<{
      id: string;
      type: number;
      allow?: bigint | bigint[];
      deny?: bigint | bigint[];
    }>;
    const byId = new Map(overwrites.map((o) => [o.id, o]));

    // @everyone gets AttachFiles + EmbedLinks de facto
    const everyone = byId.get(env.GUILD_ID);
    expect(everyone).toBeDefined();
    const evAllow = typeof everyone?.allow === "bigint" ? everyone.allow : 0n;
    expect((evAllow & PermissionFlagsBits.AttachFiles) !== 0n).toBe(true);
    expect((evAllow & PermissionFlagsBits.EmbedLinks) !== 0n).toBe(true);

    // Jugé par Enma role is denied ViewChannel + Connect + SendMessages
    const enma = byId.get(DEFAULT_ENMA_ROLE_ID);
    expect(enma).toBeDefined();
    expect(enma?.type).toBe(OverwriteType.Role);
    const enmaDeny = typeof enma?.deny === "bigint" ? enma.deny : 0n;
    expect((enmaDeny & PermissionFlagsBits.ViewChannel) !== 0n).toBe(true);
    expect((enmaDeny & PermissionFlagsBits.Connect) !== 0n).toBe(true);
    expect((enmaDeny & PermissionFlagsBits.SendMessages) !== 0n).toBe(true);

    // Owner intentionally does NOT get ManageChannels so they cannot manually rename the channel
    const ownerOw = byId.get("owner-weird");
    expect(ownerOw).toBeDefined();
    const ownerAllowArr = Array.isArray(ownerOw?.allow) ? ownerOw.allow : [];
    expect(ownerAllowArr).not.toContain(PermissionFlagsBits.ManageChannels);
  });

  test("helpers pickLowestChannelIndex, formatTempoChannelName, extractChannelIndex & panel", () => {
    expect(pickLowestChannelIndex([])).toBe(1);
    expect(pickLowestChannelIndex(["🔊・Vocal #1", "⚡・Capsule #2"])).toBe(3);
    expect(pickLowestChannelIndex(["🔊・Vocal #2", "⚡・Capsule #3"])).toBe(1);
    expect(formatTempoChannelName("beerus", 4)).toBe("🔮・Temple Beerus #4");
    expect(formatTempoChannelName("unknown", 2)).toBe("🔊・Vocal #2");
    expect(extractChannelIndex("🌌・Planète Kaio #7")).toBe(7);

    const panel = buildVocalControlPanel({
      channelName: "🐉・Sanctuaire #1",
      ownerId: "123",
      locked: false,
      hidden: false,
      userLimit: 5,
      themeId: "sanctuaire",
    });
    expect(panel.embeds?.length).toBe(1);
    expect(panel.components?.length).toBe(5);
  });

  test("clears inherited @everyone Connect deny, allows all 6 race roles, and blocks Jugé par Enma", async () => {
    const backend = BackendClient.withOptions({ transport: "direct", databaseUrl: "" });
    const vts = new VocalTempoService(backend);

    // Simulate legacy server category: @everyone has Connect in the red, only Saiyan has Connect allow.
    const categoryOverwrites = new Map([
      [
        env.GUILD_ID,
        {
          id: env.GUILD_ID,
          type: OverwriteType.Role,
          allow: { bitfield: 0n },
          deny: { bitfield: PermissionFlagsBits.Connect },
        },
      ],
      [
        RACES.saiyan.roleId,
        {
          id: RACES.saiyan.roleId,
          type: OverwriteType.Role,
          allow: { bitfield: PermissionFlagsBits.Connect },
          deny: { bitfield: 0n },
        },
      ],
    ]);

    let createPayload: Record<string, unknown> | undefined;
    const guild = {
      id: env.GUILD_ID,
      members: { me: { id: "bot-1" } },
      client: { user: { id: "bot-1" } },
      roles: {
        cache: new Map([
          ...RACE_ROLE_IDS.map((id) => [id, { id }] as const),
          [DEFAULT_ENMA_ROLE_ID, { id: DEFAULT_ENMA_ROLE_ID }],
        ]),
      },
      channels: {
        cache: new Map(),
        fetch: async (id: string) =>
          id === "cat-voice"
            ? {
                id: "cat-voice",
                type: ChannelType.GuildCategory,
                permissionOverwrites: { cache: categoryOverwrites },
              }
            : null,
        create: async (opts: Record<string, unknown>) => {
          createPayload = opts;
          return {
            id: "tempo-open-races",
            name: String(opts.name),
            type: ChannelType.GuildVoice,
            delete: async () => {},
          };
        },
      },
    };

    const owner = {
      id: "owner-race",
      displayName: "Piccolo",
      user: { username: "piccolo", bot: false },
    };
    await vts.createFor(guild as never, owner as never, "cat-voice");

    const overwrites = createPayload?.permissionOverwrites as Array<{
      id: string;
      type: number;
      allow?: bigint | bigint[];
      deny?: bigint | bigint[];
    }>;
    const byId = new Map(overwrites.map((o) => [o.id, o]));

    // @everyone must NOT inherit Connect in the red.
    const everyone = byId.get(env.GUILD_ID);
    const evDeny = typeof everyone?.deny === "bigint" ? everyone.deny : 0n;
    expect((evDeny & PermissionFlagsBits.Connect) === 0n).toBe(true);

    // Every single one of the 6 race roles gets ViewChannel + Connect + Speak.
    for (const raceRoleId of RACE_ROLE_IDS) {
      const ow = byId.get(raceRoleId);
      expect(ow).toBeDefined();
      expect(ow?.type).toBe(OverwriteType.Role);
      const allow = typeof ow?.allow === "bigint" ? ow.allow : 0n;
      const deny = typeof ow?.deny === "bigint" ? ow.deny : 0n;
      expect((allow & PermissionFlagsBits.ViewChannel) !== 0n).toBe(true);
      expect((allow & PermissionFlagsBits.Connect) !== 0n).toBe(true);
      expect((allow & PermissionFlagsBits.Speak) !== 0n).toBe(true);
      expect((deny & PermissionFlagsBits.Connect) === 0n).toBe(true);
    }

    // Jugé par Enma stays explicitly denied.
    const enma = byId.get(DEFAULT_ENMA_ROLE_ID);
    const enmaDeny = typeof enma?.deny === "bigint" ? enma.deny : 0n;
    expect((enmaDeny & PermissionFlagsBits.Connect) !== 0n).toBe(true);
    expect((enmaDeny & PermissionFlagsBits.ViewChannel) !== 0n).toBe(true);
  });

  test("lock/unlock updates both @everyone and all 6 race roles, and Enma is disconnected on join", async () => {
    const backend = BackendClient.withOptions({ transport: "direct", databaseUrl: "" });
    const vts = new VocalTempoService(backend);
    await backend.rpc("vocalTempo.create", { channelId: "tempo-lock-1", ownerId: "owner-1" });

    const edited: Array<{ target: string; patch: Record<string, unknown> }> = [];
    const channel = {
      id: "tempo-lock-1",
      name: "🔊・Vocal #1",
      type: ChannelType.GuildVoice,
      guild: {
        id: env.GUILD_ID,
        roles: { cache: new Map(RACE_ROLE_IDS.map((id) => [id, { id }] as const)) },
      },
      permissionOverwrites: {
        cache: new Map(),
        edit: async (target: string, patch: Record<string, unknown>) => {
          edited.push({ target, patch });
        },
      },
    };

    const cmd = new VocalCommands(vts);
    const mkInteraction = () => ({
      inCachedGuild: () => true,
      user: { id: "owner-1" },
      member: { voice: { channel } },
      reply: async () => {},
    });

    await cmd.voc("lock", undefined, mkInteraction() as never);
    expect(edited.find((e) => e.target === env.GUILD_ID)?.patch.Connect).toBe(false);
    for (const raceRoleId of RACE_ROLE_IDS) {
      expect(edited.find((e) => e.target === raceRoleId)?.patch.Connect).toBeNull();
    }

    edited.length = 0;
    await cmd.voc("unlock", undefined, mkInteraction() as never);
    expect(edited.find((e) => e.target === env.GUILD_ID)?.patch.Connect).toBeNull();
    for (const raceRoleId of RACE_ROLE_IDS) {
      expect(edited.find((e) => e.target === raceRoleId)?.patch.Connect).toBe(true);
    }

    // Defense-in-depth: a member with Jugé par Enma (even with Saiyan role) is disconnected.
    let disconnectedReason = "";
    const voiceXp = new VoiceXPEvent(
      {} as never,
      vts,
      new CronRegistry(),
      { getRaw: async () => undefined } as never,
      {} as never,
      backend,
    );
    await voiceXp.onVoice([
      { guild: { id: env.GUILD_ID }, channel: null, id: "enma-user" } as never,
      {
        guild: { id: env.GUILD_ID },
        id: "enma-user",
        channel: {
          id: "tempo-lock-1",
          guild: { id: env.GUILD_ID, members: { fetch: async () => null } },
        },
        member: {
          id: "enma-user",
          user: { bot: false },
          roles: {
            cache: new Set([RACES.saiyan.roleId, DEFAULT_ENMA_ROLE_ID]),
          },
          voice: {
            disconnect: async (reason: string) => {
              disconnectedReason = reason;
            },
          },
        },
      } as never,
    ]);
    expect(disconnectedReason).toContain("Enma");
  });

  test("/voc invoke is admin-only, defers immediately, awakens sanctuary, and DAVE + Opus smoke pass with Skia env set", async () => {
    activeVoiceSanctuaries.clear();
    const backend = BackendClient.withOptions({ transport: "direct", databaseUrl: "" });
    const vts = new VocalTempoService(backend);
    const cmd = new VocalCommands(vts);

    const voiceChannel = {
      id: "vc-999",
      type: ChannelType.GuildVoice,
      toString: () => "<#vc-999>",
    };

    const nonAdminPerms = { has: () => false };
    const adminPerms = {
      has: (bit: bigint) => bit === PermissionFlagsBits.Administrator,
    };

    // Non-admin must be refused ephemerally on /voc action:invoquer and on sanctuary buttons.
    let refused = false;
    await cmd.voc("invoke", undefined, {
      guildId: env.GUILD_ID,
      guild: {
        id: env.GUILD_ID,
        voiceStates: { cache: new Map([["user-member", { channel: voiceChannel }]]) },
      },
      client: { guilds: { cache: new Map() } },
      user: { id: "user-member", username: "krillin" },
      memberPermissions: nonAdminPerms,
      inCachedGuild: () => false,
      reply: async () => {
        refused = true;
      },
      deferReply: async () => {
        throw new Error("non-admin must not defer");
      },
    } as never);
    expect(refused).toBe(true);
    expect(getActiveVoiceSanctuary("vc-999")).toBeNull();

    let buttonRefused = false;
    await cmd.onShenronDismissButton({
      customId: "voc:shenron_dismiss:vc-999",
      channelId: "vc-999",
      memberPermissions: nonAdminPerms,
      inCachedGuild: () => false,
      reply: async () => {
        buttonRefused = true;
      },
      update: async () => {
        throw new Error("non-admin must not dismiss");
      },
    } as never);
    expect(buttonRefused).toBe(true);

    let deferred = false;
    let editPayload: Record<string, unknown> | null = null;

    // Simulate uncached guild admin interaction (inCachedGuild() === false) with voiceStates cache.
    const interaction = {
      guildId: env.GUILD_ID,
      guild: {
        id: env.GUILD_ID,
        voiceStates: { cache: new Map([["user-omar", { channel: voiceChannel }]]) },
      },
      client: { guilds: { cache: new Map() } },
      user: { id: "user-omar", username: "omar" },
      memberPermissions: adminPerms,
      replied: false,
      deferred: false,
      inCachedGuild: () => false,
      deferReply: async () => {
        deferred = true;
      },
      editReply: async (payload: Record<string, unknown>) => {
        editPayload = payload;
      },
    };

    await cmd.voc("invoke", undefined, interaction as never);
    expect(deferred).toBe(true);
    expect(editPayload).not.toBeNull();
    const reply = editPayload as { components?: unknown[] } | null;
    expect(reply?.components?.length).toBe(2);
    expect(getActiveVoiceSanctuary("vc-999")?.persona).toBe("shenron");

    // DAVE native addon + @discordjs/voice + AES-256-GCM + opusscript must pass even when Skia sets NAPI_RS_NATIVE_LIBRARY_PATH.
    const prevNapi = process.env.NAPI_RS_NATIVE_LIBRARY_PATH;
    process.env.NAPI_RS_NATIVE_LIBRARY_PATH = "/opt/shenron/current/skia.linux-x64-gnu.node";
    try {
      const voiceSmoke = await smokeVoice();
      expect(voiceSmoke.daveProtocolVersion).toBeGreaterThanOrEqual(1);
      expect(voiceSmoke.aes256Gcm).toBe(true);
      expect(voiceSmoke.opusFrames).toBeGreaterThan(0);
    } finally {
      if (prevNapi === undefined) delete process.env.NAPI_RS_NATIVE_LIBRARY_PATH;
      else process.env.NAPI_RS_NATIVE_LIBRARY_PATH = prevNapi;
    }

    // Pure-TS audio codec: 24 kHz sine wave WAV -> 48 kHz stereo Opus frames -> 16 kHz mono WAV.
    const samples = new Int16Array(24_000); // 1 second
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = Math.round(Math.sin((2 * Math.PI * 440 * i) / 24_000) * 10_000);
    }
    const wav = encodeWavPcm16(samples, 24_000, 1);
    const parsed = parseWavPcm(wav);
    expect(parsed?.sampleRate).toBe(24_000);
    expect(parsed?.channels).toBe(1);
    const opusFrames = wavToDiscordOpusFrames(wav);
    expect(opusFrames).not.toBeNull();
    expect(opusFrames!.length).toBeGreaterThanOrEqual(50);
    const decoded = decodeOpusToWav16k(opusFrames!);
    expect(decoded).not.toBeNull();
    expect(decoded!.durationMs).toBeGreaterThanOrEqual(900);
    expect(decoded!.rms).toBeGreaterThan(0.05);

    // Switch persona to Whis via admin button, then dismiss.
    let updatedPayload: Record<string, unknown> | null = null;
    await cmd.onShenronPersonaButton({
      customId: "voc:shenron_persona:vc-999:whis",
      guildId: env.GUILD_ID,
      user: { id: "user-omar" },
      memberPermissions: adminPerms,
      inCachedGuild: () => false,
      update: async (p: Record<string, unknown>) => {
        updatedPayload = p;
      },
    } as never);
    expect(updatedPayload).not.toBeNull();
    expect(getActiveVoiceSanctuary("vc-999")?.persona).toBe("whis");

    await cmd.onShenronDismissButton({
      customId: "voc:shenron_dismiss:vc-999",
      channelId: "vc-999",
      memberPermissions: adminPerms,
      inCachedGuild: () => false,
      update: async () => {},
    } as never);
    expect(getActiveVoiceSanctuary("vc-999")).toBeNull();
  });

  test("voice wake word ignores casual speech, arms standalone triggers, switches entities, and handles stop/leave", () => {
    // Casual speech without wake word is ignored when unarmed.
    expect(
      parseVoiceCommand("on lance une partie ce soir ?", { activePersona: "shenron" }),
    ).toEqual({ kind: "ignored" });

    // Prefix wake word with greeting + accent/phonetic STT tolerance.
    const q1 = parseVoiceCommand("Hey Chenron, quelle est la différence entre SSJ2 et SSJ3 ?", {
      activePersona: "shenron",
    });
    expect(q1).toEqual({
      kind: "command",
      persona: "shenron",
      query: "quelle est la différence entre SSJ2 et SSJ3 ?",
      switchedPersona: false,
    });

    // Suffix wake word switches entity dynamically.
    const q2 = parseVoiceCommand("Que penses-tu du pudding, Beerus ?", {
      activePersona: "shenron",
    });
    expect(q2).toEqual({
      kind: "command",
      persona: "beerus",
      query: "Que penses-tu du pudding",
      switchedPersona: true,
    });

    // Standalone wake word arms a follow-up window; next sentence triggers immediately.
    expect(parseVoiceCommand("Dis Whis !", { activePersona: "shenron" })).toEqual({
      kind: "arm",
      persona: "whis",
      switchedPersona: true,
    });
    expect(
      parseVoiceCommand("Explique l'Ultra Instinct.", { activePersona: "whis", armed: true }),
    ).toEqual({
      kind: "command",
      persona: "whis",
      query: "Explique l'Ultra Instinct.",
      switchedPersona: false,
    });

    // Built-in voice controls: stop & leave.
    expect(parseVoiceCommand("Shenron, tais-toi", { activePersona: "shenron" })).toEqual({
      kind: "stop",
      persona: "shenron",
    });
    expect(parseVoiceCommand("Shenron, quitte le vocal", { activePersona: "shenron" })).toEqual({
      kind: "leave",
      persona: "shenron",
    });

    // Custom wake word override via voice.wake_word setting.
    expect(
      parseVoiceCommand("Dragon, résume l'arc Namek", {
        activePersona: "shenron",
        customWakeWord: "dragon, oracle",
      }),
    ).toEqual({
      kind: "command",
      persona: "shenron",
      query: "résume l'arc Namek",
      switchedPersona: false,
    });

    // Extended voice controls: repeat, mode toggle, and persona switch by voice.
    expect(parseVoiceCommand("Shenron, répète", { activePersona: "shenron" })).toEqual({
      kind: "repeat",
      persona: "shenron",
    });
    expect(parseVoiceCommand("Shenron, mode libre", { activePersona: "shenron" })).toEqual({
      kind: "mode",
      persona: "shenron",
      wakeWordRequired: false,
    });
    expect(parseVoiceCommand("Shenron, mode mot-clé", { activePersona: "shenron" })).toEqual({
      kind: "mode",
      persona: "shenron",
      wakeWordRequired: true,
    });
    expect(parseVoiceCommand("Shenron, appelle Beerus", { activePersona: "shenron" })).toEqual({
      kind: "switch",
      persona: "beerus",
    });

    // Procedural Dragon Ball audio cues & sentence chunking.
    expect(generateSummonIntroFrames().length).toBeGreaterThanOrEqual(40);
    expect(generateWakeChimeFrames().length).toBeGreaterThanOrEqual(8);
    expect(generateDismissFrames().length).toBeGreaterThanOrEqual(20);
    const chunks = splitSpeechSentences(
      "Parle, Omar ! J'ai répondu à ton invocation depuis les sept Dragon Balls. Formule ton premier souhait devant le conseil de la Terre et de Namek.",
    );
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0]!.length).toBeLessThanOrEqual(120);
  });
});

describe("Ticket Beerus Panel v2", () => {
  test("uses permanent CDN Beerus banner and all 5 hierarchical buttons in Components V2", () => {
    expect(TICKET_BANNER_URL).toContain(
      "cdn.dbmedia.fun/assets/gallery/public/ticket-beerus.png",
    );
    const msg = buildTicketPanelMessage();
    expect(msg.components?.length ?? 0).toBeGreaterThanOrEqual(1);
    const serialized = JSON.stringify(msg.components ?? []);
    expect(serialized).toContain(TICKET_BANNER_URL);
    for (const kind of ["report", "achat", "shop", "abus", "staff"]) {
      expect(serialized).toContain(`ticket:open:${kind}`);
    }
  });
});

describe("AutoModShield detectors", () => {
  test("detectScamLink blocks phishing URLs and allows official domains", () => {
    expect(detectScamLink("Claim free nitro https://dlscord.gift/abc")).not.toBeNull();
    expect(detectScamLink("Check https://steamcornmunity.com/trade")).not.toBeNull();
    expect(detectScamLink("Visite https://dragonballfr.com/wiki")).toBeNull();
    expect(detectScamLink("Rejoins https://discord.gg/dbfr")).toBeNull();
  });

  test("detectMassMention, SpamTracker, RaidTracker, and isGhostPing behave accurately", () => {
    expect(detectMassMention(3, 2, 5)).toBe(true);
    expect(detectMassMention(2, 1, 5)).toBe(false);

    const spam = new SpamTracker();
    for (let i = 0; i < 5; i++) {
      expect(spam.record("u1", `msg ${i}`, 10_000 + i * 200)).toBeNull();
    }
    expect(spam.record("u1", "msg 5", 11_200)).toBe("flood");

    const dupSpam = new SpamTracker();
    expect(dupSpam.record("u2", "spam identique", 1_000)).toBeNull();
    expect(dupSpam.record("u2", "spam identique", 2_000)).toBeNull();
    expect(dupSpam.record("u2", "spam identique", 3_000)).toBeNull();
    expect(dupSpam.record("u2", "spam identique", 4_000)).toBe("duplicate");

    const raid = new RaidTracker();
    for (let i = 0; i < 7; i++) {
      expect(raid.recordJoin(50_000 + i * 500, 8, 20_000)).toBeNull();
    }
    expect(raid.recordJoin(54_000, 8, 20_000)).toBe(8);

    expect(isGhostPing(1_000, 5_000, true)).toBe(true);
    expect(isGhostPing(1_000, 25_000, true)).toBe(false);
    expect(isGhostPing(1_000, 5_000, false)).toBe(false);
  });
});

describe("Level-Linked Games, Poll Bar & Welcome Skia Card", () => {
  test("Tour de Karin scales with Discord Level and renders valid PNG", async () => {
    expect(KARIN_FLOORS.length).toBe(10);
    const low = computeTowerStats(1, "saiyan", 0);
    const high = computeTowerStats(15, "saiyan", 3);
    expect(high.maxHp).toBeGreaterThan(low.maxHp);
    expect(high.atk).toBeGreaterThan(low.atk);

    const png = await renderKarinTowerCard({
      id: "t1",
      userId: "u1",
      username: "Goku",
      level: 10,
      floor: KARIN_FLOORS[4]!,
      playerHp: 1200,
      playerMaxHp: 1800,
      playerKi: 65,
      stats: high,
      bossHp: 900,
      bossMaxHp: 1450,
      turn: 3,
      senzuUsed: false,
      lastLog: "Final Kaméhaméha !",
      status: "fighting",
    });
    expect(png.subarray(0, 4).toString("hex")).toBe("89504e47");
  });

  test("Gravity Room risk shrinks and rewards grow with Discord Level, and renders valid PNG", async () => {
    const lowRisk = computeGravityOverloadRisk(100, 20, 20, 90);
    const highRisk = computeGravityOverloadRisk(100, 20, 0, 90);
    expect(lowRisk).toBeLessThan(highRisk);
    expect(computeGravityReward(100, 15)).toBeGreaterThan(computeGravityReward(100, 1));

    const png = await renderGravityCard({
      id: "g1",
      userId: "u1",
      username: "Vegeta",
      level: 12,
      gravityG: 150,
      stability: 68,
      steps: 4,
      senzuUsed: false,
      protectedNext: false,
      status: "active",
      lastLog: "Palier 150 G maîtrisé !",
    });
    expect(png.subarray(0, 4).toString("hex")).toBe("89504e47");
  });

  test("Welcome Skia Card renders valid PNG and poll bar renders cleanly", async () => {
    const png = await renderWelcomeCard({
      username: "goku",
      displayName: "Son Goku",
      avatarUrl: null,
      memberCount: 2450,
      guildName: "Dragon Ball FR",
      inviterName: "Omar",
    });
    expect(png.subarray(0, 4).toString("hex")).toBe("89504e47");
    expect(renderPollBar(0.5, 10)).toBe("█████░░░░░");
    expect(activeGravity).toBeInstanceOf(Map);
  });
});

describe("Dragon Ball Chroniques RPG (Single-Webhook)", () => {
  test("unlocks zones by level, regenerates energy, levels up RPG profile, and applies relic stats", () => {
    expect(RPG_ZONES.length).toBe(6);
    expect(getUnlockedZones(1, 0).map((z) => z.id)).toEqual(["paozu"]);
    expect(getUnlockedZones(16, 20).length).toBe(6);

    const profile = {
      userId: "u-rpg",
      username: "SonGoku",
      rpgLevel: 1,
      rpgXp: 0,
      wins: 0,
      eventsCompleted: 0,
      relics: [] as string[],
      energy: 4,
      lastEnergyAt: 0,
      totalZeniEarned: 0,
      updatedAt: 0,
    };
    const regen = computeRefreshedEnergy(profile, 65 * 60_000);
    expect(regen.energy).toBe(6);
    expect(regen.energy).toBeLessThanOrEqual(RPG_MAX_ENERGY);

    const baseStats = computeRpgCombatStats(profile, 5, "saiyan");
    profile.relics.push(RPG_RELICS[0]!.id);
    const relicStats = computeRpgCombatStats(profile, 5, "saiyan");
    expect(relicStats.atk).toBeGreaterThan(baseStats.atk);
    expect(relicStats.maxHp).toBeGreaterThan(baseStats.maxHp);

    const { leveledUp } = grantRpgXp(profile, 400);
    expect(leveledUp).toBe(true);
    expect(profile.rpgLevel).toBeGreaterThan(1);

    const ev = pickEventForZone("namek");
    expect(ev.choices.length).toBe(3);
  });

  test("renders valid 2x Skia PNGs for RPG Webhook Hub and Battle Arena", async () => {
    const state = emptyRpgGlobalState();
    state.totalQuests = 42;
    state.chronicles.push({ at: Date.now(), text: "Goku a vaincu Freezer ! (+950 Z)" });
    const hubPng = await renderRpgHubCard(state);
    expect(hubPng.subarray(0, 4).toString("hex")).toBe("89504e47");

    const zone = RPG_ZONES[3]!;
    const battlePng = await renderRpgBattleCard({
      id: "rpg1",
      userId: "u1",
      username: "Goku",
      channelId: "ch1",
      discordLevel: 12,
      race: "saiyan",
      zone,
      phase: "battle",
      enemy: zone.enemies[2]!,
      stats: { maxHp: 1500, atk: 240, def: 65, critChance: 0.25, ultimateName: "Final Kamehameha" },
      playerHp: 1200,
      playerMaxHp: 1500,
      playerKi: 75,
      enemyHp: 1100,
      enemyMaxHp: 1850,
      turn: 3,
      senzuUsed: false,
      heroicBonus: true,
      lastLog: "[FRAPPE] -260 PV | Freezer riposte (-140 PV)",
    });
    expect(battlePng.subarray(0, 4).toString("hex")).toBe("89504e47");
  });
});
