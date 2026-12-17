// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Trophy } from "lucide-react";

interface PwsSummaryItem {
  id: string;
  rank: number;
  tiedWithPrev: boolean;
  formLabel: string;
  sagaLabel: string;
  tierLabel: string | null;
  officialPowerNote: string | null;
}

export function CharacterPwsBadge({ slug }: { slug: string }) {
  const tUi = useTranslations("uiInline");
  const [items, setItems] = useState<PwsSummaryItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/pws?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; entries?: PwsSummaryItem[] } | null) => {
        if (!cancelled && data?.ok && Array.isArray(data.entries)) {
          setItems(data.entries);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (!items || items.length === 0) return null;
  const best = items[0]!;

  return (
    <Link
      href={`/pws?char=${encodeURIComponent(slug)}`}
      className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/15 via-fuchsia-500/10 to-cyan-500/15 px-3 py-1.5 text-xs font-bold text-white transition hover:border-amber-300/70 hover:brightness-115"
    >
      <Trophy className="h-3.5 w-3.5 text-amber-300" />
      <span className="font-black text-amber-200">
        {tUi("rang_pws_2kl2xcp")}
        {best.rank}
        {best.tiedWithPrev ? " =" : ""}
      </span>
      {best.tierLabel && (
        <span className="rounded-md border border-white/15 bg-black/40 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
          {best.tierLabel}
        </span>
      )}
      {items.length > 1 && (
        <span className="text-[11px] text-white/70">
          · {items.length} {tUi("versions_classees_2p14uea")}
        </span>
      )}
      <ArrowUpRight className="h-3.5 w-3.5 text-amber-300" />
    </Link>
  );
}
