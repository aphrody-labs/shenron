"use client";

import { useState } from "react";
import Link from "next/link";
import {
  DragonBallSphere,
  KintoUnCloud,
  ShenronSilhouette,
  ToriyamaEmblem,
} from "@aphrody/shenron-ui/toriyama";

interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  subtitle: string;
  era: string;
  source: string;
  universe: "portrait" | "atelier" | "dr-slump" | "dragon-ball" | "signature";
  aspect?: "portrait" | "landscape" | "wide";
}

interface TimelineMilestone {
  year: string;
  title: string;
  titleJa?: string;
  description: string;
  universe: "dr-slump" | "dragon-ball" | "games" | "modern";
  badge: string;
}

const GALLERY_ITEMS: ReadonlyArray<GalleryItem> = [
  {
    id: "portrait-main",
    src: "/images/toriyama/akira-toriyama-portrait.jpg",
    alt: "Portrait photographique d'Akira Toriyama",
    title: "Akira Toriyama (鳥山 明)",
    subtitle: "Le créateur de Dr. Slump et Dragon Ball",
    era: "Portrait d'archive",
    source: "Wikimedia Commons",
    universe: "portrait",
    aspect: "portrait",
  },
  {
    id: "studio-1982",
    src: "/images/toriyama/akira-toriyama-1982.jpg",
    alt: "Akira Toriyama à sa table à dessin en 1982",
    title: "À la table à dessin (1982)",
    subtitle: "Période Dr. Slump, au rythme du Weekly Shōnen Jump",
    era: "1982 · Nagoya / Aichi",
    source: "Archive 1982 · Shūeisha",
    universe: "atelier",
    aspect: "portrait",
  },
  {
    id: "bird-studio",
    src: "/images/toriyama/bird-studio.jpg",
    alt: "Bâtiment du Bird Studio à Kiyosu, préfecture d'Aichi",
    title: "Bird Studio (バードスタジオ)",
    subtitle: "Le sanctuaire créatif fondé en 1983 à Kiyosu (Aichi)",
    era: "Fondé en 1983",
    source: "Wikimedia Commons",
    universe: "atelier",
    aspect: "landscape",
  },
  {
    id: "dr-slump",
    src: "/images/toriyama/dr-slump.jpg",
    alt: "Univers Dr. Slump et Village Pingouin d'Akira Toriyama",
    title: "L'esprit Dr. Slump & Village Pingouin",
    subtitle: "Humour décalé, engins mécaniques et Prix Shōgakukan 1981",
    era: "1980–1984",
    source: "Wikimedia Commons",
    universe: "dr-slump",
    aspect: "portrait",
  },
  {
    id: "design-sheet",
    src: "/sprites/harvest/SSJ_Blue_Goku_and_Vegeta_design_sheet_by_Akira_Toriyama.jpg",
    alt: "Feuille de design de Son Goku et Vegeta Super Saiyan Blue par Akira Toriyama",
    title: "Design Sheet — Goku & Vegeta",
    subtitle: "Croquis de conception directe par Akira Toriyama pour l'ère moderne",
    era: "Ère Dragon Ball Super",
    source: "Bird Studio / Shūeisha",
    universe: "dragon-ball",
    aspect: "landscape",
  },
  {
    id: "signature",
    src: "/images/toriyama/signature-akira-toriyama.svg",
    alt: "Signature manuscrite d'Akira Toriyama",
    title: "La signature d'Akira Toriyama",
    subtitle: "La griffe qui a marqué quatre décennies de manga et de jeu vidéo",
    era: "1978–2024",
    source: "Wikimedia Commons",
    universe: "signature",
    aspect: "landscape",
  },
];

const MILESTONES: ReadonlyArray<TimelineMilestone> = [
  {
    year: "1955",
    title: "Naissance à Nagoya (préfecture d'Aichi)",
    titleJa: "1955年4月5日 誕生",
    description:
      "Akira Toriyama naît le 5 avril 1955. Passionné très tôt par le dessin, le cinéma et la mécanique, il fait ses débuts professionnels dans le Weekly Shōnen Jump en 1978 avec Wonder Island.",
    universe: "dr-slump",
    badge: "Origines",
  },
  {
    year: "1980–1984",
    title: "Dr. Slump & le triomphe du Village Pingouin",
    titleJa: "Dr.スランプ",
    description:
      "Publié sur 18 tomes, Dr. Slump impose son trait vif, son humour absurde et son sens unique du design mécanique. L'œuvre remporte le Prix Shōgakukan en 1981 et devient un phénomène national.",
    universe: "dr-slump",
    badge: "Dr. Slump",
  },
  {
    year: "1983",
    title: "Fondation de Bird Studio",
    titleJa: "バードスタジオ設立",
    description:
      "Il crée son propre studio, Bird Studio (jeu de mots sur « Tori », oiseau), dans la préfecture d'Aichi, loin de l'agitation de Tokyo.",
    universe: "dr-slump",
    badge: "Bird Studio",
  },
  {
    year: "1984–1995",
    title: "Dragon Ball — 519 chapitres, 42 tomes",
    titleJa: "ドラゴンボール",
    description:
      "Du n°51 de 1984 au n°25 de 1995 du Weekly Shōnen Jump, Toriyama dessine sans relâche l'odyssée de Son Goku pendant dix ans et demi, redéfinissant à jamais le manga shōnen mondial.",
    universe: "dragon-ball",
    badge: "Dragon Ball",
  },
  {
    year: "1986–1995",
    title: "Dragon Quest & Chrono Trigger",
    titleJa: "ドラゴンクエスト・クロノ・トリガー",
    description:
      "En parallèle du manga, il conçoit les personnages et monstres emblématiques de Dragon Quest (dès 1986) puis les héros de Chrono Trigger (1995), façonnant l'imaginaire du RPG japonais.",
    universe: "games",
    badge: "Jeux vidéo",
  },
  {
    year: "2000–2013",
    title: "Sand Land & Jaco the Galactic Patrolman",
    titleJa: "SAND LAND・銀河パトロール ジャコ",
    description:
      "Il signe des récits courts ciselés comme Sand Land (2000) puis revient à l'univers de Dragon Ball avec Jaco the Galactic Patrolman (2013), suivi de Dragon Ball Minus.",
    universe: "games",
    badge: "One-shots",
  },
  {
    year: "2013–2022",
    title: "La renaissance moderne : Battle of Gods à Super Hero",
    titleJa: "ドラゴンボール超",
    description:
      "Toriyama reprend la plume pour les scénarios et designs des films Battle of Gods (2013), La Résurrection de F (2015), Broly (2018) et Super Hero (2022), ainsi que la trame originale de Dragon Ball Super.",
    universe: "modern",
    badge: "Dragon Ball Super",
  },
  {
    year: "2024",
    title: "Dragon Ball Daima & Hommage éternel (1er mars 2024)",
    titleJa: "ドラゴンボールDAIMA · ありがとう鳥山先生",
    description:
      "Akira Toriyama s'éteint le 1er mars 2024 à l'âge de 68 ans, laissant en ultime cadeau Dragon Ball Daima, dont il a imaginé l'histoire originale et les designs des personnages.",
    universe: "modern",
    badge: "Héritage éternel",
  },
];

const UNIVERSE_STYLES: Record<
  TimelineMilestone["universe"],
  { pill: string; dot: string; border: string; glow: string }
> = {
  "dr-slump": {
    pill: "border-pink-400/40 bg-pink-500/15 text-pink-200",
    dot: "bg-gradient-to-br from-pink-400 to-sky-400 shadow-[0_0_14px_rgba(244,114,182,0.7)]",
    border: "hover:border-pink-400/50",
    glow: "from-pink-500/10 via-sky-500/5 to-transparent",
  },
  "dragon-ball": {
    pill: "border-dbz-orange/50 bg-dbz-orange/15 text-dbz-gold",
    dot: "bg-gradient-to-br from-dbz-gold to-dbz-orange shadow-[0_0_14px_rgba(255,140,0,0.75)]",
    border: "hover:border-dbz-orange/60",
    glow: "from-dbz-orange/12 via-dbz-gold/5 to-transparent",
  },
  games: {
    pill: "border-sky-400/40 bg-sky-500/15 text-sky-200",
    dot: "bg-gradient-to-br from-sky-400 to-emerald-400 shadow-[0_0_14px_rgba(56,189,248,0.7)]",
    border: "hover:border-sky-400/50",
    glow: "from-sky-500/10 via-emerald-500/5 to-transparent",
  },
  modern: {
    pill: "border-amber-300/50 bg-amber-400/15 text-amber-200",
    dot: "bg-gradient-to-br from-amber-300 to-purple-400 shadow-[0_0_14px_rgba(251,191,36,0.75)]",
    border: "hover:border-amber-300/60",
    glow: "from-amber-400/12 via-purple-500/5 to-transparent",
  },
};

function AraleCapBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-400/40 bg-gradient-to-r from-pink-500/20 via-fuchsia-500/15 to-sky-500/20 px-3 py-1 text-[0.72rem] font-semibold tracking-wide text-pink-100">
      <svg viewBox="0 0 28 20" className="h-3.5 w-5 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M6 12C6 7.5 9.6 4 14 4C18.4 4 22 7.5 22 12H6Z"
          fill="#F472B6"
          stroke="#FDE68A"
          strokeWidth="1.4"
        />
        <path d="M4 12H24" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M3 9L7 10.5M25 9L21 10.5"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span>Dr. Slump · Penguin Village</span>
    </span>
  );
}

function ToriBotBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dbz-gold/40 bg-dbz-gold/10 px-3 py-1 text-[0.72rem] font-semibold tracking-wide text-dbz-gold">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <rect x="5" y="4" width="14" height="14" rx="4" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="9.5" cy="10.5" r="1.4" fill="currentColor" />
        <circle cx="14.5" cy="10.5" r="1.4" fill="currentColor" />
        <path d="M9.5 14.5H14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M12 2V4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span>Bird Studio · Tori-Bot</span>
    </span>
  );
}

export function ToriyamaMemorialHero({
  totalQuotes,
  documentsCount,
  standfirst,
}: {
  totalQuotes: number;
  documentsCount: number;
  standfirst: React.ReactNode;
}) {
  const [litBalls, setLitBalls] = useState<number[]>([4]);
  const [tributeLit, setTributeLit] = useState(false);

  const toggleBall = (stars: number) => {
    setLitBalls((prev) => {
      const next = prev.includes(stars) ? prev.filter((s) => s !== stars) : [...prev, stars];
      if (next.length === 7) setTributeLit(true);
      return next;
    });
  };

  const lightAllBalls = () => {
    setLitBalls([1, 2, 3, 4, 5, 6, 7]);
    setTributeLit(true);
  };

  return (
    <section
      aria-label="Mémorial Akira Toriyama"
      className={`toriyama-manga-panel relative overflow-hidden rounded-3xl border transition-all duration-700 ${
        tributeLit
          ? "border-dbz-gold/65 shadow-[0_0_70px_-20px_rgba(255,196,38,0.45)]"
          : "border-dbz-gold/25"
      } bg-gradient-to-br from-[#17120c] via-[#121016] to-[#0a0c12] p-6 sm:p-10 lg:p-12`}
    >
      {/* Trame manga & halo céleste doré */}
      <div className="toriyama-halftone pointer-events-none absolute inset-0 opacity-70" />
      <div
        className={`toriyama-aura-breathe pointer-events-none absolute -top-28 -right-20 h-96 w-96 rounded-full blur-3xl ${
          tributeLit
            ? "bg-gradient-to-br from-dbz-gold/35 via-dbz-orange/25 to-transparent"
            : "bg-gradient-to-br from-dbz-orange/20 via-amber-400/10 to-transparent"
        }`}
      />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-gradient-to-tr from-pink-500/12 via-sky-400/10 to-transparent blur-3xl" />

      {/* Silhouette de Shenron en filigrane majestueux */}
      <div
        className={`pointer-events-none absolute -right-10 -bottom-8 select-none transition-opacity duration-700 ${
          tributeLit ? "opacity-25" : "opacity-[0.09]"
        }`}
        aria-hidden="true"
      >
        <ShenronSilhouette width={420} height={240} />
      </div>

      {/* Nuages Kinto-un flottants */}
      <div
        className="toriyama-cloud-drift pointer-events-none absolute top-6 right-[36%] hidden opacity-45 lg:block"
        aria-hidden="true"
      >
        <KintoUnCloud width={86} height={48} decorative />
      </div>
      <div
        className="toriyama-cloud-drift-slow pointer-events-none absolute bottom-10 left-[44%] hidden opacity-30 xl:block"
        aria-hidden="true"
      >
        <KintoUnCloud width={64} height={36} decorative />
      </div>

      {/* Contenu principal Hero */}
      <div className="relative z-10 flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1 space-y-5">
          {/* Badges mémoriels Dragon Ball + Dr. Slump */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full border border-dbz-gold/45 bg-dbz-gold/12 px-3.5 py-1 text-[0.78rem] font-semibold tracking-wider text-dbz-gold">
              <span className="inline-block h-2 w-2 rounded-full bg-dbz-gold animate-pulse" />
              <span>IN MEMORIAM · 鳥山 明 · 1955 – 2024</span>
            </span>
            <AraleCapBadge />
            <ToriBotBadge />
          </div>

          {/* Titre monumental */}
          <div className="space-y-2">
            <h1 className="font-title text-4xl tracking-tight text-white sm:text-5xl lg:text-6xl">
              <span className="bg-gradient-to-r from-white via-amber-100 to-dbz-gold bg-clip-text text-transparent">
                Akira Toriyama
              </span>
            </h1>
            <p className="font-jp text-sm tracking-[0.25em] text-dbz-gold/80 sm:text-base">
              鳥山 明 · 1955年4月5日 — 2024年3月1日
            </p>
          </div>

          {/* Épitaphe & présentation */}
          <p className="max-w-2xl text-[1.02rem] leading-relaxed text-white/80 sm:text-[1.1rem]">
            {standfirst}
          </p>

          {/* Signature manuscrite authentique */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <div className="inline-flex items-center gap-3 rounded-xl border border-white/10 bg-black/35 px-4 py-2.5 backdrop-blur-sm">
              <img
                src="/images/toriyama/signature-akira-toriyama.svg"
                alt="Signature manuscrite d'Akira Toriyama"
                className="h-9 w-auto brightness-0 invert opacity-90"
              />
              <div className="border-l border-white/15 pl-3 text-[0.72rem] leading-tight text-white/60">
                <p className="font-semibold text-white/85">Nagoya · Bird Studio</p>
                <p>
                  {totalQuotes} citations sourcées · {documentsCount} ouvrages
                </p>
              </div>
            </div>
          </div>

          {/* Constellation interactive des 7 Boules de Cristal — Hommage */}
          <div className="rounded-2xl border border-dbz-gold/25 bg-black/35 p-4 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[0.72rem] font-bold uppercase tracking-[0.18em] text-dbz-gold/90">
                  {tributeLit
                    ? "✦ Les 7 Boules de Cristal brillent en ton honneur, Sensei ✦"
                    : "Allume les 7 Boules de Cristal en hommage à Toriyama-sensei"}
                </p>
                <p className="mt-0.5 text-xs text-white/60">
                  {tributeLit
                    ? "ありがとう、鳥山先生 — Merci d'avoir illuminé nos enfances et nos imaginaires."
                    : `${litBalls.length}/7 illuminées · Clique sur chaque sphère ou allume-les toutes ensemble`}
                </p>
              </div>
              <button
                type="button"
                onClick={lightAllBalls}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-dbz-gold/50 bg-gradient-to-r from-dbz-orange/25 to-dbz-gold/25 px-3.5 py-1.5 text-xs font-bold text-amber-100 transition-all hover:scale-[1.03] hover:border-dbz-gold hover:shadow-[0_0_20px_rgba(255,196,38,0.45)]"
              >
                <span>✨</span>
                <span>{tributeLit ? "ありがとう、鳥山先生" : "Rendre hommage"}</span>
              </button>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2.5 sm:gap-3.5">
              {([1, 2, 3, 4, 5, 6, 7] as const).map((stars, idx) => {
                const isLit = litBalls.includes(stars);
                return (
                  <button
                    key={stars}
                    type="button"
                    onClick={() => toggleBall(stars)}
                    aria-label={`Boule de Cristal à ${stars} étoile${stars > 1 ? "s" : ""}`}
                    aria-pressed={isLit}
                    style={{ animationDelay: `${idx * 0.35}s` }}
                    className={`toriyama-orb-float group relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-all duration-300 ${
                      isLit
                        ? "scale-110 ring-2 ring-dbz-gold/80 shadow-[0_0_22px_rgba(255,179,0,0.75)]"
                        : "opacity-55 grayscale-[35%] hover:scale-105 hover:opacity-100 hover:grayscale-0"
                    }`}
                  >
                    <DragonBallSphere stars={stars} size={36} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Boutons de navigation rapide */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href="#galerie-memorial"
              className="inline-flex items-center gap-2 rounded-xl border border-dbz-gold/45 bg-dbz-gold/15 px-4 py-2 text-[0.8125rem] font-semibold text-amber-100 transition-all hover:border-dbz-gold hover:bg-dbz-gold/25"
            >
              <span>📷</span>
              <span>Galerie d&apos;archives</span>
            </a>
            <a
              href="#frise-vie"
              className="inline-flex items-center gap-2 rounded-xl border border-pink-400/35 bg-pink-500/10 px-4 py-2 text-[0.8125rem] font-semibold text-pink-100 transition-all hover:border-pink-400/70 hover:bg-pink-500/20"
            >
              <span>🗓️</span>
              <span>Parcours 1955–2024</span>
            </a>
            <a
              href="#oeuvres"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-[0.8125rem] font-medium text-white/85 transition-colors hover:border-dbz-gold/60 hover:text-white"
            >
              <DragonBallSphere stars={4} size={16} className="shrink-0" />
              <span>Ses œuvres</span>
            </a>
            <a
              href="#sujets"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-[0.8125rem] font-medium text-white/85 transition-colors hover:border-dbz-gold/60 hover:text-white"
            >
              <ToriyamaEmblem name="go" size={16} className="shrink-0" />
              <span>Dans ses mots</span>
            </a>
            <Link
              href="/wiki/interviews"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-[0.8125rem] font-medium text-white/85 transition-colors hover:border-dbz-orange/60 hover:text-white"
            >
              <span>🎙️</span>
              <span>Interviews</span>
            </Link>
          </div>
        </div>

        {/* Double portrait photographique mémoriel */}
        <div className="relative mx-auto flex shrink-0 items-end justify-center lg:mx-0">
          {/* Halo derrière le portrait */}
          <div
            className="toriyama-aura-breathe pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-dbz-orange/25 via-dbz-gold/20 to-pink-500/15 blur-2xl"
            aria-hidden="true"
          />

          {/* Portrait principal */}
          <figure className="relative z-10 overflow-hidden rounded-2xl border-2 border-dbz-gold/55 bg-black/60 p-1.5 shadow-2xl shadow-black/80 transition-transform duration-500 hover:scale-[1.02]">
            <img
              src="/images/toriyama/akira-toriyama-portrait.jpg"
              alt="Portrait d'Akira Toriyama"
              loading="eager"
              className="h-72 w-56 rounded-xl object-cover object-top sm:h-80 sm:w-64"
            />
            <figcaption className="absolute inset-x-1.5 bottom-1.5 rounded-b-xl bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3.5 pt-8 pb-3 text-center">
              <p className="font-title text-sm font-bold text-white">Akira Toriyama</p>
              <p className="text-[0.68rem] text-dbz-gold/90">1955 – 2024 · Bird Studio</p>
            </figcaption>
          </figure>

          {/* Vignette polaroid inclinée : Atelier 1982 */}
          <figure className="relative z-20 -ml-10 -mb-3 hidden w-36 rotate-3 overflow-hidden rounded-xl border-2 border-white/25 bg-[#181410] p-1 shadow-2xl shadow-black/90 transition-transform duration-300 hover:rotate-0 hover:scale-105 sm:block">
            <img
              src="/images/toriyama/akira-toriyama-1982.jpg"
              alt="Akira Toriyama à son bureau en 1982"
              loading="eager"
              className="h-36 w-full rounded-lg object-cover object-top"
            />
            <figcaption className="px-1.5 py-1.5 text-center text-[0.64rem] font-medium text-white/80">
              À son atelier · 1982
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

export function ToriyamaMemorialGallery() {
  const [selected, setSelected] = useState<GalleryItem | null>(null);

  return (
    <section
      id="galerie-memorial"
      aria-labelledby="galerie-memorial-title"
      className="scroll-mt-24"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.2em] text-dbz-gold">
            Archives photographiques &amp; Atelier
          </p>
          <h2
            id="galerie-memorial-title"
            className="mt-1 font-title text-2xl text-white sm:text-3xl"
          >
            Visages, atelier &amp; pièces de mémoire
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-white/65">
            Photographies d&apos;archives, Bird Studio à Kiyosu, esprit Dr. Slump, croquis originaux
            et signature manuscrite. Clique sur une image pour l&apos;agrandir.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/50">
          <KintoUnCloud width={44} height={26} decorative />
          <span>6 archives sourcées</span>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GALLERY_ITEMS.map((item) => {
          const isSignature = item.universe === "signature";
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/10 bg-dbz-card/80 text-left transition-all duration-300 hover:-translate-y-1 hover:border-dbz-gold/60 hover:shadow-[0_18px_36px_-18px_rgba(255,180,0,0.35)]"
            >
              <div
                className={`relative h-52 w-full overflow-hidden ${
                  isSignature
                    ? "toriyama-halftone flex items-center justify-center bg-gradient-to-br from-[#1d150a] to-[#0f1016] p-8"
                    : "bg-black/50"
                }`}
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  loading="lazy"
                  className={
                    isSignature
                      ? "max-h-24 w-auto brightness-0 invert opacity-90 transition-transform duration-500 group-hover:scale-105"
                      : "h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  }
                />
                <span className="absolute top-3 left-3 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[0.68rem] font-semibold text-amber-100 backdrop-blur-sm">
                  {item.era}
                </span>
                <span className="absolute right-3 bottom-3 rounded-full border border-white/15 bg-black/75 px-2 py-0.5 text-[0.65rem] font-medium text-white/75 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                  Agrandir ↗
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="font-title text-base font-bold text-white transition-colors group-hover:text-dbz-gold">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-white/65">{item.subtitle}</p>
                </div>
                <p className="mt-3 border-t border-white/[0.06] pt-2 text-[0.68rem] text-white/45">
                  Source : {item.source}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Lightbox sobre */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-dbz-gold/40 bg-[#121014] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute top-3 right-3 z-10 cursor-pointer rounded-full border border-white/20 bg-black/75 px-3 py-1 text-xs font-semibold text-white hover:border-dbz-gold hover:text-dbz-gold"
            >
              Fermer ✕
            </button>
            <div
              className={`flex max-h-[68vh] items-center justify-center overflow-hidden ${
                selected.universe === "signature"
                  ? "toriyama-halftone bg-[#17120a] p-14"
                  : "bg-black"
              }`}
            >
              <img
                src={selected.src}
                alt={selected.alt}
                className={
                  selected.universe === "signature"
                    ? "max-h-44 w-auto brightness-0 invert"
                    : "max-h-[68vh] w-auto object-contain"
                }
              />
            </div>
            <div className="border-t border-white/10 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-title text-lg font-bold text-white">{selected.title}</h3>
                <span className="rounded-full border border-dbz-gold/30 bg-dbz-gold/10 px-2.5 py-0.5 text-xs font-medium text-dbz-gold">
                  {selected.era}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-white/75">{selected.subtitle}</p>
              <p className="mt-2 text-xs text-white/45">Source : {selected.source}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function ToriyamaMemorialTimeline() {
  const [filter, setFilter] = useState<"all" | TimelineMilestone["universe"]>("all");

  const visible = filter === "all" ? MILESTONES : MILESTONES.filter((m) => m.universe === filter);

  const tabs: ReadonlyArray<{ id: "all" | TimelineMilestone["universe"]; label: string }> = [
    { id: "all", label: "Tout le parcours" },
    { id: "dr-slump", label: "Dr. Slump & Débuts" },
    { id: "dragon-ball", label: "Dragon Ball (1984–1995)" },
    { id: "games", label: "Jeux vidéo & One-shots" },
    { id: "modern", label: "Ère moderne & Héritage" },
  ];

  return (
    <section id="frise-vie" aria-labelledby="frise-vie-title" className="scroll-mt-24">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.2em] text-pink-300">
            1955 — 2024 · Quatre décennies de génie
          </p>
          <h2 id="frise-vie-title" className="mt-1 font-title text-2xl text-white sm:text-3xl">
            Du Village Pingouin aux confins des 12 Univers
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "border-dbz-gold/70 bg-dbz-gold/20 text-amber-100 shadow-[0_0_16px_rgba(255,196,38,0.2)]"
                    : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Frise verticale stylisée */}
      <div className="relative mt-8 pl-7 sm:pl-9">
        <div
          className="pointer-events-none absolute top-2 bottom-2 left-2.5 w-0.5 bg-gradient-to-b from-pink-400/70 via-dbz-orange/80 to-dbz-gold/70 sm:left-3.5"
          aria-hidden="true"
        />

        <ol className="space-y-4">
          {visible.map((m) => {
            const st = UNIVERSE_STYLES[m.universe];
            return (
              <li key={`${m.year}-${m.title}`} className="relative">
                <span
                  className={`absolute top-5 -left-[1.6rem] h-3.5 w-3.5 rounded-full border-2 border-[#0e0c10] sm:-left-[1.85rem] ${st.dot}`}
                  aria-hidden="true"
                />
                <article
                  className={`relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-r ${st.glow} bg-dbz-card/85 p-5 transition-all duration-300 ${st.border}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-dbz-gold">{m.year}</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[0.68rem] font-semibold ${st.pill}`}
                      >
                        {m.badge}
                      </span>
                    </div>
                    {m.titleJa && (
                      <span lang="ja" className="font-jp text-xs text-white/45">
                        {m.titleJa}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-title text-lg font-bold text-white">{m.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/75">{m.description}</p>
                </article>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
