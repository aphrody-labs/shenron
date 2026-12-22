// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { rarityMeta, symbolIconUrl } from "@/lib/card-warriors/catalog";

const HOWTO_STEPS = [
  { id: "goal", accent: "from-rose-500 to-orange-500" },
  { id: "energy", accent: "from-amber-400 to-lime-400" },
  { id: "deploy", accent: "from-sky-400 to-blue-600" },
  { id: "attack", accent: "from-rose-500 to-fuchsia-600" },
  { id: "symbols", accent: "from-purple-500 to-sky-400" },
  { id: "collect", accent: "from-yellow-400 to-orange-500" },
] as const;

type HowToStepId = (typeof HOWTO_STEPS)[number]["id"];

const SWORD_PATH = "M14.5 2.5L21.5 9.5l-9.9 9.9-2.8-2.8L3 22l5.4-5.8-2.8-2.8L14.5 2.5z";
const SHIELD_PATH = "M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z";

function HowToVisual({ id }: { id: HowToStepId }) {
  const locale = useLocale();
  switch (id) {
    case "goal":
      return (
        <div className="flex items-center justify-center gap-3">
          <div className="cw-hp-hex cw-hp-hex-enemy px-5 py-1 text-base">
            {(30000).toLocaleString(locale)}
          </div>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#fde047" aria-hidden="true">
            <path d={SWORD_PATH} />
          </svg>
          <div className="cw-hp-hex px-5 py-1 text-base">{(30000).toLocaleString(locale)}</div>
        </div>
      );
    case "energy":
      return (
        <div className="flex items-center justify-center gap-1.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className={`h-6 w-6 rounded-full border-2 ${
                i < 4 ? "border-amber-200 bg-amber-400" : "border-white/25 bg-slate-800"
              }`}
            />
          ))}
          <span className="ml-2 rounded-lg border-2 border-lime-300 bg-lime-400 px-2 py-1 text-xs font-black text-lime-950">
            {"+2"}
          </span>
        </div>
      );
    case "deploy":
      return (
        <div className="flex items-end justify-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`flex h-14 w-10 items-center justify-center rounded-md border-2 border-dashed text-xs font-black ${
                n === 4
                  ? "border-lime-300 bg-lime-400/25 text-lime-200"
                  : "border-white/25 text-white/60"
              }`}
            >
              {n}
            </div>
          ))}
        </div>
      );
    case "attack":
      return (
        <div className="flex items-center justify-center gap-3">
          <div className="flex h-16 w-12 items-center justify-center rounded-md border-2 border-lime-300 bg-lime-400/20">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#bef264" aria-hidden="true">
              <path d={SWORD_PATH} />
            </svg>
          </div>
          <span className="text-2xl font-black text-amber-300">{"→"}</span>
          <div className="flex h-16 w-12 items-center justify-center rounded-md border-2 border-sky-300 bg-sky-400/20">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#7dd3fc" aria-hidden="true">
              <path d={SHIELD_PATH} />
            </svg>
          </div>
        </div>
      );
    case "symbols":
      return (
        <div className="flex items-center justify-center gap-3">
          {(["Blue", "Purple", "Green", "Yellow"] as const).map((sym) => {
            const src = symbolIconUrl(sym);
            return src ? (
              <img key={sym} src={src} alt="" className="h-10 w-10 rounded-lg object-contain" />
            ) : null;
          })}
        </div>
      );
    case "collect":
      return (
        <div className="flex items-center justify-center gap-1.5">
          {([1, 2, 3, 4, 5] as const).map((r) => {
            const meta = rarityMeta(r);
            return (
              <span
                key={r}
                className="rounded px-2 py-1 text-xs font-black text-slate-950"
                style={{ backgroundColor: meta.color }}
              >
                {meta.code}
              </span>
            );
          })}
        </div>
      );
  }
}

interface CwHowToPlayModalProps {
  open: boolean;
  onClose: () => void;
  onStartTutorial: () => void;
}

/** Illustrated 6-slide "How to play" walkthrough shown on first visit and re-openable anytime. */
export function CwHowToPlayModal({ open, onClose, onStartTutorial }: CwHowToPlayModalProps) {
  const t = useTranslations("cardWarriors");
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (open) setIdx(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setIdx((i) => Math.min(HOWTO_STEPS.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const step = HOWTO_STEPS[idx]!;
  const isLast = idx === HOWTO_STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cw-panel-accent flex max-h-[92vh] w-full max-w-xl flex-col gap-3 overflow-y-auto p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="cw-menu-btn-title text-xl uppercase text-amber-300">
              {t("howto.title")}
            </h3>
            <p className="text-xs font-semibold text-slate-300">{t("howto.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cw-btn-ghost shrink-0 px-3 py-1 text-xs"
          >
            {t("howto.skip")}
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5">
          {HOWTO_STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={t(`howto.steps.${s.id}.title`)}
              onClick={() => {
                cwAudio.playClick();
                setIdx(i);
              }}
              className={`h-2 rounded-full transition-all ${
                i === idx ? "w-8 bg-amber-400" : "w-2 bg-white/30 hover:bg-white/50"
              }`}
            />
          ))}
        </div>

        <div className={`rounded-2xl bg-gradient-to-br ${step.accent} p-0.5`}>
          <div className="space-y-3 rounded-[0.9rem] bg-slate-950/95 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-black text-slate-950">
                {t("howto.stepCounter", { current: idx + 1, total: HOWTO_STEPS.length })}
              </span>
            </div>
            <div className="py-1">
              <HowToVisual id={step.id} />
            </div>
            <h4 className="cw-comic-title text-xl text-white">
              {t(`howto.steps.${step.id}.title`)}
            </h4>
            <p className="text-sm leading-relaxed text-slate-200">
              {t(`howto.steps.${step.id}.desc`)}
            </p>
            <p className="rounded-lg border border-lime-400/40 bg-lime-950/30 px-3 py-2 text-xs font-semibold text-lime-200">
              {t(`howto.steps.${step.id}.tip`)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => {
              cwAudio.playClick();
              setIdx((i) => Math.max(0, i - 1));
            }}
            className="cw-btn-ghost px-4 py-2 text-xs"
          >
            {t("howto.prev")}
          </button>
          {isLast ? (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onClose} className="cw-btn-ghost px-4 py-2 text-xs">
                {t("howto.finish")}
              </button>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playSpSummon();
                  onStartTutorial();
                }}
                className="cw-btn-lime px-4 py-2 text-xs"
              >
                {t("howto.startTutorial")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                cwAudio.playClick();
                setIdx((i) => Math.min(HOWTO_STEPS.length - 1, i + 1));
              }}
              className="cw-btn-gold px-5 py-2 text-xs"
            >
              {t("howto.next")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export type FirstStepId = "tutorial" | "deck" | "booster" | "duel" | "market" | "pvp" | "signin";

export interface FirstStepItem {
  id: FirstStepId;
  done: boolean;
  onAction?: () => void;
  href?: string;
}

interface CwFirstStepsPanelProps {
  steps: FirstStepItem[];
  onDismiss: () => void;
  onOpenHowTo: () => void;
}

/** Hub checklist that guides a new player step by step and highlights the next action. */
export function CwFirstStepsPanel({ steps, onDismiss, onOpenHowTo }: CwFirstStepsPanelProps) {
  const t = useTranslations("cardWarriors");
  const doneCount = steps.filter((s) => s.done).length;
  const nextIdx = steps.findIndex((s) => !s.done);
  const pct = Math.round((doneCount / Math.max(1, steps.length)) * 100);
  const allDone = nextIdx === -1;

  return (
    <section className="cw-panel-accent space-y-3 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="cw-comic-title text-xl text-amber-300">{t("firstSteps.title")}</h2>
          <p className="text-xs text-slate-300">
            {allDone ? t("firstSteps.allDone") : t("firstSteps.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="cw-badge-lime px-2.5 py-0.5 text-[11px]">
            {t("firstSteps.progress", { done: doneCount, total: steps.length })}
          </span>
          <button type="button" onClick={onOpenHowTo} className="cw-btn-sky px-3 py-1 text-[11px]">
            {t("howto.btnOpen")}
          </button>
          <button type="button" onClick={onDismiss} className="cw-btn-ghost px-3 py-1 text-[11px]">
            {t("firstSteps.hide")}
          </button>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950/90">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-lime-400 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {steps.map((step, i) => {
          const isNext = i === nextIdx;
          const cta = <>{t(`firstSteps.items.${step.id}.cta`)}</>;
          return (
            <div
              key={step.id}
              className={`flex flex-col justify-between gap-2 rounded-xl border-2 p-3 ${
                step.done
                  ? "border-emerald-400/40 bg-emerald-950/25 opacity-80"
                  : isNext
                    ? "cw-coach-glow border-amber-300 bg-amber-950/35"
                    : "border-white/15 bg-slate-950/75"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black ${
                    step.done
                      ? "border-emerald-300 bg-emerald-400 text-emerald-950"
                      : "border-amber-300 bg-slate-900 text-amber-300"
                  }`}
                >
                  {step.done ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M9 16.2l-3.5-3.5L4 14.2l5 5 11-11-1.5-1.5L9 16.2z" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-black text-white">
                      {t(`firstSteps.items.${step.id}.title`)}
                    </h3>
                    {isNext && (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                        {t("firstSteps.nextTag")}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                    {t(`firstSteps.items.${step.id}.desc`)}
                  </p>
                </div>
              </div>
              {step.done ? (
                <span className="self-start rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-300">
                  {t("firstSteps.doneTag")}
                </span>
              ) : step.href ? (
                <Link
                  href={step.href}
                  className={`${isNext ? "cw-btn-gold" : "cw-btn-ghost"} w-full px-3 py-1.5 text-xs`}
                >
                  {cta}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    step.onAction?.();
                  }}
                  className={`${isNext ? "cw-btn-gold" : "cw-btn-ghost"} w-full px-3 py-1.5 text-xs`}
                >
                  {cta}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
