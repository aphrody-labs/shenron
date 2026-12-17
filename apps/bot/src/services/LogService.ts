// SPDX-License-Identifier: Apache-2.0
import { container, singleton } from "tsyringe";
import {
  ChannelType,
  Client,
  EmbedBuilder,
  PermissionFlagsBits,
  type AttachmentBuilder,
  type Guild,
  type TextChannel,
  type ColorResolvable,
} from "discord.js";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";
import { SettingsService } from "./SettingsService";

export type LogCategory =
  | "message"
  | "sanction"
  | "economy"
  | "joinLeave"
  | "invites"
  | "voice"
  | "members"
  | "structure"
  | "levelRole"
  | "ticket"
  | "modNotify"
  | "audit"
  | "games"
  | "commands";

export interface LogCategorySpec {
  readonly category: LogCategory;
  readonly label: string;
  readonly settingKey: string;
  readonly envFallback?: string;
  /** Regex patterns tested against normalized channel names (lowercase, accents & emojis stripped). */
  readonly namePatterns: readonly RegExp[];
  /** Ordered fallback categories used if this category has no dedicated channel yet. */
  readonly fallbackCategories: readonly LogCategory[];
}

export const LOG_CATEGORIES: readonly LogCategory[] = [
  "invites",
  "joinLeave",
  "message",
  "sanction",
  "members",
  "voice",
  "structure",
  "economy",
  "levelRole",
  "ticket",
  "games",
  "commands",
  "audit",
  "modNotify",
];

/**
 * Mapping `LogCategory` → setting key (priorité runtime) + env fallback + auto-détection par nom
 * de salon sur le serveur Discord + repli ordonné pour qu'aucun log ne soit jamais perdu en silence.
 */
export const CATEGORY_MAP: Record<LogCategory, LogCategorySpec> = {
  message: {
    category: "message",
    label: "Messages (édit/suppr/purge)",
    settingKey: "channel.log_message",
    envFallback: env.LOG_MESSAGE_CHANNEL_ID,
    namePatterns: [
      /\blogs?[-_]?messages?\b/,
      /\bmessages?[-_]?logs?\b/,
      /\blogs?[-_]?msg\b/,
      /\bmsg[-_]?logs?\b/,
    ],
    fallbackCategories: ["audit"],
  },
  sanction: {
    category: "sanction",
    label: "Sanctions & Modération",
    settingKey: "channel.log_sanction",
    envFallback: env.LOG_SANCTION_CHANNEL_ID,
    namePatterns: [
      /\blogs?[-_]?sanctions?\b/,
      /\bsanctions?[-_]?logs?\b/,
      /\blogs?[-_]?mod(?:eration)?\b/,
      /\bmod[-_]?logs?\b/,
    ],
    fallbackCategories: ["audit"],
  },
  economy: {
    category: "economy",
    label: "Économie & Zénis",
    settingKey: "channel.log_economy",
    envFallback: env.LOG_ECONOMY_CHANNEL_ID,
    namePatterns: [
      /\blogs?[-_]?econom(?:ie|y)\b/,
      /\beconom(?:ie|y)[-_]?logs?\b/,
      /\blogs?[-_]?eco\b/,
      /\blogs?[-_]?zenis?\b/,
    ],
    fallbackCategories: [],
  },
  joinLeave: {
    category: "joinLeave",
    label: "Arrivées & Départs",
    settingKey: "channel.log_join_leave",
    envFallback: env.LOG_JOIN_LEAVE_CHANNEL_ID,
    namePatterns: [
      /\blogs?[-_]?(?:join[-_]?leave|arrivees?|departs?|entrees?[-_]?sorties?|bienvenue)\b/,
      /\b(?:join[-_]?leave|arrivees?[-_]?departs?|entrees?[-_]?sorties?)[-_]?logs?\b/,
      /\bjoin[-_]?leave\b/,
    ],
    fallbackCategories: ["invites", "members"],
  },
  invites: {
    category: "invites",
    label: "Invitations (inviteur + compteur)",
    settingKey: "channel.log_invites",
    envFallback: undefined,
    namePatterns: [
      /\blogs?[-_]?invit(?:e|es|ations?)?\b/,
      /\binvit(?:e|es|ations?)[-_]?logs?\b/,
      /\bsuivi[-_]?invit(?:ations?)?\b/,
      /\binvitations?[-_]?track/,
    ],
    fallbackCategories: ["joinLeave"],
  },
  voice: {
    category: "voice",
    label: "Vocal (join/leave/durée/kick/mute)",
    settingKey: "channel.log_voice",
    namePatterns: [
      /\blogs?[-_]?(?:vocal|vocaux|voice|voc)\b/,
      /\b(?:vocal|vocaux|voice)[-_]?logs?\b/,
    ],
    fallbackCategories: ["audit"],
  },
  members: {
    category: "members",
    label: "Membres (rôles/pseudos/boosts)",
    settingKey: "channel.log_members",
    namePatterns: [
      /\blogs?[-_]?(?:membres?|members?|profils?)\b/,
      /\b(?:membres?|members?)[-_]?logs?\b/,
    ],
    fallbackCategories: ["audit", "sanction"],
  },
  structure: {
    category: "structure",
    label: "Structure (salons/rôles/webhooks/émojis)",
    settingKey: "channel.log_structure",
    namePatterns: [
      /\blogs?[-_]?(?:salons?[-_]?roles?|structure|serveur|server|roles?|salons?|channels?)\b/,
      /\b(?:salons?[-_]?roles?|structure|serveur)[-_]?logs?\b/,
    ],
    fallbackCategories: ["audit"],
  },
  levelRole: {
    category: "levelRole",
    label: "Niveaux & Rôles de palier",
    settingKey: "channel.log_level_role",
    envFallback: env.LOG_LEVEL_ROLE_CHANNEL_ID,
    namePatterns: [
      /\blogs?[-_]?(?:level|levels|niveaux?|xp|paliers?)\b/,
      /\b(?:level|niveaux?|xp)[-_]?logs?\b/,
    ],
    fallbackCategories: ["members"],
  },
  ticket: {
    category: "ticket",
    label: "Tickets & Support",
    settingKey: "channel.log_ticket",
    envFallback: env.LOG_TICKET_CHANNEL_ID,
    namePatterns: [/\blogs?[-_]?tickets?\b/, /\btickets?[-_]?logs?\b/],
    fallbackCategories: ["audit"],
  },
  modNotify: {
    category: "modNotify",
    label: "Alertes Modération & Anti-Raid",
    settingKey: "channel.mod_notify",
    envFallback: env.MOD_NOTIFY_CHANNEL_ID,
    namePatterns: [
      /\bmod[-_]?(?:notify|alertes?|notifs?)\b/,
      /\balertes?[-_]?mod(?:eration)?\b/,
      /\blogs?[-_]?alertes?\b/,
      /\banti[-_]?raid\b/,
    ],
    fallbackCategories: ["sanction"],
  },
  audit: {
    category: "audit",
    label: "Audit général",
    settingKey: "channel.log_audit",
    envFallback: undefined,
    namePatterns: [
      /\blogs?[-_]?(?:audit|general|serveur|global)\b/,
      /\baudit[-_]?logs?\b/,
      /^logs?$/,
    ],
    fallbackCategories: ["sanction"],
  },
  games: {
    category: "games",
    label: "Casino & Mini-jeux",
    settingKey: "channel.log_games",
    namePatterns: [/\blogs?[-_]?(?:casino|jeux|games?)\b/, /\b(?:casino|jeux|games?)[-_]?logs?\b/],
    fallbackCategories: ["economy"],
  },
  commands: {
    category: "commands",
    label: "Commandes bot & Entrées suspectes",
    settingKey: "channel.log_commands",
    namePatterns: [
      /\blogs?[-_]?(?:bot|commandes?|commands?|cmd)\b/,
      /\b(?:bot|commandes?|commands?)[-_]?logs?\b/,
    ],
    fallbackCategories: ["audit"],
  },
};

export type LogResolutionSource = "setting" | "env" | "auto" | "fallback" | "none";

export interface ResolvedLogRoute {
  category: LogCategory;
  label: string;
  settingKey: string;
  channelId: string | undefined;
  channelName: string | null;
  source: LogResolutionSource;
  fallbackFrom?: LogCategory;
  canSend: boolean;
  missingPerms: string[];
}

/**
 * Normalizes a Discord channel name by removing emojis, bullets (`・`, `┃`, `│`),
 * diacritics and collapsing separators into single hyphens.
 * Example: `"📨・logs-invitations"` -> `"logs-invitations"`.
 */
export function normalizeChannelName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Matches a category against a list of text/announcement channels by normalized name. */
export function matchChannelByName(
  category: LogCategory,
  channels: Iterable<{ id: string; name: string; type?: number }>,
): { id: string; name: string } | null {
  const spec = CATEGORY_MAP[category];
  for (const ch of channels) {
    if (
      ch.type !== undefined &&
      ch.type !== ChannelType.GuildText &&
      ch.type !== ChannelType.GuildAnnouncement
    ) {
      continue;
    }
    const norm = normalizeChannelName(ch.name);
    if (!norm) continue;
    for (const pattern of spec.namePatterns) {
      if (pattern.test(norm)) {
        return { id: ch.id, name: ch.name };
      }
    }
  }
  return null;
}

@singleton()
export class LogService {
  private autoCache = new Map<LogCategory, { channelId: string | null; ts: number }>();
  private warnedMissing = new Set<string>();
  private readonly AUTO_CACHE_TTL_MS = 60_000;

  /** Clears cached auto-discovery results (e.g. after `/admin logs action:autobind` or channel edits). */
  invalidateCache(): void {
    this.autoCache.clear();
    this.warnedMissing.clear();
  }

  private resolveDirectChannelFromGuild(
    guild: Guild | undefined,
    category: LogCategory,
  ): { id: string; name: string } | null {
    if (!guild) return null;
    const cached = this.autoCache.get(category);
    if (cached && Date.now() - cached.ts < this.AUTO_CACHE_TTL_MS) {
      if (!cached.channelId) return null;
      const ch = guild.channels.cache.get(cached.channelId);
      return ch ? { id: ch.id, name: ch.name } : null;
    }
    const matched = matchChannelByName(category, guild.channels.cache.values());
    this.autoCache.set(category, { channelId: matched?.id ?? null, ts: Date.now() });
    return matched;
  }

  private async resolveDirect(
    client: Client | undefined,
    category: LogCategory,
  ): Promise<{ channelId: string; source: "setting" | "env" | "auto" } | null> {
    const map = CATEGORY_MAP[category];
    const settings = container.resolve(SettingsService);
    const override = await settings.getSnowflake(map.settingKey).catch(() => undefined);
    if (override) return { channelId: override, source: "setting" };

    if (map.envFallback) return { channelId: map.envFallback, source: "env" };

    const guild = client?.guilds?.cache?.get(env.GUILD_ID);
    const auto = this.resolveDirectChannelFromGuild(guild, category);
    if (auto) return { channelId: auto.id, source: "auto" };

    return null;
  }

  /** Resolves the final channel ID for a category (setting -> env -> auto-discovery -> fallback). */
  async resolveChannelId(category: LogCategory, client?: Client): Promise<string | undefined> {
    const direct = await this.resolveDirect(client, category);
    if (direct) return direct.channelId;

    const visited = new Set<LogCategory>([category]);
    const queue = [...CATEGORY_MAP[category].fallbackCategories];
    while (queue.length > 0) {
      const fb = queue.shift()!;
      if (visited.has(fb)) continue;
      visited.add(fb);
      const hit = await this.resolveDirect(client, fb);
      if (hit) return hit.channelId;
      for (const next of CATEGORY_MAP[fb].fallbackCategories) {
        if (!visited.has(next)) queue.push(next);
      }
    }
    return undefined;
  }

  /** Returns full routing & permission diagnostics for a single category. */
  async inspectCategory(client: Client, category: LogCategory): Promise<ResolvedLogRoute> {
    const spec = CATEGORY_MAP[category];
    const guild = client.guilds.cache.get(env.GUILD_ID);

    let channelId: string | undefined;
    let source: LogResolutionSource = "none";
    let fallbackFrom: LogCategory | undefined;

    const direct = await this.resolveDirect(client, category);
    if (direct) {
      channelId = direct.channelId;
      source = direct.source;
    } else {
      const visited = new Set<LogCategory>([category]);
      const queue = [...spec.fallbackCategories];
      while (queue.length > 0) {
        const fb = queue.shift()!;
        if (visited.has(fb)) continue;
        visited.add(fb);
        const hit = await this.resolveDirect(client, fb);
        if (hit) {
          channelId = hit.channelId;
          source = "fallback";
          fallbackFrom = fb;
          break;
        }
        for (const next of CATEGORY_MAP[fb].fallbackCategories) {
          if (!visited.has(next)) queue.push(next);
        }
      }
    }

    let channelName: string | null = null;
    let canSend = false;
    const missingPerms: string[] = [];

    if (channelId) {
      const ch =
        guild?.channels.cache.get(channelId) ??
        (await client.channels.fetch(channelId).catch(() => null));
      if (ch && ch.isSendable()) {
        channelName = "name" in ch && typeof ch.name === "string" ? ch.name : channelId;
        canSend = true;
        if (
          "guild" in ch &&
          ch.guild &&
          "permissionsFor" in ch &&
          typeof ch.permissionsFor === "function"
        ) {
          const me = ch.guild.members?.me;
          const perms = me ? ch.permissionsFor(me) : null;
          if (perms) {
            if (!perms.has(PermissionFlagsBits.ViewChannel)) missingPerms.push("ViewChannel");
            if (!perms.has(PermissionFlagsBits.SendMessages)) missingPerms.push("SendMessages");
            if (!perms.has(PermissionFlagsBits.EmbedLinks)) missingPerms.push("EmbedLinks");
            if (missingPerms.length > 0) canSend = false;
          }
        }
      } else {
        missingPerms.push("Salon introuvable ou non textuel");
      }
    }

    return {
      category,
      label: spec.label,
      settingKey: spec.settingKey,
      channelId,
      channelName,
      source,
      fallbackFrom,
      canSend,
      missingPerms,
    };
  }

  /** Inspects all 14 log categories on the primary guild. */
  async inspectAll(client: Client): Promise<ResolvedLogRoute[]> {
    const guild = client.guilds.cache.get(env.GUILD_ID);
    if (guild) {
      await guild.channels.fetch().catch(() => null);
    }
    this.invalidateCache();
    return Promise.all(LOG_CATEGORIES.map((cat) => this.inspectCategory(client, cat)));
  }

  /**
   * Scans the guild for log channels matching each category's naming patterns and
   * persists any unset `channel.log_*` setting into `SettingsService`.
   * Never overwrites a channel already configured explicitly by an admin.
   */
  async autoBindGuildChannels(
    client: Client,
    options: { persist?: boolean; force?: boolean } = {},
  ): Promise<{
    bound: Array<{
      category: LogCategory;
      settingKey: string;
      channelId: string;
      channelName: string;
    }>;
    alreadyConfigured: LogCategory[];
    unmatched: LogCategory[];
  }> {
    const persist = options.persist ?? true;
    const force = options.force ?? false;
    const guild = client.guilds.cache.get(env.GUILD_ID);
    if (!guild) {
      return { bound: [], alreadyConfigured: [], unmatched: [...LOG_CATEGORIES] };
    }
    await guild.channels.fetch().catch(() => null);
    this.invalidateCache();

    const settings = container.resolve(SettingsService);
    const bound: Array<{
      category: LogCategory;
      settingKey: string;
      channelId: string;
      channelName: string;
    }> = [];
    const alreadyConfigured: LogCategory[] = [];
    const unmatched: LogCategory[] = [];

    for (const cat of LOG_CATEGORIES) {
      const spec = CATEGORY_MAP[cat];
      const existing = await settings.getSnowflake(spec.settingKey).catch(() => undefined);
      if (existing && !force) {
        const existsOnGuild = guild.channels.cache.has(existing);
        if (existsOnGuild) {
          alreadyConfigured.push(cat);
          continue;
        }
      }
      const matched = matchChannelByName(cat, guild.channels.cache.values());
      if (!matched) {
        unmatched.push(cat);
        continue;
      }
      if (persist) {
        await settings.set(spec.settingKey, matched.id).catch((err) => {
          logger.warn(
            { err, cat, channelId: matched.id },
            "Failed to persist auto-bound log channel",
          );
        });
      }
      this.autoCache.set(cat, { channelId: matched.id, ts: Date.now() });
      bound.push({
        category: cat,
        settingKey: spec.settingKey,
        channelId: matched.id,
        channelName: matched.name,
      });
    }

    return { bound, alreadyConfigured, unmatched };
  }

  async send(
    client: Client,
    category: LogCategory,
    embed: EmbedBuilder,
    files?: AttachmentBuilder[],
  ): Promise<boolean> {
    const channelId = await this.resolveChannelId(category, client);
    if (!channelId) {
      if (!this.warnedMissing.has(category)) {
        this.warnedMissing.add(category);
        logger.warn(
          { category, settingKey: CATEGORY_MAP[category].settingKey },
          "No log channel resolved for category (configure via /admin logs autobind or /config channel)",
        );
      }
      return false;
    }
    try {
      const guild = client.guilds.cache.get(env.GUILD_ID);
      if (!guild && client.guilds.cache.size > 0) return false;
      const ch = guild?.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId));
      if (!ch?.isSendable()) return false;
      if (
        "guild" in ch &&
        ch.guild &&
        "permissionsFor" in ch &&
        typeof ch.permissionsFor === "function"
      ) {
        const me = ch.guild.members?.me;
        if (me) {
          const perms = ch.permissionsFor(me);
          if (
            perms &&
            (!perms.has(PermissionFlagsBits.ViewChannel) ||
              !perms.has(PermissionFlagsBits.SendMessages) ||
              !perms.has(PermissionFlagsBits.EmbedLinks))
          ) {
            logger.warn(
              { category, channelId },
              "Skipping log send: missing ViewChannel/SendMessages/EmbedLinks permission",
            );
            return false;
          }
        }
      }
      await (ch as TextChannel).send({
        embeds: [embed],
        ...(files?.length ? { files } : {}),
      });
      return true;
    } catch (err) {
      logger.warn({ err, category, channelId }, "Failed to send log");
      return false;
    }
  }

  makeEmbed(title: string, color: ColorResolvable = 0x5865f2): EmbedBuilder {
    return new EmbedBuilder().setTitle(title).setColor(color).setTimestamp();
  }
}
