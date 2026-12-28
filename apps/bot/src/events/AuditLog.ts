/**
 * Comprehensive separated server audit logger:
 *   • `sanction` (`🧷・logs-sanction`)     — manual bans/unbans, manual kicks, manual timeouts
 *   • `members`  (`👤・logs-membres`)      — member role diffs, nickname changes, timeouts, Nitro boosts
 *   • `structure`(`🏗️・logs-salons-roles`) — channels (+ permissions diff), roles (+ perms diff),
 *                                            emojis, stickers, webhooks, guild settings
 *   • `voice`    (`🔊・logs-vocal`)        — voice join/leave (with duration), moves (voluntary vs mod),
 *                                            voice kicks, server mute/unmute, server deaf/undeaf
 */
import { container, singleton, inject } from "tsyringe";
import { Bot, Discord, On, type ArgsOf } from "discordx";
import {
  AuditLogEvent,
  ChannelType,
  PermissionsBitField,
  type Guild,
  type GuildChannel,
} from "discord.js";
import { LogService } from "~/services/LogService";
import { logger } from "~/lib/logger";
import { ModerationService } from "~/services/ModerationService";
import { NameHistoryService, formatWrittenIdentity } from "~/services/NameHistoryService";
import { env } from "~/lib/env";

// Track voice join timestamps to display exact session duration on leave.
const voiceJoinedAt = new Map<string, number>();

export function formatVoiceDuration(ms: number): string {
  const totalSec = Math.max(1, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function diffPermissionOverwrites(oldC: GuildChannel, newC: GuildChannel): string[] {
  const oldCache = oldC.permissionOverwrites?.cache;
  const newCache = newC.permissionOverwrites?.cache;
  if (!oldCache || !newCache) return [];
  const changes: string[] = [];
  for (const [id, ow] of newCache) {
    const prev = oldCache.get(id);
    const mention = ow.type === 0 ? `<@&${id}>` : `<@${id}>`;
    if (!prev) {
      changes.push(`➕ Ajout overwrite ${mention}`);
    } else if (
      prev.allow.bitfield !== ow.allow.bitfield ||
      prev.deny.bitfield !== ow.deny.bitfield
    ) {
      changes.push(`✏️ Permissions modifiées pour ${mention}`);
    }
  }
  for (const [id, ow] of oldCache) {
    if (!newCache.has(id)) {
      const mention = ow.type === 0 ? `<@&${id}>` : `<@${id}>`;
      changes.push(`➖ Suppression overwrite ${mention}`);
    }
  }
  return changes;
}

@Discord()
@Bot("shenron")
@singleton()
export class AuditLogEventHandler {
  constructor(
    @inject(LogService) private logs: LogService,
    @inject(ModerationService) private mod: ModerationService,
  ) {}

  // ── Bans / Unbans manuels → sanction ───────────────────────────────
  @On({ event: "guildBanAdd" })
  async onBanAdd([ban]: ArgsOf<"guildBanAdd">) {
    if (ban.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
    const isBot = exec?.id === ban.client.user?.id;
    if (!isBot) {
      await this.mod.addBan(ban.user.id, exec?.id ?? "unknown", ban.reason ?? undefined);
    }
    if (isBot) return;
    const embed = this.logs
      .makeEmbed("🔨 Ban manuel", 0xef4444)
      .setThumbnail(ban.user.displayAvatarURL())
      .addFields(
        { name: "Cible", value: `${ban.user} (\`${ban.user.id}\`)`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
        { name: "Raison", value: ban.reason ?? exec?.reason ?? "*(non précisée)*" },
      );
    await this.logs.send(ban.client, "sanction", embed);
  }

  @On({ event: "guildBanRemove" })
  async onBanRemove([ban]: ArgsOf<"guildBanRemove">) {
    if (ban.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(ban.guild, AuditLogEvent.MemberBanRemove, ban.user.id);
    const isBot = exec?.id === ban.client.user?.id;
    if (!isBot) {
      await this.mod.removeBan(ban.user.id, exec?.id ?? "unknown", ban.reason ?? undefined);
    }
    if (isBot) return;
    const embed = this.logs
      .makeEmbed("🔓 Unban manuel", 0x22c55e)
      .setThumbnail(ban.user.displayAvatarURL())
      .addFields(
        { name: "Cible", value: `${ban.user} (\`${ban.user.id}\`)`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    await this.logs.send(ban.client, "sanction", embed);
  }

  // ── Kick serveur manuel → sanction ─────────────────────────────────
  @On({ event: "guildMemberRemove" })
  async onMemberRemoveKickCheck([member]: ArgsOf<"guildMemberRemove">) {
    if (member.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(member.guild, AuditLogEvent.MemberKick, member.id);
    if (!exec || exec.id === member.client.user?.id) return;
    await this.mod.log("KICK", member.id, exec.id, exec.reason ?? undefined).catch(() => null);
    const embed = this.logs
      .makeEmbed("🥾 Expulsion manuelle (Kick)", 0xf97316)
      .setThumbnail(member.user.displayAvatarURL())
      .addFields(
        { name: "Cible", value: `${member.user} (${member.id})`, inline: true },
        { name: "Par", value: `<@${exec.id}>`, inline: true },
        { name: "Raison", value: exec.reason ?? "*(non précisée)*" },
      );
    await this.logs.send(member.client, "sanction", embed);
  }

  // ── Membres : rôles, pseudo, timeout, Nitro boost → members ────────
  @On({ event: "guildMemberUpdate" })
  async onMemberUpdate([oldM, newM]: ArgsOf<"guildMemberUpdate">) {
    if (newM.guild.id !== env.GUILD_ID) return;
    if (oldM.partial) return;
    const fields: { name: string; value: string; inline?: boolean }[] = [];

    const oldRoles = new Set(oldM.roles.cache.keys());
    const newRoles = new Set(newM.roles.cache.keys());
    const added = [...newRoles].filter((r) => !oldRoles.has(r));
    const removed = [...oldRoles].filter((r) => !newRoles.has(r));

    const jailRoleId = env.JAIL_ROLE_ID;
    if (jailRoleId) {
      if (added.includes(jailRoleId)) {
        const exec = await this.fetchExecutor(newM.guild, AuditLogEvent.MemberRoleUpdate, newM.id);
        if (exec?.id !== newM.client.user?.id) {
          await this.mod.manuallyJail(newM.id, exec?.id ?? "unknown", [...oldRoles]);
        }
      }
      if (removed.includes(jailRoleId)) {
        const exec = await this.fetchExecutor(newM.guild, AuditLogEvent.MemberRoleUpdate, newM.id);
        if (exec?.id !== newM.client.user?.id) {
          await this.mod.unjail(newM.guild, newM.id, exec?.id ?? "unknown", "manual role removal");
        }
      }
    }

    if (added.length > 0) {
      fields.push({
        name: "➕ Rôle(s) ajouté(s)",
        value: added
          .map((r) => `<@&${r}>`)
          .join(" ")
          .slice(0, 1024),
        inline: false,
      });
    }
    if (removed.length > 0) {
      fields.push({
        name: "➖ Rôle(s) retiré(s)",
        value: removed
          .map((r) => `<@&${r}>`)
          .join(" ")
          .slice(0, 1024),
        inline: false,
      });
    }

    const nickChanged = oldM.nickname !== newM.nickname;
    if (nickChanged) {
      fields.push({
        name: "🏷️ Pseudo serveur",
        value: `\`${oldM.nickname ?? "*(aucun)*"}\` → \`${newM.nickname ?? "*(aucun)*"}\``,
      });
    }

    const oldTo = oldM.communicationDisabledUntilTimestamp ?? 0;
    const newTo = newM.communicationDisabledUntilTimestamp ?? 0;
    const timeoutChanged = oldTo !== newTo;
    if (timeoutChanged) {
      if (newTo > Date.now()) {
        fields.push({
          name: "🔇 Timeout (Mute)",
          value: `Jusqu'à <t:${Math.floor(newTo / 1000)}:f> (<t:${Math.floor(newTo / 1000)}:R>)`,
        });
      } else {
        fields.push({ name: "🔊 Timeout levé", value: "Fin du mute Discord" });
      }
    }

    const oldBoost = oldM.premiumSinceTimestamp ?? 0;
    const newBoost = newM.premiumSinceTimestamp ?? 0;
    if (oldBoost !== newBoost) {
      fields.push({
        name: "💎 Boost Nitro",
        value: newBoost > 0 ? "A commencé à booster le serveur !" : "Ne booste plus le serveur",
      });
    }

    if (fields.length === 0) return;

    const auditType =
      added.length > 0 || removed.length > 0
        ? AuditLogEvent.MemberRoleUpdate
        : AuditLogEvent.MemberUpdate;
    const exec = await this.fetchExecutor(newM.guild, auditType, newM.id);

    if (nickChanged && container.isRegistered(NameHistoryService)) {
      await container
        .resolve(NameHistoryService)
        .recordChange(newM.id, {
          kind: "nick",
          before: oldM.nickname ?? oldM.user.username,
          after: newM.nickname ?? null,
          by: exec?.id ?? null,
        })
        .catch(() => null);
    }

    const embed = this.logs
      .makeEmbed("👤 Membre modifié", timeoutChanged ? 0xf97316 : 0xfbbf24)
      .setThumbnail(newM.user.displayAvatarURL())
      .addFields(
        {
          name: "Membre",
          value: formatWrittenIdentity({
            id: newM.id,
            username: newM.user.username,
            globalName: newM.user.globalName,
            displayName: newM.displayName,
          }),
          inline: true,
        },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Membre / système", inline: true },
        ...fields,
      );
    await this.logs.send(newM.client, "members", embed);

    // Also mirror manual Discord timeouts (applied outside bot) to sanction logs.
    if (timeoutChanged && exec && exec.id !== newM.client.user?.id) {
      await this.logs.send(newM.client, "sanction", embed);
    }
  }

  // ── Changements globaux de @username / nom d'affichage Discord → members ──
  @On({ event: "userUpdate" })
  async onUserUpdate([oldU, newU]: ArgsOf<"userUpdate">) {
    if (newU.bot) return;
    if (oldU.partial) return;
    const usernameChanged = Boolean(oldU.username && oldU.username !== newU.username);
    const globalChanged = oldU.globalName !== newU.globalName;
    if (!usernameChanged && !globalChanged) return;

    const guild = newU.client.guilds.cache.get(env.GUILD_ID);
    if (!guild || !guild.members.cache.has(newU.id)) return;

    const historySvc = container.isRegistered(NameHistoryService)
      ? container.resolve(NameHistoryService)
      : null;

    const fields: { name: string; value: string; inline?: boolean }[] = [];
    if (usernameChanged) {
      fields.push({
        name: "🪪 Nom @utilisateur",
        value: `\`@${oldU.username}\` → \`@${newU.username}\``,
        inline: false,
      });
      await historySvc
        ?.recordChange(newU.id, {
          kind: "username",
          before: oldU.username,
          after: newU.username,
        })
        .catch(() => null);
    }
    if (globalChanged) {
      fields.push({
        name: "🏷️ Nom global Discord",
        value: `\`${oldU.globalName ?? "*(aucun)*"}\` → \`${newU.globalName ?? "*(aucun)*"}\``,
        inline: false,
      });
      await historySvc
        ?.recordChange(newU.id, {
          kind: "globalName",
          before: oldU.globalName ?? null,
          after: newU.globalName ?? null,
        })
        .catch(() => null);
    }

    const member = guild.members.cache.get(newU.id);
    const embed = this.logs
      .makeEmbed("🪪 Changement de pseudo Discord", 0x38bdf8)
      .setThumbnail(newU.displayAvatarURL())
      .addFields(
        {
          name: "Membre",
          value: formatWrittenIdentity({
            id: newU.id,
            username: newU.username,
            globalName: newU.globalName,
            displayName: member?.displayName ?? newU.globalName ?? newU.username,
          }),
          inline: true,
        },
        ...fields,
      );
    await this.logs.send(newU.client, "members", embed);
  }

  // ── Salons → structure ─────────────────────────────────────────────
  @On({ event: "channelCreate" })
  async onChannelCreate([channel]: ArgsOf<"channelCreate">) {
    if (!("guild" in channel) || !channel.guild || channel.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(channel.guild, AuditLogEvent.ChannelCreate, channel.id);
    if (exec?.id === channel.client.user?.id && channel.type === ChannelType.GuildVoice) {
      // Temporary voice channels created by Shenron are logged cleanly in `voice`.
      return;
    }
    const embed = this.logs
      .makeEmbed("➕ Salon créé", 0x22c55e)
      .addFields(
        { name: "Salon", value: `${channel} (${channel.id})`, inline: true },
        { name: "Type", value: ChannelType[channel.type] ?? String(channel.type), inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    if ("parent" in channel && channel.parent) {
      embed.addFields({ name: "Catégorie", value: channel.parent.name, inline: true });
    }
    await this.logs.send(channel.client, "structure", embed);
  }

  @On({ event: "channelDelete" })
  async onChannelDelete([channel]: ArgsOf<"channelDelete">) {
    if (!("guild" in channel) || !channel.guild || channel.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(channel.guild, AuditLogEvent.ChannelDelete, channel.id);
    if (exec?.id === channel.client.user?.id && channel.type === ChannelType.GuildVoice) {
      return;
    }
    const embed = this.logs.makeEmbed("➖ Salon supprimé", 0xef4444).addFields(
      {
        name: "Salon",
        value: `#${"name" in channel ? channel.name : "?"} (${channel.id})`,
        inline: true,
      },
      { name: "Type", value: ChannelType[channel.type] ?? String(channel.type), inline: true },
      { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
    );
    await this.logs.send(channel.client, "structure", embed);
  }

  @On({ event: "channelUpdate" })
  async onChannelUpdate([oldC, newC]: ArgsOf<"channelUpdate">) {
    if (!("guild" in newC) || !newC.guild || newC.guild.id !== env.GUILD_ID) return;
    const fields: { name: string; value: string; inline?: boolean }[] = [];
    if ("name" in oldC && "name" in newC && oldC.name !== newC.name) {
      fields.push({ name: "Nom", value: `\`${oldC.name}\` → \`${newC.name}\`` });
    }
    if ("topic" in oldC && "topic" in newC && oldC.topic !== newC.topic) {
      fields.push({
        name: "Description",
        value: `${oldC.topic ?? "*(vide)*"} → ${newC.topic ?? "*(vide)*"}`.slice(0, 1024),
      });
    }
    if ("nsfw" in oldC && "nsfw" in newC && oldC.nsfw !== newC.nsfw) {
      fields.push({ name: "NSFW", value: `${oldC.nsfw} → ${newC.nsfw}`, inline: true });
    }
    if (
      "rateLimitPerUser" in oldC &&
      "rateLimitPerUser" in newC &&
      oldC.rateLimitPerUser !== newC.rateLimitPerUser
    ) {
      fields.push({
        name: "Mode lent",
        value: `${oldC.rateLimitPerUser ?? 0}s → ${newC.rateLimitPerUser ?? 0}s`,
        inline: true,
      });
    }
    if ("userLimit" in oldC && "userLimit" in newC && oldC.userLimit !== newC.userLimit) {
      fields.push({
        name: "Limite vocal",
        value: `${oldC.userLimit || "illimitée"} → ${newC.userLimit || "illimitée"}`,
        inline: true,
      });
    }
    if ("parentId" in oldC && "parentId" in newC && oldC.parentId !== newC.parentId) {
      fields.push({
        name: "Catégorie",
        value: `${oldC.parent?.name ?? "*(aucune)*"} → ${newC.parent?.name ?? "*(aucune)*"}`,
        inline: true,
      });
    }
    if ("permissionOverwrites" in oldC && "permissionOverwrites" in newC) {
      const owChanges = diffPermissionOverwrites(oldC as GuildChannel, newC as GuildChannel);
      if (owChanges.length > 0) {
        fields.push({
          name: "🔐 Permissions modifiées",
          value: owChanges.slice(0, 10).join("\n").slice(0, 1024),
        });
      }
    }
    if (fields.length === 0) return;

    const exec =
      (await this.fetchExecutor(newC.guild, AuditLogEvent.ChannelUpdate, newC.id)) ??
      (await this.fetchExecutor(newC.guild, AuditLogEvent.ChannelOverwriteUpdate, newC.id)) ??
      (await this.fetchExecutor(newC.guild, AuditLogEvent.ChannelOverwriteCreate, newC.id)) ??
      (await this.fetchExecutor(newC.guild, AuditLogEvent.ChannelOverwriteDelete, newC.id));
    if (exec?.id === newC.client.user?.id && newC.type === ChannelType.GuildVoice) {
      // Bot-managed temp voice panel updates are logged cleanly in `voice`.
      return;
    }

    const embed = this.logs
      .makeEmbed("✏️ Salon modifié", 0xfbbf24)
      .addFields(
        { name: "Salon", value: `${newC} (${newC.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
        ...fields,
      );
    await this.logs.send(newC.client, "structure", embed);
  }

  // ── Rôles → structure ──────────────────────────────────────────────
  @On({ event: "roleCreate" })
  async onRoleCreate([role]: ArgsOf<"roleCreate">) {
    if (role.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(role.guild, AuditLogEvent.RoleCreate, role.id);
    const embed = this.logs
      .makeEmbed("➕ Rôle créé", 0x22c55e)
      .addFields(
        { name: "Rôle", value: `${role} (${role.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    await this.logs.send(role.client, "structure", embed);
  }

  @On({ event: "roleDelete" })
  async onRoleDelete([role]: ArgsOf<"roleDelete">) {
    if (role.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(role.guild, AuditLogEvent.RoleDelete, role.id);
    const embed = this.logs
      .makeEmbed("➖ Rôle supprimé", 0xef4444)
      .addFields(
        { name: "Rôle", value: `\`${role.name}\` (${role.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    await this.logs.send(role.client, "structure", embed);
  }

  @On({ event: "roleUpdate" })
  async onRoleUpdate([oldR, newR]: ArgsOf<"roleUpdate">) {
    if (newR.guild.id !== env.GUILD_ID) return;
    const fields: { name: string; value: string; inline?: boolean }[] = [];
    if (oldR.name !== newR.name)
      fields.push({ name: "Nom", value: `\`${oldR.name}\` → \`${newR.name}\`` });
    if (oldR.color !== newR.color) {
      fields.push({
        name: "Couleur",
        value: `\`#${oldR.color.toString(16).padStart(6, "0")}\` → \`#${newR.color.toString(16).padStart(6, "0")}\``,
      });
    }
    if (oldR.hoist !== newR.hoist)
      fields.push({ name: "Affiché séparément", value: `${oldR.hoist} → ${newR.hoist}` });
    if (oldR.mentionable !== newR.mentionable)
      fields.push({ name: "Mentionnable", value: `${oldR.mentionable} → ${newR.mentionable}` });
    if (oldR.permissions.bitfield !== newR.permissions.bitfield) {
      const oldP = new PermissionsBitField(oldR.permissions.bitfield).toArray();
      const newP = new PermissionsBitField(newR.permissions.bitfield).toArray();
      const added = newP.filter((p) => !oldP.includes(p));
      const removed = oldP.filter((p) => !newP.includes(p));
      if (added.length > 0)
        fields.push({ name: "➕ Permissions ajoutées", value: added.join(", ").slice(0, 1024) });
      if (removed.length > 0)
        fields.push({ name: "➖ Permissions retirées", value: removed.join(", ").slice(0, 1024) });
    }
    if (fields.length === 0) return;
    const exec = await this.fetchExecutor(newR.guild, AuditLogEvent.RoleUpdate, newR.id);
    const embed = this.logs
      .makeEmbed("✏️ Rôle modifié", 0xfbbf24)
      .addFields(
        { name: "Rôle", value: `${newR} (${newR.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
        ...fields,
      );
    await this.logs.send(newR.client, "structure", embed);
  }

  // ── Emojis, Stickers, Webhooks & Paramètres serveur → structure ────
  @On({ event: "emojiCreate" })
  async onEmojiCreate([emoji]: ArgsOf<"emojiCreate">) {
    if (emoji.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(emoji.guild, AuditLogEvent.EmojiCreate, emoji.id);
    const embed = this.logs
      .makeEmbed("➕ Emoji ajouté", 0x22c55e)
      .addFields(
        { name: "Emoji", value: `${emoji} \`:${emoji.name}:\` (${emoji.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    if (emoji.url) embed.setThumbnail(emoji.url);
    await this.logs.send(emoji.client, "structure", embed);
  }

  @On({ event: "emojiDelete" })
  async onEmojiDelete([emoji]: ArgsOf<"emojiDelete">) {
    if (emoji.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(emoji.guild, AuditLogEvent.EmojiDelete, emoji.id);
    const embed = this.logs
      .makeEmbed("➖ Emoji supprimé", 0xef4444)
      .addFields(
        { name: "Emoji", value: `\`:${emoji.name}:\` (${emoji.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    await this.logs.send(emoji.client, "structure", embed);
  }

  @On({ event: "stickerCreate" })
  async onStickerCreate([sticker]: ArgsOf<"stickerCreate">) {
    if (!sticker.guild || sticker.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(sticker.guild, AuditLogEvent.StickerCreate, sticker.id);
    const embed = this.logs
      .makeEmbed("➕ Sticker ajouté", 0x22c55e)
      .addFields(
        { name: "Sticker", value: `\`${sticker.name}\` (${sticker.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    await this.logs.send(sticker.client, "structure", embed);
  }

  @On({ event: "stickerDelete" })
  async onStickerDelete([sticker]: ArgsOf<"stickerDelete">) {
    if (!sticker.guild || sticker.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(sticker.guild, AuditLogEvent.StickerDelete, sticker.id);
    const embed = this.logs
      .makeEmbed("➖ Sticker supprimé", 0xef4444)
      .addFields(
        { name: "Sticker", value: `\`${sticker.name}\` (${sticker.id})`, inline: true },
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
      );
    await this.logs.send(sticker.client, "structure", embed);
  }

  @On({ event: "webhooksUpdate" })
  async onWebhooksUpdate([channel]: ArgsOf<"webhooksUpdate">) {
    if (channel.guild.id !== env.GUILD_ID) return;
    const created = await this.fetchExecutor(channel.guild, AuditLogEvent.WebhookCreate);
    const deleted = created
      ? null
      : await this.fetchExecutor(channel.guild, AuditLogEvent.WebhookDelete);
    const exec = created ?? deleted;
    if (!exec || exec.id === channel.client.user?.id) return;
    const embed = this.logs
      .makeEmbed(created ? "🪝 Webhook créé" : "🗑️ Webhook supprimé", created ? 0x38bdf8 : 0xef4444)
      .addFields(
        { name: "Salon", value: `<#${channel.id}>`, inline: true },
        { name: "Par", value: `<@${exec.id}>`, inline: true },
      );
    await this.logs.send(channel.client, "structure", embed);
  }

  @On({ event: "threadCreate" })
  async onThreadCreate([thread]: ArgsOf<"threadCreate">) {
    if (!thread.guild || thread.guild.id !== env.GUILD_ID) return;
    const embed = this.logs.makeEmbed("🧵 Fil de discussion créé", 0x38bdf8).addFields(
      { name: "Fil", value: `<#${thread.id}> (\`${thread.name}\`)`, inline: true },
      {
        name: "Salon parent",
        value: thread.parentId ? `<#${thread.parentId}>` : "—",
        inline: true,
      },
      {
        name: "Créé par",
        value: thread.ownerId ? `<@${thread.ownerId}>` : "Inconnu",
        inline: true,
      },
    );
    await this.logs.send(thread.client, "structure", embed);
  }

  @On({ event: "threadDelete" })
  async onThreadDelete([thread]: ArgsOf<"threadDelete">) {
    if (!thread.guild || thread.guild.id !== env.GUILD_ID) return;
    const exec = await this.fetchExecutor(thread.guild, AuditLogEvent.ThreadDelete, thread.id);
    const embed = this.logs.makeEmbed("🗑️ Fil de discussion supprimé", 0xef4444).addFields(
      { name: "Fil", value: `\`${thread.name}\` (\`${thread.id}\`)`, inline: true },
      {
        name: "Salon parent",
        value: thread.parentId ? `<#${thread.parentId}>` : "—",
        inline: true,
      },
      { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
    );
    await this.logs.send(thread.client, "structure", embed);
  }

  @On({ event: "guildUpdate" })
  async onGuildUpdate([oldG, newG]: ArgsOf<"guildUpdate">) {
    if (newG.id !== env.GUILD_ID) return;
    const fields: { name: string; value: string }[] = [];
    if (oldG.name !== newG.name) {
      fields.push({ name: "Nom du serveur", value: `\`${oldG.name}\` → \`${newG.name}\`` });
    }
    if (oldG.icon !== newG.icon) {
      fields.push({ name: "Icône", value: "Icône du serveur modifiée" });
    }
    if (oldG.banner !== newG.banner) {
      fields.push({ name: "Bannière", value: "Bannière du serveur modifiée" });
    }
    if (oldG.verificationLevel !== newG.verificationLevel) {
      fields.push({
        name: "Niveau de vérification",
        value: `${oldG.verificationLevel} → ${newG.verificationLevel}`,
      });
    }
    if (fields.length === 0) return;
    const exec = await this.fetchExecutor(newG, AuditLogEvent.GuildUpdate);
    const embed = this.logs
      .makeEmbed("⚙️ Paramètres du serveur modifiés", 0xf59e0b)
      .addFields(
        { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
        ...fields,
      );
    await this.logs.send(newG.client, "structure", embed);
  }

  // ── Vocal complet (join, leave + durée, move, kick, server mute/deaf) → voice ──
  @On({ event: "voiceStateUpdate" })
  async onVoiceStateUpdate([oldState, newState]: ArgsOf<"voiceStateUpdate">) {
    if (newState.guild.id !== env.GUILD_ID) return;
    const guild = newState.guild;
    const userId = newState.id;
    const member = newState.member ?? oldState.member;
    if (member?.user?.bot) return;
    const userTag = member ? `${member} (\`${member.id}\`)` : `<@${userId}> (\`${userId}\`)`;
    const avatarUrl = member?.user?.displayAvatarURL?.() ?? null;
    const withAvatar = (embed: ReturnType<LogService["makeEmbed"]>) =>
      avatarUrl ? embed.setThumbnail(avatarUrl) : embed;
    const oldCh = oldState.channelId;
    const newCh = newState.channelId;
    if (
      await this.logs.isIgnored?.({
        channelId: newCh ?? oldCh,
        roleIds: member?.roles?.cache?.keys(),
      })
    ) {
      return;
    }

    // 1. Server Mute / Server Deafen toggles inside the same channel
    if (oldCh && newCh && oldCh === newCh) {
      if (oldState.serverMute !== newState.serverMute) {
        const exec = await this.fetchExecutor(guild, AuditLogEvent.MemberUpdate, userId);
        const embed = withAvatar(
          this.logs.makeEmbed(
            newState.serverMute ? "🔇 Mute micro serveur" : "🎙️ Unmute micro serveur",
            newState.serverMute ? 0xef4444 : 0x22c55e,
          ),
        ).addFields(
          { name: "Membre", value: userTag, inline: true },
          { name: "Salon", value: `<#${newCh}>`, inline: true },
          { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
        );
        await this.logs.send(newState.client, "voice", embed);
      }
      if (oldState.serverDeaf !== newState.serverDeaf) {
        const exec = await this.fetchExecutor(guild, AuditLogEvent.MemberUpdate, userId);
        const embed = withAvatar(
          this.logs.makeEmbed(
            newState.serverDeaf ? "🔕 Sourdine serveur" : "🔊 Fin sourdine serveur",
            newState.serverDeaf ? 0xef4444 : 0x22c55e,
          ),
        ).addFields(
          { name: "Membre", value: userTag, inline: true },
          { name: "Salon", value: `<#${newCh}>`, inline: true },
          { name: "Par", value: exec ? `<@${exec.id}>` : "Inconnu", inline: true },
        );
        await this.logs.send(newState.client, "voice", embed);
      }
      if (oldState.streaming !== newState.streaming) {
        const embed = withAvatar(
          this.logs.makeEmbed(
            newState.streaming ? "📺 Partage d'écran lancé" : "⏹️ Partage d'écran arrêté",
            newState.streaming ? 0xa855f7 : 0x64748b,
          ),
        ).addFields(
          { name: "Membre", value: userTag, inline: true },
          { name: "Salon", value: `<#${newCh}>`, inline: true },
        );
        await this.logs.send(newState.client, "voice", embed);
      }
      if (oldState.selfVideo !== newState.selfVideo) {
        const embed = withAvatar(
          this.logs.makeEmbed(
            newState.selfVideo ? "📹 Caméra activée" : "📷 Caméra coupée",
            newState.selfVideo ? 0x38bdf8 : 0x64748b,
          ),
        ).addFields(
          { name: "Membre", value: userTag, inline: true },
          { name: "Salon", value: `<#${newCh}>`, inline: true },
        );
        await this.logs.send(newState.client, "voice", embed);
      }
      return;
    }

    // 2. JOIN vocal
    if (!oldCh && newCh) {
      voiceJoinedAt.set(userId, Date.now());
      const embed = withAvatar(this.logs.makeEmbed("🎧 Connexion vocale", 0x22c55e)).addFields(
        { name: "Membre", value: userTag, inline: true },
        { name: "Salon", value: `<#${newCh}>`, inline: true },
      );
      await this.logs.send(newState.client, "voice", embed);
      return;
    }

    // 3. LEAVE / KICK vocal
    if (oldCh && !newCh) {
      const joinedAt = voiceJoinedAt.get(userId);
      voiceJoinedAt.delete(userId);
      const durationStr = joinedAt ? formatVoiceDuration(Date.now() - joinedAt) : "—";

      const exec = await this.fetchExecutor(guild, AuditLogEvent.MemberDisconnect);
      if (exec && exec.id === newState.client.user?.id) {
        // Bot-initiated disconnect (e.g. /voc kick or ban) — logged directly by VocalCommands.
        return;
      }
      if (exec) {
        const embed = withAvatar(this.logs.makeEmbed("🚫 Kick vocal", 0xef4444)).addFields(
          { name: "Membre", value: userTag, inline: true },
          { name: "Salon", value: `<#${oldCh}>`, inline: true },
          { name: "Par", value: `<@${exec.id}>`, inline: true },
          { name: "Durée en vocal", value: durationStr, inline: true },
        );
        await this.logs.send(newState.client, "voice", embed);
        return;
      }
      const embed = withAvatar(this.logs.makeEmbed("📴 Déconnexion vocale", 0x64748b)).addFields(
        { name: "Membre", value: userTag, inline: true },
        { name: "Salon", value: `<#${oldCh}>`, inline: true },
        { name: "Durée", value: durationStr, inline: true },
      );
      await this.logs.send(newState.client, "voice", embed);
      return;
    }

    // 4. MOVE vocal (voluntary vs moderator move)
    if (oldCh && newCh && oldCh !== newCh) {
      const exec = await this.fetchExecutor(guild, AuditLogEvent.MemberMove);
      if (exec && exec.id === newState.client.user?.id) {
        // Bot-initiated move (e.g. moving creator from hub into new temp voice channel).
        return;
      }
      const embed = withAvatar(
        this.logs.makeEmbed(
          exec ? "🔀 Déplacement vocal (modérateur)" : "🔁 Changement de salon vocal",
          exec ? 0xfbbf24 : 0x38bdf8,
        ),
      ).addFields(
        { name: "Membre", value: userTag, inline: true },
        { name: "De", value: `<#${oldCh}>`, inline: true },
        { name: "Vers", value: `<#${newCh}>`, inline: true },
        ...(exec ? [{ name: "Déplacé par", value: `<@${exec.id}>`, inline: false }] : []),
      );
      await this.logs.send(newState.client, "voice", embed);
    }
  }

  // ── Helper : récupère l'auteur de l'action via audit logs ──────────
  private async fetchExecutor(
    guild: Guild,
    type: AuditLogEvent,
    targetId?: string,
  ): Promise<{ id: string; reason: string | null } | null> {
    try {
      const logs = await guild.fetchAuditLogs({ type, limit: 5 });
      const entry = targetId
        ? logs.entries.find(
            (e) => e.targetId === targetId && Date.now() - e.createdTimestamp < 10_000,
          )
        : logs.entries.find((e) => Date.now() - e.createdTimestamp < 5_000);
      return entry?.executor ? { id: entry.executor.id, reason: entry.reason ?? null } : null;
    } catch (err) {
      logger.debug({ err, type, targetId }, "audit-log fetch failed (perms ?)");
      return null;
    }
  }
}
