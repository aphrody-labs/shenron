"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { InterviewDecade, InterviewIndexEntry, InterviewRole } from "@/lib/interview-types";
import { assetUrl } from "@/lib/assets";

type SortMode = "date-desc" | "date-asc" | "title-asc" | "ja-first";

const ROLE_LABELS: Record<"all" | InterviewRole, string> = {
  all: "Tout",
  auteur: "Auteur & Mangaka",
  seiyu: "Doubleurs (Seiyū)",
  animateur: "Animateurs & Réalisateurs",
  editeur: "Éditeurs",
  musique: "Musique & Chants",
  autre: "Staff, Jeux & Divers",
};

const DECADE_LABELS: Record<"all" | InterviewDecade, string> = {
  all: "Toutes époques",
  "1980s": "Années 80",
  "1990s": "Années 90",
  "2000s": "Années 2000",
  "2010s": "Années 2010",
  "2020s": "Années 2020",
  unknown: "Date à préciser",
};

const tabBtn =
  "inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors";
const tabActive = "border-dbz-orange bg-dbz-orange/15 text-white";
const tabIdle =
  "border-white/10 bg-white/[0.03] text-white/65 hover:border-dbz-orange/40 hover:text-white";

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function InterviewsAtlas({ interviews }: { interviews: InterviewIndexEntry[] }) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | InterviewRole>("all");
  const [decadeFilter, setDecadeFilter] = useState<"all" | InterviewDecade>("all");
  const [onlyJa, setOnlyJa] = useState(false);
  const [onlyVideo, setOnlyVideo] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("date-desc");
  const [fullTextHits, setFullTextHits] = useState<
    Record<string, { score: number; hitCount: number; snippet: string | null }>
  >({});
  const [isSearchingText, setIsSearchingText] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setFullTextHits({});
      setIsSearchingText(false);
      return;
    }

    const ctrl = new AbortController();
    setIsSearchingText(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/interviews/search?q=${encodeURIComponent(trimmed)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          matches?: Array<{
            slug: string;
            score: number;
            hitCount: number;
            snippet: string | null;
          }>;
        };
        if (ctrl.signal.aborted) return;
        const map: Record<string, { score: number; hitCount: number; snippet: string | null }> = {};
        for (const m of data.matches ?? []) {
          map[m.slug] = { score: m.score, hitCount: m.hitCount, snippet: m.snippet };
        }
        setFullTextHits(map);
      } catch {
        // Ignore abort / network errors
      } finally {
        if (!ctrl.signal.aborted) setIsSearchingText(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  const stats = useMemo(() => {
    let ja = 0;
    let en = 0;
    let fr = 0;
    let yt = 0;
    for (const item of interviews) {
      if (item.hasJa) ja++;
      if (item.hasEn) en++;
      if (item.hasFr) fr++;
      if (item.youtubeUrl) yt++;
    }
    return { total: interviews.length, ja, en, fr, yt };
  }, [interviews]);

  const filtered = useMemo(() => {
    const tokens = norm(query).split(/\s+/).filter(Boolean);
    const matches = interviews
      .map((item) => {
        if (roleFilter !== "all" && item.primaryRole !== roleFilter) return null;
        if (decadeFilter !== "all" && item.decade !== decadeFilter) return null;
        if (onlyJa && !item.hasJa) return null;
        if (onlyVideo && !item.youtubeUrl) return null;

        if (tokens.length === 0)
          return { item, score: 0, snippet: null as string | null, hitCount: 0 };

        const titleHay = norm(`${item.titleFr} ${item.titleEn} ${item.titleJa ?? ""}`);
        const peopleHay = norm(item.participants.map((p) => p.name).join(" "));
        const metaHay = norm(
          `${item.publication} ${item.date ?? ""} ${item.topics.join(" ")} ${item.summaryFr}`,
        );
        const fullHay = `${titleHay} ${peopleHay} ${metaHay}`;

        const metaMatched = tokens.every((t) => fullHay.includes(t));
        const textHit = fullTextHits[item.slug];

        if (!metaMatched && !textHit) return null;

        let score = textHit?.score ?? 0;
        if (metaMatched) {
          for (const t of tokens) {
            if (titleHay.includes(t)) score += 10;
            if (peopleHay.includes(t)) score += 8;
            if (metaHay.includes(t)) score += 3;
          }
        }
        return {
          item,
          score,
          snippet: textHit?.snippet ?? null,
          hitCount: textHit?.hitCount ?? 0,
        };
      })
      .filter(
        (
          x,
        ): x is {
          item: InterviewIndexEntry;
          score: number;
          snippet: string | null;
          hitCount: number;
        } => x !== null,
      );

    matches.sort((a, b) => {
      if (tokens.length > 0 && b.score !== a.score) return b.score - a.score;
      if (sortMode === "date-asc") return (a.item.year ?? 9999) - (b.item.year ?? 9999);
      if (sortMode === "title-asc")
        return (a.item.titleFr || a.item.titleEn).localeCompare(
          b.item.titleFr || b.item.titleEn,
          "fr",
        );
      if (sortMode === "ja-first") {
        const d = (b.item.hasJa ? 1 : 0) - (a.item.hasJa ? 1 : 0);
        if (d !== 0) return d;
      }
      return (b.item.year ?? 0) - (a.item.year ?? 0);
    });

    return matches;
  }, [interviews, query, roleFilter, decadeFilter, onlyJa, onlyVideo, sortMode, fullTextHits]);

  return (
    <div className="space-y-6">
      {/* Statistiques compactes */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="text-[10px] uppercase tracking-wider text-white/50">Fiches</div>
          <div className="mt-0.5 text-xl font-black text-white">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-amber-300/80">VO Japonaise</div>
          <div className="mt-0.5 text-xl font-black text-amber-300">{stats.ja}</div>
        </div>
        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-sky-300/80">Anglais</div>
          <div className="mt-0.5 text-xl font-black text-sky-300">{stats.en}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">Français</div>
          <div className="mt-0.5 text-xl font-black text-emerald-300">{stats.fr}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-rose-300/80">
            Vidéos YouTube
          </div>
          <div className="mt-0.5 text-xl font-black text-rose-300">{stats.yt}</div>
        </div>
      </div>

      {/* Barre de filtres et recherche multi-critères inspirée du catalogue databooks */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <input
              type="search"
              enterKeyHint="search"
              aria-label="Rechercher une interview"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un mot dans le texte ou un nom : dimension, Janemba, Toriyama, Toyotarō, Takao Koyama, 1995..."
              className="min-h-11 w-full rounded-lg border border-dbz-border bg-dbz-bg px-3.5 py-2 text-sm text-white placeholder-white/45 focus:border-dbz-orange focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-3 text-xs text-white/50 hover:text-white"
              >
                Effacer
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Trier les interviews"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="min-h-11 rounded-lg border border-white/10 bg-dbz-bg px-3 py-1.5 text-xs font-semibold text-white focus:border-dbz-orange focus:outline-none"
            >
              <option value="date-desc">Plus récents</option>
              <option value="date-asc">Plus anciens</option>
              <option value="ja-first">VO Japonaise d'abord</option>
              <option value="title-asc">Titre (A–Z)</option>
            </select>

            <button
              type="button"
              onClick={() => setOnlyJa((v) => !v)}
              aria-pressed={onlyJa}
              className={`${tabBtn} ${onlyJa ? "border-amber-400 bg-amber-500/20 text-amber-200" : tabIdle}`}
            >
              🇯🇵 VO ({stats.ja})
            </button>
            <button
              type="button"
              onClick={() => setOnlyVideo((v) => !v)}
              aria-pressed={onlyVideo}
              className={`${tabBtn} ${onlyVideo ? "border-rose-400 bg-rose-500/20 text-rose-200" : tabIdle}`}
            >
              ▶ YouTube ({stats.yt})
            </button>
          </div>
        </div>

        {/* Rôles */}
        <div
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="group"
          aria-label="Filtrer par intervenant"
        >
          {(Object.entries(ROLE_LABELS) as Array<["all" | InterviewRole, string]>).map(
            ([role, label]) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                aria-pressed={roleFilter === role}
                className={`${tabBtn} ${roleFilter === role ? tabActive : tabIdle}`}
              >
                {label}
              </button>
            ),
          )}
        </div>

        {/* Époques + compteur */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
          <div className="flex flex-wrap gap-1.5">
            {(Object.entries(DECADE_LABELS) as Array<["all" | InterviewDecade, string]>).map(
              ([dec, label]) => (
                <button
                  key={dec}
                  type="button"
                  onClick={() => setDecadeFilter(dec)}
                  aria-pressed={decadeFilter === dec}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    decadeFilter === dec
                      ? "bg-white/20 text-white"
                      : "bg-white/[0.03] text-white/55 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ),
            )}
          </div>
          <p
            aria-live="polite"
            className="text-[11px] tabular-nums uppercase tracking-wider text-dbz-orange/85"
          >
            {filtered.length} / {interviews.length} fiches
            {isSearchingText ? " · recherche texte intégral…" : ""}
          </p>
        </div>
      </div>

      {/* Grille inspirée des couvertures Databooks (sans copier-coller : vignette source + légende structurée dessous) */}
      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm italic text-white/50">
          {query.trim()
            ? `Aucune interview trouvée pour « ${query.trim()} ».`
            : "Aucune interview ne correspond à ces filtres."}
        </p>
      ) : (
        <div className="reveal-grid grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map(({ item, snippet, hitCount }) => (
            <Link
              key={item.slug}
              href={`/wiki/interviews/${item.slug}`}
              className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-dbz-bg"
            >
              <div className="ki-card relative aspect-[3/4] overflow-hidden rounded-lg bg-dbz-card shadow-lg ring-1 ring-white/[0.08] transition-all duration-300 group-hover:ring-dbz-orange/60 group-hover:shadow-dbz-orange/20">
                {item.image ? (
                  <img
                    src={item.image.startsWith("http") ? item.image : assetUrl(item.image)}
                    alt={item.titleFr || item.titleEn}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-orange-950/40 via-dbz-card to-black p-3 text-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-dbz-orange/80">
                      {item.publication}
                    </span>
                    {item.year && (
                      <span className="text-lg font-black text-white/30">{item.year}</span>
                    )}
                  </div>
                )}

                <span className="absolute left-1.5 top-1.5 z-20 max-w-[85%] truncate rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-dbz-orange backdrop-blur">
                  {ROLE_LABELS[item.primaryRole]}
                </span>

                <div className="absolute bottom-1.5 left-1.5 z-20 flex flex-wrap gap-1 text-[9px] font-bold uppercase">
                  {item.hasJa && (
                    <span className="rounded bg-amber-400/90 px-1.5 py-0.5 text-black">JA</span>
                  )}
                  {item.hasEn && (
                    <span className="rounded bg-sky-400/90 px-1.5 py-0.5 text-black">EN</span>
                  )}
                  {item.hasFr && (
                    <span className="rounded bg-emerald-400/90 px-1.5 py-0.5 text-black">FR</span>
                  )}
                  {item.youtubeUrl && (
                    <span className="rounded bg-rose-500/95 px-1.5 py-0.5 text-white">▶ YT</span>
                  )}
                </div>
              </div>

              <div className="mt-2 px-0.5">
                <p className="line-clamp-2 font-display text-[13px] font-semibold leading-snug text-white/95 transition-colors group-hover:text-dbz-orange">
                  {item.titleFr || item.titleEn}
                </p>
                {item.titleJa && (
                  <p lang="ja" className="mt-0.5 truncate font-jp text-[11px] text-dbz-yellow/75">
                    {item.titleJa}
                  </p>
                )}
                <p className="mt-0.5 truncate text-[11px] text-white/55">
                  {item.date ?? (item.year ? String(item.year) : "Date à préciser")} ·{" "}
                  {item.publication}
                </p>
                {snippet && (
                  <p className="mt-1 line-clamp-2 rounded border border-dbz-orange/25 bg-dbz-orange/[0.06] px-2 py-1 text-[11px] leading-snug text-white/80">
                    {hitCount > 0 && (
                      <span className="mr-1 font-bold text-dbz-orange">{hitCount}×</span>
                    )}
                    {snippet}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
