"use client";

// SPDX-License-Identifier: Apache-2.0
import { useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { FlecheDroite } from "@aphrody/shenron-ui/icones";
import { useT } from "@/components/T";
import { HOME_DAILY_QUIZ } from "@/data/home-daily-quiz";
import { focusRing, tactilePress } from "./ui";

const LETTERS = ["A", "B", "C", "D"] as const;

export function HomeDailyQuiz({ initialIndex }: { initialIndex: number }) {
  const t = useT();
  const locale = useLocale();
  const [index, setIndex] = useState(
    ((initialIndex % HOME_DAILY_QUIZ.length) + HOME_DAILY_QUIZ.length) % HOME_DAILY_QUIZ.length,
  );
  const [selected, setSelected] = useState<number | null>(null);

  const entry = HOME_DAILY_QUIZ[index] ?? HOME_DAILY_QUIZ[0]!;
  const lang = locale === "en" || locale === "ja" ? locale : "fr";
  const choices = entry.choices[lang];
  const answered = selected !== null;
  const isCorrect = selected === entry.correctIndex;

  const nextQuiz = () => {
    setSelected(null);
    setIndex((current) => (current + 1) % HOME_DAILY_QUIZ.length);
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
            <span className="rounded-full border border-sky-300/35 bg-sky-400/15 px-2.5 py-0.5 text-[0.6875rem] font-bold text-sky-200">
              {t("accueil.dailyQuiz.badge")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs font-bold tabular-nums text-white/70">
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(HOME_DAILY_QUIZ.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={nextQuiz}
              className={`inline-flex min-h-9 items-center rounded-full border border-sky-300/40 bg-sky-400/15 px-3.5 text-xs font-extrabold text-sky-100 hover:border-sky-300 hover:bg-sky-400/25 ${tactilePress} ${focusRing}`}
            >
              {t("accueil.dailyQuiz.next")}
            </button>
          </div>
        </div>

        <p className="text-base font-bold leading-snug text-white sm:text-lg">
          {entry.question[lang]}
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {choices.map((choice, idx) => {
            const isPicked = selected === idx;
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
                disabled={answered}
                onClick={() => setSelected(idx)}
                className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition-[border-color,background-color,color,box-shadow,transform] duration-150 ${
                  answered ? "cursor-default" : "cursor-pointer active:scale-[0.98]"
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

        {answered && (
          <div
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
              isCorrect
                ? "border-emerald-400/40 bg-emerald-500/12"
                : "border-amber-400/40 bg-amber-500/12"
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <p
                className={`text-xs font-extrabold uppercase tracking-wider ${
                  isCorrect ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                {isCorrect ? t("accueil.dailyQuiz.correct") : t("accueil.dailyQuiz.wrong")}
              </p>
              <p className="text-sm leading-relaxed text-white/90">{entry.explanation[lang]}</p>
              <p className="text-xs font-medium text-white/60">{entry.source[lang]}</p>
            </div>
            <Link
              href={entry.href}
              className={`group inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:border-dbz-gold hover:text-dbz-gold ${focusRing}`}
            >
              <span>{t("accueil.dailyQuiz.explore")}</span>
              <span className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none">
                <FlecheDroite size={14} />
              </span>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
