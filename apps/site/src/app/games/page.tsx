// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { VideoGame, WithContext } from "schema-dts";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { sql } from "drizzle-orm";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { JsonLd } from "@/components/JsonLd";
import {
  DragonBallArenaGame,
  type ArenaFighter,
  type ArenaStage,
  type StoryBossStage,
} from "@/components/games/DragonBallArenaGame";
import { SITE_URL } from "@/lib/config";
import { db } from "@/lib/db";
import { dbUniverse } from "@/lib/db-universe";
import { assetUrl } from "@/lib/assets";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_GAMES_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";

export const revalidate = 600;

const ARENA_TITLE = "Tenkaichi Arena — Jeu Dragon Ball";
const ARENA_DESCRIPTION =
  "Affrontez les guerriers de l'encyclopédie Dragon Ball en Duel 1v1, Mode Histoire Boss Raid, Tournoi Tenkaichi, Entraînement et Arène WebGPU 3D avec les vraies données et arènes DBFR.";

export const metadata: Metadata = {
  title: ARENA_TITLE,
  description: ARENA_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "Tenkaichi Arena",
      "jeu Dragon Ball navigateur",
      "jeu de combat Dragon Ball",
      "Tournoi Tenkaichi",
      "Boss Raid Dragon Ball",
    ],
    DRAGON_BALL_GAMES_KEYWORDS,
  ),
  ...ogMeta({
    title: "Tenkaichi Arena — Dragon Ball — DBFR",
    description:
      "Duel 1v1, Mode Histoire Boss Raid, Tournoi Tenkaichi et Arène WebGPU alimentés par les personnages, techniques et arènes Dragon Ball.",
    canonical: "/games",
    type: "website",
  }),
};

function toCdnUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\/(?:tv\.dragonballfr\.com|dbmedia\.fun)\/assets\//i.test(trimmed)) {
    return trimmed.replace(
      /^https?:\/\/(?:tv\.dragonballfr\.com|dbmedia\.fun)\/assets\//i,
      "https://cdn.dbmedia.fun/assets/",
    );
  }
  return assetUrl(trimmed) ?? trimmed;
}

interface RawChar {
  slug?: string;
  name?: string | null;
  race?: string | null;
  ki?: string | null;
  image?: string | null;
}

interface RawTech {
  name?: string | null;
}

interface RawTransform {
  name?: string | null;
}

function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows: unknown }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

const AURA_PALETTE = ["#fe8648", "#38bdf8", "#a855f7", "#facc15", "#ef4444", "#22c55e"] as const;

interface BossBlueprint {
  slug: string;
  fallbackName: string;
  sagaTitle: string;
  sagaQuery: string;
  auraHex: string;
  ultimate: string;
  powerLabel: string;
  difficulty: number;
  transformations: string[];
}

const STORY_BOSS_BLUEPRINTS: readonly BossBlueprint[] = [
  {
    slug: "raditz",
    fallbackName: "Raditz",
    sagaTitle: "Saga Saiyan — L'Envahisseur",
    sagaQuery: "saiyan",
    auraHex: "#a855f7",
    ultimate: "Double Sunday",
    powerLabel: "1 500",
    difficulty: 1,
    transformations: ["Full Power"],
  },
  {
    slug: "vegeta",
    fallbackName: "Vegeta",
    sagaTitle: "Saga Saiyan — Le Prince des Saiyans",
    sagaQuery: "saiyan",
    auraHex: "#38bdf8",
    ultimate: "Garric Ho",
    powerLabel: "18 000",
    difficulty: 2,
    transformations: ["Super Saiyan", "Super Saiyan Blue"],
  },
  {
    slug: "freezer",
    fallbackName: "Freezer",
    sagaTitle: "Saga Namek — L'Empereur Galactique",
    sagaQuery: "namek",
    auraHex: "#c084fc",
    ultimate: "Death Ball",
    powerLabel: "120 000 000",
    difficulty: 3,
    transformations: ["Forme Finale", "Golden Freezer"],
  },
  {
    slug: "cell",
    fallbackName: "Cell",
    sagaTitle: "Saga Cyborgs — Cell Games",
    sagaQuery: "cell",
    auraHex: "#22c55e",
    ultimate: "Solar Kamehameha",
    powerLabel: "Parfait",
    difficulty: 4,
    transformations: ["Cell Parfait", "Super Cell Parfait"],
  },
  {
    slug: "majin-boo",
    fallbackName: "Majin Boo",
    sagaTitle: "Saga Majin Boo — Le Démon Primordial",
    sagaQuery: "boo",
    auraHex: "#f472b6",
    ultimate: "Planet Burst",
    powerLabel: "Cataclysmique",
    difficulty: 5,
    transformations: ["Super Boo", "Kid Boo"],
  },
  {
    slug: "beerus",
    fallbackName: "Beerus",
    sagaTitle: "Battle of Gods — Le Dieu de la Destruction",
    sagaQuery: "beerus",
    auraHex: "#a855f7",
    ultimate: "Hakai",
    powerLabel: "Divin",
    difficulty: 6,
    transformations: ["Éveil Divin", "Hakai Maximal"],
  },
  {
    slug: "broly",
    fallbackName: "Broly",
    sagaTitle: "Dragon Ball Super: Broly — Le Saiyan Légendaire",
    sagaQuery: "broly",
    auraHex: "#4ade80",
    ultimate: "Gigantic Roar",
    powerLabel: "Hors-Norme",
    difficulty: 7,
    transformations: ["Furie Ikari", "Super Saiyan Légendaire"],
  },
];

export default async function GamesPage() {
  // Sequential DB queries on Hyperdrive transaction pooler (never Promise.all of db.execute on one client).
  const rawChars = await db
    .execute(sql`
      SELECT slug, name, race, ki, image FROM bot.db_characters
      WHERE visible = true AND image IS NOT NULL AND image <> ''
      ORDER BY id ASC LIMIT 64
    `)
    .catch(() => []);
  const rawBosses = await db
    .execute(sql`
      SELECT slug, name, race, ki, image FROM bot.db_characters
      WHERE visible = true AND image IS NOT NULL AND image <> ''
        AND slug IN ('raditz', 'vegeta', 'freezer', 'cell', 'majin-boo', 'beerus', 'broly')
      ORDER BY id ASC
    `)
    .catch(() => []);
  const rawTechs = await db
    .execute(sql`
      SELECT name FROM bot.db_techniques
      WHERE visible = true AND name IS NOT NULL AND name <> ''
      ORDER BY id ASC LIMIT 40
    `)
    .catch(() => []);
  const rawTransforms = await db
    .execute(sql`
      SELECT name FROM bot.db_transformations
      WHERE visible = true AND name IS NOT NULL AND name <> ''
      ORDER BY id ASC LIMIT 16
    `)
    .catch(() => []);

  const locations =
    typeof dbUniverse.locations === "function" ? await dbUniverse.locations().catch(() => []) : [];
  const sagas =
    typeof dbUniverse.sagas === "function" ? await dbUniverse.sagas().catch(() => null) : null;

  const techniques = rowsOf<RawTech>(rawTechs)
    .map((t) => String(t.name ?? "").trim())
    .filter(Boolean);
  const defaultTransforms = rowsOf<RawTransform>(rawTransforms)
    .map((t) => String(t.name ?? "").trim())
    .filter(Boolean);

  const fallbackUltimates = [
    "Kamehameha",
    "Final Flash",
    "Makankosappo",
    "Genkidama",
    "Death Ball",
    "Hakai",
  ];
  const transformPool =
    defaultTransforms.length >= 3
      ? defaultTransforms.slice(0, 6)
      : [
          "Super Saiyan",
          "Super Saiyan 2",
          "Super Saiyan God",
          "Super Saiyan Blue",
          "Ultra Instinct",
        ];

  const mergedChars: RawChar[] = [];
  const seenSlugs = new Set<string>();
  for (const row of [...rowsOf<RawChar>(rawChars), ...rowsOf<RawChar>(rawBosses)]) {
    const slug = String(row.slug ?? "").trim();
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    mergedChars.push(row);
  }

  const bossBlueprintMap = new Map(STORY_BOSS_BLUEPRINTS.map((b) => [b.slug, b]));

  const fighters: ArenaFighter[] = mergedChars
    .filter((c) => Boolean(c.image && c.name))
    .map((c, idx) => {
      const slug = String(c.slug ?? idx);
      const bp = bossBlueprintMap.get(slug);
      const kiRaw = String(c.ki ?? "").trim();
      const digits = kiRaw.replace(/[^0-9]/g, "");
      const power = bp
        ? Math.min(100, 40 + bp.difficulty * 9)
        : digits
          ? Math.min(100, Math.max(15, digits.length * 10))
          : 45 + (idx % 35);
      return {
        id: slug,
        name: String(c.name ?? `Combattant ${idx + 1}`),
        race: String(c.race ?? "Guerrier"),
        ki: kiRaw || bp?.powerLabel || "Inconnu",
        power,
        image: toCdnUrl(String(c.image)),
        auraHex: bp?.auraHex ?? AURA_PALETTE[idx % AURA_PALETTE.length]!,
        ultimate:
          bp?.ultimate ??
          techniques[idx % Math.max(1, techniques.length)] ??
          fallbackUltimates[idx % fallbackUltimates.length]!,
        transformations: bp?.transformations ?? transformPool.slice(0, 4),
      };
    });

  const stages: ArenaStage[] = [
    {
      id: "tenkaichi-budokai",
      name: "Tenkaichi Budokai",
      subtitle: "Ring du 23e Tournoi mondial",
      image: "",
    },
    {
      id: "planete-namek",
      name: "Planète Namek",
      subtitle: "Ciel émeraude & archipel",
      image: "",
    },
    {
      id: "planete-beerus",
      name: "Planète de Beerus",
      subtitle: "Nébuleuse divine de l'Univers 7",
      image: "",
    },
    {
      id: "salle-esprit-temps",
      name: "Salle de l'Esprit et du Temps",
      subtitle: "Dimension blanche infinie",
      image: "",
    },
    {
      id: "tournoi-du-pouvoir",
      name: "Arène du Tournoi du Pouvoir",
      subtitle: "Monde du Néant",
      image: "",
    },
    {
      id: "terres-desolees",
      name: "Terres Désolées (Wasteland)",
      subtitle: "Canyon rocheux — Saga Saiyan",
      image: "",
    },
    ...(sagas?.sagas ?? [])
      .filter((s) => Boolean(s.image) && !/map|carte|guide/i.test(s.image!))
      .slice(0, 10)
      .map((s) => ({
        id: s.slug,
        name: s.name,
        subtitle: s.series ?? "Saga Dragon Ball",
        image: toCdnUrl(s.image!),
      })),
  ];

  const fighterById = new Map(fighters.map((f) => [f.id, f]));
  const storyStages: StoryBossStage[] = STORY_BOSS_BLUEPRINTS.map((bp, index) => {
    const matchedFighter =
      fighterById.get(bp.slug) ?? fighters[index % Math.max(1, fighters.length)];
    const matchedStage =
      stages.find(
        (st) =>
          st.id.toLowerCase().includes(bp.sagaQuery) ||
          st.name.toLowerCase().includes(bp.sagaQuery),
      ) ?? stages[index % Math.max(1, stages.length)];
    return {
      step: index + 1,
      sagaTitle: bp.sagaTitle,
      bossId: matchedFighter?.id ?? bp.slug,
      bossName: matchedFighter?.name ?? bp.fallbackName,
      bossImage: matchedFighter?.image ?? "",
      stageId: matchedStage?.id ?? "",
      stageName: matchedStage?.name ?? bp.sagaTitle,
      powerLabel: bp.powerLabel,
      auraHex: bp.auraHex,
      difficulty: bp.difficulty,
    };
  });

  const gpuManifest = {
    stages: stages.slice(0, 16).map((s) => ({ id: s.id, textureUrl: s.image })),
    fighters: fighters.slice(0, 24).map((f, idx) => ({
      id: f.id,
      textureUrl: f.image,
      auraRgb: (idx % 2 === 0 ? [1.0, 0.65, 0.1] : [0.75, 0.3, 1.0]) as [number, number, number],
    })),
    arenaWsUrl: "/arena-ws",
  };

  const videoGameLd: WithContext<VideoGame> = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: ARENA_TITLE,
    description: ARENA_DESCRIPTION,
    url: `${SITE_URL}/games`,
    genre: ["Fighting", "Action"],
    gamePlatform: "Web Browser",
    applicationCategory: "Game",
    inLanguage: "fr",
    publisher: {
      "@type": "Organization",
      name: "Dragon Ball France",
      url: SITE_URL,
    },
  };

  const tRyoki = await getTranslations("ryokiArena");

  return (
    <PageShell rhythm="tight">
      <JsonLd data={videoGameLd} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-amber-400/80 bg-gradient-to-r from-purple-950 via-indigo-950 to-slate-950 px-5 py-3.5 text-white shadow-lg">
        <div>
          <div className="text-[11px] font-black uppercase tracking-widest text-amber-300">
            {tRyoki("bannerBadge")}
          </div>
          <div className="text-lg font-black uppercase tracking-wide text-white">
            {tRyoki("bannerTitle")}
          </div>
          <div className="text-xs text-slate-300">
            {tRyoki("bannerDesc")}
          </div>
        </div>
        <Link
          href="/dragon-pixel"
          className="rounded-full border-2 border-amber-300 bg-amber-400 px-5 py-2 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:brightness-110"
        >
          {tRyoki("bannerCta")}
        </Link>
      </div>
      <DragonBallArenaGame
        fighters={fighters}
        stages={stages}
        techniques={techniques}
        storyStages={storyStages}
        gpuManifest={gpuManifest}
      />
    </PageShell>
  );
}
