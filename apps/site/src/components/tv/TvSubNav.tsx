// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Clapperboard, History, Tv } from "lucide-react";

const subscribeHost = () => () => {};
const readIsTvHost = () =>
  typeof window !== "undefined" &&
  (window.location.hostname === "tv.dragonballfr.com" ||
    window.location.hostname.startsWith("tv."));
const serverFalse = () => false;

export function useTvHost(): boolean {
  return useSyncExternalStore(subscribeHost, readIsTvHost, serverFalse);
}

export function resolveTvHref(isTvHost: boolean, subpath: string): string {
  const clean = subpath.startsWith("/") ? subpath : `/${subpath}`;
  if (isTvHost) return clean === "/" ? "/" : clean;
  return clean === "/" ? "/tv" : `/tv${clean}`;
}

export interface TvSubNavProps {
  active: "episodes" | "movies" | "timeline";
}

export function TvSubNav({ active }: TvSubNavProps) {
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
      className="flex flex-wrap items-center gap-2 border-b border-dbz-border/80 pb-3"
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
