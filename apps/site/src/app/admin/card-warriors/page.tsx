// SPDX-License-Identifier: Apache-2.0
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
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
  const initialCards = await listCustomCards().catch(() => []);
  const initialOverrides = await listCardOverrides().catch(() => []);
  const initialCodes = await listPromoCodesAdmin().catch(() => []);
  const initialSettings = await getGameSettings(true);
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <CardWarriorsAdminStudio
        initialCards={initialCards}
        initialOverrides={initialOverrides}
        initialCodes={initialCodes}
        initialSettings={initialSettings}
      />
    </main>
  );
}
