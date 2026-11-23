// SPDX-License-Identifier: Apache-2.0

/** Equivalent bibliographic keys; the submitted display ISBN remains unchanged. */
export function isbnVariants(value: string): string[] {
  const digits = value.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(digits)) {
    const sum = [...digits].reduce(
      (total, digit, index) => total + (digit === "X" ? 10 : Number(digit)) * (10 - index),
      0,
    );
    if (sum % 11 !== 0) return [];
    const prefix = `978${digits.slice(0, 9)}`;
    const check =
      (10 -
        ([...prefix].reduce(
          (total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1),
          0,
        ) %
          10)) %
      10;
    return [digits, `${prefix}${check}`];
  }
  if (!/^\d{13}$/.test(digits)) return [];
  const sum = [...digits].reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1),
    0,
  );
  if (sum % 10 !== 0) return [];
  if (!digits.startsWith("978")) return [digits];
  const prefix = digits.slice(3, 12);
  const remainder =
    [...prefix].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0) % 11;
  const check = (11 - remainder) % 11;
  return [digits, `${prefix}${check === 10 ? "X" : check}`];
}

export class CatalogMediaConflictError extends Error {
  constructor(readonly existingIds: number[]) {
    super("A matching catalogue record already exists.");
    this.name = "CatalogMediaConflictError";
  }
}

export const EPISODE_REVISION_JSON_FIELDS = new Set([
  "subtitles",
  "players",
  "availability",
  "frames",
]);

export function isCatalogRevisionJson(table: string, field: string): boolean {
  return (
    (table === "db_episodes" && EPISODE_REVISION_JSON_FIELDS.has(field)) ||
    (table === "db_movies" && field === "subtitles")
  );
}
