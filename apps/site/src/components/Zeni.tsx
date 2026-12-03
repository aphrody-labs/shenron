"use client";

// SPDX-License-Identifier: Apache-2.0
/**
 * A Zeni amount (`1 250 Ƶ`, `1,250 Ƶ`) in the reader's language. A leaf client island, like
 * `<TNumber>`, so a cached server page prints it without reading the locale cookie.
 */
import { formatZeni, formatZeniDelta } from "@aphrody/shenron-config/zeni";
import { useLocale } from "next-intl";

export function Zeni({
  value,
  delta = false,
}: {
  value: number | null | undefined;
  delta?: boolean;
}) {
  const locale = useLocale();
  return <>{delta ? formatZeniDelta(value ?? 0, locale) : formatZeni(value, locale)}</>;
}
