// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { T } from "@/components/T";
import { HomeSection } from "./HomeSection";
import { primaryButton, surfaceLink } from "./ui";

/** Real wired Dragon Ball game hubs (zero unwired mini-games or dead game routes). */
export const HOME_GAMES = [
  {
    key: "catalogue",
    name: "Catalogue Dragon Ball",
    href: "/games",
    badge: "DB",
    description:
      "Base complète des jeux vidéo Dragon Ball : fiches, plateformes, studios, couvertures CDN et archives Steam.",
    action: "Explorer",
  },
] as const;

export function HomeGames({
  title,
  subtitle,
  className = "",
}: {
  /** Editable heading (section "play" of /admin/home). */
  title?: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <HomeSection
      id="jeux"
      title={title?.trim() ? title : "Jeux vidéo"}
      subtitle={
        subtitle?.trim()
          ? subtitle
          : "Catalogue Dragon Ball : fiches, plateformes, studios et archives."
      }
      moreHref="/games"
      moreLabel={<T k="accueil.games.all" />}
      className={className}
    >
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {HOME_GAMES.map((game) => (
          <li key={game.key}>
            <Link
              href={game.href}
              className={`group flex h-full flex-col gap-3 bg-dbz-card/70 p-4 sm:p-5 ${surfaceLink}`}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="font-display text-lg font-bold leading-snug text-os">
                  {game.name}
                </span>
                <span
                  aria-hidden
                  className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg bg-dbz-orange px-2 font-mono text-xs font-extrabold tracking-wider text-encre"
                >
                  {game.badge}
                </span>
              </span>
              <span className="flex-1 text-sm leading-relaxed text-os/75">{game.description}</span>
              <span className={`${primaryButton} self-start`}>{game.action}</span>
            </Link>
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
