#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * team-discord.ts — Startup-grade Discord collaboration CLI for category `1564390638177353880`.
 *
 * Commands:
 *   bun scripts/ops/team-discord.ts setup [--dry-run]
 *   bun scripts/ops/team-discord.ts status
 *   bun scripts/ops/team-discord.ts post --channel <slug> --title <t> --text <msg> [--kind info|success|warn|error]
 *   bun scripts/ops/team-discord.ts read --channel <slug> [--limit 10]
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  WORKSPACE_CHANNELS,
  WORKSPACE_CHANNEL_BY_SLUG,
  buildPrivateCategoryOverwrites,
  discordChannelTypeCode,
  resolveWorkspaceConfig,
  type WorkspaceChannelSlug,
} from "@aphrody/shenron-config/discord-workspace";

const DISCORD_API = "https://discord.com/api/v10";
const USER_AGENT = "ShenronTeamWorkspace/1.0 (https://dragonballfr.com)";

interface DiscordChannelObj {
  id: string;
  name: string;
  type: number;
  parent_id?: string | null;
  topic?: string | null;
  available_tags?: Array<{ id?: string; name: string }>;
}

function loadDiscordToken(): string | undefined {
  for (const key of ["DISCORD_TOKEN_SHENRON", "DISCORD_TOKEN"]) {
    const val = process.env[key]?.trim();
    if (val) return val;
  }
  const envPaths = [
    "/etc/shenron/bot.env",
    "/etc/shenron/server.env",
    join(process.cwd(), "apps/bot/.env"),
    join(process.cwd(), ".env"),
  ];
  for (const file of envPaths) {
    if (!existsSync(file)) continue;
    try {
      const text = readFileSync(file, "utf8");
      for (const line of text.split("\n")) {
        const m = /^(?:DISCORD_TOKEN_SHENRON|DISCORD_TOKEN)=(.+)$/.exec(line.trim());
        if (m?.[1]) {
          const cleaned = m[1].trim().replace(/^['"]|['"]$/g, "");
          if (cleaned) return cleaned;
        }
      }
    } catch {
      // Ignore unreadable system env files on non-root workstations.
    }
  }
  return undefined;
}

async function discordApi<T>(
  token: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${DISCORD_API}${path}`, {
    method,
    headers: {
      Authorization: `Bot ${token}`,
      "User-Agent": USER_AGENT,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Discord API ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

function flagValue(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

async function listCategoryChannels(
  token: string,
  guildId: string,
  categoryId: string,
): Promise<Map<string, DiscordChannelObj>> {
  const all = await discordApi<DiscordChannelObj[]>(token, "GET", `/guilds/${guildId}/channels`);
  const byName = new Map<string, DiscordChannelObj>();
  for (const ch of all) {
    if (ch.parent_id === categoryId) {
      byName.set(ch.name.toLowerCase(), ch);
    }
  }
  return byName;
}

async function cmdSetup(token: string, dryRun: boolean) {
  const cfg = resolveWorkspaceConfig(process.env);
  const existing = await listCategoryChannels(token, cfg.guildId, cfg.categoryId);
  const overwrites = buildPrivateCategoryOverwrites(cfg.guildId);
  const report: Array<{ slug: string; id: string; action: string }> = [];

  for (const spec of WORKSPACE_CHANNELS) {
    let ch = existing.get(spec.slug);
    if (!ch) {
      if (dryRun) {
        report.push({ slug: spec.slug, id: "(new)", action: "would_create" });
        continue;
      }
      ch = await discordApi<DiscordChannelObj>(token, "POST", `/guilds/${cfg.guildId}/channels`, {
        name: spec.slug,
        type: discordChannelTypeCode(spec.kind),
        parent_id: cfg.categoryId,
        topic: spec.topic,
        permission_overwrites: overwrites,
        ...(spec.kind === "forum" && spec.tags?.length
          ? { available_tags: spec.tags.map((name) => ({ name })) }
          : {}),
      });
      report.push({ slug: spec.slug, id: ch.id, action: "created" });
    } else {
      const patch: Record<string, unknown> = {};
      if ((ch.topic ?? "").trim() !== spec.topic) {
        patch.topic = spec.topic;
      }
      if (spec.kind === "forum" && spec.tags?.length) {
        const currentTags = new Set((ch.available_tags ?? []).map((t) => t.name.toLowerCase()));
        const missingTags = spec.tags.filter((t) => !currentTags.has(t.toLowerCase()));
        if (missingTags.length > 0) {
          patch.available_tags = [
            ...(ch.available_tags ?? []).map((t) =>
              t.id ? { id: t.id, name: t.name } : { name: t.name },
            ),
            ...missingTags.map((name) => ({ name })),
          ];
        }
      }
      if (Object.keys(patch).length > 0) {
        if (dryRun) {
          report.push({ slug: spec.slug, id: ch.id, action: "would_update_meta" });
        } else {
          await discordApi(token, "PATCH", `/channels/${ch.id}`, patch);
          report.push({ slug: spec.slug, id: ch.id, action: "updated_meta" });
        }
      } else {
        report.push({ slug: spec.slug, id: ch.id, action: "ok" });
      }
    }

    // Ensure pinned startup charter in text channels (idempotent: check existing pins first).
    if (!dryRun && ch && spec.kind === "text") {
      try {
        const pins = await discordApi<Array<{ id: string; content?: string }>>(
          token,
          "GET",
          `/channels/${ch.id}/pins`,
        );
        const alreadyPinned = pins.some((m) =>
          (m.content ?? "").includes(spec.charter.slice(0, 28)),
        );
        if (!alreadyPinned) {
          const msg = await discordApi<{ id: string }>(
            token,
            "POST",
            `/channels/${ch.id}/messages`,
            {
              content: `**#${spec.slug}** — ${spec.charter}`,
            },
          );
          await discordApi(token, "PUT", `/channels/${ch.id}/pins/${msg.id}`);
        }
      } catch {
        // Non-fatal if a channel has restricted pin permissions.
      }
    }
  }

  console.log(
    JSON.stringify({ ok: true, dryRun, categoryId: cfg.categoryId, channels: report }, null, 2),
  );
}

async function cmdStatus(token: string) {
  const cfg = resolveWorkspaceConfig(process.env);
  const existing = await listCategoryChannels(token, cfg.guildId, cfg.categoryId);
  const summary = WORKSPACE_CHANNELS.map((spec) => {
    const ch = existing.get(spec.slug);
    return {
      slug: spec.slug,
      present: Boolean(ch),
      id: ch?.id ?? spec.id ?? null,
      hasTopic: Boolean(ch?.topic),
      tags: ch?.available_tags?.map((t) => t.name) ?? [],
    };
  });
  console.log(JSON.stringify({ ok: true, categoryId: cfg.categoryId, summary }, null, 2));
}

async function cmdPost(token: string, args: string[]) {
  const slug = flagValue(args, "--channel") as WorkspaceChannelSlug | undefined;
  const title = flagValue(args, "--title") ?? "Shenron Workspace Update";
  const text = flagValue(args, "--text") ?? "";
  const kind = flagValue(args, "--kind") ?? "info";
  if (!slug || !(slug in WORKSPACE_CHANNEL_BY_SLUG)) {
    throw new Error(
      `Invalid --channel slug. Valid: ${WORKSPACE_CHANNELS.map((c) => c.slug).join(", ")}`,
    );
  }
  const cfg = resolveWorkspaceConfig(process.env);
  let channelId = cfg.channels[slug];
  if (!channelId) {
    const existing = await listCategoryChannels(token, cfg.guildId, cfg.categoryId);
    channelId = existing.get(slug)?.id;
  }
  if (!channelId) {
    throw new Error(
      `Channel #${slug} not found under category ${cfg.categoryId}. Run setup first.`,
    );
  }
  const color =
    kind === "success"
      ? 0x22c55e
      : kind === "error"
        ? 0xef4444
        : kind === "warn"
          ? 0xf59e0b
          : 0x3b82f6;
  const sent = await discordApi<{ id: string }>(token, "POST", `/channels/${channelId}/messages`, {
    embeds: [
      {
        title,
        description: text.slice(0, 3900),
        color,
        footer: { text: `dragonballfr · #${slug}` },
        timestamp: new Date().toISOString(),
      },
    ],
  });
  console.log(JSON.stringify({ ok: true, slug, channelId, messageId: sent.id }));
}

async function cmdRead(token: string, args: string[]) {
  const slug = flagValue(args, "--channel") as WorkspaceChannelSlug | undefined;
  const limit = Math.min(Math.max(Number(flagValue(args, "--limit") ?? 10) || 10, 1), 50);
  if (!slug || !(slug in WORKSPACE_CHANNEL_BY_SLUG)) {
    throw new Error(
      `Invalid --channel slug. Valid: ${WORKSPACE_CHANNELS.map((c) => c.slug).join(", ")}`,
    );
  }
  const cfg = resolveWorkspaceConfig(process.env);
  let channelId = cfg.channels[slug];
  if (!channelId) {
    const existing = await listCategoryChannels(token, cfg.guildId, cfg.categoryId);
    channelId = existing.get(slug)?.id;
  }
  if (!channelId) {
    throw new Error(`Channel #${slug} not found under category ${cfg.categoryId}.`);
  }
  const msgs = await discordApi<
    Array<{ id: string; content: string; timestamp: string; author?: { username?: string } }>
  >(token, "GET", `/channels/${channelId}/messages?limit=${limit}`);
  console.log(
    JSON.stringify(
      {
        ok: true,
        slug,
        channelId,
        messages: msgs.toReversed().map((m) => ({
          id: m.id,
          author: m.author?.username ?? "unknown",
          timestamp: m.timestamp,
          content: m.content,
        })),
      },
      null,
      2,
    ),
  );
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd || cmd === "--help" || cmd === "-h") {
    console.log(
      "Usage: bun scripts/ops/team-discord.ts <setup [--dry-run] | status | post --channel <slug> --title <t> --text <msg> [--kind info|success|warn|error] | read --channel <slug> [--limit 10]>",
    );
    return;
  }
  const token = loadDiscordToken();
  if (!token) {
    if (args.includes("--optional")) {
      console.log(JSON.stringify({ ok: true, skipped: "DISCORD_TOKEN not set" }));
      return;
    }
    throw new Error("DISCORD_TOKEN or DISCORD_TOKEN_SHENRON is required.");
  }
  if (cmd === "setup") return cmdSetup(token, args.includes("--dry-run"));
  if (cmd === "status") return cmdStatus(token);
  if (cmd === "post") return cmdPost(token, args);
  if (cmd === "read") return cmdRead(token, args);
  throw new Error(`Unknown command: ${cmd}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
