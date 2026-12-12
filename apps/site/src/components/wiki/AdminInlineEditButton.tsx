"use client";
// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Eye, Pencil } from "lucide-react";
import { Crayon } from "@aphrody/shenron-ui/icones";
import { useMe } from "@/lib/use-me";
import {
  AdminQuickEditDrawer,
  type QuickEditPanelKind,
} from "@/components/wiki/AdminQuickEditDrawer";

export interface AdminDrawerTarget {
  table: "db_characters" | "db_character_variants" | "db_techniques" | "db_locations";
  id: string | number;
  title: string;
  fields?: readonly string[];
  panel?: QuickEditPanelKind;
  characterId?: string | number;
}

// ── Store partagé du mode édition sur les fiches publiques ───────────────────
// Par défaut `false` : l'administrateur voit exactement la même fiche publique
// que les visiteurs, sans boutons d'édition intrusifs, avec un seul bouton
// discret en haut à droite pour basculer en mode édition.
let editModeState = false;
const listeners = new Set<() => void>();

function subscribeEditMode(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getEditModeSnapshot() {
  return editModeState;
}

function getEditModeServerSnapshot() {
  return false;
}

function setAdminEditMode(next: boolean) {
  if (editModeState === next) return;
  editModeState = next;
  for (const listener of listeners) listener();
}

export function useAdminEditMode(): boolean {
  return useSyncExternalStore(subscribeEditMode, getEditModeSnapshot, getEditModeServerSnapshot);
}

/**
 * Bouton discret en haut à droite d'une fiche (réservé aux administrateurs).
 * Permet de voir la fiche en vision publique normale par défaut, puis de
 * basculer en mode édition en un clic pour afficher les contrôles d'édition.
 */
export function AdminEditModeToggle() {
  const me = useMe();
  const pathname = usePathname();
  const editMode = useAdminEditMode();

  // Revenir en vision normale à chaque changement de fiche.
  useEffect(() => {
    setAdminEditMode(false);
  }, [pathname]);

  if (!me?.isAdmin) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-[calc(var(--shell-header-h,4rem)+0.75rem)] z-40">
      <button
        type="button"
        onClick={() => setAdminEditMode(!editMode)}
        aria-pressed={editMode}
        title={editMode ? "Revenir à la vue publique normale" : "Passer en mode modification"}
        className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-wide shadow-lg backdrop-blur-md transition-all ${
          editMode
            ? "border-dbz-orange bg-dbz-orange text-black shadow-[0_6px_24px_rgba(243,132,24,.4)] hover:brightness-110"
            : "border-white/15 bg-black/60 text-white/70 opacity-75 hover:border-dbz-orange/60 hover:text-white hover:opacity-100"
        }`}
      >
        {editMode ? (
          <>
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>Vue publique</span>
          </>
        ) : (
          <>
            <Pencil className="h-3 w-3 shrink-0" aria-hidden />
            <span>Modifier</span>
          </>
        )}
      </button>
    </div>
  );
}

/** N'affiche ses enfants (barres d'édition admin) que lorsque le mode édition est activé. */
export function AdminEditModeOnly({ children }: { children: ReactNode }) {
  const me = useMe();
  const editMode = useAdminEditMode();
  if (!me?.isAdmin || !editMode) return null;
  return <>{children}</>;
}

/**
 * Bouton d'édition contextuel réservé aux administrateurs (`useMe().isAdmin`),
 * masqué par défaut en vue normale et révélé uniquement lorsque le mode édition
 * de la fiche est activé via `AdminEditModeToggle`.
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
  const editMode = useAdminEditMode();
  const [open, setOpen] = useState(false);

  if (!me?.isAdmin || !editMode) return null;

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
