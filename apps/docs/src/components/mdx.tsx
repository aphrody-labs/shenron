// SPDX-License-Identifier: Apache-2.0
import { type HTMLAttributes, isValidElement, type ReactNode } from "react";
import { DOCS_STRINGS, type DocsLocale } from "../i18n";

export interface OpenApiOperationRow {
  method: string;
  path: string;
  summary: string;
  operationId: string;
  auth: string;
}

/**
 * Unicode-aware heading slugifier supporting Latin accents (French) and Japanese scripts.
 */
export function slugifyHeading(text: string): string {
  const ascii = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return ascii || "section";
}

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

function Heading({
  as: Tag,
  id,
  children,
  ...rest
}: HTMLAttributes<HTMLHeadingElement> & { as: "h2" | "h3" }) {
  const resolvedId = id ?? slugifyHeading(extractText(children));
  return (
    <Tag id={resolvedId} {...rest}>
      <a className="heading-anchor" href={`#${resolvedId}`} aria-hidden="true" tabIndex={-1}>
        #
      </a>
      {children}
    </Tag>
  );
}

export function createMdxComponents(
  locale: DocsLocale,
  openApiOps: readonly OpenApiOperationRow[] = [],
) {
  const strings = DOCS_STRINGS[locale];

  function Callout({
    type = "note",
    title,
    children,
  }: {
    type?: "note" | "tip" | "warning";
    title?: string;
    children: ReactNode;
  }) {
    const defaultLabel = strings.calloutDefault[type];
    return (
      <aside className={`callout callout-${type}`} role="note" aria-label={title ?? defaultLabel}>
        <p className="callout-title">{title ?? defaultLabel}</p>
        <div className="callout-body">{children}</div>
      </aside>
    );
  }

  function Endpoint({
    method,
    path,
    auth = "public",
    summary,
    host,
  }: {
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "WS";
    path: string;
    auth?: "public" | "user" | "reader" | "owner" | "admin" | "bot";
    summary?: string;
    host?: string;
  }) {
    return (
      <div className="endpoint-card">
        <div className="endpoint-head">
          <span className={`method method-${method.toLowerCase()}`}>{method}</span>
          <code className="endpoint-path">
            {host ? <span className="endpoint-host">{host}</span> : null}
            {path}
          </code>
          <span className={`auth-badge auth-${auth}`}>{strings.authLabels[auth] ?? auth}</span>
        </div>
        {summary ? <p className="endpoint-summary">{summary}</p> : null}
      </div>
    );
  }

  function Badge({ children }: { children: ReactNode }) {
    return <span className="inline-badge">{children}</span>;
  }

  function CardGrid({ children }: { children: ReactNode }) {
    return <div className="card-grid">{children}</div>;
  }

  function LinkCard({
    title,
    href,
    description,
    meta,
  }: {
    title: string;
    href: string;
    description: string;
    meta?: string;
  }) {
    return (
      <a className="link-card" href={href}>
        <div className="link-card-head">
          <span className="link-card-title">{title}</span>
          {meta ? <span className="link-card-meta">{meta}</span> : null}
        </div>
        <p className="link-card-desc">{description}</p>
      </a>
    );
  }

  function StatGrid({ children }: { children: ReactNode }) {
    return <div className="stat-grid">{children}</div>;
  }

  function Stat({ value, label }: { value: string; label: string }) {
    return (
      <div className="stat-card">
        <span className="stat-value">{value}</span>
        <span className="stat-label">{label}</span>
      </div>
    );
  }

  function OpenApiTable({ filterPrefix }: { filterPrefix?: string }) {
    const rows = filterPrefix
      ? openApiOps.filter((op) => op.path.startsWith(filterPrefix))
      : openApiOps;
    const colMethod = locale === "fr" ? "Méthode" : locale === "ja" ? "メソッド" : "Method";
    const colPath = locale === "fr" ? "Route" : locale === "ja" ? "パス" : "Path";
    const colOp = locale === "fr" ? "Opération" : locale === "ja" ? "操作ID" : "Operation";
    const colAuth = locale === "fr" ? "Accès" : locale === "ja" ? "認証" : "Auth";
    return (
      <div className="table-wrap">
        <table className="openapi-table">
          <thead>
            <tr>
              <th>{colMethod}</th>
              <th>{colPath}</th>
              <th>{colOp}</th>
              <th>{colAuth}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((op) => (
              <tr key={`${op.method}:${op.path}`}>
                <td>
                  <span className={`method method-${op.method.toLowerCase()}`}>{op.method}</span>
                </td>
                <td>
                  <code>{op.path}</code>
                </td>
                <td>{op.summary || op.operationId}</td>
                <td>
                  <span className={`auth-badge auth-${op.auth}`}>
                    {strings.authLabels[op.auth] ?? op.auth}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return {
    Callout,
    Endpoint,
    Badge,
    CardGrid,
    LinkCard,
    StatGrid,
    Stat,
    OpenApiTable,
    h2: (props: HTMLAttributes<HTMLHeadingElement>) => <Heading as="h2" {...props} />,
    h3: (props: HTMLAttributes<HTMLHeadingElement>) => <Heading as="h3" {...props} />,
    table: (props: HTMLAttributes<HTMLTableElement>) => (
      <div className="table-wrap">
        <table {...props} />
      </div>
    ),
  };
}
