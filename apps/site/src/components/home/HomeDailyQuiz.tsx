"use client";

// SPDX-License-Identifier: Apache-2.0
import { useEffect, useState } from "react";
import Link from "next/link";
import { FlecheDroite } from "@aphrody/shenron-ui/icones";
import { useT } from "@/components/T";
import {
  DAILY_QUIZ_MAX_PER_DAY,
  DAILY_QUIZ_REWARD_XP,
  DAILY_QUIZ_REWARD_ZENI,
  DEFAULT_DAILY_QUIZ_BANK,
  dailyQuizSelection,
  type DailyQuizEntry,
} from "@/data/home-daily-quiz";
import { focusRing, tactilePress } from "./ui";

const LETTERS = ["A", "B", "C", "D"] as const;

interface AnsweredState {
  choiceIndex: number;
  correct: boolean;
  rewardZeni: number;
  rewardXp: number;
  perfectBonusZeni?: number;
  perfectBonusXp?: number;
}

interface DailyQuizApiPayload {
  ok: boolean;
  authenticated: boolean;
  totalBankSize: number;
  questions: DailyQuizEntry[];
  progress: {
    answered: Array<{
      questionId: string;
      choiceIndex: number;
      correct: boolean;
      rewardZeni: number;
      rewardXp: number;
    }>;
    remaining: number;
    correctCount: number;
    totalZeniToday: number;
    totalXpToday: number;
    perfectBonusClaimed: boolean;
  } | null;
}

export function HomeDailyQuiz({
  initialQuestions,
  totalBankSize = DEFAULT_DAILY_QUIZ_BANK.length,
}: {
  initialQuestions?: DailyQuizEntry[];
  totalBankSize?: number;
}) {
  const t = useT();
  const [questions, setQuestions] = useState<DailyQuizEntry[]>(() =>
    initialQuestions && initialQuestions.length > 0
      ? initialQuestions.slice(0, DAILY_QUIZ_MAX_PER_DAY)
      : dailyQuizSelection(DEFAULT_DAILY_QUIZ_BANK),
  );
  const [bankCount, setBankCount] = useState(totalBankSize);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnsweredState>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/daily-quiz", { credentials: "same-origin" });
        if (!res.ok) return;
        const data = (await res.json()) as DailyQuizApiPayload;
        if (!alive || !data?.ok) return;
        if (Array.isArray(data.questions) && data.questions.length > 0) {
          setQuestions(data.questions.slice(0, DAILY_QUIZ_MAX_PER_DAY));
        }
        if (typeof data.totalBankSize === "number" && data.totalBankSize > 0) {
          setBankCount(data.totalBankSize);
        }
        setAuthenticated(Boolean(data.authenticated));
        if (data.progress?.answered?.length) {
          const map: Record<string, AnsweredState> = {};
          for (const a of data.progress.answered) {
            map[a.questionId] = {
              choiceIndex: a.choiceIndex,
              correct: a.correct,
              rewardZeni: a.rewardZeni,
              rewardXp: a.rewardXp,
            };
          }
          setAnswers(map);
          const firstOpen = data.questions.findIndex((q) => !map[q.id]);
          if (firstOpen >= 0) setActiveIndex(firstOpen);
        }
      } catch {
        // Keep initial SSR questions when offline.
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  const entry = questions[activeIndex] ?? questions[0];
  if (!entry) return null;

  const answeredCount = Object.keys(answers).length;
  const remaining = Math.max(0, DAILY_QUIZ_MAX_PER_DAY - answeredCount);
  const currentAnswer = answers[entry.id] ?? null;
  const answered = currentAnswer !== null;
  const totalZeniEarned = Object.values(answers).reduce(
    (s, a) => s + a.rewardZeni + (a.perfectBonusZeni ?? 0),
    0,
  );
  const totalXpEarned = Object.values(answers).reduce(
    (s, a) => s + a.rewardXp + (a.perfectBonusXp ?? 0),
    0,
  );

  const handleChoose = async (choiceIndex: number) => {
    if (answered || submitting || remaining <= 0) return;
    setErrorMsg(null);

    if (authenticated) {
      setSubmitting(true);
      try {
        const res = await fetch("/api/daily-quiz", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ questionId: entry.id, choiceIndex }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          correct?: boolean;
          rewardZeni?: number;
          rewardXp?: number;
          perfectBonusZeni?: number;
          perfectBonusXp?: number;
        };
        if (!res.ok || !json.ok) {
          setErrorMsg(json.error ?? t("accueil.dailyQuiz.error"));
          return;
        }
        setAnswers((prev) => ({
          ...prev,
          [entry.id]: {
            choiceIndex,
            correct: Boolean(json.correct),
            rewardZeni: Number(json.rewardZeni ?? 0),
            rewardXp: Number(json.rewardXp ?? 0),
            perfectBonusZeni: Number(json.perfectBonusZeni ?? 0),
            perfectBonusXp: Number(json.perfectBonusXp ?? 0),
          },
        }));
      } catch {
        setErrorMsg(t("accueil.dailyQuiz.error"));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Guest mode: interactive play up to 5/day, no Discord reward credited.
    const correct = choiceIndex === entry.correctIndex;
    setAnswers((prev) => ({
      ...prev,
      [entry.id]: {
        choiceIndex,
        correct,
        rewardZeni: 0,
        rewardXp: 0,
      },
    }));
  };

  const nextQuestion = () => {
    setErrorMsg(null);
    setActiveIndex((current) => (current + 1) % questions.length);
  };

  return (
    <section
      id="defi-du-jour"
      aria-labelledby="accueil-defi-titre"
      className="relative overflow-hidden rounded-2xl border border-cyan-300/25 bg-gradient-to-br from-sky-500/[0.1] via-dbz-card/90 to-dbz-bg/95 p-5 shadow-[0_16px_44px_-16px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_60%_75%_at_80%_0%,rgba(56,189,248,0.16),transparent_72%)]"
      />

      <div className="relative z-10 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-sky-400 to-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.6)]" />
            <h2
              id="accueil-defi-titre"
              className="bg-gradient-to-r from-white via-white to-sky-200 bg-clip-text font-display text-lg font-[850] tracking-tight text-transparent sm:text-xl"
            >
              {t("accueil.dailyQuiz.title")}
            </h2>
            <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 text-[0.6875rem] font-bold text-amber-200">
              {t("accueil.dailyQuiz.rewardPill", {
                zeni: DAILY_QUIZ_REWARD_ZENI,
                xp: DAILY_QUIZ_REWARD_XP,
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 5 daily question step pills */}
            <div className="flex items-center">
              {questions.map((q, idx) => {
                const state = answers[q.id];
                const isCurrent = idx === activeIndex;
                const pillTone = state
                  ? state.correct
                    ? "border-emerald-400/70 bg-emerald-400/25 text-emerald-200"
                    : "border-rose-400/70 bg-rose-400/25 text-rose-200"
                  : isCurrent
                    ? "border-sky-300 bg-sky-400/25 text-white"
                    : "border-white/15 bg-white/[0.04] text-white/60 hover:border-white/35";
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`grid size-11 cursor-pointer place-items-center rounded-full ${focusRing}`}
                  >
                    <span
                      className={`grid size-8 place-items-center rounded-full border text-xs font-extrabold tabular-nums transition-colors ${pillTone}`}
                    >
                      {idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs font-bold tabular-nums text-white/75">
              {t("accueil.dailyQuiz.dailyCounter", {
                answered: answeredCount,
                max: DAILY_QUIZ_MAX_PER_DAY,
              })}
            </span>
          </div>
        </div>

        <p className="text-base font-bold leading-snug text-white sm:text-lg">{entry.question}</p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {entry.choices.map((choice, idx) => {
            const isPicked = currentAnswer?.choiceIndex === idx;
            const isRight = idx === entry.correctIndex;
            let stateClass =
              "border-white/12 bg-white/[0.04] text-white/90 hover:border-sky-300/60 hover:bg-white/[0.08]";
            if (answered) {
              if (isRight) {
                stateClass =
                  "border-emerald-400/80 bg-emerald-500/20 text-emerald-100 shadow-[0_0_20px_-6px_rgba(52,211,153,0.55)]";
              } else if (isPicked) {
                stateClass = "border-rose-400/80 bg-rose-500/20 text-rose-100";
              } else {
                stateClass = "border-white/8 bg-white/[0.02] text-white/45";
              }
            }
            return (
              <button
                key={LETTERS[idx]}
                type="button"
                disabled={answered || submitting || remaining <= 0}
                onClick={() => handleChoose(idx)}
                className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition-[border-color,background-color,color,box-shadow,transform] duration-150 ${
                  answered || remaining <= 0
                    ? "cursor-default"
                    : "cursor-pointer active:scale-[0.98]"
                } motion-reduce:transition-none ${stateClass} ${focusRing}`}
              >
                <span
                  aria-hidden
                  className={`grid size-7 shrink-0 place-items-center rounded-lg text-xs font-black ${
                    answered && isRight
                      ? "bg-emerald-400 text-black"
                      : answered && isPicked
                        ? "bg-rose-400 text-black"
                        : "bg-white/10 text-white/80"
                  }`}
                >
                  {LETTERS[idx]}
                </span>
                <span className="min-w-0 flex-1 leading-snug">{choice}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <p className="rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
            {errorMsg}
          </p>
        )}

        {answered && (
          <div
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
              currentAnswer.correct
                ? "border-emerald-400/40 bg-emerald-500/12"
                : "border-amber-400/40 bg-amber-500/12"
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    currentAnswer.correct ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {currentAnswer.correct
                    ? t("accueil.dailyQuiz.correct")
                    : t("accueil.dailyQuiz.wrong")}
                </p>
                {currentAnswer.rewardZeni > 0 || currentAnswer.rewardXp > 0 ? (
                  <span className="rounded-full border border-amber-300/45 bg-amber-400/20 px-2.5 py-0.5 text-[0.6875rem] font-extrabold text-amber-200">
                    {t("accueil.dailyQuiz.rewardCredited", {
                      zeni: currentAnswer.rewardZeni + (currentAnswer.perfectBonusZeni ?? 0),
                      xp: currentAnswer.rewardXp + (currentAnswer.perfectBonusXp ?? 0),
                    })}
                  </span>
                ) : null}
              </div>
              <p className="text-sm leading-relaxed text-white/90">{entry.explanation}</p>
              <p className="text-xs font-medium text-white/60">{entry.source}</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                href={entry.href}
                className={`group inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:border-dbz-gold hover:text-dbz-gold ${focusRing}`}
              >
                <span>{t("accueil.dailyQuiz.explore")}</span>
                <span className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none">
                  <FlecheDroite size={14} />
                </span>
              </Link>
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={nextQuestion}
                  className={`inline-flex min-h-11 items-center rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 px-4 text-xs font-extrabold text-black hover:brightness-110 ${tactilePress} ${focusRing}`}
                >
                  {t("accueil.dailyQuiz.next")}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-white/65">
          <span>
            {t("accueil.dailyQuiz.bankSummary", {
              total: bankCount,
              max: DAILY_QUIZ_MAX_PER_DAY,
            })}
          </span>
          {authenticated === false ? (
            <Link
              href="/login"
              className={`font-bold text-amber-300 underline-offset-4 hover:underline ${focusRing}`}
            >
              {t("accueil.dailyQuiz.loginForRewards")}
            </Link>
          ) : totalZeniEarned > 0 || totalXpEarned > 0 ? (
            <span className="font-bold text-emerald-300">
              {t("accueil.dailyQuiz.todayEarned", {
                zeni: totalZeniEarned,
                xp: totalXpEarned,
              })}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
