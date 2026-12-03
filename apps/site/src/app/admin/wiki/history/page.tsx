import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FlecheGauche, Historique } from "@aphrody/shenron-ui/icones";
import { WikiHistory } from "@/components/admin/WikiHistory";

export const dynamic = "force-dynamic";

export const metadata = { title: "Historique du wiki" };

export default async function WikiHistoryPage() {
  const t = await getTranslations("admin.wikiHistory");
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/wiki" className="btn btn-ghost">
          <FlecheGauche className="h-4 w-4" />
          <span className="sr-only">{t("backToWiki")}</span>
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 font-saiyan text-3xl uppercase text-dbz-orange">
            <Historique className="h-6 w-6" />
            {t("heading")}
          </h1>
          <p className="mt-1 text-sm text-white/50">{t("intro")}</p>
        </div>
      </div>
      <WikiHistory />
    </div>
  );
}
