// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { Croix, LienExterne, Scouter } from "@aphrody/shenron-ui/icones";
import type { PowerLevelRow } from "@/components/wiki/PowerLevelsTable";
import {
  chronologicalSortKey,
  classifyPowerEra,
  comparePowerLevels,
  isKiriReading,
  isUnfathomableReading,
} from "@/lib/power-level-analytics";
import { parseInlineWikiLinks, warriorMonogram } from "@/lib/power-level-links";
import { CHARACTER_CANONICAL_SLUGS } from "@/lib/wiki-slugs";

function OverlayRichText({
  text,
  ouvert,
  linkTitle,
}: {
  text: string;
  ouvert: (href: string) => boolean;
  linkTitle: (label: string) => string;
}) {
  const segments = parseInlineWikiLinks(text);
  return (
    <>
      {segments.map((seg) => {
        if (seg.kind === "text") return <span key={seg.key}>{seg.text}</span>;
        if (ouvert(seg.href)) {
          return (
            <Link
              key={seg.key}
              href={seg.href}
              title={linkTitle(seg.label)}
              className="inline-flex items-baseline gap-1 font-medium text-dbz-blue-light underline decoration-white/25 underline-offset-2 transition-colors hover:text-dbz-orange hover:decoration-dbz-orange"
            >
              <span>{seg.label}</span>
              <LienExterne
                size={11}
                className="inline shrink-0 self-center opacity-70"
                aria-hidden
              />
            </Link>
          );
        }
        return <span key={seg.key}>{seg.label}</span>;
      })}
    </>
  );
}

function MiniPortrait({ row }: { row: PowerLevelRow }) {
  if (row.image) {
    return (
      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-black/60 p-1">
        <img
          src={row.image}
          alt={row.form ? `${row.character_name} — ${row.form}` : row.character_name}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }
  return (
    <div
      aria-hidden
      className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-950/35 font-scouter text-xs font-extrabold text-emerald-200"
    >
      {warriorMonogram(row.character_name)}
    </div>
  );
}

export function PowerDuelDrawer({
  duelRows,
  onSwap,
  onRemove,
  onClear,
  onInspect,
}: {
  duelRows: readonly PowerLevelRow[];
  onSwap: () => void;
  onRemove: (id: number) => void;
  onClear: () => void;
  onInspect: (row: PowerLevelRow) => void;
}) {
  const tp = useTranslations("wikiPower.table");
  const format = useFormatter();

  if (duelRows.length === 0) return null;

  const first = duelRows[0];
  const second = duelRows[1] ?? null;
  const comparison = second ? comparePowerLevels(first, second) : null;

  const formatRatio = (ratio: number) => {
    if (ratio >= 100) return format.number(Math.round(ratio));
    if (ratio >= 10) return format.number(ratio, { maximumFractionDigits: 1 });
    return format.number(ratio, { maximumFractionDigits: 2 });
  };

  return (
    <aside
      aria-label={tp("duel.title")}
      className="sticky bottom-3 z-40 mt-4 rounded-2xl border border-emerald-400/45 bg-zinc-950/95 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.85)] backdrop-blur-md"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="inline-flex items-center gap-2 font-scouter text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">
          <Scouter size={15} aria-hidden />
          <span>{tp("duel.title")}</span>
        </div>
        <div className="flex items-center gap-2">
          {second && (
            <button
              type="button"
              onClick={onSwap}
              className="min-h-8 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-scouter text-[11px] font-semibold text-white/80 transition-colors hover:border-emerald-400/50 hover:text-white"
            >
              {tp("duel.swap")}
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/75 transition-colors hover:border-red-400/50 hover:text-white"
          >
            <Croix size={12} aria-hidden />
            <span>{tp("duel.clear")}</span>
          </button>
        </div>
      </div>

      {!second ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <MiniPortrait row={first} />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">{first.character_name}</div>
              <div className="font-scouter text-xs font-bold tabular-nums text-amber-300">
                {first.battle_power_display}
              </div>
            </div>
          </div>
          <p className="text-xs text-white/70">{tp("duel.pickSecond")}</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
          {/* Fighter A */}
          <div className="flex min-w-0 items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-black/55 p-3">
            <button
              type="button"
              onClick={() => onInspect(first)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <MiniPortrait row={first} />
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white hover:text-dbz-orange">
                  {first.character_name}
                </div>
                {first.form && (
                  <div className="truncate text-[11px] text-amber-300/80">{first.form}</div>
                )}
                <div className="font-scouter text-xs font-extrabold tabular-nums text-emerald-300">
                  {first.battle_power_display}
                </div>
              </div>
            </button>
            <button
              type="button"
              aria-label={tp("modal.pinnedCompare")}
              onClick={() => onRemove(first.id)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white/60 hover:border-white/30 hover:text-white"
            >
              <Croix size={13} aria-hidden />
            </button>
          </div>

          {/* Center Verdict */}
          <div className="min-w-0 space-y-2 rounded-xl border border-emerald-400/25 bg-emerald-950/20 px-4 py-3 text-center">
            {comparison?.kind === "numeric" && (
              <>
                <div className="font-scouter text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {comparison.winner === "tie"
                    ? tp("duel.tie")
                    : tp("duel.ahead", {
                        name:
                          comparison.winner === "a" ? first.character_name : second.character_name,
                      })}
                </div>
                <div className="flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1">
                  <div>
                    <div className="text-[10px] uppercase text-white/50">
                      {tp("duel.ratioLabel")}
                    </div>
                    <div className="font-scouter text-xl font-black tabular-nums text-amber-300">
                      {tp("duel.ratioValue", { ratio: formatRatio(comparison.ratio) })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-white/50">
                      {tp("duel.diffLabel")}
                    </div>
                    <div className="font-scouter text-sm font-bold tabular-nums text-white/90">
                      {format.number(comparison.diff)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-white/50">
                      {tp("duel.logDeltaLabel")}
                    </div>
                    <div className="font-scouter text-xs font-semibold tabular-nums text-emerald-200">
                      {tp("duel.logOrders", {
                        delta: format.number(comparison.logDelta, { maximumFractionDigits: 2 }),
                      })}
                    </div>
                  </div>
                </div>
                {/* Dual comparative bar */}
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="ml-auto h-full rounded-full bg-gradient-to-l from-emerald-400 to-lime-300"
                      style={{ width: `${comparison.pctA.toFixed(0)}%` }}
                    />
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-dbz-orange to-amber-300"
                      style={{ width: `${comparison.pctB.toFixed(0)}%` }}
                    />
                  </div>
                </div>
              </>
            )}

            {comparison?.kind === "unfathomable" && (
              <p className="text-xs leading-relaxed text-fuchsia-200">
                {tp("duel.unfathomableNote")}
              </p>
            )}

            {comparison?.kind === "mixed-scale" && (
              <p className="text-xs leading-relaxed text-amber-200">{tp("duel.mixedScaleNote")}</p>
            )}
          </div>

          {/* Fighter B */}
          <div className="flex min-w-0 items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-black/55 p-3">
            <button
              type="button"
              onClick={() => onInspect(second)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <MiniPortrait row={second} />
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white hover:text-dbz-orange">
                  {second.character_name}
                </div>
                {second.form && (
                  <div className="truncate text-[11px] text-amber-300/80">{second.form}</div>
                )}
                <div className="font-scouter text-xs font-extrabold tabular-nums text-amber-300">
                  {second.battle_power_display}
                </div>
              </div>
            </button>
            <button
              type="button"
              aria-label={tp("modal.pinnedCompare")}
              onClick={() => onRemove(second.id)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white/60 hover:border-white/30 hover:text-white"
            >
              <Croix size={13} aria-hidden />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

export function ScouterDetailModal({
  row,
  allPowers,
  isPinned,
  ouvert,
  sourceLabel,
  onClose,
  onSelectRow,
  onToggleCompare,
}: {
  row: PowerLevelRow | null;
  allPowers: readonly PowerLevelRow[];
  isPinned: boolean;
  ouvert: (href: string) => boolean;
  sourceLabel: (kind: string) => string;
  onClose: () => void;
  onSelectRow: (next: PowerLevelRow) => void;
  onToggleCompare: (target: PowerLevelRow) => void;
}) {
  const tp = useTranslations("wikiPower.table");
  const format = useFormatter();

  useEffect(() => {
    if (!row) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [row, onClose]);

  const sameCharacterReadings = useMemo(() => {
    if (!row) return [];
    const norm = row.character_name.toLowerCase().trim();
    return allPowers
      .filter((p) => p.character_name.toLowerCase().trim() === norm)
      .toSorted((a, b) => chronologicalSortKey(a) - chronologicalSortKey(b));
  }, [allPowers, row]);

  if (!row) return null;

  const isUnf = isUnfathomableReading(row);
  const isKiri = isKiriReading(row);
  const era = classifyPowerEra(row.saga_name, row.source_kind);
  const charHref = row.character_id
    ? `/wiki/characters/${CHARACTER_CANONICAL_SLUGS[row.character_id] ?? row.character_id}`
    : null;

  return (
    <dialog
      open
      aria-modal="true"
      aria-label={tp("modal.kicker")}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-transparent p-3 sm:p-6"
    >
      <button
        type="button"
        aria-label={tp("modal.close")}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/80 backdrop-blur-sm"
      />
      <div className="scouter-hud relative z-[1] max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-400/50 bg-zinc-950 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.9)] sm:p-6">
        {/* Top bar */}
        <div className="relative z-[1] flex items-start justify-between gap-3 border-b border-emerald-400/20 pb-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="scouter-target-reticle shrink-0">
              <MiniPortrait row={row} />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 font-scouter text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                <Scouter size={13} aria-hidden />
                <span>{tp("modal.kicker")}</span>
              </div>
              <h3 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                {row.character_name}
              </h3>
              {row.form && <p className="text-xs font-medium text-amber-300/90">{row.form}</p>}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tp("modal.close")}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/60 text-white/75 transition-colors hover:border-emerald-400/60 hover:text-white"
          >
            <Croix size={16} aria-hidden />
          </button>
        </div>

        {/* Scouter Numeric Readout */}
        <div className="relative z-[1] mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/25 p-4">
            <div className="font-scouter text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
              {tp("modal.readingLabel")}
            </div>
            <div
              className={`mt-1 font-scouter text-2xl font-black tracking-tight tabular-nums ${
                isUnf ? "text-fuchsia-200" : isKiri ? "text-purple-300" : "text-amber-300"
              }`}
            >
              {row.battle_power_display}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span
                className={
                  row.canon
                    ? "rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-scouter text-[10px] font-bold uppercase text-emerald-200"
                    : "rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-scouter text-[10px] font-bold uppercase text-amber-200"
                }
              >
                {row.canon ? tp("badgeCanon") : tp("badgeDerived")}
              </span>
              <span className="rounded-md border border-white/15 bg-black/50 px-2 py-0.5 text-[10px] text-white/75">
                {sourceLabel(row.source_kind)}
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-white/12 bg-black/55 p-4 text-xs">
            <div>
              <div className="font-scouter text-[10px] uppercase tracking-wider text-white/45">
                {tp("modal.eraLabel")}
              </div>
              <div className="mt-0.5 font-semibold text-white">
                {row.saga_name ?? tp("classicSaga")} · {tp(`eras.${era}`)}
              </div>
            </div>
            <div>
              <div className="font-scouter text-[10px] uppercase tracking-wider text-white/45">
                {tp("modal.sensorLabel")}
              </div>
              <div className="mt-0.5 font-semibold text-white/90">
                {row.scouter_device ?? tp("measure")}
              </div>
            </div>
          </div>
        </div>

        {/* Source & Notes */}
        <div className="relative z-[1] mt-4 space-y-3">
          {row.source_page && (
            <div className="rounded-xl border border-white/10 bg-black/50 p-3.5 text-xs">
              <div className="font-scouter text-[10px] font-bold uppercase tracking-wider text-white/50">
                {tp("modal.sourceLabel")}
              </div>
              <div className="mt-1 leading-relaxed text-white/85">
                <OverlayRichText
                  text={row.source_page}
                  ouvert={ouvert}
                  linkTitle={(label) => tp("sourceLinkTitle", { label })}
                />
              </div>
            </div>
          )}

          {row.notes && (
            <div className="rounded-xl border border-white/10 bg-black/50 p-3.5 text-xs">
              <div className="font-scouter text-[10px] font-bold uppercase tracking-wider text-white/50">
                {tp("modal.contextLabel")}
              </div>
              <p className="mt-1 leading-relaxed text-white/85">
                <OverlayRichText
                  text={row.notes}
                  ouvert={ouvert}
                  linkTitle={(label) => tp("sourceLinkTitle", { label })}
                />
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="relative z-[1] mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleCompare(row)}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 font-scouter text-xs font-bold uppercase tracking-wider transition-colors ${
              isPinned
                ? "border-amber-400 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            }`}
          >
            <Scouter size={14} aria-hidden />
            <span>{isPinned ? tp("modal.pinnedCompare") : tp("modal.pinCompare")}</span>
          </button>

          {charHref && ouvert(charHref) && (
            <Link
              href={charHref}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white/85 transition-colors hover:border-dbz-orange/60 hover:text-dbz-orange"
            >
              <span>{tp("modal.characterSheet")}</span>
              <LienExterne size={12} aria-hidden />
            </Link>
          )}
        </div>

        {/* Personal Character Progression */}
        {sameCharacterReadings.length > 1 && (
          <div className="relative z-[1] mt-5 space-y-2.5 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-scouter text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                {tp("modal.progressionHeading", { name: row.character_name })}
              </h4>
              <span className="font-scouter text-[10px] tabular-nums text-white/55">
                {tp("modal.progressionCount", {
                  count: format.number(sameCharacterReadings.length),
                })}
              </span>
            </div>

            <div className="grid gap-1.5 sm:grid-cols-2">
              {sameCharacterReadings.map((item) => {
                const isCurrent = item.id === row.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRow(item)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      isCurrent
                        ? "border-emerald-400/60 bg-emerald-500/15 text-white"
                        : "border-white/10 bg-black/45 text-white/75 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">
                        {item.form ?? item.saga_name ?? tp("classicSaga")}
                      </div>
                      <div className="truncate text-[10px] text-white/50">
                        {item.saga_name ?? tp("classicSaga")}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-scouter text-xs font-bold tabular-nums text-amber-300">
                        {item.battle_power_display}
                      </div>
                      {isCurrent && (
                        <div className="font-scouter text-[9px] uppercase text-emerald-300">
                          {tp("modal.currentBadge")}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
