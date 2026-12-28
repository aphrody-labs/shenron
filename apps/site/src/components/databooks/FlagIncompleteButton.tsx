"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

interface FlagsResponse {
  total: number;
  flaggedPages?: number[];
}

export function FlagIncompleteButton({
  bookId,
  page,
}: {
  bookId: number | string;
  page: number;
}) {
  const t = useTranslations("DatabookFlag");
  const [isAdmin, setIsAdmin] = useState(false);
  const [flaggedPages, setFlaggedPages] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/databooks/incomplete-flags?bookId=${encodeURIComponent(String(bookId))}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as FlagsResponse;
        setIsAdmin(true);
        setFlaggedPages(new Set(data.flaggedPages ?? []));
      })
      .catch(() => {
        // Non-admin or offline: button stays hidden without error noise.
      });
    return () => {
      active = false;
    };
  }, [bookId]);

  const isFlagged = flaggedPages.has(page);

  const toggleFlag = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/databooks/incomplete-flags", {
        method: isFlagged ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: Number(bookId),
          pageNumber: page,
          ...(isFlagged ? {} : { reason: "manual" }),
        }),
      });
      if (!res.ok) {
        setError(t("error"));
        return;
      }
      setFlaggedPages((prev) => {
        const next = new Set(prev);
        if (isFlagged) next.delete(page);
        else next.add(page);
        return next;
      });
    } catch {
      setError(t("error"));
    } finally {
      setBusy(false);
    }
  }, [bookId, busy, isFlagged, page, t]);

  if (!isAdmin) return null;

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggleFlag}
        disabled={busy}
        className={
          isFlagged
            ? "inline-flex min-h-11 items-center rounded border border-amber-400/60 bg-amber-500/20 px-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/30 disabled:opacity-60"
            : "inline-flex min-h-11 items-center rounded border border-red-400/50 bg-red-500/15 px-3 text-sm font-semibold text-red-200 transition hover:bg-red-500/25 disabled:opacity-60"
        }
      >
        {busy
          ? t("saving")
          : isFlagged
            ? t("unflagPage", { page })
            : t("flagPage", { page })}
      </button>
      {flaggedPages.size > 0 && (
        <Link
          href="/admin/db-universe/databooks#pages-incompletes"
          className="inline-flex min-h-11 items-center rounded border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/80 transition hover:bg-white/10"
        >
          {t("viewQueue", { count: flaggedPages.size })}
        </Link>
      )}
      {error && <span className="text-xs text-red-300">{error}</span>}
    </span>
  );
}
