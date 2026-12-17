// SPDX-License-Identifier: Apache-2.0
/**
 * Saga/Arc visual ambience (Site <-> Discord Card sync) and pure-CSS Shōnen Jump
 * "Planche Manga" reading mode. Client-safe, zero hydration flash via ARC_THEME_BOOT.
 */

export type ArcThemeId = "default" | "namek" | "cell" | "beerus" | "top" | "planche";

export interface ArcThemeMeta {
  id: ArcThemeId;
  /** Primary accent hex (used for UI swatch and synced to Discord profile cards). */
  accent: string;
  /** Secondary aura hex (used for UI swatch ring and Discord profile card aura). */
  aura: string;
}

export const ARC_THEMES: readonly ArcThemeMeta[] = [
  { id: "default", accent: "#fe8648", aura: "#d3bf69" },
  { id: "namek", accent: "#2dd4bf", aura: "#10b981" },
  { id: "cell", accent: "#facc15", aura: "#f59e0b" },
  { id: "beerus", accent: "#c084fc", aura: "#a855f7" },
  { id: "top", accent: "#cbd5e1", aura: "#60a5fa" },
  { id: "planche", accent: "#e78220", aura: "#f5efe2" },
] as const;

const VALID_ARC_IDS = new Set<string>(ARC_THEMES.map((a) => a.id));

export const ARC_THEME_STORAGE_KEY = "shenron:arc-theme";
export const MANGA_PLANCHE_STORAGE_KEY = "shenron:manga-planche";
export const ARC_THEME_EVENT = "shenron:arc-theme-change";
export const MANGA_PLANCHE_EVENT = "shenron:manga-planche-change";

export function isArcThemeId(value: unknown): value is ArcThemeId {
  return typeof value === "string" && VALID_ARC_IDS.has(value);
}

/** Returns the accent hex for a synced non-default arc theme, or null for DBFR default. */
export function arcThemeCardAccent(arcTheme: string | null | undefined): string | null {
  if (!arcTheme || arcTheme === "default" || !isArcThemeId(arcTheme)) return null;
  return ARC_THEMES.find((a) => a.id === arcTheme)?.accent ?? null;
}

export function readArcTheme(): ArcThemeId {
  if (typeof window === "undefined") return "default";
  try {
    const raw = window.localStorage.getItem(ARC_THEME_STORAGE_KEY);
    if (isArcThemeId(raw)) return raw;
  } catch {
    /* private mode */
  }
  const attr = document.documentElement.dataset.arcTheme;
  return isArcThemeId(attr) ? attr : "default";
}

export function applyArcTheme(id: ArcThemeId): void {
  if (typeof window === "undefined") return;
  try {
    if (id === "default") {
      window.localStorage.removeItem(ARC_THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ARC_THEME_STORAGE_KEY, id);
    }
  } catch {
    /* ignore */
  }
  if (id === "default") {
    delete document.documentElement.dataset.arcTheme;
  } else {
    document.documentElement.dataset.arcTheme = id;
  }
  window.dispatchEvent(new CustomEvent(ARC_THEME_EVENT, { detail: id }));
}

export function subscribeArcTheme(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === ARC_THEME_STORAGE_KEY) listener();
  };
  window.addEventListener(ARC_THEME_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(ARC_THEME_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function readMangaPlanche(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(MANGA_PLANCHE_STORAGE_KEY);
    if (raw === "1" || raw === "true") return true;
    if (raw === "0" || raw === "false") return false;
  } catch {
    /* ignore */
  }
  return document.documentElement.dataset.mangaPlanche === "true";
}

export function applyMangaPlanche(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      window.localStorage.setItem(MANGA_PLANCHE_STORAGE_KEY, "1");
    } else {
      window.localStorage.removeItem(MANGA_PLANCHE_STORAGE_KEY);
    }
  } catch {
    /* ignore */
  }
  if (enabled) {
    document.documentElement.dataset.mangaPlanche = "true";
  } else {
    delete document.documentElement.dataset.mangaPlanche;
  }
  window.dispatchEvent(new CustomEvent(MANGA_PLANCHE_EVENT, { detail: enabled }));
}

export function subscribeMangaPlanche(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === MANGA_PLANCHE_STORAGE_KEY) listener();
  };
  window.addEventListener(MANGA_PLANCHE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(MANGA_PLANCHE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Inline boot snippet injected in `<head>` next to `EPISODE_THEME_BOOT` so
 * arc ambience and Planche Shōnen Jump mode apply before the first paint.
 */
export const ARC_THEME_BOOT = `(function(){try{var a=localStorage.getItem(${JSON.stringify(ARC_THEME_STORAGE_KEY)});if(a==="namek"||a==="cell"||a==="beerus"||a==="top"||a==="planche"){document.documentElement.dataset.arcTheme=a;}var m=localStorage.getItem(${JSON.stringify(MANGA_PLANCHE_STORAGE_KEY)});if(m==="1"||m==="true"){document.documentElement.dataset.mangaPlanche="true";}}catch(e){}})();`;
