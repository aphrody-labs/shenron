"use client";

import { useTranslations } from "next-intl";

/** Repository upkeep badge: the tooltip is an attribute, so it reads the reader's language here. */
export function ToolMaintenanceBadge({
  archived,
  year,
  className,
}: {
  archived: boolean;
  year?: number;
  className?: string;
}) {
  const t = useTranslations("wiki.tools");
  const yearText = String(year ?? "");
  return (
    <p
      title={archived ? t("archivedTitle") : t("dormantTitle", { year: yearText })}
      className={className}
    >
      {archived ? t("archived") : t("dormant", { year: yearText })}
    </p>
  );
}
