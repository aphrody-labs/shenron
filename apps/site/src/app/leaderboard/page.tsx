import { PageShell } from "@/components/kit";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { getShenronLeaderboard } from "@/lib/shenron";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { ogMeta } from "@/lib/og";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { Avatar } from "@/components/Avatar";
import { VipBadge } from "@/components/stripe/VipBadge";
import { getVipTiersByDiscordIds } from "@/lib/vip-entitlements";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

export const metadata: Metadata = {
  title: "Classement",
  description:
    "Les tops XP et zéni du serveur Dragon Ball France, au total ou pour le mois en cours.",
  ...ogMeta({
    title: "Classement — DBFR",
    description: "Les tops XP et zéni du serveur Dragon Ball France.",
    canonical: "/leaderboard",
  }),
};

export const revalidate = 60;

/** Size of the board. */
const LIMIT = 100;

/** Rich-text tags of `communaute.classements.leaderboard.crossLinks` & banner. */
const sanctuaryHighlight = (chunks: ReactNode) => (
  <strong className="text-amber-300">{chunks}</strong>
);
const ratersLink = (chunks: ReactNode) => (
  <Link href="/rankings#noteurs" className="font-semibold text-dbz-orange hover:underline">
    {chunks}
  </Link>
);
const zeniLink = (chunks: ReactNode) => (
  <Link href="/rankings#zeni" className="font-semibold text-amber-300 hover:underline">
    {chunks}
  </Link>
);

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ metric?: string; period?: string }>;
}) {
  const query = await searchParams;
  const metric = query.metric === "zeni" ? "zeni" : "xp";
  const period = query.period === "month" ? "month" : "general";
  const entries = await getShenronLeaderboard(LIMIT, true, 60, metric, period);
  const vipTiers = await getVipTiersByDiscordIds(entries.map((entry) => entry.discordId));
  // The route already renders per request (it reads `searchParams`), so reading
  // the locale cookie here does not cost a cached document.
  const t = await getTranslations("communaute.classements");
  const format = await getFormatter();
  const locale = await getLocale();

  return (
    <PageShell width="prose">
      <PageHeader
        eyebrow={t("leaderboard.eyebrow")}
        title={t("leaderboard.title")}
        subtitle={t("leaderboard.subtitle", { count: LIMIT, metric, period })}
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs">
        <p className="text-amber-100">
          {t.rich("leaderboard.sanctuaryBanner", { strongHighlight: sanctuaryHighlight })}
        </p>
        <Link
          href="/community"
          className="shrink-0 rounded-lg bg-dbz-orange px-3.5 py-1.5 font-bold text-black transition hover:bg-amber-400"
        >
          {t("leaderboard.openCommunityHub")}
        </Link>
      </div>

      <div className="mb-8 flex flex-wrap gap-2" aria-label={t("leaderboard.filtersLabel")}>
        {(["xp", "zeni"] as const).map((m) => (
          <Link
            key={m}
            href={`/leaderboard?metric=${m}&period=${period}`}
            aria-current={metric === m ? "page" : undefined}
            className={`rounded-lg border px-4 py-2 text-sm font-bold transition-colors ${metric === m ? "border-dbz-orange bg-dbz-orange/15 text-dbz-orange" : "border-dbz-border text-white/65 hover:border-dbz-orange/50 hover:text-white"}`}
          >
            {m === "xp" ? t("leaderboard.topXp") : t("leaderboard.topZeni")}
          </Link>
        ))}
        <span className="mx-1 hidden self-center text-white/25 sm:inline">·</span>
        {(["general", "month"] as const).map((p) => (
          <Link
            key={p}
            href={`/leaderboard?metric=${metric}&period=${p}`}
            aria-current={period === p ? "page" : undefined}
            className={`rounded-lg border px-4 py-2 text-sm transition-colors ${period === p ? "border-dbz-blue-light bg-dbz-blue-light/15 text-white" : "border-dbz-border text-white/65 hover:border-dbz-blue-light/50 hover:text-white"}`}
          >
            {p === "general" ? t("leaderboard.general") : t("leaderboard.thisMonth")}
          </Link>
        ))}
      </div>
      <p className="mb-4 text-sm text-white/55">
        {t.rich("leaderboard.crossLinks", { raters: ratersLink, zeni: zeniLink })}
      </p>
      <p className="mb-6 text-sm text-white/55">
        {period === "month"
          ? t("leaderboard.explainMonth", { metric })
          : t("leaderboard.explainGeneral", { metric })}
      </p>

      {entries.length === 0 ? (
        <div className="dbz-panel p-8 text-center">
          <p className="text-2xl font-saiyan text-dbz-orange uppercase">{t("leaderboard.empty")}</p>
        </div>
      ) : (
        <div className="dbz-panel overflow-hidden">
          <table className="w-full">
            <thead className="bg-dbz-border/50 border-b-2 border-dbz-border">
              <tr>
                <th className="p-4 text-left text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                  {t("rankCol")}
                </th>
                <th className="p-4 text-left text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                  {t("leaderboard.warriorCol")}
                </th>
                <th className="p-4 text-right text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                  {t("leaderboard.levelShort")}
                </th>
                <th className="p-4 text-right text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                  {t("xpCol")}
                </th>
                <th className="hidden md:table-cell p-4 text-right text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                  {t("leaderboard.zeniShort")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-dbz-border">
              {entries.map((e) => (
                <tr
                  key={e.discordId}
                  className={`hover:bg-dbz-blue-light/10 transition-colors ${e.rank <= 3 ? "bg-dbz-yellow/5" : ""}`}
                >
                  <td className="p-4 font-saiyan text-2xl">
                    <span
                      className={
                        e.rank === 1
                          ? "text-dbz-yellow"
                          : e.rank === 2
                            ? "text-gray-300"
                            : e.rank === 3
                              ? "text-dbz-orange"
                              : "text-dbz-blue-light"
                      }
                    >
                      #{e.rank}
                    </span>
                  </td>
                  <td className="p-4">
                    <a href={`/profile/${e.discordId}`} className="flex items-center gap-3 group">
                      {e.avatarUrl && (
                        <Avatar
                          src={e.avatarUrl}
                          userId={e.discordId}
                          size={40}
                          className="rounded-none border-2 border-dbz-border group-hover:border-dbz-orange transition-colors"
                        />
                      )}
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white group-hover:text-dbz-orange transition-colors">
                          {e.username ??
                            t("leaderboard.warriorFallback", { id: e.discordId.slice(-4) })}
                        </span>
                        {vipTiers.has(e.discordId) && (
                          <VipBadge tier={vipTiers.get(e.discordId)!} compact />
                        )}
                      </span>
                    </a>
                  </td>
                  <td className="p-4 text-right font-saiyan text-xl text-dbz-orange">{e.level}</td>
                  <td className="p-4 text-right font-mono text-sm text-gray-300">
                    {format.number(e.xp)}
                  </td>
                  <td className="hidden md:table-cell p-4 text-right font-mono text-sm text-dbz-yellow">
                    {formatZeni(e.zeni, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageShell>
  );
}
