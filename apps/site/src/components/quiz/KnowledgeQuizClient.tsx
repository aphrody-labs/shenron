// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import type { KnowledgeLeaderboardEntry, MemberKnowledgeStats } from "@/lib/knowledge-quiz-db";
import type { QuizDifficulty } from "@/lib/knowledge-quiz-bank";

interface PublicQuizQuestion {
  id: string;
  difficulty: QuizDifficulty;
  category: string;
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
  explanation: string;
  source: string;
}

const DIFFICULTY_META: Record<
  QuizDifficulty | "mixed",
  { label: string; badge: string; color: string; desc: string }
> = {
  mixed: {
    label: "🎯 Épreuve Complète",
    badge: "Mixte",
    color: "border-amber-400 bg-amber-500/20 text-amber-100",
    desc: "Tous niveaux + questions pièges (idéal pour la note /10)",
  },
  easy: {
    label: "🌱 Apprenti (15s)",
    badge: "Apprenti",
    color: "border-emerald-400 bg-emerald-500/20 text-emerald-100",
    desc: "Les grands classiques du manga & de l'univers",
  },
  medium: {
    label: "⚡ Guerrier Z (12s)",
    badge: "Guerrier Z",
    color: "border-cyan-400 bg-cyan-500/20 text-cyan-100",
    desc: "Techniques, sagas, chronologie et lore vérifié",
  },
  hard: {
    label: "✨ Divin / Kaiōshin (10s)",
    badge: "Divin",
    color: "border-purple-400 bg-purple-500/20 text-purple-100",
    desc: "Chiffres officiels, détails pointus & databooks",
  },
  trap: {
    label: "🎭 Questions Pièges (12s)",
    badge: "Piège",
    color: "border-rose-400 bg-rose-500/20 text-rose-100",
    desc: "Démêler le vrai manga des idées reçues & fillers !",
  },
};

export function KnowledgeQuizClient({
  initialAuthenticated,
  discordId,
  totalQuestions,
  initialStats,
  initialRankTitle,
  initialLeaderboard,
}: {
  initialAuthenticated: boolean;
  discordId: string | null;
  totalQuestions: number;
  initialStats: MemberKnowledgeStats | null;
  initialRankTitle: string | null;
  initialLeaderboard: KnowledgeLeaderboardEntry[];
}) {
  const [stats, setStats] = useState<MemberKnowledgeStats | null>(initialStats);
  const [rankTitle, setRankTitle] = useState<string | null>(initialRankTitle);
  const [leaderboard, setLeaderboard] = useState<KnowledgeLeaderboardEntry[]>(initialLeaderboard);
  const [difficulty, setDifficulty] = useState<QuizDifficulty | "mixed">("mixed");

  const [token, setToken] = useState<string | null>(null);
  const [question, setQuestion] = useState<PublicQuizQuestion | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState<number>(0);
  const [totalMs, setTotalMs] = useState<number>(12000);
  const [loadingNext, setLoadingNext] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [sessionCount, setSessionCount] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const deadlineRef = useRef<number>(0);
  const answeredRef = useRef<boolean>(false);
  const tabSwitchedRef = useRef<boolean>(false);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const res = await fetch("/api/quiz", { cache: "no-store" });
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
    }
  }, []);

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
        const fb: AnswerFeedback = {
          correct: Boolean(data.correct),
          timedOut: Boolean(data.timedOut),
          tabSwitched: Boolean(data.tabSwitched),
          selectedIndex,
          correctIndex: typeof data.correctIndex === "number" ? data.correctIndex : 0,
          explanation: data.explanation ?? "",
          source: data.source ?? "",
        };
        setFeedback(fb);
        setSessionCount((c) => c + 1);
        if (fb.correct) setSessionCorrect((c) => c + 1);
        if (data.stats) setStats(data.stats);
        if (data.rankTitle) setRankTitle(data.rankTitle);
        if (initialAuthenticated) void refreshLeaderboard();
      } finally {
        setSubmitting(false);
      }
    },
    [token, question, initialAuthenticated, refreshLeaderboard],
  );

  const loadNextQuestion = useCallback(
    async (overrideDiff?: QuizDifficulty | "mixed") => {
      const diff = overrideDiff ?? difficulty;
      setLoadingNext(true);
      setFeedback(null);
      setErrorMsg(null);
      answeredRef.current = false;
      tabSwitchedRef.current = false;
      try {
        const res = await fetch("/api/quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "next",
            difficulty: diff,
            excludeIds: seenIds.slice(-500),
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          token?: string;
          question?: PublicQuizQuestion;
          error?: string;
        } | null;
        if (!res.ok || !data?.ok || !data.token || !data.question) {
          setErrorMsg(data?.error || "Impossible de charger une question.");
          return;
        }
        setToken(data.token);
        setQuestion(data.question);
        const ms = data.question.timeLimitSec * 1000;
        setTotalMs(ms);
        setTimeLeftMs(ms);
        deadlineRef.current = Date.now() + ms;
        setSeenIds((prev) => [...prev.slice(-500), data.question!.id]);
      } finally {
        setLoadingNext(false);
      }
    },
    [difficulty, seenIds],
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

  // Anti-cheat: detect tab switch while a question is live
  useEffect(() => {
    if (!question || feedback) return;
    const onVisibility = () => {
      if (document.hidden && !answeredRef.current) {
        tabSwitchedRef.current = true;
        void submitAnswer(-1, true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [question, feedback, submitAnswer]);

  const timerPct = totalMs > 0 ? Math.max(0, Math.min(100, (timeLeftMs / totalMs) * 100)) : 0;
  const secondsLeft = Math.ceil(timeLeftMs / 1000);
  const timerColor =
    secondsLeft <= 4 ? "bg-rose-500" : secondsLeft <= 7 ? "bg-amber-400" : "bg-emerald-400";

  const accuracyPct = useMemo(() => {
    if (!stats || stats.totalAnswered === 0) return 0;
    return Math.round((stats.totalCorrect / stats.totalAnswered) * 100);
  }, [stats]);

  const scorePct = stats ? Math.round((stats.score10 / 10) * 100) : 0;

  return (
    <div className="space-y-7 pb-8">
      {/* HERO & NOTE DE CONNAISSANCE /10 */}
      <section className="quiz-hero rounded-3xl border border-amber-400/35 p-5 shadow-2xl sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-dbz-orange/50 bg-dbz-orange/20 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-amber-200">
                🐉 Épreuve de Connaissance · Quizz Infini
              </span>
              <span className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-bold text-zinc-200">
                {totalQuestions} questions sourcées &amp; pièges
              </span>
              <span className="rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-[11px] font-bold text-rose-200">
                ⏱️ Chrono Anti-Triche actif
              </span>
            </div>
            <h1 className="font-saiyan text-3xl tracking-wide text-white sm:text-5xl">
              Test de Connaissance Dragon Ball
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
              Enchaîne des questions canoniques{" "}
              <strong className="text-amber-300">sans arrêt</strong> (manga original, DBS, databooks
              officiels et <strong className="text-rose-300">questions pièges</strong>) avec compte
              à rebours serveur anti-triche. Ta{" "}
              <strong className="text-emerald-300">note sur 10</strong> s&apos;affiche directement
              sur ton profil et dans le classement communautaire !
            </p>
          </div>

          {/* Carte Note /10 du membre */}
          <div className="lg:col-span-5">
            {initialAuthenticated && stats ? (
              <div className="flex items-center gap-4 rounded-2xl border border-amber-400/35 bg-black/55 p-5">
                <div
                  className="quiz-score-ring flex h-20 w-20 shrink-0 items-center justify-center rounded-full p-1.5"
                  style={{ "--score-pct": scorePct } as CSSProperties}
                >
                  <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-zinc-950">
                    <span className="font-saiyan text-2xl leading-none text-amber-300">
                      {stats.score10 > 0 ? stats.score10.toFixed(1) : "—"}
                    </span>
                    <span className="text-[10px] font-bold text-zinc-400">/ 10</span>
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                    Ta Note Officielle
                  </p>
                  <p className="truncate text-base font-extrabold text-white">
                    {rankTitle ?? "Non classé"}
                  </p>
                  <p className="text-xs text-zinc-300">
                    {stats.totalCorrect}/{stats.totalAnswered} bonnes ({accuracyPct} %) · 🔥 Série{" "}
                    {stats.currentStreak} (record {stats.bestStreak})
                  </p>
                  {discordId && (
                    <Link
                      href={`/profile/${discordId}`}
                      className="inline-block text-[11px] font-bold text-cyan-300 hover:underline"
                    >
                      Voir ma note sur mon profil →
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/15 bg-black/55 p-5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                  Note /10 &amp; Classement
                </p>
                <p className="mt-1 text-sm font-bold text-white">
                  Joue librement ou connecte-toi pour enregistrer ta note !
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Ta note sur 10 apparaît sur ton profil public et te classe parmi les plus grands
                  érudits de Dragon Ball FR.
                </p>
                <Link
                  href="/signin"
                  className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-dbz-orange px-4 text-xs font-extrabold text-black hover:bg-amber-400"
                >
                  Connexion Discord
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ARÈNE DU QUIZZ + CLASSEMENT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Colonne Principale : Arène Quizz */}
        <section className="quiz-arena-card space-y-5 rounded-3xl border border-amber-400/25 p-5 shadow-xl sm:p-7 lg:col-span-7">
          {/* Sélecteur de Niveau */}
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-zinc-400">
              Choisis ton niveau d&apos;épreuve
            </p>
            <div className="mobile-scroll-x flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {(["mixed", "easy", "medium", "hard", "trap"] as const).map((d) => {
                const meta = DIFFICULTY_META[d];
                const active = difficulty === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDifficulty(d);
                      if (question && feedback) void loadNextQuestion(d);
                    }}
                    className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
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
            <p className="mt-2 text-xs text-zinc-400">{DIFFICULTY_META[difficulty].desc}</p>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-semibold text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* État Initial (avant la 1re question) */}
          {!question ? (
            <div className="rounded-2xl border border-white/10 bg-black/45 p-6 text-center sm:p-10">
              <p className="font-saiyan text-3xl text-amber-300">Prêt pour l&apos;épreuve ?</p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-300">
                Chaque question dispose d&apos;un <strong>compte à rebours strict</strong> (10 à 15
                secondes) vérifié par le serveur. Quitter l&apos;onglet pendant une question annule
                automatiquement le point !
              </p>
              <button
                type="button"
                disabled={loadingNext}
                onClick={() => void loadNextQuestion()}
                className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-gradient-to-r from-dbz-orange to-amber-400 px-7 py-3 text-sm font-black uppercase tracking-wider text-black shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                {loadingNext ? "Préparation…" : "⚡ Lancer le Quizz Infini"}
              </button>
            </div>
          ) : (
            <div key={question.id} className="quiz-pop space-y-4">
              {/* En-tête Question + Chrono */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase ${DIFFICULTY_META[question.difficulty].color}`}
                  >
                    {DIFFICULTY_META[question.difficulty].badge}
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-zinc-300">
                    {question.category}
                  </span>
                  {sessionCount > 0 && (
                    <span className="font-mono text-[11px] text-zinc-400">
                      Session : {sessionCorrect}/{sessionCount}
                    </span>
                  )}
                </div>

                <span
                  className={`rounded-xl border px-3 py-1 font-mono text-sm font-black ${
                    feedback
                      ? "border-white/15 bg-black/40 text-zinc-400"
                      : secondsLeft <= 4
                        ? "animate-pulse border-rose-500/70 bg-rose-500/20 text-rose-200"
                        : "border-amber-400/40 bg-amber-500/15 text-amber-200"
                  }`}
                >
                  ⏱️ {feedback ? "Terminé" : `${secondsLeft}s`}
                </span>
              </div>

              {/* Barre de Compte à Rebours */}
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full transition-[width] duration-100 ${feedback ? "bg-zinc-600" : timerColor}`}
                  style={{ width: `${feedback ? 0 : timerPct}%` }}
                />
              </div>

              {/* Intitulé de la Question */}
              <h2 className="text-base font-extrabold leading-snug text-white sm:text-xl">
                {question.question}
              </h2>

              {/* 4 Choix Tactiles */}
              <div className="grid grid-cols-1 gap-2.5">
                {question.options.map((opt, idx) => {
                  const letter = ["A", "B", "C", "D"][idx]!;
                  let cls =
                    "border-white/12 bg-black/45 text-zinc-100 hover:border-amber-400/70 hover:bg-amber-500/10";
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
                      className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-xs font-bold transition sm:text-sm ${cls} disabled:cursor-default`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/30 bg-black/40 font-mono text-xs font-black">
                        {letter}
                      </span>
                      <span className="flex-1 leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {/* Correction Canonique & Bouton Suivant */}
              {feedback && (
                <div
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
                      ? "✓ Bonne réponse ! Ton Ki de connaissance augmente !"
                      : feedback.tabSwitched
                        ? "🚫 Changement d'onglet détecté (anti-triche) — point annulé."
                        : feedback.timedOut
                          ? "⏱️ Temps écoulé !"
                          : "✗ Mauvaise réponse !"}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">
                    {feedback.explanation}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-amber-300">
                    📖 Source : {feedback.source}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={loadingNext}
                      onClick={() => void loadNextQuestion()}
                      className="min-h-11 rounded-xl bg-gradient-to-r from-dbz-orange to-amber-400 px-5 text-xs font-black uppercase tracking-wider text-black transition hover:brightness-110"
                    >
                      {loadingNext ? "Chargement…" : "Question suivante →"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Colonne Droite : Classement Communautaire des Connaissances */}
        <section
          id="knowledge-leaderboard"
          className="rounded-3xl border border-cyan-400/30 bg-dbz-card p-5 shadow-xl sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                Panthéon des Érudits
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-white">Classement des Connaissances</h2>
            </div>
            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-cyan-200">
              Note / 10
            </span>
          </div>

          {leaderboard.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-white/10 bg-black/40 p-6 text-center text-xs text-zinc-400">
              Sois le premier guerrier à inscrire ta note sur 10 dans le classement communautaire !
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {leaderboard.slice(0, 15).map((entry, idx) => {
                const medal =
                  idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`;
                const isTop3 = idx < 3;
                return (
                  <Link
                    key={entry.discordId}
                    href={`/profile/${entry.discordId}`}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3 transition hover:border-amber-400/60 ${
                      idx === 0
                        ? "border-amber-400/50 bg-amber-500/15"
                        : isTop3
                          ? "border-cyan-400/30 bg-cyan-500/10"
                          : "border-white/10 bg-black/35"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-7 shrink-0 text-center font-mono text-sm font-black text-amber-300">
                        {medal}
                      </span>
                      <img
                        src={entry.avatarUrl}
                        alt={entry.username}
                        loading="lazy"
                        decoding="async"
                        className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-white sm:text-sm">
                          {entry.username}
                        </p>
                        <p className="truncate text-[10px] text-zinc-400">
                          {entry.rankTitle} · {entry.accuracyPct}% ({entry.totalCorrect}/
                          {entry.totalAnswered})
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-saiyan text-xl leading-none text-amber-300">
                        {entry.score10.toFixed(1)}
                        <span className="text-xs text-zinc-400">/10</span>
                      </p>
                      <p className="mt-0.5 text-[10px] text-zinc-400">🔥 {entry.bestStreak}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
