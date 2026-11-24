// SPDX-License-Identifier: Apache-2.0
"use client";

import {
  TV_THEME_EVENT,
  TV_THEME_STORAGE_KEY,
  parseTvTheme,
  type TvThemeMode,
} from "@aphrody/shenron-config/tv-theme";

export {
  TV_THEME_CONFIG,
  TV_THEME_EVENT,
  TV_THEME_STORAGE_KEY,
  parseTvTheme,
  type TvThemeConfig,
  type TvThemeMode,
} from "@aphrody/shenron-config/tv-theme";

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
