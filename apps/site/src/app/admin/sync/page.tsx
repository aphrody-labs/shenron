import { getFormatter, getTranslations } from "next-intl/server";
import { botAdmin } from "@/lib/bot-admin";
import { tvCanonicalUrl } from "@/lib/tv";
import { AdminTvLiveSyncBar } from "@/components/admin/AdminTvLiveSyncBar";

/** Shell commands of the manual reconciliation block (commands, not language). */
const SHELL_CD = "cd";
const SHELL_SYNC_SCRIPT = "bash scripts/shenron-guild-sync.sh";
const SHELL_SYNC_SERVICE = [
  "sudo systemctl start shenron-guild-sync.service",
  "sudo journalctl -u shenron-guild-sync -f",
].join("\n");
const SHELL_REBUILD = [
  "cd apps/bot",
  "bun scripts/recover-from-discord-history.ts --days 90 --concurrency 6",
].join("\n");

export const dynamic = "force-dynamic";

/** Voice XP tick of the bot (apps/bot/src/lib/constants.ts XP_PER_VOICE_TICK, XP_VOICE_TICK_MS). */
const VOICE_TICK = { xp: 20, seconds: 60 } as const;
/** Days of compressed backups kept by shenron-backup.timer. */
const BACKUP_RETENTION_DAYS = 14;

export default async function AdminSyncPage() {
  const t = await getTranslations("admin.sync");
  const format = await getFormatter();
  const [cron, bots, stats] = await Promise.all([
    botAdmin.cron().catch(() => ({ jobs: [] })),
    botAdmin.bots().catch(() => ({ bots: [] })),
    // B11 : réponse validée par le contrat (`{ stats: { totalUsers, … } }`), null si KO.
    botAdmin.stats().catch(() => null),
  ]);
  const totalUsers = stats?.stats.totalUsers ?? null;

  // Le bot n'a plus qu'un client Gateway (les personas historiques ne sont que
  // des aliases). Le dénominateur se lit donc dans l'inventaire, il ne se code
  // pas en dur à 6 : afficher « 1/6 » ferait croire à cinq clients en panne.
  const clientsDeclares = bots.bots.length;
  const clientsEnLigne = bots.bots.filter((b) => b.online).length;

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8">
      <header>
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("title")}</h1>
        <p className="text-sm text-zinc-300 mb-1">{t("intro")}</p>
        <p className="text-xs text-dbz-blue-light uppercase tracking-widest">{t("tagline")}</p>
      </header>

      <AdminTvLiveSyncBar publicHref={tvCanonicalUrl("/")} label={t("liveBar")} />

      {/* État global */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="dbz-panel p-4 text-center">
          <div className="text-3xl font-saiyan text-green-400">
            {clientsEnLigne}/{clientsDeclares || "—"}
          </div>
          <div className="text-xs uppercase tracking-widest text-dbz-blue-light mt-1">
            {t("gatewayOnline")}
          </div>
        </div>
        <div className="dbz-panel p-4 text-center">
          <div className="text-3xl font-saiyan text-dbz-yellow">
            {totalUsers !== null ? format.number(totalUsers) : "—"}
          </div>
          <div className="text-xs uppercase tracking-widest text-dbz-blue-light mt-1">
            {t("membersInDb")}
          </div>
        </div>
        <div className="dbz-panel p-4 text-center">
          <div className="text-3xl font-saiyan text-dbz-orange">{cron.jobs.length}</div>
          <div className="text-xs uppercase tracking-widest text-dbz-blue-light mt-1">
            {t("autoTasks")}
          </div>
        </div>
        <div className="dbz-panel p-4 text-center">
          <div className="text-3xl font-saiyan text-pink-400">2</div>
          <div className="text-xs uppercase tracking-widest text-dbz-blue-light mt-1">
            {t("systemTimers")}
          </div>
        </div>
      </div>

      {/* Diagramme architecture */}
      <section>
        <h2 className="text-2xl font-saiyan text-dbz-yellow uppercase mb-3">{t("flowTitle")}</h2>
        <p className="text-sm text-zinc-400 mb-3">{t("flowIntro")}</p>
        <div className="dbz-panel p-6 space-y-4 font-mono text-xs leading-relaxed">
          <div>
            <div className="text-dbz-orange font-bold mb-1">{t("eventsTitle")}</div>
            <div className="pl-4 text-zinc-300 space-y-0.5">
              <div>• {t("eventJoin")}</div>
              <div>
                •{" "}
                {t.rich("eventLeave", {
                  danger: (chunks) => <span className="text-red-400">{chunks}</span>,
                })}
              </div>
              <div>• {t("eventRole")}</div>
              <div>
                •{" "}
                {t.rich("eventMessage", {
                  zeni: (chunks) => <span className="text-dbz-yellow">{chunks}</span>,
                })}
              </div>
              <div>• {t("eventVoice", VOICE_TICK)}</div>
              <div>• {t("eventBio")}</div>
            </div>
          </div>

          <div>
            <div className="text-dbz-orange font-bold mb-1">{t("internalTitle")}</div>
            <div className="pl-4 text-zinc-300 space-y-0.5">
              {cron.jobs.length === 0 && <div className="text-zinc-500">{t("noTasks")}</div>}
              {cron.jobs.map((j) => (
                <div key={j.name}>
                  •{" "}
                  {t.rich("cronJob", {
                    job: (chunks) => <span className="text-dbz-yellow">{chunks}</span>,
                    name: j.name,
                    interval:
                      j.intervalMs < 60_000
                        ? `${Math.round(j.intervalMs / 1000)}s`
                        : `${Math.round(j.intervalMs / 60_000)} min`,
                    count: j.runCount,
                    last: j.lastRunAt
                      ? format.dateTime(new Date(j.lastRunAt), "shortDateTime")
                      : t("never"),
                  })}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-dbz-orange font-bold mb-1">{t("timersTitle")}</div>
            <div className="pl-4 text-zinc-300 space-y-0.5">
              <div>
                •{" "}
                {t.rich("timerBackup", {
                  days: BACKUP_RETENTION_DAYS,
                  unit: (chunks) => <span className="text-dbz-yellow">{chunks}</span>,
                })}
              </div>
              <div>
                •{" "}
                {t.rich("timerGuildSync", {
                  unit: (chunks) => <span className="text-dbz-yellow">{chunks}</span>,
                })}
              </div>
            </div>
          </div>

          <div>
            <div className="text-dbz-orange font-bold mb-1">{t("siteTitle")}</div>
            <div className="pl-4 text-zinc-300 space-y-0.5">
              <div>• {t("sitePg")}</div>
              <div>• {t("siteApi")}</div>
              <div>• {t("siteSse")}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Réconciliation manuelle */}
      <section>
        <h2 className="text-2xl font-saiyan text-dbz-yellow uppercase mb-3">{t("manualTitle")}</h2>
        <div className="dbz-panel p-6 space-y-3 text-sm">
          <p className="text-zinc-300">{t("manualIntro")}</p>
          <pre className="bg-dbz-bg border border-dbz-border p-3 text-xs text-dbz-yellow overflow-x-auto rounded">
            {`# ${t("shellQuickSyncNote")}
${SHELL_CD} <${t("shellRepoRoot")}>
${SHELL_SYNC_SCRIPT}

# ${t("shellOr")}
${SHELL_SYNC_SERVICE}

# ${t("shellRebuildNote")}
${SHELL_REBUILD}`}
          </pre>
          <p className="text-xs text-zinc-500">{t("autoNightly")}</p>
        </div>
      </section>
    </div>
  );
}
