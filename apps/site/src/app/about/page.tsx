import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import type { AboutPage as AboutPageSchema, WithContext } from "schema-dts";
import React from "react";
import { PageHero } from "@/components/PageHero";
import Link from "next/link";
import { Bouclier, Bulle, Etincelle, Groupe, Livre, Recompense } from "@aphrody/shenron-ui/icones";
import { DISCORD_INVITE, SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS } from "@/lib/seo-keywords";
import { T } from "@/components/T";
import { PublicOpenDataPanel } from "@/components/wiki/PublicOpenDataPanel";
import { getPublicDbCatalog } from "@/lib/public-db-catalog";

export const revalidate = 300;

/** The original manga runs to 42 volumes: a fact of the work, kept out of the catalogue. */
const MANGA_VOLUMES = 42;

const ABOUT_TITLE = "À propos de Dragon Ball France";
const ABOUT_DESCRIPTION =
  "Découvrez DBFR, le hub communautaire français dédié à l'univers de Dragon Ball. Wiki sourcé, bot Discord Shenron et communauté active.";

export const metadata: Metadata = {
  title: ABOUT_TITLE,
  description: ABOUT_DESCRIPTION,
  keywords: [...DRAGON_BALL_CORE_KEYWORDS],
  ...ogMeta({
    title: ABOUT_TITLE,
    description: ABOUT_DESCRIPTION,
    canonical: "/about",
    type: "website",
  }),
};

export default async function AboutPage() {
  const publicDb = await getPublicDbCatalog();
  const aboutLd: WithContext<AboutPageSchema> = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: ABOUT_TITLE,
    description: ABOUT_DESCRIPTION,
    url: `${SITE_URL}/about`,
    inLanguage: "fr",
  };
  return (
    <>
      <JsonLd data={aboutLd} />
      <PageHero
        eyebrow={<T k="about.eyebrow" />}
        title={<T k="about.title" />}
        lead={<T k="about.lead" />}
      />
      <PageShell width="narrow" rhythm="loose" className="space-y-20">
        {/* Les Piliers */}
        <section className="grid gap-6 md:grid-cols-3">
          <div className="dbz-panel p-6 bg-dbz-card/30 border border-white/5 flex flex-col justify-between group hover:border-dbz-orange/30 transition-all duration-300">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-dbz-orange/10 flex items-center justify-center text-dbz-orange">
                <Livre className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-display font-bold text-white group-hover:text-dbz-orange transition-colors">
                <T k="about.archivesTitle" />
              </h2>
              <p className="text-sm text-zinc-400 font-sans leading-relaxed">
                <T k="about.archivesText" />
              </p>
            </div>
            <Link
              href="/wiki"
              className="text-xs font-bold text-dbz-orange uppercase tracking-wider mt-6 inline-flex min-h-6 items-center gap-1"
            >
              <T k="about.exploreBase" /> →
            </Link>
          </div>

          <div className="dbz-panel p-6 bg-dbz-card/40 border border-white/10 flex flex-col justify-between group hover:border-dbz-orange/40 transition-all duration-300">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-300">
                <Etincelle className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-display font-bold text-white group-hover:text-amber-300 transition-colors">
                <T k="about.ecosystemTitle" />
              </h2>
              <p className="text-sm text-white/80 font-sans leading-relaxed">
                <T k="about.ecosystemText" />
              </p>
            </div>
            <Link
              href="/personas"
              className="text-xs font-bold text-amber-300 uppercase tracking-wider mt-6 inline-flex min-h-6 items-center gap-1 hover:underline"
            >
              <T k="about.seeGuardians" /> →
            </Link>
          </div>

          <div className="dbz-panel p-6 bg-dbz-card/40 border border-white/10 flex flex-col justify-between group hover:border-dbz-orange/40 transition-all duration-300">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-cyan-500/15 flex items-center justify-center text-cyan-300">
                <Groupe className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-display font-bold text-white group-hover:text-cyan-300 transition-colors">
                <T k="about.communityTitle" />
              </h2>
              <p className="text-sm text-white/80 font-sans leading-relaxed">
                <T k="about.communityText" />
              </p>
            </div>
            <a
              href={DISCORD_INVITE}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-cyan-300 uppercase tracking-wider mt-6 inline-flex min-h-6 items-center gap-1 hover:underline"
            >
              <T k="home.joinServer" /> →
            </a>
          </div>
        </section>

        {/* Notre Vision */}
        <section className="dbz-panel p-8 md:p-12 bg-dbz-card/30 border border-white/10 backdrop-blur-md relative overflow-hidden">
          <div className="relative z-10 grid md:grid-cols-2 gap-8 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-dbz-orange/30 bg-dbz-orange/15 text-dbz-orange text-xs font-display font-semibold uppercase tracking-wider">
                <Recompense className="w-3.5 h-3.5" />
                <T k="about.philosophyBadge" />
              </div>
              <h2 className="text-3xl font-display font-bold text-white">
                <T k="about.philosophyTitle" />
              </h2>
              <p className="text-sm text-white/80 font-sans leading-relaxed">
                <T k="about.philosophyGenerations" />
              </p>
              <p className="text-sm text-white/80 font-sans leading-relaxed">
                <T k="about.philosophyRespect" />
              </p>
            </div>

            {/* Valeurs / Liste */}
            <div className="space-y-4">
              <div className="flex gap-4 items-start p-4 rounded-xl bg-black/40 border border-white/10">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-300 shrink-0 mt-0.5">
                  <Bouclier className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-display font-bold text-white">
                    <T k="about.canonTitle" />
                  </h3>
                  <p className="text-xs text-white/75 font-sans mt-0.5">
                    <T k="about.canonText" values={{ volumes: MANGA_VOLUMES }} />
                  </p>
                </div>
              </div>
              <div className="flex gap-4 items-start p-4 rounded-xl bg-black/40 border border-white/10">
                <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
                  <Bulle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-display font-bold text-white">
                    <T k="about.sharingTitle" />
                  </h3>
                  <p className="text-xs text-white/75 font-sans mt-0.5">
                    <T k="about.sharingText" />
                  </p>
                </div>
              </div>
              <div className="flex gap-4 items-start p-4 rounded-xl bg-black/40 border border-white/10">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/15 flex items-center justify-center text-cyan-300 shrink-0 mt-0.5">
                  <Recompense className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-display font-bold text-white">
                    <T k="about.researchTitle" />
                  </h3>
                  <p className="text-xs text-white/75 font-sans mt-0.5">
                    <T k="about.researchText" />
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Données ouvertes & API publique */}
        <PublicOpenDataPanel catalog={publicDb} showTables />

        {/* Appel à l'action */}
        <section className="text-center space-y-6 max-w-xl mx-auto py-8">
          <h3 className="text-2xl font-display font-bold text-white">
            <T k="about.ctaTitle" />
          </h3>
          <p className="text-sm text-white/80 font-sans leading-relaxed">
            <T k="about.ctaText" />
          </p>
          <div className="flex justify-center gap-4">
            <a
              href={DISCORD_INVITE}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-2.5 rounded-xl bg-dbz-orange hover:bg-white text-black font-display font-bold text-xs tracking-wider uppercase transition-all hover:scale-105 active:scale-98 shadow-lg shadow-dbz-orange/20"
            >
              <T k="footer.joinDiscord" />
            </a>
            <Link
              href="/wiki"
              className="px-6 py-2.5 rounded-xl border border-white/15 hover:border-white/30 text-white font-display font-bold text-xs tracking-wider uppercase transition-all hover:scale-105 active:scale-98 bg-white/5"
            >
              <T k="about.exploreEncyclopedia" />
            </Link>
          </div>
        </section>
      </PageShell>
    </>
  );
}
