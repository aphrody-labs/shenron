import type { Metadata } from "next";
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
  return (
    <div className="w-full max-w-6xl mx-auto">
      <AdminTvLiveSyncBar
        publicHref={tvCanonicalUrl("/timeline")}
        label="Shenron TV · Chronologie (hors wiki)"
      />
      <ChronologyEditor />
    </div>
  );
}
