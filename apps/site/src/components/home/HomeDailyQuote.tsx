"use client";

// SPDX-License-Identifier: Apache-2.0
import { useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { FlecheDroite } from "@aphrody/shenron-ui/icones";
import { useT } from "@/components/T";
import { HOME_DAILY_QUOTES, type DailyQuoteKind } from "@/data/home-daily-quotes";
import { focusRing, tactilePress } from "./ui";

const KIND_STYLE: Record<DailyQuoteKind, string> = {
  interview: "border-amber-300/40 bg-amber-400/15 text-amber-200",
  databook: "border-cyan-300/40 bg-cyan-400/15 text-cyan-200",
  behindTheScenes: "border-fuchsia-300/40 bg-fuchsia-400/15 text-fuchsia-200",
};

export function HomeDailyQuote({ initialIndex }: { initialIndex: number }) {
  const t = useT();
  const locale = useLocale();
  const [index, setIndex] = useState(
    ((initialIndex % HOME_DAILY_QUOTES.length) + HOME_DAILY_QUOTES.length) %
      HOME_DAILY_QUOTES.length,
  );
  const [copied, setCopied] = useState(false);

  const quote = HOME_DAILY_QUOTES[index] ?? HOME_DAILY_QUOTES[0]!;
  const lang = locale === "en" || locale === "ja" ? locale : "fr";
  const role = quote.role[lang];
  const source = quote.source[lang];
  const translation = lang === "en" ? quote.translation.en : quote.translation.fr;

  const nextQuote = () => {
    setCopied(false);
    setIndex((current) => (current + 1) % HOME_DAILY_QUOTES.length);
  };

  const copyQuote = async () => {
    const payload = `${quote.ja}\n\n${translation}\n— ${quote.speaker} (${source})`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts.
    }
  };

  return (
    <section
      id="citation-du-jour"
      aria-labelledby="accueil-citation-titre"
      className="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-br from-amber-500/[0.11] via-dbz-card/90 to-dbz-bg/95 p-5 shadow-[0_16px_44px_-16px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-7"
    >
      {/* Decorative watermark kanji + ambient radial highlight */}
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-6 -right-2 select-none font-jp text-[9rem] font-black leading-none text-amber-300/[0.06] sm:text-[11rem]"
      >
        {quote.kanji}
      </span>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_60%_80%_at_20%_0%,rgba(254,134,72,0.18),transparent_72%)]"
      />

      <div className="relative z-10 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-dbz-orange to-dbz-gold shadow-[0_0_12px_rgba(254,134,72,0.6)]" />
            <h2
              id="accueil-citation-titre"
              className="bg-gradient-to-r from-white via-white to-amber-200 bg-clip-text font-display text-lg font-[850] tracking-tight text-transparent sm:text-xl"
            >
              {t("accueil.dailyQuote.title")}
            </h2>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.6875rem] font-bold ${KIND_STYLE[quote.kind]}`}
            >
              {t(`accueil.dailyQuote.kinds.${quote.kind}`)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs font-bold tabular-nums text-white/70">
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(HOME_DAILY_QUOTES.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={copyQuote}
              className={`inline-flex min-h-11 items-center rounded-full border border-white/15 bg-white/[0.05] px-3.5 text-xs font-semibold text-white/85 hover:border-dbz-gold/60 hover:text-white ${tactilePress} ${focusRing}`}
            >
              {copied ? t("accueil.dailyQuote.copied") : t("accueil.dailyQuote.copy")}
            </button>
            <button
              type="button"
              onClick={nextQuote}
              className={`inline-flex min-h-11 items-center rounded-full bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-4 text-xs font-extrabold text-black shadow-[0_4px_14px_-4px_rgba(254,134,72,0.55)] hover:brightness-110 ${tactilePress} ${focusRing}`}
            >
              {t("accueil.dailyQuote.another")}
            </button>
          </div>
        </div>

        <blockquote className="space-y-3 rounded-r-xl border-l-4 border-dbz-orange bg-black/20 py-2.5 pl-4 pr-3 sm:pl-5">
          <p
            lang="ja"
            className="font-jp text-base font-semibold leading-relaxed text-amber-100 sm:text-lg"
          >
            {quote.ja}
          </p>
          {lang !== "ja" && (
            <p className="font-serif text-[0.95rem] leading-relaxed text-white/90 sm:text-base">
              {translation}
            </p>
          )}
        </blockquote>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-white">
              {quote.speaker}
              <span className="ml-2 text-xs font-medium text-white/60">{role}</span>
            </p>
            <p className="text-xs text-amber-200/80">{source}</p>
          </div>

          <Link
            href={quote.href}
            className={`group inline-flex min-h-11 items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/10 px-4 text-xs font-bold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-400/20 hover:text-white ${focusRing}`}
          >
            <span>{t("accueil.dailyQuote.readSource")}</span>
            <span className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none">
              <FlecheDroite size={15} />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
