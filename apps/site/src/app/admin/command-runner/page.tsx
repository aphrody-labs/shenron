import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CommandRunner } from "./CommandRunner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exécuter une commande",
  robots: { index: false },
};

export default async function AdminCommandesPage() {
  const t = await getTranslations("admin.commandRunner");
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header>
        <h1 className="mb-2 font-saiyan text-4xl text-dbz-orange">{t("title")}</h1>
        <p className="mb-1 text-sm text-white/60">
          {t.rich("intro", {
            strong: (chunks) => <strong className="text-white/80">{chunks}</strong>,
          })}
        </p>
        <p className="text-xs uppercase tracking-widest text-white/50">{t("notice")}</p>
      </header>
      <CommandRunner />
    </div>
  );
}
