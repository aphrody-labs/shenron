/* oxlint-disable react/set-state-in-effect -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * Branchement du site sur la coque `@aphrody/shenron-ui/navigation/AppShell` : routeur Next (liens
 * préchargés à l'intention), langue, compte, palette ⌘K et application de bureau.
 *
 * Ce que le serveur ne peut pas savoir sans perdre le cache CDN se décide ici, après
 * l'hydratation : l'espace membre n'apparaît qu'une fois connecté, l'entrée « Bureau »
 * (`/desktop`) seulement dans la fenêtre Tauri. Aucune entrée d'administration : l'admin a
 * sa propre navigation (`AdminSidebar`), qui remplace celle-ci sous `/admin`.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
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
  Scouter,
  Tv,
} from "@aphrody/shenron-ui/icones";
import { KintoUn } from "@aphrody/shenron-ui/toriyama/KintoUn";
import { isTauri } from "@aphrody/shenron-ui/studio/tauri-bridge";
import { CommandMenu } from "@/components/CommandMenu";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NavAuth } from "@/components/NavAuth";
import { SITE_URL } from "@/lib/config";
import { useLangue, useRubrique } from "@/lib/i18n/client";
import { MOBILE_PRIMARY_DESTINATIONS } from "@/lib/site-menu";
import type { Journey } from "@/lib/site-map";
import type { ShellJourney } from "@/lib/shell-nav";
import { useMe } from "@/lib/use-me";
import { EpisodeThemeSwitcher } from "@/components/episodes/EpisodeThemeSwitcher";
import { PwaControls } from "@/components/PwaProvider";
import { TvTopAppBar } from "@/components/tv/TvTopAppBar";

const subscribeHost = () => () => {};
const readIsTvHost = () =>
  typeof window !== "undefined" &&
  (window.location.hostname === "tv.dragonballfr.com" ||
    window.location.hostname.startsWith("tv."));
const serverFalse = () => false;

export type { ShellJourney };

const JOURNEY_ICONS: Partial<Record<Journey, ReactNode>> = {
  decouvrir: <Maison size={18} />,
  encyclopedie: <DragonRadar size={18} />,
  oeuvres: <Tv size={18} />,
  archives: <PlancheManga size={18} />,
  communaute: <Kame size={18} />,
  participer: <Crayon size={18} />,
  espace: <CapsuleCorp size={18} />,
};

const TAB_ICONS: Record<string, { icon: ReactNode; activeIcon?: ReactNode }> = {
  "/": { icon: <Maison size={22} />, activeIcon: <MaisonPleine size={22} /> },
  "/desktop": { icon: <Scouter size={22} /> },
  "/wiki": { icon: <DragonRadar size={22} /> },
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
  const isTvHost = useSyncExternalStore(subscribeHost, readIsTvHost, serverFalse);
  const resolvedHref = useMemo(() => {
    if (!isTvHost) return href;
    if (href.startsWith("http://") || href.startsWith("https://")) {
      if (href === "https://tv.dragonballfr.com" || href === "https://tv.dragonballfr.com/") {
        return "/";
      }
      if (href.startsWith("https://tv.dragonballfr.com/")) {
        return href.slice("https://tv.dragonballfr.com".length) || "/";
      }
      return href;
    }
    if (href === "/tv" || href === "/tv/") return "/";
    if (href.startsWith("/tv/")) return href.slice("/tv".length);
    if (href.startsWith("/")) return `${SITE_URL}${href}`;
    return href;
  }, [href, isTvHost]);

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
  const rubrique = useRubrique();
  const [desktop, setDesktop] = useState(false);
  const [armed, setArmed] = useState(false);
  const [tvCommandOpen, setTvCommandOpen] = useState(false);
  const isTvHost = useSyncExternalStore(subscribeHost, readIsTvHost, serverFalse);
  const isTvSurface = isTvHost || pathname === "/tv" || pathname.startsWith("/tv/");

  useEffect(() => setDesktop(isTauri()), []);

  useEffect(() => {
    if (!isTvSurface) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setArmed(true);
        setTvCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTvSurface]);

  const labels = useMemo<ShellLabels>(
    () => ({
      sidebar: dico.shell.sidebar,
      collapseSidebar: dico.shell.collapseSidebar,
      expandSidebar: dico.shell.expandSidebar,
      primaryNav: dico.shell.primaryNav,
      more: dico.shell.more,
      moreTitle: dico.shell.moreTitle,
      close: dico.shell.close,
      search: dico.shell.search,
      breadcrumb: dico.shell.breadcrumb,
      back: dico.shell.back,
      home: dico.shell.home,
      windowMinimize: dico.shell.windowMinimize,
      windowMaximize: dico.shell.windowMaximize,
      windowRestore: dico.shell.windowRestore,
      windowClose: dico.shell.windowClose,
    }),
    [dico],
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
      items: journey.items.filter((item) => !item.member || me?.authenticated).map(translate),
    }));
    if (desktop) {
      const discover = out.find((section) => section.id === "decouvrir");
      const desktopHome: ShellNavItem = {
        href: "/desktop",
        label: dico.shell.desktop,
        description: dico.shell.desktopHint,
      };
      if (discover) discover.items = [desktopHome, ...discover.items];
      else
        out.unshift({
          id: "decouvrir",
          label: dico.shell.desktop,
          items: [desktopHome],
        });
    }
    return out.filter((section) => section.items.length > 0);
  }, [journeys, me, dico, rubrique, desktop]);

  const tabs = useMemo<ShellNavItem[]>(
    () =>
      MOBILE_PRIMARY_DESTINATIONS.map((destination) => {
        const href = desktop && destination.href === "/" ? "/desktop" : destination.href;
        const label =
          href === "/desktop"
            ? dico.shell.desktop
            : rubrique(href, { label: destination.label }).label;
        return Object.assign({ href, label }, TAB_ICONS[href]);
      }),
    [desktop, dico, rubrique],
  );

  const effectivePathname = isTvHost
    ? pathname === "/"
      ? "https://tv.dragonballfr.com"
      : pathname
    : pathname;

  if (isTvSurface) {
    return (
      <div className="flex min-h-screen flex-col">
        <TvTopAppBar
          pathname={pathname}
          onSearchIntent={() => setArmed(true)}
          onOpenSearch={() => {
            setArmed(true);
            setTvCommandOpen(true);
          }}
        />
        <main id="contenu" className="flex-1 pb-16 md:pb-0">
          {children}
        </main>
        <CommandMenu open={tvCommandOpen} onOpenChange={setTvCommandOpen} armed={armed} />
      </div>
    );
  }

  return (
    <AppShell
      pathname={effectivePathname}
      siteStyle
      brand={{
        href: desktop ? "/desktop" : isTvHost ? SITE_URL : "/",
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
          <EpisodeThemeSwitcher compact />
          <LanguageSwitcher variant="compact" />
          <PwaControls variant="icon" />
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
        <>
          <NavAuth variant="sheet" />
          <PwaControls />
        </>
      }
      footer={footer}
      onCommandIntent={() => setArmed(true)}
      renderCommand={({ open, onOpenChange }) => (
        <CommandMenu open={open} onOpenChange={onOpenChange} armed={armed} />
      )}
    >
      {children}
    </AppShell>
  );
}
