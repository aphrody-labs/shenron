// SPDX-License-Identifier: Apache-2.0
// Native Bun check ensuring fr/en/ja i18n catalogues stay in sync.
const locales = ["fr", "en", "ja"] as const;

function flattenKeys(obj: Record<string, unknown>, prefix = ""): Set<string> {
  const out = new Set<string>();
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const nested of flattenKeys(v as Record<string, unknown>, key)) out.add(nested);
    } else {
      out.add(key);
    }
  }
  return out;
}

const entries = await Promise.all(
  locales.map(async (loc) => {
    const json = (await Bun.file(
      new URL(`../../apps/site/messages/${loc}.json`, import.meta.url),
    ).json()) as Record<string, unknown>;
    return [loc, flattenKeys(json)] as const;
  }),
);
const maps = Object.fromEntries(entries) as Record<(typeof locales)[number], Set<string>>;

const ref = maps.fr;
let errors = 0;
for (const loc of ["en", "ja"] as const) {
  const missing = [...ref].filter((k) => !maps[loc].has(k));
  const extra = [...maps[loc]].filter((k) => !ref.has(k));
  if (missing.length > 0) {
    console.error(`[i18n] ${loc}.json missing ${missing.length} key(s):`, missing.slice(0, 15));
    errors++;
  }
  if (extra.length > 0) {
    console.error(`[i18n] ${loc}.json has ${extra.length} extra key(s):`, extra.slice(0, 15));
    errors++;
  }
}

if (errors > 0) process.exit(1);
console.log(`[i18n] OK: fr/en/ja parity verified (${ref.size} keys each).`);
