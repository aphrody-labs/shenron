// SPDX-License-Identifier: Apache-2.0
import { Bot, Discord, Once } from "discordx";
import type { Client } from "discord.js";
import { inject, injectable } from "tsyringe";
import { CronRegistry } from "~/lib/cron-registry";
import { CommunityEventsService } from "~/services/CommunityEventsService";
import { SettingsService } from "~/services/SettingsService";
import { logger } from "~/lib/logger";

function parisSlotKey(nowMs = Date.now()): { dayKey: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(new Date(nowMs));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    dayKey: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number.parseInt(get("hour"), 10) || 0,
  };
}

@Discord()
@Bot("shenron")
@injectable()
export class CommunityEventsCron {
  constructor(
    @inject(CronRegistry) private cron: CronRegistry,
    @inject(CommunityEventsService) private events: CommunityEventsService,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  @Once({ event: "clientReady" })
  ready([client]: [Client]) {
    try {
      this.cron.register({
        name: "world-boss-raid-spawn",
        description: "Invoque automatiquement un Boss Mondial à 14 h et 20 h (Europe/Paris)",
        intervalMs: 15 * 60_000,
        fn: () => void this.tickRaid(client),
      });
    } catch (err) {
      logger.error(err as Error, "[raid-cron] failed to register world-boss-raid-spawn");
    }
  }

  private async tickRaid(client: Client) {
    if (!(await this.settings.getBool("engage.raid.enabled", true))) return;
    const { dayKey, hour } = parisSlotKey();
    if (hour !== 14 && hour !== 20) return;

    const slot = `${dayKey}:${hour}`;
    const lastSlot = await this.settings.getRaw("engage.raid.last_auto_slot");
    if (lastSlot === slot) return;

    const existing = await this.events.getActiveRaid();
    if (existing && !existing.finished) return;

    const channelId =
      (await this.settings.getSnowflake("engage.raid.channel_id")) ??
      (await this.settings.getSnowflake("channel.commands")) ??
      (await this.settings.getSnowflake("channel.announce"));
    if (!channelId) return;

    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || !("send" in channel)) return;

    await this.settings.set("engage.raid.last_auto_slot", slot);
    const raid = await this.events.spawnRaid(channelId);
    const payload = await this.events.buildRaidPayload(raid);
    await channel.send(payload).catch((err) => {
      logger.warn({ err, channelId }, "[raid-cron] failed to post auto World Boss");
    });
  }
}
