"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { TierlistView } from "./TierlistView";
import type { TierlistTier } from "@/db/schema";

const newTierlistLink = (chunks: ReactNode) => (
  <Link href="/tierlists/new" className="font-bold text-dbz-orange hover:underline">
    {chunks}
  </Link>
);

export interface MyTierlistItem {
  id: string;
  slug: string;
  title: string;
  tiers: TierlistTier[];
}

/**
 * Gestion de ses propres tierlists : aperçu + suppression (confirmation en deux
 * clics, sans `window.confirm`). Appelle DELETE /api/tierlists/[id].
 */
export function MyTierlistManager({ initial }: { initial: MyTierlistItem[] }) {
  const t = useTranslations("tierlists.manager");
  const tSocial = useTranslations("social");
  const [items, setItems] = useState(initial);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/tierlists/${id}`, { method: "DELETE" });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.id !== id));
      } else {
        const d = await res.json().catch(() => ({}));
        setError(d?.error ?? t("deleteError"));
      }
    } catch {
      setError(tSocial("networkError"));
    }
    setBusy(null);
    setConfirmId(null);
  }

  if (items.length === 0) {
    return (
      <p className="text-center text-white/55">{t.rich("empty", { link: newTierlistLink })}</p>
    );
  }

  return (
    <>
      {error && <p className="mb-4 text-center text-[13px] font-semibold text-rose-400">{error}</p>}
      <div className="grid gap-6 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.id} className="dbz-panel p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <Link
                href={`/tierlists/${item.slug}`}
                className="truncate text-lg font-bold text-white hover:text-dbz-orange"
              >
                {item.title}
              </Link>
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href={`/tierlists/${item.slug}/edit`}
                  className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-amber/60 hover:text-dbz-amber"
                >
                  {t("edit")}
                </Link>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  disabled={busy === item.id}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    confirmId === item.id
                      ? "bg-rose-500 text-white"
                      : "text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                  }`}
                >
                  {busy === item.id
                    ? "…"
                    : confirmId === item.id
                      ? t("confirmDelete")
                      : t("delete")}
                </button>
              </div>
            </div>
            <TierlistView tiers={item.tiers} compact />
          </div>
        ))}
      </div>
    </>
  );
}
