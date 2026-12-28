// SPDX-License-Identifier: Apache-2.0
/**
 * Moderation Pro commands:
 *   - /dossier (FR: casier): unified staff member dossier + quick action buttons
 *   - /tempban: temporary ban with persistent expiry & automatic unban cron
 *   - /lockdown (FR: verrouillage): emergency public-channel raid lockdown / restore
 *   - /staff-note (FR: note-staff): private staff-only notes on members
 */
import { singleton, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  ModalComponent,
  Slash,
  SlashChoice,
  SlashOption,
} from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  ContainerBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThumbnailBuilder,
  type ButtonInteraction,
  type CommandInteraction,
  type Guild,
  type ModalSubmitInteraction,
  type TextChannel,
  type User,
} from "discord.js";
import { userTransformer } from "~/lib/slash-user";
import { GuildOnly } from "~/guards/GuildOnly";
import { SettingsService } from "~/services/SettingsService";
import { ModerationService } from "~/services/ModerationService";
import { LogService } from "~/services/LogService";
import { LevelService } from "~/services/LevelService";
import { EconomyService } from "~/services/EconomyService";
import { NameHistoryService, buildNameHistoryV2 } from "~/services/NameHistoryService";
import { formatXP } from "@aphrody/shenron-config/xp";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { levelFromXp } from "~/lib/xp";
import {
  BRAND_FOOTER,
  brandedEmbed,
  errorEmbed,
  sanctionEmbed,
  successEmbed,
  warningEmbed,
} from "~/lib/embeds";
import {
  auditReason,
  discordTime,
  dmField,
  errorMessage,
  failInteraction,
  formatDuration,
  notifySanction,
  parseBoundedDuration,
  resolveSanctionTarget,
} from "~/lib/sanction-helpers";

export interface StaffNoteEntry {
  id: string;
  authorId: string;
  content: string;
  createdAt: number;
}

export interface TempBanEntry {
  userId: string;
  moderatorId: string;
  reason: string | null;
  expiresAt: number;
  createdAt: number;
}

export interface LockdownState {
  active: boolean;
  reason: string | null;
  lockedBy: string;
  lockedAt: number;
  /** Map channelId -> previous @everyone SendMessages permission (true/false/null). */
  channels: Record<string, boolean | null>;
}

export const TEMPBANS_SETTING_KEY = "engage.mod.tempbans";
export const LOCKDOWN_SETTING_KEY = "engage.mod.lockdown";
export const STAFF_NOTES_PREFIX = "engage.mod.notes.";
const MAX_TEMPBAN_MS = 365 * 86_400_000;
const MIN_TEMPBAN_MS = 60_000;

export function parseJsonSetting<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadStaffNotes(
  settings: SettingsService,
  userId: string,
): Promise<StaffNoteEntry[]> {
  const raw = await settings.getRaw(`${STAFF_NOTES_PREFIX}${userId}`).catch(() => undefined);
  const parsed = parseJsonSetting<unknown>(raw, []);
  return Array.isArray(parsed) ? (parsed as StaffNoteEntry[]) : [];
}

export async function saveStaffNotes(
  settings: SettingsService,
  userId: string,
  notes: StaffNoteEntry[],
): Promise<void> {
  await settings
    .set(`${STAFF_NOTES_PREFIX}${userId}`, JSON.stringify(notes.slice(-30)))
    .catch(() => null);
}

export async function loadTempBans(settings: SettingsService): Promise<TempBanEntry[]> {
  const raw = await settings.getRaw(TEMPBANS_SETTING_KEY).catch(() => undefined);
  const parsed = parseJsonSetting<unknown>(raw, []);
  return Array.isArray(parsed) ? (parsed as TempBanEntry[]) : [];
}

export async function saveTempBans(
  settings: SettingsService,
  entries: TempBanEntry[],
): Promise<void> {
  await settings.set(TEMPBANS_SETTING_KEY, JSON.stringify(entries)).catch(() => null);
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@singleton()
export class ModProCommands {
  constructor(
    @inject(SettingsService) private settings: SettingsService,
    @inject(ModerationService) private mod: ModerationService,
    @inject(LogService) private logs: LogService,
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(NameHistoryService) private nameHistory: NameHistoryService,
  ) {}

  private hasStaffAccess(
    interaction: ButtonInteraction<"cached"> | ModalSubmitInteraction<"cached">,
  ): boolean {
    const perms = interaction.member.permissions;
    return (
      perms.has(PermissionFlagsBits.ModerateMembers) ||
      perms.has(PermissionFlagsBits.KickMembers) ||
      perms.has(PermissionFlagsBits.BanMembers) ||
      perms.has(PermissionFlagsBits.Administrator)
    );
  }

  private async buildDossierPayload(guild: Guild, target: User) {
    const [member, warns, jail, ban, notes, tempBans, userRow, zeni, pastNames] = await Promise.all(
      [
        guild.members.fetch(target.id).catch(() => null),
        this.mod.listActiveWarns(target.id),
        this.mod.getActiveJail(target.id),
        this.mod.getActiveBan(target.id),
        loadStaffNotes(this.settings, target.id),
        loadTempBans(this.settings),
        this.levels.getUser(target.id).catch(() => undefined),
        this.eco.getBalance(target.id).catch(() => 0),
        this.nameHistory.getHistory(target.id).catch(() => []),
      ],
    );
    const xpVal = userRow?.xp ?? 0;
    const xpInfo = { xp: xpVal, level: levelFromXp(xpVal) };

    const activeTempBan = tempBans.find((b) => b.userId === target.id && b.expiresAt > Date.now());
    const accountAgeDays = Math.floor((Date.now() - target.createdTimestamp) / 86_400_000);
    const ageAlert = accountAgeDays < 7 ? " ⚠️ *(compte récent)*" : "";
    const timedOutUntil = member?.communicationDisabledUntil;
    const isMuted = Boolean(timedOutUntil && timedOutUntil.getTime() > Date.now());

    const riskScore =
      warns.length * 15 + (jail ? 35 : 0) + (ban || activeTempBan ? 50 : 0) + (isMuted ? 20 : 0);

    const warnSummary =
      warns.length === 0
        ? "Aucun avertissement actif."
        : warns
            .slice(0, 5)
            .map(
              (w) =>
                `• \`#${w.id}\` ${discordTime(w.createdAt, "R")} par <@${w.moderatorId}> : ${(w.reason ?? "—").slice(0, 110)}`,
            )
            .join("\n") + (warns.length > 5 ? `\n*… et ${warns.length - 5} autre(s)*` : "");

    const notesSummary =
      notes.length === 0
        ? "Aucune note staff."
        : notes
            .slice(-4)
            .toReversed()
            .map(
              (n) =>
                `• ${discordTime(new Date(n.createdAt), "R")} par <@${n.authorId}> : ${n.content.slice(0, 140)}`,
            )
            .join("\n");

    const namesSummary =
      pastNames.length === 0
        ? "Aucun changement enregistré."
        : pastNames
            .slice(-4)
            .toReversed()
            .map((e) =>
              e.kind === "initial"
                ? `• ${discordTime(new Date(e.at), "R")} : arrivée \`${e.after ?? "?"}\``
                : `• ${discordTime(new Date(e.at), "R")} : \`${e.before ?? "—"}\` → \`${e.after ?? "(reset)"}\``,
            )
            .join("\n");

    const accent = riskScore >= 50 ? 0xef4444 : riskScore >= 15 ? 0xf59e0b : 0x22c55e;
    const riskBar = `${"█".repeat(Math.round(Math.min(100, riskScore) / 10))}${"░".repeat(10 - Math.round(Math.min(100, riskScore) / 10))}`;

    const dossierCard = new ContainerBuilder().setAccentColor(accent);
    dossierCard.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            [
              `-# 🛡️ DOSSIER STAFF UNIFIÉ · RISQUE ${riskScore}/100 \`${riskBar}\``,
              `### ${member?.displayName ?? target.username} (\`@${target.username}\`)`,
              `**Compte** : <@${target.id}> (\`${target.id}\`)`,
              `**Créé** : ${discordTime(target.createdAt, "R")}${ageAlert}  ·  ${
                member?.joinedAt
                  ? `**Rejoint** : ${discordTime(member.joinedAt, "R")}`
                  : "**Statut** : Hors du serveur"
              }`,
              `**Progression** : Niv. **${xpInfo.level}** (${formatXP(xpInfo.xp, "fr-FR")} XP) · **${formatZeni(zeni, "fr-FR")}**`,
            ].join("\n"),
          ),
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(target.displayAvatarURL({ size: 256 }))
            .setDescription(target.username),
        ),
    );
    dossierCard.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    dossierCard.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          `**⚖️ Sanctions actives**`,
          `Warns : **${warns.length}** · Mute : ${isMuted && timedOutUntil ? `Oui (fin ${discordTime(timedOutUntil, "R")})` : "Non"} · Cachot : ${jail ? (jail.expiresAt ? `Oui (${discordTime(jail.expiresAt, "R")})` : "Oui") : "Non"} · Ban : ${activeTempBan ? `Tempban (${discordTime(new Date(activeTempBan.expiresAt), "R")})` : ban ? "Oui" : "Non"}`,
          "",
          `**⚠️ Derniers warns (${warns.length})**`,
          warnSummary,
          "",
          `**🏷️ Historique pseudos (${pastNames.length})**`,
          namesSummary,
          "",
          `**📝 Notes staff privées (${notes.length})**`,
          notesSummary,
        ]
          .join("\n")
          .slice(0, 2_400),
      ),
    );
    dossierCard.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    dossierCard.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`modpro:warn:${target.id}`)
          .setLabel("+1 Warn")
          .setEmoji("⚠️")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`modpro:mute1h:${target.id}`)
          .setLabel("Mute 1h")
          .setEmoji("🔇")
          .setStyle(ButtonStyle.Danger)
          .setDisabled(!member || !member.moderatable),
        new ButtonBuilder()
          .setCustomId(`modpro:note:${target.id}`)
          .setLabel("Note")
          .setEmoji("📝")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`modpro:names:${target.id}`)
          .setLabel("Pseudos")
          .setEmoji("🏷️")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel("Profil DBFR")
          .setEmoji("🐉")
          .setURL(`https://dragonballfr.com/profile/${target.id}?member=1`),
      ),
    );
    dossierCard.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${BRAND_FOOTER} · Score risque ${riskScore}/100`),
    );

    return { flags: MessageFlags.IsComponentsV2 as const, components: [dossierCard] };
  }

  // ────────────────────────────── /dossier (FR: casier)
  @Slash({
    name: "dossier",
    nameLocalizations: { fr: "casier" },
    description:
      "Dossier modération unifié d'un membre (warns, jail, notes staff & actions rapides)",
  })
  async dossier(
    @SlashOption(
      {
        name: "member",
        nameLocalizations: { fr: "membre" },
        description: "Membre à inspecter",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    target: User,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const payload = await this.buildDossierPayload(interaction.guild, target);
    await interaction.editReply(payload);
  }

  @ButtonComponent({ id: /^modpro:names:\d{17,20}$/ })
  async onDossierNamesHistory(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (!this.hasStaffAccess(interaction)) {
      await interaction.reply({
        embeds: [errorEmbed("Accès staff requis", "Permission de modération manquante.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = await interaction.client.users.fetch(targetId).catch(() => null);
    if (!target) {
      await interaction.editReply({
        embeds: [errorEmbed("Membre introuvable", `Impossible de charger \`${targetId}\`.`)],
      });
      return;
    }
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    const entries = await this.nameHistory.getHistory(target.id);
    const payload = buildNameHistoryV2({ user: target, member, entries });
    await interaction.editReply({
      flags: payload.flags,
      components: payload.components,
    });
  }

  // ── One-click staff action buttons under alert logs (logact:*) ──────
  @ButtonComponent({ id: /^logact:dossier:\d{17,20}$/ })
  async onLogQuickDossier(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (!this.hasStaffAccess(interaction)) {
      await interaction.reply({
        embeds: [errorEmbed("Accès staff requis", "Permission de modération manquante.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = await interaction.client.users.fetch(targetId).catch(() => null);
    if (!target) {
      await interaction.editReply({
        embeds: [errorEmbed("Membre introuvable", `Impossible de charger \`${targetId}\`.`)],
      });
      return;
    }
    const payload = await this.buildDossierPayload(interaction.guild, target);
    await interaction.editReply(payload);
  }

  @ButtonComponent({ id: /^logact:jail24h:\d{17,20}$/ })
  async onLogQuickJail(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (!this.hasStaffAccess(interaction)) {
      await interaction.reply({
        embeds: [errorEmbed("Accès staff requis", "Permission de modération manquante.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member || !member.moderatable) {
      await interaction.editReply({
        embeds: [errorEmbed("Impossible de jail", "Membre introuvable ou au-dessus du bot.")],
      });
      return;
    }
    try {
      await this.mod.jail(
        member,
        interaction.user.id,
        "Jail rapide 24h depuis alerte logs",
        24 * 3_600_000,
      );
      const logEmb = sanctionEmbed({
        target: member.user,
        moderator: interaction.user,
        action: "jail",
        reason: "Jail rapide 24h depuis alerte logs",
        duration: "24h",
      });
      await this.logs.send(interaction.client, "sanction", logEmb);
      await interaction.editReply({
        embeds: [
          successEmbed("Cachot appliqué", `<@${member.id}> a été placé en jail pour **24h**.`),
        ],
      });
    } catch (err) {
      await interaction.editReply({
        embeds: [errorEmbed("Jail impossible", errorMessage(err))],
      });
    }
  }

  @ButtonComponent({ id: /^logact:kick:\d{17,20}$/ })
  async onLogQuickKick(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const perms = interaction.member.permissions;
    if (
      !perms.has(PermissionFlagsBits.KickMembers) &&
      !perms.has(PermissionFlagsBits.Administrator)
    ) {
      await interaction.reply({
        embeds: [errorEmbed("Permission requise", "La permission `KickMembers` est requise.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member || !member.kickable) {
      await interaction.editReply({
        embeds: [errorEmbed("Kick impossible", "Membre introuvable ou non expulsable par le bot.")],
      });
      return;
    }
    const reason = "Expulsion rapide depuis alerte logs";
    await member.kick(auditReason(reason, interaction.user));
    await this.mod.log("KICK", member.id, interaction.user.id, reason);
    const logEmb = sanctionEmbed({
      target: member.user,
      moderator: interaction.user,
      action: "kick",
      reason,
    });
    await this.logs.send(interaction.client, "sanction", logEmb);
    await interaction.editReply({
      embeds: [successEmbed("Membre expulsé", `<@${member.id}> a été expulsé du serveur.`)],
    });
  }

  @ButtonComponent({ id: "logact:lockdown" })
  async onLogQuickLockdown(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (
      !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
      !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
    ) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "Permission requise",
            "Seuls les administrateurs peuvent déclencher le verrouillage anti-raid.",
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const raw = await this.settings.getRaw(LOCKDOWN_SETTING_KEY).catch(() => undefined);
    const state = parseJsonSetting<LockdownState | null>(raw, null);
    if (state?.active) {
      await interaction.editReply({
        embeds: [
          warningEmbed(
            "Verrouillage déjà actif",
            `Un verrouillage est déjà actif depuis ${discordTime(new Date(state.lockedAt), "R")} par <@${state.lockedBy}>.`,
          ),
        ],
      });
      return;
    }
    const everyoneId = interaction.guild.id;
    const saved: Record<string, boolean | null> = {};
    let lockedCount = 0;
    for (const ch of interaction.guild.channels.cache.values()) {
      if (ch.type !== ChannelType.GuildText) continue;
      const textCh = ch as TextChannel;
      const perms = textCh.permissionsFor(everyoneId);
      if (
        !perms?.has(PermissionFlagsBits.ViewChannel) ||
        !perms.has(PermissionFlagsBits.SendMessages)
      ) {
        continue;
      }
      const ow = textCh.permissionOverwrites.cache.get(everyoneId);
      const prev: boolean | null = ow?.allow.has(PermissionFlagsBits.SendMessages)
        ? true
        : ow?.deny.has(PermissionFlagsBits.SendMessages)
          ? false
          : null;
      try {
        await textCh.permissionOverwrites.edit(
          everyoneId,
          { SendMessages: false },
          { reason: auditReason("LOCKDOWN: alerte anti-raid 1-clic", interaction.user) },
        );
        saved[textCh.id] = prev;
        lockedCount++;
      } catch {
        // Skip channels the bot cannot edit.
      }
    }
    const nextState: LockdownState = {
      active: true,
      reason: "Alerte anti-raid (1-clic logs)",
      lockedBy: interaction.user.id,
      lockedAt: Date.now(),
      channels: saved,
    };
    await this.settings.set(LOCKDOWN_SETTING_KEY, JSON.stringify(nextState)).catch(() => null);
    await this.mod.log("LOCKDOWN_ON", null, interaction.user.id, nextState.reason ?? undefined, {
      lockedCount,
    });
    const emb = warningEmbed(
      "🚨 Verrouillage d'urgence activé",
      `**${lockedCount}** salon(s) public(s) verrouillé(s) en écriture via l'alerte Anti-Raid par <@${interaction.user.id}>.\n\nUtilise \`/verrouillage mode:disable\` pour restaurer.`,
    );
    await interaction.editReply({ embeds: [emb] });
    await this.logs.send(interaction.client, "sanction", emb);
  }

  @ButtonComponent({ id: /^modpro:warn:\d{17,20}$/ })
  async onQuickWarn(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (!this.hasStaffAccess(interaction)) {
      await interaction.reply({
        embeds: [errorEmbed("Accès staff requis", "Permission de modération manquante.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    const target = await interaction.client.users.fetch(targetId).catch(() => null);
    if (!target || target.bot) {
      await interaction.reply({
        embeds: [errorEmbed("Cible invalide", "Impossible d'avertir cet utilisateur.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await this.mod.addWarn(target.id, interaction.user.id, "Warn rapide depuis /casier");
    const count = await this.mod.countWarns(target.id);
    const logEmb = sanctionEmbed({
      target,
      moderator: interaction.user,
      action: "warn",
      reason: "Warn rapide depuis /casier",
    }).addFields({ name: "Total warns actifs", value: String(count), inline: true });
    await this.logs.send(interaction.client, "sanction", logEmb);
    await interaction.reply({
      embeds: [
        successEmbed(
          "Warn enregistré",
          `<@${target.id}> a reçu un avertissement (total actif : **${count}**).`,
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: /^modpro:mute1h:\d{17,20}$/ })
  async onQuickMute(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (!this.hasStaffAccess(interaction)) {
      await interaction.reply({
        embeds: [errorEmbed("Accès staff requis", "Permission de modération manquante.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    const member = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!member || !member.moderatable) {
      await interaction.reply({
        embeds: [errorEmbed("Impossible de mute", "Membre introuvable ou au-dessus du bot.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const ms = 3_600_000;
    await member.timeout(ms, auditReason("Mute rapide 1h depuis /casier", interaction.user));
    await this.mod.log("MUTE", member.id, interaction.user.id, "Mute rapide 1h depuis /casier", {
      durationMs: ms,
    });
    const logEmb = sanctionEmbed({
      target: member.user,
      moderator: interaction.user,
      action: "mute",
      reason: "Mute rapide 1h depuis /casier",
      duration: "1h",
    });
    await this.logs.send(interaction.client, "sanction", logEmb);
    await interaction.reply({
      embeds: [successEmbed("Mute appliqué", `<@${member.id}> est mute pour **1 heure**.`)],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: /^modpro:note:\d{17,20}$/ })
  async onQuickNoteButton(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (!this.hasStaffAccess(interaction)) {
      await interaction.reply({
        embeds: [errorEmbed("Accès staff requis", "Permission de modération manquante.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.customId.split(":")[2]!;
    const modal = new ModalBuilder()
      .setCustomId(`modpro:note:modal:${targetId}`)
      .setTitle("Ajouter une note staff privée");
    const input = new TextInputBuilder()
      .setCustomId("content")
      .setLabel("Contenu de la note (visible uniquement par le staff)")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(500);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
    await interaction.showModal(modal);
  }

  @ModalComponent({ id: /^modpro:note:modal:\d{17,20}$/ })
  async onQuickNoteModal(interaction: ModalSubmitInteraction) {
    if (!interaction.inCachedGuild()) return;
    if (!this.hasStaffAccess(interaction)) return;
    const targetId = interaction.customId.split(":")[3]!;
    const content = interaction.fields.getTextInputValue("content").trim();
    if (!content) {
      await interaction.reply({
        embeds: [errorEmbed("Note vide", "Saisis un texte non vide.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const notes = await loadStaffNotes(this.settings, targetId);
    notes.push({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: interaction.user.id,
      content,
      createdAt: Date.now(),
    });
    await saveStaffNotes(this.settings, targetId, notes);
    await this.mod.note(targetId, interaction.user.id, content);
    await interaction.reply({
      embeds: [successEmbed("Note staff enregistrée", `Note ajoutée au casier de <@${targetId}>.`)],
      flags: MessageFlags.Ephemeral,
    });
  }

  // ────────────────────────────── /tempban
  @Slash({
    name: "tempban",
    description: "Bannir temporairement un membre avec débannissement automatique",
  })
  async tempban(
    @SlashOption(
      {
        name: "member",
        nameLocalizations: { fr: "membre" },
        description: "Membre à bannir temporairement",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    target: User,
    @SlashOption({
      name: "duration",
      nameLocalizations: { fr: "duree" },
      description: "Durée (ex : 1h, 1d, 7d, 30d — max 365d)",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    duration: string,
    @SlashOption({
      name: "reason",
      nameLocalizations: { fr: "raison" },
      description: "Motif du bannissement temporaire",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    reason: string | undefined,
    @SlashOption({
      name: "purge-days",
      nameLocalizations: { fr: "purge-jours" },
      description: "Jours de messages à supprimer (0-7)",
      type: ApplicationCommandOptionType.Integer,
      required: false,
      minValue: 0,
      maxValue: 7,
    })
    purgeDays: number | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    const parsed = parseBoundedDuration(duration, {
      minMs: MIN_TEMPBAN_MS,
      maxMs: MAX_TEMPBAN_MS,
      required: true,
    });
    if (!parsed.ok) {
      await failInteraction(
        interaction,
        errorEmbed("Durée invalide", `${parsed.reason}\nBornes : **1m** à **365d**.`),
      );
      return;
    }
    const checked = await resolveSanctionTarget(interaction, target, { requireMember: false });
    if (!checked) return;
    if (checked.member && !checked.member.bannable) {
      await failInteraction(
        interaction,
        errorEmbed("Permissions insuffisantes", `Le bot ne peut pas bannir ${target}.`),
      );
      return;
    }
    await interaction.deferReply();

    const expiresAt = Date.now() + parsed.ms;
    const dmDelivered = checked.member
      ? await notifySanction({
          target,
          moderator: interaction.user,
          kind: "ban",
          guildName: interaction.guild.name,
          reason,
          durationMs: parsed.ms,
        })
      : false;

    try {
      await interaction.guild.members.ban(target.id, {
        reason: auditReason(
          `[TEMPBAN ${formatDuration(parsed.ms)}] ${reason ?? ""}`,
          interaction.user,
        ),
        deleteMessageSeconds: (purgeDays ?? 0) * 86_400,
      });
    } catch (err) {
      await failInteraction(interaction, errorEmbed("Échec tempban", errorMessage(err)));
      return;
    }

    await this.mod.addBan(
      target.id,
      interaction.user.id,
      `[TEMPBAN ${formatDuration(parsed.ms)}] ${reason ?? ""}`.trim(),
    );
    const entries = (await loadTempBans(this.settings)).filter((e) => e.userId !== target.id);
    entries.push({
      userId: target.id,
      moderatorId: interaction.user.id,
      reason: reason ?? null,
      expiresAt,
      createdAt: Date.now(),
    });
    await saveTempBans(this.settings, entries);

    const embed = sanctionEmbed({
      target,
      moderator: interaction.user,
      action: "ban",
      reason,
      duration: `${formatDuration(parsed.ms)} · débannissement auto ${discordTime(new Date(expiresAt), "R")}`,
    }).addFields(dmField(dmDelivered));
    await interaction.editReply({ embeds: [embed] });
    await this.logs.send(interaction.client, "sanction", embed);
  }

  // ────────────────────────────── /lockdown (FR: verrouillage)
  @Slash({
    name: "lockdown",
    nameLocalizations: { fr: "verrouillage" },
    description: "Verrouiller ou déverrouiller tous les salons publics en cas de raid (admin)",
  })
  async lockdown(
    @SlashChoice({ name: "enable", value: "enable" })
    @SlashChoice({ name: "disable", value: "disable" })
    @SlashOption({
      name: "mode",
      description: "Activer ou lever le verrouillage d'urgence",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    mode: "enable" | "disable",
    @SlashOption({
      name: "reason",
      nameLocalizations: { fr: "raison" },
      description: "Motif affiché dans le journal de modération",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    reason: string | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    if (
      !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
      !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
    ) {
      await failInteraction(
        interaction,
        errorEmbed(
          "Permission requise",
          "Seuls les administrateurs peuvent déclencher `/verrouillage`.",
        ),
      );
      return;
    }
    await interaction.deferReply();

    const raw = await this.settings.getRaw(LOCKDOWN_SETTING_KEY).catch(() => undefined);
    const state = parseJsonSetting<LockdownState | null>(raw, null);
    const everyoneId = interaction.guild.id;

    if (mode === "enable") {
      if (state?.active) {
        await interaction.editReply({
          embeds: [
            warningEmbed(
              "Verrouillage déjà actif",
              `Un verrouillage est déjà en cours depuis ${discordTime(new Date(state.lockedAt), "R")} par <@${state.lockedBy}>.`,
            ),
          ],
        });
        return;
      }
      const saved: Record<string, boolean | null> = {};
      let lockedCount = 0;
      for (const ch of interaction.guild.channels.cache.values()) {
        if (ch.type !== ChannelType.GuildText) continue;
        const textCh = ch as TextChannel;
        const perms = textCh.permissionsFor(everyoneId);
        // Only lock channels where @everyone can currently view AND write (avoid touching private/staff/read-only channels).
        if (
          !perms?.has(PermissionFlagsBits.ViewChannel) ||
          !perms.has(PermissionFlagsBits.SendMessages)
        ) {
          continue;
        }
        const ow = textCh.permissionOverwrites.cache.get(everyoneId);
        const prev: boolean | null = ow?.allow.has(PermissionFlagsBits.SendMessages)
          ? true
          : ow?.deny.has(PermissionFlagsBits.SendMessages)
            ? false
            : null;
        try {
          await textCh.permissionOverwrites.edit(
            everyoneId,
            { SendMessages: false },
            { reason: auditReason(`LOCKDOWN: ${reason ?? "urgence raid"}`, interaction.user) },
          );
          saved[textCh.id] = prev;
          lockedCount++;
        } catch {
          // Skip channels the bot cannot edit.
        }
      }
      const nextState: LockdownState = {
        active: true,
        reason: reason ?? null,
        lockedBy: interaction.user.id,
        lockedAt: Date.now(),
        channels: saved,
      };
      await this.settings.set(LOCKDOWN_SETTING_KEY, JSON.stringify(nextState)).catch(() => null);
      await this.mod.log("LOCKDOWN_ON", null, interaction.user.id, reason, { lockedCount });

      const emb = warningEmbed(
        "🚨 Verrouillage d'urgence activé",
        `**${lockedCount}** salon(s) public(s) verrouillé(s) en écriture.\nMotif : ${reason ?? "Protection anti-raid"}\n\nUtilise \`/verrouillage mode:disable\` pour tout restaurer à l'identique.`,
      );
      await interaction.editReply({ embeds: [emb] });
      await this.logs.send(interaction.client, "sanction", emb);
      return;
    }

    if (!state?.active) {
      await interaction.editReply({
        embeds: [
          warningEmbed("Aucun verrouillage actif", "Le serveur n'est pas en mode verrouillage."),
        ],
      });
      return;
    }

    let restored = 0;
    for (const [channelId, prev] of Object.entries(state.channels)) {
      const ch = interaction.guild.channels.cache.get(channelId);
      if (!ch || ch.type !== ChannelType.GuildText) continue;
      try {
        await (ch as TextChannel).permissionOverwrites.edit(
          everyoneId,
          { SendMessages: prev },
          { reason: auditReason(`UNLOCKDOWN: ${reason ?? "fin d'alerte"}`, interaction.user) },
        );
        restored++;
      } catch {
        // Ignore deleted/uneditable channels.
      }
    }
    await this.settings
      .set(LOCKDOWN_SETTING_KEY, JSON.stringify({ ...state, active: false, channels: {} }))
      .catch(() => null);
    await this.mod.log("LOCKDOWN_OFF", null, interaction.user.id, reason, { restored });

    const emb = successEmbed(
      "🔓 Verrouillage levé",
      `**${restored}** salon(s) restauré(s) dans leur état d'origine.`,
    );
    await interaction.editReply({ embeds: [emb] });
    await this.logs.send(interaction.client, "sanction", emb);
  }

  // ────────────────────────────── /staff-note (FR: note-staff)
  @Slash({
    name: "staff-note",
    nameLocalizations: { fr: "note-staff" },
    description: "Gérer les notes privées staff d'un membre (invisible pour le membre)",
  })
  async staffNote(
    @SlashChoice({ name: "add", value: "add" })
    @SlashChoice({ name: "list", value: "list" })
    @SlashChoice({ name: "clear", value: "clear" })
    @SlashOption({
      name: "action",
      description: "Ajouter, lister ou effacer les notes staff",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    action: "add" | "list" | "clear",
    @SlashOption(
      {
        name: "member",
        nameLocalizations: { fr: "membre" },
        description: "Membre concerné",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    target: User,
    @SlashOption({
      name: "text",
      nameLocalizations: { fr: "texte" },
      description: "Texte de la note (requis pour add)",
      type: ApplicationCommandOptionType.String,
      required: false,
      maxLength: 500,
    })
    text: string | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    if (action === "add") {
      const clean = text?.trim();
      if (!clean) {
        await interaction.reply({
          embeds: [errorEmbed("Texte manquant", "Précise l'option `texte` pour ajouter une note.")],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      const notes = await loadStaffNotes(this.settings, target.id);
      notes.push({
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: interaction.user.id,
        content: clean,
        createdAt: Date.now(),
      });
      await saveStaffNotes(this.settings, target.id, notes);
      await this.mod.note(target.id, interaction.user.id, clean);
      await interaction.reply({
        embeds: [
          successEmbed(
            "Note staff ajoutée",
            `Note enregistrée sur <@${target.id}> (total : **${notes.length}**).`,
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (action === "clear") {
      await saveStaffNotes(this.settings, target.id, []);
      await interaction.reply({
        embeds: [
          successEmbed(
            "Notes effacées",
            `Toutes les notes staff de <@${target.id}> ont été supprimées.`,
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const notes = await loadStaffNotes(this.settings, target.id);
    if (notes.length === 0) {
      await interaction.reply({
        embeds: [
          brandedEmbed({
            title: `📝 Notes staff — ${target.username}`,
            description: "Aucune note enregistrée.",
            kind: "muted",
          }),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const embed = brandedEmbed({
      title: `📝 Notes staff — ${target.username}`,
      description: notes
        .slice(-10)
        .toReversed()
        .map(
          (n, idx) =>
            `**${idx + 1}.** ${discordTime(new Date(n.createdAt), "R")} · par <@${n.authorId}>\n${n.content}`,
        )
        .join("\n\n"),
      kind: "info",
    });
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
}
