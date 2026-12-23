// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { extractDiscordId } from "@/lib/card-warriors/catalog";

export interface PlayerPickerOption {
  userId: string;
  discordId?: string | null;
  username: string;
  avatar: string | null;
  uniqueCards?: number;
  rankPoints?: number;
}

interface CwPlayerSearchPickerProps {
  value: string;
  onChange: (userId: string, picked?: PlayerPickerOption | null) => void;
  initialMembers: PlayerPickerOption[];
  excludeUserId?: string | null;
  placeholder?: string;
  disabled?: boolean;
  showCardCount?: boolean;
}

function normalizeDiscordFragment(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  return trimmed.startsWith("d:") ? trimmed.slice(2) : trimmed;
}

export function CwPlayerSearchPicker({
  value,
  onChange,
  initialMembers,
  excludeUserId = null,
  placeholder,
  disabled = false,
  showCardCount = false,
}: CwPlayerSearchPickerProps) {
  const t = useTranslations("cardWarriors");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [remoteResults, setRemoteResults] = useState<PlayerPickerOption[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [pickedCache, setPickedCache] = useState<PlayerPickerOption | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(() => {
    if (!value) return null;
    if (pickedCache?.userId === value) return pickedCache;
    return initialMembers.find((m) => m.userId === value) ?? null;
  }, [initialMembers, pickedCache, value]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  // Debounced server-side search matching username OR Discord ID across ALL profiles
  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setRemoteResults(null);
      setSearching(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/card-warriors/players/search?q=${encodeURIComponent(trimmed)}`,
          { cache: "no-store", signal: ctrl.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; players?: PlayerPickerOption[] };
        if (data.ok && Array.isArray(data.players)) {
          setRemoteResults(data.players);
        }
      } catch {
        // ignore abort or transient network errors; local filter remains active
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [open, query]);

  const displayedOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const dNeedle = normalizeDiscordFragment(q);
    const localMatches = initialMembers.filter((m) => {
      if (excludeUserId && m.userId === excludeUserId) return false;
      if (!q) return true;
      const did = extractDiscordId(m.discordId, m.userId) ?? "";
      return (
        m.username.toLowerCase().includes(q) ||
        m.userId.toLowerCase().includes(q) ||
        did.includes(dNeedle)
      );
    });
    if (!remoteResults) return localMatches.slice(0, 18);
    const byId = new Map<string, PlayerPickerOption>();
    for (const r of remoteResults) {
      if (!excludeUserId || r.userId !== excludeUserId) byId.set(r.userId, r);
    }
    for (const lm of localMatches) {
      if (!byId.has(lm.userId)) byId.set(lm.userId, lm);
    }
    return [...byId.values()].slice(0, 20);
  }, [excludeUserId, initialMembers, query, remoteResults]);

  const pickOption = (opt: PlayerPickerOption) => {
    setPickedCache(opt);
    onChange(opt.userId, opt);
    setQuery("");
    setOpen(false);
  };

  if (selected && !open) {
    const did = extractDiscordId(selected.discordId, selected.userId);
    return (
      <div
        ref={wrapRef}
        className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/60 bg-slate-950/90 px-2.5 py-1.5 text-xs"
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-[10px] font-black text-amber-300">
            {selected.avatar ? (
              <img src={selected.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              selected.username.slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate font-black text-white">{selected.username}</div>
            {did && (
              <div className="truncate text-[10px] font-bold text-slate-400">
                {t("playerSearch.discordIdBadge", { id: did })}
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setPickedCache(null);
            onChange("", null);
            setOpen(true);
          }}
          className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-[10px] font-black text-slate-200 hover:bg-rose-500/35 hover:text-rose-200"
          aria-label={t("playerSearch.clearBtn")}
        >
          {t("playerSearch.clearBtn")}
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        value={query}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
          } else if (e.key === "Enter" && displayedOptions.length > 0) {
            e.preventDefault();
            pickOption(displayedOptions[0]!);
          }
        }}
        placeholder={placeholder ?? t("playerSearch.placeholder")}
        className="w-full rounded-lg border border-white/20 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
      />
      {open && (
        <div className="absolute left-0 right-0 top-full z-[90] mt-1 max-h-56 overflow-y-auto rounded-xl border border-amber-400/50 bg-slate-950/98 p-1 shadow-2xl">
          {searching && (
            <div className="px-2.5 py-1.5 text-[10px] font-bold text-sky-300">
              {t("playerSearch.searching")}
            </div>
          )}
          {displayedOptions.length === 0 ? (
            <div className="px-2.5 py-2 text-[11px] font-bold text-slate-400">
              {t("playerSearch.noResults")}
            </div>
          ) : (
            displayedOptions.map((m) => {
              const did = extractDiscordId(m.discordId, m.userId);
              return (
                <button
                  key={m.userId}
                  type="button"
                  onClick={() => pickOption(m)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-amber-400/15"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-[10px] font-black text-amber-300">
                      {m.avatar ? (
                        <img src={m.avatar} alt="" className="h-full w-full object-cover" />
                      ) : (
                        m.username.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-black text-white">{m.username}</div>
                      {did && (
                        <div className="truncate text-[10px] text-slate-400">
                          {t("playerSearch.discordIdBadge", { id: did })}
                        </div>
                      )}
                    </div>
                  </div>
                  {showCardCount && typeof m.uniqueCards === "number" && (
                    <span className="shrink-0 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-black text-sky-200">
                      {m.uniqueCards}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
