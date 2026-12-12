// SPDX-License-Identifier: Apache-2.0
import { Bot, Client, Discord, Once } from "discordx";
import { inject, injectable } from "tsyringe";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";
import {
  SITE_PROFILE_SYNC_INTERVAL_MS,
  SiteProfileSyncService,
} from "~/services/SiteProfileSyncService";

/**
 * Watches PostgreSQL `bot.users` updates made from dragonballfr.com and
 * reconciles Discord cosmetic roles (color, title, badge) in real time
 * (every 2 seconds).
 */
@Discord()
@Bot("shenron")
@injectable()
export class SiteProfileSyncEvent {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    @inject(Client) private client: Client,
    @inject(SiteProfileSyncService) private sync: SiteProfileSyncService,
  ) {}

  @Once({ event: "clientReady" })
  register() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.running) return;
      const guild = this.client.guilds.cache.get(env.GUILD_ID);
      if (!guild) return;
      this.running = true;
      void this.sync
        .pollOnce(guild)
        .catch((err) => logger.warn({ err }, "[site-sync] pollOnce failed"))
        .finally(() => {
          this.running = false;
        });
    }, SITE_PROFILE_SYNC_INTERVAL_MS);
    this.timer.unref?.();
    logger.info(
      { intervalMs: SITE_PROFILE_SYNC_INTERVAL_MS },
      "[site-sync] real-time site -> Discord profile role sync active",
    );
  }
}
