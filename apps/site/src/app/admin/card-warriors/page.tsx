// SPDX-License-Identifier: Apache-2.0
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { listCustomCards, listPromoCodesAdmin } from "@/lib/card-warriors/db-extras";
import { CardWarriorsAdminStudio } from "./CardWarriorsAdminStudio";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("cardWarriors");
  return { title: t("adminStudioPageTitle") };
}

export default async function AdminCardWarriorsPage() {
  await requireAdmin();
  const initialCards = await listCustomCards().catch(() => []);
  const initialCodes = await listPromoCodesAdmin().catch(() => []);
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <CardWarriorsAdminStudio initialCards={initialCards} initialCodes={initialCodes} />
    </main>
  );
}
