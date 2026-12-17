import { Bot, Discord, Once } from "discordx";
import type { Client } from "discord.js";
import { inject, injectable } from "tsyringe";
import { logger } from "~/lib/logger";
import { LogService } from "~/services/LogService";

@Discord()
@Bot("shenron")
@injectable()
export class ReadyEvent {
  constructor(@inject(LogService) private logs: LogService) {}

  @Once({ event: "clientReady" })
  async ready([client]: [Client]) {
    logger.info(`✓ Bot ready — ${client.user?.username} on ${client.guilds.cache.size} guild(s)`);
    const result = await this.logs
      .autoBindGuildChannels(client, { persist: true })
      .catch(() => null);
    if (result && result.bound.length > 0) {
      logger.info(
        {
          bound: result.bound.map((b) => `${b.category}->#${b.channelName}`),
          alreadyConfigured: result.alreadyConfigured.length,
          unmatched: result.unmatched.length,
        },
        `✓ Auto-bound ${result.bound.length} log channel(s) on boot`,
      );
    }
  }
}
