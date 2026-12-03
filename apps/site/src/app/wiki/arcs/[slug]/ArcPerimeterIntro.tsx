"use client";
// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

/**
 * The "no text yet" sentence of an arc page, with the parent saga link inside it.
 * The link is resolved by the server page (`GatedLink` is a server component) and
 * slotted into the translated sentence, so the sentence stays one message.
 */
export function ArcPerimeterIntro({ sagaLink }: { sagaLink: ReactNode }) {
  const t = useTranslations("wiki.arcDetail");
  return <>{t.rich("perimeterIntro", { saga: () => sagaLink })}</>;
}
