/**
 * Embed helpers — inspirés de @shenron/tscord (src/utils/functions/embeds.ts) mais
 * recopiés ici pour éviter de tirer toute la stack mikro-orm/tsed de tscord.
 *
 * Convention couleurs (alignée Discord brand) :
 *   • Success  → 0x57f287 (vert)
 *   • Error    → 0xed4245 (rouge)
 *   • Warning  → 0xfee75c (jaune)
 *   • Info     → 0x5865f2 (blurple)
 *   • Brand    → 0xfbbf24 (amber, identité shenron)
 */
import { EmbedBuilder, type ColorResolvable, type GuildMember, type User } from "discord.js";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { formatNumber, numberLocale, t, type BotLang } from "~/lib/i18n";

export const COLORS = {
  success: 0x57f287,
  error: 0xed4245,
  warning: 0xfee75c,
  info: 0x5865f2,
  brand: 0xfbbf24,
  muted: 0x71717a,
} as const;

/**
 * Couleurs DBZ thématiques pour les events de gameplay (level-up, achievement,
 * sanctions, etc.). Chaque rang = une transformation iconique.
 */
export const DBZ_COLORS = {
  saiyan: 0xfacc15, // SS jaune
  blue: 0x3b82f6, // SS Blue
  rose: 0xec4899, // SS Rose / Black
  ultra: 0xa1a1aa, // Ultra Instinct argenté
  kaio: 0xdc2626, // Kaio-ken rouge
  namek: 0x16a34a, // Vert Namek
  power: 0xef4444, // Sanction
  zeni: 0xf59e0b, // Zenis / économie
  achievement: 0x8b5cf6, // Succès
  goku: 0xea580c, // Gi Goku
} as const;

export type EmbedKind = keyof typeof COLORS;

export function brandedEmbed(opts: {
  title?: string;
  description?: string;
  kind?: EmbedKind;
  footer?: string;
  timestamp?: boolean;
}): EmbedBuilder {
  const e = new EmbedBuilder().setColor(COLORS[opts.kind ?? "brand"]);
  if (opts.title) e.setTitle(truncate(opts.title, EMBED_LIMITS.title));
  if (opts.description) e.setDescription(truncate(opts.description, EMBED_LIMITS.description));
  if (opts.footer) e.setFooter({ text: truncate(opts.footer, EMBED_LIMITS.footer) });
  if (opts.timestamp !== false) e.setTimestamp(new Date());
  return e;
}

/** Icône de marque affichée dans les en-têtes (`setAuthor`) des panneaux Shenron. */
export const BRAND_ICON_URL = "https://dragonballfr.com/favicon.ico";
/** Pied de page commun des panneaux Shenron (aide, admin, diagnostics). */
export const BRAND_FOOTER = "Shenron · dragonballfr.com";

/**
 * Panneau Shenron au style unique : en-tête de marque (libellé en capitales + icône),
 * titre, description et pied de page communs, textes bornés aux limites Discord.
 * À préférer aux `new EmbedBuilder()` assemblés à la main dans les commandes.
 */
export function shenronEmbed(opts: {
  /** Libellé de l'en-tête (ex. « DIAGNOSTIC RAG »), préfixé de la marque. */
  header?: string;
  title?: string;
  description?: string;
  color?: number;
  /** Pied de page : texte libre, `false` pour aucun ; défaut `BRAND_FOOTER`. */
  footer?: string | false;
  timestamp?: boolean;
}): EmbedBuilder {
  const e = new EmbedBuilder().setColor(opts.color ?? COLORS.brand);
  if (opts.header) {
    e.setAuthor({
      name: truncate(`SHENRON · ${opts.header}`, EMBED_LIMITS.author),
      iconURL: BRAND_ICON_URL,
    });
  }
  if (opts.title) e.setTitle(truncate(opts.title, EMBED_LIMITS.title));
  if (opts.description) e.setDescription(truncate(opts.description, EMBED_LIMITS.description));
  if (opts.footer !== false) {
    e.setFooter({ text: truncate(opts.footer ?? BRAND_FOOTER, EMBED_LIMITS.footer) });
  }
  if (opts.timestamp !== false) e.setTimestamp(new Date());
  return e;
}

/** Message lisible d'une erreur inconnue (`catch (err)`), borné pour Discord. */
export function errorText(err: unknown, max = 900): string {
  const raw =
    err instanceof Error ? err.message : typeof err === "string" ? err : "Erreur inconnue";
  return truncate(raw || "Erreur inconnue", max);
}

export function successEmbed(message: string, description?: string): EmbedBuilder {
  return brandedEmbed({ title: `✅ ${message}`, description, kind: "success" });
}

export function errorEmbed(message: string, description?: string): EmbedBuilder {
  return brandedEmbed({ title: `❌ ${message}`, description, kind: "error" });
}

export function warningEmbed(message: string, description?: string): EmbedBuilder {
  return brandedEmbed({ title: `⚠️ ${message}`, description, kind: "warning" });
}

// ─── Helpers safety (limites Discord) ────────────────────────────────────
// Limites strict de l'API Discord — au-delà l'embed est rejeté :
//   title 256 · description 4096 · field name 256 · field value 1024 ·
//   footer 2048 · author 256 · 25 fields max · 6000 chars total

/** Limites de l'API Discord pour un embed. */
export const EMBED_LIMITS = {
  title: 256,
  description: 4096,
  fieldName: 256,
  fieldValue: 1024,
  footer: 2048,
  author: 256,
  fields: 25,
  content: 2000,
} as const;

/** Tronque proprement à `max` chars (avec ellipsis si coupure). */
export function truncate(str: string, max: number): string {
  return str.length > max ? `${str.slice(0, Math.max(0, max - 1))}…` : str;
}

const trim = truncate;

// ─── Embeds DBZ thématiques ──────────────────────────────────────────────

const FOOTER_DBZ = { text: "Shenron · réalise tes vœux DBZ" };

/** Couleur d'un level-up selon le palier atteint (1→namek, 4→saiyan, 6→kaio, 8→blue, 9→rose, 10→ultra). */
function colorForLevel(level: number): ColorResolvable {
  if (level >= 10) return DBZ_COLORS.ultra;
  if (level >= 9) return DBZ_COLORS.rose;
  if (level >= 8) return DBZ_COLORS.blue;
  if (level >= 6) return DBZ_COLORS.kaio;
  if (level >= 4) return DBZ_COLORS.saiyan;
  return DBZ_COLORS.namek;
}

/**
 * Level-up embed : avatar du membre, gradient couleur selon palier, fields
 * Niveau / XP / Récompense. Un gain qui franchit plusieurs niveaux (`fromLevel` + 1 < `level`)
 * est annoncé une seule fois, « Niveau 12 → 15 ». Textes dans la langue `lang` (dictionnaires du bot).
 */
export function levelUpEmbed(opts: {
  member: GuildMember;
  level: number;
  /** Niveau avant le gain ; omis ou à un niveau du but : un seul niveau franchi. */
  fromLevel?: number;
  xp: number;
  /** Zénis réellement crédités pour ce passage (0 ou absent : aucun champ « Récompense »). */
  zeniBonus?: number;
  message: string;
  lang?: BotLang;
}): EmbedBuilder {
  const { member, level, fromLevel, xp, zeniBonus, message, lang = "fr" } = opts;
  const range = fromLevel !== undefined && level - fromLevel > 1;
  const embed = new EmbedBuilder()
    .setColor(colorForLevel(level))
    .setAuthor({
      name: member.displayName,
      iconURL: member.displayAvatarURL({ size: 128 }),
    })
    .setTitle(
      trim(
        range
          ? t(lang, "levelUp.titleRange", { from: fromLevel, level })
          : t(lang, "levelUp.title", { level }),
        256,
      ),
    )
    .setDescription(trim(message, 4096))
    .setThumbnail(member.displayAvatarURL({ size: 256 }))
    .addFields(
      {
        name: t(lang, "levelUp.fieldLevel"),
        value: range ? `**${fromLevel} → ${level}**` : `**${level}**`,
        inline: true,
      },
      { name: t(lang, "levelUp.fieldXp"), value: formatNumber(lang, xp), inline: true },
    )
    .setTimestamp()
    .setFooter({ text: t(lang, "levelUp.footer") });
  if (zeniBonus && zeniBonus > 0) {
    embed.addFields({
      name: t(lang, "levelUp.fieldReward"),
      value: `**+${formatZeni(zeniBonus, numberLocale(lang))}**`,
      inline: true,
    });
  }
  return embed;
}

/** Sanction modération (warn / mute / kick / ban / jail) avec leur opposé `un*`. */
type SanctionAction =
  | "warn"
  | "mute"
  | "kick"
  | "ban"
  | "jail"
  | "unwarn"
  | "unmute"
  | "unjail"
  | "unban";

const SANCTION_EMOJI: Record<SanctionAction, string> = {
  warn: "⚠️",
  mute: "🔇",
  unmute: "🔊",
  kick: "👢",
  ban: "🔨",
  unban: "🔓",
  jail: "⛓️",
  unjail: "🕊️",
  unwarn: "✅",
};

/**
 * Embed compact "log style" pour les annonces publiques de sanctions
 * (ban / kick / jail). Format minimal volontairement :
 *   - 1 ligne flavor avec le persona ("Beerus disperse", "Enma juge", ...)
 *   - GIF en image principale
 *   - 0 field, pas de footer (réduit le bruit visuel dans le salon)
 *
 * Le détail complet (modérateur, motif, durée, DM) reste dans le log
 * sanctions via `sanctionEmbed()` standard.
 */
export function sanctionLogEmbed(opts: {
  target: User;
  action: "ban" | "kick" | "jail";
  gifUrl?: string;
}): EmbedBuilder {
  const { target, action, gifUrl } = opts;
  const phrase: Record<typeof action, { line: string; color: number }> = {
    jail: {
      line: `**${target.username}** a été envoyé en enfer !`,
      color: DBZ_COLORS.power,
    },
    ban: {
      line: `**${target.username}** a été désintégré par Beerus !`,
      color: DBZ_COLORS.power,
    },
    kick: {
      line: `**${target.username}** a été éjecté par Beerus !`,
      color: DBZ_COLORS.kaio,
    },
  };
  const { line, color } = phrase[action];
  const embed = new EmbedBuilder().setColor(color).setDescription(line);
  if (gifUrl && /^(https:\/\/|attachment:\/\/)/i.test(gifUrl)) embed.setImage(gifUrl);
  return embed;
}

export function sanctionEmbed(opts: {
  target: User;
  moderator: User;
  action: SanctionAction;
  reason?: string;
  duration?: string;
  /** URL d'un GIF/image à afficher en bas de l'embed (Discord setImage). */
  gifUrl?: string;
}): EmbedBuilder {
  const { target, moderator, action, reason, duration, gifUrl } = opts;
  const isUndo = action.startsWith("un");
  const embed = new EmbedBuilder()
    .setColor(isUndo ? COLORS.success : DBZ_COLORS.power)
    .setTitle(`${SANCTION_EMOJI[action]} ${action.charAt(0).toUpperCase() + action.slice(1)}`)
    .setDescription(`<@${target.id}>`)
    .addFields(
      { name: "Modérateur", value: `<@${moderator.id}>`, inline: true },
      {
        name: "Cible",
        value: `${target.username} \`${target.id}\``,
        inline: true,
      },
    )
    .setTimestamp()
    .setFooter(FOOTER_DBZ);
  if (reason) embed.addFields({ name: "Motif", value: reason });
  if (duration) embed.addFields({ name: "Durée", value: duration, inline: true });
  if (gifUrl && /^(https:\/\/|attachment:\/\/)/i.test(gifUrl)) embed.setImage(gifUrl);
  return embed;
}

/**
 * Palette Harmonisée Dragon Ball & Shenron (Lead UI Design)
 */
export const SHENRON_THEME = {
  gold: 0xf59e0b, // Gold Shenron (#F59E0B)
  orange: 0xff6b00, // Orange Shenron (#FF6B00)
  saiyanBlue: 0x2563eb, // Bleu Saiyan (#2563EB)
  majinRed: 0xdc2626, // Rouge Majin (#DC2626)
  kiGreen: 0x22c55e, // Vert Namek / Ki (#22C55E)
  beerusPurple: 0x8b5cf6, // Violet Beerus (#8B5CF6)
  silverUltra: 0xe2e8f0, // Argent Ultra Instinct (#E2E8F0)
} as const;

export const SHENRON_SEPARATORS = {
  solid: "━━━━━━━━━━━━━━━━━━━━━━━━━━",
  dashed: "──────────────────────────",
  stars: "─── ⋆⋅☆⋅⋆ ───",
} as const;

/**
 * Génère une barre de progression Unicode esthétique (ex: ▰▰▰▰▱▱▱▱▱▱ 40%)
 */
export function renderProgressBar(current: number, max: number, size = 10): string {
  if (max <= 0) return `${"▱".repeat(size)} 0%`;
  const ratio = Math.max(0, Math.min(1, current / max));
  const filled = Math.round(ratio * size);
  const empty = size - filled;
  const pct = Math.round(ratio * 100);
  return `${"▰".repeat(filled)}${"▱".repeat(empty)} ${pct}%`;
}
