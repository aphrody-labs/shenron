"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * Arc visual ambience selector (synced with the member's Discord profile card
 * when signed in) + pure-CSS "Planche Shōnen Jump" reading mode toggle.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Check, Palette, Sparkles } from "lucide-react";
import {
  ARC_THEMES,
  applyArcTheme,
  applyMangaPlanche,
  readArcTheme,
  readMangaPlanche,
  subscribeArcTheme,
  subscribeMangaPlanche,
  type ArcThemeId,
} from "@/lib/arc-theme";
import { useMe } from "@/lib/use-me";

const serverArc = (): ArcThemeId => "default";
const serverPlanche = (): boolean => false;

export function ArcAmbienceControls({ variant = "sheet" }: { variant?: "popover" | "sheet" }) {
  const t = useTranslations("arcAmbience");
  const me = useMe();
  const arc = useSyncExternalStore(subscribeArcTheme, readArcTheme, serverArc);
  const planche = useSyncExternalStore(subscribeMangaPlanche, readMangaPlanche, serverPlanche);
  const [open, setOpen] = useState(false);
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "synced">("idle");
  const containerRef = useRef<HTMLDivElement>(null);

  const activeMeta = ARC_THEMES.find((item) => item.id === arc) ?? ARC_THEMES[0]!;

  useEffect(() => {
    if (!open || variant !== "popover") return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, variant]);

  const selectArc = useCallback(
    (next: ArcThemeId) => {
      applyArcTheme(next);
      if (!me?.authenticated) return;
      setSyncState("syncing");
      void (async () => {
        try {
          const res = await fetch("/api/profile-card/studio", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "save_arc_theme", arcTheme: next }),
          });
          setSyncState(res.ok ? "synced" : "idle");
        } catch {
          setSyncState("idle");
        }
      })();
    },
    [me?.authenticated],
  );

  const togglePlanche = useCallback(() => {
    applyMangaPlanche(!planche);
  }, [planche]);

  const panelContent = (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Sparkles className="size-3.5 text-dbz-orange" aria-hidden />
          <span>{t("heading")}</span>
        </span>
        {me?.authenticated && syncState === "synced" && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
            <Check className="size-3" aria-hidden />
            <span>{t("syncedBadge")}</span>
          </span>
        )}
      </div>

      <fieldset aria-label={t("ariaGroup")} className="grid grid-cols-2 gap-1.5">
        {ARC_THEMES.map((item) => {
          const active = item.id === arc;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => selectArc(item.id)}
              className={`flex min-h-11 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
                active
                  ? "border-dbz-orange bg-dbz-orange/15 text-foreground"
                  : "border-border/80 bg-card/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              }`}
            >
              <span
                aria-hidden
                className="size-3.5 shrink-0 rounded-full border border-black/40 shadow-sm"
                style={{
                  background: `linear-gradient(135deg, ${item.accent} 0%, ${item.aura} 100%)`,
                }}
              />
              <span className="truncate">{t(`arcs.${item.id}`)}</span>
            </button>
          );
        })}
      </fieldset>

      <button
        type="button"
        role="switch"
        aria-checked={planche}
        onClick={togglePlanche}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
          planche
            ? "border-dbz-orange bg-dbz-orange/15 text-foreground"
            : "border-border/80 bg-card/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <BookOpen className="size-4 shrink-0 text-dbz-orange" aria-hidden />
          <span className="truncate">{t("plancheToggle")}</span>
        </span>
        <span
          aria-hidden
          className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
            planche
              ? "border-dbz-orange bg-dbz-orange justify-end"
              : "border-border bg-muted justify-start"
          }`}
        >
          <span className="size-3.5 rounded-full bg-background shadow-sm" />
        </span>
      </button>

      {me?.authenticated && (
        <p className="text-[11px] leading-snug text-muted-foreground">{t("syncHint")}</p>
      )}
    </div>
  );

  if (variant === "sheet") {
    return <div className="rounded-xl border border-border/80 bg-card/50 p-3">{panelContent}</div>;
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t("triggerLabel")}
        title={t("triggerLabel")}
        className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
          open || arc !== "default" || planche
            ? "border-dbz-orange/70 bg-dbz-orange/12 text-foreground"
            : "border-border bg-background/80 text-foreground hover:border-foreground/30"
        }`}
      >
        <Palette className="size-3.5 text-dbz-orange" aria-hidden />
        <span
          aria-hidden
          className="size-2.5 rounded-full border border-black/30"
          style={{
            background: `linear-gradient(135deg, ${activeMeta.accent} 0%, ${activeMeta.aura} 100%)`,
          }}
        />
      </button>

      {open && (
        <section
          aria-label={t("heading")}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-72 rounded-xl border border-border bg-popover p-3.5 text-popover-foreground shadow-xl"
        >
          {panelContent}
        </section>
      )}
    </div>
  );
}
