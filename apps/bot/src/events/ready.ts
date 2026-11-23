import { Bot, Discord, Once } from "discordx";
import type { Client } from "discord.js";
import { injectable } from "tsyringe";
import { logger } from "~/lib/logger";

@Discord()
@Bot("shenron")
@injectable()
export class ReadyEvent {
  @Once({ event: "clientReady" })
  async ready([client]: [Client]) {
    logger.info(`✓ Bot ready — ${client.user?.username} on ${client.guilds.cache.size} guild(s)`);
  }
}
