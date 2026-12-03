import { T } from "@/components/T";
import { countEpisodesBySeries, listEpisodesBySeries } from "@/lib/wiki-admin";
import { EPISODE_SERIES_LABELS } from "@/lib/episode-series-links";
import { tvCanonicalUrl } from "@/lib/tv";
import { AdminHeader } from "../_Header";
import { AdminTvLiveSyncBar } from "@/components/admin/AdminTvLiveSyncBar";
import { DbAddButton, DbRowActions } from "@/components/admin/DbCrud";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

const TABLE = "db_episodes";
/** Episodes listed per series; the rest is counted below the table. */
const EPISODES_LIMIT = 500;

const SERIES = Object.keys(EPISODE_SERIES_LABELS);
const SERIES_LABELS = EPISODE_SERIES_LABELS;

type Episode = {
  id: number;
  series: string;
  number_in_series: number | null;
  title: string;
  title_ja: string | null;
  air_date: number | null;
  mal_id: number | null;
};

export default async function AdminEpisodesPage({
  searchParams,
}: {
  searchParams: Promise<{ series?: string }>;
}) {
  const t = await getTranslations("admin.dbEpisodes");
  const format = await getFormatter();
  const sp = await searchParams;
  const series = sp.series ?? "DBZ";
  const [eps, total] = await Promise.all([
    listEpisodesBySeries(series, EPISODES_LIMIT) as Promise<Episode[]>,
    countEpisodesBySeries(series),
  ]);

  return (
    <div className="w-full max-w-6xl mx-auto">
      <AdminHeader
        title={t("title")}
        subtitle={
          total > 0
            ? t("subtitle", { series: SERIES_LABELS[series] ?? series, total })
            : (SERIES_LABELS[series] ?? series)
        }
      />

      <AdminTvLiveSyncBar publicHref={tvCanonicalUrl("/")} label={t("syncLabel")} />

      <p className="text-sm text-white/50 mb-5">{t("intro")}</p>

      <div className="flex justify-end mb-4">
        <DbAddButton table={TABLE} label={t("addEpisode")} />
      </div>

      {/* Filtre séries */}
      <nav className="mb-6 flex flex-wrap gap-2" aria-label={t("chooseSeries")}>
        {SERIES.map((s) => (
          <Link
            key={s}
            href={`/admin/db-universe/episodes?series=${s}`}
            className={`px-3 py-1.5 border-2 font-saiyan tracking-widest text-xs uppercase transition-colors ${
              s === series
                ? "border-dbz-orange bg-dbz-orange/15 text-dbz-orange"
                : "border-dbz-blue-light/30 text-white/70 hover:border-dbz-orange/60 hover:text-white"
            }`}
          >
            {SERIES_LABELS[s] ?? s}
          </Link>
        ))}
      </nav>

      {eps.length === 0 ? (
        <div className="dbz-panel p-12 text-center">
          <p className="font-saiyan text-xl uppercase text-white/50 mb-1">{t("emptyTitle")}</p>
          <p className="text-white/50 text-sm">
            {t.rich("emptyText", {
              series: SERIES_LABELS[series] ?? series,
              strong: (chunks) => <strong className="text-white/60">{chunks}</strong>,
            })}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-dbz-border/60">
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light w-16">
                  {t("colNumber")}
                </th>
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light">
                  {t("colTitle")}
                </th>
                <th className="p-2 text-left text-xs uppercase tracking-widest text-dbz-blue-light w-32">
                  {t("colAirDate")}
                </th>
                <th className="p-2 text-right text-xs uppercase tracking-widest text-dbz-blue-light w-20">
                  MAL
                </th>
                <th className="p-2 text-right text-xs uppercase tracking-widest text-dbz-blue-light w-20">
                  {t("colActions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {eps.map((ep) => (
                <tr
                  key={ep.id}
                  className="border-b border-dbz-border/30 hover:bg-dbz-blue-light/5 transition-colors"
                >
                  <td className="p-2 font-mono text-xs text-dbz-orange tabular-nums">
                    {ep.number_in_series === null ? (
                      <T k="mediaPlayback.numberUnverified" />
                    ) : (
                      String(ep.number_in_series).padStart(3, "0")
                    )}
                  </td>
                  <td className="p-2">
                    <div className="text-sm text-white">{ep.title}</div>
                    {ep.title_ja && (
                      <div className="font-jp text-xs text-dbz-yellow/75 mt-0.5">{ep.title_ja}</div>
                    )}
                  </td>
                  <td className="p-2 text-[11px] text-white/55">
                    {ep.air_date ? format.dateTime(new Date(ep.air_date * 1000)) : "—"}
                  </td>
                  <td className="p-2 text-right">
                    {ep.mal_id ? (
                      <a
                        href={`https://myanimelist.net/anime/${ep.mal_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-mono text-dbz-blue-light/70 hover:text-dbz-orange"
                      >
                        #{ep.mal_id}
                      </a>
                    ) : (
                      <span className="text-[10px] text-white/25">—</span>
                    )}
                  </td>
                  <td className="p-2">
                    <DbRowActions table={TABLE} id={ep.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Note de pagination */}
      {eps.length === EPISODES_LIMIT && total > EPISODES_LIMIT && (
        <p className="mt-4 text-center text-xs text-white/50">
          {t("limitNote", { limit: EPISODES_LIMIT, count: total - EPISODES_LIMIT })}
        </p>
      )}
    </div>
  );
}
