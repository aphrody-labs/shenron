// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Check, Download, Heart, Share2, Swords, Zap } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import type { CommunityMemberSummary } from "@/lib/community-db";
import {
  computeCharacterCompatibility,
  sanitizeProfileCharacters,
  type ProfileCharactersPrefs,
} from "@/lib/profile-card-media";

export interface ViewerDuelPreview {
  id: string;
  username: string;
  avatarUrl: string;
  xp: number;
  zeni: number;
  characters: ProfileCharactersPrefs;
}

export function ProfileSocialBar({
  target,
  initialKiCount,
  initialCompareId,
  viewerDiscordId,
  targetCharacters,
  viewerPreview,
}: {
  target: CommunityMemberSummary;
  initialKiCount: number;
  initialCompareId?: string | null;
  viewerDiscordId?: string | null;
  targetCharacters?: ProfileCharactersPrefs;
  viewerPreview?: ViewerDuelPreview | null;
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
  const [copiedShare, setCopiedShare] = useState(false);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  const [compareOpen, setCompareOpen] = useState(Boolean(initialCompareId));
  const [searchQ, setSearchQ] = useState("");
  const [results, setResults] = useState<CommunityMemberSummary[]>([]);
  const [opponent, setOpponent] = useState<CommunityMemberSummary | null>(null);
  const [opponentChars, setOpponentChars] = useState<ProfileCharactersPrefs | null>(null);

  const isSelf = viewerDiscordId === target.id;

  useEffect(() => {
    if (!initialCompareId) return;
    let active = true;
    async function loadInitialOpponent() {
      try {
        const res = await fetch(
          `/api/community/members?q=${encodeURIComponent(initialCompareId!)}&limit=5`,
          { cache: "no-store" },
        );
        const data = res.ok ? ((await res.json()) as { members?: CommunityMemberSummary[] }) : null;
        if (!active) return;
        const match = data?.members?.find((m) => m.id === initialCompareId);
        if (match) setOpponent(match);
      } catch {
        // ignore
      }
    }
    void loadInitialOpponent();
    return () => {
      active = false;
    };
  }, [initialCompareId]);

  useEffect(() => {
    if (!compareOpen) return;
    let active = true;
    const timer = window.setTimeout(() => {
      async function runSearch() {
        try {
          const res = await fetch(
            `/api/community/members?q=${encodeURIComponent(searchQ)}&limit=8`,
            { cache: "no-store" },
          );
          const data = res.ok
            ? ((await res.json()) as { members?: CommunityMemberSummary[] })
            : null;
          if (!active) return;
          setResults((data?.members ?? []).filter((m) => m.id !== target.id));
        } catch {
          // ignore
        }
      }
      void runSearch();
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [compareOpen, searchQ, target.id]);

  useEffect(() => {
    if (!opponent) return;
    if (viewerPreview && opponent.id === viewerPreview.id) {
      return;
    }
    let active = true;
    async function loadOpponentChars() {
      try {
        const res = await fetch(
          `/api/profile-characters?userId=${encodeURIComponent(opponent!.id)}`,
        );
        const data = res.ok ? await res.json() : null;
        if (!active) return;
        setOpponentChars(sanitizeProfileCharacters(data));
      } catch {
        if (active) setOpponentChars(null);
      }
    }
    void loadOpponentChars();
    return () => {
      active = false;
    };
  }, [opponent, viewerPreview]);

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

  const handleShareProfile = async () => {
    const shareUrl = `${window.location.origin}/profile/${target.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      setFlash({ ok: false, text: shareUrl });
    }
  };

  const handleDownloadCardPng = async () => {
    if (downloadingPng) return;
    setDownloadingPng(true);
    setFlash(null);
    try {
      const res = await fetch(`/api/profile-card/${target.id}?ts=${Date.now()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("card_fetch_failed");
      const svgText = await res.text();
      const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      const blobUrl = URL.createObjectURL(svgBlob);
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => reject(new Error("svg_decode_failed")), {
            once: true,
          });
          img.src = blobUrl;
        });
        const canvas = document.createElement("canvas");
        canvas.width = 2000;
        canvas.height = 720;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("canvas_unavailable");
        ctx.drawImage(img, 0, 0, 2000, 720);
        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `carte-dbfr-${target.id}.png`;
        link.click();
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    } catch {
      setFlash({ ok: false, text: t("downloadPngError") });
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleDirectDuelWithSelf = () => {
    if (!viewerPreview) return;
    setOpponent({
      id: viewerPreview.id,
      username: viewerPreview.username,
      avatarUrl: viewerPreview.avatarUrl,
      xp: viewerPreview.xp,
      zeni: viewerPreview.zeni,
      messages: 0,
      race: null,
    });
    setOpponentChars(viewerPreview.characters);
    setCompareOpen(true);
  };

  const effectiveOpponentChars =
    opponent && viewerPreview && opponent.id === viewerPreview.id
      ? viewerPreview.characters
      : opponentChars;

  const compatibility =
    opponent && effectiveOpponentChars && targetCharacters
      ? computeCharacterCompatibility(targetCharacters, effectiveOpponentChars)
      : null;

  const expressCompat =
    !isSelf && viewerPreview && targetCharacters
      ? computeCharacterCompatibility(targetCharacters, viewerPreview.characters)
      : null;

  return (
    <div className="mt-3 space-y-3">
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
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200">
            <Zap className="h-3.5 w-3.5" aria-hidden />
            <span>{t("kiReceived", { count: kiCount })}</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => setCompareOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-500/12 px-3.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25"
        >
          <Swords className="h-3.5 w-3.5" aria-hidden />
          <span>{compareOpen ? t("closeCompare") : t("compareProfile")}</span>
        </button>
        <button
          type="button"
          disabled={downloadingPng}
          onClick={() => void handleDownloadCardPng()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          <span>{downloadingPng ? t("downloadingPng") : t("downloadPng")}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleShareProfile()}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            copiedShare
              ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
              : "border-fuchsia-400/35 bg-fuchsia-500/10 text-fuchsia-200 hover:bg-fuchsia-500/20"
          }`}
        >
          {copiedShare ? (
            <Check className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <Share2 className="h-3.5 w-3.5" aria-hidden />
          )}
          <span>{copiedShare ? t("shareCopied") : t("shareProfile")}</span>
        </button>
        <Link
          href="/community"
          className="rounded-xl border border-white/15 bg-black/35 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/40 hover:text-white"
        >
          {t("communityHubLink")}
        </Link>
      </div>

      {/* Express 1-click Visitor Duel Banner when visiting another member's profile */}
      {!isSelf && viewerPreview && !compareOpen && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/30 bg-gradient-to-r from-cyan-500/12 via-black/45 to-amber-500/10 px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/85">
            {expressCompat?.comparable && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 font-extrabold text-amber-200">
                <Heart className="h-3 w-3 fill-amber-300 text-amber-300" aria-hidden />
                <span>{t("expressCompatChip", { pct: expressCompat.scorePct })}</span>
              </span>
            )}
            <span>
              {viewerPreview.xp >= target.xp
                ? t("expressKiLead", { diff: fmtCompact(viewerPreview.xp - target.xp) })
                : t("expressKiBehind", { diff: fmtCompact(target.xp - viewerPreview.xp) })}
            </span>
          </div>
          <button
            type="button"
            onClick={handleDirectDuelWithSelf}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/50 bg-cyan-400/20 px-2.5 py-1 text-[11px] font-extrabold text-cyan-100 transition hover:bg-cyan-400 hover:text-black"
          >
            <Swords className="h-3 w-3" aria-hidden />
            <span>{t("expressDuelBtn")}</span>
          </button>
        </div>
      )}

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
        <div className="profile-tab-panel rounded-2xl border border-cyan-400/35 bg-black/70 p-4 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
              <Swords className="h-4 w-4 text-cyan-300" aria-hidden />
              <span>{t("comparatorTitle", { name: target.username })}</span>
            </h3>
            <input
              aria-label={t("searchPlaceholder")}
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
                  onClick={() => {
                    setOpponentChars(null);
                    setOpponent(m);
                  }}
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
                      onClick={() => {
                        setOpponent(null);
                        setOpponentChars(null);
                      }}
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

              {compatibility?.comparable && (
                <div className="rounded-xl border border-amber-400/30 bg-gradient-to-r from-amber-500/12 via-fuchsia-500/10 to-cyan-500/12 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                      <Heart className="h-3.5 w-3.5 fill-amber-300 text-amber-300" aria-hidden />
                      <span>{t("compatibilityTitle")}</span>
                    </span>
                    <span className="font-saiyan text-xl text-white">
                      {t("compatibilityPct", { pct: compatibility.scorePct })}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/50">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 via-fuchsia-400 to-cyan-400"
                      style={{ width: `${compatibility.scorePct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                    {compatibility.commonFavorites.length > 0 && (
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-emerald-200">
                        {t("compatibilityCommonFavs", {
                          names: compatibility.commonFavorites.join(", "),
                        })}
                      </span>
                    )}
                    {compatibility.commonHated.length > 0 && (
                      <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-cyan-200">
                        {t("compatibilityCommonHated", {
                          names: compatibility.commonHated.join(", "),
                        })}
                      </span>
                    )}
                    {compatibility.rivalries.length > 0 && (
                      <span className="rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 text-rose-200">
                        {t("compatibilityRivalries", {
                          names: compatibility.rivalries.join(", "),
                        })}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
