/* oxlint-disable jsx-a11y/control-has-associated-label -- legacy UI kept as-is (behavior-preserving lint pass) */
/**
 * /admin/contests — arbitrage du concours communautaire.
 *
 * Deux usages, dans cet ordre :
 *  1. le classement complet des noteurs (l'objet du prix) et des fortunes ;
 *  2. l'ouverture du dossier d'un membre (`?member=<discordId>`, ancien `?membre=` encore lu) : chaque note,
 *     chaque avis, chaque commentaire, plus les signaux d'intégrité — le seul
 *     moyen de départager un gagnant d'un cliqueur d'étoiles.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { getMemberContributions, getTopRaters } from "@/lib/contributors";
import { getShenronLeaderboard, type LeaderboardEntry } from "@/lib/shenron";
import { MemberLedger } from "@/components/contest/MemberLedger";
import { formatZeni } from "@aphrody/shenron-config/zeni";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Concours communauté" };

const ID_DISCORD = /^\d{5,25}$/;

export default async function AdminConcoursPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string; membre?: string }>;
}) {
  await requireAdmin();
  const t = await getTranslations("admin.contests");
  const tCommon = await getTranslations("common");
  const format = await getFormatter();
  const locale = await getLocale();
  const fmt = (n: number) => format.number(n);
  const dateFmt = (iso: string | null) => (iso ? format.dateTime(new Date(iso), "dayMonth") : "—");
  const sp = await searchParams;
  const membre = sp.member ?? sp.membre;
  const selected = membre && ID_DISCORD.test(membre) ? membre : null;

  const [raters, richest, dossier] = await Promise.all([
    getTopRaters(200),
    getShenronLeaderboard(50, true, 0, "zeni", "general").catch(() => [] as LeaderboardEntry[]),
    selected
      ? getMemberContributions(selected, { limit: 500, viewerIsAdmin: true })
      : Promise.resolve(null),
  ]);

  const totalRatings = raters.reduce((s, r) => s + r.ratings, 0);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-saiyan text-3xl text-dbz-orange">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-white/55">
          {t("intro", { members: fmt(raters.length), ratings: fmt(totalRatings) })}
        </p>
      </header>

      {selected && !dossier && (
        <p className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3 text-sm text-amber-200">
          {t("noSiteAccount", { id: selected })}
        </p>
      )}

      {dossier && (
        <section className="rounded-3xl border border-dbz-orange/30 bg-dbz-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-widest text-white/40">{t("memberFile")}</p>
              <h2 className="font-saiyan text-2xl text-white">{dossier.member.username}</h2>
              <p className="font-mono text-xs text-white/40">{dossier.member.discordId}</p>
            </div>
            <div className="flex gap-2">
              <Link
                href={`/profile/${dossier.member.discordId}`}
                className="rounded border border-dbz-border px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white/70 hover:border-dbz-orange hover:text-dbz-orange"
              >
                {t("publicProfile")}
              </Link>
              <Link
                href="/admin/contests"
                className="rounded border border-dbz-border px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white/70 hover:border-dbz-orange hover:text-dbz-orange"
              >
                {tCommon("close")}
              </Link>
            </div>
          </div>
          <MemberLedger data={dossier} showSignals />
        </section>
      )}

      <section>
        <h2 className="mb-3 font-saiyan text-xl uppercase text-white">{t("ratersTitle")}</h2>
        {raters.length === 0 ? (
          <p className="text-sm text-white/45">{t("noRatings")}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-dbz-border">
            <table className="w-full min-w-[40rem] border-collapse text-sm">
              <thead className="bg-dbz-border/40 text-left text-xs uppercase tracking-widest text-dbz-blue-light">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">{t("member")}</th>
                  <th className="p-3 text-right">{t("ratings")}</th>
                  <th className="p-3 text-right">{t("reviews")}</th>
                  <th className="p-3 text-right">{t("comments")}</th>
                  <th className="p-3 text-right">{t("lastActivity")}</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-dbz-border/60">
                {raters.map((r) => (
                  <tr
                    key={r.userId}
                    className={r.rank <= 3 ? "bg-dbz-yellow/5" : "hover:bg-white/[.03]"}
                  >
                    <td className="p-3 font-saiyan text-lg text-dbz-orange">#{r.rank}</td>
                    <td className="p-3">
                      <span className="font-semibold text-white/85">{r.username}</span>
                      <span className="ml-2 font-mono text-[11px] text-white/30">
                        {r.discordId}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-amber-300">
                      {fmt(r.ratings)}
                    </td>
                    <td className="p-3 text-right font-mono text-white/65">
                      {fmt(r.ratingComments)}
                    </td>
                    <td className="p-3 text-right font-mono text-white/65">{fmt(r.comments)}</td>
                    <td className="p-3 text-right text-xs text-white/40">
                      {dateFmt(r.lastActivity)}
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/contests?member=${r.discordId}`}
                        className="rounded border border-dbz-border px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-white/60 hover:border-dbz-orange hover:text-dbz-orange"
                      >
                        {t("file")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-saiyan text-xl uppercase text-white">{t("richestTitle")}</h2>
        {richest.length === 0 ? (
          <p className="text-sm text-white/45">{t("botApiEmpty")}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-dbz-border">
            <table className="w-full min-w-[30rem] border-collapse text-sm">
              <thead className="bg-dbz-border/40 text-left text-xs uppercase tracking-widest text-dbz-blue-light">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">{t("member")}</th>
                  <th className="p-3 text-right">{t("level")}</th>
                  <th className="p-3 text-right">{t("zeni")}</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-dbz-border/60">
                {richest.map((e, i) => (
                  <tr key={e.discordId} className="hover:bg-white/[.03]">
                    <td className="p-3 font-saiyan text-lg text-amber-300">#{e.rank || i + 1}</td>
                    <td className="p-3">
                      <span className="font-semibold text-white/85">
                        {e.username ?? t("warriorFallback", { suffix: e.discordId.slice(-4) })}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-white/30">
                        {e.discordId}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono text-white/65">{e.level}</td>
                    <td className="p-3 text-right font-mono font-bold text-amber-300">
                      {formatZeni(e.zeni, locale)}
                    </td>
                    <td className="p-3 text-right">
                      <Link
                        href={`/admin/contests?member=${e.discordId}`}
                        className="rounded border border-dbz-border px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-white/60 hover:border-dbz-orange hover:text-dbz-orange"
                      >
                        {t("file")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
