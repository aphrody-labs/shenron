// SPDX-License-Identifier: Apache-2.0
import "./setup"; // must be first
import { describe, expect, mock, test } from "bun:test";
import {
  AttachmentBuilder,
  ChannelType,
  Collection,
  MessageFlags,
  OverwriteType,
  PermissionFlagsBits,
  PermissionsBitField,
} from "discord.js";
import {
  CATEGORY_VISUALS,
  LOG_CATEGORIES,
  LogService,
  buildLogContainerV2,
  buildLogModActionRow,
  buildRaidLockdownRow,
  enrichMentionsWithWrittenNames,
  extractTargetUserId,
  matchChannelByName,
  normalizeChannelName,
  parisDateKey,
  parisHourMinute,
  parseSnowflakeList,
} from "../src/services/LogService";
import {
  NameHistoryService,
  buildNameHistoryV2,
  formatWrittenIdentity,
} from "../src/services/NameHistoryService";
import {
  BioRoleEvent,
  DEFAULT_URL_IN_BIO_ROLE_ID,
  hasServerInviteInText,
} from "../src/events/BioRole";
import { computeJoinRiskScore, detectExternalInvite } from "../src/events/AutoModShield";
import { InviteTracker, diffInvites } from "../src/services/InviteTracker";
import { INVITE_MILESTONES, JoinLeaveEvent } from "../src/events/JoinLeave";
import { MessageLogEvent, buildBulkDeleteTranscript } from "../src/events/MessageLog";
import { BotPgRpcStore } from "../src/lib/bot-pg-rpc";
import { env } from "../src/lib/env";

describe("LogService smart channel auto-discovery", () => {
  test("normalizes emoji-prefixed French Discord channel names cleanly", () => {
    expect(normalizeChannelName("📨・logs-invitations")).toBe("logs-invitations");
    expect(normalizeChannelName("🔊・logs-vocal")).toBe("logs-vocal");
    expect(normalizeChannelName("🏗️┃logs-salons-rôles")).toBe("logs-salons-roles");
    expect(normalizeChannelName("🟢・logs-arrivées")).toBe("logs-arrivees");
    expect(normalizeChannelName("💰・logs-économie")).toBe("logs-economie");
  });

  test("matches every separated server log channel automatically", () => {
    const guildChannels = [
      { id: "100", name: "📨・logs-invitations", type: ChannelType.GuildText },
      { id: "101", name: "🟢・logs-arrivées", type: ChannelType.GuildText },
      { id: "102", name: "💬・logs-messages", type: ChannelType.GuildText },
      { id: "103", name: "🧷・logs-sanction", type: ChannelType.GuildText },
      { id: "104", name: "👤・logs-membres", type: ChannelType.GuildText },
      { id: "105", name: "🔊・logs-vocal", type: ChannelType.GuildText },
      { id: "106", name: "🏗️・logs-salons-roles", type: ChannelType.GuildText },
      { id: "107", name: "💰・logs-economie", type: ChannelType.GuildText },
      { id: "108", name: "📈・logs-level", type: ChannelType.GuildText },
      { id: "109", name: "🎫・logs-tickets", type: ChannelType.GuildText },
      { id: "110", name: "🎰・logs-casino", type: ChannelType.GuildText },
      { id: "111", name: "🤖・logs-bot", type: ChannelType.GuildText },
      { id: "112", name: "📋・logs-audit", type: ChannelType.GuildText },
      { id: "113", name: "🚨・alertes-mod", type: ChannelType.GuildText },
      { id: "199", name: "🔊・vocal-general", type: ChannelType.GuildVoice },
    ];

    for (const cat of LOG_CATEGORIES) {
      const hit = matchChannelByName(cat, guildChannels);
      expect(hit, `expected channel match for category ${cat}`).not.toBeNull();
    }
    expect(matchChannelByName("invites", guildChannels)?.id).toBe("100");
    expect(matchChannelByName("voice", guildChannels)?.id).toBe("105");
    expect(matchChannelByName("structure", guildChannels)?.id).toBe("106");
    expect(matchChannelByName("games", guildChannels)?.id).toBe("110");
    expect(matchChannelByName("commands", guildChannels)?.id).toBe("111");
  });

  test("routes logs-serveur to audit and logs-salons-roles to structure without collision", () => {
    const liveServerChannels = [
      { id: "1032622751845990401", name: "💬・logs-message", type: ChannelType.GuildText },
      { id: "1497882301818867802", name: "🛡️・logs-sanction", type: ChannelType.GuildText },
      { id: "1497882455326199893", name: "🚦・logs-join-leave", type: ChannelType.GuildText },
      { id: "1497882547982565506", name: "🎚️・logs-level", type: ChannelType.GuildText },
      { id: "1497882647119134830", name: "🎫・logs-ticket", type: ChannelType.GuildText },
      { id: "1497882741692305618", name: "💱・logs-economie", type: ChannelType.GuildText },
      { id: "1500601702146113566", name: "📊・logs-serveur", type: ChannelType.GuildText },
      { id: "1582847081163390996", name: "📨・logs-invitations", type: ChannelType.GuildText },
      { id: "1582847084317380879", name: "🔊・logs-vocal", type: ChannelType.GuildText },
      { id: "1582847086271926354", name: "👤・logs-membres", type: ChannelType.GuildText },
      { id: "1582847088830451832", name: "🏗️・logs-salons-roles", type: ChannelType.GuildText },
      { id: "1582847090868883614", name: "🎮・logs-jeux", type: ChannelType.GuildText },
      { id: "1582847094061011004", name: "🤖・logs-commandes", type: ChannelType.GuildText },
    ];
    expect(matchChannelByName("audit", liveServerChannels)?.id).toBe("1500601702146113566");
    expect(matchChannelByName("structure", liveServerChannels)?.id).toBe("1582847088830451832");
    expect(matchChannelByName("invites", liveServerChannels)?.id).toBe("1582847081163390996");
    expect(matchChannelByName("voice", liveServerChannels)?.id).toBe("1582847084317380879");
    expect(matchChannelByName("members", liveServerChannels)?.id).toBe("1582847086271926354");
    expect(matchChannelByName("games", liveServerChannels)?.id).toBe("1582847090868883614");
    expect(matchChannelByName("commands", liveServerChannels)?.id).toBe("1582847094061011004");
  });
});

describe("InviteTracker diffing, race safety & Vanity URL detection", () => {
  test("detects incremented invite, brand-new invite created+used before sync, and exhausted maxUses invite", () => {
    const before = new Map([
      ["abc", { uses: 3, maxUses: 0, inviterId: "u1", channelId: "c1" }],
      ["once", { uses: 0, maxUses: 1, inviterId: "u2", channelId: "c2" }],
    ]);

    // 1. Existing invite incremented
    const afterInc = new Map([
      ["abc", { uses: 4, maxUses: 0, inviterId: "u1", channelId: "c1" }],
      ["once", { uses: 0, maxUses: 1, inviterId: "u2", channelId: "c2" }],
    ]);
    expect(diffInvites(before, afterInc)).toEqual({
      inviterId: "u1",
      code: "abc",
      channelId: "c1",
      codeUses: 4,
    });

    // 2. Brand-new invite created & used before inviteCreate synced
    const afterNew = new Map([
      ["abc", { uses: 3, maxUses: 0, inviterId: "u1", channelId: "c1" }],
      ["once", { uses: 0, maxUses: 1, inviterId: "u2", channelId: "c2" }],
      ["fresh", { uses: 1, maxUses: 0, inviterId: "u3", channelId: "c3" }],
    ]);
    expect(diffInvites(before, afterNew)).toEqual({
      inviterId: "u3",
      code: "fresh",
      channelId: "c3",
      codeUses: 1,
    });

    // 3. Single-use invite vanished on final use
    const afterVanished = new Map([
      ["abc", { uses: 3, maxUses: 0, inviterId: "u1", channelId: "c1" }],
    ]);
    expect(diffInvites(before, afterVanished)).toEqual({
      inviterId: "u2",
      code: "once",
      channelId: "c2",
      codeUses: 1,
    });
  });

  test("detects Vanity URL joins and sums live Discord invite uses per inviter", async () => {
    const tracker = new InviteTracker();
    let vanityCount = 40;
    const invitesCol = new Collection<string, any>([
      ["code1", { code: "code1", uses: 7, maxUses: 0, inviterId: "u1", channelId: "c1" }],
      ["code2", { code: "code2", uses: 5, maxUses: 0, inviterId: "u1", channelId: "c2" }],
    ]);
    const guild = {
      id: "g1",
      vanityURLCode: "dragonballfr",
      invites: { fetch: mock(async () => invitesCol) },
      fetchVanityData: mock(async () => ({ code: "dragonballfr", uses: vanityCount })),
    } as never;

    await tracker.sync(guild);
    expect(tracker.getInviterLiveSummary(guild, "u1").totalUses).toBe(12);

    vanityCount = 41;
    const detected = await tracker.detectInviter(guild);
    expect(detected.kind).toBe("vanity");
    expect(detected.code).toBe("dragonballfr");
    expect(detected.codeUses).toBe(41);
  });
});

describe("JoinLeave invite counter logs & MessageLog bulk delete", () => {
  test("JoinLeave posts inviter identity, active/total/week count, and mod buttons on recent accounts", async () => {
    const sent: Array<{
      category: string;
      title: string;
      fields: string;
      componentCount: number;
    }> = [];
    const logs = {
      makeEmbed: (title: string, color: number) => new LogService().makeEmbed(title, color),
      resolveChannelId: mock(async (cat: string) => (cat === "invites" ? "ch-inv" : "ch-jl")),
      recordDailyMetric: mock(async () => {}),
      send: mock(
        async (
          _client: unknown,
          category: string,
          embed: any,
          _files?: unknown,
          components?: unknown[],
        ) => {
          const j = embed.toJSON();
          sent.push({
            category,
            title: j.title ?? "",
            fields: (j.fields ?? []).map((f: any) => `${f.name}: ${f.value}`).join(" | "),
            componentCount: components?.length ?? 0,
          });
          return true;
        },
      ),
    };
    const invites = {
      detectInviter: mock(async () => ({
        kind: "invite" as const,
        inviterId: "inviter-1",
        code: "dbfr99",
        channelId: "ch-welcome",
        codeUses: 9,
        inviterDiscordUses: 14,
      })),
      getInviterLiveSummary: mock(() => ({ totalUses: 14, links: [] })),
    };
    const backend = {
      economy: { ensureUser: mock(async () => {}) },
      rpc: mock(async () => true),
      rpcOr: mock(async (action: string) =>
        action === "invites.stats" ? { total: 10, week: 3 } : null,
      ),
    };
    const settingsStore = new Map<string, string>();
    const settings = {
      getRaw: mock(async (k: string) => settingsStore.get(k)),
      set: mock(async (k: string, v: string) => {
        settingsStore.set(k, v);
      }),
      getBool: mock(async () => false),
      getSnowflake: mock(async () => undefined),
    };
    const eco = {
      creditZeni: mock(async () => ({ credited: 1500 })),
    };

    const handler = new JoinLeaveEvent(
      logs as never,
      invites as never,
      backend as never,
      { publish: mock(async () => {}) } as never,
      settings as never,
      { getActiveJail: mock(async () => null) } as never,
      {} as never,
      eco as never,
    );

    const member = {
      id: "new-user-1",
      displayName: "Trunks",
      user: {
        id: "new-user-1",
        username: "trunks",
        bot: false,
        createdTimestamp: Date.now() - 2 * 86_400_000,
        displayAvatarURL: () => "https://cdn.dragonballfr.com/a.png",
      },
      guild: {
        id: env.GUILD_ID,
        name: "Dragon Ball FR",
        memberCount: 500,
        roles: { cache: new Map() },
      },
      roles: { cache: new Map() },
      client: {},
      toString: () => "<@new-user-1>",
    };

    await handler.onJoin([member] as never);
    expect(sent.map((s) => s.category)).toEqual(["joinLeave", "invites"]);
    const joinLog = sent.find((s) => s.category === "joinLeave")!;
    // Account is 2 days old (< 7d) -> one-click staff moderation buttons attached.
    expect(joinLog.componentCount).toBe(1);
    // Young account (< 7d) must NOT trigger invite milestone Zeni rewards.
    expect(eco.creditZeni).not.toHaveBeenCalled();

    const invLog = sent.find((s) => s.category === "invites")!;
    expect(invLog.fields).toContain("<@inviter-1>");
    expect(invLog.fields).toContain("discord.gg/dbfr99");
    // Takes max(dbTotal=10, discordUses=14) = 14 so historical invites are never lost!
    expect(invLog.fields).toContain("**14** au total");
    expect(invLog.fields).toContain("**14** actif(s)");
  });

  test("JoinLeave grants milestone Zeni once for mature accounts and flags rejoin-leave invite farming", async () => {
    const sent: Array<{ category: string; title: string }> = [];
    const logs = {
      makeEmbed: (title: string, color: number) => new LogService().makeEmbed(title, color),
      resolveChannelId: mock(async () => "ch-jl"),
      recordDailyMetric: mock(async () => {}),
      send: mock(async (_client: unknown, category: string, embed: any) => {
        sent.push({ category, title: embed.toJSON().title ?? "" });
        return true;
      }),
    };
    const invites = {
      detectInviter: mock(async () => ({
        kind: "invite" as const,
        inviterId: "recruiter-1",
        code: "dbfr5",
        channelId: "ch-welcome",
        codeUses: 5,
        inviterDiscordUses: 5,
      })),
      getInviterLiveSummary: mock(() => ({ totalUses: 5, links: [] })),
    };
    const backend = {
      economy: { ensureUser: mock(async () => {}) },
      rpc: mock(async () => true),
      rpcOr: mock(async (action: string) =>
        action === "invites.stats" ? { total: 5, week: 5 } : null,
      ),
    };
    const settingsStore = new Map<string, string>();
    const settings = {
      getRaw: mock(async (k: string) => settingsStore.get(k)),
      set: mock(async (k: string, v: string) => {
        settingsStore.set(k, v);
      }),
      getBool: mock(async () => false),
      getSnowflake: mock(async () => undefined),
    };
    const eco = {
      creditZeni: mock(async () => ({ credited: INVITE_MILESTONES[0]!.zeni })),
    };

    const handler = new JoinLeaveEvent(
      logs as never,
      invites as never,
      backend as never,
      { publish: mock(async () => {}) } as never,
      settings as never,
      { getActiveJail: mock(async () => null) } as never,
      {} as never,
      eco as never,
    );

    const matureMember = {
      id: "mature-1",
      displayName: "Gohan",
      user: {
        id: "mature-1",
        username: "gohan",
        bot: false,
        createdTimestamp: Date.now() - 60 * 86_400_000,
        displayAvatarURL: () => "https://cdn.dragonballfr.com/a.png",
      },
      guild: {
        id: env.GUILD_ID,
        name: "Dragon Ball FR",
        memberCount: 501,
        roles: { cache: new Map() },
      },
      roles: { cache: new Map() },
      client: {},
      toString: () => "<@mature-1>",
    };

    await handler.onJoin([matureMember] as never);
    expect(eco.creditZeni).toHaveBeenCalledTimes(1);
    expect(sent.some((s) => s.title.includes("Palier d'invitations"))).toBe(true);

    // Simulate churn loop: same user previously left + already churned once -> 2nd rejoin triggers Anti-Farm alert.
    settingsStore.set(
      "engage.invites.leaves",
      JSON.stringify({ "recruiter-1": { leftUserIds: ["mature-1"] } }),
    );
    settingsStore.set("engage.invites.churn", JSON.stringify({ "recruiter-1:mature-1": 1 }));
    sent.length = 0;

    await handler.onJoin([matureMember] as never);
    expect(sent.some((s) => s.category === "modNotify" && s.title.includes("Anti-Farm"))).toBe(
      true,
    );
  });

  test("MessageLog attaches chronological .txt transcript on messageDeleteBulk and respects ignore filters", async () => {
    const sent: Array<{ category: string; title: string; fileCount: number }> = [];
    let ignored = false;
    const logs = {
      makeEmbed: (title: string, color: number) => new LogService().makeEmbed(title, color),
      isIgnored: mock(async () => ignored),
      recordDailyMetric: mock(async () => {}),
      send: mock(async (_client: unknown, category: string, embed: any, files?: unknown[]) => {
        sent.push({
          category,
          title: embed.toJSON().title ?? "",
          fileCount: files?.length ?? 0,
        });
        return true;
      }),
    };
    const handler = new MessageLogEvent(logs as never);
    const msgs = new Collection<string, any>([
      [
        "m2",
        {
          id: "m2",
          createdTimestamp: 2_000,
          content: "second message",
          author: { id: "u2", username: "Nappa" },
        },
      ],
      [
        "m1",
        {
          id: "m1",
          createdTimestamp: 1_000,
          content: "first message",
          author: { id: "u1", username: "Raditz" },
        },
      ],
    ]);
    const channel = {
      id: "ch-1",
      name: "general",
      guild: { id: env.GUILD_ID },
      client: {},
    };
    await handler.onDeleteBulk([msgs, channel] as never);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.category).toBe("message");
    expect(sent[0]!.title).toContain("2 messages");
    expect(sent[0]!.fileCount).toBe(1);

    const transcript = buildBulkDeleteTranscript(msgs.values(), "general");
    expect(transcript.indexOf("first message")).toBeLessThan(transcript.indexOf("second message"));
    expect(transcript).toContain("Raditz (u1)");

    // When channel is ignored, bulk delete must be skipped silently.
    ignored = true;
    await handler.onDeleteBulk([msgs, channel] as never);
    expect(sent).toHaveLength(1);
  });
});

describe("Log filters, daily digest helpers, action buttons & anti-cheat unfreeze RPCs", () => {
  test("parseSnowflakeList extracts valid Discord IDs cleanly", () => {
    const set = parseSnowflakeList(
      "1177739856307298485, <#123456789012345678>  bad  999888777666555444",
    );
    expect(set.has("1177739856307298485")).toBe(true);
    expect(set.has("123456789012345678")).toBe(true);
    expect(set.has("999888777666555444")).toBe(true);
    expect(set.size).toBe(3);
  });

  test("buildLogModActionRow and buildRaidLockdownRow expose expected staff customIds", () => {
    const row = buildLogModActionRow("1177739856307298485").toJSON();
    expect(row.components.map((c: any) => c.custom_id)).toEqual([
      "logact:dossier:1177739856307298485",
      "modpro:mute1h:1177739856307298485",
      "logact:jail24h:1177739856307298485",
      "logact:kick:1177739856307298485",
    ]);
    const raid = buildRaidLockdownRow().toJSON();
    expect((raid.components[0] as any).custom_id).toBe("logact:lockdown");
  });

  test("daily digest helpers format Paris date/time and build summary embed", () => {
    const svc = new LogService();
    expect(parisDateKey(Date.UTC(2026, 11, 18, 22, 55, 0))).toBe("2026-12-18");
    const hm = parisHourMinute(Date.UTC(2026, 11, 18, 22, 55, 0));
    expect(hm.hour).toBe(23);
    expect(hm.minute).toBe(55);

    const embed = svc.buildDailyDigestEmbed({
      day: "2026-12-18",
      counts: { message: 12, sanction: 3, voice: 40 },
      joins: 9,
      leaves: 2,
      bulkPurges: 1,
      raidAlerts: 0,
      topInviters: { "111": 5, "222": 2 },
    });
    const text = JSON.stringify(embed.toJSON());
    expect(text).toContain("2026-12-18");
    expect(text).toContain("+7");
    expect(text).toContain("<@111>");
  });

  test("anticheat.flag respects explicit freeze:false and users.listFrozen / users.setFrozen manage frozen accounts", async () => {
    const store = new BotPgRpcStore({ databaseUrl: "" });
    await store.rpc("xp.add", { userId: "u-safe", amount: 500, source: "message" });
    await store.rpc("xp.add", { userId: "u-bad", amount: 100, source: "message" });

    // Explicit freeze: false MUST NOT freeze even when autoFreezeHigh=true and severity="high".
    const noFreeze = (await store.rpc("anticheat.flag", {
      userId: "u-safe",
      autoFreezeHigh: true,
      detection: {
        code: "XP_SPIKE",
        severity: "high",
        reason: "boost",
        freeze: false,
      },
    })) as { frozen: boolean };
    expect(noFreeze.frozen).toBe(false);

    // Explicit freeze: true freezes u-bad.
    const didFreeze = (await store.rpc("anticheat.flag", {
      userId: "u-bad",
      autoFreezeHigh: true,
      detection: {
        code: "SPIKE",
        severity: "critical",
        reason: "exploit",
        freeze: true,
      },
    })) as { frozen: boolean };
    expect(didFreeze.frozen).toBe(true);

    const frozen = (await store.rpc("users.listFrozen", {})) as Array<{ id: string }>;
    expect(frozen.map((u) => u.id)).toEqual(["u-bad"]);

    const unfrozen = (await store.rpc("users.setFrozen", {
      userId: "u-bad",
      frozen: false,
      resolveFlags: true,
    })) as { updated: number; frozen: boolean };
    expect(unfrozen.updated).toBe(1);
    expect(unfrozen.frozen).toBe(false);

    const after = (await store.rpc("users.listFrozen", {})) as Array<{ id: string }>;
    expect(after).toHaveLength(0);
  });
});

describe("Components V2 log card renderer (buildLogContainerV2)", () => {
  test("covers every LogCategory with a visual identity and renders section thumbnail, quoted diff, jump button, attachments and staff actions", () => {
    for (const cat of LOG_CATEGORIES) {
      expect(CATEGORY_VISUALS[cat]).toBeDefined();
      expect(CATEGORY_VISUALS[cat].shortLabel.length).toBeGreaterThan(2);
    }

    const svc = new LogService();
    const editEmbed = svc
      .makeEmbed("✏️ Message modifié", 0xfbbf24)
      .setThumbnail("https://cdn.dragonballfr.com/avatar.png")
      .addFields(
        { name: "Auteur", value: "<@123> (`123`)", inline: true },
        {
          name: "Salon",
          value: "<#456> · [Aller au message](https://discord.com/channels/1/2/3)",
          inline: true,
        },
        { name: "Avant", value: "ancien texte" },
        { name: "Après", value: "nouveau texte" },
      )
      .setFooter({ text: "Message ID : 3" });

    const files = [
      new AttachmentBuilder(Buffer.from("png"), { name: "capture.png" }),
      new AttachmentBuilder(Buffer.from("log"), { name: "purge-transcript.txt" }),
    ];
    const staffRow = buildLogModActionRow("1177739856307298485");
    const payload = buildLogContainerV2("message", editEmbed, {
      files,
      components: [staffRow],
    });

    expect(payload.flags).toBe(MessageFlags.IsComponentsV2);
    expect(payload.files).toHaveLength(2);
    const json = (payload.components![0] as any).toJSON();
    expect(json.type).toBe(17); // Container
    expect(json.accent_color).toBe(0xfbbf24);

    // Header uses Section (type 9) with Thumbnail accessory (type 11)
    const section = json.components.find((c: any) => c.type === 9);
    expect(section).toBeDefined();
    expect(section.accessory.media.url).toBe("https://cdn.dragonballfr.com/avatar.png");
    expect(section.components[0].content).toContain("MESSAGES");
    expect(section.components[0].content).toContain("### ✏️ Message modifié");

    // Quoted diff block appears after a separator (type 14)
    expect(json.components.some((c: any) => c.type === 14)).toBe(true);
    const serialized = JSON.stringify(json);
    expect(serialized).toContain("> ancien texte");
    expect(serialized).toContain("> nouveau texte");

    // Native MediaGallery (type 12) for image + File (type 13) for txt transcript
    const gallery = json.components.find((c: any) => c.type === 12);
    expect(gallery?.items?.[0]?.media?.url).toBe("attachment://capture.png");
    const fileComp = json.components.find((c: any) => c.type === 13);
    expect(fileComp?.file?.url).toBe("attachment://purge-transcript.txt");

    // Extracted jump link becomes a Link button (style 5) alongside staff buttons
    const actionRow = json.components.find((c: any) => c.type === 1);
    expect(
      actionRow.components.some((b: any) => b.url === "https://discord.com/channels/1/2/3"),
    ).toBe(true);
    expect(
      actionRow.components.some((b: any) => b.custom_id === "logact:dossier:1177739856307298485"),
    ).toBe(true);
  });

  test("enriches mentions with written pseudos, avoids double-enriching, and attaches Voir profil DBFR link button", () => {
    const lookup = (id: string) =>
      id === "1177739856307298485"
        ? {
            id,
            username: "mementomori",
            globalName: "Memento Mori",
            displayName: "Memento SSJ",
            avatarUrl: "https://cdn.dragonballfr.com/memento.png",
          }
        : null;

    const raw = "<@1177739856307298485> (`1177739856307298485`)";
    const enriched = enrichMentionsWithWrittenNames(raw, lookup);
    expect(enriched).toBe(
      "<@1177739856307298485> · **Memento SSJ** (`@mementomori` · `1177739856307298485`)",
    );
    // Idempotent when already enriched
    expect(enrichMentionsWithWrittenNames(enriched, lookup)).toBe(enriched);

    const svc = new LogService();
    const sanctionEmbed = svc
      .makeEmbed("🔨 Ban manuel", 0xef4444)
      .addFields(
        { name: "Cible", value: "<@1177739856307298485>", inline: true },
        { name: "Raison", value: "Spam <@1177739856307298485>" },
      );

    expect(extractTargetUserId([{ name: "Cible", value: "<@1177739856307298485>" }])).toBe(
      "1177739856307298485",
    );

    const payload = buildLogContainerV2("sanction", sanctionEmbed, { userLookup: lookup });
    expect(payload.allowedMentions).toEqual({ parse: [] });
    const json = (payload.components![0] as any).toJSON();
    // Auto-attaches avatar thumbnail when embed had none
    const section = json.components.find((c: any) => c.type === 9);
    expect(section?.accessory?.media?.url).toBe("https://cdn.dragonballfr.com/memento.png");
    expect(section?.components?.[0]?.content).toContain("**Memento SSJ** (`@mementomori`");

    // Attaches Voir profil DBFR Link button automatically
    const actionRow = json.components.find((c: any) => c.type === 1);
    expect(
      actionRow?.components?.some(
        (b: any) => b.url === "https://dragonballfr.com/profile/1177739856307298485?member=1",
      ),
    ).toBe(true);
  });
});

describe("NameHistoryService (persistent pseudo & username tracking)", () => {
  test("records initial snapshot + nick/username/globalName changes, deduplicates rapid repeats, and builds V2 history card", async () => {
    const store = new Map<string, string>();
    const settings = {
      getRaw: mock(async (k: string) => store.get(k)),
      set: mock(async (k: string, v: string) => {
        store.set(k, v);
      }),
    };
    const svc = new NameHistoryService(settings as never);

    await svc.ensureInitialSnapshot("999000111222333444", "SonGoku (@goku)", 1_000);
    // Calling ensureInitialSnapshot again does not duplicate
    await svc.ensureInitialSnapshot("999000111222333444", "Other", 2_000);
    await svc.recordChange("999000111222333444", {
      kind: "nick",
      before: "SonGoku",
      after: "Kakarot",
      at: 10_000,
      by: "281114294152724491",
    });
    // Rapid duplicate within 5s is ignored
    await svc.recordChange("999000111222333444", {
      kind: "nick",
      before: "SonGoku",
      after: "Kakarot",
      at: 12_000,
    });
    await svc.recordChange("999000111222333444", {
      kind: "username",
      before: "goku",
      after: "goku_ui",
      at: 30_000,
    });

    const entries = await svc.getHistory("999000111222333444");
    expect(entries).toHaveLength(3);
    expect(entries.map((e) => e.kind)).toEqual(["initial", "nick", "username"]);

    expect(
      formatWrittenIdentity({
        id: "999000111222333444",
        username: "goku_ui",
        displayName: "Kakarot",
      }),
    ).toBe("<@999000111222333444> · **Kakarot** (`@goku_ui` · `999000111222333444`)");

    const v2 = buildNameHistoryV2({
      user: {
        id: "999000111222333444",
        username: "goku_ui",
        globalName: "Son Goku",
        displayAvatarURL: () => "https://cdn.dragonballfr.com/goku.png",
      },
      member: { displayName: "Kakarot", nickname: "Kakarot" },
      entries,
    });
    expect(v2.flags).toBe(MessageFlags.IsComponentsV2);
    const serialized = JSON.stringify((v2.components![0] as any).toJSON());
    expect(serialized).toContain("Kakarot");
    expect(serialized).toContain("goku_ui");
    expect(serialized).toContain("https://dragonballfr.com/profile/999000111222333444?member=1");
  });
});

describe("BioRole (.gg/dragonballfr supporter role 935209498862317698) & AutoModShield pro guards", () => {
  test("hasServerInviteInText matches direct links, discord.gg/dragonballfr, .gg/dragonballfr and dragonballfr.com", () => {
    expect(DEFAULT_URL_IN_BIO_ROLE_ID).toBe("935209498862317698");
    expect(hasServerInviteInText("https://discord.gg/dragonballfr")).toBe(true);
    expect(hasServerInviteInText("Rejoins discord.gg/dragonballfr !")).toBe(true);
    expect(hasServerInviteInText("DBZ Fan · .gg/dragonballfr")).toBe(true);
    expect(hasServerInviteInText(".gg/dragonballfr")).toBe(true);
    expect(hasServerInviteInText("gg/dragonballfr")).toBe(true);
    expect(hasServerInviteInText("https://discord.com/invite/dragonballfr")).toBe(true);
    expect(hasServerInviteInText("https://dragonballfr.com")).toBe(true);
    expect(hasServerInviteInText("dragonballfr.com")).toBe(true);
    // Negative cases
    expect(hasServerInviteInText("discord.gg/autre-serveur")).toBe(false);
    expect(hasServerInviteInText(".gg/dragonballfr2")).toBe(false);
    expect(hasServerInviteInText("En train de jouer à Xenoverse 2")).toBe(false);
  });

  test("BioRoleEvent grants role 935209498862317698 when invite is present, removes it when gone, and preserves offline members", async () => {
    const cron = { register: mock(() => {}) };
    const settings = {
      getBool: mock(async () => true),
      getSnowflake: mock(async () => undefined),
    };
    const bio = new BioRoleEvent(cron as never, settings as never);

    const roleSet = new Set<string>();
    const addRole = mock(async (id: string) => {
      roleSet.add(id);
    });
    const removeRole = mock(async (id: string) => {
      roleSet.delete(id);
    });
    const makeMember = (status: string, state: string | null) =>
      ({
        id: "777000111222333444",
        displayName: "Vegeta",
        nickname: null,
        user: {
          id: "777000111222333444",
          username: "vegeta",
          globalName: "Vegeta",
          bot: false,
          displayAvatarURL: () => "https://cdn.dragonballfr.com/v.png",
        },
        guild: { id: env.GUILD_ID, vanityURLCode: "dragonballfr" },
        presence: status === "none" ? null : { status, activities: state ? [{ state }] : [] },
        roles: { cache: roleSet, add: addRole, remove: removeRole },
        client: {},
      }) as never;

    // 1. Online with `.gg/dragonballfr` -> role added
    expect(await bio.sync(makeMember("online", "🔥 .gg/dragonballfr"))).toBe("added");
    expect(roleSet.has("935209498862317698")).toBe(true);

    // 2. Goes offline -> role MUST NOT be stripped
    expect(await bio.sync(makeMember("offline", null))).toBe("noop");
    expect(roleSet.has("935209498862317698")).toBe(true);

    // 3. Comes back online without link -> role removed
    expect(await bio.sync(makeMember("online", "En train de dormir"))).toBe("removed");
    expect(roleSet.has("935209498862317698")).toBe(false);
  });

  test("AutoModShield detects external Discord invites (excluding dragonballfr) and computes join risk scores", () => {
    expect(detectExternalInvite("Rejoins https://discord.gg/dragonballfr")).toBeNull();
    expect(detectExternalInvite("Viens sur https://discord.gg/spamserver123")).toContain(
      "spamserver123",
    );
    expect(detectExternalInvite("discord.com/invite/mybadserver")).toContain("mybadserver");

    const safe = computeJoinRiskScore({
      createdTimestamp: Date.now() - 120 * 86_400_000,
      hasAvatar: true,
      username: "goku_fr",
    });
    expect(safe.score).toBe(0);

    const risky = computeJoinRiskScore({
      createdTimestamp: Date.now() - 2 * 3_600_000,
      hasAvatar: false,
      username: "free-nitro-claim",
    });
    expect(risky.score).toBeGreaterThanOrEqual(65);
    expect(risky.reasons.length).toBeGreaterThanOrEqual(2);
  });
});

describe("LogService anti-ping & admin-only deletion guard", () => {
  test("findDeleteRiskOverwrites flags @everyone and non-admin roles/members with ManageMessages while skipping admins and managed roles", () => {
    const everyoneRole = {
      id: "guild-1",
      permissions: new PermissionsBitField(),
      managed: false,
    };
    const modRole = {
      id: "role-mod",
      permissions: new PermissionsBitField([PermissionFlagsBits.ManageMessages]),
      managed: false,
    };
    const adminRole = {
      id: "role-admin",
      permissions: new PermissionsBitField([
        PermissionFlagsBits.Administrator,
        PermissionFlagsBits.ManageMessages,
      ]),
      managed: false,
    };
    const botRole = {
      id: "role-bot",
      permissions: new PermissionsBitField([PermissionFlagsBits.ManageMessages]),
      managed: true,
    };
    const alreadyDeniedRole = {
      id: "role-denied",
      permissions: new PermissionsBitField([PermissionFlagsBits.ManageMessages]),
      managed: false,
    };

    const channel = {
      guild: {
        roles: {
          everyone: everyoneRole,
          cache: new Collection<string, any>([
            [everyoneRole.id, everyoneRole],
            [modRole.id, modRole],
            [adminRole.id, adminRole],
            [botRole.id, botRole],
            [alreadyDeniedRole.id, alreadyDeniedRole],
          ]),
        },
        members: {
          cache: new Collection<string, any>([
            ["u-admin", { permissions: new PermissionsBitField([PermissionFlagsBits.Administrator]) }],
            ["u-mod", { permissions: new PermissionsBitField() }],
          ]),
        },
      },
      permissionOverwrites: {
        cache: new Collection<string, any>([
          [
            alreadyDeniedRole.id,
            {
              id: alreadyDeniedRole.id,
              type: OverwriteType.Role,
              allow: new PermissionsBitField(),
              deny: new PermissionsBitField([PermissionFlagsBits.ManageMessages]),
            },
          ],
          [
            "u-mod",
            {
              id: "u-mod",
              type: OverwriteType.Member,
              allow: new PermissionsBitField([PermissionFlagsBits.ManageMessages]),
              deny: new PermissionsBitField(),
            },
          ],
          [
            "u-admin",
            {
              id: "u-admin",
              type: OverwriteType.Member,
              allow: new PermissionsBitField([PermissionFlagsBits.ManageMessages]),
              deny: new PermissionsBitField(),
            },
          ],
        ]),
      },
    };

    const risks = LogService.findDeleteRiskOverwrites(channel as never);
    expect(risks.everyoneRisk).toBe(true);
    expect(risks.roleIds).toEqual(["role-mod"]);
    expect(risks.memberIds).toEqual(["u-mod"]);
  });
});
