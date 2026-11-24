// SPDX-License-Identifier: Apache-2.0
/**
 * Shared pure date & year formatting helpers (browser, Bun, Rust-FFI parity, CLI, bot, site).
 */
const courte = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const longue = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** `5 oct. 2026` */
export const dateCourte = (valeur: Date | string | number): string =>
  courte.format(new Date(valeur));

/** `5 octobre 2026` */
export const dateLongue = (valeur: Date | string | number): string =>
  longue.format(new Date(valeur));

/**
 * Normalizes a database date column (which PostgreSQL/Drizzle drivers may
 * return as a `Date`, ISO string, or number) into a printable date string.
 */
export function dateStringOf(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    if (value >= 1000 && value <= 9999 && Number.isInteger(value)) return String(value);
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

/**
 * Safely extracts a 4-digit year string from a database date column (`Date`,
 * ISO string, numeric year/timestamp, or null/undefined).
 */
export function yearOf(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : String(value.getUTCFullYear());
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    if (value >= 1000 && value <= 9999 && Number.isInteger(value)) return String(value);
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : String(parsed.getUTCFullYear());
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^(\d{4})/);
    if (match) return match[1]!;
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : String(parsed.getUTCFullYear());
  }
  return null;
}
