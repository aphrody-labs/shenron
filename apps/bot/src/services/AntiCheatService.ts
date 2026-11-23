import { singleton, inject } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { SettingsService } from "~/services/SettingsService";
import { logger } from "~/lib/logger";

export type ZeniSource =
  | "game"
  | "daily"
  | "drop"
  | "regen"
  | "level"
  | "shop_refund"
  | "admin"
  | "fusion"
  | "activity"
  | "other";

export interface GainContext {
  userId: string;
  amount: number;
  balanceAfter: number;
  source: ZeniSource;
  detail?: string;
}

export type Severity = "low" | "medium" | "high" | "critical";

export interface Detection {
  code: string;
  severity: Severity;
  reason: string;
  meta: Record<string, unknown>;
  freeze?: boolean;
}

const EXEMPT: ReadonlySet<ZeniSource> = new Set(["admin"]);

@singleton()
export class AntiCheatService {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  async inspect(ctx: GainContext): Promise<Detection[]> {
    if (ctx.amount <= 0 || EXEMPT.has(ctx.source)) return [];
    try {
      const thresholds = {
        maxSingle: await this.settings.getInt("anticheat.zeni.max_single", 25_000),
        maxHourly: await this.settings.getInt("anticheat.zeni.max_hourly", 80_000),
        maxDaily: await this.settings.getInt("anticheat.zeni.max_daily", 250_000),
        maxEventsHour: await this.settings.getInt("anticheat.zeni.max_events_hour", 40),
        maxGameHour: await this.settings.getInt("anticheat.zeni.max_game_hour", 25),
        levelRatio: await this.settings.getInt("anticheat.zeni.level_ratio", 75_000),
        autoFreezeHigh: await this.settings.getBool("anticheat.zeni.auto_freeze_high", true),
      };
      return await this.backend.rpcOr<Detection[]>(
        "anticheat.inspect",
        { ctx, thresholds },
        [],
      );
    } catch (e) {
      logger.error({ err: e, userId: ctx.userId }, "[anticheat] inspect failed");
      return [];
    }
  }

  async flag(
    userId: string,
    detection: Detection,
  ): Promise<{ id: number | null; frozen: boolean }> {
    try {
      const autoFreezeHigh = await this.settings.getBool("anticheat.zeni.auto_freeze_high", true);
      return await this.backend.rpcOr<{ id: number | null; frozen: boolean }>(
        "anticheat.flag",
        { userId, detection, autoFreezeHigh },
        { id: null, frozen: false },
      );
    } catch (e) {
      logger.error({ err: e, userId, code: detection.code }, "[anticheat] flag failed");
      return { id: null, frozen: false };
    }
  }

  async isFrozen(userId: string): Promise<boolean> {
    return this.backend.rpcOr<boolean>("anticheat.isFrozen", { userId }, false);
  }

  async setFrozen(userId: string, frozen: boolean, by = "system", reason?: string): Promise<void> {
    await this.backend.rpc("anticheat.setFrozen", { userId, frozen, by, reason: reason ?? null });
  }

  async listFlags(opts: { status?: string; userId?: string; limit?: number } = {}) {
    return this.backend.rpcOr<Array<Record<string, unknown>>>(
      "anticheat.listFlags",
      opts as Record<string, unknown>,
      [],
    );
  }

  async resolveFlag(
    id: number,
    status: "resolved" | "false_positive" | "reviewing",
    by: string,
    note?: string,
  ): Promise<boolean> {
    return this.backend.rpcOr<boolean>(
      "anticheat.resolveFlag",
      { id, status, by, note: note ?? null },
      false,
    );
  }
}
