// SPDX-License-Identifier: Apache-2.0
"use client";
/* oxlint-disable react/exhaustive-effect-dependencies, react/set-state-in-effect -- reviewed: legacy reader page sync */
import "@aphrody/shenron-ui/reader-styles.css";
import "@aphrody/shenron-ui/reader-dragon-ball.css";
import "./databook-reader-overrides.css";
import { useCallback, useEffect, useState } from "react";
import { StudioSourceLink } from "@/components/studio/StudioSourceLink";
import { FlagIncompleteButton } from "./FlagIncompleteButton";
import {
  DatabookReader as BaseDatabookReader,
  type DatabookReaderPage,
  useKoharuCanvasWarmup,
} from "@aphrody/shenron-ui/reader";
import { TranscriptionTexte } from "./TranscriptionTexte";
import { readerAssetUrl } from "@/lib/reader-assets";
import { API_ORIGIN, CDN_ORIGIN, SITE_URL } from "@/lib/config";
import { useReglages } from "@/lib/use-capacites";
import { optimizedSrc, optimizedSrcSet } from "@/lib/images";
import { databookVariantUrl } from "@/lib/databook-media";
import { recordHistory } from "@/lib/history";

export type { DatabookReaderPage };
export type DatabookReaderProps = {
  pages: DatabookReaderPage[];
  title: string;
  bookId?: number | string | null;
  coverUrl?: string | null;
  category?: string | null;
};

export function DatabookReader({ pages, title, bookId, coverUrl, category }: DatabookReaderProps) {
  const canvasWarmup = useKoharuCanvasWarmup();
  const { prechargement } = useReglages();
  const [initialPage, setInitialPage] = useState<number | undefined>(undefined);
  const [currentPage, setCurrentPage] = useState(Number(pages[0]?.number) || 1);
  const [ready, setReady] = useState(false);
  const [hdMode, setHdMode] = useState(false);
  const toggleHdMode = useCallback(() => setHdMode((prev) => !prev), []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const requested = Number(query.get("page") ?? query.get("planche"));
    if (Number.isFinite(requested) && requested >= 1) {
      const normalized = Math.trunc(requested);
      setInitialPage(normalized);
      setCurrentPage(normalized);
    } else {
      setInitialPage(undefined);
    }
    setReady(true);
  }, [bookId]);

  const onPageChange = useCallback(
    (page: number) => {
      setCurrentPage(page);
      if (!ready || bookId == null) return;
      const url = new URL(window.location.href);
      if (url.searchParams.get("page") !== String(page) || url.searchParams.has("planche")) {
        url.searchParams.delete("planche");
        url.searchParams.set("page", String(page));
        window.history.replaceState(null, "", url.toString());
      }
      recordHistory({
        kind: "databook",
        id: String(bookId),
        title,
        href: `/wiki/databooks/${bookId}?page=${page}`,
        image: coverUrl ?? null,
        caption: `${category ? `${category} · ` : ""}p. ${page}`,
      });
    },
    [bookId, ready, title, coverUrl, category],
  );

  const resolveAssetUrl = useCallback(
    (url: string) =>
      databookVariantUrl(url, null) ?? readerAssetUrl(url, [CDN_ORIGIN, API_ORIGIN, SITE_URL]),
    [],
  );

  const readerImageSrc = useCallback(
    (url: string, width: number) => {
      if (width <= 160) {
        return databookVariantUrl(url, 160) ?? optimizedSrc(url, width);
      }
      if (hdMode) {
        return databookVariantUrl(url, null) ?? url;
      }
      if (width <= 720) {
        return databookVariantUrl(url, 720) ?? optimizedSrc(url, width);
      }
      return databookVariantUrl(url, 1400) ?? optimizedSrc(url, width);
    },
    [hdMode],
  );

  const readerImageSrcSet = useCallback(
    (url: string, widths: number[]) => {
      if (hdMode) return null;
      const w720 = databookVariantUrl(url, 720);
      const w1400 = databookVariantUrl(url, 1400);
      if (w720?.startsWith("/api/wiki-assets/") && w1400?.startsWith("/api/wiki-assets/")) {
        return `${w720} 720w, ${w1400} 1400w`;
      }
      return optimizedSrcSet(url, widths) || null;
    },
    [hdMode],
  );
  const loadTranscriptions = useCallback(
    async (numbers: number[], signal: AbortSignal): Promise<Record<string, string>> => {
      if (bookId == null || numbers.length === 0) return {};
      // Network errors propagate: the reader releases those pages and asks again later.
      const response = await fetch(`/api/databooks/${bookId}/texts?pages=${numbers.join(",")}`, {
        signal,
      });
      if (!response.ok) throw new Error(`Transcription request failed: ${response.status}`);
      const body: { texts?: Record<string, string> } = await response.json();
      return body.texts ?? {};
    },
    [bookId],
  );
  const renderTranscription = useCallback(
    ({ text, page, verified }: { text: string; page: number; verified: boolean }) => (
      <TranscriptionTexte texte={text} bookId={bookId} page={page} verifiee={verified} />
    ),
    [bookId],
  );
  return (
    <div className="m3-reader--dragon-ball" data-koharu-canvas={canvasWarmup}>
      {bookId != null && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <StudioSourceLink kind="databook" id={bookId} page={currentPage} />
          <FlagIncompleteButton bookId={bookId} page={currentPage} />
        </div>
      )}
      <BaseDatabookReader
        key={`${bookId ?? title}-${ready ? `ready-${initialPage ?? 1}` : "init"}`}
        pages={pages}
        title={title}
        initialPage={initialPage}
        resolveAssetUrl={resolveAssetUrl}
        imageSrc={readerImageSrc}
        imageSrcSet={readerImageSrcSet}
        loadTranscriptions={bookId == null ? undefined : loadTranscriptions}
        renderTranscription={renderTranscription}
        preloadCount={prechargement}
        onPageChange={onPageChange}
        hdMode={hdMode}
        onToggleHdMode={toggleHdMode}
      />
    </div>
  );
}
