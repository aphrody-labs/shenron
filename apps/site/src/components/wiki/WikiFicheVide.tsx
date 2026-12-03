"use client";

/**
 * Appel à contribution rendu **à la place** de l'article, sur une fiche qui
 * n'en a pas.
 *
 * 531 fiches visibles n'ont ni article ni description (mesuré le 2026-08-26) :
 * elles affichaient un titre, une image, et rien. Un lecteur qui arrive là par
 * une recherche repart aussitôt, et personne ne sait que quelque chose manque.
 *
 * Le vide devient donc une invitation, à l'endroit exact où le texte devrait
 * être — c'est ce qui distingue un appel qui convertit d'un bouton générique
 * en haut de page. Le composant ne s'affiche que s'il y a réellement un trou :
 * dès qu'un article existe, il disparaît.
 *
 * Client component: the call-out is rich text (a bold entity name inside a
 * translated sentence), which `<T>` cannot render from a cached server page.
 */

import { Crayon } from "@aphrody/shenron-ui/icones";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { WikiContribute } from "@/components/wiki/WikiContribute";

/** `<strong>` tag renderer for `t.rich` (module level: stable across renders). */
const richStrong = (chunks: ReactNode) => <strong className="text-white/75">{chunks}</strong>;

export function WikiFicheVide({
  table,
  rowId,
  label,
  /** Section whose phrase says what the reader is expected to write (`wiki.emptyEntry.what.*`). */
  what: section,
}: {
  table: string;
  rowId: string | number;
  label?: string | null;
  what?: "race" | "item" | "location" | "technique";
}) {
  const t = useTranslations("wiki.emptyEntry");
  const what = section ? t(`what.${section}`) : t("defaultWhat");
  return (
    <div className="dbz-panel relative overflow-hidden border border-dashed border-dbz-orange/25 bg-dbz-orange/[0.03] p-8 text-center">
      <div className="absolute inset-0 halftone pointer-events-none opacity-[0.04]" />
      <div className="relative z-10">
        <Crayon className="mx-auto h-6 w-6 text-dbz-orange/70" />
        <h2 className="mt-3 font-saiyan text-xl uppercase tracking-wide text-white">
          {t("title")}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/55">
          {label
            ? t.rich("bodyNamed", {
                label,
                what,
                strong: richStrong,
              })
            : t("bodyUnnamed", { what })}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <WikiContribute
            table={table}
            rowId={rowId}
            columns={["article", "description"]}
            entityLabel={label}
            labelBouton={t("writeFirst")}
          />
          <Link
            href="/wiki/contribute"
            className="text-[11px] text-white/35 underline-offset-2 transition-colors hover:text-white/60 hover:underline"
          >
            {t("howItWorks")}
          </Link>
        </div>
      </div>
    </div>
  );
}
