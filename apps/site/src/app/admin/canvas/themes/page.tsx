import { botAdmin } from "@/lib/bot-admin";
import { ThemeCreateForm, ThemeRowActions } from "./ThemeForms";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

/** How long the bot keeps the themes before reading them again (apps/bot CardService themes cache). */
const BOT_THEMES_CACHE_SECONDS = 60;

export default async function CanvasThemesPage() {
  const t = await getTranslations("admin.canvasThemes");
  const data = await botAdmin.canvas.themes().catch(() => ({ rows: [] }));

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <header>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("title")}</h1>
            <p className="text-sm text-white/60 mb-1">{t("intro")}</p>
            <p className="text-xs text-white/50 uppercase tracking-widest">
              {t("summary", { count: data.rows.length, seconds: BOT_THEMES_CACHE_SECONDS })}
            </p>
          </div>
          <Link href="/admin/canvas" className="dbz-button-ghost !text-xs">
            {t("viewPreviews")}
          </Link>
        </div>
      </header>

      <div className="dbz-panel p-4 border-l-4 border-dbz-blue-light/50">
        <p className="text-xs text-white/50">
          {t.rich("howItWorks", {
            strong: (chunks) => <strong className="text-white/70">{chunks}</strong>,
            code: (chunks) => <code>{chunks}</code>,
          })}
        </p>
      </div>

      <ThemeCreateForm />

      {data.rows.length === 0 ? (
        <div className="dbz-panel p-8 text-center">
          <p className="font-saiyan text-dbz-yellow text-xl mb-2">{t("emptyTitle")}</p>
          <p className="text-sm text-white/50">{t("emptyText")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.rows.map((theme) => (
            <div key={theme.id} className="dbz-panel overflow-hidden">
              {/* Aperçu du dégradé */}
              <div
                className="h-32 relative"
                style={{
                  background: `linear-gradient(135deg, ${theme.bgGrad1}, ${theme.bgGrad2}, ${theme.bgGrad3})`,
                }}
              >
                <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between bg-gradient-to-t from-black/80 to-transparent">
                  <div>
                    <div
                      className="font-saiyan text-lg leading-none"
                      style={{ color: theme.accent, textShadow: theme.textShadow }}
                    >
                      {theme.name}
                    </div>
                    <code className="text-[10px] text-white/50 font-mono">{theme.id}</code>
                  </div>
                  <div className="flex gap-1" title={t("colorsTitle")}>
                    <div
                      className="w-4 h-4 rounded-full border border-white/30"
                      style={{ background: theme.accent }}
                      title={t("accentColor", { color: theme.accent })}
                    />
                    <div
                      className="w-4 h-4 rounded-full border border-white/30"
                      style={{ background: theme.aura }}
                      title={t("auraColor", { color: theme.aura })}
                    />
                  </div>
                </div>
              </div>
              {/* Infos et actions */}
              <div className="p-3 space-y-2">
                {theme.bgFile && (
                  <p className="text-[10px] text-white/50 font-mono truncate" title={theme.bgFile}>
                    {t("backgroundFile", { file: theme.bgFile })}
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] uppercase tracking-widest font-bold ${theme.enabled ? "text-green-400" : "text-white/20"}`}
                  >
                    {theme.enabled ? t("active") : t("disabled")}
                  </span>
                  <ThemeRowActions theme={theme} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
