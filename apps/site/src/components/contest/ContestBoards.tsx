/**
 * Tableaux du concours communautaire : « plus grand nombre de notes » et
 * « plus grand nombre de Zénis ». Composant de présentation pur — les deux
 * jeux de données sont chargés par la page (`/rankings`) pour qu'un échec
 * de l'API du bot ne prive pas le site du classement des noteurs.
 *
 * Les deux tableaux écrivaient chacun leur ligne de rang ; ils passent
 * désormais par `RankTable` (cartes sur mobile, tableau sur desktop), comme le
 * top 100 de `/leaderboard`.
 */
import type { ReactNode } from "react";
import type { ContributorRow } from "@/lib/contributors";
import type { LeaderboardEntry } from "@/lib/shenron";
import { T, TNumber } from "@/components/T";
import { Zeni } from "@/components/Zeni";
import { RankTable } from "./RankTable";

function Panel({
  id,
  kanji,
  title,
  subtitle,
  children,
}: {
  id: string;
  kanji: string;
  title: ReactNode;
  subtitle: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titre`}
      className="scroll-mt-24 rounded-lg border border-white/12 p-4 sm:p-6"
    >
      <div className="border-b border-white/12 pb-4">
        <h3
          id={`${id}-titre`}
          className="flex items-center gap-2.5 text-[clamp(1.125rem,1rem+0.6vw,1.375rem)] font-[850] leading-tight tracking-[-0.02em] text-white"
        >
          <span
            aria-hidden
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 font-jp text-sm font-bold text-black"
          >
            {kanji}
          </span>
          {title}
        </h3>
        <p className="mt-1.5 text-sm text-white/65">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}

function EmptyBoard({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-white/60">{children}</p>;
}

/** Classement des membres qui ont déposé le plus de notes. */
export function TopRatersBoard({ rows }: { rows: ContributorRow[] }) {
  return (
    <Panel
      id="noteurs"
      kanji="評"
      title={<T k="communaute.classements.topRatersTitle" />}
      subtitle={<T k="communaute.classements.topRatersSubtitle" />}
    >
      {rows.length === 0 ? (
        <EmptyBoard>
          <T k="communaute.classements.topRatersEmpty" />
        </EmptyBoard>
      ) : (
        <RankTable
          className="mt-3"
          caption={<T k="communaute.classements.topRatersTitle" />}
          metrics={[
            { key: "reviews", label: <T k="communaute.classements.reviewsCol" /> },
            { key: "comments", label: <T k="communaute.classements.commentsCol" /> },
            { key: "ratings", label: <T k="communaute.classements.ratingsCol" />, primary: true },
          ]}
          rows={rows.map((r) => ({
            id: r.userId,
            rank: r.rank,
            href: `/profile/${r.discordId}`,
            name: r.username,
            avatar: r.avatar,
            discordId: r.discordId,
            values: {
              reviews: <TNumber value={r.ratingComments} />,
              comments: <TNumber value={r.comments} />,
              ratings: (
                <>
                  <TNumber value={r.ratings} /> ★
                </>
              ),
            },
          }))}
        />
      )}
    </Panel>
  );
}

/** Classement des plus grosses fortunes en Zénis (économie du bot). */
export function TopZeniBoard({ rows }: { rows: LeaderboardEntry[] }) {
  return (
    <Panel
      id="zeni"
      kanji="銭"
      title={<T k="communaute.classements.topZeniTitle" />}
      subtitle={<T k="communaute.classements.topZeniSubtitle" />}
    >
      {rows.length === 0 ? (
        <EmptyBoard>
          <T k="communaute.classements.topZeniEmpty" />
        </EmptyBoard>
      ) : (
        <RankTable
          className="mt-3"
          caption={<T k="communaute.classements.topZeniTitle" />}
          metrics={[
            { key: "level", label: <T k="communaute.classements.levelCol" /> },
            { key: "zeni", label: <T k="communaute.classements.zeniCol" />, primary: true },
          ]}
          rows={rows.map((e, i) => ({
            id: e.discordId,
            rank: e.rank || i + 1,
            href: `/profile/${e.discordId}`,
            name: e.username ?? (
              <T
                k="communaute.classements.page.warriorFallback"
                values={{ id: e.discordId.slice(-4) }}
              />
            ),
            avatar: e.avatarUrl,
            discordId: e.discordId,
            values: { level: <TNumber value={e.level} />, zeni: <Zeni value={e.zeni} /> },
          }))}
        />
      )}
    </Panel>
  );
}
