"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;

/** The rule every dragon obeys; a client leaf because the lead-in is bold inside the sentence. */
export function DragonBallsLawNote() {
  const t = useTranslations("wiki.dragonsHub");
  return <>{t.rich("law", { strong })}</>;
}
