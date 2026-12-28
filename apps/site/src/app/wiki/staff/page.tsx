import Link from "next/link";
import { T } from "@/components/T";
import { GatedLink } from "@/components/GatedLink";
import type { Metadata } from "next";
import { pageHero } from "@/lib/banner-config";
import { SITE_URL } from "@/lib/config";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { UnifiedStaffExplorer, type StaffTier } from "@/components/wiki/UnifiedStaffExplorer";
import { buildUnifiedStaffCatalog } from "@/lib/unified-staff-catalog";
import { withVerifiedImages } from "@/lib/wikimedia-images";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_WIKI_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { Mic, Music, Crown } from "lucide-react";
import { ToriyamaSpotlight } from "./_toriyama-spotlight";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Autour de Dragon Ball : Staff & Casting Vocal international",
  description:
    "La cartographie exhaustive des bâtisseurs de Dragon Ball en 6 niveaux : Akira Toriyama & Bird Studio, éditeurs Shueisha, animateurs et réalisateurs Toei, seiyū japonais, VF légendaire, VA américain et doublages internationaux.",
  keywords: mergeKeywords(
    [
      "staff Dragon Ball",
      "casting vocal Dragon Ball",
      "seiyu Dragon Ball",
      "doublage VF Dragon Ball",
      "Toei Animation",
      "Bird Studio",
      "Shueisha",
    ],
    DRAGON_BALL_WIKI_KEYWORDS,
  ),
  ...ogMeta({
    title: "Autour de Dragon Ball : Staff de Production & Casting Vocal — DBFR",
    description:
      "Découvrez ceux qui ont façonné Dragon Ball : Akira Toriyama, les éditeurs du Shōnen Jump, les réalisateurs Toei, le casting vocal japonais (VO), français (VF), américain (VA) et mondial.",
    canonical: "/wiki/staff",
    type: "website",
  }),
};

export default async function StaffHubPage({
  searchParams,
}: {
  searchParams?: Promise<{ tier?: string; section?: string }>;
}) {
  const heroImage = await pageHero("staff");
  const [rawContribs, rawVAs] = await Promise.all([
    dbUniverse.contributors().catch(() => []),
    dbUniverse.voiceActors().catch(() => []),
  ]);
  const dbContribs = rawContribs ?? [];
  const dbVAs = rawVAs ?? [];

  const resolvedParams = searchParams ? await searchParams : undefined;
  const initialTierParam = resolvedParams?.tier || resolvedParams?.section;
  let initialTier: StaffTier = "all";
  if (initialTierParam === "voix" || initialTierParam === "voice") initialTier = "voice_ja";
  else if (initialTierParam === "vf") initialTier = "voice_fr";
  else if (initialTierParam === "va" || initialTierParam === "en") initialTier = "voice_en";
  else if (initialTierParam === "editorial") initialTier = "editorial";
  else if (initialTierParam === "production") initialTier = "production";

  // Chaque contributeur du hub staff relie vers sa fiche dédiée `/wiki/contributors/${c.slug}`
  const unifiedCatalog = await withVerifiedImages(buildUnifiedStaffCatalog(dbContribs, dbVAs));

  return (
    <WikiIndexPage
      eyebrow={<T k="wiki.staff.eyebrow" />}
      title={<T k="wiki.staff.title" />}
      lead={<T k="wiki.staff.lead" />}
      image={heroImage}
      imageAltKey="wiki.staff.heroAlt"
      crumbs={[
        {
          label: "Autour de Dragon Ball (Staff & Créateurs)",
          display: <T k="wiki.staff.breadcrumb" />,
        },
      ]}
      contributeKey="kit.contribute.what.voice"
      jsonLd={
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Autour de Dragon Ball — L'Équipe de Production & Akira Toriyama",
          description:
            "Hub encyclopédique de l'équipe créative et de production de la franchise Dragon Ball : Akira Toriyama, éditeurs, animateurs, seiyū et compositeurs.",
          url: `${SITE_URL}/wiki/staff`,
          inLanguage: "fr",
          publisher: {
            "@type": "Organization",
            name: "Dragon Ball FR",
            url: SITE_URL,
          },
        } as never
      }
    >
      {/* 1. HERO SPOTLIGHT : AKIRA TORIYAMA (1955 — 2024) */}
      <ToriyamaSpotlight />

      {/* 2. MATRICE RELATIONNELLE DES CONTRIBUTEURS */}
      <section className="space-y-6 pt-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="font-saiyan text-2xl sm:text-3xl text-white tracking-wider">
              <T k="wiki.staff.teamTitle" />
            </h2>
            <p className="text-xs text-white/60">
              <T k="wiki.staff.teamLead" />
            </p>
          </div>
        </div>

        {/* Explorateur matriciel hiérarchique à 6 niveaux */}
        <UnifiedStaffExplorer items={unifiedCatalog} initialTier={initialTier} />
      </section>

      {/* Rails d'interconnexion wiki */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
        <GatedLink
          href="/wiki/staff?tier=voice"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-4 transition-colors hover:border-purple-500/40 hover:bg-purple-950/20"
        >
          <Mic className="size-6 shrink-0" aria-hidden />
          <div>
            <div className="text-xs font-bold text-white">
              <T k="wiki.staff.voicesTitle" />
            </div>
            <div className="text-[11px] text-white/50">
              <T k="wiki.staff.voicesHint" />
            </div>
          </div>
        </GatedLink>

        <GatedLink
          href="/wiki/music"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-4 transition-colors hover:border-rose-500/40 hover:bg-rose-950/20"
        >
          <Music className="size-6 shrink-0" aria-hidden />
          <div>
            <div className="text-xs font-bold text-white">
              <T k="wiki.staff.musicTitle" />
            </div>
            <div className="text-[11px] text-white/50">
              <T k="wiki.staff.musicHint" />
            </div>
          </div>
        </GatedLink>

        <Link
          href="/wiki/toriyama"
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-4 transition-colors hover:border-orange-500/40 hover:bg-orange-950/20"
        >
          <Crown className="size-6 shrink-0" aria-hidden />
          <div>
            <div className="text-xs font-bold text-white">Akira Toriyama</div>
            <div className="text-[11px] text-white/50">
              <T k="wiki.staff.toriyamaHint" />
            </div>
          </div>
        </Link>
      </div>
    </WikiIndexPage>
  );
}
