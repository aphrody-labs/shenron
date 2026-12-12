import type { TierlistItem, TierlistTier } from "@/db/schema";

export interface ConsensusEntry {
  id: string;
  label: string;
  image: string | null;
  score: number;
  votes: number;
  sPercent: number;
}

export interface TierlistConsensusResult {
  tiers: TierlistTier[];
  totalLists: number;
  totalVotes: number;
  topFavorites: ConsensusEntry[];
}

const CONSENSUS_BANDS = [
  { id: "consensus-s", label: "S", color: "#ff5252", min: 0.8 },
  { id: "consensus-a", label: "A", color: "#ff9800", min: 0.6 },
  { id: "consensus-b", label: "B", color: "#ffd54f", min: 0.4 },
  { id: "consensus-c", label: "C", color: "#66bb6a", min: 0.2 },
  { id: "consensus-d", label: "D", color: "#42a5f5", min: -1 },
] as const;

/**
 * Calcule le classement agrégé (« Consensus DBFR ») à partir d'un ensemble de
 * tierlists publiées. Chaque rang est normalisé dans `[0, 1]` (premier tier = 1,
 * dernier tier = 0) afin de rester juste même quand une tierlist a 4, 5 ou 8 tiers.
 */
export function computeTierlistConsensus(
  lists: ReadonlyArray<{ tiers: TierlistTier[] }>,
): TierlistConsensusResult {
  const stats = new Map<
    string,
    { label: string; image: string | null; scoreSum: number; votes: number; sVotes: number }
  >();
  let totalVotes = 0;

  for (const list of lists) {
    const nonEmptyCount = list.tiers.length;
    if (nonEmptyCount === 0) continue;
    const denom = Math.max(1, nonEmptyCount - 1);
    const seenInList = new Set<string>();

    list.tiers.forEach((tier, idx) => {
      const normalized = nonEmptyCount === 1 ? 1 : (nonEmptyCount - 1 - idx) / denom;
      for (const item of tier.items) {
        if (!item?.id || seenInList.has(item.id)) continue;
        seenInList.add(item.id);
        totalVotes++;
        const cur = stats.get(item.id);
        if (cur) {
          cur.scoreSum += normalized;
          cur.votes += 1;
          if (idx === 0) cur.sVotes += 1;
          if (!cur.image && item.image) cur.image = item.image;
        } else {
          stats.set(item.id, {
            label: item.label,
            image: item.image ?? null,
            scoreSum: normalized,
            votes: 1,
            sVotes: idx === 0 ? 1 : 0,
          });
        }
      }
    });
  }

  const entries: ConsensusEntry[] = [...stats.entries()]
    .map(([id, s]) => ({
      id,
      label: s.label,
      image: s.image,
      score: s.scoreSum / s.votes,
      votes: s.votes,
      sPercent: Math.round((s.sVotes / s.votes) * 100),
    }))
    .toSorted(
      (a, b) => b.score - a.score || b.votes - a.votes || a.label.localeCompare(b.label, "fr"),
    );

  const tiers: TierlistTier[] = CONSENSUS_BANDS.map((band) => ({
    id: band.id,
    label: band.label,
    color: band.color,
    items: [],
  }));

  for (const entry of entries) {
    const bandIdx = CONSENSUS_BANDS.findIndex((b) => entry.score >= b.min);
    const target = tiers[bandIdx >= 0 ? bandIdx : tiers.length - 1];
    const item: TierlistItem = {
      id: entry.id,
      label: `${entry.label} (${entry.votes})`,
      image: entry.image,
    };
    target.items.push(item);
  }

  return {
    tiers,
    totalLists: lists.length,
    totalVotes,
    topFavorites: entries.slice(0, 6),
  };
}
