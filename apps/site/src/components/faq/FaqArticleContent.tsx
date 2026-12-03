"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { useTranslations } from "next-intl";

interface GalleryImage {
  src: string;
  alt: string;
}

export function FaqArticleContent({ html }: { html: string }) {
  const t = useTranslations("faq.article");
  const tCommon = useTranslations("common");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [allImages, setAllImages] = useState<GalleryImage[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const cleanups: Array<() => void> = [];

    // 1. Convert any image gallery with > 4 images into a compact horizontal scroll strip
    const grids = root.querySelectorAll<HTMLDivElement>("div.grid");
    for (const grid of grids) {
      const figures = Array.from(grid.querySelectorAll<HTMLElement>("figure"));
      if (figures.length <= 4) continue;

      // Avoid double-wrapping if effect re-runs
      if (grid.dataset.carouselApplied === "1") continue;
      grid.dataset.carouselApplied = "1";

      grid.className =
        "flex items-center gap-2.5 overflow-x-auto snap-x snap-mandatory pb-2 pt-1 scroll-smooth";
      grid.style.scrollbarWidth = "thin";

      for (const fig of figures) {
        fig.className =
          "shrink-0 w-48 sm:w-56 snap-start rounded-xl overflow-hidden border border-white/15 bg-black/50 m-0";
        const img = fig.querySelector("img");
        if (img) {
          img.className = "w-full h-36 sm:h-40 object-contain mx-auto";
        }
      }

      // Add compact header bar with left/right controls above the strip
      const bar = document.createElement("div");
      bar.className =
        "mt-3 mb-1 flex items-center justify-between text-[11px] font-mono text-white/60";
      const label = document.createElement("span");
      label.textContent = t("gallery", { count: figures.length });

      const controls = document.createElement("div");
      controls.className = "flex items-center gap-1";

      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.setAttribute("aria-label", t("scrollLeft"));
      prevBtn.className =
        "rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-xs text-white/80 hover:bg-white/15";
      prevBtn.textContent = "‹";

      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.setAttribute("aria-label", t("scrollRight"));
      nextBtn.className =
        "rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-xs text-white/80 hover:bg-white/15";
      nextBtn.textContent = "›";

      const onPrev = () => grid.scrollBy({ left: -320, behavior: "smooth" });
      const onNext = () => grid.scrollBy({ left: 320, behavior: "smooth" });
      prevBtn.addEventListener("click", onPrev);
      nextBtn.addEventListener("click", onNext);
      cleanups.push(() => {
        prevBtn.removeEventListener("click", onPrev);
        nextBtn.removeEventListener("click", onNext);
      });

      controls.appendChild(prevBtn);
      controls.appendChild(nextBtn);
      bar.appendChild(label);
      bar.appendChild(controls);
      grid.parentNode?.insertBefore(bar, grid);
    }

    // 2. Wire click-to-zoom lightbox on every image in the article
    const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img"));
    const collected: GalleryImage[] = imgs.map((img) => ({
      src: img.currentSrc || img.src,
      alt: img.alt || t("imageFallbackAlt"),
    }));
    setAllImages(collected);

    imgs.forEach((img, idx) => {
      img.classList.add("cursor-zoom-in", "transition-transform", "hover:scale-[1.02]");
      img.title = t("clickToZoom");
      const onClick = (e: MouseEvent) => {
        e.preventDefault();
        setActiveIndex(idx);
      };
      img.addEventListener("click", onClick);
      cleanups.push(() => img.removeEventListener("click", onClick));
    });

    return () => {
      for (const fn of cleanups) fn();
    };
  }, [html, t]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      else if (e.key === "ArrowRight") {
        setActiveIndex((i) => (i === null ? null : (i + 1) % Math.max(1, allImages.length)));
      } else if (e.key === "ArrowLeft") {
        setActiveIndex((i) =>
          i === null ? null : (i - 1 + allImages.length) % Math.max(1, allImages.length),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, allImages.length]);

  const active = activeIndex !== null ? allImages[activeIndex] : null;

  return (
    <>
      <div ref={rootRef} dangerouslySetInnerHTML={{ __html: html }} />

      {active && activeIndex !== null && (
        <dialog
          open
          aria-modal="true"
          aria-label={t("preview")}
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-h-none max-w-none items-center justify-center bg-transparent p-3 sm:p-6"
        >
          <button
            type="button"
            aria-label={t("closePreview")}
            onClick={() => setActiveIndex(null)}
            className="fixed inset-0 bg-black/90 backdrop-blur-sm cursor-default"
          />

          <div className="relative z-10 flex max-h-[94vh] max-w-[95vw] flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between gap-4 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3 py-1 font-mono">
                <ZoomIn className="h-3.5 w-3.5 text-dbz-orange" />
                {activeIndex + 1} / {allImages.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label={tCommon("close")}
                className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/70 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
              >
                <X className="h-4 w-4" />
                <span>{tCommon("close")}</span>
              </button>
            </div>

            <div className="relative flex items-center justify-center">
              {allImages.length > 1 && (
                <button
                  type="button"
                  aria-label={t("previousImage")}
                  onClick={() =>
                    setActiveIndex((activeIndex - 1 + allImages.length) % allImages.length)
                  }
                  className="absolute -left-2 sm:-left-12 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white hover:bg-white/20"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.src}
                alt={active.alt}
                className="max-h-[80vh] max-w-[90vw] rounded-xl border border-white/15 bg-black object-contain shadow-2xl"
              />

              {allImages.length > 1 && (
                <button
                  type="button"
                  aria-label={t("nextImage")}
                  onClick={() => setActiveIndex((activeIndex + 1) % allImages.length)}
                  className="absolute -right-2 sm:-right-12 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white hover:bg-white/20"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {active.alt && (
              <p className="max-w-2xl text-center text-xs text-white/75 bg-black/60 rounded-lg px-3 py-1.5 border border-white/10">
                {active.alt}
              </p>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
