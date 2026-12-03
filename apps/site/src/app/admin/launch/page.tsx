import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { LaunchManager } from "./LaunchManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Accès et classement des rubriques",
  robots: { index: false },
};

export default async function AdminLaunchPage() {
  const config = await getLaunchConfig();
  const t = await getTranslations("admin.launch");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <header>
        <h1 className="mb-2 font-saiyan text-4xl text-dbz-orange">{t("heading")}</h1>
        <p className="mb-1 text-sm text-white/60">{t("intro")}</p>
        <p className="text-xs uppercase tracking-widest text-white/50">{t("meta")}</p>
      </header>
      <LaunchManager initial={config} />
    </div>
  );
}
