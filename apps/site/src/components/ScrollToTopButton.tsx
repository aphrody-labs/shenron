"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * Discreet accessible scroll-to-top button for long catalogue and encyclopedia pages.
 * Appears smoothly after scrolling past 600px, clears the mobile bottom navigation bar
 * (`--barre-nav-total`), and honors `prefers-reduced-motion`.
 */
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp } from "lucide-react";

const SHOW_AFTER_PX = 600;

export function ScrollToTopButton() {
  const t = useTranslations("scrollToTop");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      setVisible(window.scrollY > SHOW_AFTER_PX);
    };
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const scrollTop = useCallback(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={scrollTop}
      aria-label={t("label")}
      title={t("label")}
      className="fixed bottom-[calc(var(--barre-nav-total,0px)+1rem)] left-4 z-40 inline-flex size-11 items-center justify-center rounded-full border border-dbz-orange/55 bg-dbz-card/95 text-foreground shadow-[0_6px_20px_-4px_rgba(0,0,0,0.75)] transition-transform duration-200 hover:-translate-y-0.5 hover:border-dbz-orange hover:text-dbz-orange active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange motion-reduce:transition-none lg:bottom-20 lg:left-auto lg:right-6"
    >
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}
