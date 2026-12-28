"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

interface FlaggedItem {
  bookId: number;
  bookTitle: string;
  pageNumber: number;
  image: string | null;
  reason: string;
  flaggedBy: string;
  flaggedAt: number | null;
  textLength: number;
  href: string;
}

export function IncompletePagesPanel() {
  const t = useTranslations("DatabookFlag");
  const [items, setItems] = useState<FlaggedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/databooks/incomplete-flags", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: FlaggedItem[] };
      setItems(data.items ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const clearItem = useCallback(
    async (bookId: number, pageNumber: number) => {
      const key = `${bookId}:${pageNumber}`;
      setBusyKey(key);
      try {
        const res = await fetch("/api/databooks/incomplete-flags", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookId, pageNumber }),
        });
        if (res.ok) {
          setItems((prev) => prev.filter((it) => !(it.bookId === bookId && it.pageNumber === pageNumber)));
        }
      } finally {
        setBusyKey(null);
      }
    },
    [],
  );

  const reasonLabel = (reason: string) => {
    if (reason === "missing") return t("reasonMissing");
    if (reason === "short") return t("reasonShort");
    if (reason === "faulty") return t("reasonFaulty");
    return t("reasonManual");
  };

  return (
    <section
      id="pages-incompletes"
      className="mb-6 rounded-xl border border-amber-400/25 bg-amber-500/[0.04] p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-amber-200">{t("panelTitle")}</h2>
          <p className="text-xs text-white/60">{t("panelSubtitle", { count: items.length })}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-9 items-center rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
        >
          {t("refresh")}
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-white/50">{t("loading")}</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-emerald-300/80">{t("panelEmpty")}</p>
      ) : (
        <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => {
            const key = `${item.bookId}:${item.pageNumber}`;
            const isBusy = busyKey === key;
            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-semibold text-white">{item.bookTitle}</span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white/80">
                      {t("plateRef", { bookId: item.bookId, page: item.pageNumber })}
                    </span>
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-medium text-amber-200">
                      {reasonLabel(item.reason)}
                    </span>
                    <span className="text-[11px] text-white/45">
                      {t("chars", { count: item.textLength })}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={item.href}
                    className="inline-flex min-h-8 items-center rounded border border-dbz-orange/40 bg-dbz-orange/15 px-2.5 text-[11px] font-semibold text-dbz-orange transition hover:bg-dbz-orange/25"
                  >
                    {t("openPlate")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => void clearItem(item.bookId, item.pageNumber)}
                    disabled={isBusy}
                    className="inline-flex min-h-8 items-center rounded border border-emerald-400/35 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    {t("markDone")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
