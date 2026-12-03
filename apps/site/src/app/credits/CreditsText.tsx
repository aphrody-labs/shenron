"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;
const strongWhite = (chunks: ReactNode) => <strong className="text-white">{chunks}</strong>;

/** Credits sentences with inline emphasis: a client leaf so the cached page still follows the reader's language. */
export function CreditsSubtitle() {
  const t = useTranslations("legal.credits");
  return <>{t.rich("subtitle", { strong })}</>;
}

export function CreditsRightsLead() {
  const t = useTranslations("legal.credits");
  return <>{t.rich("rightsLead", { strong: strongWhite })}</>;
}
