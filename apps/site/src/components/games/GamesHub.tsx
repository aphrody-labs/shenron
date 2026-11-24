"use client";
// SPDX-License-Identifier: Apache-2.0
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Flame,
  Gamepad2,
  Grid2X2,
  Hand,
  HardDrive,
  MessageCircle,
  MonitorPlay,
  Radar,
  ScanLine,
  Search,
  Star,
  Swords,
  Trophy,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import {
  assetMirrorUrl,
  DEFAULT_DISCORD_INVITE,
  DEFAULT_PUBLIC_ORIGINS,
  steamStoreUrl,
} from "@aphrody/shenron-config/public-urls";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { assetUrl } from "@/lib/assets";
import { API_ORIGIN, ASSET_ORIGIN } from "@/lib/config";
import type { Game } from "@/lib/db-universe";
import { useLangue } from "@/lib/i18n/client";
import fr from "../../../messages/games-hub/fr.json";
import en from "../../../messages/games-hub/en.json";
import ja from "../../../messages/games-hub/ja.json";
import styles from "./games-hub.module.css";

const dictionaries = { fr, en, ja };

const games = [
  { id: "arena", href: "/games/dragon-pixel/arena", icon: Zap, account: false },
  { id: "merge", href: "/games/2048", icon: Grid2X2, account: false },
  { id: "morpion", href: "/games/tic-tac-toe", icon: Swords, account: true },
  { id: "pfc", href: "/games/rock-paper-scissors", icon: Hand, account: true },
  { id: "bingo", href: "/games/bingo", icon: Radar, account: true },
] as const;

const explorers = [
  { id: "canon", href: "/games/canon", icon: Flame },
  { id: "pixel", href: "/games/dragon-pixel", icon: Gamepad2 },
  { id: "xenoverse", href: "/games/xenoverse-2", icon: ScanLine },
  { id: "bt3", href: "/games/budokai-tenkaichi-3", icon: MonitorPlay },
] as const;

interface WasmModuleEntry {
  id: string;
  title?: string;
  jsUrl?: string | null;
  wasmUrl?: string;
  preloadPriority?: string;
}

interface CdnGameEntry {
  slug: string;
  appId?: number | null;
  title?: string;
  engineFormat?: string;
  files?: number;
  installed?: boolean;
  manifestUrl?: string;
}

interface ApiGameRow {
  id: number;
  slug: string;
  title: string;
  titleJa?: string | null;
  platforms?: string | null;
  releaseDate?: number | null;
  publisher?: string | null;
  developer?: string | null;
  description?: string | null;
  cover?: string | null;
}

type PlatformFilter = "all" | "pc" | "playstation" | "nintendo" | "xbox" | "mobile" | "arcade";

const PLATFORM_FILTERS: ReadonlyArray<{ id: PlatformFilter; label: string; pattern?: RegExp }> = [
  { id: "all", label: "Toutes" },
  { id: "pc", label: "PC", pattern: /\b(pc|windows|steam)\b/i },
  { id: "playstation", label: "PlayStation", pattern: /\b(ps\d|psx|psp|vita|playstation)\b/i },
  {
    id: "nintendo",
    label: "Nintendo",
    pattern: /\b(switch|nes|snes|gba|nds|3ds|wii|gamecube|nintendo)\b/i,
  },
  { id: "xbox", label: "Xbox", pattern: /\bxbox\b/i },
  { id: "mobile", label: "Mobile", pattern: /\b(ios|android|mobile)\b/i },
  { id: "arcade", label: "Arcade", pattern: /\barcade\b/i },
];

const EMPTY_GAMES: Game[] = [];
const EMPTY_RATINGS: Record<string, { average: number; count: number }> = {};

function releaseYear(timestamp: number | null | undefined): number | null {
  if (!timestamp || !Number.isFinite(timestamp)) return null;
  const ms = timestamp < 1e12 ? timestamp * 1000 : timestamp;
  const year = new Date(ms).getUTCFullYear();
  return year >= 1980 && year <= 2100 ? year : null;
}

/**
 * Dragon Ball Games Hub — combines the real Dragon Ball video-games database catalog,
 * live WebGPU/WASM & Steam/CDN game runtime packages, browser games, and native RE explorers.
 */
export function GamesHub({
  access = null,
  initialGames = EMPTY_GAMES,
  initialRatings = EMPTY_RATINGS,
}: {
  access?: AccessSnapshot | null;
  initialGames?: Game[];
  initialRatings?: Record<string, { average: number; count: number }>;
} = {}) {
  const { locale } = useLangue();
  const t = dictionaries[locale];

  const [catalogGames, setCatalogGames] = useState<Game[]>(initialGames);
  const [cdnGames, setCdnGames] = useState<CdnGameEntry[]>([]);
  const [wasmModules, setWasmModules] = useState<WasmModuleEntry[]>([]);
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAllCatalog, setShowAllCatalog] = useState(false);
  const [fallbackCovers, setFallbackCovers] = useState<Set<string>>(() => new Set());
  const [failedCovers, setFailedCovers] = useState<Set<string>>(() => new Set());

  const cdnOrigin = ASSET_ORIGIN === API_ORIGIN ? DEFAULT_PUBLIC_ORIGINS.cdn : ASSET_ORIGIN;

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    const saveData =
      typeof navigator !== "undefined" &&
      "connection" in navigator &&
      Boolean(
        (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData,
      );

    const warmUrl = (href: string, asType: "script" | "fetch") => {
      if (saveData || typeof document === "undefined") return;
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = asType;
      link.href = href;
      link.crossOrigin = "anonymous";
      document.head.appendChild(link);
    };

    // Fetch live WASM modules + Steam/CDN game archives
    fetch("/api/v1/games/preload?steam=1", { signal: ctrl.signal })
      .then((res) =>
        res.ok
          ? res.json()
          : fetch("/api/v1/games/cdn/manifest", { signal: ctrl.signal }).then((r) =>
              r.ok ? r.json() : null,
            ),
      )
      .then((payload: unknown) => {
        if (!active || !payload || typeof payload !== "object") return undefined;
        const p = payload as {
          cdnGames?: CdnGameEntry[];
          games?: CdnGameEntry[];
          wasmModules?: WasmModuleEntry[];
        };
        const list = Array.isArray(p.cdnGames) ? p.cdnGames : Array.isArray(p.games) ? p.games : [];
        if (list.length > 0) setCdnGames(list);
        const wasms = Array.isArray(p.wasmModules) ? p.wasmModules : [];
        if (wasms.length > 0) {
          setWasmModules(wasms);
          for (const mod of wasms) {
            if (mod.preloadPriority === "high" && mod.jsUrl) warmUrl(mod.jsUrl, "script");
            if (mod.preloadPriority === "high" && mod.wasmUrl) warmUrl(mod.wasmUrl, "fetch");
          }
        }
        return undefined;
      })
      .catch(() => undefined);

    // If SSR did not receive the DB games list, hydrate directly from `/api/v1/games`
    if (initialGames.length === 0) {
      fetch("/api/v1/games?limit=100", { signal: ctrl.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload: { items?: ApiGameRow[] } | null) => {
          if (!active || !payload || !Array.isArray(payload.items)) return undefined;
          setCatalogGames(
            payload.items.map((item) => ({
              id: item.id,
              slug: item.slug,
              title: item.title,
              title_ja: item.titleJa ?? null,
              platforms: item.platforms ?? null,
              release_date: item.releaseDate ?? null,
              publisher: item.publisher ?? null,
              developer: item.developer ?? null,
              description: item.description ?? null,
              cover: item.cover ?? null,
              official_url: null,
              media: [],
            })),
          );
          return undefined;
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
      ctrl.abort();
    };
  }, [initialGames.length]);

  const coverUrlFor = (cover: string) => {
    const primary = assetUrl(cover);
    return fallbackCovers.has(cover)
      ? (assetMirrorUrl(primary, cdnOrigin, API_ORIGIN) ?? primary)
      : primary;
  };

  const onCoverError = (cover: string) => {
    if (!fallbackCovers.has(cover) && assetMirrorUrl(assetUrl(cover), cdnOrigin, API_ORIGIN)) {
      setFallbackCovers((prev) => new Set(prev).add(cover));
      return;
    }
    setFailedCovers((prev) => new Set(prev).add(cover));
  };

  const featuredCovers = useMemo(
    () => catalogGames.filter((g) => Boolean(g.cover) && !failedCovers.has(g.cover!)).slice(0, 4),
    [catalogGames, failedCovers],
  );

  const filteredCatalog = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const activePlatform = PLATFORM_FILTERS.find((p) => p.id === platformFilter);
    return catalogGames.filter((game) => {
      if (activePlatform?.pattern && !activePlatform.pattern.test(game.platforms ?? "")) {
        return false;
      }
      if (!needle) return true;
      return (
        game.title.toLowerCase().includes(needle) ||
        (game.developer?.toLowerCase().includes(needle) ?? false) ||
        (game.publisher?.toLowerCase().includes(needle) ?? false) ||
        (game.platforms?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [catalogGames, platformFilter, searchQuery]);

  const visibleCatalog = showAllCatalog ? filteredCatalog : filteredCatalog.slice(0, 12);

  return (
    <PageShell rhythm="tight" className={styles.hub}>
      <header className={`${styles.hero} vie-speed`}>
        <div>
          <h1>{t.title}</h1>
          <p className={styles.lead}>{t.subtitle}</p>
          <div className="flex flex-wrap items-center gap-3">
            <a href="#official-catalogue" className={styles.primary}>
              {catalogGames.length > 0
                ? `${catalogGames.length} jeux officiels`
                : t.catalogueAction}
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            <a
              href="#browser-games"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-background/60 px-4 text-sm font-semibold text-foreground transition-colors hover:border-dbz-orange"
            >
              {t.choose}
            </a>
          </div>
        </div>

        {/* Real Dragon Ball game box art collage (no placeholder blocks) */}
        {featuredCovers.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 max-w-[260px]" aria-hidden="true">
            {featuredCovers.map((game) => (
              <div
                key={game.id}
                className="relative aspect-[3/4] w-[118px] overflow-hidden rounded-lg border border-border bg-background"
              >
                <img
                  src={coverUrlFor(game.cover!)}
                  alt=""
                  loading="eager"
                  onError={() => onCoverError(game.cover!)}
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        )}
      </header>

      <nav className={styles.sections} aria-label={t.navigation}>
        <a href="#official-catalogue">
          Catalogue officiel
          <span>{String(catalogGames.length).padStart(2, "0")}</span>
        </a>
        <a href="#browser-games">
          {t.browserTitle}
          <span>{String(games.length).padStart(2, "0")}</span>
        </a>
        <a href="#explorers">
          {t.explorersTitle}
          <span>{String(explorers.length).padStart(2, "0")}</span>
        </a>
        {(cdnGames.length > 0 || wasmModules.length > 0) && (
          <a href="#native-runtimes">
            WebGPU &amp; Archives
            <span>{String(cdnGames.length + wasmModules.length).padStart(2, "0")}</span>
          </a>
        )}
        <a href="#discord-games">
          {t.discordTitle}
          <MessageCircle size={16} aria-hidden="true" />
        </a>
      </nav>

      {/* Real Official Dragon Ball Games Catalog (60 games from DB + /api/v1/games) */}
      <section
        id="official-catalogue"
        aria-labelledby="official-catalogue-heading"
        className={styles.section}
      >
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="official-catalogue-heading">Catalogue officiel des jeux Dragon Ball</h2>
            <p>
              {catalogGames.length > 0
                ? `${filteredCatalog.length} sur ${catalogGames.length} titres Dragon Ball indexés avec fiches complètes, plateformes et couvertures CDN.`
                : t.catalogueDescription}
            </p>
          </div>
          <ClientGatedWrap access={access} href="/wiki/games" className={styles.textLink}>
            {t.catalogueAction}
            <ArrowRight size={18} aria-hidden="true" />
          </ClientGatedWrap>
        </div>

        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <fieldset
            className="flex flex-wrap items-center gap-1.5 border-0 p-0"
            aria-label="Plateformes"
          >
            {PLATFORM_FILTERS.map((plat) => {
              const active = platformFilter === plat.id;
              return (
                <button
                  key={plat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPlatformFilter(plat.id);
                    setShowAllCatalog(false);
                  }}
                  className={`inline-flex min-h-[44px] items-center rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    active
                      ? "bg-dbz-orange text-black"
                      : "border border-border bg-background text-foreground hover:border-dbz-orange/60"
                  }`}
                >
                  {plat.label}
                </button>
              );
            })}
          </fieldset>

          <div className="relative flex w-full items-center sm:w-72">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 text-muted-foreground"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un jeu, studio, console…"
              aria-label="Rechercher un jeu Dragon Ball"
              className="min-h-[44px] w-full rounded-full border border-border bg-background pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Effacer la recherche"
                onClick={() => setSearchQuery("")}
                className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {visibleCatalog.length > 0 ? (
          <>
            <ul className="grid list-none grid-cols-2 gap-4 p-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {visibleCatalog.map((game) => {
                const year = releaseYear(game.release_date);
                const rating = initialRatings[String(game.id)];
                const hasCover = Boolean(game.cover) && !failedCovers.has(game.cover!);
                return (
                  <li key={game.id} className="min-w-0">
                    <ClientGatedWrap
                      access={access}
                      href={`/wiki/games/${game.slug}`}
                      className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-dbz-orange focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-background">
                        {hasCover ? (
                          <img
                            src={coverUrlFor(game.cover!)}
                            alt={game.title}
                            loading="lazy"
                            onError={() => onCoverError(game.cover!)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-muted-foreground">
                            <Gamepad2 size={32} aria-hidden="true" />
                          </div>
                        )}
                        {year && (
                          <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                            {year}
                          </span>
                        )}
                        {rating && rating.count > 0 && (
                          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded bg-black/80 px-2 py-0.5 text-[11px] font-semibold text-dbz-yellow tabular-nums">
                            <Star size={11} fill="currentColor" aria-hidden="true" />
                            {rating.average.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col gap-1 p-3">
                        <h3 className="line-clamp-2 text-sm font-semibold text-foreground leading-snug">
                          {game.title}
                        </h3>
                        {game.developer && (
                          <p className="truncate text-xs text-muted-foreground">{game.developer}</p>
                        )}
                        {game.platforms && (
                          <p className="mt-auto truncate text-[11px] text-muted-foreground">
                            {game.platforms}
                          </p>
                        )}
                      </div>
                    </ClientGatedWrap>
                  </li>
                );
              })}
            </ul>

            {filteredCatalog.length > 12 && (
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllCatalog((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-dbz-orange"
                >
                  {showAllCatalog
                    ? "Afficher moins"
                    : `Voir les ${filteredCatalog.length} jeux Dragon Ball`}
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Aucun jeu trouvé pour ce filtre.
          </p>
        )}
      </section>

      {/* Live WebGPU/WASM Modules & Steam/CDN Archives */}
      {(wasmModules.length > 0 || cdnGames.length > 0) && (
        <section
          id="native-runtimes"
          aria-labelledby="native-runtimes-heading"
          className={styles.section}
        >
          <div className={styles.sectionHeading}>
            <h2 id="native-runtimes-heading">Modules WebGPU / WASM &amp; Archives CDN</h2>
            <p>
              {t.cdnStatus
                .replace("{count}", String(cdnGames.length))
                .replace("{wasm}", String(wasmModules.length))}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {wasmModules.map((mod) => (
              <article
                key={mod.id}
                className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-dbz-orange">
                  <Cpu size={15} aria-hidden="true" />
                  <span>WebAssembly / WebGPU</span>
                </div>
                <h3 className="text-base font-bold text-foreground">{mod.title ?? mod.id}</h3>
                {mod.wasmUrl && (
                  <p className="truncate font-mono text-xs text-muted-foreground">{mod.wasmUrl}</p>
                )}
                <Link href="/games/dragon-pixel/arena" className={`${styles.cardLink} mt-auto`}>
                  Lancer dans le navigateur
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}

            {cdnGames.map((pkg) => (
              <article
                key={pkg.slug}
                className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <HardDrive size={14} aria-hidden="true" />
                    {pkg.engineFormat ?? "Archive CDN"}
                  </span>
                  {pkg.appId && <span className="font-mono tabular-nums">AppID {pkg.appId}</span>}
                </div>
                <h3 className="text-base font-bold text-foreground">{pkg.title ?? pkg.slug}</h3>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {typeof pkg.files === "number" && pkg.files > 0
                    ? `${pkg.files} fichiers indexés`
                    : pkg.installed
                      ? "Archive installée sur le serveur"
                      : "Manifeste SteamDB synchronisé"}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-1">
                  {pkg.appId && (
                    <a
                      href={steamStoreUrl(pkg.appId)}
                      rel="noopener noreferrer"
                      className={styles.textLink}
                    >
                      Fiche Steam
                      <ArrowRight size={15} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Browser Playable Games */}
      <section id="browser-games" aria-labelledby="browser-heading" className={styles.section}>
        <div className={styles.sectionHeading}>
          <h2 id="browser-heading">{t.browserTitle}</h2>
          <p>{t.browserIntro}</p>
        </div>
        <ul className={styles.grid}>
          {games.map(({ id, href, icon: Icon, account }) => (
            <li key={id}>
              <article className={`${styles.card} vie-glow`}>
                <div className={styles.cardArt} aria-hidden="true">
                  <Icon size={48} strokeWidth={1.6} />
                </div>
                <div className={styles.cardBody}>
                  <p className={styles.category}>{t[id].category}</p>
                  <h3>{t[id].name}</h3>
                  <p className={styles.description}>{t[id].description}</p>
                  <p className={styles.access}>
                    <UserRound size={15} aria-hidden="true" />
                    {account ? t.account : t.noAccount}
                  </p>
                  <Link
                    href={href}
                    className={styles.cardLink}
                    aria-label={`${t.play} — ${t[id].name}`}
                  >
                    {t.play}
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </section>

      {/* Native Reverse-Engineering & Canon Explorers */}
      <section id="explorers" aria-labelledby="explorers-heading" className={styles.section}>
        <div className={styles.sectionHeading}>
          <h2 id="explorers-heading">{t.explorersTitle}</h2>
          <p>{t.explorersIntro}</p>
        </div>
        <ul className={styles.explorerGrid}>
          {explorers.map(({ id, href, icon: Icon }) => (
            <li key={id}>
              <article className={styles.explorer}>
                <Icon className={styles.explorerIcon} size={32} aria-hidden="true" />
                <div>
                  <p className={styles.category}>{t[id].category}</p>
                  <h3>{t[id].name}</h3>
                  <p className={styles.description}>{t[id].description}</p>
                  <Link href={href} className={styles.textLink}>
                    {t[id].action}
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </section>

      {/* Discord Community Games */}
      <section
        id="discord-games"
        aria-labelledby="discord-heading"
        className={`${styles.section} ${styles.discord}`}
      >
        <div>
          <h2 id="discord-heading">{t.discordTitle}</h2>
          <p className={styles.description}>{t.discordIntro}</p>
          <a href={DEFAULT_DISCORD_INVITE} className={styles.primary}>
            {t.join}
            <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <div>
          <h3>{t.hangman}</h3>
          <p className={styles.description}>{t.hangmanDescription}</p>
          <div className={styles.commands}>
            {["/pendu", "/morpion", "/pfc", "/bingo"].map((command) => (
              <code key={command}>{command}</code>
            ))}
          </div>
          <div className={styles.rewards}>
            <Trophy size={20} aria-hidden="true" />
            <div>
              <h3>{t.rewards}</h3>
              <p>{t.rewardsDescription}</p>
              <p>{t.rewardDefaults}</p>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
