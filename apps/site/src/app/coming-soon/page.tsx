import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Cadenas, FlecheDroite } from "@aphrody/shenron-ui/icones";
import { effectiveOpenKeys, LAUNCH_CATEGORIES } from "@aphrody/shenron-config/wiki-launch";
import { getOpenCategoryKeys } from "@/lib/wiki-launch-config";

/** Decorative kanji per registry id (empty for new openings). */
const KANJI: Record<string, string> = {
  episodes: "話",
  movies: "映画",
  manga: "漫画",
  timeline: "年表",
  characters: "人物",
  planets: "惑星",
  sagas: "編",
  races: "種族",
  techniques: "技",
  transformations: "変身",
  games: "遊",
  databooks: "資料",
};

// Écran « section fermée » servi *à l'URL d'origine* (via rewrite du
// proxy) pour les sections wiki/tierlists encore gated en bêta — au lieu de
// renvoyer silencieusement le visiteur sur la home. Jamais indexable.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Section fermée",
  robots: { index: false, follow: true },
};

// Readable section label key (under `comingSoon.sections`) from its path (longest prefix).
const SECTION_LABELS: Record<string, string> = {
  "/wiki/characters": "characters",
  "/wiki/locations": "locations",
  "/wiki/sagas": "sagas",
  "/wiki/races": "races",
  "/wiki/transformations": "transformations",
  "/wiki/techniques": "techniques",
  "/wiki/games": "games",
  "/wiki/search": "wikiSearch",
  "/wiki": "wiki",
  "/tierlists": "tierlists",
};

function labelFor(from: string): string {
  const match = Object.keys(SECTION_LABELS)
    .filter((p) => from === p || from.startsWith(p + "/") || from.startsWith(p))
    .toSorted((a, b) => b.length - a.length)[0];
  return match ? SECTION_LABELS[match] : "fallback";
}

// Sections déjà ouvertes au public (miroir de WIKI_OPEN dans proxy.ts).
export default async function WikiComingSoonPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from = "" } = await searchParams;
  // Sections déjà ouvertes = source unique (config DB), plus de liste en dur.
  const open = effectiveOpenKeys(await getOpenCategoryKeys());
  const entries = await getTranslations("launchEntries");
  const OPEN_SECTIONS = LAUNCH_CATEGORIES.filter((c) => c.href && open.has(c.key)).map((c) => ({
    href: c.href as string,
    label: entries(`${c.key}.label`),
    kanji: KANJI[c.key] ?? "",
  }));
  const t = await getTranslations("comingSoon");
  const label = t(`sections.${labelFor(from)}`);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
      <div className="dbz-panel relative w-full overflow-hidden p-10">
        <div className="screentone pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative z-10">
          <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border-2 border-dbz-orange/40 bg-dbz-orange/10">
            <Cadenas className="h-7 w-7 text-dbz-orange" />
          </span>
          <p className="mb-3 font-scouter text-[11px] uppercase tracking-[0.35em] text-dbz-orange">
            {t("badge")}
          </p>
          <h1 className="mb-4 font-saiyan text-4xl uppercase tracking-widest text-white sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mx-auto mb-8 max-w-xl text-gray-300">{t("lead", { section: label })}</p>

          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {OPEN_SECTIONS.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className="dbz-panel group flex flex-col items-center gap-2 border border-dbz-border p-4 transition-colors hover:border-dbz-orange"
              >
                <span className="font-jp text-2xl text-dbz-blue-light transition-colors group-hover:text-dbz-orange">
                  {s.kanji}
                </span>
                <span className="font-saiyan text-xs uppercase tracking-wider text-gray-200 group-hover:text-white">
                  {s.label}
                </span>
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/" className="dbz-button inline-flex items-center gap-2">
              {t("backHome")}
              <FlecheDroite className="h-4 w-4" />
            </Link>
            <Link href="/wiki/timeline" className="dbz-button-ghost">
              {t("seeTimeline")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
