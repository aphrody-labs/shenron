// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { T, TNumber } from "@/components/T";
import type { PublicDbCatalogPayload } from "@/lib/public-db-catalog";

interface OpenDataLink {
  key:
    | "publicDb"
    | "publicApi"
    | "openApi"
    | "assetsContext"
    | "gallery"
    | "cdn"
    | "cdnBrowser"
    | "mcp"
    | "catalog";
  href: string;
  external?: boolean;
  displayPath: string;
}

export function PublicOpenDataPanel({
  catalog,
  showTables = false,
}: {
  catalog: PublicDbCatalogPayload;
  showTables?: boolean;
}) {
  const links: OpenDataLink[] = [
    { key: "publicDb", href: "/api/catalog/db", displayPath: "/api/catalog/db" },
    {
      key: "publicApi",
      href: catalog.endpoints.v1Base,
      external: true,
      displayPath: catalog.endpoints.v1Base,
    },
    { key: "openApi", href: "/api/openapi.json", displayPath: "/api/openapi.json" },
    {
      key: "assetsContext",
      href: "/api/assets/context?type=character&slug=son-goku",
      displayPath: "/api/assets/context",
    },
    { key: "gallery", href: "/api/gallery", displayPath: "/api/gallery" },
    {
      key: "cdn",
      href: catalog.endpoints.cdn,
      external: true,
      displayPath: catalog.endpoints.cdn,
    },
    { key: "cdnBrowser", href: "/catalog/assets", displayPath: "/catalog/assets" },
    { key: "mcp", href: "/mcp", displayPath: "/mcp" },
    { key: "catalog", href: "/catalog", displayPath: "/catalog" },
  ];

  return (
    <section
      className="dbz-panel rounded-2xl border border-white/10 bg-dbz-card/40 p-6 md:p-8"
      data-testid="public-open-data-panel"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-dbz-orange">
            <T k="openData.eyebrow" />
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">
            <T k="openData.title" />
          </h2>
        </div>
        {catalog.totalRecords !== null ? (
          <p className="text-sm font-mono text-dbz-gold">
            <T
              k="openData.totalRecords"
              values={{
                count: <TNumber value={catalog.totalRecords} />,
                tables: <TNumber value={catalog.tableCount} />,
              }}
            />
          </p>
        ) : null}
      </div>

      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/75">
        <T k="openData.subtitle" />
      </p>

      <div className="mt-6">
        <h3 className="text-xs font-display font-semibold uppercase tracking-[0.12em] text-white/60">
          <T k="openData.endpointsHeading" />
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {links.map((item) => {
            const inner = (
              <>
                <span className="block text-sm font-semibold text-white group-hover:text-dbz-orange transition-colors">
                  <T k={`openData.links.${item.key}`} />
                </span>
                <code className="mt-1 block truncate font-mono text-xs text-white/55">
                  {item.displayPath}
                </code>
              </>
            );
            const cls =
              "group rounded-xl border border-white/10 bg-black/30 px-3.5 py-3 hover:border-dbz-orange/50 transition-colors";
            return item.external ? (
              <a
                key={item.key}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={cls}
              >
                {inner}
              </a>
            ) : (
              <Link key={item.key} href={item.href} prefetch={false} className={cls}>
                {inner}
              </Link>
            );
          })}
        </div>
      </div>

      {showTables ? (
        <div className="mt-8">
          <h3 className="text-xs font-display font-semibold uppercase tracking-[0.12em] text-white/60">
            <T k="openData.tablesHeading" />
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {catalog.tables.map((table) => (
              <Link
                key={table.key}
                href={table.catalogUrl}
                className="group rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 hover:border-dbz-gold/50 transition-colors"
              >
                <span className="block truncate text-xs text-white/70 group-hover:text-white">
                  <T k={`catalog.categories.${table.catalogCategory}`} />
                </span>
                <span className="mt-1.5 block font-saiyan text-2xl tabular-nums text-dbz-gold">
                  {table.count === null ? (
                    <T k="corpusStats.unavailable" />
                  ) : (
                    <TNumber value={table.count} />
                  )}
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
