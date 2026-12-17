// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowUp,
  CheckCircle2,
  Clock,
  EyeOff,
  Heart,
  HelpCircle,
  MessageSquare,
  Pin,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type { FaqSort, PublicFaqSummary } from "@/lib/faq";
import { assetUrl } from "@/lib/assets";
import { TUnit } from "@/components/T";

const QUESTION_CATEGORIES = [
  "Canon",
  "Puissances",
  "Chronologie",
  "Manga",
  "Anime",
  "Databooks",
  "Autre",
] as const;

export function FaqHubClient({
  initialItems,
  initialTotal,
  initialTags,
  defaultUsername,
}: {
  initialItems: PublicFaqSummary[];
  initialTotal: number;
  initialTags: { tag: string; count: number }[];
  defaultUsername: string | null;
}) {
  const tUi = useTranslations("uiInline");
  const t = useTranslations("faq");

  const [items, setItems] = useState<PublicFaqSummary[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [tags] = useState(initialTags);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState("");
  const [sort, setSort] = useState<FaqSort>("recent");
  const [loading, setLoading] = useState(false);
  const firstRender = useRef(true);

  // Question form state
  const [askOpen, setAskOpen] = useState(false);
  const [qTitle, setQTitle] = useState("");
  const [qCategory, setQCategory] = useState<string>("Canon");
  const [qBody, setQBody] = useState("");
  const [qName, setQName] = useState(defaultUsername ?? "");
  const [qAnon, setQAnon] = useState(false);
  const [qWebsite, setQWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        if (query.trim()) sp.set("q", query.trim());
        if (activeTag) sp.set("tag", activeTag);
        if (sort !== "recent") sp.set("sort", sort);
        const res = await fetch(`/api/faq?${sp.toString()}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: PublicFaqSummary[];
          total: number;
        };
        setItems(data.items);
        setTotal(data.total);
      } catch {
        // Ignore abort
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, activeTag, sort]);

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitState(null);
    try {
      const res = await fetch("/api/faq/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: qTitle,
          body: qBody,
          category: qCategory,
          authorName: qName,
          isAnonymous: qAnon,
          website: qWebsite,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setSubmitState({ ok: false, msg: data.error ?? t("submitError") });
        return;
      }
      setSubmitState({ ok: true, msg: t("submitSuccess") });
      setQTitle("");
      setQBody("");
      setQAnon(false);
    } catch {
      setSubmitState({ ok: false, msg: t("submitError") });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="faq-hub" aria-labelledby="faq-hub-heading" className="space-y-7">
      {/* Editorial header + Ask a question CTA */}
      <header className="faq-editorial-header rounded-3xl border border-white/12 p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <p className="inline-flex items-center gap-2 rounded-full border border-dbz-orange/35 bg-dbz-orange/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-dbz-orange">
              <Sparkles className="h-3.5 w-3.5" />
              {t("eyebrow")}
            </p>
            <h2
              id="faq-hub-heading"
              className="text-[clamp(1.6rem,1.1rem+2vw,2.45rem)] font-[850] leading-[1.08] tracking-tight text-white"
            >
              {t("title")}
            </h2>
            <p className="text-[0.95rem] leading-relaxed text-white/70 sm:text-base">
              {t("subtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:flex-col sm:items-end">
            <button
              type="button"
              onClick={() => {
                setAskOpen((v) => !v);
                setSubmitState(null);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-dbz-orange px-5 py-3 text-sm font-bold text-black shadow-lg shadow-dbz-orange/25 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
            >
              {askOpen ? <X className="h-4 w-4" /> : <HelpCircle className="h-4 w-4" />}
              {askOpen ? t("cancel") : t("askCta")}
            </button>

            <a
              href="#power-consensus"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white/70 transition hover:border-amber-400/40 hover:text-amber-200"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              {tUi("retour_au_classement_pws_mth2tbu")}
            </a>
          </div>
        </div>

        {/* Collapsible question form */}
        {askOpen && (
          <form
            onSubmit={handleAskSubmit}
            className="mt-6 space-y-4 rounded-2xl border border-white/15 bg-black/55 p-5 shadow-inner backdrop-blur-md"
          >
            <div className="space-y-1 border-b border-white/10 pb-3">
              <h3 className="text-lg font-bold text-white">{t("formTitle")}</h3>
              <p className="text-xs text-white/60">{t("formSubtitle")}</p>
            </div>

            {/* Honeypot */}
            <input
              type="text"
              name="website"
              value={qWebsite}
              onChange={(e) => setQWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid gap-4 sm:grid-cols-[1fr_13rem]">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-white/80">{t("fieldSubject")}</span>
                <input
                  required
                  minLength={6}
                  maxLength={180}
                  value={qTitle}
                  onChange={(e) => setQTitle(e.target.value)}
                  placeholder={t("fieldSubjectPlaceholder")}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-dbz-orange focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-white/80">{t("fieldCategory")}</span>
                <select
                  value={qCategory}
                  onChange={(e) => setQCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#121216] px-3 py-2.5 text-sm text-white focus:border-dbz-orange focus:outline-none"
                >
                  {QUESTION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-white/80">{t("fieldDetails")}</span>
              <textarea
                required
                minLength={10}
                maxLength={4000}
                rows={4}
                value={qBody}
                onChange={(e) => setQBody(e.target.value)}
                placeholder={t("fieldDetailsPlaceholder")}
                className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-dbz-orange focus:outline-none"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2 sm:items-center">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-white/80">{t("fieldName")}</span>
                <input
                  maxLength={50}
                  value={qName}
                  onChange={(e) => setQName(e.target.value)}
                  placeholder={t("fieldNamePlaceholder")}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-sm text-white placeholder:text-white/35 focus:border-dbz-orange focus:outline-none"
                />
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-white/25">
                <input
                  type="checkbox"
                  checked={qAnon}
                  onChange={(e) => setQAnon(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/30 accent-dbz-orange"
                />
                <span className="space-y-0.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <EyeOff className="h-3.5 w-3.5 text-dbz-orange" />
                    {t("fieldAnonymous")}
                  </span>
                  <span className="block text-[11px] text-white/55">{t("fieldAnonymousHint")}</span>
                </span>
              </label>
            </div>

            {submitState && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                  submitState.ok
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                }`}
              >
                {submitState.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{submitState.msg}</span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-dbz-orange px-5 py-2.5 text-sm font-bold text-black transition hover:brightness-110 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? t("submitting") : t("submitQuestion")}
              </button>
            </div>
          </form>
        )}
      </header>

      {/* Search, sort & topic filters */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4 backdrop-blur-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="search"
              aria-label={t("searchPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full rounded-xl border border-white/12 bg-black/40 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-dbz-orange focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1">
            {(["recent", "popular", "discussed"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSort(s)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  sort === s
                    ? "bg-dbz-orange text-black shadow-sm"
                    : "text-white/65 hover:text-white"
                }`}
              >
                {s === "recent"
                  ? t("sortRecent")
                  : s === "popular"
                    ? t("sortPopular")
                    : t("sortDiscussed")}
              </button>
            ))}
          </div>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveTag("")}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                activeTag === ""
                  ? "border-dbz-orange/60 bg-dbz-orange/20 text-amber-200"
                  : "border-white/12 bg-white/[0.02] text-white/60 hover:border-white/25 hover:text-white"
              }`}
            >
              {t("allTags")}
            </button>
            {tags.map((tg) => (
              <button
                key={tg.tag}
                type="button"
                onClick={() => setActiveTag((cur) => (cur === tg.tag ? "" : tg.tag))}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  activeTag === tg.tag
                    ? "border-dbz-orange/60 bg-dbz-orange/20 text-amber-200"
                    : "border-white/12 bg-white/[0.02] text-white/60 hover:border-white/25 hover:text-white"
                }`}
              >
                #{tg.tag} <span className="text-white/40">({tg.count})</span>
              </button>
            ))}
            <span className="ml-auto text-xs font-medium tabular-nums text-white/45">
              {t("resultCount", { count: total })}
            </span>
          </div>
        )}
      </div>

      {/* FAQ posts grid */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
          <HelpCircle className="mx-auto h-8 w-8 text-white/30" />
          <h3 className="mt-3 text-base font-semibold text-white">{t("emptyTitle")}</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-white/60">{t("emptyBody")}</p>
        </div>
      ) : (
        <div
          className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 transition-opacity ${
            loading ? "opacity-60" : "opacity-100"
          }`}
        >
          {items.map((item) => {
            const coverSrc = assetUrl(item.cover);
            return (
              <Link
                key={item.id}
                href={`/faq/${item.slug}`}
                className={`group flex flex-col overflow-hidden rounded-2xl border transition duration-200 hover:-translate-y-1 hover:border-dbz-orange/50 ${
                  item.pinned
                    ? "faq-post-card-pinned border-dbz-orange/40"
                    : "faq-post-card border-white/10"
                }`}
              >
                {coverSrc && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-black/50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverSrc}
                      alt={item.coverAlt ?? item.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                      loading="lazy"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 to-transparent" />
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    {item.pinned && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-dbz-orange/40 bg-dbz-orange/20 px-2.5 py-0.5 text-amber-200">
                        <Pin className="h-3 w-3" />
                        {t("pinnedBadge")}
                      </span>
                    )}
                    <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-white/75">
                      {item.question ? t("questionBadge") : t("dossierBadge")}
                    </span>
                  </div>

                  <h3 className="mt-3 text-lg font-extrabold leading-snug text-white transition group-hover:text-amber-300">
                    {item.title}
                  </h3>

                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-white/65">
                    {item.excerpt}
                  </p>

                  {item.question && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-white/50">
                      {item.question.anonymous ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5 shrink-0 text-white/40" />
                          <span>{t("askedAnonymously")}</span>
                        </>
                      ) : (
                        <span>{t("askedBy", { name: item.question.askerName ?? "Membre" })}</span>
                      )}
                    </p>
                  )}

                  {item.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-white/8 bg-white/[0.04] px-2 py-0.5 text-[11px] text-white/65"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-3 text-xs tabular-nums text-white/50">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      <TUnit value={item.readingMinutes} unit="minute" />
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5" />
                        {item.likes}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5" />
                        {item.comments}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
