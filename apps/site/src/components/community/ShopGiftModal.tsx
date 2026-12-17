// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import type { CommunityMemberSummary } from "@/lib/community-db";

export function ShopGiftModal({
  itemKey,
  itemName,
  priceLabel,
  onClose,
  onGifted,
}: {
  itemKey: string;
  itemName: string;
  priceLabel: string;
  onClose: () => void;
  onGifted: (newBalance: number, recipientName: string) => void;
}) {
  const t = useTranslations("community.giftModal");
  const [q, setQ] = useState("");
  const [members, setMembers] = useState<CommunityMemberSummary[]>([]);
  const [selected, setSelected] = useState<CommunityMemberSummary | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/community/members?q=${encodeURIComponent(q)}&limit=8`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { members?: CommunityMemberSummary[] } | null) => {
          setMembers(d?.members ?? []);
        })
        .catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  const handleSend = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/community/gift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: selected.id,
          itemKey,
          message: message.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        balance?: number;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || t("sendFailed"));
        return;
      }
      onGifted(data.balance ?? 0, selected.username);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-zinc-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              {t("eyebrow")}
            </p>
            <h3 className="mt-0.5 text-lg font-bold text-white">
              {t("offerTitle", { name: itemName })}
            </h3>
            <p className="text-xs text-zinc-400">{t("cost", { price: priceLabel })}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-zinc-300 hover:text-white"
          >
            {t("close")}
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-300">
              {t("chooseRecipient")}
            </label>
            <input
              aria-label={t("searchPlaceholder")}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
            {members.map((m) => {
              const active = selected?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelected(m)}
                  className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                    active
                      ? "border-amber-400 bg-amber-500/15 text-white"
                      : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30"
                  }`}
                >
                  <Avatar
                    src={m.avatarUrl}
                    userId={m.id}
                    alt={m.username}
                    size={28}
                    className="border border-white/15"
                  />
                  <span className="truncate font-semibold">{m.username}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300">{t("messageLabel")}</label>
            <input
              aria-label={t("messagePlaceholder")}
              type="text"
              maxLength={140}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("messagePlaceholder")}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              disabled={!selected || busy}
              onClick={() => void handleSend()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-dbz-orange px-4 py-2 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
            >
              <Gift className="h-3.5 w-3.5" aria-hidden />
              <span>
                {busy
                  ? t("sending")
                  : selected
                    ? t("offerTo", { name: selected.username })
                    : t("selectMember")}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
