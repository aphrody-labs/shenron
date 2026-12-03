import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { tvCanonicalUrl } from "@/lib/tv";
import { AdminTvLiveSyncBar } from "@/components/admin/AdminTvLiveSyncBar";
import ChronologyEditor from "./ChronologyEditor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shenron TV · Chronologie",
};

export default async function AdminChronologiePage() {
  await requireAdmin();
  const t = await getTranslations("admin.timeline");
  return (
    <div className="w-full max-w-6xl mx-auto">
      <AdminTvLiveSyncBar publicHref={tvCanonicalUrl("/timeline")} label={t("liveBar")} />
      <ChronologyEditor />
    </div>
  );
}
