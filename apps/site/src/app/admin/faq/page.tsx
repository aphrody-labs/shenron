import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  Archive,
  CheckCircle2,
  EyeOff,
  ExternalLink,
  HelpCircle,
  MessageSquare,
  PenLine,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { db } from "@/lib/db";
import { faqPosts, faqQuestions, FAQ_QUESTION_STATUSES, type FaqQuestionStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { dateCourte } from "@/lib/dates";
import { countCommentsBatch, reactionCounts } from "@/lib/social";
import { AdminPageHeading } from "@/components/admin/admin-ui";
import { PublicViewLink } from "@/components/kit";
import { Button } from "@aphrody/shenron-ui/button";
import { Badge } from "@aphrody/shenron-ui/badge";
import { moderateQuestionAction, toggleFaqPublish } from "./_actions";

export const dynamic = "force-dynamic";

export const metadata = { title: "FAQ publique" };

const QUESTION_FILTERS: { key: FaqQuestionStatus | "all"; label: string }[] = [
  { key: "pending", label: "En attente" },
  { key: "answered", label: "Répondues" },
  { key: "archived", label: "Archivées" },
  { key: "all", label: "Toutes" },
];

export default async function AdminFaqPage({
  searchParams,
}: {
  searchParams: Promise<{ qStatus?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const qFilter: FaqQuestionStatus | "all" =
    sp.qStatus &&
    (sp.qStatus === "all" || (FAQ_QUESTION_STATUSES as readonly string[]).includes(sp.qStatus))
      ? (sp.qStatus as FaqQuestionStatus | "all")
      : "pending";

  const [questions, posts] = await Promise.all([
    db.query.faqQuestions.findMany({
      where: qFilter === "all" ? undefined : eq(faqQuestions.status, qFilter),
      orderBy: [desc(faqQuestions.createdAt)],
      limit: 100,
      with: { author: { columns: { username: true } } },
    }),
    db.query.faqPosts.findMany({
      orderBy: [desc(faqPosts.pinned), desc(faqPosts.updatedAt)],
      limit: 100,
      with: {
        author: { columns: { username: true } },
        question: { columns: { id: true, title: true } },
      },
    }),
  ]);

  const ids = posts.map((p) => p.id);
  const [likesMap, commentsMap] = await Promise.all([
    ids.length
      ? reactionCounts("faq", ids).catch(() => new Map<string, number>())
      : new Map<string, number>(),
    ids.length
      ? countCommentsBatch("faq", ids).catch(() => new Map<string, number>())
      : new Map<string, number>(),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminPageHeading page="faq" />
        <div className="flex flex-wrap items-center gap-2">
          <PublicViewLink href="/faq" label="Voir la FAQ publique" />
          <Link href="/admin/moderation/comments">
            <Button variant="outline" size="sm">
              <MessageSquare className="mr-1.5 h-4 w-4" />
              Modérer les commentaires
            </Button>
          </Link>
          <Link href="/admin/faq/new">
            <Button size="sm" className="bg-dbz-orange text-black hover:bg-dbz-orange/90">
              <Plus className="mr-1.5 h-4 w-4" />
              Nouveau post (sans question)
            </Button>
          </Link>
        </div>
      </div>

      {/* Section 1 : Questions reçues */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <HelpCircle className="h-5 w-5 text-dbz-orange" />
            Questions de la communauté ({questions.length})
          </h2>
          <nav className="flex flex-wrap gap-2">
            {QUESTION_FILTERS.map((f) => (
              <Link
                key={f.key}
                href={f.key === "pending" ? "/admin/faq" : `/admin/faq?qStatus=${f.key}`}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  qFilter === f.key
                    ? "border-dbz-orange/60 bg-dbz-orange/15 text-dbz-orange"
                    : "border-white/15 text-white/60 hover:border-white/30 hover:text-white"
                }`}
              >
                {f.label}
              </Link>
            ))}
          </nav>
        </div>

        {questions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-white/50">
            Aucune question dans cet onglet.
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q) => (
              <div
                key={q.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:items-start"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {q.category && <Badge variant="secondary">{q.category}</Badge>}
                    <Badge
                      variant={
                        q.status === "answered"
                          ? "default"
                          : q.status === "archived"
                            ? "outline"
                            : "secondary"
                      }
                    >
                      {q.status === "pending"
                        ? "En attente"
                        : q.status === "answered"
                          ? "Répondue"
                          : "Archivée"}
                    </Badge>
                    {q.isAnonymous && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-dbz-orange/40 bg-dbz-orange/10 px-2 py-0.5 text-[11px] text-dbz-orange">
                        <EyeOff className="h-3 w-3" />
                        Anonymat demandé
                      </span>
                    )}
                    <span className="text-white/45">
                      par {q.authorName ?? q.author?.username ?? "Visiteur"} ·{" "}
                      {dateCourte(q.createdAt)}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white">{q.title}</h3>
                  <p className="whitespace-pre-wrap text-sm text-white/70">{q.body}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link href={`/admin/faq/new?questionId=${q.id}`}>
                    <Button size="sm" className="bg-dbz-orange text-black hover:bg-dbz-orange/90">
                      <PenLine className="mr-1.5 h-3.5 w-3.5" />
                      Répondre &amp; créer un post
                    </Button>
                  </Link>

                  {q.status !== "archived" ? (
                    <form action={moderateQuestionAction}>
                      <input type="hidden" name="id" value={q.id} />
                      <input type="hidden" name="action" value="archived" />
                      <Button type="submit" size="sm" variant="outline">
                        <Archive className="mr-1 h-3.5 w-3.5" />
                        Archiver
                      </Button>
                    </form>
                  ) : (
                    <form action={moderateQuestionAction}>
                      <input type="hidden" name="id" value={q.id} />
                      <input type="hidden" name="action" value="pending" />
                      <Button type="submit" size="sm" variant="outline">
                        <RotateCcw className="mr-1 h-3.5 w-3.5" />
                        Réouvrir
                      </Button>
                    </form>
                  )}

                  <form action={moderateQuestionAction}>
                    <input type="hidden" name="id" value={q.id} />
                    <input type="hidden" name="action" value="delete" />
                    <Button type="submit" size="sm" variant="destructive" aria-label="Supprimer">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2 : Posts FAQ */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">Posts FAQ ({posts.length})</h2>
        {posts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-white/50">
            Aucun post FAQ pour l&apos;instant.
          </div>
        ) : (
          <div className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
            {posts.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant={p.published ? "default" : "secondary"}>
                      {p.published ? "Publié" : "Brouillon"}
                    </Badge>
                    {p.pinned && (
                      <span className="inline-flex items-center gap-1 text-dbz-orange">
                        <Pin className="h-3 w-3" />
                        Épinglé
                      </span>
                    )}
                    {p.question && (
                      <span className="text-white/50">
                        Réponse à : {p.question.title.slice(0, 50)}
                      </span>
                    )}
                    <span className="text-white/40">
                      {likesMap.get(p.id) ?? 0} j&apos;aime · {commentsMap.get(p.id) ?? 0}{" "}
                      commentaires
                    </span>
                  </div>
                  <Link
                    href={`/admin/faq/${p.id}`}
                    className="block truncate font-semibold text-white hover:text-dbz-orange"
                  >
                    {p.title}
                  </Link>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <form action={toggleFaqPublish}>
                    <input type="hidden" name="id" value={p.id} />
                    <Button type="submit" size="sm" variant="outline">
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      {p.published ? "Dépublier" : "Publier"}
                    </Button>
                  </form>
                  <Link href={`/admin/faq/${p.id}`}>
                    <Button size="sm" variant="secondary">
                      Éditer
                    </Button>
                  </Link>
                  {p.published && (
                    <Link href={`/faq/${p.slug}`} target="_blank">
                      <Button size="sm" variant="ghost" aria-label="Voir en ligne">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
