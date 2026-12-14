// SPDX-License-Identifier: Apache-2.0
import { singleton, inject } from "tsyringe";
import { EconomyService } from "~/services/EconomyService";
import { LevelService } from "~/services/LevelService";
import { SettingsService } from "~/services/SettingsService";
import { levelFromXp } from "~/lib/xp";
import {
  ACHIEVEMENT_CATALOG,
  evaluateActivityAchievements,
  findAchievementDef,
  RARITY_META,
  type AchievementDef,
  type AchievementRarity,
  type UserActivityMetrics,
} from "~/lib/achievements-catalog";
import {
  dailyQuestsForDate,
  todayDateKey,
  type DailyQuestDef,
  type DailyQuestKind,
} from "~/lib/daily-rewards";

export type NotifDeliveryMode = "public" | "dm" | "silent";

export type NotifCategory = "level_up" | "achievements" | "daily" | "drops" | "community";

export interface UserNotifPrefs {
  level_up: NotifDeliveryMode;
  achievements: NotifDeliveryMode;
  daily: NotifDeliveryMode;
  drops: NotifDeliveryMode;
  community: NotifDeliveryMode;
}

export const DEFAULT_NOTIF_PREFS: UserNotifPrefs = {
  level_up: "public",
  achievements: "public",
  daily: "public",
  drops: "public",
  community: "public",
};

export interface DailyQuestState {
  dateKey: string;
  progress: Partial<Record<DailyQuestKind, number>>;
  bonusClaimed: boolean;
}

export interface ActiveCapsule {
  dropId: string;
  zeniAmount: number;
  maxClaimers: number;
  claimers: string[];
  createdAt: number;
}

export interface AchievementUnlockResult {
  code: string;
  def: AchievementDef | null;
  rarity: AchievementRarity;
  zeniAwarded: number;
  holderPercent: number;
}

@singleton()
export class RewardsProgressionService {
  private capsules = new Map<string, ActiveCapsule>();
  private kiClicks = new Set<string>();

  constructor(
    @inject(EconomyService) private eco: EconomyService,
    @inject(LevelService) private levels: LevelService,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  private async readKv(key: string): Promise<string | null> {
    return (await this.settings.getRaw(key)) ?? null;
  }

  private async writeKv(key: string, value: string): Promise<void> {
    await this.settings.set(key, value);
  }

  // ── Notification preferences per member ──────────────────────────────

  async getNotifPrefs(userId: string): Promise<UserNotifPrefs> {
    const raw = await this.readKv(`notif.prefs.${userId}`);
    if (!raw) return { ...DEFAULT_NOTIF_PREFS };
    try {
      const parsed = JSON.parse(raw) as Partial<UserNotifPrefs>;
      return {
        level_up: parsed.level_up ?? "public",
        achievements: parsed.achievements ?? "public",
        daily: parsed.daily ?? "public",
        drops: parsed.drops ?? "public",
        community: parsed.community ?? "public",
      };
    } catch {
      return { ...DEFAULT_NOTIF_PREFS };
    }
  }

  async cycleNotifPref(userId: string, category: NotifCategory): Promise<UserNotifPrefs> {
    const prefs = await this.getNotifPrefs(userId);
    const order: NotifDeliveryMode[] = ["public", "dm", "silent"];
    const next = order[(order.indexOf(prefs[category]) + 1) % order.length]!;
    prefs[category] = next;
    await this.writeKv(`notif.prefs.${userId}`, JSON.stringify(prefs));
    return prefs;
  }

  // ── Senzu Streak Shields ─────────────────────────────────────────────

  async getSenzuCount(userId: string): Promise<number> {
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const lastMonthly = await this.readKv(`senzu.monthly.${userId}`);
    let count = Math.max(
      0,
      Number.parseInt((await this.readKv(`senzu.count.${userId}`)) ?? "0", 10) || 0,
    );
    if (lastMonthly !== monthKey) {
      const freeMonthly = await this.settings.getInt("daily.senzu_monthly_free", 1);
      if (freeMonthly > 0) {
        count += freeMonthly;
        await this.writeKv(`senzu.count.${userId}`, String(count));
      }
      await this.writeKv(`senzu.monthly.${userId}`, monthKey);
    }
    return count;
  }

  async addSenzu(userId: string, delta: number): Promise<number> {
    const cur = await this.getSenzuCount(userId);
    const next = Math.max(0, cur + Math.trunc(delta));
    await this.writeKv(`senzu.count.${userId}`, String(next));
    return next;
  }

  // ── Daily Quests (3 per day) ─────────────────────────────────────────

  async getDailyQuests(
    userId: string,
    nowMs = Date.now(),
  ): Promise<{
    dateKey: string;
    quests: Array<DailyQuestDef & { progress: number; done: boolean }>;
    allDone: boolean;
    bonusClaimed: boolean;
    bonusZeni: number;
  }> {
    const dateKey = todayDateKey(nowMs);
    const defs = dailyQuestsForDate(dateKey);
    const raw = await this.readKv(`quests.state.${userId}.${dateKey}`);
    let state: DailyQuestState = { dateKey, progress: {}, bonusClaimed: false };
    if (raw) {
      try {
        state = JSON.parse(raw) as DailyQuestState;
      } catch {}
    }

    const quests = defs.map((q) => {
      const progress = Math.min(q.target, state.progress[q.kind] ?? 0);
      return { ...q, progress, done: progress >= q.target };
    });
    const allDone = quests.every((q) => q.done);
    const bonusZeni = await this.settings.getInt("quests.daily_bonus_zeni", 1_500);

    return { dateKey, quests, allDone, bonusClaimed: state.bonusClaimed, bonusZeni };
  }

  async incrementQuest(
    userId: string,
    kind: DailyQuestKind,
    amount = 1,
    nowMs = Date.now(),
  ): Promise<void> {
    const dateKey = todayDateKey(nowMs);
    const key = `quests.state.${userId}.${dateKey}`;
    const raw = await this.readKv(key);
    let state: DailyQuestState = { dateKey, progress: {}, bonusClaimed: false };
    if (raw) {
      try {
        state = JSON.parse(raw) as DailyQuestState;
      } catch {}
    }
    state.progress[kind] = (state.progress[kind] ?? 0) + amount;
    await this.writeKv(key, JSON.stringify(state));
  }

  async claimDailyQuestBonus(
    userId: string,
    nowMs = Date.now(),
  ): Promise<{
    ok: boolean;
    reason?: string;
    zeniAwarded?: number;
    totalDaysCompleted?: number;
  }> {
    const info = await this.getDailyQuests(userId, nowMs);
    if (!info.allDone) return { ok: false, reason: "Complète d'abord les 3 quêtes du jour !" };
    if (info.bonusClaimed) return { ok: false, reason: "Bonus 3/3 déjà réclamé aujourd'hui." };

    const key = `quests.state.${userId}.${info.dateKey}`;
    const raw = await this.readKv(key);
    const state: DailyQuestState = raw
      ? (JSON.parse(raw) as DailyQuestState)
      : { dateKey: info.dateKey, progress: {}, bonusClaimed: false };
    state.bonusClaimed = true;
    await this.writeKv(key, JSON.stringify(state));

    const totalReward = info.bonusZeni + info.quests.reduce((acc, q) => acc + q.rewardZeni, 0);
    await this.eco.addZeni(userId, totalReward, { source: "daily" });

    const prevDays =
      Number.parseInt((await this.readKv(`stats.quests_days.${userId}`)) ?? "0", 10) || 0;
    const totalDaysCompleted = prevDays + 1;
    await this.writeKv(`stats.quests_days.${userId}`, String(totalDaysCompleted));

    return { ok: true, zeniAwarded: totalReward, totalDaysCompleted };
  }

  // ── Community Counters (+Ki & Capsules) ──────────────────────────────

  async getStat(userId: string, name: "capsules" | "ki_given" | "quests_days"): Promise<number> {
    return Number.parseInt((await this.readKv(`stats.${name}.${userId}`)) ?? "0", 10) || 0;
  }

  async incrementStat(userId: string, name: "capsules" | "ki_given"): Promise<number> {
    const next = (await this.getStat(userId, name)) + 1;
    await this.writeKv(`stats.${name}.${userId}`, String(next));
    return next;
  }

  async tryGiveKi(
    messageId: string,
    giverId: string,
    targetId: string,
  ): Promise<{
    ok: boolean;
    reason?: string;
    zeniReward?: number;
  }> {
    if (giverId === targetId)
      return { ok: false, reason: "Tu ne peux pas te féliciter toi-même !" };
    const clickKey = `${messageId}:${giverId}`;
    if (this.kiClicks.has(clickKey)) {
      return { ok: false, reason: "Tu as déjà envoyé ton Ki sur cette annonce !" };
    }
    if (this.kiClicks.size > 5_000) this.kiClicks.clear();
    this.kiClicks.add(clickKey);

    const zeniReward = await this.settings.getInt("notif.ki_button_zeni", 25);
    if (zeniReward > 0) {
      await this.eco.addZeni(targetId, zeniReward, { source: "other" });
    }
    await this.incrementStat(giverId, "ki_given");
    await this.incrementQuest(giverId, "ki_give", 1);
    return { ok: true, zeniReward };
  }

  // ── Interactive Capsule Corp Drops ───────────────────────────────────

  createCapsule(zeniAmount: number, maxClaimers = 3): ActiveCapsule {
    const now = Date.now();
    for (const [id, c] of this.capsules.entries()) {
      if (now - c.createdAt > 5 * 60_000) this.capsules.delete(id);
    }
    const dropId = `${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const cap: ActiveCapsule = { dropId, zeniAmount, maxClaimers, claimers: [], createdAt: now };
    this.capsules.set(dropId, cap);
    return cap;
  }

  async claimCapsule(
    dropId: string,
    userId: string,
  ): Promise<{
    ok: boolean;
    reason?: string;
    capsule?: ActiveCapsule;
    zeniAwarded?: number;
    wonSenzu?: boolean;
  }> {
    const cap = this.capsules.get(dropId);
    if (!cap) return { ok: false, reason: "Cette Capsule Corp a expiré." };
    if (cap.claimers.includes(userId)) {
      return { ok: false, reason: "Tu as déjà attrapé cette Capsule !" };
    }
    if (cap.claimers.length >= cap.maxClaimers) {
      return { ok: false, reason: "Trop tard, la Capsule est déjà vide !" };
    }
    cap.claimers.push(userId);

    const share = Math.max(25, Math.round(cap.zeniAmount / cap.maxClaimers));
    await this.eco.addZeni(userId, share, { source: "drop" });
    await this.incrementStat(userId, "capsules");
    await this.incrementQuest(userId, "capsule_catch", 1);

    const wonSenzu = Math.random() < 0.1;
    if (wonSenzu) await this.addSenzu(userId, 1);

    return { ok: true, capsule: cap, zeniAwarded: share, wonSenzu };
  }

  // ── Achievements with Rewards ────────────────────────────────────────

  async rewardForRarity(rarity: AchievementRarity, fallbackZeni: number): Promise<number> {
    const override = await this.settings.getInt(`ach.reward.${rarity}`, 0);
    return override > 0 ? override : fallbackZeni;
  }

  async grantAchievementWithReward(
    userId: string,
    code: string,
  ): Promise<AchievementUnlockResult | null> {
    const newlyGranted = await this.eco.grantAchievement(userId, code);
    if (!newlyGranted) return null;

    const def = findAchievementDef(code) ?? null;
    const rarity: AchievementRarity = def?.rarity ?? "rare";
    const defaultZeni = def?.zeniReward ?? RARITY_META[rarity].defaultZeni;
    const zeniAwarded = await this.rewardForRarity(rarity, defaultZeni);
    if (zeniAwarded > 0) {
      await this.eco.addZeni(userId, zeniAwarded, { source: "other" });
    }
    // Indicative rarity % baseline by tier
    const tierPct: Record<AchievementRarity, number> = {
      common: 45,
      rare: 18,
      epic: 6.5,
      legendary: 2.1,
      divine: 0.4,
    };
    return { code, def, rarity, zeniAwarded, holderPercent: tierPct[rarity] };
  }

  async evaluateAndGrantActivity(
    userId: string,
    metrics: UserActivityMetrics,
  ): Promise<AchievementUnlockResult[]> {
    const existingRows = await this.eco.listAchievements(userId);
    const unlockedSet = new Set(existingRows.map((r) => r.code));

    const candidates = evaluateActivityAchievements(metrics, unlockedSet);
    const results: AchievementUnlockResult[] = [];
    for (const def of candidates) {
      const granted = await this.grantAchievementWithReward(userId, def.code);
      if (granted) results.push(granted);
    }
    return results;
  }

  async getUserAchievementSummary(userId: string): Promise<{
    unlockedCodes: Set<string>;
    metrics: UserActivityMetrics;
    totalCatalog: number;
  }> {
    const [u, achRows, invRows, capsules, kiGiven, questsCompleted] = await Promise.all([
      this.levels.getUser(userId),
      this.eco.listAchievements(userId),
      this.eco.listInventory(userId),
      this.getStat(userId, "capsules"),
      this.getStat(userId, "ki_given"),
      this.getStat(userId, "quests_days"),
    ]);

    const rawVoiceSec =
      (u as { voiceSeconds?: number; voiceTime?: number } | null)?.voiceSeconds ??
      (u as { voiceTime?: number } | null)?.voiceTime ??
      0;

    return {
      unlockedCodes: new Set(achRows.map((r) => r.code)),
      metrics: {
        messageCount: u?.messageCount ?? 0,
        voiceMinutes: Math.round(rawVoiceSec / 60),
        level: u ? levelFromXp(u.xp) : 0,
        dailyStreak: u?.dailyStreak ?? 0,
        zeni: u?.zeni ?? 0,
        capsules,
        kiGiven,
        questsCompleted,
        shopOwned: invRows.length,
        booster: 0,
      },
      totalCatalog: ACHIEVEMENT_CATALOG.length,
    };
  }
}
