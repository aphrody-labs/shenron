// SPDX-License-Identifier: Apache-2.0
import { ChannelType, type Client, type TextChannel, type Webhook } from "discord.js";
import { MetadataStorage } from "discordx";
import { inject, singleton } from "tsyringe";
import { DEFAULT_PUBLIC_ORIGINS, resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import { regenTuning } from "@aphrody/shenron-config/races";
import {
  GUIDE_NOTICE_DEFAULT_CHANNEL_ID,
  GUIDE_NOTICE_WEBHOOK_NAME,
  buildGuideNoticeMessages,
  type GuideCommandEntry,
} from "~/lib/guide-notice";
import { logger } from "~/lib/logger";
import { getLevelThresholds } from "~/lib/xp";
import { loadMessageXpConfig, loadVoiceBaseGain, loadXpBoostConfig } from "~/lib/xp-boosts";
import { SettingsService } from "./SettingsService";

export interface GuideNoticeSyncResult {
  status: "updated" | "unchanged" | "disabled" | "channel_missing" | "error";
  channelId?: string;
  webhookId?: string;
  messageIds?: string[];
  publicCommandCount?: number;
  reason?: string;
}

/** Collects registered top-level slash commands & groups from discordx metadata (fallback: Discord API cache). */
function collectRegisteredCommands(client: Client): GuideCommandEntry[] {
  const byName = new Map<string, GuideCommandEntry>();

  try {
    const storage = MetadataStorage.instance;
    const groupDescriptions = new Map<string, { description: string; adminOnly: boolean }>();

    for (const grp of storage.applicationCommandSlashGroups ?? []) {
      const name = (grp.name ?? "").trim().toLowerCase();
      if (!name) continue;
      const payload = grp.payload as
        | {
            description?: string;
            descriptionLocalizations?: Record<string, string>;
            defaultMemberPermissions?: unknown;
          }
        | undefined;
      groupDescriptions.set(name, {
        description:
          payload?.descriptionLocalizations?.fr ??
          payload?.descriptionLocalizations?.["fr-FR"] ??
          payload?.description ??
          "",
        adminOnly: Boolean(payload?.defaultMemberPermissions),
      });
    }

    for (const cmd of storage.applicationCommandSlashesFlat ?? []) {
      const groupName = (cmd.group ?? "").trim().toLowerCase();
      const cmdName = (cmd.name ?? "").trim().toLowerCase();
      if (!cmdName) continue;

      const frDesc =
        (cmd.descriptionLocalizations as Record<string, string> | undefined)?.fr ??
        (cmd.descriptionLocalizations as Record<string, string> | undefined)?.["fr-FR"] ??
        cmd.description ??
        "";

      if (groupName) {
        const gMeta = groupDescriptions.get(groupName);
        const existing = byName.get(groupName);
        const adminOnly = Boolean(gMeta?.adminOnly || cmd.defaultMemberPermissions);
        if (existing) {
          if (!existing.subcommands) existing.subcommands = [];
          if (!existing.subcommands.includes(cmdName)) existing.subcommands.push(cmdName);
          if (adminOnly) existing.adminOnly = true;
        } else {
          byName.set(groupName, {
            name: groupName,
            description: gMeta?.description || frDesc,
            subcommands: [cmdName],
            adminOnly,
          });
        }
      } else if (!byName.has(cmdName)) {
        byName.set(cmdName, {
          name: cmdName,
          description: frDesc,
          adminOnly: Boolean(cmd.defaultMemberPermissions),
        });
      }
    }
  } catch (err) {
    logger.warn({ err }, "[guide-notice] MetadataStorage command scan failed");
  }

  // Merge any guild/application commands cached by discord.js
  for (const guild of client.guilds.cache.values()) {
    for (const appCmd of guild.commands.cache.values()) {
      const key = appCmd.name.trim().toLowerCase();
      if (!key || byName.has(key)) continue;
      byName.set(key, {
        name: key,
        description: appCmd.description,
        adminOnly: Boolean(appCmd.defaultMemberPermissions),
      });
    }
  }

  return [...byName.values()];
}

function parseMessageIds(raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string" && /^\d{17,20}$/.test(x));
    }
  } catch {}
  return [];
}

/**
 * Maintains the categorized Shenron Notice Webhook in `#information` (`1134259551500255354`).
 * Automatically edits the existing webhook messages in place whenever XP/boost settings,
 * level curves, race bonuses, or registered bot commands change (SHA-256 deduplicated).
 */
@singleton()
export class GuideNoticeService {
  private running = false;

  constructor(@inject(SettingsService) private settings: SettingsService) {}

  private async ensureWebhook(channel: TextChannel, client: Client): Promise<Webhook> {
    const storedWebhookId = (await this.settings.getRaw("guide.notice.webhook_id"))?.trim() || "";
    const existing = await channel.fetchWebhooks();

    let hook =
      (storedWebhookId ? existing.get(storedWebhookId) : undefined) ??
      existing.find(
        (w) =>
          w.name === GUIDE_NOTICE_WEBHOOK_NAME &&
          (!w.owner || w.owner.id === client.user?.id),
      );

    if (!hook) {
      const avatar = client.user?.displayAvatarURL({ extension: "png", size: 512 });
      hook = await channel.createWebhook({
        name: GUIDE_NOTICE_WEBHOOK_NAME,
        avatar,
        reason: "Notice officielle Shenron auto-synchronisée (niveaux, boosts et commandes)",
      });
      logger.info(
        { channelId: channel.id, webhookId: hook.id },
        "[guide-notice] created Shenron notice webhook",
      );
    }

    if (hook.id !== storedWebhookId) {
      await this.settings.set("guide.notice.webhook_id", hook.id);
    }
    return hook;
  }

  async sync(
    client: Client,
    options: { force?: boolean } = {},
  ): Promise<GuideNoticeSyncResult> {
    if (this.running) {
      return { status: "unchanged", reason: "sync_in_progress" };
    }
    this.running = true;
    try {
      const enabled = await this.settings.getBool("guide.notice.enabled", true);
      if (!enabled && !options.force) {
        return { status: "disabled" };
      }

      const channelId =
        (await this.settings.getSnowflake("guide.notice.channel")) ??
        GUIDE_NOTICE_DEFAULT_CHANNEL_ID;
      const fetched =
        client.channels.cache.get(channelId) ??
        (await client.channels.fetch(channelId).catch(() => null));
      if (!fetched || fetched.type !== ChannelType.GuildText) {
        logger.warn({ channelId }, "[guide-notice] target channel missing or not text");
        return { status: "channel_missing", channelId };
      }
      const channel = fetched as TextChannel;

      const [messageXp, voiceBase, boosts, boosterMult, boostRoles] = await Promise.all([
        loadMessageXpConfig(this.settings),
        loadVoiceBaseGain(this.settings),
        loadXpBoostConfig(this.settings),
        this.settings.getFloat("xp.boost.boosters", 2.0),
        this.settings.getXpBoostRoles(),
      ]);

      const rawSiteBase = resolveSiteUrl(process.env).replace(/\/+$/, "");
      const isLoopback = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i.test(
        rawSiteBase,
      );
      const siteUrl = isLoopback ? DEFAULT_PUBLIC_ORIGINS.site : rawSiteBase;

      const positiveRoleMults = boostRoles
        .map((r) => r.multiplier)
        .filter((m) => Number.isFinite(m) && m > 0);
      const roleBoostStats = {
        count: positiveRoleMults.length,
        minMultiplier: positiveRoleMults.length > 0 ? Math.min(...positiveRoleMults) : null,
        maxMultiplier: positiveRoleMults.length > 0 ? Math.max(...positiveRoleMults) : null,
      };

      const built = buildGuideNoticeMessages({
        messageXp,
        voicePerMinute: voiceBase.perMinute,
        boosts,
        boosterMultiplier: boosterMult >= 1 ? boosterMult : 1,
        regen: regenTuning(),
        thresholds: getLevelThresholds(),
        xpBoostRolesCount: boostRoles.length,
        roleBoostStats,
        commands: collectRegisteredCommands(client),
        siteUrl,
      });

      const storedHash = (await this.settings.getRaw("guide.notice.content_hash"))?.trim() || "";
      const storedMsgIds = parseMessageIds(await this.settings.getRaw("guide.notice.message_ids"));

      // Fast no-op when content hash matches and all target messages exist
      if (
        !options.force &&
        storedHash === built.hash &&
        storedMsgIds.length === built.messages.length
      ) {
        return {
          status: "unchanged",
          channelId,
          messageIds: storedMsgIds,
          publicCommandCount: built.publicCommandCount,
        };
      }

      const webhook = await this.ensureWebhook(channel, client);
      const nextIds: string[] = [];

      for (let i = 0; i < built.messages.length; i++) {
        const payload = built.messages[i]!;
        const existingId = storedMsgIds[i];
        let edited = false;

        if (existingId) {
          try {
            await webhook.editMessage(existingId, { embeds: payload.embeds });
            nextIds.push(existingId);
            edited = true;
          } catch {
            // Message deleted or belonged to another webhook -> send fresh below
          }
        }

        if (!edited) {
          const sent = await webhook.send({
            username: GUIDE_NOTICE_WEBHOOK_NAME,
            avatarURL: client.user?.displayAvatarURL({ extension: "png", size: 512 }),
            embeds: payload.embeds,
          });
          nextIds.push(sent.id);
        }
      }

      // Clean up any obsolete extra message if message count ever shrinks
      for (let i = built.messages.length; i < storedMsgIds.length; i++) {
        const extraId = storedMsgIds[i];
        if (extraId) {
          await webhook.deleteMessage(extraId).catch(() => {});
        }
      }

      await this.settings.set("guide.notice.message_ids", JSON.stringify(nextIds));
      await this.settings.set("guide.notice.content_hash", built.hash);

      logger.info(
        {
          channelId,
          webhookId: webhook.id,
          messageIds: nextIds,
          publicCommandCount: built.publicCommandCount,
          hash: built.hash.slice(0, 12),
        },
        "[guide-notice] synced Shenron notice webhook",
      );

      return {
        status: "updated",
        channelId,
        webhookId: webhook.id,
        messageIds: nextIds,
        publicCommandCount: built.publicCommandCount,
      };
    } catch (err) {
      logger.error({ err }, "[guide-notice] sync failed");
      return {
        status: "error",
        reason: err instanceof Error ? err.message : String(err),
      };
    } finally {
      this.running = false;
    }
  }
}
