// SPDX-License-Identifier: Apache-2.0
import { container, singleton } from "tsyringe";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  ContainerBuilder,
  EmbedBuilder,
  FileBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  OverwriteType,
  PermissionFlagsBits,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
  type AttachmentBuilder,
  type ColorResolvable,
  type Guild,
  type MessageCreateOptions,
  type TextChannel,
} from "discord.js";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";
import { SettingsService } from "./SettingsService";
import { formatWrittenIdentity } from "./NameHistoryService";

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
      /\blogs?[-_]?(?:salons?[-_]?roles?|structure|roles?|salons?|channels?)\b/,
      /\b(?:salons?[-_]?roles?|structure)[-_]?logs?\b/,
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

export interface DailyLogStats {
  day: string;
  counts: Partial<Record<LogCategory, number>>;
  joins: number;
  leaves: number;
  bulkPurges: number;
  raidAlerts: number;
  topInviters: Record<string, number>;
}

const DAILY_STATS_KEY = "engage.logs.daily_stats";
const LAST_DIGEST_DAY_KEY = "engage.logs.last_digest_day";

/** Parses a comma/space/newline-separated string of Discord snowflakes into a clean Set. */
export function parseSnowflakeList(raw: string | null | undefined): Set<string> {
  if (!raw) return new Set();
  const matches = raw.match(/\d{17,20}/g);
  return new Set(matches ?? []);
}

/** Returns current YYYY-MM-DD date string in Europe/Paris timezone. */
export function parisDateKey(now = Date.now()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(now));
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

/** Returns current { hour, minute } in Europe/Paris timezone. */
export function parisHourMinute(now = Date.now()): { hour: number; minute: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Paris",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(now));
    const hour = Number.parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
    const minute = Number.parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
    return { hour: Number.isFinite(hour) ? hour : 0, minute: Number.isFinite(minute) ? minute : 0 };
  } catch {
    const d = new Date(now);
    return { hour: d.getUTCHours(), minute: d.getUTCMinutes() };
  }
}

/** One-click staff moderation row attached under recent-account join alerts & suspicious events. */
export function buildLogModActionRow(userId: string): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`logact:dossier:${userId}`)
      .setLabel("Dossier")
      .setEmoji("🔍")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`modpro:mute1h:${userId}`)
      .setLabel("Mute 1h")
      .setEmoji("🔇")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`logact:jail24h:${userId}`)
      .setLabel("Jail 24h")
      .setEmoji("⛓️")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`logact:kick:${userId}`)
      .setLabel("Kick")
      .setEmoji("🥾")
      .setStyle(ButtonStyle.Danger),
  );
}

/** One-click Anti-Raid lockdown button row attached under join-burst alerts. */
export function buildRaidLockdownRow(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("logact:lockdown")
      .setLabel("Activer Lockdown")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger),
  );
}

export interface LogCategoryVisual {
  readonly badge: string;
  readonly shortLabel: string;
  readonly defaultColor: number;
}

/** Visual identity (eyebrow badge, short header label, default accent color) per log category. */
export const CATEGORY_VISUALS: Record<LogCategory, LogCategoryVisual> = {
  message: { badge: "💬", shortLabel: "MESSAGES", defaultColor: 0xfbbf24 },
  sanction: { badge: "🛡️", shortLabel: "SANCTIONS", defaultColor: 0xef4444 },
  economy: { badge: "💱", shortLabel: "ÉCONOMIE", defaultColor: 0xf59e0b },
  joinLeave: { badge: "🚦", shortLabel: "ARRIVÉES & DÉPARTS", defaultColor: 0x22c55e },
  invites: { badge: "📨", shortLabel: "INVITATIONS", defaultColor: 0x38bdf8 },
  voice: { badge: "🔊", shortLabel: "VOCAL", defaultColor: 0x38bdf8 },
  members: { badge: "👤", shortLabel: "MEMBRES", defaultColor: 0xa855f7 },
  structure: { badge: "🏗️", shortLabel: "STRUCTURE", defaultColor: 0xf59e0b },
  levelRole: { badge: "🎚️", shortLabel: "NIVEAUX & PALIERS", defaultColor: 0xa855f7 },
  ticket: { badge: "🎫", shortLabel: "TICKETS", defaultColor: 0x0ea5e9 },
  modNotify: { badge: "🚨", shortLabel: "ALERTE MODÉRATION", defaultColor: 0xef4444 },
  audit: { badge: "📊", shortLabel: "AUDIT & BILAN", defaultColor: 0x38bdf8 },
  games: { badge: "🎮", shortLabel: "JEUX & ARÈNE", defaultColor: 0xf59e0b },
  commands: { badge: "🤖", shortLabel: "COMMANDES BOT", defaultColor: 0x6366f1 },
};

const IMAGE_FILE_RE = /\.(?:png|jpe?g|gif|webp)$/i;
const MESSAGE_LINK_RE =
  /\s*·?\s*\[([^\]]+)\]\((https:\/\/(?:ptb\.|canary\.)?discord\.com\/channels\/\d+\/\d+\/\d+)\)/;
const QUOTED_FIELD_RE = /^(?:avant|apr[eè]s|contenu|raison|motif|raison de base|aper[cç]u)/i;
const TARGET_USER_FIELD_RE =
  /^(?:cible|membre|membre arriv[eé]|membre parti|joueur|recruteur|auteur|compte|acheteur|b[eé]n[eé]ficiaire)/i;
const PROFILE_BUTTON_CATEGORIES: ReadonlySet<LogCategory> = new Set([
  "sanction",
  "joinLeave",
  "members",
  "invites",
  "modNotify",
  "levelRole",
  "economy",
]);
const SITE_PROFILE_BASE = "https://dragonballfr.com/profile";
const V2_MAX_TEXT_BUDGET = 3_750;

export type LogUserLookup = (userId: string) => {
  id: string;
  username?: string | null;
  globalName?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
} | null;

/**
 * Enriches plain `<@userId>` mentions with their written display name + `@username` + ID
 * so historical logs remain searchable and readable even if the user renames or leaves.
 */
export function enrichMentionsWithWrittenNames(text: string, lookup?: LogUserLookup): string {
  if (!lookup || !text.includes("<@")) return text;
  // Match `<@123...>` plus an optional immediate `(\`123...\`)` or `(123...)` suffix,
  // skipping mentions that are already followed by a written name (`· **` or `(@`).
  return text.replace(
    /<@!?(\d{17,20})>(?:\s*\(`?\1`?\))?(?!\s*(?:·\s*\*\*|\(@))/g,
    (full, id: string) => {
      const info = lookup(id);
      if (!info || (!info.username && !info.displayName && !info.globalName)) return full;
      return formatWrittenIdentity(info);
    },
  );
}

/** Extracts the primary target Discord user ID from log fields or description for quick profile links. */
export function extractTargetUserId(
  fields: ReadonlyArray<{ name: string; value: string }>,
  description?: string,
): string | null {
  for (const f of fields) {
    if (!TARGET_USER_FIELD_RE.test(f.name)) continue;
    const m = /<@!?(\d{17,20})>/.exec(f.value);
    if (m?.[1]) return m[1];
  }
  if (description) {
    const m = /<@!?(\d{17,20})>/.exec(description);
    if (m?.[1]) return m[1];
  }
  return null;
}

function makeClientUserLookup(client?: Client): LogUserLookup | undefined {
  if (!client) return undefined;
  const guild = client.guilds?.cache?.get(env.GUILD_ID);
  return (userId: string) => {
    const member = guild?.members?.cache?.get(userId);
    const user = member?.user ?? client.users?.cache?.get(userId);
    if (!user && !member) return null;
    return {
      id: userId,
      username: user?.username ?? null,
      globalName: user?.globalName ?? null,
      displayName: member?.displayName ?? user?.globalName ?? user?.username ?? null,
      avatarUrl: typeof user?.displayAvatarURL === "function" ? user.displayAvatarURL() : null,
    };
  };
}

function trimText(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function formatBlockquote(raw: string, max: number): string {
  const clipped = trimText(raw.trim(), max);
  return clipped
    .split("\n")
    .map((line) => (line.startsWith(">") ? line : `> ${line}`))
    .join("\n");
}

function resolveNumericColor(color: number | undefined, fallback: number): number {
  if (typeof color === "number" && Number.isFinite(color) && color >= 0 && color <= 0xffffff) {
    return color;
  }
  return fallback;
}

/**
 * Renders any Shenron log `EmbedBuilder` (plus optional attachments and action rows) into a
 * modern Discord Components V2 `ContainerBuilder` payload: colored left accent bar, category
 * eyebrow + relative timestamp, right-floated avatar thumbnail via `SectionBuilder`, clean
 * grouped metadata, quoted content/diff blocks, native `MediaGalleryBuilder`/`FileBuilder`
 * attachments, and embedded staff action / jump-link buttons.
 */
export function buildLogContainerV2(
  category: LogCategory,
  embed: EmbedBuilder,
  options: {
    files?: AttachmentBuilder[];
    components?: ActionRowBuilder<ButtonBuilder>[];
    userLookup?: LogUserLookup;
  } = {},
): MessageCreateOptions {
  const data = embed.toJSON();
  const visual = CATEGORY_VISUALS[category];
  const accent = resolveNumericColor(data.color, visual.defaultColor);
  const lookup = options.userLookup;

  const tsMs = data.timestamp ? Date.parse(data.timestamp) : Date.now();
  const unix = Math.floor((Number.isFinite(tsMs) ? tsMs : Date.now()) / 1000);

  const card = new ContainerBuilder().setAccentColor(accent);
  let remainingBudget = V2_MAX_TEXT_BUDGET;
  const consume = (text: string, maxCap: number): string => {
    const allowed = Math.min(maxCap, Math.max(0, remainingBudget));
    if (allowed <= 0) return "";
    const out = trimText(text, allowed);
    remainingBudget -= out.length;
    return out;
  };

  // Extract optional Discord jump link from fields so it becomes a crisp Link button,
  // and enrich user mentions with their written username/displayName.
  let jumpLink: { label: string; url: string } | null = null;
  const rawFields: Array<{ name: string; value: string; inline: boolean }> = [];
  for (const f of data.fields ?? []) {
    let val = f.value ?? "";
    if (!jumpLink) {
      const m = MESSAGE_LINK_RE.exec(val);
      if (m?.[2]) {
        jumpLink = { label: m[1] || "Voir le message", url: m[2] };
        val = val.replace(MESSAGE_LINK_RE, "").trim() || "—";
      }
    }
    if (lookup && !QUOTED_FIELD_RE.test(f.name)) {
      val = enrichMentionsWithWrittenNames(val, lookup);
    }
    rawFields.push({ name: f.name, value: val, inline: Boolean(f.inline) });
  }

  const enrichedDescription =
    data.description?.trim() && lookup
      ? enrichMentionsWithWrittenNames(data.description.trim(), lookup)
      : data.description?.trim();

  const targetUserId = extractTargetUserId(rawFields, enrichedDescription);

  // Partition fields: short inline metadata stays compact near the header; long/block fields
  // sit cleanly below a subtle separator.
  const compactMeta: Array<{ name: string; value: string }> = [];
  const detailBlocks: Array<{ name: string; value: string }> = [];
  for (const field of rawFields) {
    const isLong =
      !field.inline ||
      field.value.includes("\n") ||
      field.value.length > 120 ||
      QUOTED_FIELD_RE.test(field.name);
    if (isLong) detailBlocks.push({ name: field.name, value: field.value });
    else compactMeta.push({ name: field.name, value: field.value });
  }

  const eyebrow = `-# ${visual.badge} ${visual.shortLabel} · <t:${unix}:T> · <t:${unix}:R>`;
  const heading = data.title ? `### ${data.title}` : `### ${visual.badge} ${visual.shortLabel}`;
  const headerLines = [eyebrow, heading];
  if (enrichedDescription) {
    headerLines.push(trimText(enrichedDescription, 900));
  }

  // Group compact inline fields into neat 2-column-like lines separated by ` · `.
  if (compactMeta.length > 0) {
    const metaLines: string[] = [];
    for (let i = 0; i < compactMeta.length; i += 2) {
      const left = compactMeta[i]!;
      const right = compactMeta[i + 1];
      if (right && left.value.length + right.value.length < 90) {
        metaLines.push(`**${left.name}** : ${left.value}  ·  **${right.name}** : ${right.value}`);
      } else {
        metaLines.push(`**${left.name}** : ${left.value}`);
        if (right) metaLines.push(`**${right.name}** : ${right.value}`);
      }
    }
    headerLines.push("", ...metaLines);
  }

  const headerText = consume(headerLines.join("\n"), 1_800);
  const autoAvatar =
    !data.thumbnail?.url && targetUserId ? lookup?.(targetUserId)?.avatarUrl : null;
  const thumbUrl = data.thumbnail?.url || autoAvatar || undefined;
  const hasValidThumb = Boolean(thumbUrl && /^https?:\/\//.test(thumbUrl));

  if (hasValidThumb && thumbUrl) {
    card.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerText))
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(thumbUrl).setDescription(visual.shortLabel),
        ),
    );
  } else {
    card.addTextDisplayComponents(new TextDisplayBuilder().setContent(headerText));
  }

  // Detailed / multi-line / diff blocks separated cleanly from the header.
  if (detailBlocks.length > 0 && remainingBudget > 60) {
    card.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    const detailTextParts: string[] = [];
    for (const block of detailBlocks) {
      if (remainingBudget <= 40) break;
      const body = QUOTED_FIELD_RE.test(block.name)
        ? formatBlockquote(block.value, Math.min(750, remainingBudget - block.name.length - 12))
        : trimText(block.value.trim(), Math.min(750, remainingBudget - block.name.length - 12));
      const chunk = consume(`**${block.name}**\n${body}`, 820);
      if (chunk) detailTextParts.push(chunk);
    }
    if (detailTextParts.length > 0) {
      card.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(detailTextParts.join("\n\n")),
      );
    }
  }

  // Embed image + image/file attachments rendered natively inside the V2 container.
  const files = options.files ?? [];
  const galleryUrls: string[] = [];
  const fileUrls: string[] = [];
  if (data.image?.url && /^https?:\/\//.test(data.image.url)) {
    galleryUrls.push(data.image.url);
  }
  for (let i = 0; i < files.length; i++) {
    const file = files[i]!;
    const fileName = file.name || `attachment-${i}`;
    if (!file.name) file.setName(fileName);
    if (IMAGE_FILE_RE.test(fileName)) {
      galleryUrls.push(`attachment://${fileName}`);
    } else {
      fileUrls.push(`attachment://${fileName}`);
    }
  }
  if (galleryUrls.length > 0) {
    card.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        ...galleryUrls.slice(0, 10).map((url) => new MediaGalleryItemBuilder().setURL(url)),
      ),
    );
  }
  for (const url of fileUrls.slice(0, 5)) {
    card.addFileComponents(new FileBuilder().setURL(url));
  }

  // Action rows (staff buttons + optional jump-to-message & DBFR profile link buttons).
  const actionRows: ActionRowBuilder<ButtonBuilder>[] = [...(options.components ?? [])];
  const appendButton = (btn: ButtonBuilder) => {
    const lastRow = actionRows.at(-1);
    if (lastRow && lastRow.components.length < 5) {
      lastRow.addComponents(btn);
    } else if (actionRows.length < 2) {
      actionRows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(btn));
    }
  };
  if (jumpLink) {
    appendButton(
      new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel(jumpLink.label === "Aller au message" ? "Voir le message" : jumpLink.label)
        .setEmoji("🔗")
        .setURL(jumpLink.url),
    );
  }
  if (targetUserId && PROFILE_BUTTON_CATEGORIES.has(category)) {
    const alreadyHasProfile = actionRows.some((row) =>
      row.components.some((c) => {
        const j = c.toJSON() as { url?: string };
        return typeof j.url === "string" && j.url.includes("/profile/");
      }),
    );
    if (!alreadyHasProfile) {
      appendButton(
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel("Voir profil DBFR")
          .setEmoji("🐉")
          .setURL(`${SITE_PROFILE_BASE}/${targetUserId}?member=1`),
      );
    }
  }

  if (actionRows.length > 0) {
    card.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    for (const row of actionRows) {
      card.addActionRowComponents(row);
    }
  }

  if (data.footer?.text && remainingBudget > 20) {
    const footerLine = consume(`-# ${data.footer.text} · Shenron Logs`, 220);
    if (footerLine) {
      card.addTextDisplayComponents(new TextDisplayBuilder().setContent(footerLine));
    }
  }

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [card],
    allowedMentions: { parse: [] },
    ...(files.length > 0 ? { files } : {}),
  };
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
  private dailyStats: DailyLogStats | null = null;
  private dailyDirty = false;
  private lastDailyFlush = 0;

  /** Clears cached auto-discovery results (e.g. after `/admin logs action:autobind` or channel edits). */
  invalidateCache(): void {
    this.autoCache.clear();
    this.warnedMissing.clear();
  }

  /**
   * Checks whether a channel or any member role is listed in `logs.ignore_channels`
   * or `logs.ignore_roles` (configurable via `/config`).
   */
  async isIgnored(opts: {
    channelId?: string | null;
    roleIds?: Iterable<string> | null;
  }): Promise<boolean> {
    const settings = container.resolve(SettingsService);
    const [rawChannels, rawRoles] = await Promise.all([
      settings.getString("logs.ignore_channels", "").catch(() => ""),
      settings.getString("logs.ignore_roles", "").catch(() => ""),
    ]);
    if (opts.channelId && rawChannels) {
      if (parseSnowflakeList(rawChannels).has(opts.channelId)) return true;
    }
    if (opts.roleIds && rawRoles) {
      const ignoredRoles = parseSnowflakeList(rawRoles);
      if (ignoredRoles.size > 0) {
        for (const rid of opts.roleIds) {
          if (ignoredRoles.has(rid)) return true;
        }
      }
    }
    return false;
  }

  private emptyDailyStats(day: string): DailyLogStats {
    return {
      day,
      counts: {},
      joins: 0,
      leaves: 0,
      bulkPurges: 0,
      raidAlerts: 0,
      topInviters: {},
    };
  }

  async getDailyStats(now = Date.now()): Promise<DailyLogStats> {
    const today = parisDateKey(now);
    if (this.dailyStats && this.dailyStats.day === today) {
      return this.dailyStats;
    }
    const settings = container.resolve(SettingsService);
    const raw = await settings.getRaw(DAILY_STATS_KEY).catch(() => undefined);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DailyLogStats;
        if (parsed && parsed.day === today) {
          this.dailyStats = {
            ...this.emptyDailyStats(today),
            ...parsed,
            counts: parsed.counts ?? {},
            topInviters: parsed.topInviters ?? {},
          };
          return this.dailyStats;
        }
      } catch {
        // Ignore malformed cache and start fresh for today.
      }
    }
    this.dailyStats = this.emptyDailyStats(today);
    return this.dailyStats;
  }

  private async flushDailyStats(force = false): Promise<void> {
    if (!this.dailyStats || (!this.dailyDirty && !force)) return;
    const now = Date.now();
    if (!force && now - this.lastDailyFlush < 30_000) return;
    this.dailyDirty = false;
    this.lastDailyFlush = now;
    const settings = container.resolve(SettingsService);
    await settings.set(DAILY_STATS_KEY, JSON.stringify(this.dailyStats)).catch(() => null);
  }

  /** Increments structured daily metrics used for the 23h55 Europe/Paris digest. */
  async recordDailyMetric(
    metric: "join" | "leave" | "bulkPurge" | "raidAlert",
    inviterId?: string | null,
    now = Date.now(),
  ): Promise<void> {
    const stats = await this.getDailyStats(now);
    if (metric === "join") {
      stats.joins++;
      if (inviterId) {
        stats.topInviters[inviterId] = (stats.topInviters[inviterId] ?? 0) + 1;
      }
    } else if (metric === "leave") {
      stats.leaves++;
    } else if (metric === "bulkPurge") {
      stats.bulkPurges++;
    } else if (metric === "raidAlert") {
      stats.raidAlerts++;
    }
    this.dailyDirty = true;
    await this.flushDailyStats(false);
  }

  /** Builds the daily digest embed from aggregated counters (rendered in V2 by `send()`). */
  buildDailyDigestEmbed(stats: DailyLogStats): EmbedBuilder {
    const net = stats.joins - stats.leaves;
    const netLabel = net > 0 ? `+${net} 📈` : net < 0 ? `${net} 📉` : "0 ➖";
    const medals = ["🥇", "🥈", "🥉"];
    const topRecruiters = Object.entries(stats.topInviters)
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(
        ([id, count], idx) => `${medals[idx] ?? `${idx + 1}.`} <@${id}> — **${count}** arrivée(s)`,
      )
      .join("\n");

    const msgLogs = stats.counts.message ?? 0;
    const sanctions = stats.counts.sanction ?? 0;
    const voiceEvents = stats.counts.voice ?? 0;
    const memberUpdates = stats.counts.members ?? 0;
    const structureUpdates = stats.counts.structure ?? 0;
    const levelUps = stats.counts.levelRole ?? 0;
    const gamesEvents = stats.counts.games ?? 0;
    const totalLogged = Object.values(stats.counts).reduce((sum, n) => sum + (n ?? 0), 0);

    return this.makeEmbed(`📊 Bilan quotidien des logs — ${stats.day}`, 0x38bdf8)
      .setDescription(
        `Synthèse automatique de l'activité journalisée aujourd'hui (**${totalLogged}** événements enregistrés sur les salons de logs).`,
      )
      .addFields(
        {
          name: "👥 Mouvements membres",
          value: `🟢 Arrivées : **${stats.joins}** · 🔴 Départs : **${stats.leaves}** · Bilan net : **${netLabel}**`,
          inline: false,
        },
        {
          name: "📨 Top 3 recruteurs du jour",
          value: topRecruiters || "*Aucune invitation suivie aujourd'hui.*",
          inline: false,
        },
        {
          name: "🛡️ Modération & Sécurité",
          value: `Sanctions : **${sanctions}** · Anti-Raid : **${stats.raidAlerts}**`,
          inline: true,
        },
        {
          name: "💬 Messages",
          value: `Édit/Suppr : **${msgLogs}** · Purges : **${stats.bulkPurges}**`,
          inline: true,
        },
        {
          name: "🔊 Vocal & Activité",
          value: `Vocal : **${voiceEvents}** · Membres : **${memberUpdates}** · Structure : **${structureUpdates}** · Niveaux : **${levelUps}** · Jeux : **${gamesEvents}**`,
          inline: false,
        },
      )
      .setFooter({ text: `Synthèse journalière Europe/Paris · ${stats.day}` });
  }

  /**
   * Publishes the daily digest once per Europe/Paris day when local time reaches 23:50+
   * (or immediately when `force: true` is passed from `/admin logs action:digest`).
   */
  async maybeSendDailyDigest(
    client: Client,
    options: { now?: number; force?: boolean } = {},
  ): Promise<{ sent: boolean; day: string; reason: string }> {
    const now = options.now ?? Date.now();
    const today = parisDateKey(now);
    const { hour, minute } = parisHourMinute(now);
    const settings = container.resolve(SettingsService);

    if (!options.force) {
      if (hour < 23 || minute < 50) {
        return { sent: false, day: today, reason: "before-window" };
      }
      const lastDay = await settings.getRaw(LAST_DIGEST_DAY_KEY).catch(() => undefined);
      if (lastDay === today) {
        return { sent: false, day: today, reason: "already-sent" };
      }
    }

    const stats = await this.getDailyStats(now);
    const embed = this.buildDailyDigestEmbed(stats);
    const ok = await this.send(client, "audit", embed);
    if (ok && !options.force) {
      await settings.set(LAST_DIGEST_DAY_KEY, today).catch(() => null);
    }
    await this.flushDailyStats(true);
    return { sent: ok, day: today, reason: ok ? "sent" : "no-channel" };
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

    const guild = client?.guilds?.cache?.get(env.GUILD_ID);
    // When a dedicated `logs-alertes` channel exists in the server, prefer it over legacy MOD_NOTIFY_CHANNEL_ID.
    if (category === "modNotify") {
      const autoAlert = this.resolveDirectChannelFromGuild(guild, category);
      if (autoAlert) return { channelId: autoAlert.id, source: "auto" };
    }

    if (map.envFallback) return { channelId: map.envFallback, source: "env" };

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

  /**
   * Returns non-admin role/member IDs whose effective permissions currently allow deleting
   * messages (`ManageMessages`) in the given guild channel.
   */
  static findDeleteRiskOverwrites(channel: TextChannel): {
    roleIds: string[];
    memberIds: string[];
    everyoneRisk: boolean;
  } {
    const guild = channel.guild;
    const roleIds = new Set<string>();
    const memberIds = new Set<string>();
    const everyoneOw = channel.permissionOverwrites.cache.get(guild.roles.everyone.id);
    const everyoneRisk = !everyoneOw?.deny.has(PermissionFlagsBits.ManageMessages);

    for (const role of guild.roles.cache.values()) {
      if (role.id === guild.roles.everyone.id) continue;
      if (role.permissions.has(PermissionFlagsBits.Administrator)) continue;
      if (role.managed) continue;
      const ow = channel.permissionOverwrites.cache.get(role.id);
      const allowsHere = Boolean(ow?.allow.has(PermissionFlagsBits.ManageMessages));
      const deniesHere = Boolean(ow?.deny.has(PermissionFlagsBits.ManageMessages));
      if (allowsHere || (role.permissions.has(PermissionFlagsBits.ManageMessages) && !deniesHere)) {
        roleIds.add(role.id);
      }
    }

    for (const ow of channel.permissionOverwrites.cache.values()) {
      if (ow.type === OverwriteType.Member && ow.allow.has(PermissionFlagsBits.ManageMessages)) {
        const member = guild.members.cache.get(ow.id);
        if (member?.permissions.has(PermissionFlagsBits.Administrator)) continue;
        memberIds.add(ow.id);
      }
    }

    return {
      roleIds: [...roleIds],
      memberIds: [...memberIds],
      everyoneRisk,
    };
  }

  /**
   * Denies `ManageMessages` on every resolved log channel for `@everyone` and every
   * non-Administrator role (and member overwrite) that could otherwise delete log messages.
   */
  async lockLogChannels(client: Client): Promise<{
    lockedChannels: Array<{ channelId: string; channelName: string; deniedCount: number }>;
    alreadyLocked: Array<{ channelId: string; channelName: string }>;
    failedChannels: Array<{ channelId: string; channelName: string; reason: string }>;
  }> {
    const routes = await this.inspectAll(client);
    const guild = client.guilds.cache.get(env.GUILD_ID);
    const lockedChannels: Array<{ channelId: string; channelName: string; deniedCount: number }> =
      [];
    const alreadyLocked: Array<{ channelId: string; channelName: string }> = [];
    const failedChannels: Array<{ channelId: string; channelName: string; reason: string }> = [];
    if (!guild) return { lockedChannels, alreadyLocked, failedChannels };

    const reason = "Shenron: prevent non-administrators from deleting server logs";
    const seen = new Set<string>();
    for (const r of routes) {
      if (!r.channelId || seen.has(r.channelId)) continue;
      seen.add(r.channelId);

      const ch = guild.channels.cache.get(r.channelId);
      if (!ch || !("permissionOverwrites" in ch) || !("name" in ch)) continue;
      const textCh = ch as TextChannel;
      const me = guild.members.me;
      const myPerms = me ? textCh.permissionsFor(me) : null;
      if (myPerms && !myPerms.has(PermissionFlagsBits.ManageRoles)) {
        failedChannels.push({
          channelId: textCh.id,
          channelName: textCh.name,
          reason: "Permission ManageRoles manquante pour le bot",
        });
        continue;
      }

      const risks = LogService.findDeleteRiskOverwrites(textCh);
      const targets: string[] = [
        ...(risks.everyoneRisk ? [guild.roles.everyone.id] : []),
        ...risks.roleIds,
        ...risks.memberIds,
      ];
      if (targets.length === 0) {
        alreadyLocked.push({ channelId: textCh.id, channelName: textCh.name });
        continue;
      }

      let deniedCount = 0;
      const errors: string[] = [];
      for (const targetId of targets) {
        try {
          await textCh.permissionOverwrites.edit(targetId, { ManageMessages: false }, { reason });
          deniedCount++;
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }
      if (deniedCount > 0) {
        lockedChannels.push({ channelId: textCh.id, channelName: textCh.name, deniedCount });
      }
      if (errors.length > 0) {
        failedChannels.push({
          channelId: textCh.id,
          channelName: textCh.name,
          reason: errors[0] ?? "Échec de mise à jour des permissions",
        });
      }
    }

    return { lockedChannels, alreadyLocked, failedChannels };
  }

  async send(
    client: Client,
    category: LogCategory,
    embed: EmbedBuilder,
    files?: AttachmentBuilder[],
    components?: ActionRowBuilder<ButtonBuilder>[],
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
      const v2Payload = buildLogContainerV2(category, embed, {
        files,
        components,
        userLookup: makeClientUserLookup(client),
      });
      try {
        await (ch as TextChannel).send(v2Payload);
      } catch (v2Err) {
        logger.debug(
          { err: v2Err, category, channelId },
          "Components V2 log send failed, falling back to classic embed",
        );
        await (ch as TextChannel).send({
          embeds: [embed],
          allowedMentions: { parse: [] },
          ...(files?.length ? { files } : {}),
          ...(components?.length ? { components } : {}),
        });
      }
      const stats = await this.getDailyStats().catch(() => null);
      if (stats) {
        stats.counts[category] = (stats.counts[category] ?? 0) + 1;
        this.dailyDirty = true;
        void this.flushDailyStats(false);
      }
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
