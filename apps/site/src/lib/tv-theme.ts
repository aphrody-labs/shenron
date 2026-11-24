// SPDX-License-Identifier: Apache-2.0
"use client";

export const TV_THEME_STORAGE_KEY = "shenron:tv:theme";
export const TV_THEME_EVENT = "shenron:tv-theme-change";

export type TvThemeMode = "neutral" | "goku" | "beerus";

export interface TvThemeConfig {
  mode: TvThemeMode;
  label: string;
  bg: string;
  surface: string;
  elevated: string;
  border: string;
  accent: string;
  secondary: string;
  aura: string;
  dot: string;
}

export const TV_THEME_CONFIG: Record<TvThemeMode, TvThemeConfig> = {
  neutral: {
    mode: "neutral",
    label: "Neutre",
    bg: "#121317",
    surface: "#18191D",
    elevated: "#212226",
    border: "rgba(255, 255, 255, 0.10)",
    accent: "#EDC760",
    secondary: "#7DB3F0",
    aura: "radial-gradient(65% 42% at 50% 0%, rgba(237, 199, 96, 0.09), transparent 72%)",
    dot: "#F8F9FC",
  },
  goku: {
    mode: "goku",
    label: "Goku SSG",
    bg: "#120906",
    surface: "#1C100B",
    elevated: "#281710",
    border: "rgba(255, 122, 26, 0.22)",
    accent: "#FF7A1A",
    secondary: "#FFD147",
    aura: "radial-gradient(65% 45% at 50% 0%, rgba(255, 122, 26, 0.24), rgba(255, 46, 77, 0.10) 45%, transparent 75%)",
    dot: "#FF7A1A",
  },
  beerus: {
    mode: "beerus",
    label: "Beerus",
    bg: "#0B0714",
    surface: "#130D22",
    elevated: "#1D1533",
    border: "rgba(200, 75, 255, 0.24)",
    accent: "#C84BFF",
    secondary: "#38C6FF",
    aura: "radial-gradient(65% 45% at 50% 0%, rgba(200, 75, 255, 0.24), rgba(56, 198, 255, 0.10) 45%, transparent 75%)",
    dot: "#C84BFF",
  },
};

export function parseTvTheme(raw: string | null | undefined): TvThemeMode {
  if (raw === "goku" || raw === "beerus" || raw === "neutral") return raw;
  return "neutral";
}

export function readStoredTvTheme(): TvThemeMode {
  if (typeof window === "undefined") return "neutral";
  try {
    return parseTvTheme(window.localStorage.getItem(TV_THEME_STORAGE_KEY));
  } catch {
    return "neutral";
  }
}

export function writeStoredTvTheme(mode: TvThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TV_THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore restricted storage contexts.
  }
  document.documentElement.dataset.shenronTheme = mode;
  window.dispatchEvent(new CustomEvent<TvThemeMode>(TV_THEME_EVENT, { detail: mode }));
}

export function subscribeTvTheme(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onCustom = () => onChange();
  const onStorage = (event: StorageEvent) => {
    if (event.key === TV_THEME_STORAGE_KEY) {
      onChange();
    }
  };
  window.addEventListener(TV_THEME_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(TV_THEME_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}

export const serverTvTheme = (): TvThemeMode => "neutral";
