// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Swords, Zap } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import type { CommunityMemberSummary } from "@/lib/community-db";

export function ProfileSocialBar({
  target,
  initialKiCount,
  initialCompareId,
  viewerDiscordId,
}: {
  target: CommunityMemberSummary;
  initialKiCount: number;
  initialCompareId?: string | null;
  viewerDiscordId?: string | null;
}) {
  const t = useTranslations("community.profileSocial");
  const format = useFormatter();
  const fmtCompact = (n: number) =>
    format.number(n, {
      notation: Math.abs(n) >= 10_000 ? "compact" : "standard",
      maximumFractionDigits: 1,
    });
  const [kiCount, setKiCount] = useState(initialKiCount);
  const [kiSent, setKiSent] = useState(false);
  const [kiBusy, setKiBusy] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  const [compareOpen, setCompareOpen] = useState(Boolean(initialCompareId));
  const [searchQ, setSearchQ] = useState("");
  const [results, setResults] = useState<CommunityMemberSummary[]>([]);
  const [opponent, setOpponent] = useState<CommunityMemberSummary | null>(null);

  const isSelf = viewerDiscordId === target.id;

  useEffect(() => {
    if (!initialCompareId) return;
    fetch(`/api/community/members?q=${encodeURIComponent(initialCompareId)}&limit=5`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { members?: CommunityMemberSummary[] } | null) => {
        const match = d?.members?.find((m) => m.id === initialCompareId);
        if (match) setOpponent(match);
      })
      .catch(() => {});
  }, [initialCompareId]);

  useEffect(() => {
    if (!compareOpen) return;
    const t = setTimeout(() => {
      fetch(`/api/community/members?q=${encodeURIComponent(searchQ)}&limit=8`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { members?: CommunityMemberSummary[] } | null) => {
          setResults((d?.members ?? []).filter((m) => m.id !== target.id));
        })
        .catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [compareOpen, searchQ, target.id]);

  const handleGiveKi = async () => {
    setKiBusy(true);
    setFlash(null);
    try {
      const res = await fetch("/api/community/ki", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId: target.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        kiCount?: number;
        alreadyGiven?: boolean;
      };
      if (!res.ok || !data.ok) {
        setFlash({ ok: false, text: data.error || t("signInForKi") });
        return;
      }
      if (typeof data.kiCount === "number") setKiCount(data.kiCount);
      setKiSent(true);
      setFlash({
        ok: true,
        text: data.alreadyGiven ? t("alreadyGiven") : t("kiSentSuccess"),
      });
    } finally {
      setKiBusy(false);
    }
  };

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {!isSelf && (
          <button
            type="button"
            disabled={kiBusy || kiSent}
            onClick={() => void handleGiveKi()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              kiSent
                ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                : "border-dbz-orange/60 bg-dbz-orange/15 text-dbz-orange hover:bg-dbz-orange hover:text-black"
            } disabled:opacity-60`}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden />
            <span>{t("giveKiButton", { count: kiCount })}</span>
          </button>
        )}
        {isSelf && (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-200">
            <Zap className="h-3.5 w-3.5" aria-hidden />
            <span>{t("kiReceived", { count: kiCount })}</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => setCompareOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20"
        >
          <Swords className="h-3.5 w-3.5" aria-hidden />
          <span>{compareOpen ? t("closeCompare") : t("compareProfile")}</span>
        </button>
        <Link
          href="/community"
          className="rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-white/40 hover:text-white"
        >
          {t("communityHubLink")}
        </Link>
      </div>

      {flash && (
        <p
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            flash.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {flash.text}
        </p>
      )}

      {compareOpen && (
        <div className="rounded-2xl border border-cyan-400/30 bg-dbz-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
              <Swords className="h-4 w-4 text-cyan-300" aria-hidden />
              <span>{t("comparatorTitle", { name: target.username })}</span>
            </h3>
            <input
              type="search"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full max-w-xs rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {!opponent && (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
              {results.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOpponent(m)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/35 p-2 text-left transition hover:border-cyan-400/60"
                >
                  <Avatar
                    src={m.avatarUrl}
                    userId={m.id}
                    alt={m.username}
                    size={32}
                    className="border border-white/15"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">{m.username}</p>
                    <p className="text-[10px] text-zinc-400">
                      {t("kiValue", { xp: fmtCompact(m.xp) })}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {opponent && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-amber-300">{target.username}</p>
                  <img
                    src={`/api/profile-card/${target.id}`}
                    alt={target.username}
                    className="aspect-[1000/360] w-full rounded-xl border border-white/15 object-cover"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/profile/${opponent.id}`}
                      className="text-xs font-bold text-cyan-300 hover:underline"
                    >
                      {opponent.username}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setOpponent(null)}
                      className="text-[11px] text-zinc-400 hover:text-white"
                    >
                      {t("changeOpponent")}
                    </button>
                  </div>
                  <img
                    src={`/api/profile-card/${opponent.id}`}
                    alt={opponent.username}
                    className="aspect-[1000/360] w-full rounded-xl border border-white/15 object-cover"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  { label: t("statKi"), a: target.xp, b: opponent.xp },
                  { label: t("statZeni"), a: target.zeni, b: opponent.zeni },
                  { label: t("statMessages"), a: target.messages, b: opponent.messages },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="rounded-xl border border-white/10 bg-black/40 p-2.5"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                      {row.label}
                    </p>
                    <div className="mt-1 flex items-center justify-center gap-2 font-mono text-sm font-bold">
                      <span className={row.a >= row.b ? "text-emerald-300" : "text-zinc-300"}>
                        {fmtCompact(row.a)}
                      </span>
                      <span className="text-zinc-600">{t("vs")}</span>
                      <span className={row.b >= row.a ? "text-emerald-300" : "text-zinc-300"}>
                        {fmtCompact(row.b)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
