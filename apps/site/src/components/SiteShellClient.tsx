/* oxlint-disable react/set-state-in-effect -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * Branchement du site sur la coque `@aphrody/shenron-ui/navigation/AppShell` : routeur Next (liens
 * préchargés à l'intention), langue, compte et palette ⌘K.
 *
 * Ce que le serveur ne peut pas savoir sans perdre le cache CDN se décide ici, après
 * l'hydratation : l'espace membre n'apparaît qu'une fois connecté. Aucune entrée
 * d'administration : l'admin a sa propre navigation (`AdminSidebar`), qui remplace celle-ci sous `/admin`.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  AppShell,
  type ShellLabels,
  type ShellLinkProps,
  type ShellNavItem,
  type ShellNavSection,
} from "@aphrody/shenron-ui/navigation/AppShell";
import {
  CapsuleCorp,
  Crayon,
  DragonRadar,
  Film,
  Kame,
  Maison,
  MaisonPleine,
  PlancheManga,
  Tv,
} from "@aphrody/shenron-ui/icones";
import { KintoUn } from "@aphrody/shenron-ui/toriyama/KintoUn";
import { CommandMenu } from "@/components/CommandMenu";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NavAuth } from "@/components/NavAuth";
import { isMediaHostname } from "@/lib/tv";
import { SITE_URL, TV_URL } from "@/lib/config";
import { useLangue, useRubrique } from "@/lib/i18n/client";
import { MOBILE_PRIMARY_DESTINATIONS } from "@/lib/site-menu";
import type { Journey } from "@/lib/site-map";

/** Letter of the sidebar toggle shortcut (Ctrl+B, handled by AppShell). */
const SIDEBAR_TOGGLE_KEY = "B";
import type { ShellJourney } from "@/lib/shell-nav";
import { useMe } from "@/lib/use-me";
import { EpisodeThemeSwitcher } from "@/components/episodes/EpisodeThemeSwitcher";
import { ArcAmbienceControls } from "@/components/ArcAmbienceControls";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { PwaControls } from "@/components/PwaProvider";

const subscribeHost = () => () => {};
const MEDIA_ORIGIN = TV_URL.replace(/\/+$/, "");
const readIsMediaHost = () =>
  typeof window !== "undefined" && isMediaHostname(window.location.hostname);
const serverFalse = () => false;

export type { ShellJourney };

const JOURNEY_ICONS: Partial<Record<Journey, ReactNode>> = {
  decouvrir: <Maison size={18} />,
  encyclopedie: <DragonRadar size={18} />,
  oeuvres: <Tv size={18} />,
  jeux: <Kame size={18} />,
  archives: <PlancheManga size={18} />,
  communaute: <Kame size={18} />,
  participer: <Crayon size={18} />,
  espace: <CapsuleCorp size={18} />,
};

const TAB_ICONS: Record<string, { icon: ReactNode; activeIcon?: ReactNode }> = {
  "/": { icon: <Maison size={22} />, activeIcon: <MaisonPleine size={22} /> },
  "/wiki": { icon: <DragonRadar size={22} /> },
  "https://dbmedia.fun": { icon: <Tv size={22} /> },
  "https://dbmedia.fun/manga": { icon: <PlancheManga size={22} /> },
  "https://tv.dragonballfr.com": { icon: <Tv size={22} /> },
  "/wiki/manga": { icon: <PlancheManga size={22} /> },
  "/wiki/episodes": { icon: <Tv size={22} /> },
  "/wiki/movies": { icon: <Film size={22} /> },
};

/**
 * Lien de navigation : pas de préchargement à l'affichage (la barre latérale porte plusieurs
 * dizaines de liens, autant de requêtes à chaque page), mais dès l'intention — survol, focus
 * clavier ou toucher —, ce qui laisse ~100 ms d'avance au clic.
 */
function NavLink({ href, children, ...rest }: ShellLinkProps) {
  const router = useRouter();
  const isMediaHost = useSyncExternalStore(subscribeHost, readIsMediaHost, serverFalse);
  const resolvedHref = useMemo(() => {
    if (!isMediaHost) return href;
    if (href.startsWith("http://") || href.startsWith("https://")) {
      for (const origin of [MEDIA_ORIGIN, "https://dbmedia.fun", "https://tv.dragonballfr.com"]) {
        if (href === origin || href === `${origin}/`) return "/";
        if (href.startsWith(`${origin}/`)) return href.slice(origin.length) || "/";
      }
      return href;
    }
    if (href === "/tv" || href === "/tv/") return "/";
    if (href.startsWith("/tv/")) return href.slice("/tv".length);
    if (href === "/wiki/manga" || href === "/wiki/manga/") return "/manga";
    if (href.startsWith("/wiki/manga/") && !href.startsWith("/wiki/manga/interviews")) {
      return `/manga/${href.slice("/wiki/manga/".length)}`;
    }
    if (href === "/wiki/databooks" || href === "/wiki/databooks/") return "/databooks";
    if (href.startsWith("/wiki/databooks/")) {
      return `/databooks/${href.slice("/wiki/databooks/".length)}`;
    }
    if (href === "/wiki/gifs" || href === "/wiki/gifs/") return "/gifs";
    if (href === "/wiki/music" || href === "/wiki/music/") return "/music";
    if (href.startsWith("/publications/") || href === "/lens" || href === "/assets" || href === "/catalog") {
      return href;
    }
    if (href.startsWith("/")) return `${SITE_URL}${href}`;
    return href;
  }, [href, isMediaHost]);

  const isExternal = resolvedHref.startsWith("http://") || resolvedHref.startsWith("https://");
  const prefetch = useCallback(() => {
    if (resolvedHref.startsWith("/")) router.prefetch(resolvedHref);
  }, [router, resolvedHref]);
  if (isExternal) {
    return (
      <a href={resolvedHref} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link
      href={resolvedHref}
      prefetch={false}
      onPointerEnter={prefetch}
      onFocus={prefetch}
      onTouchStart={prefetch}
      {...rest}
    >
      {children}
    </Link>
  );
}

export function SiteShellClient({
  journeys,
  footer,
  children,
}: {
  journeys: readonly ShellJourney[];
  footer?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const me = useMe();
  const { dico } = useLangue();
  const tk = useTranslations("kit");
  const rubrique = useRubrique();
  const [armed, setArmed] = useState(false);
  const isMediaHost = useSyncExternalStore(subscribeHost, readIsMediaHost, serverFalse);

  const labels = useMemo<ShellLabels>(
    () => ({
      sidebar: dico.shell.sidebar,
      collapseSidebar: dico.shell.collapseSidebar,
      expandSidebar: dico.shell.expandSidebar,
      collapseSidebarTitle: tk("withShortcut", {
        label: dico.shell.collapseSidebar,
        key: `${tk("keys.ctrl")}+${SIDEBAR_TOGGLE_KEY}`,
      }),
      expandSidebarTitle: tk("withShortcut", {
        label: dico.shell.expandSidebar,
        key: `${tk("keys.ctrl")}+${SIDEBAR_TOGGLE_KEY}`,
      }),
      primaryNav: dico.shell.primaryNav,
      more: dico.shell.more,
      moreTitle: dico.shell.moreTitle,
      close: dico.shell.close,
      search: dico.shell.search,
      breadcrumb: dico.shell.breadcrumb,
      back: dico.shell.back,
      home: dico.shell.home,
    }),
    [dico, tk],
  );

  const sections = useMemo<ShellNavSection[]>(() => {
    const translate = (item: { href: string; label: string; description?: string }) => {
      const t = rubrique(item.href, { label: item.label, note: item.description });
      return { href: item.href, label: t.label, description: t.note };
    };
    const out: ShellNavSection[] = journeys.map((journey) => ({
      id: journey.key,
      label: dico.shell.journeys[journey.key as keyof typeof dico.shell.journeys] ?? journey.label,
      icon: JOURNEY_ICONS[journey.key],
      items: journey.items
        .filter((item) => (!item.member || me?.authenticated) && (!item.staff || me?.isAdmin))
        .map(translate),
    }));
    return out.filter((section) => section.items.length > 0);
  }, [journeys, me, dico, rubrique]);

  const tabs = useMemo<ShellNavItem[]>(
    () =>
      MOBILE_PRIMARY_DESTINATIONS.map((destination) => {
        const href = destination.href;
        const label = rubrique(href, { label: destination.label }).label;
        return Object.assign({ href, label }, TAB_ICONS[href]);
      }),
    [rubrique],
  );

  const effectivePathname = isMediaHost
    ? pathname === "/"
      ? MEDIA_ORIGIN
      : `${MEDIA_ORIGIN}${pathname}`
    : pathname;

  return (
    <AppShell
      pathname={effectivePathname}
      siteStyle
      brand={{
        href: isMediaHost ? SITE_URL : "/",
        label: dico.shell.brandLabel,
        mark: <KintoUn hauteur={22} decorative />,
        // DRAGONBALL.FR logo (`packages/ui/assets/brand`); the link carries the accessible name.
        name: (
          <img
            src="/brand/dragonballfr-logo.svg"
            alt=""
            width={118}
            height={30}
            className="block h-[30px] w-auto"
          />
        ),
      }}
      sections={sections}
      tabs={tabs}
      labels={labels}
      linkComponent={NavLink}
      actions={
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <EpisodeThemeSwitcher compact />
            <ArcAmbienceControls variant="popover" />
          </span>
          <LanguageSwitcher variant="compact" />
          <span className="hidden sm:inline-flex">
            <PwaControls variant="icon" />
          </span>
        </div>
      }
      account={
        <>
          <NavAuth variant="sidebar" />
          <PwaControls />
        </>
      }
      mobileAccount={<NavAuth variant="compact" />}
      desktopAccount={<NavAuth variant="compact" />}
      sheetFooter={
        <div className="space-y-3">
          <EpisodeThemeSwitcher />
          <ArcAmbienceControls variant="sheet" />
          <NavAuth variant="sheet" />
          <PwaControls />
        </div>
      }
      footer={footer}
      onCommandIntent={() => setArmed(true)}
      renderCommand={({ open, onOpenChange }) => (
        <CommandMenu open={open} onOpenChange={onOpenChange} armed={armed} />
      )}
    >
      {children}
      <ScrollToTopButton />
    </AppShell>
  );
}
