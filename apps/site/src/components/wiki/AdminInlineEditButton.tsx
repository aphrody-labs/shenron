"use client";
// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Eye, Pencil } from "lucide-react";
import { Crayon } from "@aphrody/shenron-ui/icones";
import { useT } from "@/components/T";
import { useMe } from "@/lib/use-me";
import {
  AdminQuickEditDrawer,
  type QuickEditPanelKind,
} from "@/components/wiki/AdminQuickEditDrawer";
import type { CuratedVariantSeed } from "@/lib/wiki-curated-variant-seed";

export interface AdminDrawerTarget {
  table: "db_characters" | "db_character_variants" | "db_techniques" | "db_locations";
  id: string | number;
  title: string;
  fields?: readonly string[];
  panel?: QuickEditPanelKind;
  characterId?: string | number;
  variantSeed?: CuratedVariantSeed;
  displayedAppearances?: Array<{ id: number; image: string; label: string }>;
}

// ── Store partagé du mode édition sur les fiches publiques ───────────────────
// Stocké sur `globalThis` + événement `window` pour garantir une synchronisation
// instantanée même si Vite/Rolldown place `AdminEditModeToggle` et
// `AdminEditModeOnly` / `AdminInlineEditButton` dans des chunks différents.
const EDIT_MODE_GLOBAL_KEY = "__SHENRON_ADMIN_EDIT_MODE__";
const EDIT_MODE_EVENT = "shenron:admin-edit-mode";
export const OPEN_3D_EDITOR_EVENT = "shenron:open-3d-editor";

const listeners = new Set<() => void>();

function readGlobalEditMode(): boolean {
  return Boolean((globalThis as Record<string, unknown>)[EDIT_MODE_GLOBAL_KEY]);
}

function subscribeEditMode(listener: () => void) {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    window.addEventListener(EDIT_MODE_EVENT, listener);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener(EDIT_MODE_EVENT, listener);
    }
  };
}

function getEditModeSnapshot() {
  return readGlobalEditMode();
}

function getEditModeServerSnapshot() {
  return false;
}

function setAdminEditMode(next: boolean) {
  if (readGlobalEditMode() === next) return;
  (globalThis as Record<string, unknown>)[EDIT_MODE_GLOBAL_KEY] = next;
  for (const listener of listeners) listener();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EDIT_MODE_EVENT));
  }
}

export function useAdminEditMode(): boolean {
  return useSyncExternalStore(subscribeEditMode, getEditModeSnapshot, getEditModeServerSnapshot);
}

/** Bouton qui scrolle vers l'hologramme 3D de la fiche et ouvre son Studio d'édition. */
export function AdminOpen3dEditorButton({
  label,
  labelKey = "wikiAdminUi.open3dModel",
}: {
  label?: string;
  labelKey?: string;
}) {
  const me = useMe();
  const editMode = useAdminEditMode();
  const t = useT();
  if (!me?.isAdmin || !editMode) return null;
  const resolvedLabel = label ?? t(labelKey);
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent(OPEN_3D_EDITOR_EVENT));
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange bg-dbz-orange px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-black shadow-sm transition-all hover:brightness-110"
    >
      <Crayon className="h-3 w-3 shrink-0" />
      <span>{resolvedLabel}</span>
    </button>
  );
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
  const t = useT();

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
        title={editMode ? t("wikiAdminUi.publicViewTitle") : t("wikiAdminUi.editModeTitle")}
        className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-wide shadow-lg backdrop-blur-md transition-all ${
          editMode
            ? "border-dbz-orange bg-dbz-orange text-black shadow-[0_6px_24px_rgba(243,132,24,.4)] hover:brightness-110"
            : "border-white/15 bg-black/60 text-white/70 opacity-75 hover:border-dbz-orange/60 hover:text-white hover:opacity-100"
        }`}
      >
        {editMode ? (
          <>
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{t("wikiAdminUi.publicView")}</span>
          </>
        ) : (
          <>
            <Pencil className="h-3 w-3 shrink-0" aria-hidden />
            <span>{t("wikiAdminUi.edit")}</span>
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
  label,
  labelKey = "wikiAdminUi.edit",
  className = "",
  drawer,
  onSaved,
}: {
  href: string;
  label?: string;
  labelKey?: string;
  className?: string;
  drawer?: AdminDrawerTarget;
  onSaved?: (row: Record<string, unknown>) => void;
}) {
  const me = useMe();
  const editMode = useAdminEditMode();
  const t = useT();
  const [open, setOpen] = useState(false);

  if (!me?.isAdmin || !editMode) return null;
  const resolvedLabel = label ?? t(labelKey);

  const btnClass = `inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-orange shadow-sm backdrop-blur-sm transition-all hover:bg-dbz-orange hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange ${className}`;

  if (drawer) {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} className={btnClass}>
          <Crayon className="h-3 w-3 shrink-0" />
          <span>{resolvedLabel}</span>
        </button>
        {open && (
          <AdminQuickEditDrawer
            table={drawer.table}
            id={drawer.id}
            title={drawer.title}
            fields={drawer.fields}
            panel={drawer.panel}
            characterId={drawer.characterId}
            variantSeed={drawer.variantSeed}
            displayedAppearances={drawer.displayedAppearances}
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
      <span>{resolvedLabel}</span>
    </Link>
  );
}
