// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { utcWeekKey, weeklyDragonBallSpots } from "@/lib/community";

/**
 * Discreet floating Dragon Radar orb that appears ONLY on the 7 weekly Dragon Ball
 * hunt routes so members exploring the site can collect each Dragon Ball in 1 click.
 */
export function DragonBallHunterWidget() {
  const t = useTranslations("community.hunter");
  const pathname = usePathname();
  const weekKey = useMemo(() => utcWeekKey(), []);
  const activeSpot = useMemo(() => {
    const spots = weeklyDragonBallSpots(weekKey);
    return spots.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`)) ?? null;
  }, [pathname, weekKey]);

  const [collected, setCollected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!activeSpot) return;
    try {
      const key = `dbfr_db_collected_${weekKey}_${activeSpot.star}`;
      setCollected(window.localStorage.getItem(key) === "1");
    } catch {
      setCollected(false);
    }
    setMessage(null);
  }, [activeSpot, weekKey]);

  if (!activeSpot || (collected && !message)) return null;

  const handleCollect = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/community/dragon-balls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "collect", star: activeSpot.star }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        collected?: number[];
        allSeven?: boolean;
      };
      if (res.status === 401) {
        setMessage(t("signInRequired"));
        return;
      }
      if (!res.ok || !data.ok) {
        setMessage(data.error || t("collectFailed"));
        return;
      }
      setCollected(true);
      try {
        window.localStorage.setItem(`dbfr_db_collected_${weekKey}_${activeSpot.star}`, "1");
      } catch {}
      setMessage(
        data.allSeven
          ? t("allSevenCollected")
          : t("collectedOne", { star: activeSpot.star, count: data.collected?.length ?? 1 }),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-fab-right
      className="fab-secondary fixed bottom-20 right-4 z-[65] max-w-[calc(100vw-2rem)] sm:max-w-xs rounded-2xl border border-amber-400/50 bg-zinc-950/95 p-3 shadow-xl backdrop-blur"
    >
      {message ? (
        <div className="space-y-1.5 text-xs">
          <p className="font-bold text-amber-200">{message}</p>
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/community#dragon-balls"
              className="font-semibold text-emerald-300 hover:underline"
            >
              {t("seeRadar")}
            </Link>
            <button
              type="button"
              onClick={() => setMessage(null)}
              className="inline-flex min-h-11 items-center px-2 text-zinc-400 hover:text-white"
            >
              {t("close")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleCollect()}
          className="flex items-center gap-3 text-left transition hover:opacity-95 disabled:opacity-60"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-yellow-300 bg-gradient-to-br from-amber-300 via-orange-500 to-orange-700 text-xs font-black text-red-950 shadow-[0_0_16px_rgba(245,158,11,0.65)]">
            {activeSpot.star}★
          </span>
          <div>
            <p className="text-xs font-bold text-amber-200">{t("detected")}</p>
            <p className="text-[11px] text-zinc-300">
              {busy ? t("collecting") : t("clickToCollect", { star: activeSpot.star })}
            </p>
          </div>
        </button>
      )}
    </div>
  );
}
