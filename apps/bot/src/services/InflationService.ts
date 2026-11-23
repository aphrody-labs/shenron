import { singleton, inject } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { SettingsService } from "~/services/SettingsService";
import { CANON_INFLATION_FACTOR } from "@aphrody/shenron-config/economy-canon";
import { changePercent, computeIndex, indexedPrice } from "@aphrody/shenron-config/inflation-rules";
import { logger } from "~/lib/logger";

export type IndexPoint = {
  day: string;
  supply: number;
  index: number;
};

export type InflationStatus = {
  enabled: boolean;
  index: number;
  referenceSupply: number;
  supply: number;
  change7d: number;
  ceiling: number;
  history: IndexPoint[];
};

const dayOf = (d = new Date()) => d.toISOString().slice(0, 10);

@singleton()
export class InflationService {
  private cache: { at: number; index: number } | null = null;

  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  async moneySupply(): Promise<number> {
    return this.backend.rpcOr<number>("inflation.moneySupply", {}, 0);
  }

  private async history(limit = 60): Promise<IndexPoint[]> {
    return this.backend.rpcOr<IndexPoint[]>("inflation.history", { limit }, []);
  }

  async snapshot(): Promise<IndexPoint | null> {
    const enabled = await this.settings.getBool("economy.inflation.enabled", false);
    const supply = await this.moneySupply();
    if (supply <= 0) {
      logger.warn({ supply }, "[inflation] snapshot skipped: no zeni in circulation");
      return null;
    }
    const hist = await this.history(2);
    const last = hist.findLast((p) => p.day !== dayOf());

    let reference = await this.settings.getInt("economy.inflation.reference_supply", 0);
    if (enabled && reference <= 0 && supply > 0) {
      reference = supply;
      await this.settings.set("economy.inflation.reference_supply", String(supply));
    }

    const index = enabled
      ? computeIndex({
          supply,
          referenceSupply: reference,
          previousIndex: last?.index ?? 1,
          elasticity: await this.settings.getFloat("economy.inflation.elasticity", 0.5),
          maxDailyChange: await this.settings.getFloat("economy.inflation.max_daily_change", 0.02),
          ceiling: await this.settings.getFloat(
            "economy.inflation.ceiling",
            CANON_INFLATION_FACTOR,
          ),
        })
      : 1;

    await this.backend.rpc("inflation.recordSnapshot", {
      day: dayOf(),
      supply,
      index,
      enabled,
    });
    this.cache = null;
    logger.info({ supply, index, enabled }, "[inflation] snapshot");
    return { day: dayOf(), supply, index };
  }

  async currentIndex(): Promise<number> {
    if (!(await this.settings.getBool("economy.inflation.enabled", false))) return 1;
    if (this.cache && Date.now() - this.cache.at < 5 * 60_000) return this.cache.index;
    const hist = await this.history(1);
    const last = hist.at(-1);
    const index = last?.index && last.index > 0 ? last.index : 1;
    this.cache = { at: Date.now(), index };
    return index;
  }

  async priceOf(basePrice: number): Promise<number> {
    const index = await this.currentIndex();
    return index === 1 ? basePrice : indexedPrice(basePrice, index);
  }

  async status(): Promise<InflationStatus> {
    const [history, index, supply] = await Promise.all([
      this.history(60),
      this.currentIndex(),
      this.moneySupply(),
    ]);
    const weekAgo = history.at(-8)?.index ?? history[0]?.index ?? 1;
    return {
      enabled: await this.settings.getBool("economy.inflation.enabled", false),
      index,
      referenceSupply: await this.settings.getInt("economy.inflation.reference_supply", 0),
      supply,
      change7d: changePercent(weekAgo, history.at(-1)?.index ?? index),
      ceiling: await this.settings.getFloat("economy.inflation.ceiling", CANON_INFLATION_FACTOR),
      history,
    };
  }
}
