"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMe } from "@/lib/use-me";

/**
 * Bouton « Modifier » affiché uniquement au créateur de la tierlist (ou admin)
 * sans casser le cache ISR de la page détail. La route `/edit` revérifie
 * l'appartenance côté serveur par `authorId`.
 */
export function TierlistOwnerEditButton({
  slug,
  authorUsername,
}: {
  slug: string;
  authorUsername: string | null;
}) {
  const me = useMe();
  const t = useTranslations("tierlists");
  if (!me?.authenticated) return null;
  const canEdit = me.isAdmin || (!!authorUsername && me.username === authorUsername);
  if (!canEdit) return null;

  return (
    <Link
      href={`/tierlists/${slug}/edit`}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/85 transition-colors hover:border-dbz-amber/60 hover:text-dbz-amber"
    >
      <Pencil size={15} aria-hidden />
      <span>{t("manager.edit")}</span>
    </Link>
  );
}
