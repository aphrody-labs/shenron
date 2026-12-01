// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Clapperboard, History, Tv } from "lucide-react";
import { isTvHostname, resolveTvHref, type TvSection } from "@/lib/tv";

export { resolveTvHref };

const subscribeHost = () => () => {};
const readIsTvHost = () => typeof window !== "undefined" && isTvHostname(window.location.hostname);
const serverFalse = () => false;

export function useTvHost(): boolean {
  return useSyncExternalStore(subscribeHost, readIsTvHost, serverFalse);
}

export interface TvSubNavProps {
  active: TvSection;
  /** Omit the bottom border/padding when rendered inside `TvPageFrame`. */
  bare?: boolean;
}

export function TvSubNav({ active, bare = false }: TvSubNavProps) {
  const isTvHost = useTvHost();

  const items = [
    {
      id: "episodes" as const,
      href: resolveTvHref(isTvHost, "/"),
      label: "TV & Épisodes",
      Icon: Tv,
    },
    {
      id: "movies" as const,
      href: resolveTvHref(isTvHost, "/movies"),
      label: "Films & OAV",
      Icon: Clapperboard,
    },
    {
      id: "timeline" as const,
      href: resolveTvHref(isTvHost, "/timeline"),
      label: "Chronologie",
      Icon: History,
    },
  ];

  return (
    <nav
      aria-label="Navigation Shenron TV"
      className={
        bare
          ? "flex flex-wrap items-center gap-2"
          : "flex flex-wrap items-center gap-2 border-b border-dbz-border/80 pb-3"
      }
    >
      {items.map(({ id, href, label, Icon }) => {
        const isCurrent = active === id;
        return (
          <Link
            key={id}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
              isCurrent
                ? "bg-primary text-primary-foreground shadow-xs"
                : "border border-dbz-border bg-dbz-card text-foreground/85 hover:bg-muted hover:text-foreground"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
