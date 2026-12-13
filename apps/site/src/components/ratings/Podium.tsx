/**
 * Podium — la marche 2 · 1 · 3, une seule fois pour tout le site.
 *
 * Le podium était écrit trois fois : les trois blocs recopiés à la main du
 * Panthéon des guerriers (`/rankings`), et le `PodiumCard` des Top 3 des
 * œuvres (`CommunityTops`), chacun avec ses couleurs de médaille, ses kanji et
 * ses décalages de marche. Ici, une table de rangs (`RANK_META`) et trois
 * primitives :
 *
 *  - `Podium` pose la marche. Le DOM reste dans l'ordre de lecture (1, 2, 3)
 *    pour un lecteur d'écran ; seul l'ordre VISUEL suit `PODIUM_ORDER`.
 *  - `PodiumCard` est la case cliquable d'une marche (bordure de médaille et
 *    badge de rang, sans ombre décalée ni aura au survol).
 *  - `PodiumEmpty` dit qu'une place est libre et où aller pour la prendre.
 *
 * Aucun hook : utilisable depuis un composant serveur comme depuis un îlot
 * client.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { T } from "@/components/T";
import { HomeTiltCard } from "@/components/home/HomeTiltCard";

export type PodiumRank = 1 | 2 | 3;

/** Ordre d'affichage de la marche : 2e · 1er · 3e. */
export const PODIUM_ORDER: readonly PodiumRank[] = [2, 1, 3];

/** Ordre de lecture, celui du DOM. */
const READING_ORDER: readonly PodiumRank[] = [1, 2, 3];

/** Classes `order-*` écrites en entier pour que Tailwind les génère. */
const VISUAL_ORDER = ["order-1", "order-2", "order-3"] as const;

export const RANK_META: Record<
  PodiumRank,
  {
    kanji: string;
    /** Clé de dictionnaire du libellé (« 1er », « 2e », « 3e »). */
    labelKey: string;
    /** Bordure de médaille de la case. */
    border: string;
    /** Aura lumineuse de la marche. */
    glow: string;
    /** Pastille du rang. */
    badge: string;
    /** Couleur de texte de la médaille (chiffres, accent). */
    text: string;
    /** Hauteur de marche : le 1er est le plus haut. */
    step: string;
    /** Piédestal visuel sous la carte. */
    pedestal: string;
    /** Hauteur du socle. */
    pedestalHeight: string;
  }
> = {
  1: {
    kanji: "壱",
    labelKey: "communaute.classements.rank1",
    border: "border-amber-300/90",
    glow: "shadow-[0_10px_32px_-8px_rgba(251,191,36,0.42)] hover:shadow-[0_14px_40px_-6px_rgba(251,191,36,0.6)]",
    badge: "bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-black shadow-sm",
    text: "text-amber-200",
    step: "",
    pedestal:
      "border-amber-300/45 bg-gradient-to-b from-amber-400/30 via-amber-500/15 to-amber-950/30 text-amber-200",
    pedestalHeight: "h-12 sm:h-16",
  },
  2: {
    kanji: "弐",
    labelKey: "communaute.classements.rank2",
    border: "border-slate-300/80",
    glow: "shadow-[0_8px_24px_-8px_rgba(148,163,184,0.34)] hover:shadow-[0_12px_30px_-6px_rgba(203,213,225,0.48)]",
    badge: "bg-gradient-to-r from-slate-100 via-slate-200 to-slate-300 text-slate-900 shadow-sm",
    text: "text-slate-200",
    step: "pt-4 sm:pt-6",
    pedestal:
      "border-slate-300/35 bg-gradient-to-b from-slate-300/25 via-slate-400/12 to-slate-950/30 text-slate-200",
    pedestalHeight: "h-9 sm:h-11",
  },
  3: {
    kanji: "参",
    labelKey: "communaute.classements.rank3",
    border: "border-orange-400/80",
    glow: "shadow-[0_8px_24px_-8px_rgba(249,115,22,0.34)] hover:shadow-[0_12px_30px_-6px_rgba(251,146,60,0.48)]",
    badge: "bg-gradient-to-r from-orange-400 via-amber-500 to-orange-600 text-black shadow-sm",
    text: "text-orange-300",
    step: "pt-8 sm:pt-10",
    pedestal:
      "border-orange-400/35 bg-gradient-to-b from-orange-500/25 via-orange-600/12 to-orange-950/30 text-orange-200",
    pedestalHeight: "h-7 sm:h-9",
  },
};

/** Largeur d'une case : le 1er garde un cran d'avance, sans transformation. */
const WIDTH: Record<PodiumRank, string> = {
  1: "max-w-[12.25rem] sm:max-w-[14.5rem]",
  2: "max-w-[10rem] sm:max-w-[11.75rem]",
  3: "max-w-[10rem] sm:max-w-[11.75rem]",
};

export function Podium({
  render,
  className = "",
}: {
  /** Contenu de chaque marche : `PodiumCard`, `PodiumEmpty` ou `null`. */
  render: (rank: PodiumRank) => ReactNode;
  className?: string;
}) {
  return (
    <ol className={`flex items-end justify-center gap-2.5 sm:gap-5 ${className}`}>
      {READING_ORDER.map((rank) => {
        const meta = RANK_META[rank];
        const content = render(rank);
        return (
          <li
            key={rank}
            className={`flex min-w-0 flex-1 flex-col items-center ${VISUAL_ORDER[PODIUM_ORDER.indexOf(rank)]} ${meta.step}`}
          >
            {rank === 1 && content ? (
              <span
                aria-hidden
                className="home-podium-crown mb-2 inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/15 px-2.5 py-0.5 text-[0.6875rem] font-black tracking-wider text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.35)]"
              >
                ★ {meta.kanji} ★
              </span>
            ) : null}
            {content}
            {content ? (
              <div
                aria-hidden
                className={`relative mt-2 flex w-full items-center justify-center overflow-hidden rounded-t-xl border-x border-t backdrop-blur-sm ${WIDTH[rank]} ${meta.pedestal} ${meta.pedestalHeight}`}
              >
                <span className="pointer-events-none select-none font-jp text-3xl font-black opacity-20 sm:text-4xl">
                  {meta.kanji}
                </span>
                <span className="absolute inset-0 flex items-center justify-center font-display text-xs font-black tracking-wide sm:text-sm">
                  #{rank}
                </span>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Pastille « 壱 1er » — le rang écrit, pas seulement sa couleur. */
export function RankBadge({ rank, className = "" }: { rank: PodiumRank; className?: string }) {
  const meta = RANK_META[rank];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-extrabold ${meta.badge} ${className}`}
    >
      <span aria-hidden className="font-jp">
        {meta.kanji}
      </span>
      <T k={meta.labelKey} />
    </span>
  );
}

export function PodiumCard({
  rank,
  href,
  children,
  className = "",
}: {
  rank: PodiumRank;
  href: string;
  children: ReactNode;
  className?: string;
}) {
  const meta = RANK_META[rank];
  const cardNode = (
    <Link
      href={href}
      className={`vie-glow home-card-sheen group relative flex w-full flex-col overflow-hidden rounded-xl border-2 bg-dbz-card/95 transition-[border-color,transform,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:border-dbz-gold motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere ${meta.border} ${meta.glow} ${WIDTH[rank]} ${className}`}
    >
      <RankBadge rank={rank} className="absolute left-2 top-2 z-20" />
      {children}
    </Link>
  );
  return rank === 1 ? (
    <HomeTiltCard maxTilt={5} className={`w-full rounded-xl ${WIDTH[rank]}`}>
      {cardNode}
    </HomeTiltCard>
  ) : (
    cardNode
  );
}

/** Marche encore libre : elle dit qu'elle l'est, et mène à l'endroit où voter. */
export function PodiumEmpty({ rank, href }: { rank: PodiumRank; href: string }) {
  return (
    <div className={`flex w-full flex-col items-center gap-2.5 ${WIDTH[rank]}`}>
      <div className="relative flex aspect-[2/3] w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-white/20 bg-black/30 p-3 text-center">
        <RankBadge rank={rank} className="absolute left-2 top-2" />
        <span className="text-[0.8125rem] font-semibold text-white/70">
          <T k="communaute.classements.freeSlot" />
        </span>
        <span className="mt-1 text-[0.75rem] leading-snug text-white/50">
          <T k="communaute.classements.firstVote" />
        </span>
      </div>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center rounded-full border border-dbz-orange/60 px-4 text-[0.8125rem] font-semibold text-white transition-colors hover:bg-dbz-orange hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere"
      >
        <T k="communaute.classements.rateCta" />
      </Link>
    </div>
  );
}
