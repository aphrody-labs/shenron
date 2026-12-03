"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  ExternalLink,
  EyeOff,
  HelpCircle,
  Loader2,
  Pin,
  Save,
  Star,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";

import type { JSONContent } from "@tiptap/react";
import { ShenronEditor } from "@/components/editor";
import { Badge } from "@aphrody/shenron-ui/badge";
import { Button } from "@aphrody/shenron-ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@aphrody/shenron-ui/card";
import { Input } from "@aphrody/shenron-ui/input";
import { Label } from "@aphrody/shenron-ui/label";
import { Switch } from "@aphrody/shenron-ui/switch";
import { ImageField } from "@/components/admin/ImageField";
import { slugify } from "@aphrody/shenron-config/slug";
import type { PostContentDoc, PostStatus } from "@/db/schema";
import { checkFaqSlug, deleteFaqPost, saveFaqPost, type FaqPostInput } from "./_actions";
import { isFuture as isDateFuture } from "@/lib/clock";

const FAQ_PATH_PREFIX = "/faq/";

export type FaqQuestionContext = {
  id: string;
  title: string;
  body: string;
  category: string | null;
  authorName: string | null;
  isAnonymous: boolean;
};

export type FaqDraft = {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  doc: PostContentDoc | null;
  cover: string | null;
  coverAlt: string | null;
  coverCaption: string | null;
  tags: string[];
  status: PostStatus;
  publishedAt: string | null;
  featured: boolean;
  pinned: boolean;
  questionId: string | null;
  showAskerAnonymous: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImage: string | null;
  noindex: boolean;
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function FaqEditor({
  initial,
  question,
  siteUrl,
}: {
  initial: FaqDraft;
  question: FaqQuestionContext | null;
  siteUrl: string;
}) {
  const t = useTranslations("admin.faq");
  const format = useFormatter();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [draft, setDraft] = useState<FaqDraft>(initial);
  const [dateInput, setDateInput] = useState(() => toLocalInput(initial.publishedAt));
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug));
  const [slugState, setSlugState] = useState<"idle" | "checking" | "free" | "taken">("idle");
  const [tagInput, setTagInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [dirty, setDirty] = useState(false);

  const set = useCallback(<K extends keyof FaqDraft>(key: K, value: FaqDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
  }, []);

  const effectiveSlug = slugTouched ? draft.slug : slugify(draft.title);

  useEffect(() => {
    if (!effectiveSlug) {
      setSlugState("idle");
      return;
    }
    setSlugState("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await checkFaqSlug(effectiveSlug, draft.id);
        setSlugState(res.available ? "free" : "taken");
      } catch {
        setSlugState("idle");
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [effectiveSlug, draft.id]);

  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const onDocChange = useCallback((doc: PostContentDoc) => {
    setDraft((d) => ({ ...d, doc }));
    setDirty(true);
  }, []);

  const addTag = (raw: string) => {
    const clean = raw.trim().toLowerCase();
    if (!clean || draft.tags.includes(clean) || draft.tags.length >= 8) return;
    set("tags", [...draft.tags, clean]);
    setTagInput("");
  };

  const submit = useCallback(
    (status: PostStatus) => {
      setError(null);
      const payload: FaqPostInput = {
        id: draft.id,
        title: draft.title,
        slug: effectiveSlug,
        excerpt: draft.excerpt,
        doc: draft.doc as Record<string, unknown> | null,
        cover: draft.cover ?? undefined,
        coverAlt: draft.coverAlt ?? undefined,
        coverCaption: draft.coverCaption ?? undefined,
        tags: draft.tags,
        status,
        publishedAt: dateInput ? new Date(dateInput).toISOString() : undefined,
        featured: draft.featured,
        pinned: draft.pinned,
        questionId: draft.questionId,
        showAskerAnonymous: draft.showAskerAnonymous,
        seoTitle: draft.seoTitle ?? undefined,
        seoDescription: draft.seoDescription ?? undefined,
        ogImage: draft.ogImage ?? undefined,
        noindex: draft.noindex,
      };

      startTransition(async () => {
        const res = await saveFaqPost(payload);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setDirty(false);
        setSavedAt(new Date());
        setDraft((d) => ({ ...d, id: res.id, slug: res.slug, status }));
        setSlugTouched(true);
        if (!draft.id) router.replace(`/admin/faq/${res.id}`);
        else router.refresh();
      });
    },
    [draft, effectiveSlug, dateInput, router],
  );

  const scheduled = draft.status === "scheduled" && isDateFuture(dateInput);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/faq"
            className="inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("publicFaq")}
          </Link>
          {draft.id && draft.status === "published" && (
            <Link
              href={`/faq/${draft.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1 text-xs text-dbz-orange hover:underline"
            >
              {t("viewOnline")}
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedAt && !dirty && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              {t("editor.savedAt", {
                time: format.dateTime(savedAt, "time"),
              })}
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => submit("draft")}
          >
            <Save className="mr-1.5 h-4 w-4" />
            {t("draft")}
          </Button>
          {dateInput && isDateFuture(dateInput) && (
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => submit("scheduled")}
            >
              <CalendarClock className="mr-1.5 h-4 w-4" />
              {t("editor.schedule")}
            </Button>
          )}
          <Button
            type="button"
            disabled={pending}
            onClick={() => submit("published")}
            className="bg-dbz-orange text-black hover:bg-dbz-orange/90"
          >
            {pending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {draft.status === "published" ? t("editor.update") : t("publish")}
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {question && (
        <Card className="border-dbz-orange/35 bg-dbz-orange/[0.05]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-sm text-dbz-orange">
              <span className="inline-flex items-center gap-1.5">
                <HelpCircle className="h-4 w-4" />
                {t("editor.answerTo")}
              </span>
              <span className="text-xs font-normal text-white/65">
                {t(
                  question.isAnonymous ? "editor.originalAuthorAnonymous" : "editor.originalAuthor",
                  { name: question.authorName ?? t("visitor") },
                )}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="font-semibold text-white">{question.title}</p>
            <p className="whitespace-pre-wrap text-white/75">{question.body}</p>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <EyeOff className="h-4 w-4 text-dbz-orange" />
                <div>
                  <p className="text-xs font-medium text-white">{t("editor.showAnonymous")}</p>
                  <p className="text-[11px] text-white/55">
                    {question.isAnonymous ? t("editor.askedAnonymous") : t("editor.anonymousHint")}
                  </p>
                </div>
              </div>
              <Switch
                checked={draft.showAskerAnonymous}
                onCheckedChange={(v) => set("showAskerAnonymous", v)}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
        {/* Colonne principale : titre, extrait, éditeur riche */}
        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="faq-title">{t("editor.titleLabel")}</Label>
            <Input
              id="faq-title"
              value={draft.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder={t("editor.titlePlaceholder")}
              className="text-lg font-bold"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="faq-excerpt">{t("editor.excerptLabel")}</Label>
            <textarea
              id="faq-excerpt"
              value={draft.excerpt}
              onChange={(e) => set("excerpt", e.target.value)}
              placeholder={t("editor.excerptPlaceholder")}
              rows={2}
              maxLength={320}
              className="w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-dbz-orange focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <Label>{t("editor.contentLabel")}</Label>
            <ShenronEditor
              format="doc"
              preset="article"
              value={initial.doc as JSONContent | null}
              onChangeDoc={(doc) => onDocChange(doc as PostContentDoc)}
              uploadSubdir="faq"
              autosaveKey={`faq:${initial.id ?? "nouveau"}`}
              autosaveLabel={draft.title || t("editor.untitled")}
              onSave={() => submit(draft.status)}
              maxHeight="70vh"
              ariaLabel={t("editor.contentAria")}
              placeholder={t("editor.contentPlaceholder")}
            />
          </div>
        </div>

        {/* Colonne latérale : publication, couverture, tags, SEO */}
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-sm">
                <span>{t("editor.publication")}</span>
                <Badge variant={draft.status === "published" ? "default" : "secondary"}>
                  {scheduled
                    ? t("editor.scheduled")
                    : draft.status === "published"
                      ? t("published")
                      : t("draft")}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="faq-slug">{t("editor.slugLabel")}</Label>
                <Input
                  id="faq-slug"
                  value={effectiveSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", slugify(e.target.value));
                  }}
                />
                {slugState === "taken" && (
                  <p className="text-xs text-rose-400">{t("editor.slugTaken")}</p>
                )}
                {slugState === "free" && (
                  <p className="text-xs text-emerald-400">
                    {siteUrl}
                    {FAQ_PATH_PREFIX}
                    {effectiveSlug}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="faq-date">{t("editor.dateLabel")}</Label>
                <Input
                  id="faq-date"
                  type="datetime-local"
                  value={dateInput}
                  onChange={(e) => {
                    setDateInput(e.target.value);
                    setDirty(true);
                  }}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs text-white/80">
                  <Pin className="h-3.5 w-3.5 text-dbz-orange" />
                  {t("editor.pin")}
                </span>
                <Switch checked={draft.pinned} onCheckedChange={(v) => set("pinned", v)} />
              </div>

              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs text-white/80">
                  <Star className="h-3.5 w-3.5 text-dbz-orange" />
                  {t("editor.feature")}
                </span>
                <Switch checked={draft.featured} onCheckedChange={(v) => set("featured", v)} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">{t("editor.cover")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ImageField
                value={draft.cover ?? ""}
                onChange={(v) => set("cover", v || null)}
                subdir="faq"
                column="cover"
              />
              <Input
                placeholder={t("editor.coverAlt")}
                value={draft.coverAlt ?? ""}
                onChange={(e) => set("coverAlt", e.target.value || null)}
              />
              <Input
                placeholder={t("editor.coverCaption")}
                value={draft.coverCaption ?? ""}
                onChange={(e) => set("coverCaption", e.target.value || null)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">{t("editor.tags")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                  placeholder={t("editor.tagPlaceholder")}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => addTag(tagInput)}
                >
                  {t("editor.addTag")}
                </Button>
              </div>
              {draft.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {draft.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 text-xs text-white/80"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() =>
                          set(
                            "tags",
                            draft.tags.filter((other) => other !== tag),
                          )
                        }
                        className="text-white/45 hover:text-white"
                        aria-label={t("editor.removeTag", { tag })}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {draft.id && (
            <form action={deleteFaqPost}>
              <input type="hidden" name="id" value={draft.id} />
              <Button type="submit" variant="destructive" className="w-full">
                <Trash2 className="mr-1.5 h-4 w-4" />
                {t("editor.delete")}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
