import { container, singleton } from "tsyringe";
import {
  Client,
  EmbedBuilder,
  PermissionFlagsBits,
  type AttachmentBuilder,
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

/**
 * Mapping `LogCategory` → setting key (priorité runtime) + env fallback.
 * Permet au dashboard / `/config channel` de surcharger les destinations
 * sans redéploiement.
 */
const CATEGORY_MAP: Record<LogCategory, { settingKey: string; envFallback?: string }> = {
  message: {
    settingKey: "channel.log_message",
    envFallback: env.LOG_MESSAGE_CHANNEL_ID,
  },
  sanction: {
    settingKey: "channel.log_sanction",
    envFallback: env.LOG_SANCTION_CHANNEL_ID,
  },
  economy: {
    settingKey: "channel.log_economy",
    envFallback: env.LOG_ECONOMY_CHANNEL_ID,
  },
  joinLeave: {
    settingKey: "channel.log_join_leave",
    envFallback: env.LOG_JOIN_LEAVE_CHANNEL_ID,
  },
  invites: {
    settingKey: "channel.log_invites",
    envFallback: env.LOG_JOIN_LEAVE_CHANNEL_ID,
  },
  voice: {
    settingKey: "channel.log_voice",
  },
  members: {
    settingKey: "channel.log_members",
  },
  structure: {
    settingKey: "channel.log_structure",
  },
  levelRole: {
    settingKey: "channel.log_level_role",
    envFallback: env.LOG_LEVEL_ROLE_CHANNEL_ID,
  },
  ticket: {
    settingKey: "channel.log_ticket",
    envFallback: env.LOG_TICKET_CHANNEL_ID,
  },
  modNotify: {
    settingKey: "channel.mod_notify",
    envFallback: env.MOD_NOTIFY_CHANNEL_ID,
  },
  audit: {
    settingKey: "channel.log_audit",
    envFallback: env.LOG_SANCTION_CHANNEL_ID,
  },
  // Salon « casino » : gains, mises et plafonds des mini-jeux.
  games: { settingKey: "channel.log_games" },
  // Salon « bot » : commandes et entrées utilisateur suspectes.
  commands: { settingKey: "channel.log_commands" },
};

@singleton()
export class LogService {
  private async resolveChannelId(category: LogCategory): Promise<string | undefined> {
    const map = CATEGORY_MAP[category];
    const settings = container.resolve(SettingsService);
    const override = await settings.getSnowflake(map.settingKey);
    return override ?? map.envFallback;
  }

  async send(
    client: Client,
    category: LogCategory,
    embed: EmbedBuilder,
    files?: AttachmentBuilder[],
  ) {
    const channelId = await this.resolveChannelId(category);
    if (!channelId) return;
    try {
      const guild = client.guilds.cache.get(env.GUILD_ID);
      if (!guild && client.guilds.cache.size > 0) return;
      const ch = guild?.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId));
      if (!ch?.isSendable()) return;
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
            return;
          }
        }
      }
      await (ch as TextChannel).send({
        embeds: [embed],
        ...(files?.length ? { files } : {}),
      });
    } catch (err) {
      logger.warn({ err, category, channelId }, "Failed to send log");
    }
  }

  makeEmbed(title: string, color: ColorResolvable = 0x5865f2): EmbedBuilder {
    return new EmbedBuilder().setTitle(title).setColor(color).setTimestamp();
  }
}
