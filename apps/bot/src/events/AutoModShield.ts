// SPDX-License-Identifier: Apache-2.0
/**
 * AutoModShield — real-time protection for Dragon Ball FR:
 *   - Anti-Spam / Flood & Duplicate Burst (auto-delete + short progressive timeout)
 *   - Mass-Mention Shield (>= 5 mentions in one message)
 *   - Nitro / Phishing Scam Link Blocker
 *   - Ghost-Ping Detector (message deleted shortly after pinging users/roles)
 *   - Anti-Raid Join Surge Alert (>= 8 joins in 20s)
 *   - Tempban Automatic Unban Cron (every 5 minutes)
 */
import { singleton, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, On, Once, type ArgsOf } from "discordx";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits,
  type ButtonInteraction,
  type Client,
  type GuildMember,
  type Message,
  type PartialMessage,
} from "discord.js";
import { CronRegistry } from "~/lib/cron-registry";
import { env } from "~/lib/env";
import { brandedEmbed, errorEmbed, successEmbed, warningEmbed } from "~/lib/embeds";
import { logger } from "~/lib/logger";
import { LogService, buildLogModActionRow, buildRaidLockdownRow } from "~/services/LogService";
import { ModerationService } from "~/services/ModerationService";
import { SettingsService } from "~/services/SettingsService";
import { loadTempBans, saveTempBans } from "~/commands/moderation/ModPro";

const KNOWN_SCAM_PATTERNS: readonly RegExp[] = [
  /https?:\/\/(?:www\.)?(?:dlscord|discorcl|disc0rd|discord-nitro|nitro-gift|free-nitro|steamcornmunity|stearncommunity|steamcommunity-[a-z0-9-]+)\.[a-z]{2,}/i,
  /https?:\/\/(?:www\.)?[a-z0-9-]*discord[a-z0-9-]*\.(?:ru|xyz|top|tk|ml|ga|cf|gq|click|gift)\b/i,
  /\bfree\s+nitro\b[\s\S]{0,80}https?:\/\//i,
];

const SAFE_DOMAINS =
  /(?:^|\/\/)(?:www\.|cdn\.|ptb\.|canary\.)?(?:discord\.com|discord\.gg|discordapp\.com|dragonballfr\.com)(?:\/|$)/i;

/** Returns the matched scam snippet if a known phishing/scam URL is detected, otherwise null. */
export function detectScamLink(content: string): string | null {
  if (!content || content.length < 8) return null;
  for (const pattern of KNOWN_SCAM_PATTERNS) {
    const match = pattern.exec(content);
    if (match && !SAFE_DOMAINS.test(match[0])) {
      return match[0].slice(0, 120);
    }
  }
  return null;
}

const EXTERNAL_INVITE_RE =
  /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/([a-z0-9_-]{2,32})/gi;

/**
 * Returns the first external Discord invite code found in `content` (ignoring `dragonballfr`
 * and any explicitly allowed codes such as the guild's own vanity/invite codes).
 */
export function detectExternalInvite(
  content: string,
  allowedCodes: ReadonlySet<string> = new Set(["dragonballfr"]),
): string | null {
  if (!content || content.length < 8) return null;
  EXTERNAL_INVITE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = EXTERNAL_INVITE_RE.exec(content)) !== null) {
    const code = match[1]?.toLowerCase();
    if (!code) continue;
    if (allowedCodes.has(code)) continue;
    return match[0].slice(0, 100);
  }
  return null;
}

const SUSPICIOUS_NAME_RE =
  /(?:discord\.gg|free[-_ ]?nitro|crypto|airdrop|admin[-_ ]?support|moderator[-_ ]?bot|h0nda|giveaway[-_ ]?claim)/i;

/** Computes an arrival risk score (0..100) and human reasons for suspicious new accounts. */
export function computeJoinRiskScore(opts: {
  createdTimestamp: number;
  hasAvatar: boolean;
  username: string;
  now?: number;
}): { score: number; reasons: string[] } {
  const now = opts.now ?? Date.now();
  const ageDays = Math.max(0, Math.floor((now - opts.createdTimestamp) / 86_400_000));
  let score = 0;
  const reasons: string[] = [];
  if (ageDays < 1) {
    score += 45;
    reasons.push("Compte créé il y a moins de 24 h");
  } else if (ageDays < 7) {
    score += 25;
    reasons.push(`Compte récent (${ageDays} j)`);
  }
  if (!opts.hasAvatar) {
    score += 20;
    reasons.push("Aucun avatar personnalisé");
  }
  if (SUSPICIOUS_NAME_RE.test(opts.username)) {
    score += 30;
    reasons.push(`Pseudo suspect (\`${opts.username.slice(0, 32)}\`)`);
  }
  return { score: Math.min(100, score), reasons };
}

/** Returns true when a message hits the mass-mention threshold. */
export function detectMassMention(
  userMentionCount: number,
  roleMentionCount: number,
  threshold = 5,
): boolean {
  return userMentionCount + roleMentionCount >= threshold;
}

/** Returns true when a deleted message qualifies as a ghost ping. */
export function isGhostPing(
  createdTimestamp: number,
  deletedAt: number,
  hadMentions: boolean,
  windowMs = 12_000,
): boolean {
  if (!hadMentions) return false;
  const age = deletedAt - createdTimestamp;
  return age >= 0 && age <= windowMs;
}

interface MessageSample {
  at: number;
  normalized: string;
}

export class SpamTracker {
  private readonly buckets = new Map<string, MessageSample[]>();

  record(
    userId: string,
    content: string,
    now = Date.now(),
    opts: {
      burstLimit?: number;
      burstWindowMs?: number;
      dupLimit?: number;
      dupWindowMs?: number;
    } = {},
  ): "flood" | "duplicate" | null {
    const burstLimit = opts.burstLimit ?? 6;
    const burstWindowMs = opts.burstWindowMs ?? 4_000;
    const dupLimit = opts.dupLimit ?? 4;
    const dupWindowMs = opts.dupWindowMs ?? 8_000;
    const maxWindow = Math.max(burstWindowMs, dupWindowMs);

    const normalized = content.trim().toLowerCase().slice(0, 160);
    const list = (this.buckets.get(userId) ?? []).filter((m) => now - m.at <= maxWindow);
    list.push({ at: now, normalized });
    this.buckets.set(userId, list);

    const recentBurst = list.filter((m) => now - m.at <= burstWindowMs);
    if (recentBurst.length >= burstLimit) {
      this.buckets.delete(userId);
      return "flood";
    }
    if (normalized.length >= 4) {
      const recentDups = list.filter(
        (m) => now - m.at <= dupWindowMs && m.normalized === normalized,
      );
      if (recentDups.length >= dupLimit) {
        this.buckets.delete(userId);
        return "duplicate";
      }
    }
    return null;
  }
}

export class RaidTracker {
  private joins: number[] = [];
  private lastAlertAt = Number.NEGATIVE_INFINITY;

  recordJoin(
    now = Date.now(),
    threshold = 8,
    windowMs = 20_000,
    cooldownMs = 60_000,
  ): number | null {
    this.joins = this.joins.filter((t) => now - t <= windowMs);
    this.joins.push(now);
    if (this.joins.length >= threshold && now - this.lastAlertAt >= cooldownMs) {
      this.lastAlertAt = now;
      return this.joins.length;
    }
    return null;
  }
}

function isStaffExempt(member: GuildMember | null | undefined): boolean {
  if (!member) return false;
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageMessages) ||
    member.permissions.has(PermissionFlagsBits.ModerateMembers)
  );
}

const sharedSpam = new SpamTracker();
const sharedRaid = new RaidTracker();
const sharedOffenses = new Map<string, number>();

@Discord()
@Bot("shenron")
@singleton()
export class AutoModShieldEvent {
  private readonly spam = sharedSpam;
  private readonly raid = sharedRaid;
  private readonly offenses = sharedOffenses;

  constructor(
    @inject(SettingsService) private settings: SettingsService,
    @inject(ModerationService) private mod: ModerationService,
    @inject(LogService) private logs: LogService,
    @inject(CronRegistry) private crons: CronRegistry,
  ) {}

  @Once({ event: "clientReady" })
  async init([client]: [Client]) {
    this.crons.register({
      name: "automod-tempban-unban",
      intervalMs: 5 * 60_000,
      fn: async () => {
        await this.sweepExpiredTempBans(client);
      },
    });
    await this.sweepExpiredTempBans(client).catch(() => null);
  }

  async sweepExpiredTempBans(client: Client): Promise<number> {
    const entries = await loadTempBans(this.settings);
    if (entries.length === 0) return 0;
    const now = Date.now();
    const expired = entries.filter((e) => e.expiresAt <= now);
    if (expired.length === 0) return 0;

    const guild =
      client.guilds.cache.get(env.GUILD_ID) ??
      (await client.guilds.fetch(env.GUILD_ID).catch(() => null));
    if (!guild) return 0;

    const remaining = entries.filter((e) => e.expiresAt > now);
    let unbanned = 0;
    for (const item of expired) {
      try {
        await guild.members.unban(item.userId, "Tempban expiré (Shenron AutoMod)");
        await this.mod.removeBan(item.userId, "bot", "Tempban expiré automatiquement");
        const emb = brandedEmbed({
          title: "⏳ Débannissement automatique (Tempban expiré)",
          description: `<@${item.userId}> (\`${item.userId}\`) a été débanni automatiquement.`,
          kind: "success",
        });
        await this.logs.send(client, "sanction", emb).catch(() => null);
        unbanned++;
      } catch (err) {
        logger.warn({ err, userId: item.userId }, "Failed to auto-unban expired tempban");
        await this.mod
          .removeBan(item.userId, "bot", "Tempban expiré (déjà débanni)")
          .catch(() => null);
      }
    }
    await saveTempBans(this.settings, remaining);
    return unbanned;
  }

  @On({ event: "messageCreate" })
  async onMessage([message]: ArgsOf<"messageCreate">) {
    if (!message.inGuild() || message.guildId !== env.GUILD_ID) return;
    if (message.author.bot || message.webhookId) return;
    if (isStaffExempt(message.member)) return;

    const enabled = await this.settings.getBool("automod.enabled", true);
    if (!enabled) return;

    // 1. Phishing / Scam link blocker
    const scam = detectScamLink(message.content);
    if (scam) {
      await this.punishMessage(
        message,
        "Lien suspect / phishing détecté",
        10 * 60_000,
        `URL : \`${scam}\``,
      );
      return;
    }

    // 1b. External Discord invite blocker (excludes dragonballfr & guild vanity URL)
    const blockInvites = await this.settings.getBool("automod.block_invites", true);
    if (
      blockInvites &&
      !(await this.logs.isIgnored?.({
        channelId: message.channelId,
        roleIds: message.member?.roles?.cache?.keys(),
      }))
    ) {
      const allowed = new Set<string>(["dragonballfr"]);
      if (message.guild.vanityURLCode) allowed.add(message.guild.vanityURLCode.toLowerCase());
      const extInvite = detectExternalInvite(message.content, allowed);
      if (extInvite) {
        await this.punishMessage(
          message,
          "Invitation Discord externe interdite (AutoMod)",
          3 * 60_000,
          `Lien : \`${extInvite}\``,
        );
        return;
      }
    }

    // 2. Mass-mention blocker
    const mentionThreshold = await this.settings.getInt("automod.mass_mention_max", 5);
    if (
      detectMassMention(message.mentions.users.size, message.mentions.roles.size, mentionThreshold)
    ) {
      await this.punishMessage(
        message,
        `Mentions de masse (${message.mentions.users.size + message.mentions.roles.size} ≥ ${mentionThreshold})`,
        5 * 60_000,
      );
      return;
    }

    // 3. Anti-spam / flood / duplicate burst
    const antiSpamEnabled = await this.settings.getBool("automod.antispam_enabled", true);
    if (!antiSpamEnabled) return;

    const spamKind = this.spam.record(message.author.id, message.content);
    if (spamKind) {
      const strike = (this.offenses.get(message.author.id) ?? 0) + 1;
      this.offenses.set(message.author.id, strike);
      const timeoutMs = strike >= 3 ? 10 * 60_000 : strike === 2 ? 3 * 60_000 : 60_000;
      const reason =
        spamKind === "duplicate"
          ? "Spam de messages identiques (AutoMod)"
          : "Flood de messages rapide (AutoMod)";
      await this.punishMessage(message, reason, timeoutMs);
    }
  }

  private async punishMessage(
    message: Message<true>,
    reason: string,
    timeoutMs: number,
    extra?: string,
  ): Promise<void> {
    await message.delete().catch(() => null);
    if (message.member?.moderatable) {
      await message.member.timeout(timeoutMs, `Shenron AutoMod: ${reason}`).catch(() => null);
    }
    await this.mod.log("AUTOMOD", message.author.id, "bot", reason, {
      channelId: message.channelId,
      timeoutMs,
    });
    const mins = Math.max(1, Math.round(timeoutMs / 60_000));
    const notice = await message.channel
      .send({
        embeds: [
          warningEmbed(
            "🛡️ Bouclier Shenron",
            `<@${message.author.id}>, ton message a été bloqué (**${reason}**) — pause automatique de **${mins} min**.`,
          ),
        ],
      })
      .catch(() => null);
    if (notice) {
      setTimeout(() => void notice.delete().catch(() => null), 8_000);
    }
    const logEmb = this.logs
      .makeEmbed("🛡️ Intervention AutoMod", 0xf97316)
      .setThumbnail(message.author.displayAvatarURL())
      .addFields(
        {
          name: "Membre",
          value: `<@${message.author.id}> (\`${message.author.id}\`)`,
          inline: true,
        },
        { name: "Salon", value: `<#${message.channelId}>`, inline: true },
        { name: "Timeout", value: `**${mins} min**`, inline: true },
        { name: "Raison", value: extra ? `${reason}\n${extra}` : reason, inline: false },
      );
    const undoRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`automod:undo:${message.author.id}`)
        .setLabel("Annuler timeout")
        .setEmoji("↩️")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`logact:dossier:${message.author.id}`)
        .setLabel("Dossier")
        .setEmoji("🔍")
        .setStyle(ButtonStyle.Primary),
    );
    await this.logs
      .send(message.client, "sanction", logEmb, undefined, [undoRow])
      .catch(() => null);
  }

  @ButtonComponent({ id: /^automod:undo:\d{17,20}$/ })
  async onUndoTimeout(interaction: ButtonInteraction): Promise<void> {
    if (!interaction.inCachedGuild()) return;
    if (!isStaffExempt(interaction.member)) {
      await interaction.reply({
        embeds: [errorEmbed("Accès staff requis", "Permission de modération manquante.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member) {
      await interaction.editReply({
        embeds: [errorEmbed("Membre introuvable", `Impossible de trouver <@${targetId}>.`)],
      });
      return;
    }
    if (!member.moderatable) {
      await interaction.editReply({
        embeds: [errorEmbed("Hiérarchie", "Le bot ne peut pas modifier le timeout de ce membre.")],
      });
      return;
    }
    await member.timeout(null, `Timeout AutoMod annulé par ${interaction.user.username}`);
    this.offenses.delete(targetId);
    await this.mod.log(
      "AUTOMOD_UNDO",
      targetId,
      interaction.user.id,
      "Annulation faux positif AutoMod",
    );
    const undoEmb = this.logs
      .makeEmbed("↩️ Sanction AutoMod annulée", 0x22c55e)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: "Membre", value: `<@${targetId}> (\`${targetId}\`)`, inline: true },
        { name: "Annulé par", value: `<@${interaction.user.id}>`, inline: true },
      );
    await this.logs.send(interaction.client, "sanction", undoEmb).catch(() => null);
    await interaction.editReply({
      embeds: [successEmbed("Timeout levé", `La pause AutoMod de <@${targetId}> a été annulée.`)],
    });
  }

  @On({ event: "messageDelete" })
  async onMessageDelete([message]: ArgsOf<"messageDelete">) {
    await this.handleGhostPing(message);
  }

  async handleGhostPing(message: Message | PartialMessage): Promise<boolean> {
    if (!message.guildId || message.guildId !== env.GUILD_ID) return false;
    if (message.partial || !message.author || message.author.bot || message.webhookId) return false;
    if (isStaffExempt(message.member)) return false;

    const enabled = await this.settings.getBool("automod.ghostping_enabled", true);
    if (!enabled) return false;

    const pingedUsers = [...message.mentions.users.values()].filter(
      (u) => !u.bot && u.id !== message.author!.id,
    );
    const pingedRoles = [...message.mentions.roles.values()];
    const hadMentions = pingedUsers.length > 0 || pingedRoles.length > 0;
    if (!isGhostPing(message.createdTimestamp, Date.now(), hadMentions)) return false;

    const targets = [
      ...pingedUsers.map((u) => `<@${u.id}>`),
      ...pingedRoles.map((r) => `<@&${r.id}>`),
    ]
      .slice(0, 6)
      .join(", ");

    if ("send" in message.channel && typeof message.channel.send === "function") {
      await message.channel
        .send({
          embeds: [
            brandedEmbed({
              title: "👻 Ghost-Ping détecté",
              description: `<@${message.author.id}> a mentionné ${targets} avant de supprimer immédiatement son message.`,
              kind: "warning",
              footer: "Détecteur Ghost-Ping · Shenron",
            }),
          ],
          allowedMentions: { parse: [] },
        })
        .catch(() => null);
    }
    const logEmb = this.logs
      .makeEmbed("👻 Ghost-Ping détecté", 0xf59e0b)
      .addFields(
        { name: "Auteur", value: `<@${message.author.id}> (${message.author.id})`, inline: true },
        { name: "Salon", value: `<#${message.channelId}>`, inline: true },
        { name: "Mentions supprimées", value: targets || "—", inline: false },
        ...(message.content
          ? [{ name: "Contenu", value: message.content.slice(0, 1024), inline: false }]
          : []),
      );
    await this.logs.send(message.client, "message", logEmb).catch(() => null);
    return true;
  }

  @On({ event: "guildMemberAdd" })
  async onMemberJoin([member]: ArgsOf<"guildMemberAdd">) {
    if (member.guild?.id !== env.GUILD_ID || member.user.bot) return;
    const enabled = await this.settings.getBool("automod.antiraid_enabled", true);
    if (!enabled) return;

    // 1. Suspicious / alt-account join risk scorer
    const risk = computeJoinRiskScore({
      createdTimestamp: member.user.createdTimestamp,
      hasAvatar: Boolean(member.user.avatar),
      username: member.user.username,
    });
    if (risk.score >= 45) {
      const riskEmb = this.logs
        .makeEmbed(`⚠️ Arrivée à risque élevé (${risk.score}/100)`, 0xf59e0b)
        .setThumbnail(member.user.displayAvatarURL())
        .addFields(
          { name: "Membre", value: `<@${member.id}> (\`${member.id}\`)`, inline: true },
          {
            name: "Compte créé",
            value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`,
            inline: true,
          },
          { name: "Signaux détectés", value: risk.reasons.map((r) => `• ${r}`).join("\n") },
        );
      await this.logs
        .send(member.client, "modNotify", riskEmb, undefined, [buildLogModActionRow(member.id)])
        .catch(() => null);
    }

    // 2. Join burst anti-raid alert
    const threshold = await this.settings.getInt("automod.raid_join_threshold", 8);
    const burstCount = this.raid.recordJoin(Date.now(), threshold);
    if (burstCount !== null) {
      const emb = this.logs
        .makeEmbed("🚨 Alerte Anti-Raid — Vague d'arrivées détectée", 0xef4444)
        .setDescription(
          `**${burstCount} comptes** ont rejoint le serveur en moins de 20 secondes.\nUtilise le bouton ci-dessous ou \`/verrouillage mode:enable\` si un raid est confirmé.`,
        )
        .addFields({
          name: "Dernier arrivant",
          value: `<@${member.id}> (\`${member.id}\`)`,
          inline: true,
        });
      await this.logs
        .send(member.client, "modNotify", emb, undefined, [buildRaidLockdownRow()])
        .catch(() => null);
    }
  }
}
