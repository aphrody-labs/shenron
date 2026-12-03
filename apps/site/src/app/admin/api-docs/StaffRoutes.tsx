/**
 * StaffRoutes — le catalogue des routes du bot, dans la page d'administration
 * `/api-docs`.
 *
 * Plus d'îlot client ni de garde `useMe()` : la page entière est réservée aux
 * administrateurs depuis qu'elle a cessé d'être publique (2026-09-12). Un
 * composant serveur suffit, et n'envoie aucun JavaScript.
 *
 * Ce n'est pas un contrôle d'accès : les routes listées sont protégées par leur
 * propre jeton côté bot.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ADMIN_ROUTES, PUBLIC_ROUTES } from "./_bot-routes";

const codeTag = (chunks: ReactNode) => <code className="text-dbz-orange">{chunks}</code>;
const strongTag = (chunks: ReactNode) => <strong>{chunks}</strong>;

type Route = { method: string; path: string; descKey: string };
type Columns = { method: string; path: string; description: string };
type Describe = (descKey: string) => string;

function RouteTable({
  rows,
  tone,
  columns,
  describe,
}: {
  rows: readonly Route[];
  tone: "public" | "admin";
  columns: Columns;
  describe: Describe;
}) {
  return (
    <div className="overflow-x-auto border-2 border-black bg-dbz-card/60">
      <table className="w-full min-w-[680px] border-collapse text-[0.8125rem]">
        <thead>
          <tr className="border-b-2 border-white/15 text-left font-display text-[0.625rem] uppercase tracking-[0.1em] text-white/45">
            <th className="w-28 p-2.5">{columns.method}</th>
            <th className="p-2.5">{columns.path}</th>
            <th className="p-2.5">{columns.description}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.method}-${r.path}`} className="border-b border-white/[0.06]">
              <td className="p-2.5 align-top">
                <span
                  className={`border-2 px-1.5 py-0.5 font-mono text-[0.625rem] font-bold ${
                    tone === "public"
                      ? "border-emerald-400/60 text-emerald-300"
                      : "border-red-400/60 text-red-300"
                  }`}
                >
                  {r.method}
                </span>
              </td>
              <td className="p-2.5 align-top font-mono text-[0.75rem] text-dbz-orange">{r.path}</td>
              <td className="p-2.5 align-top text-white/60">{describe(r.descKey)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export async function StaffRoutes() {
  const t = await getTranslations("admin.apiDocs");
  const columns: Columns = {
    method: t("colMethod"),
    path: t("colPath"),
    description: t("colDescription"),
  };
  const describe: Describe = (descKey) => t(`botRoutes.${descKey}`);
  return (
    <section className="border-t-2 border-dbz-orange/40 pt-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-dbz-orange">
            {t("staff")}
          </p>
          <h2 className="mt-1.5 font-title text-[clamp(1.375rem,1.2rem+1vw,1.75rem)] text-white">
            {t("botApi")}
          </h2>
          <p className="mt-2 max-w-[56ch] text-[0.9375rem] text-white/60">
            {t.rich("botApiIntro", { code: codeTag })}
          </p>
        </div>
        <Link href="/admin/agents" className="toriyama-btn-secondary !text-[0.75rem]">
          {t("manageKeys")}
        </Link>
      </header>

      <h3 className="mt-8 font-display text-[0.9375rem] font-bold text-emerald-300">
        {t("publicRoutes", { count: PUBLIC_ROUTES.length })}
      </h3>
      <p className="mb-3 mt-1 text-[0.8125rem] text-white/45">{t("publicRoutesNote")}</p>
      <RouteTable rows={PUBLIC_ROUTES} tone="public" columns={columns} describe={describe} />

      <h3 className="mt-8 font-display text-[0.9375rem] font-bold text-red-300">
        {t("adminRoutes", { count: ADMIN_ROUTES.length })}
      </h3>
      <p className="mb-3 mt-1 text-[0.8125rem] text-white/45">
        {t.rich("adminRoutesNote", { code: codeTag, strong: strongTag })}
      </p>
      <RouteTable rows={ADMIN_ROUTES} tone="admin" columns={columns} describe={describe} />
    </section>
  );
}
