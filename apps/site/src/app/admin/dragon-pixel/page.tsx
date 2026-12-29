// SPDX-License-Identifier: Apache-2.0
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { getAdminBaseCosmeticIds, listPromoCodesAdmin } from "@/lib/ryoki-arena/db-core";
import { AdminDragonPixelStudio } from "./AdminDragonPixelStudio";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("ryokiArena");
  return { title: t("adminDpPageTitle") };
}

export default async function AdminDragonPixelPage() {
  await requireAdmin();
  const [initialBaseIds, initialPromoCodes] = await Promise.all([
    getAdminBaseCosmeticIds(),
    listPromoCodesAdmin().catch(() => []),
  ]);

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6">
      <AdminDragonPixelStudio
        initialBaseIds={initialBaseIds}
        initialPromoCodes={initialPromoCodes}
      />
    </main>
  );
}
