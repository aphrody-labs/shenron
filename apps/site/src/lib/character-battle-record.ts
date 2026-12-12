import { normalizeSearchText } from "@/lib/tierlist-filter";

export interface CharacterBattleRecord {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winRatePct: number | null;
}

const DRAW_RE =
  /\b(match nul|nul|egalite|interrompu|indetermine|sans vainqueur|inacheve|draw|none|aucun|fuite)\b/;

/**
 * Calcule le palmarès martial (victoires, défaites, nuls/interrompus, taux de
 * victoire) d'un personnage à partir de ses combats répertoriés.
 */
export function computeBattleRecord(
  characterName: string,
  battles: ReadonlyArray<{ winnerName?: string | null }>,
): CharacterBattleRecord {
  const total = battles.length;
  if (total === 0) {
    return { total: 0, wins: 0, losses: 0, draws: 0, winRatePct: null };
  }

  const nameNorm = normalizeSearchText(characterName)
    .replace(/\s*\([^)]*\)\s*/g, "")
    .trim();
  const tokens = nameNorm.split(/\s+/).filter((t) => t.length >= 3 && t !== "son");
  const primaryToken = tokens[tokens.length - 1] ?? nameNorm;

  let wins = 0;
  let losses = 0;
  let draws = 0;

  for (const b of battles) {
    const w = normalizeSearchText(b.winnerName ?? "");
    if (!w || DRAW_RE.test(w)) {
      draws += 1;
      continue;
    }
    if (
      (nameNorm && w.includes(nameNorm)) ||
      (primaryToken && primaryToken.length >= 3 && w.includes(primaryToken))
    ) {
      wins += 1;
    } else {
      losses += 1;
    }
  }

  const decided = wins + losses;
  const winRatePct = decided > 0 ? Math.round((wins / decided) * 100) : null;
  return { total, wins, losses, draws, winRatePct };
}
