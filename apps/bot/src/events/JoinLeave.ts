// SPDX-License-Identifier: Apache-2.0
import { container, injectable, inject } from "tsyringe";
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
import { LogService, buildLogModActionRow, buildRaidLockdownRow } from "~/services/LogService";
import { NameHistoryService, formatWrittenIdentity } from "~/services/NameHistoryService";
import { InviteTracker } from "~/services/InviteTracker";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { SettingsService } from "~/services/SettingsService";
import { BackendClient } from "~/lib/backend-client";
import { AUTO_ROLE_ID } from "~/lib/constants";
import { ModerationService } from "~/services/ModerationService";
import { LevelService } from "~/services/LevelService";
import { EconomyService } from "~/services/EconomyService";
import { formatVoiceDuration } from "~/events/AuditLog";
import { RACE_ROLE_IDS } from "@aphrody/shenron-config/races";
import { levelOfRoleId, memberRaceId } from "~/lib/race-levels";
import { env } from "~/lib/env";

const INVITE_LEAVES_KEY = "engage.invites.leaves";
const INVITE_CHURN_KEY = "engage.invites.churn";
const INVITE_MILESTONES_KEY = "engage.invites.milestones";
const RAID_BURST_WINDOW_MS = 60_000;
const RAID_BURST_THRESHOLD = 6;
const RAID_ALERT_COOLDOWN_MS = 5 * 60_000;

export const INVITE_MILESTONES: ReadonlyArray<{ count: number; zeni: number }> = [
  { count: 5, zeni: 1_500 },
  { count: 15, zeni: 5_000 },
  { count: 30, zeni: 12_000 },
];

interface InviterLeaveRecord {
  leftUserIds: string[];
}

const recentJoinTimestamps: number[] = [];
let lastRaidAlertAt = 0;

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
    @inject(EconomyService) private eco: EconomyService,
  ) {}

  private async loadLeavesMap(): Promise<Record<string, InviterLeaveRecord>> {
    const raw = await this.settings.getRaw(INVITE_LEAVES_KEY).catch(() => undefined);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, InviterLeaveRecord>;
    } catch {
      return {};
    }
  }

  private async saveLeavesMap(map: Record<string, InviterLeaveRecord>): Promise<void> {
    await this.settings.set(INVITE_LEAVES_KEY, JSON.stringify(map)).catch(() => null);
  }

  private async recordInviteeLeave(inviterId: string, leftUserId: string): Promise<number> {
    const map = await this.loadLeavesMap();
    const rec = map[inviterId] ?? { leftUserIds: [] };
    if (!rec.leftUserIds.includes(leftUserId)) {
      rec.leftUserIds.push(leftUserId);
      if (rec.leftUserIds.length > 500) rec.leftUserIds = rec.leftUserIds.slice(-500);
      map[inviterId] = rec;
      await this.saveLeavesMap(map);
    }
    return rec.leftUserIds.length;
  }

  private async clearInviteeLeave(
    inviterId: string,
    rejoinedUserId: string,
  ): Promise<{ leftCount: number; wasPreviousLeaver: boolean; churnCount: number }> {
    const map = await this.loadLeavesMap();
    const rec = map[inviterId];
    const wasPreviousLeaver = Boolean(rec?.leftUserIds.includes(rejoinedUserId));
    let leftCount = rec?.leftUserIds.length ?? 0;
    if (rec && wasPreviousLeaver) {
      const next = rec.leftUserIds.filter((id) => id !== rejoinedUserId);
      map[inviterId] = { leftUserIds: next };
      await this.saveLeavesMap(map);
      leftCount = next.length;
    }

    let churnCount = 0;
    if (wasPreviousLeaver) {
      const rawChurn = await this.settings.getRaw(INVITE_CHURN_KEY).catch(() => undefined);
      let churn: Record<string, number> = {};
      if (rawChurn) {
        try {
          churn = JSON.parse(rawChurn) as Record<string, number>;
        } catch {
          churn = {};
        }
      }
      const pairKey = `${inviterId}:${rejoinedUserId}`;
      churnCount = (churn[pairKey] ?? 0) + 1;
      churn[pairKey] = churnCount;
      const keys = Object.keys(churn);
      if (keys.length > 500) {
        for (const k of keys.slice(0, keys.length - 500)) delete churn[k];
      }
      await this.settings.set(INVITE_CHURN_KEY, JSON.stringify(churn)).catch(() => null);
    }

    return { leftCount, wasPreviousLeaver, churnCount };
  }

  private async grantInviteMilestones(
    client: Client,
    inviterId: string,
    activeInvites: number,
  ): Promise<void> {
    if (activeInvites < INVITE_MILESTONES[0]!.count) return;
    const raw = await this.settings.getRaw(INVITE_MILESTONES_KEY).catch(() => undefined);
    let claimed: Record<string, number[]> = {};
    if (raw) {
      try {
        claimed = JSON.parse(raw) as Record<string, number[]>;
      } catch {
        claimed = {};
      }
    }
    const done = new Set(claimed[inviterId] ?? []);
    const newlyReached = INVITE_MILESTONES.filter(
      (m) => activeInvites >= m.count && !done.has(m.count),
    );
    if (newlyReached.length === 0) return;

    for (const m of newlyReached) {
      done.add(m.count);
      await this.eco
        .creditZeni(inviterId, m.zeni, {
          source: "activity",
          propagateFusion: false,
        })
        .catch(() => null);

      const milestoneEmbed = this.logs
        .makeEmbed("🏆 Palier d'invitations atteint !", 0xfbbf24)
        .setDescription(
          `<@${inviterId}> vient d'atteindre **${m.count} invitations actives** et reçoit **+${m.zeni.toLocaleString("fr-FR")} Ƶ** !`,
        )
        .addFields(
          { name: "Recruteur", value: `<@${inviterId}>`, inline: true },
          { name: "Palier", value: `**${m.count}** actifs`, inline: true },
          { name: "Récompense", value: `+${m.zeni.toLocaleString("fr-FR")} Ƶ`, inline: true },
        );
      await this.logs.send(client, "invites", milestoneEmbed);
    }

    claimed[inviterId] = [...done].sort((a, b) => a - b);
    await this.settings.set(INVITE_MILESTONES_KEY, JSON.stringify(claimed)).catch(() => null);
  }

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
    const embed = this.logs.makeEmbed("📨 Lien d'invitation créé", 0x38bdf8).addFields(
      { name: "Créé par", value: inviter ? `${inviter} (${inviter.id})` : "Inconnu", inline: true },
      { name: "Code", value: `\`discord.gg/${invite.code}\``, inline: true },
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
        const entry = logs.entries.find((e) => Date.now() - e.createdTimestamp < 10_000);
        if (entry?.executor) deletedBy = `<@${entry.executor.id}>`;
      }
    } catch {
      // Missing ViewAuditLog permission
    }
    const embed = this.logs
      .makeEmbed("🗑️ Lien d'invitation supprimé", 0xef4444)
      .addFields(
        { name: "Code", value: `\`discord.gg/${invite.code}\``, inline: true },
        { name: "Salon", value: invite.channel ? `<#${invite.channel.id}>` : "—", inline: true },
        { name: "Supprimé par", value: deletedBy, inline: true },
      );
    await this.logs.send(invite.client, "invites", embed);
  }

  @On({ event: "guildMemberAdd" })
  async onJoin([member]: ArgsOf<"guildMemberAdd">) {
    if (member.guild?.id && member.guild.id !== env.GUILD_ID) return;
    await this.backend.economy.ensureUser(member.id).catch(() => null);
    if (container.isRegistered(NameHistoryService)) {
      const initialLabel =
        member.displayName && member.displayName !== member.user.username
          ? `${member.displayName} (@${member.user.username})`
          : `@${member.user.username}`;
      await container
        .resolve(NameHistoryService)
        .ensureInitialSnapshot(member.id, initialLabel)
        .catch(() => null);
    }

    // Anti-raid join velocity detector (rolling 60s window)
    const now = Date.now();
    recentJoinTimestamps.push(now);
    while (
      recentJoinTimestamps.length > 0 &&
      now - recentJoinTimestamps[0]! > RAID_BURST_WINDOW_MS
    ) {
      recentJoinTimestamps.shift();
    }
    if (
      recentJoinTimestamps.length >= RAID_BURST_THRESHOLD &&
      now - lastRaidAlertAt > RAID_ALERT_COOLDOWN_MS
    ) {
      lastRaidAlertAt = now;
      const raidEmbed = this.logs
        .makeEmbed("🚨 Alerte pic d'arrivées (Anti-Raid)", 0xef4444)
        .setDescription(
          `**${recentJoinTimestamps.length} membres** viennent de rejoindre le serveur en moins de 60 secondes.\nUtilise le bouton ci-dessous ou \`/verrouillage\` si un raid est en cours.`,
        )
        .addFields(
          { name: "Dernier arrivant", value: `${member} (${member.id})`, inline: true },
          { name: "Membres total", value: String(member.guild.memberCount), inline: true },
        );
      await this.logs.recordDailyMetric?.("raidAlert");
      await this.logs.send(member.client, "modNotify", raidEmbed, undefined, [
        buildRaidLockdownRow(),
      ]);
    }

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

    let dbStats: { total: number; week: number } | null = null;
    let leftCount = 0;
    let churnCount = 0;
    if (detected.inviterId) {
      const [statsRes, leaveRes] = await Promise.all([
        this.backend
          .rpcOr<{ total: number; week: number } | null>(
            "invites.stats",
            { inviterId: detected.inviterId },
            null,
          )
          .catch(() => null),
        this.clearInviteeLeave(detected.inviterId, member.id),
      ]);
      dbStats = statsRes;
      leftCount = leaveRes.leftCount;
      churnCount = leaveRes.churnCount;
    }

    const totalInvites = detected.inviterId
      ? Math.max(dbStats?.total ?? 0, detected.inviterDiscordUses, 1)
      : 0;
    const activeInvites = Math.max(0, totalInvites - leftCount);
    const weekInvites = Math.max(dbStats?.week ?? 0, detected.inviterId ? 1 : 0);
    const isInviteFarmLoop = churnCount >= 2;

    const accountAgeDays = Math.floor((Date.now() - member.user.createdTimestamp) / 86_400_000);
    const freshWarning = accountAgeDays < 7 ? ` ⚠️ *(compte récent : ${accountAgeDays}j)*` : "";
    const farmWarning = isInviteFarmLoop
      ? `\n🚨 **Anti-Farm** : allers-retours répétés (${churnCount}×) détectés — palier non crédité.`
      : "";

    const inviterSummary =
      detected.kind === "vanity"
        ? `🔗 Lien personnalisé (\`discord.gg/${detected.code ?? "?"}\` · **${detected.codeUses ?? "?"}** utilisations)`
        : detected.inviterId
          ? `<@${detected.inviterId}> · code \`discord.gg/${detected.code ?? "?"}\`\n🏆 **${totalInvites}** invitation(s) au total (**${activeInvites}** actif(s) · **${leftCount}** parti(s) · **${weekInvites}** sur 7j)${farmWarning}`
          : "Inconnu (lien expiré, widget ou découverte)";

    const memberIdentity = formatWrittenIdentity({
      id: member.id,
      username: member.user.username,
      globalName: member.user.globalName,
      displayName: member.displayName,
    });
    const embed = this.logs
      .makeEmbed("🟢 Nouveau membre", accountAgeDays < 7 ? 0xf59e0b : 0x22c55e)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: "Membre", value: memberIdentity, inline: true },
        {
          name: "Compte créé",
          value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>${freshWarning}`,
          inline: true,
        },
        { name: "Membres serveur", value: String(member.guild.memberCount), inline: true },
        { name: "Invité par", value: inviterSummary, inline: false },
      );

    const [joinLeaveChId, invitesChId] = await Promise.all([
      this.logs.resolveChannelId("joinLeave", member.client),
      this.logs.resolveChannelId("invites", member.client),
    ]);

    const modButtons = accountAgeDays < 7 ? [buildLogModActionRow(member.id)] : undefined;
    await this.logs.recordDailyMetric?.("join", detected.inviterId);
    await this.logs.send(member.client, "joinLeave", embed, undefined, modButtons);

    if (isInviteFarmLoop && detected.inviterId) {
      const farmEmbed = this.logs
        .makeEmbed("🚨 Alerte Anti-Farm Invitations", 0xef4444)
        .setDescription(
          `<@${member.id}> a quitté et rejoint le serveur **${churnCount} fois** via les invitations de <@${detected.inviterId}>.\nLes récompenses de palier sont bloquées pour cet événement.`,
        )
        .addFields(
          {
            name: "Inviteur",
            value: `<@${detected.inviterId}> (\`${detected.inviterId}\`)`,
            inline: true,
          },
          { name: "Compte utilisé", value: `${member} (\`${member.id}\`)`, inline: true },
          { name: "Âge du compte", value: `${accountAgeDays} jour(s)`, inline: true },
        );
      await this.logs.send(member.client, "modNotify", farmEmbed, undefined, [
        buildLogModActionRow(detected.inviterId),
      ]);
    } else if (detected.inviterId && accountAgeDays >= 7 && !member.user.bot) {
      await this.grantInviteMilestones(member.client, detected.inviterId, activeInvites);
    }

    // Send dedicated rich invite log when `invites` has its own channel (avoid double-post in same channel).
    if (invitesChId && invitesChId !== joinLeaveChId) {
      const inviteTitle =
        detected.kind === "vanity"
          ? "🔗 Arrivée via lien personnalisé (Vanity)"
          : detected.inviterId
            ? "📨 Arrivée par invitation"
            : "❓ Arrivée sans inviteur identifié";

      const inviteEmbed = this.logs
        .makeEmbed(
          inviteTitle,
          detected.inviterId ? 0x22c55e : detected.kind === "vanity" ? 0x38bdf8 : 0xfbbf24,
        )
        .setThumbnail(member.user.displayAvatarURL())
        .addFields(
          { name: "Membre arrivé", value: memberIdentity, inline: true },
          {
            name: "Invité par",
            value: detected.inviterId
              ? `<@${detected.inviterId}>`
              : detected.kind === "vanity"
                ? "Lien Vanity du serveur"
                : "Inconnu",
            inline: true,
          },
          {
            name: "Code utilisé",
            value: detected.code
              ? `\`discord.gg/${detected.code}\`${detected.codeUses ? ` (${detected.codeUses} util.)` : ""}`
              : "—",
            inline: true,
          },
          ...(detected.channelId
            ? [{ name: "Salon d'entrée", value: `<#${detected.channelId}>`, inline: true }]
            : []),
          {
            name: "Compteur de l'inviteur",
            value: detected.inviterId
              ? `**${totalInvites}** au total · **${activeInvites}** actif(s) · **${leftCount}** parti(s) · **${weekInvites}** cette semaine`
              : detected.kind === "vanity" && detected.codeUses
                ? `**${detected.codeUses}** utilisations cumulées sur le lien Vanity`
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
    }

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
              .setURL(
                `https://discord.com/channels/${member.guild.id}/${GUIDE_NOTICE_DEFAULT_CHANNEL_ID}`,
              ),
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
    const roleId = (await this.settings.getSnowflake("role.auto_join")) ?? AUTO_ROLE_ID;
    if (!roleId) return false;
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

    const stayDuration = member.joinedTimestamp
      ? formatVoiceDuration(Date.now() - member.joinedTimestamp)
      : "—";

    let leftCount = 0;
    let totalInvites = 0;
    let activeInvites = 0;
    if (invRecord?.inviterId) {
      const [invStats, nextLeft] = await Promise.all([
        this.backend
          .rpcOr<{ total: number; week: number } | null>(
            "invites.stats",
            { inviterId: invRecord.inviterId },
            null,
          )
          .catch(() => null),
        this.recordInviteeLeave(invRecord.inviterId, member.id),
      ]);
      leftCount = nextLeft;
      const liveUses = this.invites.getInviterLiveSummary(
        member.guild,
        invRecord.inviterId,
      ).totalUses;
      totalInvites = Math.max(invStats?.total ?? 0, liveUses, leftCount);
      activeInvites = Math.max(0, totalInvites - leftCount);
    }

    const leftIdentity = formatWrittenIdentity({
      id: member.id,
      username: member.user.username,
      globalName: member.user.globalName,
      displayName: member.displayName,
    });
    const embed = this.logs
      .makeEmbed("🔴 Départ d'un membre", 0xef4444)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        {
          name: "Membre",
          value: leftIdentity,
          inline: true,
        },
        {
          name: "Avait rejoint",
          value: member.joinedTimestamp
            ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R> (${stayDuration})`
            : "—",
          inline: true,
        },
        { name: "Membres restants", value: String(member.guild.memberCount), inline: true },
        ...(invRecord?.inviterId
          ? [
              {
                name: "Avait été invité par",
                value: `<@${invRecord.inviterId}> (code \`${invRecord.code ?? "?"}\` · **${activeInvites}** actif(s) / **${totalInvites}** total)`,
                inline: false,
              },
            ]
          : []),
        { name: "Rôles portés", value: rolesList.slice(0, 1024), inline: false },
      );

    const [joinLeaveChId, invitesChId] = await Promise.all([
      this.logs.resolveChannelId("joinLeave", member.client),
      this.logs.resolveChannelId("invites", member.client),
    ]);

    await this.logs.recordDailyMetric?.("leave");
    await this.logs.send(member.client, "joinLeave", embed);

    if (invRecord?.inviterId && invitesChId && invitesChId !== joinLeaveChId) {
      const invLeaveEmbed = this.logs
        .makeEmbed("📤 Départ d'un membre invité", 0xf97316)
        .setThumbnail(member.user.displayAvatarURL())
        .addFields(
          {
            name: "Membre parti",
            value: `${member.user.username} (\`${member.id}\`)`,
            inline: true,
          },
          { name: "Avait été invité par", value: `<@${invRecord.inviterId}>`, inline: true },
          {
            name: "Code initial",
            value: invRecord.code ? `\`discord.gg/${invRecord.code}\`` : "—",
            inline: true,
          },
          { name: "Temps sur le serveur", value: stayDuration, inline: true },
          {
            name: "Compteur mis à jour de l'inviteur",
            value: `**${activeInvites}** actif(s) · **${leftCount}** parti(s) · **${totalInvites}** au total`,
            inline: false,
          },
        );
      await this.logs.send(member.client, "invites", invLeaveEmbed);
    }

    // Annonce publique départ (templatable) — évite le doublon si `channel.farewell` pointe
    // déjà vers le salon `logs-join-leave` qui vient de recevoir la fiche détaillée.
    const farewellCh =
      typeof this.msg.resolveChannel === "function"
        ? await this.msg.resolveChannel("channel.farewell", member.client).catch(() => null)
        : null;
    if (!farewellCh || farewellCh.id !== joinLeaveChId) {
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
