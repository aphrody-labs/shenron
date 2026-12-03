import { db } from "@/lib/db";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Crayon, Document, Etoile, Plus } from "@aphrody/shenron-ui/icones";
import { Badge } from "@aphrody/shenron-ui/badge";
import { Button } from "@aphrody/shenron-ui/button";
import { cn } from "@aphrody/shenron-ui/lib/utils";
import type { PostStatus } from "@/db/schema";
import { nowDate } from "@/lib/clock";

const dateCourte = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const dynamic = "force-dynamic";

export const metadata = { title: "Articles" };

/** Labels: `admin.posts.filters.<key>`. */
const FILTERS = ["all", "published", "scheduled", "draft"] as const;

type FilterKey = (typeof FILTERS)[number];

export default async function AdminPosts({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; statut?: string }>;
}) {
  const sp = await searchParams;
  // `?status=` ; l'ancien `?statut=` reste lu.
  const statut = sp.status ?? sp.statut;
  const filter: FilterKey = FILTERS.some((f) => f === statut) ? (statut as FilterKey) : "all";

  const t = await getTranslations("admin.posts");
  const all = await db.query.posts.findMany({
    orderBy: (p, { desc }) => desc(p.updatedAt),
    with: { author: true },
  });

  const now = nowDate();
  /** Le statut *effectif* : un « publié » daté dans le futur est en réalité programmé. */
  const effectiveStatus = (p: { status: PostStatus; publishedAt: Date | null }): PostStatus =>
    p.status === "published" && p.publishedAt && p.publishedAt > now ? "scheduled" : p.status;

  const counts = {
    all: all.length,
    published: all.filter((p) => effectiveStatus(p) === "published").length,
    scheduled: all.filter((p) => effectiveStatus(p) === "scheduled").length,
    draft: all.filter((p) => effectiveStatus(p) === "draft").length,
  };

  const posts = filter === "all" ? all : all.filter((p) => effectiveStatus(p) === filter);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-white">{t("title")}</h1>
          <p className="mt-1 text-[14px] text-white/50">{t("intro")}</p>
        </div>
        <Button size="lg" render={<Link href="/admin/posts/new" />}>
          <Plus className="size-4" />
          {t("newPost")}
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/admin/posts" : `/admin/posts?status=${f}`}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
              filter === f
                ? "bg-white text-black"
                : "bg-white/[0.06] text-white/65 hover:bg-white/[0.12] hover:text-white",
            )}
          >
            {t(`filters.${f}`)}
            <span className="tabular-nums opacity-55">{counts[f]}</span>
          </Link>
        ))}
      </div>

      {posts.length === 0 ? (
        <div className="grid place-items-center gap-3 rounded-xl border border-dashed border-white/15 px-6 py-16 text-center">
          <Document className="size-8 text-white/25" />
          <p className="text-[15px] font-medium text-white">
            {filter === "all" ? t("emptyAll") : t("emptyStatus")}
          </p>
          {filter === "all" && (
            <>
              <p className="max-w-md text-[14px] text-white/50">{t("emptyHint")}</p>
              <Button size="lg" render={<Link href="/admin/posts/new" />} className="mt-2">
                <Plus className="size-4" />
                {t("writeFirst")}
              </Button>
            </>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-white/10">
          {posts.map((post) => {
            const status = effectiveStatus(post);
            const date = post.publishedAt ?? post.updatedAt;
            return (
              <li
                key={post.id}
                className="group bg-white/[0.02] transition-colors hover:bg-white/[0.05]"
              >
                <Link
                  href={`/admin/posts/${post.id}`}
                  className="flex items-center gap-4 px-4 py-3.5"
                >
                  <div className="relative hidden aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-md bg-black/50 sm:block">
                    {post.cover ? (
                      <img
                        src={post.cover}
                        alt=""
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="grid size-full place-items-center text-white/20">
                        <Document className="size-4" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-[15px] font-semibold text-white">
                      {post.featured && (
                        <Etoile className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />
                      )}
                      {post.title}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] text-white/50">{post.excerpt}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-white/50">
                      <span>{post.author?.username ?? "—"}</span>
                      <span aria-hidden>·</span>
                      <span>{dateCourte.format(date)}</span>
                      <span aria-hidden>·</span>
                      <span>{t("readingMinutes", { count: post.readingMinutes })}</span>
                      {post.tags?.length > 0 && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="truncate">{post.tags.join(", ")}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <StatusPill status={status} />

                  <Crayon className="size-4 shrink-0 text-white/25 transition-colors group-hover:text-white/70" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

async function StatusPill({ status }: { status: PostStatus }) {
  const t = await getTranslations("admin.posts");
  if (status === "draft") return <Badge variant="secondary">{t("statusDraft")}</Badge>;
  if (status === "scheduled") return <Badge variant="warning">{t("statusScheduled")}</Badge>;
  return <Badge variant="success">{t("statusPublished")}</Badge>;
}
