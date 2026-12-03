import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { AdminHeader } from "@/app/admin/db-universe/_Header";
import { VisibilityManager } from "./VisibilityManager";

export const metadata: Metadata = { title: "Visibilité du wiki" };
// Écran admin gated (cookies/session) — jamais mis en cache.
export const dynamic = "force-dynamic";

export default async function VisibilitePage() {
  // Le layout /admin gate déjà, mais on re-garde par défense en profondeur.
  await requireAdmin();
  const t = await getTranslations("admin.visibility");
  return (
    <div className="w-full mx-auto max-w-[1100px] px-4 py-8 lg:px-8">
      <AdminHeader title={t("title")} subtitle={t("subtitle")} />
      <p className="mb-6 max-w-2xl text-sm leading-relaxed text-white/60">{t("intro")}</p>
      <VisibilityManager />
    </div>
  );
}
