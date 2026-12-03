/* oxlint-disable react/no-object-type-as-default-prop -- behavior-preserving legacy pattern, reviewed */
"use client";

import { Check, Copy, Terminal } from "lucide-react";
import { useCallback, useState, type ReactElement, type ReactNode } from "react";
import { useTranslations } from "use-intl";

/** Shell command the copy button prepares (a program name, not language). */
const COPY_COMMAND = "curl";

export type ApiAccessProps = {
  path: string;
  description: string;
  variants?: Array<{ label: string; path: string }>;
  entryPath?: string;
  className?: string;
};

export function ApiAccess({
  path,
  description,
  variants = [],
  entryPath,
  className = "",
}: ApiAccessProps): ReactElement {
  const t = useTranslations("kit.apiAccess");
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback((key: string, value: string) => {
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(key);
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 1600);
      return undefined;
    });
  }, []);
  const absolute = (value: string) =>
    typeof window === "undefined" ? value : new URL(value, window.location.origin).toString();
  const lines = [{ label: "JSON", path }, ...variants];
  return (
    <section
      className={`rounded-xl border border-white/10 bg-white/[0.02] p-4 ${className}`}
      aria-label={t("title")}
    >
      <div className="mb-3 flex items-center gap-2">
        <Terminal className="h-4 w-4 text-dbz-orange" aria-hidden="true" />
        <h2 className="font-display text-sm font-semibold tracking-wide text-white">
          {t("title")}
        </h2>
        <span className="text-xs text-white/45">{description}</span>
      </div>
      <ul className="space-y-2">
        {lines.map((line) => (
          <li key={line.path} className="flex items-center gap-2">
            <span className="w-20 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              {line.label}
            </span>
            <a
              href={line.path}
              className="min-w-0 flex-1 truncate rounded border border-white/10 bg-black/40 px-2 py-1 font-mono text-xs text-dbz-blue-light hover:text-dbz-orange"
            >
              {line.path}
            </a>
            <button
              type="button"
              onClick={() => copy(line.path, `${COPY_COMMAND} -s ${absolute(line.path)}`)}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded border border-white/10 px-2 text-[11px] font-semibold text-white/70 transition-colors hover:border-dbz-orange hover:text-dbz-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-yellow"
              aria-label={t("copy", { label: line.label })}
            >
              {copied === line.path ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {COPY_COMMAND}
            </button>
          </li>
        ))}
      </ul>
      {entryPath ? (
        <p className="mt-3 text-[11px] leading-relaxed text-white/40">
          {t.rich("entry", {
            path: entryPath,
            link: (chunks: ReactNode) => (
              <a href={entryPath} className="text-white/60 underline underline-offset-2">
                {chunks}
              </a>
            ),
          })}
        </p>
      ) : null}
    </section>
  );
}
