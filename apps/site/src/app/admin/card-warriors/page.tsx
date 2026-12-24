// SPDX-License-Identifier: Apache-2.0
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { getAdminStudioOverview } from "@/lib/card-warriors/db-admin-overview";
import {
  listCardOverrides,
  listCustomCards,
  listPromoCodesAdmin,
} from "@/lib/card-warriors/db-extras";
import { getGameSettings } from "@/lib/card-warriors/db-settings";
import { CardWarriorsAdminStudio } from "./CardWarriorsAdminStudio";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("cardWarriors");
  return { title: t("adminStudioPageTitle") };
}

export default async function AdminCardWarriorsPage() {
  await requireAdmin();
  const [initialCards, initialOverrides, initialCodes, initialSettings, initialOverview] =
    await Promise.all([
      listCustomCards().catch(() => []),
      listCardOverrides().catch(() => []),
      listPromoCodesAdmin().catch(() => []),
      getGameSettings(true),
      getAdminStudioOverview(),
    ]);
  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6">
      <CardWarriorsAdminStudio
        initialCards={initialCards}
        initialOverrides={initialOverrides}
        initialCodes={initialCodes}
        initialSettings={initialSettings}
        initialOverview={initialOverview}
      />
    </main>
  );
}
