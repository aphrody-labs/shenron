/* oxlint-disable react/set-state-in-effect -- behavior-preserving legacy pattern, reviewed */
"use client";

import { ArrowLeft, Monitor, Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useLayoutEffect } from "react";
import { useLocale, useTranslations } from "use-intl";

import { PipelinePreferences } from "./PipelinePreferences";
import { PreferencePage, PreferenceRow, PreferenceSection } from "./PreferenceFields";
import { ProviderPreferences } from "./ProviderPreferences";
import { TranslationPreferences } from "./TranslationPreferences";
import { TypesettingPreferences } from "./TypesettingPreferences";
import { refreshPreferences, refreshTranslationModels, savePreferences } from "../../lib/backend";
import { useHostLocales } from "../../lib/host-locale";
import { receivePreferences, useKoharuStore, type ShortcutAction } from "../../lib/store";
import { settingsTabs, type SettingsTab } from "../../navigation";
import {
  type PipelineConfig,
  type Preferences,
  type ProviderPreferences as ProviderSettings,
  type TypesettingConfig,
} from "@aphrody/shenron-koharu/protocol";
import { Button } from "../../../components/button";
import { Input } from "../../../components/input";
import { ScrollArea } from "../../internal/components/scroll-area";
import {
  Select,
  SelectPopup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/select";

export function SettingsPage() {
  const t = useTranslations("koharu");
  const open = useKoharuStore((state) => state.settingsOpen);
  const setOpen = useKoharuStore((state) => state.setSettingsOpen);
  const preferences = useKoharuStore((state) => state.preferences);
  const translationModels = useKoharuStore((state) => state.translationModels);
  const [tab, setTab] = useState<SettingsTab>("appearance");
  const [pipeline, setPipeline] = useState<PipelineConfig | null>(preferences?.pipeline ?? null);
  const [providers, setProviders] = useState<ProviderSettings | null>(
    preferences?.providers ?? null,
  );
  const [typesetting, setTypesetting] = useState<TypesettingConfig | null>(
    preferences?.typesetting ?? null,
  );
  const translation = pipeline?.translation ?? null;
  const lastSaved = useRef<string | null>(null);
  const lastSavedProviders = useRef<string | null>(null);
  const saveGeneration = useRef(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const lastPending = useRef<{ serialized: string; promise: Promise<Preferences> } | null>(null);
  const currentDraft = useRef<string | null>(null);
  useLayoutEffect(() => {
    currentDraft.current =
      pipeline && providers && typesetting
        ? JSON.stringify([pipeline, providers, typesetting])
        : null;
  });

  const saveDraft = useCallback(
    async (
      pipelineConfig: PipelineConfig,
      providerSettings: ProviderSettings,
      typesettingConfig: TypesettingConfig,
    ) => {
      const serialized = JSON.stringify([pipelineConfig, providerSettings, typesettingConfig]);
      if (serialized === lastSaved.current) {
        const pending = lastPending.current;
        if (pending?.serialized === serialized) await pending.promise;
        return;
      }
      lastSaved.current = serialized;
      const serializedProviders = JSON.stringify(providerSettings);
      const providersChanged = serializedProviders !== lastSavedProviders.current;
      const generation = ++saveGeneration.current;
      const pending = saveQueue.current
        .catch(() => undefined)
        .then(() => savePreferences(pipelineConfig, providerSettings, typesettingConfig));
      lastPending.current = { serialized, promise: pending };
      saveQueue.current = pending.then(
        () => undefined,
        () => undefined,
      );
      let saved: Preferences;
      try {
        saved = await pending;
      } catch (error) {
        if (lastSaved.current === serialized) lastSaved.current = null;
        throw error;
      }
      if (generation !== saveGeneration.current || currentDraft.current !== serialized) return;
      receivePreferences(saved);
      if (providersChanged) {
        lastSavedProviders.current = serializedProviders;
        void refreshTranslationModels(true).catch(() => undefined);
      }
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    void refreshPreferences().catch(() => undefined);
    void refreshTranslationModels().catch(() => undefined);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setPipeline(preferences?.pipeline ?? null);
    setProviders(preferences?.providers ?? null);
    setTypesetting(preferences?.typesetting ?? null);
    if (preferences) {
      lastSaved.current = JSON.stringify([
        preferences.pipeline,
        preferences.providers,
        preferences.typesetting,
      ]);
      lastSavedProviders.current = JSON.stringify(preferences.providers);
    }
  }, [open, preferences]);

  useEffect(() => {
    if (!open || !pipeline || !providers || !typesetting) return;
    const serialized = JSON.stringify([pipeline, providers, typesetting]);
    if (serialized === lastSaved.current) return;
    const timeout = window.setTimeout(() => {
      void saveDraft(pipeline, providers, typesetting).catch(() => undefined);
    }, 260);
    return () => window.clearTimeout(timeout);
  }, [open, pipeline, providers, saveDraft, typesetting]);

  if (!open) return null;

  return (
    <section className="settings-page flex min-h-0 flex-1 bg-[var(--surface-sidebar)] text-foreground">
      <nav className="flex w-64 shrink-0 flex-col bg-[var(--surface-sidebar)] px-3 py-4">
        <Button
          type="button"
          variant="ghost"
          className="mb-5 h-9 justify-start gap-2 rounded-lg px-2 text-[12px] text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
          onClick={() => {
            if (!pipeline || !providers || !typesetting) {
              setOpen(false);
              return;
            }
            void saveDraft(pipeline, providers, typesetting)
              .then(() => setOpen(false))
              .catch(() => undefined);
          }}
        >
          <ArrowLeft className="size-4" /> {t("settings.backToEditor")}
        </Button>
        <p className="mb-2 px-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          {t("settings.title")}
        </p>
        <div className="grid gap-1">
          {settingsTabs.map(([id, Icon]) => (
            <Button
              key={id}
              type="button"
              variant="ghost"
              size="sm"
              data-active={tab === id}
              className="h-10 w-full justify-start gap-3 rounded-lg px-3 text-left text-[12px] text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground data-[active=true]:bg-accent data-[active=true]:text-accent-foreground"
              onClick={() => setTab(id)}
            >
              <Icon className="size-4" /> {t(`settings.tabs.${id}`)}
            </Button>
          ))}
        </div>
      </nav>
      <main className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden rounded-tl-2xl bg-[var(--surface-canvas)] shadow-[var(--shadow-content)]">
        <header className="flex h-14 shrink-0 items-center border-b border-border/80 px-8">
          <h1 className="text-[13px] font-semibold tracking-[-0.02em]">{t("settings.title")}</h1>
        </header>
        <ScrollArea className="min-h-0 flex-1">
          <div className="mx-auto w-full max-w-4xl px-10 py-10">
            {tab === "appearance" && <AppearancePreferences />}
            {tab === "pipeline" &&
              (pipeline ? (
                <PipelinePreferences value={pipeline} onChange={setPipeline} />
              ) : (
                <LoadingPreferences />
              ))}
            {tab === "providers" &&
              (providers ? (
                <ProviderPreferences value={providers} onChange={setProviders} />
              ) : (
                <LoadingPreferences />
              ))}
            {tab === "translation" &&
              (translation ? (
                <TranslationPreferences
                  value={translation}
                  modelChoices={translationModels}
                  providers={providers?.entries ?? []}
                  languages={preferences?.languages ?? []}
                  onChange={(nextTranslation) =>
                    setPipeline((current) =>
                      current ? { ...current, translation: nextTranslation } : current,
                    )
                  }
                />
              ) : (
                <LoadingPreferences />
              ))}
            {tab === "typesetting" &&
              (typesetting ? (
                <TypesettingPreferences value={typesetting} onChange={setTypesetting} />
              ) : (
                <LoadingPreferences />
              ))}
            {tab === "shortcuts" && <ShortcutPreferences />}
          </div>
        </ScrollArea>
      </main>
    </section>
  );
}

function useTheme(): { theme: string; setTheme: (next: "light" | "dark" | "system") => void } {
  const [theme, setThemeState] = useState<string>(() => {
    try {
      return globalThis.localStorage?.getItem("theme") ?? "system";
    } catch {
      return "system";
    }
  });
  const setTheme = useCallback((next: "light" | "dark" | "system") => {
    setThemeState(next);
    try {
      globalThis.localStorage?.setItem("theme", next);
    } catch {
      // ignore storage unavailability
    }
    const root = globalThis.document?.documentElement;
    if (!root) return;
    const isDark =
      next === "dark" ||
      (next === "system" &&
        Boolean(globalThis.matchMedia?.("(prefers-color-scheme: dark)")?.matches));
    root.classList.toggle("dark", isDark);
    root.classList.toggle("light", !isDark);
  }, []);
  return { theme, setTheme };
}

function AppearancePreferences() {
  const { theme, setTheme } = useTheme();
  const t = useTranslations("koharu");
  const locale = useLocale();
  const hostLocales = useHostLocales();
  const themes = [
    ["light", Sun],
    ["dark", Moon],
    ["system", Monitor],
  ] as const;

  return (
    <PreferencePage
      title={t("settings.appearance.title")}
      description={t("settings.appearance.description")}
    >
      <PreferenceSection title={t("settings.appearance.interface")}>
        <PreferenceRow
          title={t("settings.appearance.theme")}
          description={t("settings.appearance.themeDescription")}
        >
          <div className="grid grid-cols-3 rounded-xl border border-input bg-background p-0.5">
            {themes.map(([value, Icon]) => (
              <Button
                key={value}
                type="button"
                variant="ghost"
                size="sm"
                data-active={theme === value}
                className="h-9 gap-1.5 text-[10px] text-muted-foreground hover:text-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:hover:bg-primary/90 data-[active=true]:hover:text-primary-foreground"
                onClick={() => setTheme(value)}
              >
                <Icon className="size-3.5" /> {t(`settings.appearance.themes.${value}`)}
              </Button>
            ))}
          </div>
        </PreferenceRow>
        {hostLocales && (
          <PreferenceRow title={t("settings.appearance.language")}>
            <Select
              value={locale}
              items={Object.fromEntries(Object.entries(hostLocales.names))}
              onValueChange={(code) => code && hostLocales.change(code)}
            >
              <SelectTrigger
                aria-label={t("settings.appearance.language")}
                className="h-8 w-full text-[11px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {Object.entries(hostLocales.names).map(([code, name]) => (
                  <SelectItem key={code} value={code}>
                    {name}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </PreferenceRow>
        )}
      </PreferenceSection>
    </PreferencePage>
  );
}

function ShortcutPreferences() {
  const t = useTranslations("koharu");
  const shortcuts = useKoharuStore((state) => state.shortcuts);
  const setShortcut = useKoharuStore((state) => state.setShortcut);
  const actions: ShortcutAction[] = [
    "select",
    "text",
    "draw",
    "eraser",
    "color_picker",
    "remove",
    "pan",
    "fit",
  ];
  return (
    <PreferencePage
      title={t("settings.shortcuts.title")}
      description={t("settings.shortcuts.description")}
    >
      <PreferenceSection title={t("settings.shortcuts.tools")}>
        {actions.map((action) => (
          <PreferenceRow key={action} title={t(shortcutKeys[action])}>
            <Input
              aria-label={t("settings.shortcuts.inputLabel", { action: t(shortcutKeys[action]) })}
              maxLength={1}
              value={shortcuts[action]}
              className="ml-auto h-8 w-14 text-center text-[12px] uppercase"
              onChange={(event) => setShortcut(action, event.currentTarget.value)}
            />
          </PreferenceRow>
        ))}
      </PreferenceSection>
    </PreferencePage>
  );
}

function LoadingPreferences() {
  const t = useTranslations("koharu");
  return <p className="py-10 text-[12px] text-muted-foreground">{t("settings.loading")}</p>;
}

const shortcutKeys: Record<ShortcutAction, string> = {
  select: "tools.select",
  text: "tools.text",
  draw: "tools.draw",
  eraser: "tools.eraser",
  color_picker: "tools.color_picker",
  remove: "tools.remove",
  pan: "tools.pan",
  fit: "canvas.fit",
};
