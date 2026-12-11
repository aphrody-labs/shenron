/* oxlint-disable react/no-object-type-as-default-prop -- reviewed: legacy patterns, behavior preserved */
import Image from "next/image";
import Link from "next/link";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { T, TNumber } from "@/components/T";
import { assetUrl } from "@/lib/assets";
import type { HomeJourneyConfig } from "@aphrody/shenron-config/home";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { HomeSection } from "./HomeSection";

export interface HomeLiveHub {
  href: string;
  labelKey: string;
  noteKey: string;
  count: number | null;
  external?: boolean;
}

/**
 * « Explorer aussi » — les destinations du menu qu'aucun bloc de l'accueil
 * n'ouvre déjà (`covered`), complétées par les hubs live (Galerie TV, Assets, Docs API).
 */
export function HomeMenuJourney({
  access,
  config,
  covered = [],
  liveHubs = [],
  className = "",
}: {
  access: AccessSnapshot | null;
  config: HomeJourneyConfig;
  /** Destinations déjà présentées plus haut (sections, accès rapide). */
  covered?: readonly string[];
  /** Live platform hubs with real DB/gallery counts. */
  liveHubs?: readonly HomeLiveHub[];
  className?: string;
}) {
  const skip = new Set(covered);
  const destinations = config.enabled
    ? config.destinations.filter(
        (destination) => destination.enabled && !skip.has(destination.href),
      )
    : [];
  if (destinations.length === 0 && liveHubs.length === 0) return null;

  return (
    <HomeSection
      id="explorer"
      title={config.title}
      subtitle={config.subtitle}
      className={className}
    >
      {liveHubs.length > 0 && (
        <ul className="mb-4 grid gap-2 sm:grid-cols-3 sm:gap-3">
          {liveHubs.map((hub) => {
            const inner = (
              <>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-[0.9375rem] font-bold text-white transition-colors group-hover:text-dbz-gold">
                    <T k={hub.labelKey} />
                  </span>
                  {hub.count !== null && hub.count > 0 && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-dbz-gold">
                      <TNumber value={hub.count} />
                    </span>
                  )}
                </span>
                <span className="line-clamp-2 text-xs leading-relaxed text-white/65 sm:text-sm">
                  <T k={hub.noteKey} />
                </span>
              </>
            );
            const cls =
              "group flex h-full cursor-pointer flex-col gap-1.5 rounded-xl border border-dbz-orange/25 bg-dbz-card/85 p-4 transition-[border-color,background-color,translate] duration-150 ease-out hover:-translate-y-0.5 hover:border-dbz-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange";
            return (
              <li key={hub.href}>
                {hub.external ? (
                  <a href={hub.href} className={cls}>
                    {inner}
                  </a>
                ) : (
                  <Link href={hub.href} className={cls}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {destinations.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {destinations.map((destination) => (
            <li key={destination.href}>
              <ClientGatedWrap
                access={access}
                href={destination.href}
                className="group flex h-full cursor-pointer items-center gap-3 overflow-hidden rounded-xl border border-white/[0.08] bg-dbz-card/80 p-2 transition-[border-color,background-color,scale,translate] duration-150 ease-out hover:-translate-y-0.5 hover:border-dbz-gold active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange sm:flex-col sm:items-stretch sm:p-0"
              >
                <span className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-dbz-bg sm:aspect-video sm:size-auto sm:w-full sm:rounded-none">
                  <Image
                    src={assetUrl(destination.image)}
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 80px"
                    quality={70}
                    className="object-cover object-[center_25%] transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </span>
                <span className="flex min-w-0 flex-col gap-1 sm:p-4">
                  <span className="font-display text-[0.9375rem] font-bold text-white transition-colors group-hover:text-dbz-gold">
                    {destination.label}
                  </span>
                  <span className="line-clamp-2 text-xs leading-relaxed text-white/60 sm:text-sm">
                    {destination.note}
                  </span>
                </span>
              </ClientGatedWrap>
            </li>
          ))}
        </ul>
      )}
    </HomeSection>
  );
}
