// SPDX-License-Identifier: Apache-2.0
import "./setup"; // must be first
import { describe, expect, mock, test } from "bun:test";
import { ChannelType, Collection } from "discord.js";
import {
  LOG_CATEGORIES,
  LogService,
  matchChannelByName,
  normalizeChannelName,
} from "../src/services/LogService";
import { InviteTracker, diffInvites } from "../src/services/InviteTracker";
import { JoinLeaveEvent } from "../src/events/JoinLeave";
import { MessageLogEvent } from "../src/events/MessageLog";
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
  test("JoinLeave posts inviter identity and accurate active/total/week count to joinLeave & invites", async () => {
    const sent: Array<{ category: string; title: string; fields: string }> = [];
    const logs = {
      makeEmbed: (title: string, color: number) => new LogService().makeEmbed(title, color),
      resolveChannelId: mock(async (cat: string) => (cat === "invites" ? "ch-inv" : "ch-jl")),
      send: mock(async (_client: unknown, category: string, embed: any) => {
        const j = embed.toJSON();
        sent.push({
          category,
          title: j.title ?? "",
          fields: (j.fields ?? []).map((f: any) => `${f.name}: ${f.value}`).join(" | "),
        });
        return true;
      }),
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

    const handler = new JoinLeaveEvent(
      logs as never,
      invites as never,
      backend as never,
      { publish: mock(async () => {}) } as never,
      settings as never,
      { getActiveJail: mock(async () => null) } as never,
      {} as never,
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
    const invLog = sent.find((s) => s.category === "invites")!;
    expect(invLog.fields).toContain("<@inviter-1>");
    expect(invLog.fields).toContain("discord.gg/dbfr99");
    // Takes max(dbTotal=10, discordUses=14) = 14 so historical invites are never lost!
    expect(invLog.fields).toContain("**14** au total");
    expect(invLog.fields).toContain("**14** actif(s)");
  });

  test("MessageLog logs bulk message deletions cleanly", async () => {
    const sent: Array<{ category: string; title: string }> = [];
    const logs = {
      makeEmbed: (title: string, color: number) => new LogService().makeEmbed(title, color),
      send: mock(async (_client: unknown, category: string, embed: any) => {
        sent.push({ category, title: embed.toJSON().title ?? "" });
        return true;
      }),
    };
    const handler = new MessageLogEvent(logs as never);
    const msgs = new Collection<string, any>([
      ["m1", { id: "m1", content: "spam 1", author: { username: "Raditz" } }],
      ["m2", { id: "m2", content: "spam 2", author: { username: "Raditz" } }],
    ]);
    const channel = {
      id: "ch-1",
      guild: { id: env.GUILD_ID },
      client: {},
    };
    await handler.onDeleteBulk([msgs, channel] as never);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.category).toBe("message");
    expect(sent[0]!.title).toContain("2 messages");
  });
});
