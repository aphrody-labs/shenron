import { Bot, Discord, Once } from "discordx";
import type { Client } from "discord.js";
import { inject, injectable } from "tsyringe";
import { getBotRuntimeInfo } from "@aphrody/shenron-discord-kit";
import { BackendClient } from "~/lib/backend-client";
import { CronRegistry } from "~/lib/cron-registry";
import { logger } from "~/lib/logger";
import { LogService } from "~/services/LogService";
import { SettingsService } from "~/services/SettingsService";
import botPkg from "../../package.json";

const UNFREEZE_MIGRATION_KEY = "engage.migrations.unfreeze_xp_fp_20261218";
const SAFE_UNFREEZE_ZENI_CAP = 10_000_000_000;
const HEALTH_ALERT_COOLDOWN_MS = 60 * 60_000;
const SLOW_API_THRESHOLD_MS = 2_500;

@Discord()
@Bot("shenron")
@injectable()
export class ReadyEvent {
  private lastHealthAlertAt = 0;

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

    const lockResult = await this.logs.lockLogChannels(client).catch((err) => {
      logger.warn({ err }, "Failed to auto-lock log channels on boot");
      return null;
    });
    if (lockResult && lockResult.lockedChannels.length > 0) {
      logger.info(
        {
          locked: lockResult.lockedChannels.map((c) => `#${c.channelName}(-${c.deniedCount})`),
          failed: lockResult.failedChannels.length,
        },
        `✓ Locked deletion on ${lockResult.lockedChannels.length} log channel(s) for non-admins`,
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

    // Startup release notification into `audit` (`logs-serveur`) so staff sees each n3 restart/deploy.
    await this.announceBoot(client, result?.bound.length ?? 0).catch(() => null);

    // Periodic health watchdog: alerts `modNotify` (`logs-alertes`) only on real degradation
    // (API down, API latency > 2.5s, or failing background crons), rate-limited to 1 alert/hour.
    this.crons.register({
      name: "bot-health-watchdog",
      description:
        "Sonde santé API Rust & crons (alerte logs-alertes uniquement en cas de dégradation)",
      intervalMs: 15 * 60_000,
      fn: async () => {
        await this.checkRuntimeHealth(client);
      },
    });
  }

  private async announceBoot(client: Client, newlyBound: number): Promise<void> {
    const t0 = Date.now();
    const health = await this.backend.health().catch(() => ({ ok: false }));
    const latency = Date.now() - t0;
    const rt = getBotRuntimeInfo();
    const embed = this.logs
      .makeEmbed(`🟢 Shenron Bot démarré · v${botPkg.version}`, health.ok ? 0x22c55e : 0xf59e0b)
      .addFields(
        {
          name: "Runtime",
          value: `Bun ${rt.bunVersion} (${rt.isCompiled ? "compilé n3" : "source"})`,
          inline: true,
        },
        {
          name: "API Rust",
          value: health.ok ? `En ligne (${latency} ms)` : "Indisponible",
          inline: true,
        },
        { name: "Serveurs", value: String(client.guilds.cache.size), inline: true },
        ...(newlyBound > 0
          ? [{ name: "Salons logs auto-liés", value: String(newlyBound), inline: true }]
          : []),
      );
    await this.logs.send(client, "audit", embed);
  }

  private async checkRuntimeHealth(client: Client): Promise<void> {
    const now = Date.now();
    if (now - this.lastHealthAlertAt < HEALTH_ALERT_COOLDOWN_MS) return;

    const t0 = Date.now();
    const health = await this.backend.health().catch(() => ({ ok: false }));
    const latency = Date.now() - t0;
    const failingCrons = this.crons.list().filter((j) => Boolean(j.lastError));

    const issues: string[] = [];
    if (!health.ok) issues.push("API Rust `shenron-api` injoignable");
    else if (latency > SLOW_API_THRESHOLD_MS) issues.push(`Latence API élevée (${latency} ms)`);
    if (failingCrons.length > 0) {
      issues.push(
        `Cron(s) en erreur : ${failingCrons
          .slice(0, 4)
          .map((c) => `\`${c.name}\``)
          .join(", ")}`,
      );
    }
    if (issues.length === 0) return;

    this.lastHealthAlertAt = now;
    const alert = this.logs
      .makeEmbed("🩺 Alerte Santé Bot / Backend n3", 0xef4444)
      .setDescription(issues.map((i) => `• ${i}`).join("\n"))
      .addFields(
        { name: "API Rust", value: `${health.ok ? "OK" : "KO"} (${latency} ms)`, inline: true },
        {
          name: "Ping Discord",
          value: `${Math.max(0, Math.round(client.ws.ping))} ms`,
          inline: true,
        },
        { name: "Version", value: `v${botPkg.version}`, inline: true },
      );
    await this.logs.send(client, "modNotify", alert).catch(() => null);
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
