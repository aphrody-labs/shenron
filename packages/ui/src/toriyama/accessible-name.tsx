/**
 * Accessible name of a Toriyama SVG: the caller's `title`, otherwise the catalogue name
 * rendered by `<ToriyamaTitle>` as the SVG `<title>` (the name source of `role="img"`).
 * Server-safe: no hook, so the drawings keep rendering on the server.
 */
import type { ReactNode } from "react";
import { ToriyamaTitle, type ToriyamaNameKey } from "./ToriyamaName";

export interface SvgA11y {
  props: { "aria-hidden"?: true; role?: "img"; "aria-label"?: string };
  /** First child of the `<svg>`: the `<title>` carrying the default name, or nothing. */
  title: ReactNode;
}

export function svgName(
  decorative: boolean,
  title: string | undefined,
  k: ToriyamaNameKey,
  values?: Record<string, string | number>,
): SvgA11y {
  if (decorative) return { props: { "aria-hidden": true }, title: null };
  if (title) return { props: { role: "img", "aria-label": title }, title: null };
  return {
    props: { role: "img" },
    title: <ToriyamaTitle k={k} values={values} />,
  };
}
