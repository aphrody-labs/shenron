"use client";
// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { useState } from "react";
import { Crayon } from "@aphrody/shenron-ui/icones";
import { useMe } from "@/lib/use-me";
import {
  AdminQuickEditDrawer,
  type QuickEditPanelKind,
} from "@/components/wiki/AdminQuickEditDrawer";

export interface AdminDrawerTarget {
  table: "db_characters" | "db_character_variants";
  id: string | number;
  title: string;
  fields?: readonly string[];
  panel?: QuickEditPanelKind;
  characterId?: string | number;
}

/**
 * Bouton d'édition contextuel réservé aux administrateurs (`useMe().isAdmin`).
 * Invisible pour le public. Lorsqu'une cible `drawer` est fournie, ouvre un tiroir
 * d'édition en temps réel directement sur la fiche sans quitter la page.
 */
export function AdminInlineEditButton({
  href,
  label = "Modifier",
  className = "",
  drawer,
  onSaved,
}: {
  href: string;
  label?: string;
  className?: string;
  drawer?: AdminDrawerTarget;
  onSaved?: (row: Record<string, unknown>) => void;
}) {
  const me = useMe();
  const [open, setOpen] = useState(false);

  if (!me?.isAdmin) return null;

  const btnClass = `inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-orange shadow-sm backdrop-blur-sm transition-all hover:bg-dbz-orange hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange ${className}`;

  if (drawer) {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} className={btnClass}>
          <Crayon className="h-3 w-3 shrink-0" />
          <span>{label}</span>
        </button>
        {open && (
          <AdminQuickEditDrawer
            table={drawer.table}
            id={drawer.id}
            title={drawer.title}
            fields={drawer.fields}
            panel={drawer.panel}
            characterId={drawer.characterId}
            onClose={() => setOpen(false)}
            onSaved={onSaved}
          />
        )}
      </>
    );
  }

  return (
    <Link href={href} className={btnClass}>
      <Crayon className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </Link>
  );
}
