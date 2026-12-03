"use client";
import { useTranslations } from "next-intl";
import { useEffect, useId, useSyncExternalStore } from "react";
import { MaterialSymbol } from "@aphrody/shenron-ui/icones";
import {
  EPISODE_THEME_KEY,
  applyEpisodeTheme,
  resolveEpisodeTheme,
  type EpisodeTheme,
} from "@/lib/episode-theme";

function themeSnapshot() {
  return resolveEpisodeTheme(document.documentElement.dataset.episodeTheme);
}
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-episode-theme"],
  });
  const sync = (event: StorageEvent) => {
    if (event.key === EPISODE_THEME_KEY) applyEpisodeTheme(resolveEpisodeTheme(event.newValue));
  };
  window.addEventListener("storage", sync);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", sync);
  };
}
const serverTheme = (): EpisodeTheme => "neutral";

export function EpisodeThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const selectId = useId();
  const t = useTranslations("videoUi");
  const theme = useSyncExternalStore(subscribeTheme, themeSnapshot, serverTheme);
  useEffect(() => {
    applyEpisodeTheme(theme);
  }, [theme]);
  return (
    <label
      className={`shenron-theme-choice ${compact ? "is-compact" : ""}`}
      title={t("themeChoice")}
    >
      <MaterialSymbol name={theme !== "goku" ? "dark_mode" : "light_mode"} size={22} />
      <span className="sr-only">{t("themeChoice")}</span>
      <select
        id={selectId}
        name="episode-theme"
        aria-label={t("themeChoice")}
        value={theme}
        onChange={(event) => {
          const next = resolveEpisodeTheme(event.target.value);
          applyEpisodeTheme(next);
          try {
            localStorage.setItem(EPISODE_THEME_KEY, next);
          } catch {
            /* Session preference remains usable. */
          }
        }}
      >
        <option value="neutral">{t("themeNeutral")}</option>
        <option value="beerus">{t("themeBeerus")}</option>
        <option value="goku">{t("themeGoku")}</option>
      </select>
    </label>
  );
}
