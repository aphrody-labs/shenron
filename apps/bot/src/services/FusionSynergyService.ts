// SPDX-License-Identifier: Apache-2.0
import { singleton, inject } from "tsyringe";
import type { Client } from "discord.js";
import { EconomyService } from "~/services/EconomyService";
import { SettingsService } from "~/services/SettingsService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import {
  FUSION_ANNIVERSARIES,
  SENZU_FUSION_BOOST_DURATION_MS,
  SENZU_FUSION_BOOST_MAX_STACK_MS,
  SENZU_FUSION_BOOST_MULTIPLIER,
  SENZU_FUSION_BOOST_SYNERGY_PTS,
  SENZU_FUSION_GIFT_SYNERGY_PTS,
  fusionPairKey,
  isSenzuFusionBoostActive,
  isoWeekKey,
  resolveFusionRank,
  weeklyFusionQuestForWeek,
  type FusionCoopQuestKind,
  type FusionRankDef,
} from "~/lib/fusion-synergy";
import { todayDateKey } from "~/lib/daily-rewards";
import { formatZeni } from "@aphrody/shenron-config/zeni";

export interface FusionSynergyState {
  points: number;
  voiceDuoMinutes: number;
  comboDays: number;
  lastComboDate: string | null;
  dailyClaimedBy: Record<string, string>; // dateKey -> userId who claimed first
  claimedAnniversaries: number[];
  senzuBoostUntilMs?: number | null;
  senzuBoostTriggeredBy?: string | null;
  weeklyQuest: {
    weekKey: string;
    progress: number;
    claimed: boolean;
  };
}

const DEFAULT_STATE = (weekKey: string): FusionSynergyState => ({
  points: 0,
  voiceDuoMinutes: 0,
  comboDays: 0,
  lastComboDate: null,
  dailyClaimedBy: {},
  claimedAnniversaries: [],
  senzuBoostUntilMs: null,
  senzuBoostTriggeredBy: null,
  weeklyQuest: { weekKey, progress: 0, claimed: false },
});

@singleton()
export class FusionSynergyService {
  constructor(
    @inject(EconomyService) private eco: EconomyService,
    @inject(SettingsService) private settings: SettingsService,
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
    @inject(MessageTemplateService) private msg: MessageTemplateService,
  ) {}

  async getActivePartner(userId: string): Promise<{
    partnerId: string;
    pairKey: string;
    createdAtMs: number;
    daysTogether: number;
  } | null> {
    const all = await this.eco.listAllFusions();
    const row = all.find((f) => f.userA === userId || f.userB === userId);
    if (!row) return null;
    const partnerId = row.userA === userId ? row.userB : row.userA;
    const createdAtMs =
      typeof row.createdAt === "number" && row.createdAt > 0
        ? row.createdAt
        : Date.parse(String(row.createdAt ?? "")) || Date.now();
    const daysTogether = Math.max(1, Math.floor((Date.now() - createdAtMs) / 86_400_000));
    return {
      partnerId,
      pairKey: fusionPairKey(row.userA, row.userB),
      createdAtMs,
      daysTogether,
    };
  }

  async getState(pairKey: string, nowMs = Date.now()): Promise<FusionSynergyState> {
    const weekKey = isoWeekKey(nowMs);
    const raw = await this.settings.getRaw(`fusion.synergy.${pairKey}`);
    if (!raw) return DEFAULT_STATE(weekKey);
    try {
      const parsed = JSON.parse(raw) as Partial<FusionSynergyState>;
      const wq =
        parsed.weeklyQuest && parsed.weeklyQuest.weekKey === weekKey
          ? parsed.weeklyQuest
          : { weekKey, progress: 0, claimed: false };
      return {
        points: Number(parsed.points ?? 0) || 0,
        voiceDuoMinutes: Number(parsed.voiceDuoMinutes ?? 0) || 0,
        comboDays: Number(parsed.comboDays ?? 0) || 0,
        lastComboDate: parsed.lastComboDate ?? null,
        dailyClaimedBy: parsed.dailyClaimedBy ?? {},
        claimedAnniversaries: Array.isArray(parsed.claimedAnniversaries)
          ? parsed.claimedAnniversaries
          : [],
        senzuBoostUntilMs:
          typeof parsed.senzuBoostUntilMs === "number" && Number.isFinite(parsed.senzuBoostUntilMs)
            ? parsed.senzuBoostUntilMs
            : null,
        senzuBoostTriggeredBy:
          typeof parsed.senzuBoostTriggeredBy === "string" ? parsed.senzuBoostTriggeredBy : null,
        weeklyQuest: wq,
      };
    } catch {
      return DEFAULT_STATE(weekKey);
    }
  }

  private async saveState(pairKey: string, state: FusionSynergyState): Promise<void> {
    await this.settings.set(`fusion.synergy.${pairKey}`, JSON.stringify(state));
  }

  async addSynergyPoints(
    userA: string,
    userB: string,
    delta: number,
    client?: Client,
  ): Promise<{ state: FusionSynergyState; rankedUpTo: FusionRankDef | null }> {
    const pairKey = fusionPairKey(userA, userB);
    const state = await this.getState(pairKey);
    const before = resolveFusionRank(state.points).current;
    state.points = Math.max(0, state.points + Math.trunc(delta));
    const after = resolveFusionRank(state.points).current;
    await this.saveState(pairKey, state);

    let rankedUpTo: FusionRankDef | null = null;
    if (after.rank > before.rank) {
      rankedUpTo = after;
      if (after.senzuReward > 0) {
        await Promise.all([
          this.rewards.addSenzu(userA, after.senzuReward),
          this.rewards.addSenzu(userB, after.senzuReward),
        ]);
      }
      if (client) {
        await this.msg.publish(
          "fusion_rank_up",
          {
            duo: `<@${userA}> & <@${userB}>`,
            rank: after.rank,
            rankName: `${after.emoji} ${after.name}`,
            sharePct: Math.round(after.shareRatio * 100),
          },
          client,
        );
      }
    }
    return { state, rankedUpTo };
  }

  async recordCoopProgress(
    userId: string,
    kind: FusionCoopQuestKind,
    amount = 1,
    client?: Client,
  ): Promise<void> {
    const duo = await this.getActivePartner(userId);
    if (!duo) return;
    const now = Date.now();
    const weekKey = isoWeekKey(now);
    const quest = weeklyFusionQuestForWeek(weekKey);
    const state = await this.getState(duo.pairKey, now);

    if (kind === "voice_min") {
      state.voiceDuoMinutes += amount;
    }
    if (quest.kind === kind && !state.weeklyQuest.claimed) {
      state.weeklyQuest.progress = Math.min(quest.target, state.weeklyQuest.progress + amount);
    }
    await this.saveState(duo.pairKey, state);

    const pts = kind === "voice_min" ? amount * 3 : kind === "messages" ? amount : amount * 15;
    if (pts > 0) {
      await this.addSynergyPoints(userId, duo.partnerId, pts, client);
    }
  }

  async claimWeeklyCoopQuest(
    userId: string,
    client?: Client,
  ): Promise<{
    ok: boolean;
    reason?: string;
    zeniEach?: number;
    synergyPoints?: number;
  }> {
    const duo = await this.getActivePartner(userId);
    if (!duo) return { ok: false, reason: "Tu n'es pas actuellement fusionné." };

    const now = Date.now();
    const weekKey = isoWeekKey(now);
    const quest = weeklyFusionQuestForWeek(weekKey);
    const state = await this.getState(duo.pairKey, now);

    if (state.weeklyQuest.claimed) {
      return { ok: false, reason: "La quête coopérative de cette semaine a déjà été réclamée !" };
    }
    if (state.weeklyQuest.progress < quest.target) {
      return {
        ok: false,
        reason: `Progression insuffisante (${state.weeklyQuest.progress}/${quest.target}).`,
      };
    }

    state.weeklyQuest.claimed = true;
    await this.saveState(duo.pairKey, state);

    const zeniEach =
      (await this.settings.getInt("fusion.coop_bonus_zeni", 0)) || quest.rewardZeniEach;
    await Promise.all([
      this.eco.addZeni(userId, zeniEach, { source: "daily" }),
      this.eco.addZeni(duo.partnerId, zeniEach, { source: "daily" }),
      this.rewards.addSenzu(userId, 1),
      this.rewards.addSenzu(duo.partnerId, 1),
    ]);
    await this.addSynergyPoints(userId, duo.partnerId, quest.synergyPoints, client);

    return { ok: true, zeniEach, synergyPoints: quest.synergyPoints };
  }

  /** Called whenever a fused member claims their /daily. Triggers Duo Combo if partner also claimed today! */
  async recordDailyClaimForDuo(
    userId: string,
    baseDailyZeni: number,
    client?: Client,
  ): Promise<{ comboTriggered: boolean; comboDays: number; bonusEach: number }> {
    const duo = await this.getActivePartner(userId);
    if (!duo) return { comboTriggered: false, comboDays: 0, bonusEach: 0 };

    const now = Date.now();
    const today = todayDateKey(now);
    const state = await this.getState(duo.pairKey, now);

    // Also check Fusion Anniversaries (7, 30, 100, 365 days)
    for (const ann of FUSION_ANNIVERSARIES) {
      if (duo.daysTogether >= ann.days && !state.claimedAnniversaries.includes(ann.days)) {
        state.claimedAnniversaries.push(ann.days);
        await Promise.all([
          this.eco.addZeni(userId, ann.bonusZeni, { source: "daily" }),
          this.eco.addZeni(duo.partnerId, ann.bonusZeni, { source: "daily" }),
          this.rewards.addSenzu(userId, ann.senzuBonus),
          this.rewards.addSenzu(duo.partnerId, ann.senzuBonus),
        ]);
        if (client) {
          await this.msg.publish(
            "fusion_anniversary",
            {
              duo: `<@${userId}> & <@${duo.partnerId}>`,
              label: ann.label,
              zeni: formatZeni(ann.bonusZeni, "fr"),
              senzu: ann.senzuBonus,
            },
            client,
          );
        }
      }
    }

    const firstClaimer = state.dailyClaimedBy[today];
    if (!firstClaimer) {
      // Trim old keys, store today's first claimer
      state.dailyClaimedBy = { [today]: userId };
      await this.saveState(duo.pairKey, state);
      return { comboTriggered: false, comboDays: state.comboDays, bonusEach: 0 };
    }

    if (firstClaimer === userId || state.lastComboDate === today) {
      await this.saveState(duo.pairKey, state);
      return { comboTriggered: false, comboDays: state.comboDays, bonusEach: 0 };
    }

    // BOTH partners claimed /daily today -> DUO COMBO!
    const yesterdayKey = todayDateKey(now - 86_400_000);
    const nextComboDays = state.lastComboDate === yesterdayKey ? state.comboDays + 1 : 1;
    state.comboDays = nextComboDays;
    state.lastComboDate = today;
    await this.saveState(duo.pairKey, state);

    const pct = await this.settings.getInt("fusion.daily_combo_bonus_pct", 30);
    const bonusEach = Math.max(50, Math.round((baseDailyZeni * pct) / 100));
    await Promise.all([
      this.eco.addZeni(userId, bonusEach, { source: "daily" }),
      this.eco.addZeni(duo.partnerId, bonusEach, { source: "daily" }),
    ]);

    // 7-day Duo Combo streak -> Golden Fusion Capsule (+1 Senzu each!)
    if (nextComboDays % 7 === 0) {
      await Promise.all([
        this.rewards.addSenzu(userId, 1),
        this.rewards.addSenzu(duo.partnerId, 1),
      ]);
    }
    await this.addSynergyPoints(userId, duo.partnerId, 100, client);

    if (client) {
      await this.msg.publish(
        "fusion_combo_daily",
        {
          duo: `<@${userId}> & <@${duo.partnerId}>`,
          comboDays: nextComboDays,
          zeni: formatZeni(bonusEach, "fr"),
        },
        client,
      );
    }

    return { comboTriggered: true, comboDays: nextComboDays, bonusEach };
  }

  /** Allows a partner to share 1 Senzu shield to save the other's streak (+50 synergy pts). */
  async lendSenzuToPartner(
    giverId: string,
    client?: Client,
  ): Promise<{ ok: boolean; reason?: string; partnerId?: string; synergyPoints?: number }> {
    const shareEnabled = await this.settings.getBool("fusion.senzu_share_enabled", true);
    if (!shareEnabled) return { ok: false, reason: "Le partage de Senzu est désactivé." };
    const duo = await this.getActivePartner(giverId);
    if (!duo) return { ok: false, reason: "Tu n'es pas actuellement fusionné." };
    const count = await this.rewards.getSenzuCount(giverId);
    if (count < 1) return { ok: false, reason: "Tu n'as aucun Haricot Senzu à offrir !" };
    await this.rewards.addSenzu(giverId, -1);
    await this.rewards.addSenzu(duo.partnerId, 1);
    await this.addSynergyPoints(giverId, duo.partnerId, SENZU_FUSION_GIFT_SYNERGY_PTS, client);
    return { ok: true, partnerId: duo.partnerId, synergyPoints: SENZU_FUSION_GIFT_SYNERGY_PTS };
  }

  /**
   * Consumes 1 Senzu to unleash an Éveil Senzu de Fusion for BOTH partners:
   * - ×1.5 XP (written + voice) for +2 h (stackable up to 6 h max),
   * - +150 Fusion Synergy points immediately.
   */
  async activateSenzuFusionBoost(
    userId: string,
    client?: Client,
  ): Promise<{
    ok: boolean;
    reason?: string;
    partnerId?: string;
    boostUntilMs?: number;
    synergyPoints?: number;
    rankedUpTo?: FusionRankDef | null;
  }> {
    const duo = await this.getActivePartner(userId);
    if (!duo) return { ok: false, reason: "Tu n'es pas actuellement fusionné." };
    const count = await this.rewards.getSenzuCount(userId);
    if (count < 1) {
      return {
        ok: false,
        reason:
          "Tu n'as aucun Haricot Senzu en réserve (gagne-en via `/daily`, `/quetes` ou les Capsules Corp).",
      };
    }

    const now = Date.now();
    const state = await this.getState(duo.pairKey, now);
    const maxUntil = now + SENZU_FUSION_BOOST_MAX_STACK_MS;
    if (state.senzuBoostUntilMs && state.senzuBoostUntilMs >= maxUntil - 60_000) {
      return {
        ok: false,
        reason: "L'Éveil Senzu de votre Fusion est déjà au plafond maximal de **6 heures** !",
      };
    }

    await this.rewards.addSenzu(userId, -1);
    const baseStart = isSenzuFusionBoostActive(state.senzuBoostUntilMs, now)
      ? state.senzuBoostUntilMs!
      : now;
    const boostUntilMs = Math.min(maxUntil, baseStart + SENZU_FUSION_BOOST_DURATION_MS);
    state.senzuBoostUntilMs = boostUntilMs;
    state.senzuBoostTriggeredBy = userId;
    await this.saveState(duo.pairKey, state);

    const { rankedUpTo } = await this.addSynergyPoints(
      userId,
      duo.partnerId,
      SENZU_FUSION_BOOST_SYNERGY_PTS,
      client,
    );

    return {
      ok: true,
      partnerId: duo.partnerId,
      boostUntilMs,
      synergyPoints: SENZU_FUSION_BOOST_SYNERGY_PTS,
      rankedUpTo,
    };
  }

  /** Returns the active Éveil Senzu de Fusion XP multiplier (1.5 when active, 1 otherwise). */
  async getActiveSenzuBoost(
    userId: string,
    nowMs = Date.now(),
  ): Promise<{ active: boolean; multiplier: number; untilMs: number | null }> {
    const duo = await this.getActivePartner(userId);
    if (!duo) return { active: false, multiplier: 1, untilMs: null };
    const state = await this.getState(duo.pairKey, nowMs);
    if (isSenzuFusionBoostActive(state.senzuBoostUntilMs, nowMs)) {
      return {
        active: true,
        multiplier: SENZU_FUSION_BOOST_MULTIPLIER,
        untilMs: state.senzuBoostUntilMs!,
      };
    }
    return { active: false, multiplier: 1, untilMs: null };
  }

  /**
   * Automatic mutual streak rescue: if a fused member has 0 Senzu left when claiming /daily
   * after a missed day, borrows 1 Senzu from their Fusion partner so their streak and Duo Combo survive.
   */
  async rescueDailyStreakWithPartnerSenzu(
    userId: string,
    client?: Client,
  ): Promise<{ rescued: boolean; partnerId?: string }> {
    const shareEnabled = await this.settings.getBool("fusion.senzu_share_enabled", true);
    if (!shareEnabled) return { rescued: false };
    const duo = await this.getActivePartner(userId);
    if (!duo) return { rescued: false };
    const partnerSenzu = await this.rewards.getSenzuCount(duo.partnerId);
    if (partnerSenzu < 1) return { rescued: false };
    await this.rewards.addSenzu(duo.partnerId, -1);
    await this.addSynergyPoints(userId, duo.partnerId, SENZU_FUSION_GIFT_SYNERGY_PTS, client);
    return { rescued: true, partnerId: duo.partnerId };
  }

  async getSenzuCount(userId: string): Promise<number> {
    return this.rewards.getSenzuCount(userId);
  }

  async topFusions(limit = 10): Promise<
    Array<{
      user1Id: string;
      user2Id: string;
      points: number;
      rank: FusionRankDef;
      daysTogether: number;
      comboDays: number;
    }>
  > {
    const all = await this.eco.listAllFusions();
    const rows = await Promise.all(
      all.map(async (f) => {
        const pairKey = fusionPairKey(f.userA, f.userB);
        const st = await this.getState(pairKey);
        const createdAtMs =
          typeof f.createdAt === "number" && f.createdAt > 0
            ? f.createdAt
            : Date.parse(String(f.createdAt ?? "")) || Date.now();
        return {
          user1Id: f.userA,
          user2Id: f.userB,
          points: st.points,
          rank: resolveFusionRank(st.points).current,
          daysTogether: Math.max(1, Math.floor((Date.now() - createdAtMs) / 86_400_000)),
          comboDays: st.comboDays,
        };
      }),
    );
    return rows
      .sort((a, b) => b.points - a.points || b.daysTogether - a.daysTogether)
      .slice(0, limit);
  }
}
