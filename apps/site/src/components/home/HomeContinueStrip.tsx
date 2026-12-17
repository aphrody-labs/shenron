"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * Compact mobile-first "Continue watching / reading" strip on the homepage.
 * Backed entirely by the existing local-first `dbfr_history_v1` store so CDN
 * caching is never bypassed and first-time visitors see zero empty clutter.
 */
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Film, Play, RotateCcw, Tv, X } from "lucide-react";
import { WikiImg } from "@/components/wiki/WikiImg";
import {
  HISTORY_EVENT,
  forgetHistory,
  readHistory,
  type HistoryEntry,
  type HistoryKind,
} from "@/lib/history";

const MAX_STRIP_ITEMS = 4;
const EMPTY_ENTRIES: readonly HistoryEntry[] = [];

let cachedRaw: string | null | undefined;
let cachedSlice: readonly HistoryEntry[] = EMPTY_ENTRIES;

function readStripSnapshot(): readonly HistoryEntry[] {
  if (typeof window === "undefined") return EMPTY_ENTRIES;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem("dbfr_history_v1");
  } catch {
    return EMPTY_ENTRIES;
  }
  if (raw === cachedRaw) return cachedSlice;
  cachedRaw = raw;
  const items = readHistory().slice(0, MAX_STRIP_ITEMS);
  cachedSlice = items.length > 0 ? items : EMPTY_ENTRIES;
  return cachedSlice;
}

function serverSnapshot(): readonly HistoryEntry[] {
  return EMPTY_ENTRIES;
}

function subscribeHistory(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === "dbfr_history_v1") listener();
  };
  window.addEventListener(HISTORY_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(HISTORY_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

function KindIcon({ kind }: { kind: HistoryKind }) {
  switch (kind) {
    case "episode":
      return <Tv className="size-3.5 text-dbz-orange" aria-hidden />;
    case "movie":
      return <Film className="size-3.5 text-dbz-gold" aria-hidden />;
    case "chapter":
    case "databook":
      return <BookOpen className="size-3.5 text-dbz-orange" aria-hidden />;
  }
}

export function HomeContinueStrip() {
  const t = useTranslations("continueStrip");
  const entries = useSyncExternalStore(subscribeHistory, readStripSnapshot, serverSnapshot);

  if (entries.length === 0) return null;

  return (
    <section
      aria-label={t("heading")}
      className="mx-auto w-full max-w-[var(--shell-max,80rem)] px-[var(--shell-pad,1rem)] pt-3 sm:pt-4"
    >
      <div
        data-planche-panel
        className="rounded-2xl border border-white/12 bg-dbz-card/85 p-3 sm:p-4"
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RotateCcw className="size-4 text-dbz-orange" aria-hidden />
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-white sm:text-base">
              {t("heading")}
            </h2>
          </div>
          <span className="text-[11px] font-medium text-white/55">{t("localOnly")}</span>
        </div>

        <ul className="flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
          {entries.map((entry) => (
            <li
              key={`${entry.kind}:${entry.id}`}
              className="group relative flex w-[16.5rem] shrink-0 items-center gap-2.5 rounded-xl border border-white/12 bg-dbz-bg/85 p-2 transition-colors hover:border-dbz-orange/60 sm:w-auto sm:shrink"
            >
              <Link
                href={entry.href}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
              >
                <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-dbz-card">
                  {entry.image ? (
                    <WikiImg
                      src={entry.image}
                      alt=""
                      sizes="64px"
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center">
                      <KindIcon kind={entry.kind} />
                    </span>
                  )}
                  <span
                    aria-hidden
                    className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded-full bg-black/80 text-dbz-gold"
                  >
                    <Play className="size-2.5 fill-current" />
                  </span>
                </span>

                <span className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-dbz-orange">
                    <KindIcon kind={entry.kind} />
                    <span>{t(`kinds.${entry.kind}`)}</span>
                  </span>
                  <span className="block truncate font-display text-xs font-bold text-white transition-colors group-hover:text-dbz-gold sm:text-sm">
                    {entry.title}
                  </span>
                  {entry.caption && (
                    <span className="block truncate text-[11px] text-white/60">
                      {entry.caption}
                    </span>
                  )}
                </span>
              </Link>

              <button
                type="button"
                aria-label={t("dismiss", { title: entry.title })}
                title={t("dismiss", { title: entry.title })}
                onClick={() => forgetHistory(entry.kind, entry.id)}
                className="flex size-11 shrink-0 items-center justify-center rounded-lg text-white/45 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
