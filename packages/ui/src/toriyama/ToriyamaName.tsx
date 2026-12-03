"use client";

/**
 * The default accessible name of a Toriyama drawing, in the reader's language.
 *
 * The drawings are server components and stay so; only this leaf reads the host catalogue
 * (`kit.*` of `apps/site/messages/{fr,en,ja}.json`, through the host's `IntlProvider`), so the
 * name follows a language switch without shipping the drawing to the client.
 */
import { useTranslations } from "use-intl";

export type ToriyamaNameKey =
  | "loader.label"
  | "toriyama.dragonBall"
  | "toriyama.dragonRadar"
  | "toriyama.kiAura"
  | "toriyama.kintoUn"
  | "toriyama.potara"
  | "toriyama.scouter"
  | "toriyama.senzu"
  | "toriyama.shenron"
  | "toriyama.star"
  | "toriyama.volume"
  | `toriyama.emblems.${string}`;

interface NameProps {
  k: ToriyamaNameKey;
  values?: Record<string, string | number>;
}

/** The name as text (a screen-reader-only span of a loader or a volume badge). */
export function ToriyamaName({ k, values }: NameProps) {
  const t = useTranslations("kit");
  return <>{t(k, values)}</>;
}

/**
 * The name as the SVG `<title>`, the name source of `role="img"`. React renders a `<title>`
 * from a single string only, so the element itself lives here, beside the translation.
 */
export function ToriyamaTitle({ k, values }: NameProps) {
  const t = useTranslations("kit");
  return <title>{t(k, values)}</title>;
}
