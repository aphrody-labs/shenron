// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  DragonBall,
  DragonRadar,
  Eclair,
  Flamme,
  Kame,
  Potara,
  Scouter,
  Senzu,
  Shenron,
} from "@aphrody/shenron-ui/icones";
import { TabNav } from "@/components/kit/TabNav";

const CATEGORY_ICONS: Record<string, ReactNode> = {
  characters: <Kame size={16} />,
  races: <DragonBall size={16} />,
  transformations: <Eclair size={16} />,
  techniques: <Flamme size={16} />,
  sagas: <Shenron size={16} />,
  "power-levels": <Scouter size={16} />,
  items: <Senzu size={16} />,
  locations: <DragonRadar size={16} />,
  cards: <Potara size={16} />,
};

export interface WikiCategoryNavEntry {
  key: string;
  href: string;
  count: number | null;
}

export function WikiCategoryNavClient({
  entries,
  activeHref,
  className = "",
}: {
  entries: readonly WikiCategoryNavEntry[];
  activeHref: string;
  className?: string;
}) {
  const t = useTranslations("wikiExplorer");
  const items = entries.map((entry) => ({
    href: entry.href,
    icon: CATEGORY_ICONS[entry.key],
    label: t(`categories.${entry.key}`),
    count: entry.count,
  }));
  return (
    <TabNav
      items={items}
      active={activeHref}
      ariaLabel={t("categoriesNavLabel")}
      className={className}
    />
  );
}
