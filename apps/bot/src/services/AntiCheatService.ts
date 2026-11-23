import { singleton, inject } from "tsyringe";
import type {
  AntiCheatDetection,
  AntiCheatSeverity,
  ZeniSource,
} from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { SettingsService } from "~/services/SettingsService";
import { logger } from "~/lib/logger";

export type { ZeniSource };
export type Severity = AntiCheatSeverity;
export type Detection = AntiCheatDetection;

export interface GainContext {
  userId: string;
  amount: number;
  balanceAfter: number;
  source: ZeniSource;
  detail?: string;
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
}
