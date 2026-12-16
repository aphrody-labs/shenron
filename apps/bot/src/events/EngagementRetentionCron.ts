// SPDX-License-Identifier: Apache-2.0
import { Bot, Discord, Once } from "discordx";
import type { Client } from "discord.js";
import { inject, injectable } from "tsyringe";
import { CronRegistry } from "~/lib/cron-registry";
import { SettingsService } from "~/services/SettingsService";
import { RetentionSuiteCommands } from "~/commands/community/RetentionSuite";
import { debateForDate } from "~/lib/capsule-collection";
import { logger } from "~/lib/logger";

function parisClock(nowMs = Date.now()): { dateKey: string; hour: number } {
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
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number.parseInt(get("hour"), 10) || 0,
  };
}

@Discord()
@Bot("shenron")
@injectable()
export class EngagementRetentionCron {
  constructor(
    @inject(CronRegistry) private cron: CronRegistry,
    @inject(SettingsService) private settings: SettingsService,
    @inject(RetentionSuiteCommands) private retention: RetentionSuiteCommands,
  ) {}

  @Once({ event: "clientReady" })
  ready([client]: [Client]) {
    try {
      this.cron.register({
        name: "daily-dragonball-debate",
        description: "Publie le Débat Dragon Ball du jour à 19 h (Europe/Paris) avec fil dédié",
        intervalMs: 15 * 60_000,
        fn: () => void this.tickDebate(client),
      });
    } catch (err) {
      logger.error(err as Error, "[debate-cron] failed to register daily-dragonball-debate");
    }
  }

  private async tickDebate(client: Client) {
    if (!(await this.settings.getBool("engage.debate.enabled", true))) return;
    const targetHour = await this.settings.getInt("engage.debate.hour_paris", 19);
    const { dateKey, hour } = parisClock();
    if (hour < targetHour) return;

    const lastDay = await this.settings.getRaw("engage.debate.last_posted_day");
    if (lastDay === dateKey) return;

    const channelId =
      (await this.settings.getSnowflake("engage.debate.channel_id")) ??
      (await this.settings.getSnowflake("channel.announce")) ??
      (await this.settings.getSnowflake("channel.commands"));
    if (!channelId) return;

    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || !("send" in channel)) return;

    await this.settings.set("engage.debate.last_posted_day", dateKey);
    const payload = await this.retention.buildDebatePayload(dateKey);
    const sent = await channel.send(payload).catch((err) => {
      logger.warn({ err, channelId }, "[debate-cron] failed to post daily debate");
      return null;
    });

    if (sent && "startThread" in sent) {
      const topic = debateForDate(dateKey);
      await sent
        .startThread({
          name: `🔥 Débat : ${topic.optionA} vs ${topic.optionB}`.slice(0, 95),
          autoArchiveDuration: 1440,
        })
        .catch(() => {});
    }
  }
}
