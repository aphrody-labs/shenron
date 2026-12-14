// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type {
  MemberKnowledgeStats,
  QuizAuditDetailedAnswer,
  QuizAuditPlayerRow,
  QuizSuspicionLevel,
  QuizSuspicionReport,
} from "@/lib/knowledge-quiz-db";
import type { QuizSubjectMeta } from "@/lib/knowledge-quiz-bank";

interface AuditOverviewResponse {
  ok: boolean;
  summary: {
    totalPlayers: number;
    flaggedCount: number;
    criticalCount: number;
    suspectCount: number;
    watchCount: number;
    totalAnswersLogged: number;
  };
  players: QuizAuditPlayerRow[];
  subjects: QuizSubjectMeta[];
}

interface PlayerInspectionData {
  discordId: string;
  username: string;
  avatarUrl: string;
  stats: MemberKnowledgeStats;
  rankTitle: string;
  suspicion: QuizSuspicionReport;
  answers: QuizAuditDetailedAnswer[];
}

const LEVEL_BADGE: Record<QuizSuspicionLevel, { label: string; cls: string }> = {
  critical: {
    label: "CRITIQUE",
    cls: "border-rose-500/60 bg-rose-500/20 text-rose-200",
  },
  suspect: {
    label: "SUSPECT",
    cls: "border-amber-400/60 bg-amber-500/20 text-amber-200",
  },
  watch: {
    label: "À SURVEILLER",
    cls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
  },
  none: {
    label: "RAS",
    cls: "border-emerald-400/35 bg-emerald-500/10 text-emerald-200",
  },
};

function fmtMs(ms: number | null): string {
  if (ms === null || ms <= 0) return "—";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function QuizAuditDashboardClient() {
  const [data, setData] = useState<AuditOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "flagged" | "watch">("all");
  const [search, setSearch] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspection, setInspection] = useState<PlayerInspectionData | null>(null);
  const [loadingInspect, setLoadingInspect] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/quiz-audit", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as AuditOverviewResponse;
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger l'audit.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const inspectPlayer = useCallback(async (discordId: string) => {
    setSelectedId(discordId);
    setLoadingInspect(true);
    setInspection(null);
    try {
      const res = await fetch(`/api/admin/quiz-audit?discordId=${encodeURIComponent(discordId)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { ok: boolean; inspection?: PlayerInspectionData };
      if (json.inspection) setInspection(json.inspection);
    } catch {
      setInspection(null);
    } finally {
      setLoadingInspect(false);
    }
  }, []);

  const handleResetPlayer = useCallback(
    async (discordId: string, username: string) => {
      if (
        !window.confirm(
          `Réinitialiser définitivement la note et l'historique d'examen de ${username} (${discordId}) ?`,
        )
      ) {
        return;
      }
      setResetting(true);
      try {
        const res = await fetch("/api/admin/quiz-audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset_player", discordId }),
        });
        if (res.ok) {
          setSelectedId(null);
          setInspection(null);
          await loadOverview();
        }
      } finally {
        setResetting(false);
      }
    },
    [loadOverview],
  );

  const filteredPlayers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.players.filter((p) => {
      if (filter === "flagged" && p.suspicion.level !== "critical" && p.suspicion.level !== "suspect") {
        return false;
      }
      if (filter === "watch" && p.suspicion.level === "none") {
        return false;
      }
      if (q && !p.username.toLowerCase().includes(q) && !p.discordId.includes(q)) {
        return false;
      }
      return true;
    });
  }, [data, filter, search]);

  const flaggedPlayers = useMemo(
    () =>
      (data?.players ?? []).filter(
        (p) => p.suspicion.level === "critical" || p.suspicion.level === "suspect",
      ),
    [data],
  );

  return (
    <div className="space-y-6">
      {/* KPI SUMMARY */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Joueurs classés
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-white">
            {data?.summary.totalPlayers ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-500/35 bg-rose-950/25 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
            Suspects / Critiques
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-rose-200">
            {data?.summary.flaggedCount ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/20 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            À surveiller
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-cyan-200">
            {data?.summary.watchCount ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Réponses journalisées
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-amber-300">
            {data?.summary.totalAnswersLogged ?? "—"}
          </p>
        </div>
      </div>

      {/* AUTO-ALERT BANNER WHEN SUSPICIOUS BEHAVIOR IS DETECTED */}
      {flaggedPlayers.length > 0 && (
        <div className="rounded-2xl border border-rose-500/50 bg-rose-950/35 p-4 sm:p-5">
          <p className="text-sm font-black uppercase tracking-wide text-rose-200">
            Alerte anti-triche automatique — {flaggedPlayers.length} compte(s) suspect(s) détecté(s)
          </p>
          <div className="mt-3 space-y-2">
            {flaggedPlayers.slice(0, 6).map((p) => (
              <div
                key={p.discordId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/25 bg-black/45 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-white">{p.username}</span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${LEVEL_BADGE[p.suspicion.level].cls}`}
                    >
                      {LEVEL_BADGE[p.suspicion.level].label} ({p.suspicion.score}/100)
                    </span>
                    <span className="font-mono text-xs text-amber-300">{p.score10.toFixed(1)}/10</span>
                  </div>
                  <p className="mt-0.5 text-xs text-rose-200/90">
                    {p.suspicion.reasons.join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void inspectPlayer(p.discordId)}
                  className="min-h-9 rounded-lg bg-rose-500 px-3 text-xs font-extrabold text-white hover:bg-rose-400"
                >
                  Inspecter →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FILTER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "Tous les classés"],
              ["flagged", `Suspects (${data?.summary.flaggedCount ?? 0})`],
              ["watch", "Toutes alertes"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-9 rounded-xl border px-3 text-xs font-bold transition ${
                filter === key
                  ? "border-amber-400 bg-amber-500/20 text-amber-100"
                  : "border-white/15 bg-black/40 text-zinc-300 hover:border-white/30"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher pseudo ou ID Discord…"
            className="min-h-9 rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="min-h-9 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-bold text-zinc-200 hover:border-white/30"
          >
            Actualiser
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* MAIN GRID: RANKED PLAYERS LIST + INSPECTION PANEL */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-2 xl:col-span-5">
          {loading ? (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-6 text-center text-xs text-zinc-400">
              Analyse du classement…
            </div>
          ) : filteredPlayers.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-6 text-center text-xs text-zinc-400">
              Aucun joueur correspondant à ce filtre.
            </div>
          ) : (
            filteredPlayers.map((p) => {
              const badge = LEVEL_BADGE[p.suspicion.level];
              const active = selectedId === p.discordId;
              return (
                <button
                  key={p.discordId}
                  type="button"
                  onClick={() => void inspectPlayer(p.discordId)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? "border-amber-400 bg-amber-500/15"
                      : p.suspicion.level === "critical"
                        ? "border-rose-500/45 bg-rose-950/20 hover:border-rose-400"
                        : p.suspicion.level === "suspect"
                          ? "border-amber-400/35 bg-amber-950/15 hover:border-amber-300"
                          : "border-white/10 bg-black/35 hover:border-white/25"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={p.avatarUrl}
                      alt={p.username}
                      className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-extrabold text-white">{p.username}</p>
                        <span className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-zinc-400">
                        {p.accuracyPct}% ({p.totalCorrect}/{p.totalAnswered}) · Moy.{" "}
                        {fmtMs(p.suspicion.avgResponseMs)} · Onglets: {p.suspicion.tabSwitchCount}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-base font-black text-amber-300">
                      {p.score10.toFixed(1)}/10
                    </p>
                    <p className="text-[10px] text-zinc-400">Risque {p.suspicion.score}%</p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* INSPECTION DETAIL PANEL */}
        <div className="rounded-2xl border border-white/12 bg-black/40 p-4 sm:p-6 xl:col-span-7">
          {!selectedId ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Sélectionne un membre du classement à gauche pour inspecter ses réponses, ses temps
              exacts et ses alertes anti-triche.
            </div>
          ) : loadingInspect ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              Chargement du dossier d&apos;inspection…
            </div>
          ) : !inspection ? (
            <div className="py-12 text-center text-sm text-rose-300">
              Impossible de charger les détails de ce joueur.
            </div>
          ) : (
            <div className="space-y-5">
              {/* Header joueur */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <img
                    src={inspection.avatarUrl}
                    alt={inspection.username}
                    className="h-12 w-12 rounded-full border border-white/20 object-cover"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-white">{inspection.username}</h3>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${LEVEL_BADGE[inspection.suspicion.level].cls}`}
                      >
                        {LEVEL_BADGE[inspection.suspicion.level].label} ({inspection.suspicion.score}
                        /100)
                      </span>
                    </div>
                    <p className="font-mono text-xs text-zinc-400">
                      ID: {inspection.discordId} · Note: {inspection.stats.score10.toFixed(1)}/10 (
                      {inspection.rankTitle})
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/profile/${inspection.discordId}`}
                    className="min-h-9 inline-flex items-center rounded-lg border border-white/15 bg-black/50 px-3 text-xs font-bold text-cyan-300 hover:border-cyan-400"
                  >
                    Profil →
                  </Link>
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={() => void handleResetPlayer(inspection.discordId, inspection.username)}
                    className="min-h-9 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 text-xs font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                  >
                    {resetting ? "Réinitialisation…" : "Réinitialiser score"}
                  </button>
                </div>
              </div>

              {/* Alertes détectées */}
              {inspection.suspicion.reasons.length > 0 && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3.5">
                  <p className="text-xs font-black uppercase tracking-wider text-rose-200">
                    Signaux suspects détectés
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-rose-100">
                    {inspection.suspicion.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Métriques temps & anti-triche */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                  <p className="text-[10px] font-bold uppercase text-zinc-400">Temps moyen</p>
                  <p className="mt-0.5 font-mono text-base font-black text-white">
                    {fmtMs(inspection.suspicion.avgResponseMs)}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                  <p className="text-[10px] font-bold uppercase text-zinc-400">Temps min (juste)</p>
                  <p
                    className={`mt-0.5 font-mono text-base font-black ${
                      inspection.suspicion.minResponseMs !== null &&
                      inspection.suspicion.minResponseMs < 1200
                        ? "text-rose-300"
                        : "text-emerald-300"
                    }`}
                  >
                    {fmtMs(inspection.suspicion.minResponseMs)}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                  <p className="text-[10px] font-bold uppercase text-zinc-400">Justes &lt; 1,2s</p>
                  <p
                    className={`mt-0.5 font-mono text-base font-black ${
                      inspection.suspicion.fastCorrectCount >= 3 ? "text-rose-300" : "text-white"
                    }`}
                  >
                    {inspection.suspicion.fastCorrectCount}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                  <p className="text-[10px] font-bold uppercase text-zinc-400">Onglets quittés</p>
                  <p
                    className={`mt-0.5 font-mono text-base font-black ${
                      inspection.suspicion.tabSwitchCount >= 2 ? "text-amber-300" : "text-white"
                    }`}
                  >
                    {inspection.suspicion.tabSwitchCount}
                  </p>
                </div>
              </div>

              {/* Sous-notes par matière */}
              {data?.subjects && (
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Bulletin par matière
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {data.subjects.map((s) => {
                      const st = inspection.stats.subjects?.[s.id];
                      return (
                        <div
                          key={s.id}
                          className="rounded-lg border border-white/10 bg-black/45 px-2.5 py-2"
                        >
                          <p className="truncate text-[10px] font-bold text-zinc-400">
                            {s.shortLabel}
                          </p>
                          <p className="font-mono text-sm font-black text-amber-300">
                            {st && st.answered > 0 ? `${st.score10.toFixed(1)}/10` : "—"}
                          </p>
                          <p className="text-[10px] text-zinc-500">
                            {st ? `${st.correct}/${st.answered}` : "0/0"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Journal détaillé des réponses & temps */}
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Journal des réponses vérifiées ({inspection.answers.length} dernières)
                </p>
                {inspection.answers.length === 0 ? (
                  <p className="rounded-xl border border-white/10 bg-black/40 p-4 text-xs text-zinc-400">
                    Aucune réponse chronométrée enregistrée depuis l&apos;activation du journal
                    anti-triche (les prochaines réponses de ce joueur apparaîtront ici).
                  </p>
                ) : (
                  <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                    {inspection.answers.map((a, idx) => {
                      const tooFast = a.correct && a.responseTimeMs > 0 && a.responseTimeMs < 1200;
                      return (
                        <div
                          key={`${a.qid}-${a.answeredAt}-${idx}`}
                          className={`rounded-xl border p-3 text-xs ${
                            a.tabSwitched || tooFast
                              ? "border-rose-500/45 bg-rose-950/25"
                              : a.correct
                                ? "border-emerald-500/25 bg-emerald-950/15"
                                : "border-white/10 bg-black/45"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`font-black ${a.correct ? "text-emerald-300" : "text-rose-300"}`}
                              >
                                {a.correct ? "✓ Juste" : a.timedOut ? "⏱ Expiré" : "✗ Faux"}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                                {a.qid}
                              </span>
                              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                                {a.subject} · {a.difficulty}
                              </span>
                              {a.tabSwitched && (
                                <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-black text-rose-200">
                                  ONGLET QUITTÉ
                                </span>
                              )}
                              {tooFast && (
                                <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-black text-rose-200">
                                  ULTRA-RAPIDE
                                </span>
                              )}
                            </div>
                            <span
                              className={`font-mono font-bold ${
                                tooFast ? "text-rose-300" : "text-amber-300"
                              }`}
                            >
                              {fmtMs(a.responseTimeMs)} / {a.timeLimitSec}s
                            </span>
                          </div>
                          <p className="mt-1.5 font-semibold text-white">{a.question}</p>
                          <p className="mt-1 text-[11px] text-zinc-300">
                            Choix :{" "}
                            <strong className={a.correct ? "text-emerald-300" : "text-rose-300"}>
                              {a.selectedOption ?? "Aucune réponse"}
                            </strong>
                            {!a.correct && (
                              <>
                                {" "}
                                · Attendu :{" "}
                                <strong className="text-emerald-300">{a.correctOption}</strong>
                              </>
                            )}
                          </p>
                          {a.answeredAt > 0 && (
                            <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                              {new Date(a.answeredAt).toLocaleString("fr-FR")}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
