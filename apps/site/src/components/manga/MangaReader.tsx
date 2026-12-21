"use client";
/* oxlint-disable react/exhaustive-effect-dependencies, react/set-state-in-effect -- reviewed: legacy patterns, behavior preserved */
import "@aphrody/shenron-ui/reader-styles.css";
import "@aphrody/shenron-ui/reader-dragon-ball.css";
import { LoadingText } from "@/components/LoadingText";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { StudioSourceLink } from "@/components/studio/StudioSourceLink";
import {
  MangaReader as BaseMangaReader,
  type MangaReaderProps as ReaderProps,
} from "@aphrody/shenron-ui/reader";
import { mangaReaderAssetUrl } from "@/lib/manga-reader-assets";
import { useKoharuCanvasWarmup } from "@aphrody/shenron-ui/reader";
import { MangaPreviewNotice, type MangaReaderExtent } from "./MangaPreviewNotice";

export type MangaReaderProps = Pick<
  ReaderProps,
  "pages" | "title" | "direction" | "prevHref" | "nextHref" | "prevPages" | "nextPages"
> & {
  chapterId?: number;
  sourceKind?: "cdn" | "editorial";
  readerExtent?: MangaReaderExtent;
};

const renderChapterLink: NonNullable<ReaderProps["renderChapterLink"]> = ({
  href,
  children,
  className,
  ariaLabel,
}) => (
  <Link href={href} className={className} aria-label={ariaLabel} title={ariaLabel}>
    {children}
  </Link>
);

export function MangaReader({ chapterId, sourceKind, readerExtent, ...props }: MangaReaderProps) {
  const canvasWarmup = useKoharuCanvasWarmup();
  const [initialPage, setInitialPage] = useState(1);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // `?page=` ; l'ancien `?planche=` (liens déjà partagés) reste lu.
    const query = new URLSearchParams(window.location.search);
    const requested = Number(query.get("page") ?? query.get("planche"));
    if (Number.isFinite(requested) && requested >= 1) {
      const clamped =
        props.pages.length > 0 ? Math.min(Math.trunc(requested), props.pages.length) : Math.trunc(requested);
      setInitialPage(clamped);
    } else {
      setInitialPage(1);
    }
    setReady(true);
  }, [chapterId, props.pages.length]);
  useEffect(() => {
    if (!chapterId || readerExtent?.kind === "preview") return;
    try {
      const read = JSON.parse(localStorage.getItem("dbfr_read_chapters") ?? "[]");
      const ids: number[] = Array.isArray(read) ? read.map(Number) : [];
      if (!ids.includes(chapterId)) ids.push(chapterId);
      // Progression chapitre par chapitre (succès, coches du sommaire). Le « reprendre la
      // lecture » passe par l’historique transverse (`TrackHistory` → `ContinueRail`).
      localStorage.setItem("dbfr_read_chapters", JSON.stringify(ids));
    } catch (error) {
      console.error("Failed to save read chapter", error);
    }
  }, [chapterId, readerExtent?.kind]);
  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => setCurrentPage(initialPage), [initialPage, chapterId]);
  const onPageChange = useCallback(
    (page: number) => {
      setCurrentPage(page);
      if (!chapterId || !ready) return;
      const url = new URL(window.location.href);
      if (url.searchParams.get("page") === String(page) && !url.searchParams.has("planche")) return;
      url.searchParams.delete("planche");
      url.searchParams.set("page", String(page));
      window.history.replaceState(null, "", url.toString());
    },
    [chapterId, ready],
  );
  const apiPageHref = useCallback(
    (page: number) => (chapterId ? `/api/manga/chapter/${chapterId}/pages/${page}` : null),
    [chapterId],
  );
  const resolveAssetUrl = useCallback(
    (url: string) => mangaReaderAssetUrl(url, sourceKind),
    [sourceKind],
  );
  return (
    <div className="m3-reader--dragon-ball relative" data-koharu-canvas={canvasWarmup}>
      <MangaPreviewNotice extent={readerExtent} count={props.pages.length} />
      {chapterId && <StudioSourceLink kind="chapter" id={chapterId} page={currentPage} />}
      <BaseMangaReader
        key={`${chapterId ?? "ch"}-${initialPage}`}
        {...props}
        initialPage={initialPage}
        onPageChange={onPageChange}
        apiPageHref={apiPageHref}
        resolveAssetUrl={resolveAssetUrl}
        renderChapterLink={renderChapterLink}
      />
      {chapterId ? <TraductionFr chapterId={chapterId} page={currentPage} /> : null}
    </div>
  );
}

type TexteTraduit = {
  id: number | string;
  readingOrder: number;
  sourceText: string;
  translatedText: string;
};

/** Bascule « Traduction FR » : bulles traduites publiées de la planche courante. */
function TraductionFr({ chapterId, page }: { chapterId: number; page: number }) {
  const t = useTranslations("mangaCatalog.translation");
  const [active, setActive] = useState(false);
  const [state, setState] = useState<{ key: string; texts: TexteTraduit[] | null } | null>(null);
  const key = `${chapterId}/${page}`;
  useEffect(() => {
    if (!active || state?.key === key) return;
    const ctrl = new AbortController();
    fetch(`/api/manga/chapter/${chapterId}/pages/${page}/translation`, { signal: ctrl.signal })
      .then(async (res) =>
        res.ok ? (((await res.json()) as { texts?: TexteTraduit[] }).texts ?? []) : [],
      )
      .then((texts) => setState({ key, texts }))
      .catch((error: unknown) => {
        if ((error as { name?: string })?.name !== "AbortError") setState({ key, texts: [] });
      });
    return () => ctrl.abort();
  }, [active, chapterId, page, key, state?.key]);
  const texts = state?.key === key ? state.texts : null;
  return (
    <section
      className="m3-reader__translation mt-2 flex flex-col items-end sm:mt-0 sm:pointer-events-none sm:absolute sm:right-3 sm:bottom-3 sm:z-20 sm:max-w-md"
      aria-label={t("region")}
    >
      <button
        type="button"
        aria-pressed={active}
        onClick={() => setActive((v) => !v)}
        className="m3-reader__translation-toggle pointer-events-auto rounded-lg border border-white/20 bg-black/85 px-3 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur-md transition-colors hover:border-dbz-orange hover:text-dbz-yellow"
      >
        {t("toggle")}
      </button>
      {active ? (
        <div className="pointer-events-auto mt-2 max-h-60 w-full overflow-y-auto rounded-xl border border-dbz-orange/45 bg-zinc-950/95 p-3 text-xs text-white shadow-2xl backdrop-blur-md">
          {texts === null ? (
            <p className="m3-reader__translation-status">
              <LoadingText />
            </p>
          ) : texts.length === 0 ? (
            <p className="m3-reader__translation-status text-white/65">{t("empty")}</p>
          ) : (
            <ol className="m3-reader__translation-list space-y-1.5 list-decimal pl-4">
              {texts.map((text) => (
                <li key={String(text.id)} lang="fr" className="leading-relaxed text-white/90">
                  {text.translatedText}
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : null}
    </section>
  );
}
