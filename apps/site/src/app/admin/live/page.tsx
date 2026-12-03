import { getTranslations } from "next-intl/server";
import { LiveEventsStream } from "./LiveEventsStream";

export const dynamic = "force-dynamic";

/** Events kept by the live stream buffer. */
const LIVE_BUFFER = 200;

export default async function AdminLivePage() {
  const t = await getTranslations("admin.live");
  return (
    <div className="w-full max-w-4xl mx-auto">
      <header className="mb-6">
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("heading")}</h1>
        <p className="text-sm text-zinc-300 mb-1">{t("intro")}</p>
        <p className="text-xs text-dbz-blue-light uppercase tracking-widest">
          {t("meta", { buffer: LIVE_BUFFER })}
        </p>
      </header>
      <LiveEventsStream max={LIVE_BUFFER} />
    </div>
  );
}
