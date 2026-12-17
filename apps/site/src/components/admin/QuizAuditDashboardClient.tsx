// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type {
  MemberKnowledgeStats,
  QuizAuditDetailedAnswer,
  QuizAuditPlayerRow,
  QuizQuestionReport,
  QuizSuspicionLevel,
  QuizSuspicionReport,
} from "@/lib/knowledge-quiz-db";
import type { QuizSubject, QuizSubjectMeta } from "@/lib/knowledge-quiz-bank";

interface EnrichedReport extends QuizQuestionReport {
  question: string;
  correctOption: string;
  subject: QuizSubject;
}

interface AbnormalQuestionRow {
  qid: string;
  question: string;
  subject: QuizSubject;
  answered: number;
  correct: number;
  successRatePct: number;
  disabled: boolean;
}

interface AuditOverviewResponse {
  ok: boolean;
  summary: {
    totalPlayers: number;
    flaggedCount: number;
    quarantinedCount: number;
    criticalCount: number;
    suspectCount: number;
    watchCount: number;
    totalAnswersLogged: number;
    openReportsCount: number;
    disabledQuestionsCount: number;
  };
  players: QuizAuditPlayerRow[];
  reports: EnrichedReport[];
  abnormalQuestions: AbnormalQuestionRow[];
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

const REPORT_LABELS: Record<QuizQuestionReport["reason"], string> = {
  factual: "Erreur factuelle",
  ambiguous: "Réponse ambiguë",
  typo: "Faute / formulation",
  duplicate: "Doublon",
};

function fmtMs(ms: number | null): string {
  if (ms === null || ms <= 0) return "—";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function QuizAuditDashboardClient() {
  const tUi = useTranslations("uiInline");
  const [data, setData] = useState<AuditOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"players" | "reports" | "abnormal">("players");
  const [filter, setFilter] = useState<"all" | "flagged" | "watch">("all");
  const [search, setSearch] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspection, setInspection] = useState<PlayerInspectionData | null>(null);
  const [loadingInspect, setLoadingInspect] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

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

  const runPlayerAction = useCallback(
    async (
      action: "clear_player" | "disqualify_player" | "reset_player",
      discordId: string,
      username: string,
    ) => {
      if (
        action === "reset_player" &&
        !window.confirm(`Réinitialiser définitivement la note et l'historique de ${username} ?`)
      ) {
        return;
      }
      setBusyAction(true);
      try {
        const res = await fetch("/api/admin/quiz-audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, discordId }),
        });
        if (res.ok) {
          if (action === "reset_player") {
            setSelectedId(null);
            setInspection(null);
          } else {
            await inspectPlayer(discordId);
          }
          await loadOverview();
        }
      } finally {
        setBusyAction(false);
      }
    },
    [inspectPlayer, loadOverview],
  );

  const handleResolveReport = useCallback(
    async (reportId: string, resolution: "dismiss" | "disable") => {
      setBusyAction(true);
      try {
        await fetch("/api/admin/quiz-audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "resolve_report", reportId, resolution }),
        });
        await loadOverview();
      } finally {
        setBusyAction(false);
      }
    },
    [loadOverview],
  );

  const handleToggleQuestion = useCallback(
    async (qid: string, disabled: boolean) => {
      setBusyAction(true);
      try {
        await fetch("/api/admin/quiz-audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle_question", qid, disabled }),
        });
        await loadOverview();
      } finally {
        setBusyAction(false);
      }
    },
    [loadOverview],
  );

  const filteredPlayers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.players.filter((p) => {
      if (
        filter === "flagged" &&
        p.suspicion.level !== "critical" &&
        p.suspicion.level !== "suspect"
      ) {
        return false;
      }
      if (filter === "watch" && p.suspicion.level === "none") return false;
      if (q && !p.username.toLowerCase().includes(q) && !p.discordId.includes(q)) return false;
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            {tUi("joueurs_classes_3vha0xg")}
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-white">
            {data?.summary.totalPlayers ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-500/35 bg-rose-950/25 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
            {tUi("suspects_quarantaine_ngu0l3l")}
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-rose-200">
            {data?.summary.flaggedCount ?? "—"} / {data?.summary.quarantinedCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-400/30 bg-amber-950/20 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            {tUi("signalements_q_vb89fhu")}
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-amber-200">
            {data?.summary.openReportsCount ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/20 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            {tUi("q_desactivees_5yyuwx2")}
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-cyan-200">
            {data?.summary.disabledQuestionsCount ?? "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            {tUi("reponses_auditees_2b9r2l8")}
          </p>
          <p className="mt-1 font-mono text-2xl font-black text-emerald-300">
            {data?.summary.totalAnswersLogged ?? "—"}
          </p>
        </div>
      </div>

      {/* AUTO-ALERT BANNER */}
      {flaggedPlayers.length > 0 && (
        <div className="rounded-2xl border border-rose-500/50 bg-rose-950/35 p-4 sm:p-5">
          <p className="text-sm font-black uppercase tracking-wide text-rose-200">
            {tUi("alerte_anti_triche_automat_ljy8xcd")} {flaggedPlayers.length}{" "}
            {tUi("compte_s_suspect_s_2o2t8wt")}
            {data?.summary.quarantinedCount ?? 0} {tUi("en_quarantaine_automatique_35o5izy")}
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
                    {p.suspicion.quarantined && (
                      <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">
                        {tUi("masque_du_classement_iggk091")}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-rose-200/90">
                    {p.suspicion.reasons.join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("players");
                    void inspectPlayer(p.discordId);
                  }}
                  className="min-h-9 rounded-lg bg-rose-500 px-3 text-xs font-extrabold text-white hover:bg-rose-400"
                >
                  {tUi("inspecter_2mu3a65")}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOP NAVIGATION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["players", `Joueurs & Anti-Triche (${data?.summary.totalPlayers ?? 0})`],
              ["reports", `Signalements (${data?.summary.openReportsCount ?? 0})`],
              ["abnormal", `Questions Anormales (${data?.abnormalQuestions.length ?? 0})`],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`min-h-10 rounded-xl border px-3.5 text-xs font-extrabold transition ${
                activeTab === tabKey
                  ? "border-amber-400 bg-amber-500/20 text-amber-100"
                  : "border-white/15 bg-black/40 text-zinc-300 hover:border-white/30"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="min-h-9 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-bold text-zinc-200 hover:border-white/30"
        >
          {tUi("actualiser_nnm6xj0")}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* TAB 1: PLAYERS & ANTI-CHEAT */}
      {activeTab === "players" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["all", "Tous"],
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
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tUi("pseudo_ou_id_discord_7ovobby")}
              className="min-h-9 rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-2 xl:col-span-5">
              {loading ? (
                <div className="rounded-2xl border border-white/10 bg-black/35 p-6 text-center text-xs text-zinc-400">
                  {tUi("analyse_du_classement_3ic9qj0")}
                </div>
              ) : filteredPlayers.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-black/35 p-6 text-center text-xs text-zinc-400">
                  {tUi("aucun_joueur_correspondant_n16ggci")}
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
                          : p.suspicion.quarantined
                            ? "border-rose-500/50 bg-rose-950/25 hover:border-rose-400"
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-extrabold text-white">
                              {p.username}
                            </p>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            {p.suspicion.quarantined && (
                              <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                {tUi("quarantaine_2fqwrkg")}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-zinc-400">
                            {p.accuracyPct}% ({p.totalCorrect}/{p.totalAnswered}
                            {tUi("moy_1hr7noh")} {fmtMs(p.suspicion.avgResponseMs)}{" "}
                            {tUi("f5_34db1mx")} {p.suspicion.abandonedCount}{" "}
                            {tUi("onglets_2oybxg3")} {p.suspicion.tabSwitchCount}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-base font-black text-amber-300">
                          {p.score10.toFixed(1)}/10
                        </p>
                        <p className="text-[10px] text-zinc-400">
                          {tUi("risque_3opcmep")} {p.suspicion.score}%
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* PLAYER INSPECTION PANEL */}
            <div className="rounded-2xl border border-white/12 bg-black/40 p-4 sm:p-6 xl:col-span-7">
              {!selectedId ? (
                <div className="py-12 text-center text-sm text-zinc-400">
                  {tUi("selectionne_un_membre_du_c_2q4yxtq")}
                </div>
              ) : loadingInspect ? (
                <div className="py-12 text-center text-sm text-zinc-400">
                  {tUi("chargement_du_dossier_3np6324")}
                </div>
              ) : !inspection ? (
                <div className="py-12 text-center text-sm text-rose-300">
                  {tUi("impossible_de_charger_les__3ttmyrl")}
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={inspection.avatarUrl}
                        alt={inspection.username}
                        className="h-12 w-12 rounded-full border border-white/20 object-cover"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-extrabold text-white">
                            {inspection.username}
                          </h3>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${LEVEL_BADGE[inspection.suspicion.level].cls}`}
                          >
                            {LEVEL_BADGE[inspection.suspicion.level].label} (
                            {inspection.suspicion.score}
                            /100)
                          </span>
                        </div>
                        <p className="font-mono text-xs text-zinc-400">
                          {tUi("id_reo50av")} {inspection.discordId} {tUi("note_1luvfix")}{" "}
                          {inspection.stats.score10.toFixed(1)}
                          /10
                          {inspection.stats.adminVerdict
                            ? ` · Verdict admin: ${inspection.stats.adminVerdict}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/profile/${inspection.discordId}`}
                        className="min-h-9 inline-flex items-center rounded-lg border border-white/15 bg-black/50 px-3 text-xs font-bold text-cyan-300 hover:border-cyan-400"
                      >
                        {tUi("profil_3r90pi5")}
                      </Link>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void runPlayerAction(
                            "clear_player",
                            inspection.discordId,
                            inspection.username,
                          )
                        }
                        className="min-h-9 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                      >
                        {tUi("acquitter_158n8t2")}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void runPlayerAction(
                            "disqualify_player",
                            inspection.discordId,
                            inspection.username,
                          )
                        }
                        className="min-h-9 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
                      >
                        {tUi("disqualifier_bp85jb8")}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void runPlayerAction(
                            "reset_player",
                            inspection.discordId,
                            inspection.username,
                          )
                        }
                        className="min-h-9 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 text-xs font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                      >
                        {tUi("reset_15tfx5m")}
                      </button>
                    </div>
                  </div>

                  {inspection.suspicion.reasons.length > 0 && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3.5">
                      <p className="text-xs font-black uppercase tracking-wider text-rose-200">
                        {tUi("signaux_suspects_detectes_1161g5m")}
                      </p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-rose-100">
                        {inspection.suspicion.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">
                        {tUi("moyenne_2dagpyr")}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-black text-white">
                        {fmtMs(inspection.suspicion.avgResponseMs)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">
                        {tUi("min_juste_234z2ot")}
                      </p>
                      <p
                        className={`mt-0.5 font-mono text-sm font-black ${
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
                      <p className="text-[10px] font-bold uppercase text-zinc-400">
                        {tUi("1_2s_k5trkkn")}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-black text-white">
                        {inspection.suspicion.fastCorrectCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">
                        {tUi("onglets_3qkt5o3")}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-black text-amber-300">
                        {inspection.suspicion.tabSwitchCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-zinc-400">
                        {tUi("f5_skip_6ayn319")}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-black text-rose-300">
                        {inspection.suspicion.abandonedCount}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      {tUi("journal_des_reponses_verif_2y3wdkb")}
                      {inspection.answers.length} {tUi("dernieres_1a7ztzb")}
                    </p>
                    <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                      {inspection.answers.map((a, idx) => {
                        const tooFast =
                          a.correct && a.responseTimeMs > 0 && a.responseTimeMs < 1200;
                        return (
                          <div
                            key={`${a.qid}-${a.answeredAt}-${idx}`}
                            className={`rounded-xl border p-3 text-xs ${
                              a.tabSwitched || tooFast || a.abandoned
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
                                  {a.abandoned
                                    ? "ABANDON F5"
                                    : a.correct
                                      ? "Juste"
                                      : a.timedOut
                                        ? "Expiré"
                                        : "Faux"}
                                </span>
                                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                                  {a.qid}
                                </span>
                                <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                                  {a.subject} · {a.difficulty}
                                </span>
                                {a.tabSwitched && (
                                  <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-black text-rose-200">
                                    {tUi("onglet_focus_3jtqo7a")}
                                  </span>
                                )}
                                {tooFast && (
                                  <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[10px] font-black text-rose-200">
                                    {tUi("ultra_rapide_2duwtg7")}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`font-mono font-bold ${
                                  tooFast ? "text-rose-300" : "text-amber-300"
                                }`}
                              >
                                {fmtMs(a.responseTimeMs)} / {a.timeLimitSec}
                                {tUi("s_nvxhlyt")}
                              </span>
                            </div>
                            <p className="mt-1.5 font-semibold text-white">{a.question}</p>
                            <p className="mt-1 text-[11px] text-zinc-300">
                              {tUi("choix_18xeojq")}{" "}
                              <strong className={a.correct ? "text-emerald-300" : "text-rose-300"}>
                                {a.selectedOption ?? "Aucune réponse"}
                              </strong>
                              {!a.correct && (
                                <>
                                  {" "}
                                  {tUi("attendu_nvcm3uy")}{" "}
                                  <strong className="text-emerald-300">{a.correctOption}</strong>
                                </>
                              )}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PLAYER ERROR REPORTS */}
      {activeTab === "reports" && (
        <div className="space-y-3">
          {(data?.reports ?? []).length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-8 text-center text-xs text-zinc-400">
              {tUi("aucun_signalement_d_erreur_tphvs8l")}
            </div>
          ) : (
            data!.reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-black/45 p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                      {REPORT_LABELS[rep.reason]}
                    </span>
                    <span className="font-mono text-xs text-zinc-400">
                      {rep.qid} · {rep.subject}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-white">{rep.question}</p>
                  <p className="text-xs text-emerald-300">
                    {tUi("bonne_reponse_12812rs")} {rep.correctOption}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleResolveReport(rep.id, "disable")}
                    className="min-h-9 rounded-lg bg-rose-500 px-3 text-xs font-extrabold text-white hover:bg-rose-400 disabled:opacity-50"
                  >
                    {tUi("desactiver_la_question_wpx2kxe")}
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleResolveReport(rep.id, "dismiss")}
                    className="min-h-9 rounded-lg border border-white/15 bg-black/50 px-3 text-xs font-bold text-zinc-300 hover:border-white/30 disabled:opacity-50"
                  >
                    {tUi("ignorer_146ds0r")}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: ABNORMAL COMMUNITY SUCCESS RATE QUESTIONS */}
      {activeTab === "abnormal" && (
        <div className="space-y-3">
          {(data?.abnormalQuestions ?? []).length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-8 text-center text-xs text-zinc-400">
              {tUi("aucune_question_statistiqu_3cafrmd")}
            </div>
          ) : (
            data!.abnormalQuestions.map((item) => (
              <div
                key={item.qid}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/45 p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-black ${
                        item.successRatePct <= 15
                          ? "bg-rose-500/20 text-rose-200"
                          : "bg-cyan-500/20 text-cyan-200"
                      }`}
                    >
                      {item.successRatePct}% ({item.correct}/{item.answered})
                    </span>
                    <span className="font-mono text-xs text-zinc-400">
                      {item.qid} · {item.subject}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-white">{item.question}</p>
                </div>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleToggleQuestion(item.qid, !item.disabled)}
                  className={`min-h-9 rounded-lg px-3 text-xs font-extrabold ${
                    item.disabled
                      ? "border border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                      : "bg-rose-500 text-white hover:bg-rose-400"
                  }`}
                >
                  {item.disabled ? tUi("reactiver_2rmwvxr") : tUi("desactiver_1injuul")}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
