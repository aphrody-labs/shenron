"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { InterviewDecade, InterviewIndexEntry, InterviewRole } from "@/lib/interview-types";

const ROLE_LABELS: Record<"all" | InterviewRole, string> = {
  all: "Tous les intervenants",
  auteur: "Auteur & Mangaka",
  seiyu: "Doubleurs (Seiyū)",
  animateur: "Animateurs & Réalisateurs",
  editeur: "Éditeurs",
  musique: "Musique & Chants",
  autre: "Staff, Jeux & Divers",
};

const DECADE_LABELS: Record<"all" | InterviewDecade, string> = {
  all: "Toutes les époques",
  "1980s": "Années 1980",
  "1990s": "Années 1990",
  "2000s": "Années 2000",
  "2010s": "Années 2010",
  "2020s": "Années 2020",
  unknown: "Date inconnue",
};

const ROLE_BADGE_COLORS: Record<InterviewRole, string> = {
  auteur: "border-orange-500/40 bg-orange-500/15 text-orange-300",
  seiyu: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  animateur: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  editeur: "border-purple-500/40 bg-purple-500/15 text-purple-300",
  musique: "border-pink-500/40 bg-pink-500/15 text-pink-300",
  autre: "border-white/15 bg-white/5 text-white/75",
};

export function InterviewsAtlas({ interviews }: { interviews: InterviewIndexEntry[] }) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | InterviewRole>("all");
  const [decadeFilter, setDecadeFilter] = useState<"all" | InterviewDecade>("all");
  const [onlyJa, setOnlyJa] = useState(false);
  const [onlyVideo, setOnlyVideo] = useState(false);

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
    const q = query.trim().toLowerCase();
    return interviews.filter((item) => {
      if (roleFilter !== "all" && item.primaryRole !== roleFilter) return false;
      if (decadeFilter !== "all" && item.decade !== decadeFilter) return false;
      if (onlyJa && !item.hasJa) return false;
      if (onlyVideo && !item.youtubeUrl) return false;
      if (!q) return true;
      const haystack = [
        item.titleFr,
        item.titleEn,
        item.titleJa ?? "",
        item.publication,
        item.summaryFr,
        item.summaryEn,
        ...item.participants.map((p) => p.name),
        ...item.topics,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [interviews, query, roleFilter, decadeFilter, onlyJa, onlyVideo]);

  return (
    <div className="space-y-6">
      {/* Statistiques globales */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-white/50">Total fiches</div>
          <div className="mt-1 text-2xl font-black text-white">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-amber-300/80">VO Japonaise</div>
          <div className="mt-1 text-2xl font-black text-amber-300">{stats.ja}</div>
        </div>
        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-sky-300/80">
            Version Anglaise
          </div>
          <div className="mt-1 text-2xl font-black text-sky-300">{stats.en}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-emerald-300/80">
            Traduction FR
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-300">{stats.fr}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-rose-300/80">
            Vidéos YouTube
          </div>
          <div className="mt-1 text-2xl font-black text-rose-300">{stats.yt}</div>
        </div>
      </div>

      {/* Barre de recherche et filtres */}
      <div className="space-y-4 rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <input
              type="search"
              aria-label="Rechercher une interview"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher par titre, intervenant (Toriyama, Nozawa, Nakatsuru, Torishima...), média, année..."
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/40 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-2.5 text-xs text-white/50 hover:text-white"
              >
                Effacer
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOnlyJa((v) => !v)}
              aria-pressed={onlyJa}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                onlyJa
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              🇯🇵 Avec VO Japonaise ({stats.ja})
            </button>
            <button
              type="button"
              onClick={() => setOnlyVideo((v) => !v)}
              aria-pressed={onlyVideo}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                onlyVideo
                  ? "border-rose-400 bg-rose-500/20 text-rose-200"
                  : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              ▶ Vidéo / YouTube ({stats.yt})
            </button>
          </div>
        </div>

        {/* Filtres par rôle */}
        <div className="flex flex-wrap gap-1.5">
          {(Object.entries(ROLE_LABELS) as Array<["all" | InterviewRole, string]>).map(
            ([role, label]) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  roleFilter === role
                    ? "bg-orange-600 text-white shadow-md shadow-orange-950/40"
                    : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            ),
          )}
        </div>

        {/* Filtres par époque */}
        <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
          {(Object.entries(DECADE_LABELS) as Array<["all" | InterviewDecade, string]>).map(
            ([dec, label]) => (
              <button
                key={dec}
                type="button"
                onClick={() => setDecadeFilter(dec)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  decadeFilter === dec
                    ? "bg-white/20 text-white"
                    : "bg-white/[0.03] text-white/60 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Compteur */}
      <div className="flex items-center justify-between text-xs text-white/60">
        <span>
          {filtered.length}{" "}
          {filtered.length > 1 ? "fiches d'interviews affichées" : "fiche d'interview affichée"}
        </span>
        {(roleFilter !== "all" || decadeFilter !== "all" || onlyJa || onlyVideo || query) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setRoleFilter("all");
              setDecadeFilter("all");
              setOnlyJa(false);
              setOnlyVideo(false);
            }}
            className="text-orange-400 hover:text-orange-300 font-semibold"
          >
            Réinitialiser les filtres
          </button>
        )}
      </div>

      {/* Grille des fiches */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center text-white/50">
          Aucune interview ne correspond à ces critères.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Link
              key={item.slug}
              href={`/wiki/interviews/${item.slug}`}
              className="group relative flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-orange-950/20"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${ROLE_BADGE_COLORS[item.primaryRole]}`}
                  >
                    {ROLE_LABELS[item.primaryRole]}
                  </span>
                  <div className="flex items-center gap-1 text-[10px] font-bold">
                    {item.hasJa && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300 border border-amber-500/30">
                        JA
                      </span>
                    )}
                    {item.hasEn && (
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300 border border-sky-500/30">
                        EN
                      </span>
                    )}
                    {item.hasFr && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300 border border-emerald-500/30">
                        FR
                      </span>
                    )}
                    {item.youtubeUrl && (
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300 border border-rose-500/30">
                        ▶ YT
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-bold text-white leading-snug group-hover:text-orange-400 transition-colors line-clamp-2">
                    {item.titleFr || item.titleEn}
                  </h3>
                  {item.titleJa && (
                    <p className="mt-1 text-xs font-mono text-white/45 line-clamp-1">
                      {item.titleJa}
                    </p>
                  )}
                </div>

                {item.participants.length > 0 && (
                  <p className="text-xs text-orange-200/80 line-clamp-1">
                    👤 {item.participants.map((p) => p.name).join(", ")}
                  </p>
                )}

                {item.summaryFr && (
                  <p className="text-xs leading-relaxed text-white/70 line-clamp-3">
                    {item.summaryFr}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/5 pt-3 text-[11px] text-white/45">
                <span className="truncate max-w-[190px]">
                  📰 {item.publication}
                  {item.year ? ` (${item.year})` : ""}
                </span>
                <span className="shrink-0 font-bold text-orange-400 transition-transform group-hover:translate-x-0.5">
                  Lire la fiche →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
