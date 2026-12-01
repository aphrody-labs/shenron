"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Bibliotheque, Crayon, PlancheManga, Scan } from "@aphrody/shenron-ui/icones";
import { TabNav } from "@/components/kit/TabNav";
import { useT } from "@/components/T";
import { useMe } from "@/lib/use-me";
import { WORKSHOP_TABS, libraryTabFor, workshopTabFor, type LibraryTab } from "@/lib/library";

const LIBRARY_ICONS: Record<string, ReactNode> = {
  "/wiki/manga": <PlancheManga size={16} />,
  "/wiki/databooks": <Bibliotheque size={16} />,
  "/workshop": <Scan size={16} />,
  "/studio": <Crayon size={16} />,
};

/**
 * Vue des onglets de la Bibliothèque. Îlot client : `TabNav` attend des chaînes traduites
 * et l'onglet courant se lit dans l'URL, ce qui garde cacheables les pages qui l'incluent.
 */
export function LibraryTabs({
  tabs,
  className,
}: {
  tabs: readonly LibraryTab[];
  className?: string;
}) {
  const t = useT();
  const pathname = usePathname() ?? "/";
  return (
    <TabNav
      ariaLabel={t("library.label")}
      active={libraryTabFor(pathname) ?? ""}
      className={className}
      items={tabs.map((tab) => ({
        href: tab.href,
        icon: LIBRARY_ICONS[tab.href],
        label: t(tab.labelKey),
      }))}
    />
  );
}

/**
 * Sous-onglets de l'atelier. Les outils staff (transcription, traduction) n'apparaissent
 * qu'au staff, d'après `/api/me` ; le proxy et `requireAdmin()` arbitrent l'accès réel.
 */
export function WorkshopNav({ className = "mb-6" }: { className?: string }) {
  const t = useT();
  const me = useMe();
  const pathname = usePathname() ?? "/workshop";
  const tabs = WORKSHOP_TABS.filter((tab) => !tab.staff || me?.isAdmin);
  if (tabs.length < 2) return null;
  return (
    <TabNav
      ariaLabel={t("library.workshop.label")}
      active={workshopTabFor(pathname)}
      className={className}
      items={tabs.map((tab) => ({
        href: tab.href,
        icon: LIBRARY_ICONS[tab.href],
        label: t(tab.labelKey),
      }))}
    />
  );
}
