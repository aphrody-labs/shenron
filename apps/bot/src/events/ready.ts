import { Bot, Discord, Once } from "discordx";
import type { Client } from "discord.js";
import { inject, injectable } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { CronRegistry } from "~/lib/cron-registry";
import { logger } from "~/lib/logger";
import { LogService } from "~/services/LogService";
import { SettingsService } from "~/services/SettingsService";

const UNFREEZE_MIGRATION_KEY = "engage.migrations.unfreeze_xp_fp_20261218";
const SAFE_UNFREEZE_ZENI_CAP = 10_000_000_000;

@Discord()
@Bot("shenron")
@injectable()
export class ReadyEvent {
  constructor(
    @inject(LogService) private logs: LogService,
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
    @inject(CronRegistry) private crons: CronRegistry,
  ) {}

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

    await this.reconcileFalsePositiveFreezes(client).catch((err) => {
      logger.warn({ err }, "Failed to reconcile false-positive anti-cheat freezes on boot");
    });

    this.crons.register({
      name: "logs-daily-digest",
      description: "Bilan quotidien automatique des logs serveur à 23h55 (Europe/Paris)",
      intervalMs: 5 * 60_000,
      fn: async () => {
        const res = await this.logs.maybeSendDailyDigest(client);
        if (res.sent) {
          logger.info({ day: res.day }, "✓ Published daily logs digest");
        }
      },
    });
  }

  /**
   * One-time safe migration: unfreezes legitimate accounts previously locked out of XP
   * by the `anticheat.flag` (`XP_SPIKE` ignoring `freeze: false`) false positive.
   */
  private async reconcileFalsePositiveFreezes(client: Client): Promise<void> {
    const done = await this.settings.getRaw(UNFREEZE_MIGRATION_KEY).catch(() => undefined);
    if (done === "1") return;

    const frozen = await this.backend.rpcOr<
      Array<{
        id: string;
        xp: number;
        zeni: number;
        messageCount: number;
        totalVoiceMs: number;
      }>
    >("users.listFrozen", { limit: 500 }, []);

    const toUnfreeze = frozen.filter((u) => u.zeni < SAFE_UNFREEZE_ZENI_CAP);
    const keptFrozen = frozen.filter((u) => u.zeni >= SAFE_UNFREEZE_ZENI_CAP);

    if (toUnfreeze.length > 0) {
      const res = await this.backend.rpcOr<{ updated: number }>(
        "users.setFrozen",
        { userIds: toUnfreeze.map((u) => u.id), frozen: false, resolveFlags: true },
        { updated: 0 },
      );
      logger.info(
        { unfrozen: res.updated, keptFrozen: keptFrozen.length },
        `✓ Unfroze ${res.updated} false-positive account(s) on boot`,
      );
      const embed = this.logs
        .makeEmbed("🔓 Correctif Anti-Cheat : comptes dégelés", 0x22c55e)
        .setDescription(
          `**${res.updated}** compte(s) légitime(s) bloqués par le faux positif \`XP_SPIKE\` ont été dégelés automatiquement.`,
        )
        .addFields(
          {
            name: "Comptes rétablis",
            value:
              toUnfreeze
                .slice(0, 20)
                .map((u) => `<@${u.id}>`)
                .join(", ") || "—",
          },
          ...(keptFrozen.length > 0
            ? [
                {
                  name: "Conservés gelés pour revue staff (Zeni >= 10 Md)",
                  value: keptFrozen
                    .slice(0, 10)
                    .map((u) => `<@${u.id}> (${u.zeni.toLocaleString("fr-FR")} Ƶ)`)
                    .join("\n"),
                },
              ]
            : []),
        );
      await this.logs.send(client, "modNotify", embed);
    }

    await this.settings.set(UNFREEZE_MIGRATION_KEY, "1").catch(() => null);
  }
}
