"use client";

/**
 * `<T>` — one interface string, in the reader's language, inside a page that
 * stays in the CDN cache.
 *
 * The constraint that shapes this file: the root layout must not read cookies
 * (CLAUDE.md), so the server cannot know which language to render, and the HTML
 * it caches is always the reference one — French. A server component therefore
 * cannot translate anything by itself.
 *
 * `<T>` is the way out. It is a leaf client component: the server renders the
 * French text into the cached HTML, and at hydration the same node re-reads the
 * dictionary through the language context and swaps to Japanese or English
 * without a reload and without a second HTML variant.
 *
 * When to use what:
 *  - text inside a server component → `<T k="wiki.toriyama.title" />`
 *  - a string needed as a prop (`aria-label`, `placeholder`, `alt`) → the
 *    element must live in a client component; use `useT()` there
 *  - a client component with many strings → `useTranslations()` from next-intl,
 *    which reads the very same messages
 *  - a number or a date inside a server component → `<TNumber>`, `<TDate>`,
 *    `<TRelative>` (alone or as a `<T values>` node), formatted by next-intl
 *  - `metadata` (title, description) → stays in the reference language: it is
 *    produced once, server-side, for the cached document and for indexing
 *
 * The key is the dotted path of `messages/fr.json` (`nav.wiki`,
 * `categories.films.label`). An unknown key renders nothing and is reported
 * once in the console, because a raw `wiki.toriyama.title` printed on a page is
 * worse than a missing line.
 */
import { useFormatter, type NumberFormatOptions } from "next-intl";
import { Fragment, useCallback, useSyncExternalStore, type ReactNode } from "react";
import { useLangue } from "@/lib/i18n/client";
import type { Dictionary } from "@/lib/i18n";
import type { formats } from "@/i18n/formats";

type DateTimeFormatName = keyof typeof formats.dateTime;
type NumberFormatName = keyof typeof formats.number;

/** Walks `nav.wiki` through the dictionary. Returns null rather than a half-path. */
export function lookup(dico: Dictionary, key: string): string | null {
  let node: unknown = dico;
  for (const segment of key.split(".")) {
    if (!node || typeof node !== "object" || !(segment in node)) return null;
    node = (node as Record<string, unknown>)[segment];
  }
  return typeof node === "string" ? node : null;
}

const manquantes = new Set<string>();

/** Fills `{name}` placeholders — the ICU subset the interface actually uses. */
function interpolate(text: string, values?: Record<string, string | number>): string {
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

/**
 * Reads interface strings where a hook is possible (props, `aria-label`,
 * computed labels). Same dictionary, same switch, no provider to add.
 */
export function useT(): (key: string, values?: Record<string, string | number>) => string {
  const { dico } = useLangue();
  return useCallback(
    (key: string, values?: Record<string, string | number>) => {
      const found = lookup(dico, key);
      if (found === null) {
        if (!manquantes.has(key)) {
          manquantes.add(key);
          console.warn(`[i18n] clé absente : ${key}`);
        }
        return "";
      }
      return interpolate(found, values);
    },
    [dico],
  );
}
/**
 * Text inside a cached server component. A value may be a node — typically `<TNumber>`,
 * `<TDate>` or `<TRelative>` — so a count or a date in the sentence is formatted in the
 * reader's language too, not only the words around it.
 */
export function T({
  k,
  values,
}: {
  /** Dotted path in `messages/*.json`, e.g. `categories.films.label`. */
  k: string;
  values?: Record<string, ReactNode>;
}) {
  const t = useT();
  const text: Record<string, string | number> = {};
  const nodes: Record<string, ReactNode> = {};
  for (const [name, value] of Object.entries(values ?? {})) {
    if (typeof value === "string" || typeof value === "number") text[name] = value;
    else nodes[name] = value;
  }
  const rendered = t(k, text);
  if (Object.keys(nodes).length === 0) return <>{rendered}</>;
  // Placeholders left by `interpolate` are the node values: split around them.
  return (
    <>
      {rendered.split(/(\{\w+\})/).map((part, index) => {
        const name = /^\{(\w+)\}$/.exec(part)?.[1];
        return (
          // oxlint-disable-next-line react/no-array-index-key -- the parts of one fixed sentence
          <Fragment key={index}>{name && name in nodes ? nodes[name] : part}</Fragment>
        );
      })}
    </>
  );
}

type DateInput = Date | number | string;

function toDate(value: DateInput | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** A number in the reader's language (`12 345`, `12,345`), for a cached server component. */
export function TNumber({
  value,
  format,
  options,
}: {
  value: number;
  format?: NumberFormatName;
  options?: NumberFormatOptions;
}) {
  const f = useFormatter();
  return <>{format ? f.number(value, format, options) : f.number(value, options)}</>;
}

/**
 * A number with a unit (`minute`, `millisecond`…, any Intl sanctioned unit) in the reader's
 * language, for text inside a cached server component.
 */
export function TUnit({ value, unit }: { value: number; unit: string }) {
  const f = useFormatter();
  return <>{f.number(value, { style: "unit", unit, unitDisplay: "short" })}</>;
}

/**
 * A date in the reader's language, with one of the named formats of `src/i18n/formats.ts`.
 * Renders nothing for a missing or invalid date.
 */
export function TDate({
  value,
  format = "short",
}: {
  value: DateInput | null | undefined;
  format?: DateTimeFormatName;
}) {
  const f = useFormatter();
  const date = toDate(value);
  return date ? <>{f.dateTime(date, format)}</> : null;
}

/** The clock, read to the minute; `null` on the server and during hydration. */
const everyMinute = (tick: () => void) => {
  const id = setInterval(tick, 60_000);
  return () => clearInterval(id);
};
const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;
const noClock = () => null;

/**
 * Relative time (`il y a 5 minutes`, `5 minutes ago`) for a recent date, the absolute date in
 * `format` beyond `within`. The server render and the first client render print the absolute
 * date: the clock is read only after hydration, so a cached page never freezes « il y a 2 min ».
 */
export function TRelative({
  value,
  within = 86_400_000,
  format = "dayMonthTime",
}: {
  value: DateInput | null | undefined;
  /** Window, in milliseconds, inside which the date reads as relative. */
  within?: number;
  format?: DateTimeFormatName;
}) {
  const f = useFormatter();
  const now = useSyncExternalStore(everyMinute, currentMinute, noClock);
  const date = toDate(value);
  if (!date) return null;
  if (now !== null && Math.abs(now - date.getTime()) < within) {
    return <>{f.relativeTime(date, now)}</>;
  }
  return <>{f.dateTime(date, format)}</>;
}
