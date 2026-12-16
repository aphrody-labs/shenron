// SPDX-License-Identifier: Apache-2.0
import type { Client } from "discord.js";
import { Bot, Discord, Once } from "discordx";
import { inject, injectable } from "tsyringe";
import { CronRegistry } from "~/lib/cron-registry";
import { logger } from "~/lib/logger";
import { GuideNoticeService } from "~/services/GuideNoticeService";

const SYNC_INTERVAL_MS = 5 * 60_000;
const STARTUP_DELAY_MS = 6_000;

/**
 * Automatically keeps the Shenron Notice Webhook (`#information`) synchronized:
 * - runs shortly after startup (once thresholds, settings, and commands are loaded),
 * - checks every 5 minutes for any live XP/boost/setting changes (no-op unless SHA-256 changed).
 */
@Discord()
@Bot("shenron")
@injectable()
export class GuideNoticeSyncEvent {
  constructor(
    @inject(GuideNoticeService) private guideNotice: GuideNoticeService,
    @inject(CronRegistry) private cron: CronRegistry,
  ) {}

  @Once({ event: "clientReady" })
  ready([client]: [Client]) {
    const run = async () => {
      await this.guideNotice.sync(client);
    };

    const timer = setTimeout(() => {
      run().catch((err) => logger.error(err as Error, "[guide-notice] startup sync failed"));
    }, STARTUP_DELAY_MS);
    timer.unref?.();

    try {
      this.cron.register({
        name: "guide-notice-sync",
        description:
          "Synchronisation automatique du webhook notice Shenron (niveaux, boosts, commandes)",
        intervalMs: SYNC_INTERVAL_MS,
        fn: run,
      });
    } catch (err) {
      logger.error(err as Error, "[guide-notice] cron registration failed");
    }
  }
}
