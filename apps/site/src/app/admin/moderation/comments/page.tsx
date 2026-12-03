/**
 * /admin/moderation/comments — la file unique des commentaires du site.
 *
 * Elle existe parce que le socle social est polymorphe : un commentaire peut
 * viser un article, une fiche wiki, un databook ou une tier list. Une file par
 * surface aurait signifié quatre écrans et trois oublis. Ici, un seul, trié du
 * plus récent au plus ancien, avec le lien de retour vers le contexte.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { listModerationQueue } from "@/lib/social";
import { COMMENT_STATUSES, type CommentStatus } from "@/db/schema";
import { ModerationQueue, type QueueRow } from "./ModerationQueue";
import { PublicViewLink } from "@/components/kit";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Commentaires" };

const FILTERS = ["all", "visible", "hidden", "deleted"] as const;

export default async function CommentModerationPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; statut?: string }>;
}) {
  const sp = await searchParams;
  // `?status=` ; l'ancien `?statut=` reste lu.
  const statut = sp.status ?? sp.statut;
  const filter =
    statut && (statut === "all" || (COMMENT_STATUSES as readonly string[]).includes(statut))
      ? (statut as CommentStatus | "all")
      : "all";

  const { entries, total } = await listModerationQueue({ status: filter, limit: 100 });
  const t = await getTranslations("admin.commentModeration");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-white">{t("title")}</h1>
          <p className="mt-1 text-[14px] text-white/50">{t("intro")}</p>
        </div>
        <div className="flex items-center gap-4">
          <PublicViewLink href="/news/feed/discussions" label={t("viewPublicFeed")} />
          <Link
            href="/admin/moderation"
            className="text-[13px] text-white/60 underline-offset-4 hover:text-white hover:underline"
          >
            {t("discordModeration")}
          </Link>
        </div>
      </header>

      <nav className="flex flex-wrap items-center gap-2" aria-label={t("filterByStatus")}>
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "?" : `?status=${f}`}
            aria-current={filter === f ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
              filter === f
                ? "border-dbz-orange/60 bg-dbz-orange/10 text-dbz-orange"
                : "border-white/15 text-white/60 hover:border-white/30 hover:text-white"
            }`}
          >
            {t(`filters.${f}`)}
          </Link>
        ))}
        <span className="ml-auto text-[13px] tabular-nums text-white/40">
          {t("messageCount", { count: total })}
        </span>
      </nav>

      <ModerationQueue rows={entries as QueueRow[]} />
    </div>
  );
}
