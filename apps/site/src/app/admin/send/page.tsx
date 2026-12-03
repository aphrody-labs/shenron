import { getTranslations } from "next-intl/server";
import { SendDiscordForm } from "./SendDiscordForm";

export const dynamic = "force-dynamic";

export default async function AdminSendPage() {
  const t = await getTranslations("admin.send");
  return (
    <div className="w-full max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("heading")}</h1>
        <p className="text-sm text-white/60 mb-1">{t("intro")}</p>
        <p className="text-xs text-white/50 uppercase tracking-widest">{t("meta")}</p>
      </header>
      <SendDiscordForm />
    </div>
  );
}
