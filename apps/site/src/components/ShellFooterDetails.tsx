"use client";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ChevronBas } from "@aphrody/shenron-ui/icones";

export function ShellFooterDetails({ children }: { children: ReactNode }) {
  const t = useTranslations("shellUi");
  return (
    <details className="shenron-footer-details" data-compact="true">
      <summary className="page-shell">
        <ChevronBas size={18} />
        {t("footerDetails")}
      </summary>
      {children}
    </details>
  );
}
