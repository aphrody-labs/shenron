import { singleton, inject } from "tsyringe";
import type { AchievementTrigger } from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { EconomyService } from "./EconomyService";
import { logger } from "~/lib/logger";

export type { AchievementTrigger };

function statelessFlags(flags: string | null | undefined): string {
  return (flags ?? "i").replace(/[gy]/g, "");
}

@singleton()
export class AchievementService {
  private cache: { triggers: AchievementTrigger[]; compiled: Map<string, RegExp>; ts: number } = {
    triggers: [],
    compiled: new Map(),
    ts: 0,
  };
  private TTL = 5 * 60_000;

  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(EconomyService) private eco: EconomyService,
  ) {}

  async refresh() {
    const raw = await this.backend.rpcOr<AchievementTrigger[]>("achievements.listEnabled", {}, []);
    const triggers = Array.isArray(raw)
      ? raw.filter(
          (t) =>
            t &&
            typeof t.code === "string" &&
            typeof t.pattern === "string" &&
            t.pattern.length > 0,
        )
      : [];
    const compiled = new Map<string, RegExp>();
    for (const t of triggers) {
      try {
        compiled.set(t.code, new RegExp(t.pattern, statelessFlags(t.flags)));
      } catch (err) {
        logger.warn({ err, code: t.code }, "invalid achievement trigger regex");
      }
    }
    this.cache = { triggers, compiled, ts: Date.now() };
  }

  async checkMessage(userId: string, content: string): Promise<string[]> {
    if (Date.now() - this.cache.ts > this.TTL) await this.refresh();
    const granted: string[] = [];
    for (const t of this.cache.triggers) {
      const re = this.cache.compiled.get(t.code);
      if (!re || !re.test(content)) continue;
      const ok = await this.eco.grantAchievement(userId, t.code);
      if (ok) granted.push(t.code);
    }
    return granted;
  }

  descriptionOf(code: string): string | undefined {
    return this.cache.triggers.find((t) => t.code === code)?.description ?? undefined;
  }

  async list(): Promise<AchievementTrigger[]> {
    return this.backend.rpcOr<AchievementTrigger[]>("achievements.list", {}, []);
  }

  async upsert(trigger: {
    code: string;
    description?: string;
    pattern: string;
    flags?: string;
    enabled?: boolean;
  }) {
    await this.backend.rpc("achievements.upsert", {
      code: trigger.code,
      description: trigger.description ?? null,
      pattern: trigger.pattern,
      flags: trigger.flags ?? "i",
      enabled: trigger.enabled ?? true,
    });
    await this.refresh();
  }

  async remove(code: string) {
    await this.backend.rpc("achievements.remove", { code });
    await this.refresh();
  }

  async setEnabled(code: string, enabled: boolean): Promise<boolean> {
    const ok = await this.backend.rpcOr<boolean>(
      "achievements.setEnabled",
      { code, enabled },
      false,
    );
    if (ok) await this.refresh();
    return ok;
  }

  async test(
    code: string,
    sample: string,
  ): Promise<{ match: boolean; pattern: string; flags: string } | null> {
    const t = await this.backend.rpcOr<AchievementTrigger | null>(
      "achievements.get",
      { code },
      null,
    );
    if (!t) return null;
    try {
      const re = new RegExp(t.pattern, statelessFlags(t.flags));
      return { match: re.test(sample), pattern: t.pattern, flags: t.flags ?? "i" };
    } catch {
      return { match: false, pattern: t.pattern, flags: t.flags ?? "i" };
    }
  }
}
