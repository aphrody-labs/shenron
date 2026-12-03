// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMe } from "@/lib/use-me";

/** Admin-only edit link rendered on FAQ post pages without affecting ISR caching. */
export function FaqAdminEditButton({ postId }: { postId: string }) {
  const t = useTranslations("faq");
  const me = useMe();
  if (!me?.isAdmin) return null;

  return (
    <Link
      href={`/admin/faq/${postId}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/45 bg-dbz-orange/15 px-3 py-1 text-xs font-semibold text-dbz-orange transition-colors hover:border-dbz-orange hover:bg-dbz-orange/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere"
    >
      <Pencil className="h-3.5 w-3.5" aria-hidden />
      <span>{t("edit")}</span>
    </Link>
  );
}
