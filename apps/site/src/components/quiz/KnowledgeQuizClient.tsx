// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import type { KnowledgeLeaderboardEntry, MemberKnowledgeStats } from "@/lib/knowledge-quiz-db";
import type { QuizDifficulty, QuizSubject } from "@/lib/knowledge-quiz-bank";
import { QuizRadarChart } from "./QuizRadarChart";

export interface QuizSubjectOption {
  id: QuizSubject;
  label: string;
  shortLabel: string;
  desc: string;
  totalQuestions: number;
}

interface PublicQuizQuestion {
  id: string;
  difficulty: QuizDifficulty;
  category: string;
  subject: QuizSubject;
  timeLimitSec: number;
  question: string;
  options: readonly [string, string, string, string];
}

interface AnswerFeedback {
  correct: boolean;
  timedOut: boolean;
  tabSwitched: boolean;
  selectedIndex: number;
  correctIndex: number;
  subject: QuizSubject;
  explanation: string;
  source: string;
}

interface ExhaustedState {
  difficulty: QuizDifficulty | "mixed";
  subject: QuizSubject | "all";
  totalInPool: number;
  remainingTotal: number;
  nextResetLabel: string;
}

const DIFFICULTY_META: Record<
  QuizDifficulty | "mixed",
  { label: string; badge: string; color: string; desc: string }
> = {
  mixed: {
    label: "Épreuve Complète",
    badge: "Mixte",
    color: "border-amber-400 bg-amber-500/20 text-amber-100",
    desc: "Tous niveaux + questions pièges (idéal pour monter la moyenne générale)",
  },
  easy: {
    label: "Apprenti (15s)",
    badge: "Apprenti",
    color: "border-emerald-400 bg-emerald-500/20 text-emerald-100",
    desc: "Les grands classiques de la licence",
  },
  medium: {
    label: "Guerrier Z (12s)",
    badge: "Guerrier Z",
    color: "border-cyan-400 bg-cyan-500/20 text-cyan-100",
    desc: "Techniques, sagas, chronologie, séries et lore vérifié",
  },
  hard: {
    label: "Divin / Kaiōshin (10s)",
    badge: "Divin",
    color: "border-purple-400 bg-purple-500/20 text-purple-100",
    desc: "Chiffres officiels, databooks, WSJ/V-Jump, interviews & japonais",
  },
  trap: {
    label: "Pièges (12s)",
    badge: "Piège",
    color: "border-rose-400 bg-rose-500/20 text-rose-100",
    desc: "Démêler le vrai manga des idées reçues et fillers",
  },
};

export function KnowledgeQuizClient({
  initialAuthenticated,
  discordId,
  totalQuestions,
  subjects,
  monthKey,
  nextResetLabel,
  initialStats,
  initialRankTitle,
  initialLeaderboard,
}: {
  initialAuthenticated: boolean;
  discordId: string | null;
  totalQuestions: number;
  subjects: readonly QuizSubjectOption[];
  monthKey: string;
  nextResetLabel: string;
  initialStats: MemberKnowledgeStats | null;
  initialRankTitle: string | null;
  initialLeaderboard: KnowledgeLeaderboardEntry[];
}) {
  const tUi = useTranslations("uiInline");
  const [stats, setStats] = useState<MemberKnowledgeStats | null>(initialStats);
  const [rankTitle, setRankTitle] = useState<string | null>(initialRankTitle);
  const [leaderboard, setLeaderboard] = useState<KnowledgeLeaderboardEntry[]>(initialLeaderboard);
  const [leaderboardSubject, setLeaderboardSubject] = useState<QuizSubject | "all">("all");
  const [leaderboardScope, setLeaderboardScope] = useState<"all_time" | "season">("all_time");
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [compareEntry, setCompareEntry] = useState<KnowledgeLeaderboardEntry | null>(null);

  const [difficulty, setDifficulty] = useState<QuizDifficulty | "mixed">("mixed");
  const [selectedSubject, setSelectedSubject] = useState<QuizSubject | "all">("all");
  const [showMobileBulletin, setShowMobileBulletin] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(true);
  const [certifiedMode, setCertifiedMode] = useState(false);
  const [certifiedCount, setCertifiedCount] = useState(0);
  const [certifiedCorrect, setCertifiedCorrect] = useState(0);
  const [abandonedNotice, setAbandonedNotice] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [reportSending, setReportSending] = useState(false);

  const [token, setToken] = useState<string | null>(null);
  const [question, setQuestion] = useState<PublicQuizQuestion | null>(null);
  const [exhausted, setExhausted] = useState<ExhaustedState | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState<number>(0);
  const [totalMs, setTotalMs] = useState<number>(12000);
  const [loadingNext, setLoadingNext] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [answeredIds, setAnsweredIds] = useState<string[]>(
    () => initialStats?.answeredIdsThisMonth ?? [],
  );
  const [sessionCount, setSessionCount] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const arenaRef = useRef<HTMLElement | null>(null);
  const deadlineRef = useRef<number>(0);
  const answeredRef = useRef<boolean>(false);
  const tabSwitchedRef = useRef<boolean>(false);
  const storageKey = `dbfr_quiz_answered_${monthKey}`;

  const subjectById = useMemo(
    () =>
      Object.fromEntries(subjects.map((s) => [s.id, s])) as Record<QuizSubject, QuizSubjectOption>,
    [subjects],
  );

  // Sync monthly answered IDs with localStorage (for guests & instant local dedupe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean = parsed.filter((x): x is string => typeof x === "string");
        setAnsweredIds((prev) => Array.from(new Set([...prev, ...clean])));
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const recordLocalAnsweredId = useCallback(
    (qid: string) => {
      setAnsweredIds((prev) => {
        if (prev.includes(qid)) return prev;
        const next = [...prev, qid];
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore quota errors
        }
        return next;
      });
    },
    [storageKey],
  );

  const refreshLeaderboard = useCallback(
    async (
      subj: QuizSubject | "all" = leaderboardSubject,
      scope: "all_time" | "season" = leaderboardScope,
    ) => {
      setLoadingLeaderboard(true);
      try {
        const res = await fetch(
          `/api/quiz?subject=${encodeURIComponent(subj)}&scope=${encodeURIComponent(scope)}`,
          {
            cache: "no-store",
          },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          leaderboard?: KnowledgeLeaderboardEntry[];
          stats?: MemberKnowledgeStats | null;
          rankTitle?: string | null;
        };
        if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
        if (data.stats) setStats(data.stats);
        if (data.rankTitle) setRankTitle(data.rankTitle);
      } catch {
        // non-blocking
      } finally {
        setLoadingLeaderboard(false);
      }
    },
    [leaderboardSubject, leaderboardScope],
  );

  const submitAnswer = useCallback(
    async (selectedIndex: number, isTabCheat = false) => {
      if (!token || !question || answeredRef.current) return;
      answeredRef.current = true;
      setSubmitting(true);
      setErrorMsg(null);
      try {
        const res = await fetch("/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "answer",
            token,
            selectedIndex,
            tabSwitched: isTabCheat || tabSwitchedRef.current,
          }),
        });
        const data = (await res.json().catch(() => null)) as
          | ({
              ok?: boolean;
              error?: string;
              stats?: MemberKnowledgeStats | null;
              rankTitle?: string | null;
            } & Partial<AnswerFeedback>)
          | null;
        if (!res.ok || !data?.ok) {
          setErrorMsg(data?.error || "Impossible de valider cette réponse.");
          return;
        }
        recordLocalAnsweredId(question.id);
        const fb: AnswerFeedback = {
          correct: Boolean(data.correct),
          timedOut: Boolean(data.timedOut),
          tabSwitched: Boolean(data.tabSwitched),
          selectedIndex,
          correctIndex: typeof data.correctIndex === "number" ? data.correctIndex : 0,
          subject: (data.subject as QuizSubject) ?? question.subject,
          explanation: data.explanation ?? "",
          source: data.source ?? "",
        };
        setFeedback(fb);
        setSessionCount((c) => c + 1);
        if (fb.correct) setSessionCorrect((c) => c + 1);
        if (certifiedMode) {
          const nextCertCount = certifiedCount + 1;
          const nextCertCorrect = certifiedCorrect + (fb.correct ? 1 : 0);
          setCertifiedCount(nextCertCount);
          setCertifiedCorrect(nextCertCorrect);
          if (nextCertCount >= 30 && initialAuthenticated) {
            void fetch("/api/quiz", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "complete_certified",
                correctCount: nextCertCorrect,
                totalCount: nextCertCount,
              }),
            })
              .then((r) => r.json())
              .then((d: { stats?: MemberKnowledgeStats | null }) => {
                if (d?.stats) setStats(d.stats);
              })
              .catch(() => undefined);
            setCertifiedMode(false);
          }
        }
        if (data.stats) {
          setStats(data.stats);
          setAnsweredIds((prev) =>
            Array.from(new Set([...prev, ...data.stats!.answeredIdsThisMonth])),
          );
        }
        if (data.rankTitle) setRankTitle(data.rankTitle);
        if (initialAuthenticated) void refreshLeaderboard(leaderboardSubject, leaderboardScope);
      } finally {
        setSubmitting(false);
      }
    },
    [
      token,
      question,
      initialAuthenticated,
      leaderboardSubject,
      leaderboardScope,
      certifiedMode,
      certifiedCount,
      certifiedCorrect,
      recordLocalAnsweredId,
      refreshLeaderboard,
    ],
  );

  const submitQuestionReport = useCallback(
    async (reason: "factual" | "ambiguous" | "typo" | "duplicate") => {
      if (!question || reportSending) return;
      setReportSending(true);
      try {
        const res = await fetch("/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "report", qid: question.id, reason }),
        });
        if (res.ok) {
          setReportSent(true);
          setReportOpen(false);
        }
      } finally {
        setReportSending(false);
      }
    },
    [question, reportSending],
  );

  const loadNextQuestion = useCallback(
    async (overrideDiff?: QuizDifficulty | "mixed", overrideSubject?: QuizSubject | "all") => {
      const diff = overrideDiff ?? difficulty;
      const subj = overrideSubject ?? selectedSubject;
      setLoadingNext(true);
      setFeedback(null);
      setExhausted(null);
      setErrorMsg(null);
      setReportOpen(false);
      setReportSent(false);
      setAbandonedNotice(false);
      answeredRef.current = false;
      tabSwitchedRef.current = false;
      try {
        const res = await fetch("/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "next",
            difficulty: diff,
            subject: subj,
            excludeIds: answeredIds,
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          exhausted?: boolean;
          penalizedAbandoned?: boolean;
          stats?: MemberKnowledgeStats | null;
          totalInPool?: number;
          remainingTotal?: number;
          nextResetLabel?: string;
          token?: string;
          question?: PublicQuizQuestion;
          error?: string;
        } | null;
        if (!res.ok || !data?.ok) {
          setErrorMsg(data?.error || "Impossible de charger une question.");
          return;
        }
        if (data.penalizedAbandoned) {
          setAbandonedNotice(true);
          if (data.stats) setStats(data.stats);
        }
        if (data.exhausted) {
          setQuestion(null);
          setToken(null);
          setExhausted({
            difficulty: diff,
            subject: subj,
            totalInPool: data.totalInPool ?? 0,
            remainingTotal: data.remainingTotal ?? 0,
            nextResetLabel: data.nextResetLabel ?? nextResetLabel,
          });
          return;
        }
        if (!data.token || !data.question) {
          setErrorMsg("Question indisponible.");
          return;
        }
        setToken(data.token);
        setQuestion(data.question);
        const ms = data.question.timeLimitSec * 1000;
        setTotalMs(ms);
        setTimeLeftMs(ms);
        deadlineRef.current = Date.now() + ms;

        // On mobile viewports, collapse filters & scroll cleanly to the active question
        if (typeof window !== "undefined" && window.innerWidth < 1024) {
          setShowMobileFilters(false);
          window.requestAnimationFrame(() => {
            arenaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        }
      } finally {
        setLoadingNext(false);
      }
    },
    [difficulty, selectedSubject, answeredIds, nextResetLabel],
  );

  // Live 100ms countdown timer
  useEffect(() => {
    if (!question || feedback || loadingNext) return;
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, deadlineRef.current - Date.now());
      setTimeLeftMs(remaining);
      if (remaining <= 0 && !answeredRef.current) {
        window.clearInterval(interval);
        void submitAnswer(-1, false);
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [question, feedback, loadingNext, submitAnswer]);

  // Anti-cheat: detect tab switch AND window focus loss (split-screen AI / external lookup)
  useEffect(() => {
    if (!question || feedback) return;
    const triggerFocusCheat = () => {
      if (!answeredRef.current) {
        tabSwitchedRef.current = true;
        void submitAnswer(-1, true);
      }
    };
    const onVisibility = () => {
      if (document.hidden) triggerFocusCheat();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", triggerFocusCheat);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", triggerFocusCheat);
    };
  }, [question, feedback, submitAnswer]);

  const mySubjectScores = useMemo(() => {
    const out: Partial<Record<QuizSubject, number>> = {};
    if (!stats?.subjects) return out;
    for (const s of subjects) {
      const st = stats.subjects[s.id];
      if (st && st.answered > 0) out[s.id] = st.score10;
    }
    return out;
  }, [stats, subjects]);

  const timerPct = totalMs > 0 ? Math.max(0, Math.min(100, (timeLeftMs / totalMs) * 100)) : 0;
  const secondsLeft = Math.ceil(timeLeftMs / 1000);
  const timerColor =
    secondsLeft <= 4 ? "bg-rose-500" : secondsLeft <= 7 ? "bg-amber-400" : "bg-emerald-400";

  const accuracyPct = useMemo(() => {
    if (!stats || stats.totalAnswered === 0) return 0;
    return Math.round((stats.totalCorrect / stats.totalAnswered) * 100);
  }, [stats]);

  const scorePct = stats ? Math.round((stats.score10 / 10) * 100) : 0;
  const answeredThisMonth = Math.max(answeredIds.length, stats?.answeredIdsThisMonth?.length ?? 0);

  return (
    <div className="space-y-5 overflow-x-clip pb-[calc(2rem+env(safe-area-inset-bottom))] sm:space-y-7">
      {/* HERO & MOYENNE GÉNÉRALE /10 */}
      <section className="quiz-hero rounded-2xl border border-amber-400/35 p-4 shadow-2xl sm:rounded-3xl sm:p-8">
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2.5 sm:space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="rounded-full border border-dbz-orange/50 bg-dbz-orange/20 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-200 sm:px-3 sm:text-[11px] sm:tracking-widest">
                {tUi("examen_dragon_ball_9_matie_152mqfk")}
              </span>
              <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-bold text-zinc-200 sm:px-3 sm:text-[11px]">
                {totalQuestions.toLocaleString()} {tUi("q_m4cigpq")}
              </span>
              <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-bold text-cyan-200 sm:px-3 sm:text-[11px]">
                {answeredThisMonth.toLocaleString()} / {totalQuestions.toLocaleString()}{" "}
                {tUi("ce_mois_3vprs8e")}
              </span>
            </div>
            <h1 className="font-saiyan text-2xl tracking-wide text-white sm:text-5xl">
              {tUi("examen_general_dragon_ball_ljqkpan")}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
              {tUi("teste_ta_maitrise_sur_tout_16rkmqj")}{" "}
              <strong className="text-emerald-300">{tUi("sous_note_10_3cod0al")}</strong>{" "}
              {tUi("et_chaque_question_est_ver_20j4alg")}{" "}
              <strong className="text-cyan-300">{nextResetLabel}</strong>.
            </p>
            {/* Mobile quick actions: start immediately or jump to leaderboard */}
            <div className="flex flex-wrap items-center gap-2 pt-1 lg:hidden">
              {!question && !exhausted && (
                <button
                  type="button"
                  disabled={loadingNext}
                  onClick={() => void loadNextQuestion()}
                  className="quiz-touch-btn inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-dbz-orange to-amber-400 px-4 text-xs font-black uppercase tracking-wider text-black shadow active:scale-[0.985] disabled:opacity-50"
                >
                  {loadingNext ? tUi("preparation_fu6o8n6") : tUi("lancer_l_examen_ksaaadh")}
                </button>
              )}
              <a
                href="#knowledge-leaderboard"
                className="quiz-touch-btn inline-flex min-h-11 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3.5 text-xs font-bold text-cyan-200"
              >
                {tUi("classements_2be37f3")}
              </a>
            </div>
          </div>

          {/* Carte Moyenne Générale /10 */}
          <div className="lg:col-span-5">
            {initialAuthenticated && stats ? (
              <div className="flex items-center gap-3.5 rounded-2xl border border-amber-400/35 bg-black/55 p-4 sm:gap-4 sm:p-5">
                <div
                  className="quiz-score-ring flex h-16 w-16 shrink-0 items-center justify-center rounded-full p-1.5 sm:h-20 sm:w-20"
                  style={{ "--score-pct": scorePct } as CSSProperties}
                >
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-zinc-950">
                    <span className="font-saiyan text-xl leading-none text-amber-300 sm:text-2xl">
                      {stats.score10 > 0 ? stats.score10.toFixed(1) : "—"}
                    </span>
                    <span className="text-[10px] font-bold text-zinc-400">/ 10</span>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                    {tUi("moyenne_1xe53zp")}
                    {stats.evaluatedSubjectsCount}/{subjects.length} {tUi("matieres_q8ruacr")}
                  </p>
                  <p className="truncate text-sm font-extrabold text-white sm:text-base">
                    {rankTitle ?? "Non classé"}
                  </p>
                  <p className="text-xs text-zinc-300">
                    {stats.totalCorrect}/{stats.totalAnswered} ({accuracyPct} {tUi("serie_60l5ddh")}{" "}
                    {stats.currentStreak} {tUi("max_55rdsvl")} {stats.bestStreak})
                  </p>
                  {stats.evaluatedSubjectsCount < subjects.length && (
                    <p className="text-[10px] text-amber-200/80">
                      {tUi("chaque_matiere_non_evaluee_2sw79ng")}{" "}
                      {subjects.length - stats.evaluatedSubjectsCount}{" "}
                      {tUi("restante_s_pour_monter_ta__tf9rj9i")}
                    </p>
                  )}
                  {discordId && (
                    <Link
                      href={`/profile/${discordId}`}
                      className="inline-block text-[11px] font-bold text-cyan-300 hover:underline"
                    >
                      {tUi("voir_sur_mon_profil_35w0b8z")}
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/15 bg-black/55 p-4 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                  {tUi("bulletin_10_classements_67z49ks")}
                </p>
                <p className="mt-1 text-sm font-bold text-white">
                  {tUi("connecte_toi_pour_enregist_1olrq1p")}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  {tUi("ta_moyenne_generale_et_tes_1rzoatm")}
                </p>
                <Link
                  href="/signin"
                  className="quiz-touch-btn mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-dbz-orange px-4 text-xs font-extrabold text-black hover:bg-amber-400 sm:w-auto"
                >
                  {tUi("connexion_discord_2etvo78")}
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* BULLETIN DES 9 MATIÈRES (repliable sur téléphone, ouvert sur desktop) */}
        {initialAuthenticated && stats && (
          <div className="mt-4 border-t border-white/10 pt-3.5 sm:mt-5 sm:pt-4">
            <button
              type="button"
              aria-expanded={showMobileBulletin}
              onClick={() => setShowMobileBulletin((v) => !v)}
              className="quiz-touch-btn flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2 text-left lg:hidden"
            >
              <span className="text-xs font-extrabold uppercase tracking-wide text-amber-300">
                {tUi("ton_bulletin_11l68ba")}
                {stats.evaluatedSubjectsCount}/{subjects.length} {tUi("matieres_q8ruacr")}
              </span>
              <span className="text-xs font-bold text-zinc-300">
                {showMobileBulletin ? tUi("masquer_1mx8pmb") : tUi("voir_les_notes_2bqzanq")}
              </span>
            </button>

            <div className="hidden lg:mb-2.5 lg:flex lg:items-center lg:justify-between lg:gap-2">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                {tUi("ton_bulletin_par_matiere_c_3717a0z")}
              </p>
              <span className="text-[11px] text-zinc-400">
                {tUi("renouvellement_mensuel_akchdoz")} {nextResetLabel}
              </span>
            </div>

            <div
              className={`${showMobileBulletin ? "mt-2.5 grid" : "hidden"} grid-cols-3 gap-2 sm:grid-cols-3 lg:grid lg:grid-cols-9`}
            >
              {subjects.map((subj) => {
                const st = stats.subjects?.[subj.id];
                const score = st && st.answered > 0 ? st.score10 : 0;
                const isSelected = selectedSubject === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      const next = selectedSubject === subj.id ? "all" : subj.id;
                      setSelectedSubject(next);
                      if (question && feedback) void loadNextQuestion(difficulty, next);
                    }}
                    className={`quiz-touch-btn flex min-h-16 flex-col justify-between rounded-xl border p-2.5 text-left transition active:scale-[0.98] ${
                      isSelected
                        ? "border-amber-400 bg-amber-500/20"
                        : "border-white/10 bg-black/45 hover:border-white/25"
                    }`}
                  >
                    <span className="truncate text-[10px] font-extrabold uppercase tracking-wide text-zinc-300">
                      {subj.shortLabel}
                    </span>
                    <div className="mt-1 flex items-baseline justify-between gap-1">
                      <span
                        className={`font-saiyan text-lg leading-none ${
                          score >= 8
                            ? "text-emerald-300"
                            : score >= 6
                              ? "text-amber-300"
                              : score > 0
                                ? "text-rose-300"
                                : "text-zinc-500"
                        }`}
                      >
                        {score > 0 ? score.toFixed(1) : "—"}
                      </span>
                      <span className="text-[9px] text-zinc-400">/10</span>
                    </div>
                    <span className="mt-1 text-[9px] text-zinc-400">
                      {st && st.answered > 0
                        ? `${st.correct}/${st.answered}`
                        : `${subj.totalQuestions} Q`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ARÈNE DE L'EXAMEN + CLASSEMENTS (GÉNÉRAL & PAR MATIÈRE) */}
      <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Colonne Principale : Arène Quizz */}
        <section
          ref={arenaRef}
          id="quiz-arena"
          className="quiz-arena-card scroll-mt-3 space-y-4 rounded-2xl border border-amber-400/25 p-4 shadow-xl sm:space-y-5 sm:rounded-3xl sm:p-7 lg:col-span-7"
        >
          {/* Résumé / Toggle Filtres sur mobile quand une question est active */}
          {question && (
            <div className="flex items-center justify-between gap-2 lg:hidden">
              <span className="truncate text-xs font-bold text-zinc-300">
                {tUi("filtre_1vvqwb5")}{" "}
                <strong className="text-amber-300">
                  {selectedSubject === "all"
                    ? "Toutes matières"
                    : (subjectById[selectedSubject]?.shortLabel ?? selectedSubject)}
                </strong>{" "}
                · {DIFFICULTY_META[difficulty].badge}
              </span>
              <button
                type="button"
                aria-expanded={showMobileFilters}
                onClick={() => setShowMobileFilters((v) => !v)}
                className="quiz-touch-btn min-h-9 shrink-0 rounded-lg border border-white/15 bg-black/45 px-3 text-[11px] font-bold text-zinc-200"
              >
                {showMobileFilters ? tUi("masquer_filtres_163bdy1") : tUi("changer_filtre_33dfk27")}
              </button>
            </div>
          )}

          {/* Sélecteurs Matière + Niveau */}
          <div
            className={`${showMobileFilters || !question ? "space-y-4" : "hidden"} lg:block lg:space-y-4`}
          >
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                {tUi("matiere_evaluee_255fgvp")}
              </p>
              <div className="quiz-scroll-row flex flex-nowrap gap-2 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <button
                  type="button"
                  aria-pressed={selectedSubject === "all"}
                  onClick={() => {
                    setSelectedSubject("all");
                    if ((question && feedback) || exhausted)
                      void loadNextQuestion(difficulty, "all");
                  }}
                  className={`quiz-touch-btn min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                    selectedSubject === "all"
                      ? "border-amber-400 bg-amber-500/20 text-amber-100"
                      : "border-white/12 bg-black/40 text-zinc-300 hover:border-white/30"
                  }`}
                >
                  {tUi("toutes_2g6m72v")}
                  {totalQuestions.toLocaleString()})
                </button>
                {subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={selectedSubject === s.id}
                    onClick={() => {
                      setSelectedSubject(s.id);
                      if ((question && feedback) || exhausted)
                        void loadNextQuestion(difficulty, s.id);
                    }}
                    className={`quiz-touch-btn min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition active:scale-[0.98] ${
                      selectedSubject === s.id
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                        : "border-white/12 bg-black/40 text-zinc-300 hover:border-white/30"
                    }`}
                  >
                    {s.shortLabel} ({s.totalQuestions})
                  </button>
                ))}
              </div>
              {selectedSubject !== "all" && subjectById[selectedSubject] && (
                <p className="mt-1.5 text-xs text-cyan-200/80">
                  {subjectById[selectedSubject].label} — {subjectById[selectedSubject].desc}
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                {tUi("niveau_d_epreuve_1qtd72v")}
              </p>
              <div className="quiz-scroll-row flex flex-nowrap gap-2 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {(["mixed", "easy", "medium", "hard", "trap"] as const).map((d) => {
                  const meta = DIFFICULTY_META[d];
                  const active = difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setDifficulty(d);
                        if ((question && feedback) || exhausted)
                          void loadNextQuestion(d, selectedSubject);
                      }}
                      className={`quiz-touch-btn min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                        active
                          ? meta.color
                          : "border-white/12 bg-black/40 text-zinc-300 hover:border-white/30"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-zinc-400">{DIFFICULTY_META[difficulty].desc}</p>
            </div>
          </div>

          {abandonedNotice && (
            <div
              role="alert"
              className="rounded-xl border border-amber-400/45 bg-amber-500/15 p-3 text-xs font-semibold text-amber-200"
            >
              {tUi("anti_triche_la_question_pr_x14o6w6")}
            </div>
          )}

          {certifiedMode && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/35 px-3.5 py-2 text-xs font-bold text-emerald-200">
              <span>
                {tUi("examen_officiel_certifie_e_25vkevz")} {certifiedCount}
                {tUi("30_questions_1mfj0vc")}
              </span>
              <span className="font-mono">
                {certifiedCorrect} {tUi("bonnes_33ek4di")}
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-semibold text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {/* État Épuisé pour le mois */}
          {exhausted ? (
            <div
              aria-live="polite"
              className="rounded-2xl border border-emerald-400/40 bg-emerald-950/30 p-5 text-center sm:p-9"
            >
              <p className="font-saiyan text-2xl text-emerald-300 sm:text-3xl">
                {exhausted.remainingTotal === 0
                  ? tUi("toutes_les_questions_du_mo_33x9j51")
                  : tUi("toutes_les_questions_de_ce_3skmmy2")}
              </p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-200 sm:text-sm">
                {tUi("tu_as_deja_repondu_aux_26sukdr")}{" "}
                <strong>{exhausted.totalInPool.toLocaleString()}</strong>{" "}
                {tUi("questions_disponibles_pour_2qgm0zv")}{" "}
                <strong className="text-amber-300">{exhausted.nextResetLabel}</strong>.
              </p>
              {exhausted.remainingTotal > 0 && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDifficulty("mixed");
                      setSelectedSubject("all");
                      void loadNextQuestion("mixed", "all");
                    }}
                    className="quiz-touch-btn min-h-12 w-full rounded-xl bg-gradient-to-r from-dbz-orange to-amber-400 px-5 text-xs font-black uppercase tracking-wider text-black transition hover:brightness-110 sm:w-auto"
                  >
                    {tUi("continuer_sur_les_1pc8xlj")} {exhausted.remainingTotal.toLocaleString()}{" "}
                    {tUi("questions_restantes_1pi68wn")}
                  </button>
                </div>
              )}
            </div>
          ) : !question ? (
            <div className="rounded-2xl border border-white/10 bg-black/45 p-5 text-center sm:p-10">
              <p className="font-saiyan text-2xl text-amber-300 sm:text-3xl">
                {tUi("pret_pour_l_examen_db_177fmln")}
              </p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-300 sm:text-sm">
                {tUi("compte_a_rebours_strict_10_1n3ko2i")} <strong>{nextResetLabel}</strong>
                {tUi("quitter_l_onglet_pendant_u_1vlibl7")}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  disabled={loadingNext}
                  onClick={() => {
                    setCertifiedMode(false);
                    void loadNextQuestion();
                  }}
                  className="quiz-touch-btn inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-dbz-orange to-amber-400 px-7 py-3 text-sm font-black uppercase tracking-wider text-black shadow-lg transition hover:brightness-110 active:scale-[0.985] disabled:opacity-50 sm:w-auto"
                >
                  {loadingNext
                    ? tUi("preparation_fu6o8n6")
                    : tUi("lancer_l_examen_dragon_bal_1sw54be")}
                </button>
                {initialAuthenticated && !stats?.certifiedExamScore10 && (
                  <button
                    type="button"
                    disabled={loadingNext}
                    onClick={() => {
                      setCertifiedMode(true);
                      setCertifiedCount(0);
                      setCertifiedCorrect(0);
                      setDifficulty("mixed");
                      setSelectedSubject("all");
                      void loadNextQuestion("mixed", "all");
                    }}
                    className="quiz-touch-btn inline-flex min-h-12 w-full items-center justify-center rounded-2xl border border-emerald-400/50 bg-emerald-500/15 px-5 py-3 text-xs font-black uppercase tracking-wider text-emerald-200 transition hover:bg-emerald-500/25 sm:w-auto"
                  >
                    {tUi("examen_certifie_30_q_3vwd0ib")}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              key={question.id}
              onCopy={(e) => {
                if (!feedback) e.preventDefault();
              }}
              onContextMenu={(e) => {
                if (!feedback) e.preventDefault();
              }}
              className={`quiz-pop space-y-4 ${!feedback ? "select-none" : ""}`}
            >
              {/* En-tête + Barre Chrono sticky sur mobile */}
              <div className="sticky top-2 z-20 -mx-1 rounded-2xl border border-white/10 bg-zinc-950/92 p-2.5 backdrop-blur-md sm:static sm:mx-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase sm:px-2.5 sm:py-1 ${DIFFICULTY_META[question.difficulty].color}`}
                    >
                      {DIFFICULTY_META[question.difficulty].badge}
                    </span>
                    <span className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-extrabold text-cyan-200 sm:px-2.5 sm:py-1">
                      {subjectById[question.subject]?.shortLabel ?? question.subject}
                    </span>
                    <span className="hidden rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-zinc-300 sm:inline-block">
                      {question.category}
                    </span>
                    {sessionCount > 0 && (
                      <span className="font-mono text-[11px] text-zinc-400">
                        {sessionCorrect}/{sessionCount}
                      </span>
                    )}
                  </div>

                  <span
                    aria-live="off"
                    className={`rounded-xl border px-2.5 py-1 font-mono text-sm font-black sm:px-3 ${
                      feedback
                        ? "border-white/15 bg-black/40 text-zinc-400"
                        : secondsLeft <= 4
                          ? "animate-pulse border-rose-500/70 bg-rose-500/20 text-rose-200"
                          : "border-amber-400/40 bg-amber-500/15 text-amber-200"
                    }`}
                  >
                    {feedback ? "Terminé" : `${secondsLeft}s`}
                  </span>
                </div>

                {/* Barre de Compte à Rebours */}
                <div
                  role="progressbar"
                  aria-label={tUi("temps_restant_2roii2w")}
                  aria-valuemin={0}
                  aria-valuemax={question.timeLimitSec}
                  aria-valuenow={feedback ? 0 : secondsLeft}
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10 sm:mt-3"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-100 ${feedback ? "bg-zinc-600" : timerColor}`}
                    style={{ width: `${feedback ? 0 : timerPct}%` }}
                  />
                </div>
              </div>

              {/* Intitulé de la Question */}
              <h2 className="text-base font-extrabold leading-snug text-white sm:text-xl">
                {question.question}
              </h2>

              {/* 4 Choix Tactiles XL (>= 56px de hauteur) */}
              <div
                role="radiogroup"
                aria-label={tUi("choix_de_reponse_3s5kejw")}
                className="grid grid-cols-1 gap-2.5 sm:gap-3"
              >
                {question.options.map((opt, idx) => {
                  const letter = ["A", "B", "C", "D"][idx]!;
                  let cls =
                    "border-white/15 bg-black/50 text-zinc-100 hover:border-amber-400/70 hover:bg-amber-500/10 active:scale-[0.985]";
                  if (feedback) {
                    if (idx === feedback.correctIndex) {
                      cls = "border-emerald-400 bg-emerald-500/20 text-emerald-100";
                    } else if (idx === feedback.selectedIndex && !feedback.correct) {
                      cls = "border-rose-500 bg-rose-500/20 text-rose-100";
                    } else {
                      cls = "border-white/8 bg-black/30 text-zinc-500";
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={Boolean(feedback) || submitting}
                      onClick={() => void submitAnswer(idx)}
                      className={`quiz-touch-btn flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm font-bold transition sm:px-4 sm:py-3.5 sm:text-base ${cls} disabled:cursor-default`}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-current/30 bg-black/45 font-mono text-xs font-black">
                        {letter}
                      </span>
                      <span className="flex-1 leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {/* Correction Canonique & Bouton Suivant pleine largeur sur mobile */}
              {feedback && (
                <div
                  aria-live="polite"
                  className={`rounded-2xl border p-4 ${
                    feedback.correct
                      ? "border-emerald-400/45 bg-emerald-950/35"
                      : "border-rose-500/45 bg-rose-950/35"
                  }`}
                >
                  <p
                    className={`text-sm font-black ${
                      feedback.correct ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {feedback.correct
                      ? "Bonne réponse ! Ta note dans cette matière progresse."
                      : feedback.tabSwitched
                        ? "Changement d'onglet détecté (anti-triche) — point annulé."
                        : feedback.timedOut
                          ? "Temps écoulé !"
                          : "Mauvaise réponse !"}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-200 sm:text-sm">
                    {feedback.explanation}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-amber-300">
                    {tUi("source_bh893ux")} {feedback.source}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={loadingNext}
                      onClick={() => void loadNextQuestion()}
                      className="quiz-touch-btn min-h-12 w-full rounded-xl bg-gradient-to-r from-dbz-orange to-amber-400 px-5 text-xs font-black uppercase tracking-wider text-black transition hover:brightness-110 active:scale-[0.985] sm:w-auto"
                    >
                      {loadingNext ? tUi("chargement_hgk7qyj") : tUi("question_suivante_3icz3on")}
                    </button>
                    {reportSent ? (
                      <span className="text-[11px] font-bold text-amber-300">
                        {tUi("signalement_transmis_a_l_e_2qn7nt8")}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReportOpen((v) => !v)}
                        className="quiz-touch-btn min-h-10 rounded-lg border border-white/15 bg-black/35 px-3 text-[11px] font-bold text-zinc-300 hover:border-amber-400/50 hover:text-amber-200"
                      >
                        {tUi("signaler_une_erreur_1uqr7p7")}
                      </button>
                    )}
                  </div>

                  {reportOpen && !reportSent && (
                    <div className="mt-3 flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-black/45 p-2.5">
                      {(
                        [
                          ["factual", "Erreur factuelle"],
                          ["ambiguous", "Réponse ambiguë"],
                          ["typo", "Faute / formulation"],
                          ["duplicate", "Doublon"],
                        ] as const
                      ).map(([code, lbl]) => (
                        <button
                          key={code}
                          type="button"
                          disabled={reportSending}
                          onClick={() => void submitQuestionReport(code)}
                          className="quiz-touch-btn min-h-9 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-bold text-zinc-200 hover:border-amber-400 hover:text-amber-200"
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Colonne Droite : Classement Général & par Matière (connecté uniquement) */}
        <section
          id="knowledge-leaderboard"
          className="scroll-mt-4 rounded-2xl border border-cyan-400/30 bg-dbz-card p-4 shadow-xl sm:rounded-3xl sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                {tUi("pantheon_des_erudits_3ot4tsr")}
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-white sm:text-xl">
                {!initialAuthenticated
                  ? "Classement des Connaissances"
                  : leaderboardSubject === "all"
                    ? "Classement Général"
                    : `Classement · ${subjectById[leaderboardSubject]?.shortLabel ?? leaderboardSubject}`}
              </h2>
            </div>
            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-cyan-200">
              {tUi("note_10_rpr4uzd")}
            </span>
          </div>

          {!initialAuthenticated ? (
            <div className="mt-5 rounded-2xl border border-amber-400/30 bg-black/50 p-6 text-center">
              <p className="font-saiyan text-2xl text-amber-300">
                {tUi("classement_reserve_aux_mem_n1tfuzd")}
              </p>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-zinc-300 sm:text-sm">
                {tUi("connecte_toi_a_ton_compte__2d7fjt4")}
              </p>
              <Link
                href="/signin"
                className="quiz-touch-btn mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-dbz-orange to-amber-400 px-5 text-xs font-black uppercase tracking-wider text-black transition hover:brightness-110 sm:w-auto"
              >
                {tUi("se_connecter_pour_voir_le__3lvv9y4")}
              </Link>
            </div>
          ) : (
            <>
              {/* Bascule All-Time vs Saison du mois */}
              <div className="mt-3 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={leaderboardScope === "all_time"}
                  onClick={() => {
                    setLeaderboardScope("all_time");
                    void refreshLeaderboard(leaderboardSubject, "all_time");
                  }}
                  className={`quiz-touch-btn min-h-9 flex-1 rounded-xl border px-3 text-xs font-extrabold transition ${
                    leaderboardScope === "all_time"
                      ? "border-amber-400 bg-amber-500/20 text-amber-100"
                      : "border-white/10 bg-black/35 text-zinc-400 hover:border-white/25"
                  }`}
                >
                  {tUi("pantheon_global_3897gql")}
                </button>
                <button
                  type="button"
                  aria-pressed={leaderboardScope === "season"}
                  onClick={() => {
                    setLeaderboardScope("season");
                    void refreshLeaderboard(leaderboardSubject, "season");
                  }}
                  className={`quiz-touch-btn min-h-9 flex-1 rounded-xl border px-3 text-xs font-extrabold transition ${
                    leaderboardScope === "season"
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                      : "border-white/10 bg-black/35 text-zinc-400 hover:border-white/25"
                  }`}
                >
                  {tUi("saison_3bokhh5")}
                  {monthKey})
                </button>
              </div>

              {/* Onglets Classement Général + 9 Matières (défilement horizontal tactile sur mobile) */}
              <div className="quiz-scroll-row mt-2.5 flex flex-nowrap gap-1.5 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <button
                  type="button"
                  aria-pressed={leaderboardSubject === "all"}
                  onClick={() => {
                    setLeaderboardSubject("all");
                    void refreshLeaderboard("all", leaderboardScope);
                  }}
                  className={`quiz-touch-btn min-h-10 shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                    leaderboardSubject === "all"
                      ? "border-amber-400 bg-amber-500/20 text-amber-100"
                      : "border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                  }`}
                >
                  {tUi("general_sx98i0m")}
                </button>
                {subjects.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={leaderboardSubject === s.id}
                    onClick={() => {
                      setLeaderboardSubject(s.id);
                      void refreshLeaderboard(s.id, leaderboardScope);
                    }}
                    className={`quiz-touch-btn min-h-10 shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      leaderboardSubject === s.id
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                        : "border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    {s.shortLabel}
                  </button>
                ))}
              </div>

              {/* Graphique Radar 9 Matières & Comparateur 1v1 */}
              {(compareEntry ||
                (initialAuthenticated && stats && stats.evaluatedSubjectsCount > 0)) && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/45 p-3.5">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      {compareEntry
                        ? `Comparateur 1v1 · ${compareEntry.username}`
                        : "Ton Radar des 9 Matières"}
                    </p>
                    {compareEntry && (
                      <button
                        type="button"
                        onClick={() => setCompareEntry(null)}
                        className="text-[11px] font-bold text-zinc-400 hover:text-white"
                      >
                        {tUi("fermer_1s9v45m")}
                      </button>
                    )}
                  </div>
                  <QuizRadarChart
                    axes={subjects}
                    primaryScores={mySubjectScores}
                    primaryLabel={initialAuthenticated ? "Toi" : "Moyenne"}
                    secondaryScores={compareEntry?.subjectScores ?? null}
                    secondaryLabel={compareEntry?.username ?? null}
                  />
                </div>
              )}

              {loadingLeaderboard ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-6 text-center text-xs text-zinc-400">
                  {tUi("chargement_du_classement_2cj5v70")}
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-6 text-center text-xs text-zinc-400">
                  {tUi("aucun_membre_classe_dans_c_1z6sdrd")}
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {leaderboard.slice(0, 15).map((entry, idx) => {
                    const isTop3 = idx < 3;
                    const displayScore =
                      leaderboardSubject !== "all"
                        ? (entry.subjectScore10 ?? entry.score10)
                        : leaderboardScope === "season"
                          ? entry.seasonScore10
                          : entry.score10;
                    const answered =
                      leaderboardSubject !== "all"
                        ? (entry.subjectAnswered ?? entry.totalAnswered)
                        : leaderboardScope === "season"
                          ? entry.seasonAnswered
                          : entry.totalAnswered;
                    const correct =
                      leaderboardSubject !== "all"
                        ? (entry.subjectCorrect ?? entry.totalCorrect)
                        : leaderboardScope === "season"
                          ? entry.seasonCorrect
                          : entry.totalCorrect;
                    const tierLabel =
                      entry.reliabilityTier === "certified"
                        ? "Certifiée"
                        : entry.reliabilityTier === "confirmed"
                          ? "Confirmée"
                          : "Provisoire";
                    return (
                      <div
                        key={entry.discordId}
                        className={`flex min-h-14 items-center justify-between gap-2.5 rounded-2xl border p-3 transition ${
                          idx === 0
                            ? "border-amber-400/50 bg-amber-500/15"
                            : isTop3
                              ? "border-cyan-400/30 bg-cyan-500/10"
                              : "border-white/10 bg-black/35"
                        }`}
                      >
                        <Link
                          href={`/profile/${entry.discordId}`}
                          className="flex min-w-0 flex-1 items-center gap-2.5"
                        >
                          <span className="w-7 shrink-0 text-center font-mono text-sm font-black text-amber-300">
                            #{idx + 1}
                          </span>
                          <img
                            src={entry.avatarUrl}
                            alt={entry.username}
                            loading="lazy"
                            decoding="async"
                            className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-extrabold text-white">
                                {entry.username}
                              </p>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-zinc-300">
                                {tierLabel}
                              </span>
                              {entry.certifiedExamScore10 !== null && (
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                                  {tUi("30q_3f7wd0c")} {entry.certifiedExamScore10.toFixed(1)}
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11px] text-zinc-400">
                              {entry.accuracyPct}% ({correct}/{answered})
                              {leaderboardSubject === "all"
                                ? ` · ${entry.evaluatedSubjectsCount}/${subjects.length} mat.`
                                : ""}
                            </p>
                          </div>
                        </Link>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCompareEntry((prev) =>
                                prev?.discordId === entry.discordId ? null : entry,
                              )
                            }
                            className="quiz-touch-btn min-h-8 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                          >
                            {compareEntry?.discordId === entry.discordId
                              ? tUi("actif_25bcv7g")
                              : tUi("1v1_34thfpa")}
                          </button>
                          <div className="text-right">
                            <p className="font-saiyan text-xl leading-none text-amber-300">
                              {displayScore.toFixed(1)}
                              <span className="text-xs text-zinc-400">/10</span>
                            </p>
                            <p className="mt-0.5 text-[10px] text-zinc-400">
                              {tUi("serie_txyq8jp")} {entry.bestStreak}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          <div className="mt-4 lg:hidden">
            <a
              href="#quiz-arena"
              className="quiz-touch-btn flex min-h-11 w-full items-center justify-center rounded-xl border border-white/15 bg-black/40 text-xs font-bold text-zinc-200"
            >
              {tUi("retour_a_l_examen_i31oqoh")}
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
