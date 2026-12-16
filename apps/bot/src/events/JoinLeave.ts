import { injectable, inject } from "tsyringe";
import { Bot, Discord, On, Once, type ArgsOf } from "discordx";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  AuditLogEvent,
  ButtonBuilder,
  ButtonStyle,
  type Client,
  type Guild,
  type GuildMember,
} from "discord.js";
import { renderWelcomeCard } from "~/lib/welcome-card";
import { GUIDE_NOTICE_DEFAULT_CHANNEL_ID } from "~/lib/guide-notice";
import { LogService } from "~/services/LogService";
import { InviteTracker } from "~/services/InviteTracker";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { SettingsService } from "~/services/SettingsService";
import { BackendClient } from "~/lib/backend-client";
import { AUTO_ROLE_ID } from "~/lib/constants";
import { ModerationService } from "~/services/ModerationService";
import { LevelService } from "~/services/LevelService";
import { RACE_ROLE_IDS } from "@aphrody/shenron-config/races";
import { levelOfRoleId, memberRaceId } from "~/lib/race-levels";
import { env } from "~/lib/env";

@Discord()
@Bot("shenron")
@injectable()
export class JoinLeaveEvent {
  constructor(
    @inject(LogService) private logs: LogService,
    @inject(InviteTracker) private invites: InviteTracker,
    @inject(BackendClient) private backend: BackendClient,
    @inject(MessageTemplateService) private msg: MessageTemplateService,
    @inject(SettingsService) private settings: SettingsService,
    @inject(ModerationService) private mod: ModerationService,
    @inject(LevelService) private levels: LevelService,
  ) {}

  @Once({ event: "clientReady" })
  async init([client]: [Client]) {
    const g = client.guilds.cache.get(env.GUILD_ID);
    if (!g) return;
    await this.invites.sync(g);
    await this.backfillAutoRole(g);
  }

  @On({ event: "inviteCreate" })
  async onInviteCreate([invite]: ArgsOf<"inviteCreate">) {
    if (!invite.guild || invite.guild.id !== env.GUILD_ID) return;
    await this.invites.sync(invite.guild as Guild);
    const inviter = invite.inviter;
    const embed = this.logs
      .makeEmbed("📨 Lien d'invitation créé", 0x38bdf8)
      .addFields(
        { name: "Créé par", value: inviter ? `${inviter} (${inviter.id})` : "Inconnu", inline: true },
        { name: "Code", value: `\`${invite.code}\``, inline: true },
        { name: "Salon", value: invite.channel ? `<#${invite.channel.id}>` : "—", inline: true },
        {
          name: "Limite d'utilisations",
          value: invite.maxUses ? String(invite.maxUses) : "Illimitée",
          inline: true,
        },
        {
          name: "Expiration",
          value: invite.expiresTimestamp
            ? `<t:${Math.floor(invite.expiresTimestamp / 1000)}:R>`
            : "Jamais",
          inline: true,
        },
      );
    await this.logs.send(invite.client, "invites", embed);
  }

  @On({ event: "inviteDelete" })
  async onInviteDelete([invite]: ArgsOf<"inviteDelete">) {
    if (!invite.guild || invite.guild.id !== env.GUILD_ID) return;
    await this.invites.sync(invite.guild as Guild);
    let deletedBy = "Inconnu / expiré";
    try {
      const guild = invite.guild as Guild;
      if (typeof guild.fetchAuditLogs === "function") {
        const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.InviteDelete, limit: 3 });
        const entry = logs.entries.find(
          (e) => Date.now() - e.createdTimestamp < 10_000,
        );
        if (entry?.executor) deletedBy = `<@${entry.executor.id}>`;
      }
    } catch {
      // Missing ViewAuditLog permission
    }
    const embed = this.logs
      .makeEmbed("🗑️ Lien d'invitation supprimé", 0xef4444)
      .addFields(
        { name: "Code", value: `\`${invite.code}\``, inline: true },
        { name: "Salon", value: invite.channel ? `<#${invite.channel.id}>` : "—", inline: true },
        { name: "Supprimé par", value: deletedBy, inline: true },
      );
    await this.logs.send(invite.client, "invites", embed);
  }

  @On({ event: "guildMemberAdd" })
  async onJoin([member]: ArgsOf<"guildMemberAdd">) {
    if (member.guild?.id && member.guild.id !== env.GUILD_ID) return;
    await this.backend.economy.ensureUser(member.id).catch(() => null);

    const activeJail = await this.mod.getActiveJail(member.id);
    let jailedOnRejoin = false;

    if (activeJail) {
      if (activeJail.expiresAt && activeJail.expiresAt.getTime() <= Date.now()) {
        await this.backend.moderation.releaseJail(member.id).catch(() => null);
        await this.mod.log("UNJAIL", member.id, "bot", "Jail expired while offline");
      } else {
        // Still active! Re-jail them.
        const roleId = env.JAIL_ROLE_ID || process.env.JAIL_ROLE_ID;
        if (roleId) {
          const role =
            member.guild.roles.cache.get(roleId) ??
            (await member.guild.roles.fetch(roleId).catch(() => null));
          const reapplied = role
            ? await member.roles
                .add(role, "Re-jail on rejoin (attempted escape)")
                .then(() => true)
                .catch(() => false)
            : false;
          if (role && !reapplied) {
            await this.signalerEvasion(
              member,
              activeJail.reason,
              `ajout du rôle ${role.id} refusé (hiérarchie ou permission Manage Roles)`,
            );
          } else if (role) {
            jailedOnRejoin = true;

            const jailEmbed = this.logs
              .makeEmbed("⛓️ Re-jail automatique", 0xef4444)
              .setDescription(
                `<@${member.id}> a tenté de fuir en quittant le serveur, mais sa peine est toujours en cours. Le rôle de jail a été réappliqué.`,
              )
              .addFields(
                { name: "Cible", value: `${member.user} (${member.id})`, inline: true },
                {
                  name: "Raison de base",
                  value: activeJail.reason ?? "*(non précisée)*",
                  inline: true,
                },
              );
            await this.logs.send(member.client, "sanction", jailEmbed);
          } else {
            await this.signalerEvasion(
              member,
              activeJail.reason,
              `rôle ${roleId} introuvable sur la guild`,
            );
          }
        } else {
          await this.signalerEvasion(member, activeJail.reason, "JAIL_ROLE_ID non configuré");
        }
      }
    }

    if (!jailedOnRejoin) {
      await this.assignAutoRole(member);
    }
    const detected = await this.invites.detectInviter(member.guild);
    await this.backend
      .rpc("invites.record", {
        userId: member.id,
        inviterId: detected.inviterId,
        code: detected.code,
      })
      .catch(() => null);

    let inviterStats: { total: number; week: number } | null = null;
    if (detected.inviterId) {
      inviterStats = await this.backend
        .rpcOr<{ total: number; week: number } | null>(
          "invites.stats",
          { inviterId: detected.inviterId },
          null,
        )
        .catch(() => null);
    }

    const accountAgeDays = Math.floor((Date.now() - member.user.createdTimestamp) / 86_400_000);
    const freshWarning = accountAgeDays < 7 ? " ⚠️ *(compte récent)*" : "";
    const inviterDisplay = detected.inviterId
      ? `<@${detected.inviterId}> (code \`${detected.code ?? "?"}\`)${inviterStats ? ` · **${inviterStats.total}** invite(s) au total (${inviterStats.week} cette semaine)` : ""}`
      : "Inconnu / lien vanity ou expiré";

    const embed = this.logs
      .makeEmbed("🟢 Nouveau membre", 0x22c55e)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: "Membre", value: `${member} (${member.id})`, inline: true },
        {
          name: "Compte créé",
          value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>${freshWarning}`,
          inline: true,
        },
        { name: "Membres serveur", value: String(member.guild.memberCount), inline: true },
        { name: "Invité par", value: inviterDisplay, inline: false },
      );
    await this.logs.send(member.client, "joinLeave", embed);

    const inviteEmbed = this.logs
      .makeEmbed("📨 Arrivée par invitation", detected.inviterId ? 0x22c55e : 0xfbbf24)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: "Membre arrivé", value: `${member} (${member.id})`, inline: true },
        {
          name: "Inviteur",
          value: detected.inviterId ? `<@${detected.inviterId}>` : "Inconnu",
          inline: true,
        },
        {
          name: "Code utilisé",
          value: detected.code ? `\`discord.gg/${detected.code}\`` : "—",
          inline: true,
        },
        {
          name: "Total invitations de l'inviteur",
          value: inviterStats
            ? `**${inviterStats.total}** au total · **${inviterStats.week}** sur les 7 derniers jours`
            : detected.inviterId
              ? "1"
              : "—",
          inline: false,
        },
        {
          name: "Âge du compte",
          value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>${freshWarning}`,
          inline: true,
        },
      );
    await this.logs.send(member.client, "invites", inviteEmbed);

    // Carte de bienvenue Skia 2× (activée par défaut si un salon de bienvenue existe),
    // avec repli automatique sur le template texte `welcome`.
    const cardEnabled = await this.settings.getBool("welcome.card_enabled", true);
    let sentCard = false;
    if (cardEnabled && !jailedOnRejoin) {
      try {
        const welcomeCh = await this.msg.resolveChannel("channel.welcome", member.client);
        if (welcomeCh) {
          const inviterUser = detected.inviterId
            ? await member.client.users.fetch(detected.inviterId).catch(() => null)
            : null;
          const png = await renderWelcomeCard({
            username: member.user.username,
            displayName: member.displayName,
            avatarUrl: member.user.displayAvatarURL({ extension: "png", size: 256 }),
            memberCount: member.guild.memberCount,
            guildName: member.guild.name,
            inviterName: inviterUser?.username ?? null,
          });
          const attachment = new AttachmentBuilder(png, { name: "bienvenue-dbfr.png" });
          const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel("Notice & Commandes")
              .setEmoji("📖")
              .setURL(`https://discord.com/channels/${member.guild.id}/${GUIDE_NOTICE_DEFAULT_CHANNEL_ID}`),
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel("dragonballfr.com")
              .setEmoji("🐉")
              .setURL("https://dragonballfr.com"),
          );
          await welcomeCh.send({
            content: `Bienvenue parmi les guerriers de **${member.guild.name}**, <@${member.id}> ! 🐉`,
            files: [attachment],
            components: [row],
          });
          sentCard = true;
        }
      } catch {
        sentCard = false;
      }
    }

    if (!sentCard) {
      // Annonce publique (templatable depuis /messages du dashboard).
      await this.msg.publish(
        "welcome",
        {
          user: `<@${member.id}>`,
          userName: member.user.username,
          userId: member.id,
          guildName: member.guild.name,
          memberCount: member.guild.memberCount,
          inviter: detected.inviterId ? `<@${detected.inviterId}>` : "—",
        },
        member.client,
      );
    }
  }

  /**
   * Le re-cachot a échoué : la peine court toujours mais le rôle n'a pas pu
   * être réappliqué. Sans ce signalement, l'évasion était TOTALEMENT muette —
   * ni journal, ni salon de sanction — et le membre repartait blanchi.
   */
  private async signalerEvasion(
    member: GuildMember,
    raison: string | null | undefined,
    cause: string,
  ): Promise<void> {
    console.error(
      `[JAIL] Évasion non contrée pour ${member.id} (${member.user.username}) : ${cause}`,
    );
    const embed = this.logs
      .makeEmbed("⚠️ Évasion de cachot non contrée", 0xf59e0b)
      .setDescription(
        `<@${member.id}> est revenu avec une peine toujours en cours, mais le rôle de cachot n'a PAS pu être réappliqué. Sanction à reposer à la main.`,
      )
      .addFields(
        { name: "Cible", value: `${member.user} (${member.id})`, inline: true },
        { name: "Cause", value: cause, inline: true },
        { name: "Raison de base", value: raison ?? "*(non précisée)*" },
      );
    await this.logs.send(member.client, "sanction", embed).catch(() => {});
  }

  private async assignAutoRole(member: GuildMember): Promise<boolean> {
    if (member.user.bot) return false;
    // Setting `role.auto_join` override la constante AUTO_ROLE_ID — l'admin
    // peut désactiver le feature en ne configurant rien (et la const fallback
    // est aussi un placeholder valide que l'admin peut remplacer).
    const roleId = (await this.settings.getSnowflake("role.auto_join")) ?? AUTO_ROLE_ID;
    if (!roleId) return false;
    // Sécurité : un rôle de RACE ne doit JAMAIS être attribué automatiquement
    // (la race est un choix via /race) — empêche le re-bug « Saiyan auto à tous ».
    if (RACE_ROLE_IDS.includes(roleId)) return false;
    if (member.roles.cache.has(roleId)) return false;
    const role =
      member.guild.roles.cache.get(roleId) ??
      (await member.guild.roles.fetch(roleId).catch(() => null));
    if (!role) return false;
    const me = member.guild.members.me;
    if (me && role.position >= me.roles.highest.position) return false;
    try {
      await member.roles.add(role, "Auto-role Shenron");
      return true;
    } catch {
      return false;
    }
  }

  private async backfillAutoRole(guild: Guild): Promise<void> {
    try {
      await guild.members.fetch();
    } catch {
      return;
    }
    let granted = 0;
    for (const member of guild.members.cache.values()) {
      if (await this.assignAutoRole(member)) granted++;
    }
    if (granted > 0) {
      console.log(`[auto-role] ${granted} membre(s) ont reçu le rôle auto-join sur ${guild.name}`);
    }
  }

  @On({ event: "guildMemberRemove" })
  async onLeave([member]: ArgsOf<"guildMemberRemove">) {
    if (member.guild?.id && member.guild.id !== env.GUILD_ID) return;
    const rolesList =
      member.roles?.cache
        ?.filter((r) => r.id !== member.guild.id)
        .map((r) => `<@&${r.id}>`)
        .slice(0, 15)
        .join(" ") || "*aucun*";

    const invRecord = await this.backend
      .rpcOr<{ inviterId: string | null; code: string | null } | null>(
        "invites.inviterOf",
        { userId: member.id },
        null,
      )
      .catch(() => null);

    const embed = this.logs
      .makeEmbed("🔴 Départ d'un membre", 0xef4444)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: "Membre", value: `${member.user.username} (<@${member.id}> · ${member.id})`, inline: true },
        {
          name: "Avait rejoint",
          value: member.joinedTimestamp
            ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
            : "—",
          inline: true,
        },
        { name: "Membres restants", value: String(member.guild.memberCount), inline: true },
        { name: "Rôles portés", value: rolesList.slice(0, 1024), inline: false },
      );
    await this.logs.send(member.client, "joinLeave", embed);

    if (invRecord?.inviterId) {
      const invStats = await this.backend
        .rpcOr<{ total: number; week: number } | null>(
          "invites.stats",
          { inviterId: invRecord.inviterId },
          null,
        )
        .catch(() => null);
      const invLeaveEmbed = this.logs
        .makeEmbed("📤 Départ d'un membre invité", 0xf97316)
        .addFields(
          { name: "Membre parti", value: `${member.user.username} (${member.id})`, inline: true },
          { name: "Avait été invité par", value: `<@${invRecord.inviterId}>`, inline: true },
          {
            name: "Code initial",
            value: invRecord.code ? `\`${invRecord.code}\`` : "—",
            inline: true,
          },
          {
            name: "Historique inviteur",
            value: invStats ? `**${invStats.total}** arrivées enregistrées` : "—",
            inline: false,
          },
        );
      await this.logs.send(member.client, "invites", invLeaveEmbed);
    }

    // Annonce publique départ (templatable).
    await this.msg.publish(
      "farewell",
      {
        userName: member.user.username,
        userId: member.id,
        memberCount: member.guild.memberCount,
      },
      member.client,
    );
  }

  /**
   * 🎯 Sync structurel : quand les rôles d'un membre changent, on re-dérive
   * son `lastLevelReached` + `currentLevelRoleId` en se basant sur le plus
   * haut rôle level-reward qu'il possède. Évite la dérive DB ↔ Discord.
   */
  @On({ event: "guildMemberUpdate" })
  async onUpdate([oldM, newM]: ArgsOf<"guildMemberUpdate">) {
    if (oldM.partial) return;
    const oldRoles = new Set(oldM.roles.cache.keys());
    const newRoles = new Set(newM.roles.cache.keys());
    const added = [...newRoles].filter((r) => !oldRoles.has(r));
    const removed = [...oldRoles].filter((r) => !newRoles.has(r));
    if (added.length === 0 && removed.length === 0) return;

    if ([...added, ...removed].some((r) => RACE_ROLE_IDS.includes(r))) {
      const race = memberRaceId(newM);
      await this.backend.rpc("users.setRace", { userId: newM.id, race }).catch(() => null);
      await this.levels.syncRaceLevelRoles(newM);
      return;
    }

    if (![...added, ...removed].some((r) => levelOfRoleId(r) !== null)) return;
    let best: { level: number; roleId: string } | null = null;
    for (const rid of newRoles) {
      const lvl = levelOfRoleId(rid);
      if (lvl !== null && (!best || lvl > best.level)) best = { level: lvl, roleId: rid };
    }
    await this.backend
      .rpc("xp.updateLevelRoleState", {
        userId: newM.id,
        currentLevelRoleId: best?.roleId ?? null,
      })
      .catch(() => null);
  }
}
