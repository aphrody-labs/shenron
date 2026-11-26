// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, Discord, Once, Client } from "discordx";
import { CronRegistry } from "~/lib/cron-registry";
import { logger } from "~/lib/logger";
import { SHENRON_DISCORD } from "@aphrody/shenron-config/discord-ai";
import { initApplicationCommandsSafe } from "@aphrody/shenron-discord-kit";

/**
 * LabSyncCron — Cron périodique de synchronisation et télémétrie des commandes
 * pour le laboratoire IA Shenron (1554189180030947338).
 */
@Discord()
@Bot("shenron")
@injectable()
export class LabSyncCronEvent {
  private syncedGuildId: string | null = null;

  constructor(
    @inject(CronRegistry) private cron: CronRegistry,
    @inject(Client) private client: Client,
  ) {}

  @Once({ event: "clientReady" })
  register() {
    // Intervalle par défaut : toutes les 30 minutes
    const THIRTY_MINUTES_MS = 30 * 60_000;

    if (this.client.guilds.cache.has(SHENRON_DISCORD.guildId)) {
      this.syncedGuildId = SHENRON_DISCORD.guildId;
    }

    this.cron.register({
      name: "lab-guild-sync",
      description:
        "Synchronisation des commandes du laboratoire IA Shenron dès qu'il rejoint le cache",
      intervalMs: THIRTY_MINUTES_MS,
      fn: async () => {
        const labGuild = this.client.guilds.cache.get(SHENRON_DISCORD.guildId);
        if (!labGuild) {
          this.syncedGuildId = null;
          logger.debug(
            { guildId: SHENRON_DISCORD.guildId },
            "[LabSyncCron] Guilde Shenron non présente dans le cache — attente d'invitation",
          );
          return;
        }
        if (this.syncedGuildId === labGuild.id) {
          return;
        }

        logger.info(
          { guildId: labGuild.id, memberCount: labGuild.memberCount },
          "[LabSyncCron] Synchronisation initiale des commandes sur le laboratoire Shenron...",
        );

        try {
          await initApplicationCommandsSafe(this.client, {
            logger: {
              info: (msg) => logger.info(msg),
              error: (msg, ...args) => logger.error({ args }, msg),
            },
          });
          this.syncedGuildId = labGuild.id;
        } catch (err) {
          logger.warn({ err }, "[LabSyncCron] Échec de synchronisation des commandes");
        }
      },
    });
  }
}
