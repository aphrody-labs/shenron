import type { Metadata } from "next";
import { Music } from "lucide-react";
import { dbUniverse } from "@/lib/db-universe";
import { SoundtracksGrid } from "@/components/wiki/SoundtracksGrid";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { ogMeta } from "@/lib/og";
import { mediaCanonicalUrl } from "@/lib/tv";
import { pageHero } from "@/lib/banner-config";
import { T } from "@/components/T";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Musiques, Génériques & OST de Dragon Ball",
  description:
    "La discographie officielle et les thèmes cultes de Dragon Ball : Cha-La Head-Cha-La, Makafushigi Adventure!, Dan Dan Kokoro Hikareteku, Genkai Toppa x Survivor, Blizzard et compositions symphoniques.",
  ...ogMeta({
    title: "Musiques & Bandes Originales — Dragon Ball FR",
    description:
      "Explorez les génériques d'ouverture, chansons d'insertion des combats et thèmes orchestraux de Dragon Ball, Z, GT, Super et Daima.",
    type: "website",
    canonical: mediaCanonicalUrl("/music"),
  }),
};

export default async function SoundtracksIndexPage() {
  const soundtracks = (await dbUniverse.soundtracks()) ?? [];
  const heroImage = await pageHero("musiques");

  return (
    <WikiIndexPage
      eyebrow={<T k="wikiExplorer.home" />}
      title={<T k="wiki.musicHub.title" />}
      lead={<T k="wiki.musicHub.lead" />}
      image={heroImage}
      imageAltKey="wiki.musicHub.heroAlt"
      crumbs={[{ label: "Musiques & OST", display: <T k="wikiExplorer.categories.music" /> }]}
      contributeKey="kit.contribute.what.music"
    >
      <div className="rounded-2xl border border-white/10 bg-gradient-to-r from-rose-950/20 via-black/40 to-transparent p-5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Music className="size-6 shrink-0" aria-hidden />
          <div>
            <h2 className="text-sm font-bold text-white">
              <T k="wiki.musicHub.introTitle" />
            </h2>
            <p className="text-xs text-white/60">
              <T k="wiki.musicHub.introBody" />
            </p>
          </div>
        </div>
      </div>

      <SoundtracksGrid soundtracks={soundtracks} fallbackImage={heroImage} />
    </WikiIndexPage>
  );
}
