import { injectable, inject } from "tsyringe";
import { Bot, Discord, Once } from "discordx";
import type { Client } from "discord.js";
import { BackendClient } from "~/lib/backend-client";
import { ModerationService } from "~/services/ModerationService";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";
import { CronRegistry } from "~/lib/cron-registry";

@Discord()
@Bot("shenron")
@injectable()
export class JailExpiryEvent {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(ModerationService) private mod: ModerationService,
    @inject(CronRegistry) private cron: CronRegistry,
    @inject(MessageTemplateService) private msg: MessageTemplateService,
  ) {}

  @Once({ event: "clientReady" })
  async start([client]: [Client]) {
    this.cron.register({
      name: "jail-expiry",
      description: "Auto-unjail des membres dont la peine expire",
      intervalMs: 60_000,
      fn: () => this.tick(client),
    });
    await this.tick(client).catch((err) =>
      logger.warn({ err }, "jail-expiry: startup tick failed"),
    );
  }

  async tick(client: Client) {
    const guild = client.guilds.cache.get(env.GUILD_ID);
    if (!guild) return;
    const expired = await this.backend.moderation.listExpiredJails(Date.now()).catch(() => []);
    if (!Array.isArray(expired)) return;
    const seen = new Set<string>();
    for (const j of expired) {
      if (!j?.userId || typeof j.userId !== "string" || seen.has(j.userId)) continue;
      seen.add(j.userId);
      let released = false;
      try {
        released = await this.mod.unjail(guild, j.userId, client.user?.id ?? "bot", "auto-expiry");
      } catch (err) {
        logger.warn({ err, userId: j.userId }, "jail-expiry: unjail failed, retried next tick");
        continue;
      }
      if (!released) continue;
      const member = guild.members.cache.get(j.userId);
      const durationMs = j.expiresAt && j.createdAt ? j.expiresAt - j.createdAt : 0;
      await this.msg
        .publish(
          "jail_expired",
          {
            user: `<@${j.userId}>`,
            userName: member?.user.username ?? j.userId,
            duration: formatSentence(durationMs),
          },
          client,
        )
        .catch((err) => logger.warn({ err }, "jail-expiry: announce failed"));
    }
  }
}

export function formatSentence(ms: number): string {
  if (ms <= 0) return "—";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}j ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
