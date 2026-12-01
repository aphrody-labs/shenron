// SPDX-License-Identifier: Apache-2.0
import { toMillis } from "@/lib/epoch";

/**
 * Shared French date formatters backed by cached `Intl.DateTimeFormat` instances
 * (zero per-render formatter allocation across SSR and client components).
 */
const SHORT_DATE_TIME_FR = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const SHORT_DATE_FR = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const LONG_MONTH_YEAR_FR = new Intl.DateTimeFormat("fr-FR", {
  year: "numeric",
  month: "long",
});

const LONG_DATE_FR = new Intl.DateTimeFormat("fr-FR", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

export function formatIsoDateTimeFr(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : SHORT_DATE_TIME_FR.format(d);
}

export function formatIsoDateFr(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : SHORT_DATE_FR.format(d);
}

export function formatEpochMonthYearFr(v: number | null): string {
  if (!v) return "—";
  const d = new Date(toMillis(v));
  return Number.isNaN(d.getTime()) ? "—" : LONG_MONTH_YEAR_FR.format(d);
}

export function formatEpochLongDateFr(v: number | null): string {
  if (!v) return "—";
  const d = new Date(toMillis(v));
  return Number.isNaN(d.getTime()) ? "—" : LONG_DATE_FR.format(d);
}
