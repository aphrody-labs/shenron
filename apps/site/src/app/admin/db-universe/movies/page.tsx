import { assetCdnUrl } from "../_lib";
import { AdminHeader } from "../_Header";
import { AdminTvLiveSyncBar } from "@/components/admin/AdminTvLiveSyncBar";
import { DbAddButton, DbRowActions } from "@/components/admin/DbCrud";
import { listWikiSnake } from "@/lib/wiki-admin";
import { tvCanonicalUrl } from "@/lib/tv";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

const TABLE = "db_movies";

export const dynamic = "force-dynamic";

type Movie = {
  id: number;
  slug: string;
  title: string;
  title_ja: string | null;
  series: string;
  release_date: number | null;
  duration_min: number | null;
  poster: string | null;
  mal_id: number | null;
};

export default async function AdminFilmsPage() {
  const t = await getTranslations("admin.dbUniverse");
  const movies = ((await listWikiSnake("db_movies")) as Movie[]).toSorted(
    (a, b) => (a.release_date ?? 0) - (b.release_date ?? 0),
  );

  return (
    <div className="w-full max-w-6xl mx-auto">
      <AdminHeader
        title={t("movies.title")}
        subtitle={movies.length > 0 ? t("movies.subtitle", { count: movies.length }) : undefined}
      />

      <AdminTvLiveSyncBar publicHref={tvCanonicalUrl("/movies")} label={t("movies.syncLabel")} />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-sm text-white/50 max-w-2xl">{t("movies.intro")}</p>
        <DbAddButton table={TABLE} label={t("movies.add")} />
      </div>

      {movies.length === 0 ? (
        <div className="dbz-panel p-12 text-center">
          <p className="font-saiyan text-xl uppercase text-white/50 mb-1">
            {t("movies.emptyTitle")}
          </p>
          <p className="text-white/50 text-sm">{t("movies.emptyHint")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-dbz-border/60">
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light w-14">
                  {t("movies.colPoster")}
                </th>
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light">
                  {t("movies.colTitle")}
                </th>
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light w-24">
                  {t("movies.colSeries")}
                </th>
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light w-24">
                  {t("movies.colRelease")}
                </th>
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light w-20">
                  {t("movies.colDuration")}
                </th>
                <th className="p-2 text-right text-xs uppercase tracking-widest text-dbz-blue-light w-20">
                  MAL
                </th>
                <th className="p-2 text-right text-xs uppercase tracking-widest text-dbz-blue-light w-20">
                  {t("actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {movies.map((m) => {
                const posterUrl = m.poster
                  ? /^https?:\/\//.test(m.poster)
                    ? m.poster
                    : assetCdnUrl(m.poster)
                  : null;
                return (
                  <tr
                    key={m.id}
                    className="border-b border-dbz-border/30 hover:bg-dbz-blue-light/5 transition-colors"
                  >
                    <td className="p-2">
                      {posterUrl ? (
                        <a
                          href={posterUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block"
                        >
                          <Image
                            src={posterUrl}
                            alt={m.title}
                            width={36}
                            height={52}
                            className="rounded object-cover border border-dbz-border"
                            unoptimized
                          />
                        </a>
                      ) : (
                        <div className="w-9 h-[52px] rounded bg-dbz-border/30 flex items-center justify-center text-[9px] text-white/25 uppercase">
                          {t("movies.noPoster")}
                        </div>
                      )}
                    </td>
                    <td className="p-2">
                      <div className="text-sm text-white font-medium">{m.title}</div>
                      {m.title_ja && (
                        <div className="font-jp text-xs text-dbz-yellow/75 mt-0.5">
                          {m.title_ja}
                        </div>
                      )}
                      <div className="text-[10px] text-white/50 font-mono mt-0.5">{m.slug}</div>
                    </td>
                    <td className="p-2 font-mono text-xs text-dbz-orange">{m.series}</td>
                    <td className="p-2 text-[11px] text-white/55">
                      {m.release_date
                        ? new Date(m.release_date * 1000).toLocaleDateString("fr-FR")
                        : "—"}
                    </td>
                    <td className="p-2 text-xs text-white/70">
                      {m.duration_min ? `${m.duration_min} min` : "—"}
                    </td>
                    <td className="p-2 text-right">
                      {m.mal_id ? (
                        <a
                          href={`https://myanimelist.net/anime/${m.mal_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] font-mono text-dbz-blue-light/70 hover:text-dbz-orange"
                        >
                          #{m.mal_id}
                        </a>
                      ) : (
                        <span className="text-[10px] text-white/25">—</span>
                      )}
                    </td>
                    <td className="p-2">
                      <DbRowActions table={TABLE} id={m.id} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
