"use client";
// SPDX-License-Identifier: Apache-2.0
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Flame,
  Gamepad2,
  Grid2X2,
  Hand,
  MessageCircle,
  MonitorPlay,
  Radar,
  ScanLine,
  Sparkles,
  Swords,
  Trophy,
  UserRound,
  Zap,
} from "lucide-react";
import { DEFAULT_DISCORD_INVITE } from "@aphrody/shenron-config/public-urls";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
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
/** `access` comes from the launch configuration read by the page; the wiki catalogue is gatable. */
export function GamesHub({ access = null }: { access?: AccessSnapshot | null } = {}) {
  const { locale } = useLangue();
  const t = dictionaries[locale];
  const [cdnCount, setCdnCount] = useState<number | null>(null);
  const [wasmReadyCount, setWasmReadyCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    const saveData =
      typeof navigator !== "undefined" &&
      "connection" in navigator &&
      Boolean((navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData);

    const warmUrl = (href: string, asType: "script" | "fetch") => {
      if (saveData || typeof document === "undefined") return;
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = asType;
      link.href = href;
      link.crossOrigin = "anonymous";
      document.head.appendChild(link);
    };

    fetch("/api/v1/games/preload?steam=1", { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : fetch("/api/v1/games/cdn/manifest", { signal: ctrl.signal }).then((r) => (r.ok ? r.json() : null))))
      .then((payload: unknown) => {
        if (!active || !payload || typeof payload !== "object") return undefined;
        const p = payload as {
          cdnGames?: Array<{ manifestUrl?: string; files?: number }>;
          games?: unknown[];
          wasmModules?: Array<{ jsUrl?: string | null; wasmUrl?: string; preloadPriority?: string }>;
        };
        const gamesList = Array.isArray(p.cdnGames)
          ? p.cdnGames
          : Array.isArray(p.games)
            ? p.games
            : [];
        if (gamesList.length > 0) setCdnCount(gamesList.length);
        const wasms = Array.isArray(p.wasmModules) ? p.wasmModules : [];
        setWasmReadyCount(wasms.length);
        for (const mod of wasms) {
          if (mod.preloadPriority === "high" && mod.jsUrl) warmUrl(mod.jsUrl, "script");
          if (mod.preloadPriority === "high" && mod.wasmUrl) warmUrl(mod.wasmUrl, "fetch");
        }
        return undefined;
      })
      .catch(() => undefined);
    return () => {
      active = false;
      ctrl.abort();
    };
  }, []);
  return (
    <PageShell rhythm="tight" className={styles.hub}>
      <header className={`${styles.hero} vie-speed`}>
        <div>
          <p className={styles.eyebrow}>
            <Gamepad2 size={18} aria-hidden="true" />
            {t.eyebrow}
          </p>
          <h1>{t.title}</h1>
          <p className={styles.lead}>{t.subtitle}</p>
          <a href="#browser-games" className={styles.primary}>
            {t.choose}
            <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <div className={styles.heroArt} aria-hidden="true">
          <div className={styles.tiles}>
            {[2, 4, 8, 16].map((value) => (
              <span key={value}>{value}</span>
            ))}
          </div>
          <Sparkles size={32} />
        </div>
      </header>
      <nav className={styles.sections} aria-label={t.navigation}>
        <a href="#browser-games">
          {t.browserTitle}
          <span>{String(games.length).padStart(2, "0")}</span>
        </a>
        <a href="#explorers">
          {t.explorersTitle}
          <span>{String(explorers.length).padStart(2, "0")}</span>
        </a>
        <a href="#discord-games">
          {t.discordTitle}
          <MessageCircle size={16} aria-hidden="true" />
        </a>
      </nav>

      <aside className={styles.catalogue}>
        <div>
          <h2>{t.catalogueTitle}</h2>
          <p>{t.catalogueDescription}</p>
          {cdnCount !== null && (
            <p className="mt-1.5 text-xs text-[var(--muted-foreground)] tabular-nums">
              {t.cdnStatus
                .replace("{count}", String(cdnCount))
                .replace("{wasm}", String(wasmReadyCount))}
            </p>
          )}
        </div>
        <ClientGatedWrap access={access} href="/wiki/games" className={styles.textLink}>
          {t.catalogueAction}
          <ArrowRight size={18} aria-hidden="true" />
        </ClientGatedWrap>
      </aside>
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
                  {id === "merge" ? (
                    <div className={styles.miniTiles}>
                      {[2, 4, 8, 16].map((value) => (
                        <span key={value}>{value}</span>
                      ))}
                    </div>
                  ) : (
                    <Icon size={52} strokeWidth={1.5} />
                  )}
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
      <section
        id="discord-games"
        aria-labelledby="discord-heading"
        className={`${styles.section} ${styles.discord}`}
      >
        <div>
          <p className={styles.eyebrow}>
            <MessageCircle size={18} aria-hidden="true" />
            {t.community}
          </p>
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
