import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import type { Metadata } from "next";
import type { WebPage, WithContext } from "schema-dts";
import { DISCORD_INVITE, SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { T } from "@/components/T";
import { PublicOpenDataPanel } from "@/components/wiki/PublicOpenDataPanel";
import { getPublicDbCatalog } from "@/lib/public-db-catalog";
import { getPublicSupportersForCredits } from "@/lib/vip-entitlements";
import { CreditsRightsLead, CreditsSubtitle } from "./CreditsText";

export const revalidate = 300;

/** The takedown delay is a commitment: it lives here, not in the catalogue. */
const TAKEDOWN_HOURS = 48;

const CREDITS_TITLE = "Crédits & sources Dragon Ball";
const CREDITS_DESCRIPTION =
  "Crédits, attributions et sources des contenus utilisés sur DBFR. Marque Dragon Ball © Bird Studio / Shueisha / Toei Animation.";

export const metadata: Metadata = {
  title: CREDITS_TITLE,
  description: CREDITS_DESCRIPTION,
  keywords: mergeKeywords(
    ["crédits Dragon Ball", "Bird Studio", "Shueisha", "Toei Animation", "sources DBFR"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: CREDITS_TITLE,
    description: CREDITS_DESCRIPTION,
    canonical: "/credits",
    type: "website",
  }),
};

const RIGHTS_HOLDERS = [
  {
    name: "Akira Toriyama / Bird Studio",
    role: "toriyama",
    link: "https://www.bird-studio.com/",
  },
  {
    name: "Shueisha",
    role: "shueisha",
    link: "https://www.shueisha.co.jp/",
  },
  {
    name: "Toei Animation",
    role: "toei",
    link: "https://corp.toei-anim.co.jp/en/",
  },
  {
    name: "Bandai Namco Entertainment",
    role: "bandaiNamco",
    link: "https://en.bandainamcoent.eu/dragon-ball",
  },
  {
    name: "Viz Media",
    role: "viz",
    link: "https://www.viz.com/dragon-ball-super",
  },
];

const DATA_SOURCES = [
  {
    key: "dragonballApi",
    name: "dragonball-api.com",
    link: "https://dragonball-api.com/",
  },
  {
    key: "jikan",
    name: "Jikan (MyAnimeList scraper)",
    link: "https://jikan.moe/",
  },
  {
    key: "kitsu",
    name: "Kitsu",
    link: "https://kitsu.io/",
  },
  {
    key: "anilist",
    name: "AniList",
    link: "https://anilist.co/",
  },
  {
    key: "bandaiNamco",
    name: <T k="legal.credits.data.bandaiNamco.name" />,
    link: "https://en.bandainamcoent.eu/dragon-ball",
  },
];

const TECH = [
  { name: "Next.js / Vinext", link: "https://nextjs.org" },
  { name: "Bun", link: "https://bun.sh" },
  { name: "Rust / Axum", link: "https://github.com/tokio-rs/axum" },
  { name: "Cloudflare Workers & R2", link: "https://workers.cloudflare.com" },
  { name: "Tailwind CSS v4", link: "https://tailwindcss.com" },
  {
    name: "Google Sans Flex (Google Fonts)",
    link: "https://fonts.google.com/specimen/Google+Sans+Flex",
  },
  {
    name: "Noto Sans JP (Google Fonts)",
    link: "https://fonts.google.com/specimen/Noto+Sans+JP",
  },
  { name: "Better Auth", link: "https://better-auth.com" },
  { name: "Drizzle ORM", link: "https://orm.drizzle.team" },
];

export default async function CreditsPage() {
  const publicDb = await getPublicDbCatalog();
  const supporters = await getPublicSupportersForCredits(24);
  const webPageLd: WithContext<WebPage> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: CREDITS_TITLE,
    description: CREDITS_DESCRIPTION,
    url: `${SITE_URL}/credits`,
    inLanguage: "fr",
  };
  return (
    <PageShell width="narrow" rhythm="loose">
      <JsonLd data={webPageLd} />
      <PageHeader
        eyebrow={<T k="legal.eyebrow" />}
        title={<T k="legal.credits.title" />}
        subtitle={<CreditsSubtitle />}
      />

      <section className="mb-16">
        <h2 className="font-display font-bold text-[28px] text-white mb-6 border-b border-white/10 pb-3">
          <T k="legal.credits.rightsTitle" />
        </h2>
        <p className="text-[15px] text-white/65 leading-relaxed mb-6">
          <CreditsRightsLead />
        </p>
        <ul className="grid gap-3">
          {RIGHTS_HOLDERS.map((r) => (
            <li
              key={r.name}
              className="p-5 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-start justify-between gap-4"
            >
              <div>
                <a
                  href={r.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-display font-bold text-[17px] text-white hover:text-dbz-orange transition-colors"
                >
                  {r.name}
                </a>
                <p className="text-[14px] text-white/65 mt-1">
                  <T k={`legal.credits.roles.${r.role}`} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-16">
        <h2 className="font-display font-bold text-[28px] text-white mb-6 border-b border-white/10 pb-3">
          <T k="legal.credits.dataTitle" />
        </h2>
        <p className="text-[15px] text-white/65 leading-relaxed mb-6">
          <T k="legal.credits.dataLead" />
        </p>
        <ul className="grid gap-3">
          {DATA_SOURCES.map((s) => (
            <li key={s.key} className="p-5 rounded-xl bg-white/[0.04] border border-white/[0.06]">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex-1">
                  <a
                    href={s.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-display font-bold text-[17px] text-white hover:text-dbz-orange transition-colors"
                  >
                    {s.name}
                  </a>
                  <p className="text-[14px] text-white/65 mt-1">
                    <T k={`legal.credits.data.${s.key}.desc`} />
                  </p>
                </div>
                <span className="text-[11px] font-display font-semibold tracking-[0.12em] uppercase text-dbz-orange shrink-0">
                  <T k={`legal.credits.data.${s.key}.license`} />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-16">
        <h2 className="font-display font-bold text-[28px] text-white mb-6 border-b border-white/10 pb-3">
          <T k="legal.credits.techTitle" />
        </h2>
        <div className="flex flex-wrap gap-2">
          {TECH.map((t) => (
            <a
              key={t.name}
              href={t.link}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[13px] text-white/80 hover:text-white transition-colors"
            >
              {t.name}
            </a>
          ))}
        </div>
      </section>

      <section className="mb-16">
        <PublicOpenDataPanel catalog={publicDb} />
      </section>

      <section className="mb-16" aria-labelledby="credits-supporters">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
          <h2 id="credits-supporters" className="font-display font-bold text-[28px] text-white">
            <T k="legal.credits.supportersTitle" />
          </h2>
          <Link
            href="/vip"
            className="text-sm font-semibold text-dbz-orange underline underline-offset-4 hover:text-dbz-yellow"
          >
            <T k="legal.credits.supportersCta" />
          </Link>
        </div>
        <p className="text-[15px] text-white/65 leading-relaxed mb-6">
          <T k="legal.credits.supportersLead" />
        </p>
        {supporters.length > 0 ? (
          <ul className="flex flex-wrap gap-2.5">
            {supporters.map((supporter) => (
              <li
                key={supporter.name}
                className="rounded-full border border-dbz-yellow/35 bg-dbz-yellow/10 px-3.5 py-1.5 text-sm font-semibold text-white"
              >
                {supporter.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/70">
            <T k="legal.credits.supportersEmpty" />
          </p>
        )}
      </section>

      <section
        id="contact"
        className="p-8 rounded-2xl bg-dbz-orange/10 border border-dbz-orange/30"
      >
        <h2 className="font-display font-bold text-[24px] text-white mb-3">
          <T k="legal.credits.contactTitle" />
        </h2>
        <p className="text-[15px] text-white/80 leading-relaxed mb-4">
          <T k="legal.credits.contactText" values={{ hours: TAKEDOWN_HOURS }} />
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center h-10 px-5 rounded-full bg-dbz-orange hover:bg-white text-black font-display font-bold text-[13px] tracking-[0.10em] uppercase transition-colors"
          >
            <T k="legal.credits.contactDiscord" />
          </a>
          <a
            href="mailto:contact@dragonballfr.com"
            className="inline-flex items-center h-10 px-5 rounded-full border border-dbz-orange/60 bg-white/[0.06] hover:bg-dbz-orange hover:text-black text-white font-display font-bold text-[13px] tracking-[0.06em] transition-colors"
          >
            <T k="legal.credits.contactEmail" />
          </a>
          <Link
            href="/license"
            className="inline-flex items-center h-10 px-5 rounded-full border border-white/20 hover:border-white text-white font-display font-semibold text-[13px] tracking-[0.10em] uppercase transition-colors"
          >
            <T k="legal.credits.readLicence" />
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
