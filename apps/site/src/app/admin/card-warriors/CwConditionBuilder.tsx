// SPDX-License-Identifier: Apache-2.0
"use client";

import { useLocale, useTranslations } from "next-intl";
import { CwSymbolPill } from "@/components/card-warriors/CwSymbolPill";
import { symbolIconUrl } from "@/lib/card-warriors/catalog";
import { extractSymbolPills, translateRequirements } from "@/lib/card-warriors/translate-fr";

export const CONDITION_COLORS = ["Blue", "Purple", "Green", "Yellow"] as const;
type ConditionColor = (typeof CONDITION_COLORS)[number];

export interface ConditionDraft {
  symbols: Record<ConditionColor, number>;
  /** `owned` = the symbols only need to be present; `consumed` = they are spent when the effect fires. */
  symbolMode: "owned" | "consumed";
  bankMin: string;
  bankConsume: boolean;
  yourTurn: boolean;
  lastCardInHand: boolean;
  fiveUnits: boolean;
  friendlyUnit: boolean;
  unitsBothSides: boolean;
  extra: string;
}

export function emptyConditions(): ConditionDraft {
  return {
    symbols: { Blue: 0, Purple: 0, Green: 0, Yellow: 0 },
    symbolMode: "owned",
    bankMin: "",
    bankConsume: false,
    yourTurn: false,
    lastCardInHand: false,
    fiveUnits: false,
    friendlyUnit: false,
    unitsBothSides: false,
    extra: "",
  };
}

/**
 * Builds the engine requirement string (English keywords parsed by `checkRequirements` in engine.ts).
 * The bank clause is emitted first so its number is the first digit the engine reads.
 */
export function buildRequirementString(c: ConditionDraft): string {
  const parts: string[] = [];
  const bank = Math.trunc(Number(c.bankMin));
  if (c.bankMin.trim() && Number.isFinite(bank) && bank > 0) {
    parts.push(`Bank ${bank}${c.bankConsume ? " Consume" : ""}`);
  }
  const colors: string[] = [];
  for (const color of CONDITION_COLORS) {
    for (let i = 0; i < c.symbols[color]; i++) colors.push(color);
  }
  if (colors.length > 0) {
    parts.push(`${colors.join(" ")}${c.symbolMode === "consumed" ? " Consumed" : ""}`);
  }
  if (c.yourTurn) parts.push("Your Turn");
  if (c.lastCardInHand) parts.push("Last card in hand");
  if (c.fiveUnits) parts.push("5 units");
  if (c.friendlyUnit) parts.push("Friendly Unit");
  if (c.unitsBothSides) parts.push("Units on both sides");
  if (c.extra.trim()) parts.push(c.extra.trim());
  return parts.join(", ").slice(0, 120);
}

/** Reverse of `buildRequirementString`: lets existing / official requirement text open as toggles. */
export function parseRequirementString(raw: string): ConditionDraft {
  const out = emptyConditions();
  const lower = raw.toLowerCase();
  if (!lower.trim() || lower.trim() === "none") return out;

  for (const color of CONDITION_COLORS) {
    out.symbols[color] = Math.min(
      3,
      (lower.match(new RegExp(`\\b${color.toLowerCase()}\\b`, "g")) ?? []).length,
    );
  }
  out.symbolMode = lower.includes("consumed") ? "consumed" : "owned";
  out.yourTurn = lower.includes("your turn");
  out.lastCardInHand = lower.includes("last card in hand");
  out.fiveUnits = lower.includes("5 units");
  out.friendlyUnit = lower.includes("friendly unit");
  out.unitsBothSides = lower.includes("units on both sides");

  if (lower.includes("bank")) {
    const m = lower.match(/bank\D{0,14}(\d+)/) ?? lower.match(/(\d+)\s*(?:bank|energy)/);
    out.bankMin = m ? String(Math.min(10, Number(m[1]))) : "1";
    out.bankConsume = /consume(?!d)/.test(lower) || /consumes/.test(lower);
  }

  const leftover = lower
    .replace(/\b(blue|purple|green|yellow)\b/g, " ")
    .replace(/consumed?|consumes/g, " ")
    .replace(/your turn|last card in hand|5 units|friendly unit|units on both sides/g, " ")
    .replace(/\b(owned|energy|required|and|in|your|the)\b/g, " ")
    .replace(/bank|\d+/g, " ")
    .replace(/[,;.+&]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  out.extra = leftover.length > 2 ? raw.trim() : "";
  if (out.extra) {
    // Unrecognised wording: keep the whole original text and clear the structured toggles
    return { ...emptyConditions(), extra: raw.trim() };
  }
  return out;
}

interface CwConditionBuilderProps {
  value: ConditionDraft;
  onChange: (next: ConditionDraft) => void;
}

const TOGGLES = [
  { field: "yourTurn", key: "yourTurn" },
  { field: "lastCardInHand", key: "lastCardInHand" },
  { field: "fiveUnits", key: "fiveUnits" },
  { field: "friendlyUnit", key: "friendlyUnit" },
  { field: "unitsBothSides", key: "unitsBothSides" },
] as const;

/** Visual builder: pick symbols, bank energy and board conditions instead of typing English keywords. */
export function CwConditionBuilder({ value, onChange }: CwConditionBuilderProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const requirement = buildRequirementString(value);
  const pills = extractSymbolPills(requirement);
  const translated = translateRequirements(requirement, locale);
  const symbolCount = CONDITION_COLORS.reduce((s, c) => s + value.symbols[c], 0);
  const bankAndConsumedSymbols =
    value.symbolMode === "consumed" && symbolCount > 0 && value.bankMin.trim() !== "";

  return (
    <div className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-2.5">
      <div>
        <div className="text-[11px] font-black uppercase text-foreground">
          {t("adminCond.title")}
        </div>
        <p className="text-[11px] text-muted-foreground">{t("adminCond.hint")}</p>
      </div>

      {/* Coloured symbols */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase text-muted-foreground">
            {t("adminCond.symbolsLabel")}
          </span>
          <div className="inline-flex overflow-hidden rounded-lg border border-border text-[10px] font-black">
            {(["owned", "consumed"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChange({ ...value, symbolMode: mode })}
                className={`px-2.5 py-1 ${
                  value.symbolMode === mode
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:bg-muted"
                }`}
              >
                {t(`adminCond.mode.${mode}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {CONDITION_COLORS.map((color) => {
            const icon = symbolIconUrl(color);
            const count = value.symbols[color];
            return (
              <div
                key={color}
                className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1 ${
                  count > 0 ? "border-primary bg-primary/10" : "border-border bg-background"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold text-foreground">
                  {icon && <img src={icon} alt="" className="h-4 w-4 rounded-full" />}
                  <span className="truncate">{t(`symbol.${color}`)}</span>
                </span>
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={t("adminCond.decrease")}
                    disabled={count <= 0}
                    onClick={() =>
                      onChange({ ...value, symbols: { ...value.symbols, [color]: count - 1 } })
                    }
                    className="h-5 w-5 rounded border border-border text-xs font-black leading-none disabled:opacity-30"
                  >
                    {"−"}
                  </button>
                  <span className="w-3 text-center text-xs font-black text-foreground">
                    {count}
                  </span>
                  <button
                    type="button"
                    aria-label={t("adminCond.increase")}
                    disabled={count >= 3}
                    onClick={() =>
                      onChange({ ...value, symbols: { ...value.symbols, [color]: count + 1 } })
                    }
                    className="h-5 w-5 rounded border border-border text-xs font-black leading-none disabled:opacity-30"
                  >
                    {"+"}
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bank energy */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-[10px] font-bold uppercase text-muted-foreground">
          {t("adminCond.bankLabel")}
          <input
            type="number"
            min={0}
            max={10}
            value={value.bankMin}
            onChange={(e) => onChange({ ...value, bankMin: e.target.value })}
            placeholder={t("adminCond.bankPlaceholder")}
            className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold normal-case text-foreground"
          />
        </label>
        <label className="flex items-end gap-2 pb-1.5 text-xs font-bold text-foreground">
          <input
            type="checkbox"
            checked={value.bankConsume}
            disabled={value.bankMin.trim() === ""}
            onChange={(e) => onChange({ ...value, bankConsume: e.target.checked })}
            className="h-4 w-4 accent-primary"
          />
          <span>{t("adminCond.bankConsume")}</span>
        </label>
      </div>
      {bankAndConsumedSymbols && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
          {t("adminCond.bankConsumedWarning")}
        </p>
      )}

      {/* Board / hand conditions */}
      <div className="flex flex-wrap gap-1.5">
        {TOGGLES.map((tg) => {
          const active = value[tg.field];
          return (
            <button
              key={tg.field}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ ...value, [tg.field]: !active })}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? "border-primary bg-primary/20 text-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {t(`adminCond.toggles.${tg.key}`)}
            </button>
          );
        })}
      </div>

      <label className="block space-y-1 text-[10px] font-bold uppercase text-muted-foreground">
        {t("adminCond.extraLabel")}
        <input
          type="text"
          value={value.extra}
          onChange={(e) => onChange({ ...value, extra: e.target.value.slice(0, 80) })}
          placeholder={t("adminCond.extraPlaceholder")}
          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs normal-case text-foreground"
        />
      </label>

      {/* Live pill preview of the final condition */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-950 px-2.5 py-1.5">
        <span className="text-[10px] font-black uppercase text-slate-400">
          {t("adminCond.preview")}
        </span>
        {requirement ? (
          <>
            {pills.map((pill, i) => (
              <CwSymbolPill key={`cond-pill-${i}`} pill={pill} size="sm" />
            ))}
            {translated && (
              <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                {translated}
              </span>
            )}
          </>
        ) : (
          <span className="text-[11px] font-semibold text-slate-300">{t("adminCond.none")}</span>
        )}
      </div>
    </div>
  );
}
