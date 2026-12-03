/**
 * Byte sizes for the admin pages (IEC symbols). Numbers, dates, durations and relative times
 * are printed by next-intl (`useFormatter`) or `useBotFormat`, in the reader's locale.
 * `cn` lives in @/lib/utils — do not redefine it here.
 */

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB"];
  let n = bytes / 1024;
  for (const u of units) {
    if (n < 1024) return `${n.toFixed(1)} ${u}`;
    n /= 1024;
  }
  return `${n.toFixed(1)} TiB`;
}
