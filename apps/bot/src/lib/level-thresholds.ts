/**
 * Editable level curve loaded from the backend API (Rust `shenron-api`).
 *
 * Active thresholds live in `xp.ts` (`ACTIVE_THRESHOLDS`, read synchronously on
 * hot paths). Hydrated at boot from `BackendClient`; falls back to the built-in
 * `LEVEL_THRESHOLDS` when the backend is unavailable.
 */
import type { BackendClient } from "./backend-client";
import { getLevelThresholds, type LevelThreshold, setLevelThresholds } from "./xp";

/** Hydrates the active level curve from the backend API. */
export async function loadLevelThresholds(backend: BackendClient): Promise<void> {
  try {
    const rows = await backend.xp.getThresholds();
    if (Array.isArray(rows) && rows.length > 0) {
      setLevelThresholds(rows as unknown as LevelThreshold[]);
    }
  } catch {
    // Backend unavailable or empty override -> keep default thresholds.
  }
}

/** Persists and applies a new level curve through the backend API. */
export async function saveLevelThresholds(
  backend: BackendClient,
  rows: LevelThreshold[],
): Promise<LevelThreshold[]> {
  setLevelThresholds(rows);
  const active = [...getLevelThresholds()];
  await backend.xp.saveThresholds(active as unknown as Array<{ level: number; xp: number }>);
  return active;
}
