import { getTranslations } from "next-intl/server";
import { EventsStream } from "./events-stream";

/** Events kept by the stream buffer. */
const EVENTS_BUFFER = 100;

export default async function AdminEventsPage() {
  const t = await getTranslations("admin.events");
  return (
    <div className="w-full max-w-5xl mx-auto">
      <header className="mb-6">
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("heading")}</h1>
        <p className="text-sm text-zinc-300 mb-1">{t("intro")}</p>
        <p className="text-xs text-dbz-blue-light uppercase tracking-widest">
          {t("transport", { buffer: EVENTS_BUFFER })}
        </p>
      </header>
      <EventsStream max={EVENTS_BUFFER} />
    </div>
  );
}
