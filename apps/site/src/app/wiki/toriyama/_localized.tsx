"use client";

/**
 * The two elements of the cached author page whose text is an attribute (`alt`, `title`):
 * an attribute cannot hold a `<T>`, so they read the reader's language here.
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/kit/Chip";

export function ToriyamaPortrait({ className }: { className?: string }) {
  const t = useTranslations("wiki.toriyama");
  return (
    <img
      src="/sprites/harvest/SSJ_Blue_Goku_and_Vegeta_design_sheet_by_Akira_Toriyama.jpg"
      alt={t("portraitAlt")}
      width={176}
      height={224}
      loading="eager"
      fetchPriority="high"
      decoding="async"
      className={className}
    />
  );
}

export function QuoteSourceChip({ children }: { children: ReactNode }) {
  const t = useTranslations("wiki.toriyama");
  return (
    <Chip tone="quiet" title={t("quoteSource")}>
      {children}
    </Chip>
  );
}
