// SPDX-License-Identifier: Apache-2.0
import { type HTMLAttributes, isValidElement, type ReactNode } from "react";

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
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
  const resolvedId = id ?? (slugifyHeading(extractText(children)) || undefined);
  return (
    <Tag id={resolvedId} {...rest}>
      {children}
    </Tag>
  );
}

export function Callout({
  type = "note",
  title,
  children,
}: {
  type?: "note" | "tip" | "warning";
  title?: string;
  children: ReactNode;
}) {
  const defaultLabel = type === "tip" ? "Tip" : type === "warning" ? "Warning" : "Note";
  return (
    <aside className={`callout callout-${type}`} role="note" aria-label={title ?? defaultLabel}>
      {title ? <p className="callout-title">{title}</p> : null}
      <div className="callout-body">{children}</div>
    </aside>
  );
}

export function Endpoint({
  method,
  path,
  auth = "public",
  summary,
}: {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "WS";
  path: string;
  auth?: "public" | "user" | "reader" | "owner" | "admin" | "bot";
  summary?: string;
}) {
  return (
    <div className="endpoint-card">
      <div className="endpoint-head">
        <span className={`method method-${method.toLowerCase()}`}>{method}</span>
        <code className="endpoint-path">{path}</code>
        <span className={`auth-badge auth-${auth}`}>{auth}</span>
      </div>
      {summary ? <p className="endpoint-summary">{summary}</p> : null}
    </div>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="inline-badge">{children}</span>;
}

export const mdxComponents = {
  Callout,
  Endpoint,
  Badge,
  h2: (props: HTMLAttributes<HTMLHeadingElement>) => <Heading as="h2" {...props} />,
  h3: (props: HTMLAttributes<HTMLHeadingElement>) => <Heading as="h3" {...props} />,
  table: (props: HTMLAttributes<HTMLTableElement>) => (
    <div className="table-wrap">
      <table {...props} />
    </div>
  ),
};
