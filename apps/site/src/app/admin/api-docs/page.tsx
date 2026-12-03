/**
 * /admin/api-docs — documentation technique **interne**.
 *
 * Elle a été publique quelques heures le 2026-09-12, le temps d'un aller-retour
 * de décision, sous `/api-docs`. Elle décrit le fonctionnement interne du site —
 * clés d'écriture, portées, agents automatiques, routes du bot : rien de tout cela
 * n'intéresse un lecteur venu pour Dragon Ball, et l'exposer revient à publier la
 * carte de la salle des machines (règle 17). Les intégrations se demandent par le
 * formulaire de contact ; la clé et la documentation arrivent ensuite, en privé.
 *
 * **Pourquoi sous `/admin` et non un `notFound()` sur la route publique** : mesuré
 * en production le 2026-09-12, un garde appelé dans le composant rendait la page
 * `not-found` avec un statut **200** — la coquille du layout est déjà envoyée
 * quand la session est résolue, et Next ne peut plus changer le code de retour.
 * Ici le layout `/admin` tranche avant tout rendu (`requireAdmin()`), et la route
 * publique n'existe tout simplement plus : le 404 vient du routeur.
 */
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageShell, SectionHeading, Stack, Chip, ChipRow } from "@/components/kit";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AGENT_SCOPES } from "@/db/schema";
import { AGENT_API_VERSION } from "@/lib/agent-openapi";
import { scopeMessageKey } from "@/lib/agent-scopes";
import { SITE_URL } from "@/lib/config";
import { StaffRoutes } from "./StaffRoutes";

/** The machine-readable site summary, linked from the header. */
const LLMS_TXT = "llms.txt";

export const metadata: Metadata = {
  title: "API & agents",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Endpoints de lecture ouverts — aucun jeton, aucune inscription.
 *
 * `mcp.dragonballfr.com` a été retiré le 2026-09-25 (shenron-mcp fusionné dans
 * les outils `shenron-mcp` dragonball.*, sans équivalent HTTP public — voir
 * yolo `config/host/nginx/routes.json` et `config/service-catalog.json`.
 * Ne pas le remettre ici : ce n'est plus joignable.
 */
const OPEN_READ = [
  { path: "/api/agent/v1/openapi.json", descKey: "openReadOpenapi" },
  { path: "/llms.txt", descKey: "openReadLlms" },
  { path: "/api/canon", descKey: "openReadCanon" },
  { path: "/api/search?q=", descKey: "openReadSearch" },
  { path: "/api/databooks", descKey: "openReadDatabooks" },
  { path: "/news/rss.xml", descKey: "openReadRss" },
  { path: "/sitemap.xml", descKey: "openReadSitemap" },
];

/** Les trois gestes d'un agent, dans l'ordre où il les apprend. */
const EXAMPLES = [
  {
    titleKey: "exampleWhoami",
    code: `curl -s ${SITE_URL}/api/agent/v1/whoami \\
  -H "Authorization: Bearer $DBFR_AGENT_TOKEN"`,
  },
  {
    titleKey: "exampleSchema",
    code: `curl -s ${SITE_URL}/api/agent/v1/wiki/contribution-schema \\
  -H "Authorization: Bearer $DBFR_AGENT_TOKEN"`,
  },
  {
    titleKey: "exampleEntities",
    code: `curl -s '${SITE_URL}/api/agent/v1/wiki/entities?table=db_characters&q=goku' \\
  -H "Authorization: Bearer $DBFR_AGENT_TOKEN"`,
  },
  {
    titleKey: "exampleContribution",
    code: `curl -s -X POST ${SITE_URL}/api/agent/v1/wiki/contributions \\
  -H "Authorization: Bearer $DBFR_AGENT_TOKEN" \\
  -H "content-type: application/json" \\
  -d '{
    "table": "db_characters",
    "rowId": 42,
    "column": "article",
    "valueAfter": "Texte corrigé…",
    "sources": "Daizenshuu 7, p. 34"
  }'`,
  },
  {
    titleKey: "exampleArticle",
    code: `curl -s -X POST ${SITE_URL}/api/agent/v1/articles \\
  -H "Authorization: Bearer $DBFR_AGENT_TOKEN" \\
  -H "content-type: application/json" \\
  -d '{
    "title": "Daima : ce que révèle l'"'"'épisode 12",
    "markdown": "## Ce qu'"'"'on apprend\\n\\nTexte…",
    "tags": ["Daima"],
    "status": "draft"
  }'`,
  },
];

/** Error code, HTTP status and the catalogue key of what the agent should do. */
const ERRORS = [
  ["auth_required", "401", "errAuthRequired"],
  ["scope_missing", "403", "errScopeMissing"],
  ["rate_limited", "429", "errRateLimited"],
  ["bad_request", "400", "errBadRequest"],
  ["not_found", "404", "errNotFound"],
  ["server_error", "500", "errServer"],
] as const;

const strong = (chunks: ReactNode) => <strong className="text-white">{chunks}</strong>;
const codeTag = (chunks: ReactNode) => <code className="text-dbz-orange">{chunks}</code>;
const contactLink = (chunks: ReactNode) => (
  <Link href="/credits#contact" className="text-dbz-orange underline-offset-4 hover:underline">
    {chunks}
  </Link>
);

export default async function ApiDocsPage() {
  const t = await getTranslations("admin.apiDocs");
  const tScopes = await getTranslations("agentScopes");
  return (
    <PageShell rhythm="loose">
      <Breadcrumbs className="mb-8" items={[{ label: t("breadcrumb") }]} />

      <SectionHeading
        level={1}
        kicker={t("kicker", { version: AGENT_API_VERSION })}
        title={t("title")}
        standfirst={t("standfirst")}
        actions={
          <>
            <Link href="/api/agent/v1/openapi.json" className="toriyama-btn !text-[0.75rem]">
              {t("openapi")}
            </Link>
            <Link href={`/${LLMS_TXT}`} className="toriyama-btn-secondary !text-[0.75rem]">
              {LLMS_TXT}
            </Link>
          </>
        }
      />

      <Stack className="mt-12">
        {/* ---- Règles ---------------------------------------------------- */}
        <section>
          <SectionHeading title={t("rulesTitle")} standfirst={t("rulesStandfirst")} />
          <ul className="mt-6 space-y-3 text-[0.9375rem] leading-relaxed text-white/70">
            <li className="border-l-2 border-dbz-orange/60 pl-4">
              {t.rich("ruleNoInvention", { strong })}
            </li>
            <li className="border-l-2 border-white/15 pl-4">
              {t.rich("ruleCiteSource", { strong })}
            </li>
            <li className="border-l-2 border-white/15 pl-4">
              {t.rich("ruleHumanReview", { strong, code: codeTag })}
            </li>
            <li className="border-l-2 border-white/15 pl-4">{t.rich("ruleSigned", { strong })}</li>
          </ul>
        </section>

        {/* ---- Portées ---------------------------------------------------- */}
        <section>
          <SectionHeading title={t("scopesTitle")} standfirst={t("scopesStandfirst")} />
          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            {AGENT_SCOPES.map((scope) => (
              <div key={scope} className="border border-white/[0.08] bg-dbz-card/80 p-4">
                <dt>
                  <code className="font-mono text-[0.875rem] text-dbz-orange">{scope}</code>
                </dt>
                <dd className="mt-1.5 text-[0.875rem] leading-relaxed text-white/60">
                  {tScopes(scopeMessageKey(scope))}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-[0.875rem] text-white/55">
            {t.rich("keysNote", { link: contactLink })}
          </p>
        </section>

        {/* ---- Exemples --------------------------------------------------- */}
        <section>
          <SectionHeading title={t("examplesTitle")} standfirst={t("examplesStandfirst")} />
          <div className="mt-6 space-y-5">
            {EXAMPLES.map((ex) => (
              <div key={ex.titleKey}>
                <h3 className="font-display text-[0.9375rem] font-bold text-white">
                  {t(ex.titleKey)}
                </h3>
                <pre className="mt-2 overflow-x-auto border-2 border-black bg-black/50 p-4 font-mono text-[0.8125rem] leading-relaxed text-white/80">
                  <code>{ex.code}</code>
                </pre>
              </div>
            ))}
          </div>
        </section>

        {/* ---- Lecture ouverte -------------------------------------------- */}
        <section>
          <SectionHeading title={t("openReadTitle")} standfirst={t("openReadStandfirst")} />
          <ul className="mt-6 divide-y divide-white/[0.08] border border-white/[0.08] bg-dbz-card/60">
            {OPEN_READ.map((row) => (
              <li
                key={row.path}
                className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:gap-4"
              >
                <code className="shrink-0 font-mono text-[0.8125rem] text-dbz-orange">
                  {row.path}
                </code>
                <span className="text-[0.875rem] leading-relaxed text-white/60">
                  {t(row.descKey)}
                </span>
              </li>
            ))}
          </ul>
          <ChipRow className="mt-5">
            <Chip href="/site-map">{t("siteMap")}</Chip>
            <Chip href="/news/feed">{t("newsFeed")}</Chip>
            <Chip href="/wiki/contribute">{t("contribute")}</Chip>
          </ChipRow>
        </section>

        {/* ---- Quotas et erreurs ------------------------------------------ */}
        <section>
          <SectionHeading title={t("quotasTitle")} standfirst={t("quotasStandfirst")} />
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-[0.875rem]">
              <thead>
                <tr className="border-b-2 border-white/15 text-left font-display text-[0.6875rem] uppercase tracking-[0.1em] text-white/45">
                  <th className="py-2 pr-4">{t("colCode")}</th>
                  <th className="py-2 pr-4">HTTP</th>
                  <th className="py-2">{t("colTodo")}</th>
                </tr>
              </thead>
              <tbody className="text-white/70">
                {ERRORS.map(([code, http, todoKey]) => (
                  <tr key={code} className="border-b border-white/[0.06]">
                    <td className="py-2 pr-4">
                      <code className="font-mono text-[0.8125rem] text-dbz-orange">{code}</code>
                    </td>
                    <td className="py-2 pr-4 tabular-nums">{http}</td>
                    <td className="py-2">{t(todoKey)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ---- Staff ------------------------------------------------------ */}
        <StaffRoutes />
      </Stack>
    </PageShell>
  );
}
