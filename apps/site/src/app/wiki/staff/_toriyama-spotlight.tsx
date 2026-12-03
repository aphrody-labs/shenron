"use client";

/**
 * Akira Toriyama spotlight of the staff hub. A client leaf so the static page
 * stays cached while its labels (aria-label, rich text) follow the reader's
 * language.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { DRAGON_BALL_TANKOBON } from "@aphrody/shenron-config/manga-catalogue";
import { Sparkles, Award, ArrowRight } from "lucide-react";

export function ToriyamaSpotlight() {
  const t = useTranslations("wiki.staff.spotlight");
  return (
    <section
      aria-label={t("label")}
      className="relative overflow-hidden rounded-3xl border-2 border-orange-500/40 bg-gradient-to-br from-amber-950/40 via-black/80 to-black p-6 sm:p-10 shadow-2xl backdrop-blur-2xl"
    >
      {/* Archive portrait, deliberately faded: it accompanies the anthology link
          without competing with the text or inventing an illustration. */}
      <img
        src="/sprites/harvest/SSJ_Blue_Goku_and_Vegeta_design_sheet_by_Akira_Toriyama.jpg"
        loading="lazy"
        decoding="async"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-1/2 object-cover object-top opacity-20 [mask-image:linear-gradient(to_right,transparent,black_42%)]"
      />

      <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-orange-400">
            <Sparkles className="h-3.5 w-3.5" /> {t("kicker")}
          </div>

          <h2 className="font-saiyan text-4xl sm:text-5xl lg:text-6xl text-white tracking-wide uppercase">
            Akira Toriyama
          </h2>
          <div className="flex items-center gap-3 text-sm text-white/60">
            <span className="font-jp text-lg text-amber-300 font-bold">鳥山 明</span>
            <span>·</span>
            <span className="font-mono text-white/50">{t("lifespan")}</span>
          </div>

          <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-white/80">
            {t.rich("bio", { ...DRAGON_BALL_TANKOBON, em: (chunks) => <em>{chunks}</em> })}
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="text-xs uppercase font-bold text-white/60">{t("mangaLabel")}</div>
              <div className="mt-0.5 font-bold text-sm text-white">
                {t("mangaValue", DRAGON_BALL_TANKOBON)}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="text-xs uppercase font-bold text-white/60">{t("studioLabel")}</div>
              <div className="mt-0.5 font-bold text-sm text-orange-300">{t("studioValue")}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="text-xs uppercase font-bold text-white/60">{t("editorLabel")}</div>
              <div className="mt-0.5 font-bold text-sm text-white">Kazuhiko Torishima</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="text-xs uppercase font-bold text-white/60">{t("awardLabel")}</div>
              <div className="mt-0.5 font-bold text-xs text-amber-300 flex items-center gap-1">
                <Award className="h-3.5 w-3.5 shrink-0" /> {t("awardValue")}
              </div>
            </div>
          </div>

          <blockquote className="border-l-2 border-orange-500/50 pl-4 text-xs italic text-white/70">
            {t("quote")}
            <span className="block mt-1 font-semibold text-white/40 not-italic">
              {t("quoteSource")}
            </span>
          </blockquote>
        </div>

        <div className="flex flex-col items-center lg:items-end justify-center shrink-0">
          <Link
            href="/wiki/toriyama"
            className="group relative inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 px-6 py-4 font-bold text-white shadow-xl shadow-orange-950/50 transition-all hover:scale-105 hover:from-orange-500 hover:to-amber-500"
          >
            <span>{t("cta")}</span>
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </Link>
          <span className="mt-2 text-[11px] text-white/40">{t("ctaHint")}</span>
        </div>
      </div>
    </section>
  );
}
