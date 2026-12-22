// SPDX-License-Identifier: Apache-2.0
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { listPromoCodesAdmin } from "@/lib/card-warriors/db-extras";
import { CardWarriorsCodesManager } from "./CardWarriorsCodesManager";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("cardWarriors");
  return { title: t("adminCodesPageTitle") };
}

export default async function AdminCardWarriorsPage() {
  await requireAdmin();
  const initialCodes = await listPromoCodesAdmin().catch(() => []);
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <CardWarriorsCodesManager initialCodes={initialCodes} />
    </main>
  );
}
