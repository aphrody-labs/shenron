"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

/** A related form without an article: listed, not linked, with a tooltip saying why. */
export function PendingFormItem({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("wiki.transformationDetail");
  return (
    <li className={className} title={t("pendingFormTitle")}>
      {children}
    </li>
  );
}
