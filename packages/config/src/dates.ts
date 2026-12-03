// SPDX-License-Identifier: Apache-2.0
/**
 * Pure date and year helpers over database date columns (site, bot, CLI). Printing a date
 * for a reader is next-intl's job (`format.dateTime`), in the reader's locale.
 */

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
