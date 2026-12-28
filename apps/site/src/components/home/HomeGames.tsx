// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { T } from "@/components/T";
import { HomeSection } from "./HomeSection";
import { primaryButton, surfaceLink } from "./ui";

/** Real wired Dragon Ball game hubs (zero unwired mini-games or dead game routes). */
export const HOME_GAMES = [
  {
    /** Texts under `accueil.games.hubs.<key>`. */
    key: "catalogue",
    href: "/games",
    badge: "DB",
  },
  {
    key: "dragonPixel",
    href: "/dragon-pixel",
    badge: "PX",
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
      title={title?.trim() ? title : <T k="accueil.games.videoGamesTitle" />}
      subtitle={subtitle?.trim() ? subtitle : <T k="accueil.games.videoGamesSubtitle" />}
      moreHref="/games"
      moreLabel={<T k="accueil.games.all" />}
      className={className}
    >
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {HOME_GAMES.map((game) => (
          <li key={game.key}>
            <Link
              href={game.href}
              className={`group flex flex-col gap-3 bg-dbz-card/75 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${surfaceLink}`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-dbz-orange to-dbz-gold font-mono text-xs font-extrabold tracking-wider text-encre"
                >
                  {game.badge}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-display text-base font-bold text-os">
                    <T k={`accueil.games.hubs.${game.key}.name`} />
                  </span>
                  <span className="line-clamp-1 block text-xs text-os/70 sm:text-sm">
                    <T k={`accueil.games.hubs.${game.key}.description`} />
                  </span>
                </span>
              </span>
              <span className={`${primaryButton} shrink-0 self-start sm:self-center`}>
                <T k={`accueil.games.hubs.${game.key}.action`} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
