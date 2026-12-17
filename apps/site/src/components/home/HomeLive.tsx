"use client";
import { onTablistKeyDown } from "@/lib/tablist-keys";

/**
 * L'état VIVANT du serveur Discord sur l'accueil : statut du bot, membres
 * connectés, chiffres de la communauté, classement et gardiens.
 *
 * Un seul abonnement pour toute la page. `useLiveBotState` sonde l'API et
 * écoute le flux d'événements ; l'appeler dans chaque bloc ouvrirait autant de
 * sondages que de blocs. `HomeLiveProvider` le monte une fois et les blocs —
 * placés librement dans la page serveur — lisent son contexte. Sans
 * fournisseur (test, aperçu), chaque bloc retombe sur un état vide.
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useFormatter } from "next-intl";
import { ExternalLink } from "@aphrody/shenron-ui/external";
import { ChevronBas, ChevronHaut } from "@aphrody/shenron-ui/icones";
import { Avatar } from "@/components/Avatar";
import { useT } from "@/components/T";
import { assetUrl } from "@/lib/assets";
import { DISCORD_INVITE } from "@/lib/config";
import { blockTitle, focusRing, secondaryButton, surface } from "./ui";
import {
  useLiveBotState,
  type BotStats,
  type LiveState,
  type PersonaLive,
  type PresenceState,
  type TopMember,
} from "./useLiveBotState";

const VIDE: LiveState = {
  stats: {
    users: 0,
    totalXp: 0,
    totalZeni: 0,
    achievementsUnlocked: 0,
    shopItems: 0,
    inventoryItems: 0,
  },
  personas: [],
  topMembers: [],
  topMembersAvailable: false,
  presence: { total: 0, online: 0, members: [] },
  onlineCount: 0,
  connected: false,
  events: [],
};

const LiveContext = createContext<LiveState>(VIDE);
export function useHomeLiveState() {
  return useContext(LiveContext);
}

export function HomeLiveProvider({
  stats,
  personas,
  topMembers,
  topMembersAvailable,
  presence,
  children,
}: {
  stats: BotStats;
  personas: PersonaLive[];
  topMembers: TopMember[];
  topMembersAvailable: boolean;
  presence: PresenceState;
  children: ReactNode;
}) {
  const live = useLiveBotState({ stats, personas, topMembers, topMembersAvailable, presence });
  return <LiveContext.Provider value={live}>{children}</LiveContext.Provider>;
}

const STATUS_DOT: Record<string, string> = {
  online: "bg-dbz-green",
  idle: "bg-kinto-ombre",
  dnd: "bg-dbz-red",
};

function Pastille({ on }: { on: boolean }) {
  return (
    <span className="relative inline-flex size-2.5 shrink-0" aria-hidden>
      {on ? (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-dbz-green opacity-65 motion-reduce:hidden" />
      ) : null}
      <span
        className={`relative inline-flex size-2.5 rounded-full ${on ? "bg-dbz-green shadow-[0_0_8px_rgba(34,197,94,0.8)]" : "bg-os/35"}`}
      />
    </span>
  );
}

type HomeAuraId = "ssj" | "ui" | "beerus" | "shenron";

const HOME_AURAS: ReadonlyArray<{ id: HomeAuraId; dot: string; ring: string }> = [
  { id: "ssj", dot: "bg-amber-400", ring: "ring-amber-300" },
  { id: "ui", dot: "bg-sky-400", ring: "ring-sky-300" },
  { id: "beerus", dot: "bg-purple-500", ring: "ring-purple-300" },
  { id: "shenron", dot: "bg-emerald-400", ring: "ring-emerald-300" },
];

const AURA_STORAGE_KEY = "dbfr:home-aura";
const auraListeners = new Set<() => void>();

function readStoredAura(): HomeAuraId | null {
  try {
    const saved = window.localStorage.getItem(AURA_STORAGE_KEY) as HomeAuraId | null;
    return saved && HOME_AURAS.some((a) => a.id === saved) ? saved : null;
  } catch {
    return null;
  }
}

function subscribeAura(callback: () => void): () => void {
  auraListeners.add(callback);
  return () => {
    auraListeners.delete(callback);
  };
}

function setStoredAura(next: HomeAuraId | null): void {
  try {
    if (next) window.localStorage.setItem(AURA_STORAGE_KEY, next);
    else window.localStorage.removeItem(AURA_STORAGE_KEY);
  } catch {
    // Storage unavailable.
  }
  for (const listener of auraListeners) listener();
}

type DockTab = "live" | "pantheon" | "guardians";

/**
 * Dock latéral condensé du serveur Discord :
 * - sur grand écran (`xl:`), fixé discrètement sur le côté droit avec ouverture à la demande ;
 * - regroupe Serveur live, Panthéon (Top membres) et Gardiens IA en 3 onglets compacts ;
 * - sur mobile/tablette, barre compacte sur une ligne qui n'écrase pas le haut de page.
 */
export function HomeLiveDock({
  variant = "all",
  showCommunity = true,
  showPantheon = false,
  showGuardians = false,
}: {
  variant?: "all" | "desktop" | "mobile";
  showCommunity?: boolean;
  showPantheon?: boolean;
  showGuardians?: boolean;
}) {
  const t = useT();
  const format = useFormatter();
  const live = useContext(LiveContext);
  const [open, setOpen] = useState(false);
  const [dockTab, setDockTab] = useState<DockTab>("live");
  const aura = useSyncExternalStore(subscribeAura, readStoredAura, () => null);

  const hasPantheon = showPantheon && live.topMembers.length > 0;
  const hasGuardians = showGuardians && live.personas.length > 0;
  const dockTabs: Array<{ id: DockTab; label: string }> = [
    { id: "live", label: t("accueil.live.tabs.server") },
    ...(hasPantheon ? [{ id: "pantheon" as const, label: t("accueil.live.tabs.pantheon") }] : []),
    ...(hasGuardians
      ? [{ id: "guardians" as const, label: t("accueil.live.tabs.guardians") }]
      : []),
  ];
  const activeTab: DockTab = dockTabs.some((item) => item.id === dockTab) ? dockTab : "live";

  useEffect(() => {
    if (aura) document.documentElement.dataset.homeAura = aura;
    else delete document.documentElement.dataset.homeAura;
    return () => {
      delete document.documentElement.dataset.homeAura;
    };
  }, [aura]);

  const pickAura = (next: HomeAuraId) => {
    setStoredAura(aura === next ? null : next);
  };

  const auraBar = (
    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
      <span className="text-xs font-semibold text-white/65">{t("accueil.aura.label")}</span>
      <div className="flex items-center">
        {HOME_AURAS.map((item) => {
          const active = aura === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              title={t(`accueil.aura.${item.id}`)}
              aria-label={t(`accueil.aura.${item.id}`)}
              onClick={() => pickAura(item.id)}
              className={`grid size-11 cursor-pointer place-items-center rounded-full transition-transform duration-150 hover:scale-110 active:scale-95 motion-reduce:transition-none ${focusRing}`}
            >
              <span
                aria-hidden
                className={`block size-5 rounded-full ${item.dot} ${
                  active
                    ? `ring-2 ring-offset-2 ring-offset-dbz-bg ${item.ring}`
                    : "opacity-80 hover:opacity-100"
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
  const enLigne = live.onlineCount > 0;
  const membres = live.presence.members.slice(0, 5);
  const chiffres = [
    { v: live.stats.users, label: t("home.community.warriors"), tone: "text-amber-300" },
    { v: live.stats.totalXp, label: t("home.community.totalXp"), tone: "text-dbz-orange" },
    { v: live.stats.totalZeni, label: t("home.community.zeni"), tone: "text-dbz-gold" },
    {
      v: live.stats.achievementsUnlocked,
      label: t("home.community.achievements"),
      tone: "text-dbz-green",
    },
  ];

  const expandedBody = (
    <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
      {dockTabs.length > 1 && (
        <div
          role="tablist"
          onKeyDown={onTablistKeyDown}
          aria-label={t("accueil.live.tabs.label")}
          className="grid gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1"
          style={{ gridTemplateColumns: `repeat(${dockTabs.length}, minmax(0, 1fr))` }}
        >
          {dockTabs.map((item) => {
            const selected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setDockTab(item.id)}
                className={`min-h-11 cursor-pointer truncate rounded-lg px-2 text-xs font-extrabold transition-colors ${
                  selected
                    ? "bg-gradient-to-r from-dbz-orange to-dbz-gold text-black shadow-sm"
                    : "text-white/70 hover:bg-white/[0.06] hover:text-white"
                } ${focusRing}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {activeTab === "live" && (
        <>
          <div className="flex items-center justify-between gap-2 text-xs text-os/75">
            <span className="flex items-center gap-2">
              <Pastille on={enLigne} />
              {enLigne ? t("home.botOnline") : t("home.botOffline")}
            </span>
            <span className="flex items-center gap-1.5 text-os/60">
              <Pastille on={live.connected} />
              {live.connected ? t("home.community.liveFeed") : t("home.community.synced")}
            </span>
          </div>

          {membres.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label={t("home.pantheon.onlineNow")}>
              {live.presence.members.slice(0, 10).map((m) => (
                <li key={m.id} className="relative" title={m.username}>
                  <Avatar
                    src={m.avatarUrl}
                    userId={m.id}
                    size={28}
                    alt={m.username}
                    className="border border-white/15"
                  />
                  <span
                    aria-hidden
                    className={`absolute -bottom-0.5 -right-0.5 size-2 rounded-full border border-dbz-bg ${STATUS_DOT[m.status] ?? "bg-os/35"}`}
                  />
                </li>
              ))}
            </ul>
          )}

          {showCommunity && (
            <dl className="grid grid-cols-2 gap-2">
              {chiffres.map((c) => (
                <div
                  key={c.label}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2"
                >
                  <dt className="truncate text-[0.6875rem] text-os/65">{c.label}</dt>
                  <dd className={`mt-0.5 text-sm font-extrabold tabular-nums ${c.tone}`}>
                    {format.number(c.v)}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {live.events.length > 0 && (
            <ul className="space-y-1 border-t border-white/10 pt-2" aria-live="polite">
              {live.events.slice(0, 2).map((ev) => (
                <li key={ev.key} className="truncate text-xs text-os/70">
                  {ev.label}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {activeTab === "pantheon" && hasPantheon && (
        <div className="space-y-2">
          <ol className="space-y-1.5">
            {live.topMembers.slice(0, 5).map((m) => {
              const badge =
                m.rank === 1
                  ? "bg-amber-300 text-black"
                  : m.rank === 2
                    ? "bg-slate-200 text-slate-900"
                    : m.rank === 3
                      ? "bg-orange-400 text-black"
                      : "bg-white/10 text-white/75";
              return (
                <li
                  key={m.discordId}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5"
                >
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded text-[0.6875rem] font-extrabold tabular-nums ${badge}`}
                  >
                    {m.rank}
                  </span>
                  <Avatar
                    src={m.avatarUrl}
                    userId={m.discordId}
                    size={24}
                    className="border border-white/15"
                  />
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-white">
                    {m.username ?? t("home.pantheon.anonymous")}
                  </span>
                  <span className="shrink-0 text-[0.6875rem] font-bold tabular-nums text-amber-200">
                    {t("home.pantheon.xp", { value: format.number(m.xp) })}
                  </span>
                </li>
              );
            })}
          </ol>
          <Link
            href="/leaderboard"
            className={`inline-flex min-h-8 w-full items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-xs font-bold text-dbz-gold transition-colors hover:border-dbz-gold/60 hover:bg-white/[0.08] ${focusRing}`}
          >
            {t("home.pantheon.allRanking")}
          </Link>
        </div>
      )}

      {activeTab === "guardians" && hasGuardians && (
        <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
          {live.personas.map((p) => {
            const key = guardianKey(p.name);
            return (
              <li
                key={p.id}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5"
              >
                <span className="relative shrink-0">
                  <Avatar
                    src={assetUrl(p.avatarUrl ?? p.avatar ?? "") || null}
                    size={26}
                    className="border border-white/15"
                  />
                  <span
                    aria-hidden
                    className={`absolute -bottom-0.5 -right-0.5 size-2 rounded-full border border-dbz-bg ${p.online ? "bg-dbz-green" : "bg-os/35"}`}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold text-white">{p.name}</span>
                  <span className="block truncate text-[0.6875rem] text-white/60">
                    {t(key ? `home.guardians.${key}.role` : "home.guardians.defaultRole")}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <ExternalLink
        href={DISCORD_INVITE}
        className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-4 text-xs font-extrabold text-black shadow-[0_4px_16px_-4px_rgba(254,134,72,0.5)] transition-[transform,filter] duration-150 hover:brightness-110 active:scale-[0.97] motion-reduce:transition-none ${focusRing}`}
      >
        {t("home.joinServer")}
      </ExternalLink>
    </div>
  );

  return (
    <>
      {/* Desktop right-side floating dock */}
      {variant !== "mobile" && (
        <aside
          id="community"
          aria-label={t("accueil.live.title")}
          className="fixed right-4 top-24 z-30 hidden w-72 flex-col xl:flex"
        >
          <div className="rounded-2xl border border-dbz-green/35 bg-dbz-bg/85 p-3 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.75),0_0_24px_-12px_rgba(34,197,94,0.35)] backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={open}
                aria-label={open ? t("accueil.live.closePanel") : t("accueil.live.openPanel")}
                onClick={() => setOpen((v) => !v)}
                className={`flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left ${focusRing} rounded-lg`}
              >
                <Pastille on={enLigne || live.presence.online > 0} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-extrabold tracking-wide text-white">
                    {t("accueil.live.title")}
                  </span>
                  <span className="block whitespace-nowrap text-xs font-semibold tabular-nums text-dbz-green">
                    {t("home.pantheon.onlinePill", { count: live.presence.online })}
                  </span>
                </span>
                {membres.length > 0 && (
                  <span className="flex -space-x-2" aria-hidden>
                    {membres.slice(0, 3).map((m) => (
                      <Avatar
                        key={m.id}
                        src={m.avatarUrl}
                        userId={m.id}
                        size={24}
                        alt=""
                        className="border-2 border-dbz-bg"
                      />
                    ))}
                  </span>
                )}
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.05] text-white/80">
                  {open ? <ChevronHaut size={14} /> : <ChevronBas size={14} />}
                </span>
              </button>
            </div>
            {open && expandedBody}
            {auraBar}
          </div>
        </aside>
      )}

      {/* Mobile / tablet compact community strip (rendered below Hero so video & CTA stay above the fold) */}
      {variant !== "desktop" && (
        <div className="mx-auto w-full max-w-[var(--shell-max,80rem)] px-[var(--shell-pad,1rem)] py-3 xl:hidden">
          <div className="rounded-2xl border border-dbz-green/30 bg-dbz-card/90 px-3.5 py-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                aria-expanded={open}
                aria-label={open ? t("accueil.live.closePanel") : t("accueil.live.openPanel")}
                onClick={() => setOpen((v) => !v)}
                className={`flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left ${focusRing} rounded-lg`}
              >
                <Pastille on={enLigne || live.presence.online > 0} />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">
                  {t("accueil.live.title")}
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-full border border-dbz-green/35 bg-dbz-green/15 px-2.5 py-1 text-xs font-bold tabular-nums text-dbz-green">
                  {t("home.pantheon.onlinePill", { count: live.presence.online })}
                </span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.05] text-white/80">
                  {open ? <ChevronHaut size={15} /> : <ChevronBas size={15} />}
                </span>
              </button>
              {!open && (
                <ExternalLink
                  href={DISCORD_INVITE}
                  className={`inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-4 text-xs font-extrabold text-black ${focusRing}`}
                >
                  {t("home.joinServer")}
                </ExternalLink>
              )}
            </div>
            {open && expandedBody}
            {auraBar}
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Le serveur en direct : bot, connectés, chiffres, activité. Il tient le haut
 * de la colonne d'appui sur grand écran ; sur téléphone il vient après le
 * contenu principal.
 */
export function HomeLivePanel({
  showCommunity = true,
  className = "",
}: {
  /** Section « communauté » activée dans `/admin/home`. */
  showCommunity?: boolean;
  className?: string;
}) {
  const t = useT();
  const format = useFormatter();
  const live = useContext(LiveContext);
  const enLigne = live.onlineCount > 0;
  const chiffres = [
    { v: live.stats.users, label: t("home.community.warriors") },
    { v: live.stats.totalXp, label: t("home.community.totalXp") },
    { v: live.stats.totalZeni, label: t("home.community.zeni") },
    { v: live.stats.achievementsUnlocked, label: t("home.community.achievements") },
  ];
  const membres = live.presence.members.slice(0, 12);

  return (
    <section
      id="community"
      aria-labelledby="accueil-direct-titre"
      className={`${surface} flex scroll-mt-24 flex-col p-4 sm:p-5 ${className}`}
    >
      <h2 id="accueil-direct-titre" className={blockTitle}>
        {t("accueil.live.title")}
      </h2>
      <p className="mt-2 flex items-center gap-2 text-sm text-os/85">
        <Pastille on={enLigne} />
        {enLigne ? t("home.botOnline") : t("home.botOffline")}
      </p>
      <p className="mt-1 flex items-center gap-2 text-sm text-os/70">
        <Pastille on={live.connected} />
        {live.connected ? t("home.community.liveFeed") : t("home.community.synced")}
      </p>

      <div className="mt-4">
        <p className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold text-os">{t("home.pantheon.onlineNow")}</span>
          <span className="tabular-nums text-os/70">
            {live.presence.online}
            {live.presence.total > 0 ? ` / ${format.number(live.presence.total)}` : ""}
          </span>
        </p>
        {membres.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t("home.pantheon.onlineNow")}>
            {membres.map((m) => (
              <li key={m.id} className="relative" title={m.username}>
                <Avatar
                  src={m.avatarUrl}
                  userId={m.id}
                  size={32}
                  alt={m.username}
                  className="border border-os/12"
                />
                <span
                  aria-hidden
                  className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-dbz-bg ${STATUS_DOT[m.status] ?? "bg-os/35"}`}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-os/65">
            {live.presence.online > 0
              ? t("home.pantheon.onlineCount", { count: live.presence.online })
              : t("home.pantheon.noneOnline")}
          </p>
        )}
      </div>

      {showCommunity && (
        <dl className="mt-4 divide-y divide-os/10 border-t border-os/10">
          {chiffres.map((c) => (
            <div key={c.label} className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <dt className="text-os/70">{c.label}</dt>
              <dd className="tabular-nums font-semibold text-os">{format.number(c.v)}</dd>
            </div>
          ))}
        </dl>
      )}

      {live.events.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-os/10 pt-3" aria-live="polite">
          {live.events.slice(0, 3).map((ev) => (
            <li key={ev.key} className="truncate text-sm text-os/70">
              {ev.label}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto pt-4">
        <ExternalLink href={DISCORD_INVITE} className={`${secondaryButton} w-full`}>
          {t("home.joinServer")}
        </ExternalLink>
      </div>
    </section>
  );
}

/** Le classement des membres (section « panthéon »). */
export function HomePantheon({
  title,
  limit = 8,
  className = "",
}: {
  /** Title from `/admin/home`; empty, the dictionary label is used. */
  title: string;
  limit?: number;
  className?: string;
}) {
  const t = useT();
  const format = useFormatter();
  const { topMembers, topMembersAvailable } = useContext(LiveContext);
  return (
    <section
      id="pantheon"
      aria-labelledby="accueil-pantheon-titre"
      className={`${surface} scroll-mt-24 p-4 sm:p-5 ${className}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="accueil-pantheon-titre" className={blockTitle}>
          {title || t("profile.leaderboard")}
        </h2>
        <Link
          href="/leaderboard"
          className={`cursor-pointer inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-dbz-orange transition-[color,scale] duration-150 hover:text-gi-clair active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${focusRing}`}
        >
          {t("home.pantheon.allRanking")}
        </Link>
      </div>
      {!topMembersAvailable ? (
        <p className="mt-2 text-sm text-os/65">{t("home.pantheon.unavailable")}</p>
      ) : topMembers.length === 0 ? (
        <p className="mt-2 text-sm text-os/65">{t("home.pantheon.empty")}</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {topMembers.slice(0, limit).map((m) => {
            const rankStyle =
              m.rank === 1
                ? "border-amber-300/70 bg-gradient-to-r from-amber-300 to-yellow-400 text-black shadow-[0_0_12px_rgba(251,191,36,0.45)]"
                : m.rank === 2
                  ? "border-slate-300/70 bg-gradient-to-r from-slate-200 to-slate-300 text-slate-900"
                  : m.rank === 3
                    ? "border-orange-400/70 bg-gradient-to-r from-orange-400 to-amber-500 text-black"
                    : "border-white/10 bg-white/[0.04] text-os/65";
            return (
              <li
                key={m.discordId}
                className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-1.5 transition-colors ${
                  m.rank === 1
                    ? "border-amber-400/35 bg-amber-400/[0.08]"
                    : m.rank <= 3
                      ? "border-white/12 bg-white/[0.03]"
                      : "border-transparent hover:border-white/10 hover:bg-white/[0.03]"
                }`}
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-lg border text-xs font-extrabold tabular-nums ${rankStyle}`}
                >
                  {m.rank}
                </span>
                <Avatar
                  src={m.avatarUrl}
                  userId={m.discordId}
                  size={34}
                  className="border border-white/15"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-os">
                    {m.username ?? t("home.pantheon.anonymous")}
                  </span>
                  <span className="block text-xs text-os/65">
                    {t("home.pantheon.level", { level: m.level })}
                  </span>
                </span>
                <span className="shrink-0 rounded-full border border-dbz-orange/25 bg-dbz-orange/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-amber-200">
                  {t("home.pantheon.xp", { value: format.number(m.xp) })}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

const GUARDIAN_KEYS: Array<[match: string, key: string]> = [
  ["shenron", "shenron"],
  ["beerus", "beerus"],
  ["whis", "whis"],
  ["grand prêtre", "grandPretre"],
  ["enma", "enma"],
  ["kaïo", "kaio"],
  ["kaio", "kaio"],
];

function guardianKey(name: string): string | null {
  const n = name.toLowerCase();
  return GUARDIAN_KEYS.find(([m]) => n.includes(m))?.[1] ?? null;
}

/** Les gardiens : les personas du bot, leur rôle et leur présence. */
export function HomeGuardians({ title, className = "" }: { title: string; className?: string }) {
  const t = useT();
  const { personas } = useContext(LiveContext);
  if (personas.length === 0) return null;
  return (
    <section
      id="guardians"
      aria-labelledby="accueil-gardiens-titre"
      className={`scroll-mt-24 ${className}`}
    >
      <h2 id="accueil-gardiens-titre" className={`mb-3 ${blockTitle}`}>
        {title}
      </h2>
      <ul className={`${surface} divide-y divide-os/10`}>
        {personas.map((p) => {
          const key = guardianKey(p.name);
          return (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="relative shrink-0">
                <Avatar
                  src={assetUrl(p.avatarUrl ?? p.avatar ?? "") || null}
                  size={36}
                  className="border border-os/12"
                />
                <span
                  aria-hidden
                  className={`absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-dbz-bg ${p.online ? "bg-dbz-green" : "bg-os/35"}`}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-os">{p.name}</span>
                <span className="block truncate text-xs text-os/65">
                  {t(key ? `home.guardians.${key}.role` : "home.guardians.defaultRole")}
                </span>
              </span>
              <span className="shrink-0 text-xs text-os/70">
                {p.online ? t("home.guardians.online") : t("home.guardians.offline")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
