// SPDX-License-Identifier: Apache-2.0
import "./setup";
import { describe, expect, test } from "bun:test";
import { AuditLogEvent, ChannelType, OverwriteType, PermissionFlagsBits } from "discord.js";
import { BackendClient } from "~/lib/backend-client";
import { CronRegistry } from "~/lib/cron-registry";
import { env } from "~/lib/env";
import { VocalTempoService } from "~/services/VocalTempoService";
import { VocalCommands } from "~/commands/vocal/Vocal";
import { VoiceXPEvent } from "~/events/VoiceXP";
import { AuditLogEventHandler } from "~/events/AuditLog";
import { BioRoleEvent } from "~/events/BioRole";
import { NewsScanEvent } from "~/events/NewsScan";

function makeCollection<K, V>(entries: Array<[K, V]> = []) {
  const map = new Map<K, V>(entries);
  return Object.assign(map, {
    find(fn: (v: V) => boolean) {
      for (const v of map.values()) {
        if (fn(v)) return v;
      }
      return undefined;
    },
  });
}

describe("VocalTempoService", () => {
  test("createFor inherits category overwrites, applies persistent bans, and protects bot access", async () => {
    const backend = BackendClient.withOptions({ transport: "direct", databaseUrl: "" });
    const vts = new VocalTempoService(backend);

    await vts.banUser("owner-1", "banned-1");
    await vts.banUser("owner-1", "banned-1"); // idempotent
    expect(await vts.listBans("owner-1")).toEqual(["banned-1"]);

    let createPayload: Record<string, unknown> | undefined;
    const category = {
      id: "cat-1",
      type: ChannelType.GuildCategory,
      permissionOverwrites: {
        cache: makeCollection([
          [
            "jail-role",
            {
              id: "jail-role",
              type: OverwriteType.Role,
              allow: { bitfield: 0n },
              deny: { bitfield: PermissionFlagsBits.Connect | PermissionFlagsBits.ViewChannel },
            },
          ],
        ]),
      },
    };

    const guild = {
      id: env.GUILD_ID,
      members: { me: { id: "bot-1" } },
      client: { user: { id: "bot-1" } },
      channels: {
        fetch: async (id: string) => (id === "cat-1" ? category : null),
        create: async (opts: Record<string, unknown>) => {
          createPayload = opts;
          return {
            id: "tempo-1",
            type: ChannelType.GuildVoice,
            delete: async () => {},
          };
        },
      },
    };

    const owner = {
      id: "owner-1",
      displayName: "A".repeat(120),
      user: { username: "goku", bot: false },
    };

    const ch = await vts.createFor(guild as never, owner as never, "cat-1");
    expect(ch.id).toBe("tempo-1");
    expect(await vts.ownerOf("tempo-1")).toBe("owner-1");
    expect(await vts.listAll()).toEqual([
      { channelId: "tempo-1", ownerId: "owner-1", createdAt: 0 },
    ]);

    const createdName = createPayload?.name;
    expect(typeof createdName).toBe("string");
    expect(String(createdName).length).toBeLessThanOrEqual(100);
    expect(createPayload?.parent).toBe("cat-1");

    const overwrites = createPayload?.permissionOverwrites as Array<{
      id: string;
      allow?: unknown;
      deny?: unknown;
    }>;
    const byId = new Map(overwrites.map((o) => [o.id, o]));
    expect(byId.has("jail-role")).toBe(true);
    expect(byId.has("bot-1")).toBe(true);
    expect(byId.has("owner-1")).toBe(true);
    expect(byId.get("banned-1")?.deny).toEqual([PermissionFlagsBits.Connect]);

    await vts.unbanUser("owner-1", "banned-1");
    expect(await vts.listBans("owner-1")).toEqual([]);
  });

  test("createFor deletes Discord channel if backend RPC fails", async () => {
    let deleted = false;
    const failingBackend = {
      rpc: async () => {
        throw new Error("db down");
      },
      rpcOr: async (_action: string, _params: unknown, fallback: unknown) => fallback,
    };
    const vts = new VocalTempoService(failingBackend as never);
    const guild = {
      id: env.GUILD_ID,
      members: { me: { id: "bot-1" } },
      channels: {
        fetch: async () => null,
        create: async () => ({
          id: "tempo-fail",
          delete: async () => {
            deleted = true;
          },
        }),
      },
    };
    const owner = { id: "owner-1", displayName: "Vegeta", user: { username: "vegeta" } };

    await expect(vts.createFor(guild as never, owner as never, undefined)).rejects.toThrow(
      "db down",
    );
    expect(deleted).toBe(true);
  });
});

describe("VoiceXPEvent vocal tempo lifecycle", () => {
  function buildVoiceEvent(hubSetting: string | undefined = "hub-1", emptyDelayMs = 20) {
    const backend = BackendClient.withOptions({ transport: "direct", databaseUrl: "" });
    const vts = new VocalTempoService(backend);
    const published: Array<{ event: string; vars: Record<string, unknown> }> = [];
    const settings = {
      getRaw: async (key: string) => (key === "channel.vocal_tempo_hub" ? hubSetting : undefined),
      getInt: async (key: string, fallback: number) =>
        key === "vocal.tempo_empty_delay_ms" ? emptyDelayMs : fallback,
      getBool: async (_k: string, fallback: boolean) => fallback,
      getFloat: async (_k: string, fallback: number) => fallback,
      getString: async (_k: string, fallback: string) => fallback,
      getXpBoostRoles: async () => [],
    };
    const msg = {
      lang: async () => "fr",
      publish: async (event: string, vars: Record<string, unknown>) => {
        published.push({ event, vars });
      },
    };
    const event = new VoiceXPEvent(
      {} as never,
      vts,
      new CronRegistry(),
      settings as never,
      msg as never,
      backend,
    );
    return { event, vts, published };
  }

  test("cleans up temp channel immediately if creator leaves hub before setChannel completes", async () => {
    const { event, vts, published } = buildVoiceEvent("hub-1");
    let deletedTempo = false;
    const tempoChannel = {
      id: "tempo-abort",
      type: ChannelType.GuildVoice,
      members: makeCollection(),
      delete: async () => {
        deletedTempo = true;
      },
    };

    const guild = {
      id: env.GUILD_ID,
      members: { me: { id: "bot-1" }, fetch: async () => null },
      channels: {
        cache: makeCollection(),
        fetch: async () => null,
        create: async () => tempoChannel,
      },
    };

    const member = {
      id: "user-1",
      displayName: "Trunks",
      user: { username: "trunks", bot: false },
      guild,
      client: {},
      voice: {
        channelId: "hub-1",
        setChannel: async () => {
          throw new Error("Target user is not connected to voice");
        },
      },
    };

    const hub = {
      id: "hub-1",
      type: ChannelType.GuildVoice,
      parentId: null,
      guild,
      members: makeCollection([["user-1", member]]),
    };

    await event.onVoice([
      { id: "user-1", guild, channel: null } as never,
      { id: "user-1", guild, channel: hub, member } as never,
    ]);

    expect(deletedTempo).toBe(true);
    expect(await vts.ownerOf("tempo-abort")).toBeNull();
    expect(published).toEqual([]);
  });

  test("channelDelete removes tracking and sweepTempoChannels cleans up orphans", async () => {
    const { event, vts } = buildVoiceEvent("hub-1", 10);
    const backend = (vts as unknown as { backend: BackendClient }).backend;
    await backend.rpc("vocalTempo.create", { channelId: "tempo-gone", ownerId: "u1" });
    await backend.rpc("vocalTempo.create", { channelId: "tempo-empty", ownerId: "u2" });
    await backend.rpc("vocalTempo.create", { channelId: "tempo-manual", ownerId: "u3" });

    let deletedEmpty = false;
    const emptyCh = {
      id: "tempo-empty",
      type: ChannelType.GuildVoice,
      members: makeCollection([["music-bot", { id: "music-bot", user: { bot: true } }]]),
      client: {},
      fetch: async () => emptyCh,
      delete: async () => {
        deletedEmpty = true;
      },
    };

    const guild = {
      id: env.GUILD_ID,
      channels: {
        cache: makeCollection([["tempo-empty", emptyCh]]),
        fetch: async (id: string) => (id === "tempo-empty" ? emptyCh : null),
      },
    };

    // Manual deletion cleans DB row immediately
    await event.onChannelDelete([{ id: "tempo-manual", guild } as never]);
    expect(await vts.ownerOf("tempo-manual")).toBeNull();

    // Sweep deletes stale row for tempo-gone and schedules deletion for bot-only tempo-empty
    await event.sweepTempoChannels(guild as never);
    expect(await vts.ownerOf("tempo-gone")).toBeNull();

    await Bun.sleep(40);
    expect(deletedEmpty).toBe(true);
    expect(await vts.ownerOf("tempo-empty")).toBeNull();
  });
});

describe("VocalCommands /voc", () => {
  test("/voc kick reports error when disconnect fails instead of claiming success", async () => {
    const backend = BackendClient.withOptions({ transport: "direct", databaseUrl: "" });
    const vts = new VocalTempoService(backend);
    await backend.rpc("vocalTempo.create", { channelId: "tempo-1", ownerId: "owner-1" });

    const cmd = new VocalCommands(vts);
    const replies: Array<Record<string, unknown>> = [];
    const channel = { id: "tempo-1", type: ChannelType.GuildVoice, toString: () => "<#tempo-1>" };
    const interaction = {
      inCachedGuild: () => true,
      user: { id: "owner-1" },
      client: { user: { id: "bot-1" } },
      member: { voice: { channel } },
      guild: {
        members: {
          fetch: async () => ({
            voice: {
              channelId: "tempo-1",
              disconnect: async () => {
                throw new Error("Missing Permissions");
              },
            },
          }),
        },
      },
      reply: async (payload: Record<string, unknown>) => {
        replies.push(payload);
      },
    };

    await cmd.voc(
      "kick",
      { id: "target-1", toString: () => "<@target-1>" } as never,
      interaction as never,
    );
    expect(replies).toHaveLength(1);
    const embeds = replies[0]?.embeds as Array<{ data?: { title?: string } }> | undefined;
    const embedTitle = embeds?.[0]?.data?.title;
    expect(embedTitle).toContain("Expulsion impossible");
  });
});

describe("Discord event isolation & audit regressions", () => {
  test("AuditLog ignores bot-initiated voice moves and disconnects", async () => {
    let sent = 0;
    const logs = {
      makeEmbed: () => ({ addFields: () => ({}) }),
      send: async () => {
        sent++;
      },
    };
    const handler = new AuditLogEventHandler(logs as never, {} as never);
    const guild = {
      id: env.GUILD_ID,
      fetchAuditLogs: async () => ({
        entries: makeCollection([
          [
            "e1",
            {
              executor: { id: "bot-1" },
              createdTimestamp: Date.now(),
              action: AuditLogEvent.MemberMove,
            },
          ],
        ]),
      }),
    };

    await handler.onVoiceStateUpdate([
      { id: "u1", guild, channelId: "hub-1", client: { user: { id: "bot-1" } } } as never,
      { id: "u1", guild, channelId: "tempo-1", client: { user: { id: "bot-1" } } } as never,
    ]);
    await handler.onVoiceStateUpdate([
      { id: "u1", guild, channelId: "tempo-1", client: { user: { id: "bot-1" } } } as never,
      { id: "u1", guild, channelId: null, client: { user: { id: "bot-1" } } } as never,
    ]);
    expect(sent).toBe(0);
  });

  test("BioRole and NewsScan ignore secondary guilds", async () => {
    let roleTouched = false;
    const bio = new BioRoleEvent(new CronRegistry(), {
      getBool: async () => true,
    } as never);
    await bio.onPresence([
      null as never,
      {
        member: {
          id: "u1",
          guild: { id: "999999999999999999" },
          presence: { status: "online", activities: [] },
          roles: {
            cache: { has: () => true },
            add: async () => {
              roleTouched = true;
            },
            remove: async () => {
              roleTouched = true;
            },
          },
        },
      } as never,
    ]);
    expect(roleTouched).toBe(false);

    let newsSaved = false;
    const news = new NewsScanEvent(
      {
        saveFromDiscord: async () => {
          newsSaved = true;
          return true;
        },
        deleteBySourceUrl: async () => {
          newsSaved = true;
        },
      } as never,
      { getSnowflake: async () => "ch-1" } as never,
    );
    await news.onCreate([
      {
        inGuild: () => true,
        guildId: "999999999999999999",
        channelId: "ch-1",
        channel: { type: ChannelType.GuildAnnouncement },
        author: { bot: false },
        webhookId: null,
        url: "https://discord.com/channels/999/1/2",
      } as never,
    ]);
    expect(newsSaved).toBe(false);
  });
});
