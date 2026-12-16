// SPDX-License-Identifier: Apache-2.0
import { singleton, inject } from "tsyringe";
import { SettingsService } from "~/services/SettingsService";
import { RACE_IDS, type RaceId } from "@aphrody/shenron-config/races";
import { isoWeekKey } from "~/lib/fusion-synergy";
import {
  rankRaceWarFactions,
  type RaceWarFactionEntry,
  type RaceWarState,
} from "~/lib/budokai-combat";

const KEY_RACEWAR = "engage.racewar.state";
const KEY_DUEL_ELO = "engage.duel.elo";

export interface DuelEloEntry {
  userId: string;
  username: string;
  elo: number;
  wins: number;
  losses: number;
}

function emptyFactions(): Record<RaceId, RaceWarFactionEntry> {
  const out = {} as Record<RaceId, RaceWarFactionEntry>;
  for (const r of RACE_IDS) out[r] = { race: r, rawPoints: 0, activeUserIds: [] };
  return out;
}

@singleton()
export class RaceWarService {
  constructor(@inject(SettingsService) private settings: SettingsService) {}

  async getState(nowMs = Date.now()): Promise<RaceWarState> {
    const wk = isoWeekKey(nowMs);
    const raw = await this.settings.getRaw(KEY_RACEWAR);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as RaceWarState;
        if (parsed.weekKey === wk) {
          return { ...parsed, factions: { ...emptyFactions(), ...parsed.factions } };
        }
        // Week rolled over -> crown winner of the previous week!
        const ranked = rankRaceWarFactions(parsed);
        const winner =
          ranked[0] && ranked[0].normalizedScore > 0 ? ranked[0].race : parsed.championRace;
        const fresh: RaceWarState = {
          weekKey: wk,
          factions: emptyFactions(),
          championRace: winner ?? null,
          championWeekKey: parsed.weekKey,
        };
        await this.settings.set(KEY_RACEWAR, JSON.stringify(fresh));
        return fresh;
      } catch {}
    }
    const init: RaceWarState = {
      weekKey: wk,
      factions: emptyFactions(),
      championRace: null,
      championWeekKey: null,
    };
    await this.settings.set(KEY_RACEWAR, JSON.stringify(init));
    return init;
  }

  async addRacePoints(
    race: RaceId | null | undefined,
    userId: string,
    points: number,
    nowMs = Date.now(),
  ): Promise<void> {
    if (!race || !RACE_IDS.includes(race) || points <= 0) return;
    const state = await this.getState(nowMs);
    const faction = state.factions[race] ?? { race, rawPoints: 0, activeUserIds: [] };
    faction.rawPoints += Math.round(points);
    if (!faction.activeUserIds.includes(userId) && faction.activeUserIds.length < 500) {
      faction.activeUserIds.push(userId);
    }
    state.factions[race] = faction;
    await this.settings.set(KEY_RACEWAR, JSON.stringify(state));
  }

  async isChampionRace(race: string | null | undefined): Promise<boolean> {
    if (!race) return false;
    const state = await this.getState();
    return state.championRace === race;
  }

  // ─── Budokai Duel ELO Ranking ───────────────────────────────────────────

  async getDuelLeaderboard(limit = 10): Promise<DuelEloEntry[]> {
    const map = await this.readEloMap();
    return Object.values(map)
      .toSorted((a, b) => b.elo - a.elo || b.wins - a.wins)
      .slice(0, limit);
  }

  async recordDuelResult(
    winner: { id: string; name: string },
    loser: { id: string; name: string },
  ): Promise<{ winnerElo: number; loserElo: number; delta: number }> {
    const map = await this.readEloMap();
    const w = map[winner.id] ?? {
      userId: winner.id,
      username: winner.name,
      elo: 1000,
      wins: 0,
      losses: 0,
    };
    const l = map[loser.id] ?? {
      userId: loser.id,
      username: loser.name,
      elo: 1000,
      wins: 0,
      losses: 0,
    };
    w.username = winner.name;
    l.username = loser.name;

    const expected = 1 / (1 + Math.pow(10, (l.elo - w.elo) / 400));
    const delta = Math.max(8, Math.round(32 * (1 - expected)));
    w.elo += delta;
    w.wins += 1;
    l.elo = Math.max(600, l.elo - delta);
    l.losses += 1;
    map[winner.id] = w;
    map[loser.id] = l;
    await this.settings.set(KEY_DUEL_ELO, JSON.stringify(map));
    return { winnerElo: w.elo, loserElo: l.elo, delta };
  }

  private async readEloMap(): Promise<Record<string, DuelEloEntry>> {
    const raw = await this.settings.getRaw(KEY_DUEL_ELO);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, DuelEloEntry>;
    } catch {
      return {};
    }
  }
}
