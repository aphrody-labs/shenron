// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";

export function Callout({
  type = "note",
  title,
  children,
}: {
  type?: "note" | "tip" | "warning";
  title?: string;
  children: ReactNode;
}) {
  return (
    <aside className={`callout callout-${type}`}>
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
};
