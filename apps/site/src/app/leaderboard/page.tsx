import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import type { ReactNode } from "react";
import Link from "next/link";
import { SITE_URL } from "@/lib/config";
import { getShenronLeaderboard } from "@/lib/shenron";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { Avatar } from "@/components/Avatar";
import { VipBadge } from "@/components/stripe/VipBadge";
import { getVipTiersByDiscordIds } from "@/lib/vip-entitlements";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

const LEADERBOARD_TITLE = "Classement XP & Zénis Dragon Ball";
const LEADERBOARD_DESCRIPTION =
  "Les tops XP et zéni du serveur Dragon Ball France, au total ou pour le mois en cours.";

export const metadata: Metadata = {
  title: LEADERBOARD_TITLE,
  description: LEADERBOARD_DESCRIPTION,
  keywords: mergeKeywords(
    ["classement Dragon Ball", "leaderboard DBFR", "top XP Dragon Ball", "top Zénis"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: "Classement XP & Zénis Dragon Ball — DBFR",
    description: "Les tops XP et zéni du serveur Dragon Ball France.",
    canonical: "/leaderboard",
    type: "website",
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

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: LEADERBOARD_TITLE,
    description: LEADERBOARD_DESCRIPTION,
    url: `${SITE_URL}/leaderboard`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="prose">
      <JsonLd data={collectionLd} />
      <PageHeader
        eyebrow={t("leaderboard.eyebrow")}
        title={t("leaderboard.title")}
        subtitle={t("leaderboard.subtitle", { count: LIMIT, metric, period })}
      />

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/12 via-dbz-card/90 to-dbz-orange/10 px-4 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
        <p className="leading-relaxed text-amber-100">
          {t.rich("leaderboard.sanctuaryBanner", { strongHighlight: sanctuaryHighlight })}
        </p>
        <Link
          href="/community"
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-4 font-extrabold text-black shadow-[0_4px_14px_-4px_rgba(254,134,72,0.5)] transition hover:brightness-110"
        >
          {t("leaderboard.openCommunityHub")}
        </Link>
      </div>

      <div
        className="mobile-scroll-x mb-6 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap"
        aria-label={t("leaderboard.filtersLabel")}
      >
        {(["xp", "zeni"] as const).map((m) => (
          <Link
            key={m}
            href={`/leaderboard?metric=${m}&period=${period}`}
            aria-current={metric === m ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-bold transition-colors ${
              metric === m
                ? "border-dbz-orange bg-gradient-to-r from-dbz-orange/25 to-amber-400/15 text-amber-200 shadow-[0_0_16px_-6px_rgba(231,130,32,0.65)]"
                : "border-dbz-border bg-dbz-card/70 text-white/70 hover:border-dbz-orange/50 hover:text-white"
            }`}
          >
            {m === "xp" ? t("leaderboard.topXp") : t("leaderboard.topZeni")}
          </Link>
        ))}
        <span className="mx-1 hidden self-center text-white/25 sm:inline" aria-hidden>
          ·
        </span>
        {(["general", "month"] as const).map((p) => (
          <Link
            key={p}
            href={`/leaderboard?metric=${metric}&period=${p}`}
            aria-current={period === p ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors ${
              period === p
                ? "border-dbz-blue-light/70 bg-white/12 text-white"
                : "border-dbz-border bg-dbz-card/70 text-white/70 hover:border-dbz-blue-light/50 hover:text-white"
            }`}
          >
            {p === "general" ? t("leaderboard.general") : t("leaderboard.thisMonth")}
          </Link>
        ))}
      </div>
      <p className="mb-3 text-sm text-white/60">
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
        <div className="space-y-5">
          {/* Tenkaichi Podium Top 3 */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {entries.slice(0, 3).map((e) => {
              const podiumTone =
                e.rank === 1
                  ? "border-dbz-gold/55 bg-gradient-to-b from-amber-400/18 via-dbz-card/95 to-dbz-bg shadow-[0_10px_30px_-12px_rgba(254,253,3,0.35)] sm:order-2 sm:-translate-y-1"
                  : e.rank === 2
                    ? "border-slate-300/35 bg-gradient-to-b from-slate-200/10 via-dbz-card/95 to-dbz-bg sm:order-1"
                    : "border-dbz-orange/45 bg-gradient-to-b from-dbz-orange/14 via-dbz-card/95 to-dbz-bg sm:order-3";
              const rankBadgeTone =
                e.rank === 1
                  ? "bg-gradient-to-r from-amber-300 to-dbz-gold text-black"
                  : e.rank === 2
                    ? "bg-slate-200 text-black"
                    : "bg-dbz-orange text-black";
              return (
                <a
                  key={e.discordId}
                  href={`/profile/${e.discordId}`}
                  className={`group relative flex items-center gap-3.5 overflow-hidden rounded-2xl border p-4 transition-transform duration-150 hover:-translate-y-0.5 sm:flex-col sm:items-center sm:text-center ${podiumTone}`}
                >
                  <span
                    className={`inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full px-2.5 font-display text-sm font-black tabular-nums ${rankBadgeTone}`}
                  >
                    #{e.rank}
                  </span>
                  {e.avatarUrl && (
                    <Avatar
                      src={e.avatarUrl}
                      userId={e.discordId}
                      size={52}
                      className="shrink-0 rounded-xl border-2 border-white/20 transition-colors group-hover:border-dbz-gold"
                    />
                  )}
                  <div className="min-w-0 flex-1 sm:w-full">
                    <div className="flex flex-wrap items-center gap-1.5 sm:justify-center">
                      <span className="truncate font-display text-sm font-extrabold text-white transition-colors group-hover:text-dbz-gold">
                        {e.username ??
                          t("leaderboard.warriorFallback", { id: e.discordId.slice(-4) })}
                      </span>
                      {vipTiers.has(e.discordId) && (
                        <VipBadge tier={vipTiers.get(e.discordId)!} compact />
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs sm:justify-center">
                      <span className="rounded-full border border-dbz-orange/35 bg-dbz-orange/15 px-2 py-0.5 font-bold tabular-nums text-amber-200">
                        {t("leaderboard.levelShort")} {e.level}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-white/85">
                        {metric === "zeni"
                          ? formatZeni(e.zeni, locale)
                          : `${format.number(e.xp)} ${t("xpCol")}`}
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>

          {/* Mobile warrior cards (zero horizontal scroll on phones) */}
          <ul className="space-y-2 md:hidden">
            {entries.slice(3).map((e) => (
              <li key={e.discordId}>
                <a
                  href={`/profile/${e.discordId}`}
                  className="flex min-h-16 items-center gap-3 rounded-xl border border-white/10 bg-dbz-card/90 px-3 py-2.5 transition-colors hover:border-dbz-orange/50"
                >
                  <span className="w-9 shrink-0 text-center font-display text-sm font-black tabular-nums text-white/60">
                    #{e.rank}
                  </span>
                  {e.avatarUrl && (
                    <Avatar
                      src={e.avatarUrl}
                      userId={e.discordId}
                      size={40}
                      className="shrink-0 rounded-lg border border-white/15"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-white">
                        {e.username ??
                          t("leaderboard.warriorFallback", { id: e.discordId.slice(-4) })}
                      </span>
                      {vipTiers.has(e.discordId) && (
                        <VipBadge tier={vipTiers.get(e.discordId)!} compact />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-white/65">
                      <span className="font-bold text-dbz-orange">
                        {t("leaderboard.levelShort")} {e.level}
                      </span>
                      <span aria-hidden>·</span>
                      <span className="truncate font-mono tabular-nums text-amber-200/90">
                        {formatZeni(e.zeni, locale)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="block font-mono text-xs font-bold tabular-nums text-white">
                      {metric === "zeni" ? formatZeni(e.zeni, locale) : format.number(e.xp)}
                    </span>
                    <span className="block text-[11px] uppercase tracking-wider text-white/50">
                      {metric === "zeni" ? t("leaderboard.zeniShort") : t("xpCol")}
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>

          {/* Desktop full table */}
          <div className="dbz-panel hidden overflow-hidden rounded-2xl md:block">
            <table className="w-full">
              <thead className="border-b border-white/12 bg-dbz-border/40">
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
                  <th className="p-4 text-right text-xs font-bold uppercase tracking-widest text-dbz-blue-light">
                    {t("leaderboard.zeniShort")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {entries.map((e) => (
                  <tr
                    key={e.discordId}
                    className={`transition-colors hover:bg-dbz-blue-light/10 ${e.rank <= 3 ? "bg-dbz-yellow/[0.04]" : ""}`}
                  >
                    <td className="p-4 font-saiyan text-2xl tabular-nums">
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
                      <a href={`/profile/${e.discordId}`} className="group flex items-center gap-3">
                        {e.avatarUrl && (
                          <Avatar
                            src={e.avatarUrl}
                            userId={e.discordId}
                            size={40}
                            className="rounded-lg border border-dbz-border transition-colors group-hover:border-dbz-orange"
                          />
                        )}
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-white transition-colors group-hover:text-dbz-orange">
                            {e.username ??
                              t("leaderboard.warriorFallback", { id: e.discordId.slice(-4) })}
                          </span>
                          {vipTiers.has(e.discordId) && (
                            <VipBadge tier={vipTiers.get(e.discordId)!} compact />
                          )}
                        </span>
                      </a>
                    </td>
                    <td className="p-4 text-right font-saiyan text-xl tabular-nums text-dbz-orange">
                      {e.level}
                    </td>
                    <td className="p-4 text-right font-mono text-sm tabular-nums text-gray-300">
                      {format.number(e.xp)}
                    </td>
                    <td className="p-4 text-right font-mono text-sm tabular-nums text-dbz-yellow">
                      {formatZeni(e.zeni, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </PageShell>
  );
}
