"use client";
// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { Crayon } from "@aphrody/shenron-ui/icones";
import { useMe } from "@/lib/use-me";

/**
 * Bouton d'édition contextuel réservé aux administrateurs (`useMe().isAdmin`).
 * Rendu côté client uniquement pour préserver le cache SSR/ISR public tout en
 * permettant à l'admin d'éditer n'importe quelle section directement depuis la fiche.
 */
export function AdminInlineEditButton({
  href,
  label = "Modifier",
  className = "",
}: {
  href: string;
  label?: string;
  className?: string;
}) {
  const me = useMe();
  if (!me?.isAdmin) return null;

  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-orange shadow-sm backdrop-blur-sm transition-all hover:bg-dbz-orange hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange ${className}`}
    >
      <Crayon className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </Link>
  );
}
