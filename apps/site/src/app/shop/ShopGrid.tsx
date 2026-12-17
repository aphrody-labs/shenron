"use client";

/**
 * Boutique Capsule Corp — Daily Rotating Dragon Ball Store.
 *
 * - Every item in the store has a strict Zeni price (`>= 500 Ƶ`, zero freebies).
 * - Deterministic UTC daily rotation draws 3 high-prestige Featured Spotlight items
 *   plus a rarity-weighted rotating selection across Titles, Quotes, Badges, Colors,
 *   Banners, Cards, and Card Media.
 * - Live countdown ticks down to the next 00:00 UTC refresh.
 * - Owned items always remain accessible in the member's Vault tab to equip/unequip anytime.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import {
  Cadenas,
  Chargement,
  Coche,
  Eclair,
  Etoile,
  Horloge,
  Piece,
  Sac,
} from "@aphrody/shenron-ui/icones";
import { DragonBallSphere } from "@aphrody/shenron-ui/toriyama";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import {
  RARITY_META,
  enforcePaidShopPrice,
  rarityForPrice,
  resolveShopColorVisual,
  type CardMediaItem,
  type CardRarity,
  type ProfileCardStyleConfig,
  type ShopItemType,
} from "@/lib/profile-card-media";
import {
  buildDailyShopSelection,
  msUntilNextUtcMidnight,
  selectDailyMediaShowcase,
  sortShopItemsByRarity,
  utcDayKey,
} from "@/lib/shop-daily-rotation";
import type { CanonPrice, ShopEconomy } from "@/lib/shenron";
import { ShopGiftModal } from "@/components/community/ShopGiftModal";

interface ShopItem {
  key: string;
  type: ShopItemType;
  name: string;
  description: string | null;
  price: number;
  effectivePrice?: number;
  roleId: string | null;
  roleColor?: string;
  preview?: string;
  meta?: Record<string, unknown>;
}

type UrsafNotice = {
  reference: string;
  amount: number;
  collected: number;
  rate: number;
  status: "pending" | "notified" | "collected" | "cancelled";
  createdAt: number;
};

type Balance = {
  balance: number;
  owned: { type: string; key: string }[];
  equipped: Record<string, string | null>;
  style?: Partial<ProfileCardStyleConfig>;
  frozen?: boolean;
  ursaf?: UrsafNotice[];
};

type StoreSectionTab = "daily" | "media" | "vault" | "archive";

const TYPE_ORDER: ShopItemType[] = ["title", "quote", "color", "badge", "banner", "card"];

const TYPE_ACCENTS: Record<ShopItemType, string> = {
  title: "border-amber-400/45 bg-amber-500/15 text-amber-200",
  quote: "border-sky-400/45 bg-sky-500/15 text-sky-200",
  badge: "border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200",
  color: "border-cyan-400/45 bg-cyan-500/15 text-cyan-200",
  banner: "border-emerald-400/45 bg-emerald-500/15 text-emerald-200",
  card: "border-orange-400/45 bg-orange-500/15 text-orange-200",
};

const RARITY_CARD_CLASS: Record<CardRarity, string> = {
  common: "shop-card-common",
  rare: "shop-card-rare",
  epic: "shop-card-epic",
  legendary: "shop-card-legendary",
  mythic: "shop-card-mythic",
};

const RARITY_KEY: Record<CardRarity, string> = {
  common: "rarity.common",
  rare: "rarity.rare",
  epic: "rarity.epic",
  legendary: "rarity.legendary",
  mythic: "rarity.mythic",
};

const ONE_DECIMAL = { maximumFractionDigits: 1 } as const;

const priceOf = (it: ShopItem) => enforcePaidShopPrice(it.effectivePrice ?? it.price, it.type);

function canonEquivalent(zeni: number, prices: readonly CanonPrice[]) {
  let best: CanonPrice | null = null;
  for (const p of prices) if (p.zeni <= zeni && (!best || p.zeni >= best.zeni)) best = p;
  return best ? { price: best, times: zeni / best.zeni } : null;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const frozenStrong = (chunks: ReactNode) => <strong className="font-semibold">{chunks}</strong>;

export function ShopGrid({ items, economy }: { items: ShopItem[]; economy: ShopEconomy | null }) {
  const t = useTranslations("shop");
  const format = useFormatter();
  const locale = useLocale();

  const [dayKey, setDayKey] = useState<string>(() => utcDayKey());
  const [countdown, setCountdown] = useState<string>(() =>
    formatCountdown(msUntilNextUtcMidnight()),
  );
  const [sectionTab, setSectionTab] = useState<StoreSectionTab>("daily");
  const [typeFilter, setTypeFilter] = useState<ShopItemType | "all">("all");
  const [query, setQuery] = useState("");

  const [state, setState] = useState<Balance | null>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [soldeIndisponible, setSoldeIndisponible] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ key: string; ok: boolean; msg: string } | null>(null);
  const [giftItem, setGiftItem] = useState<ShopItem | null>(null);

  // Rotating daily media showcase (episode scenes, manga & databook covers)
  const [mediaItems, setMediaItems] = useState<CardMediaItem[]>([]);
  const [mediaKind, setMediaKind] = useState<"all" | "episode" | "databook" | "manga">("all");
  const [mediaSeries, setMediaSeries] = useState<string>("");
  const [mediaQuery, setMediaQuery] = useState<string>("");
  const [mediaLoading, setMediaLoading] = useState<boolean>(false);
  const [buyingMediaKey, setBuyingMediaKey] = useState<string | null>(null);
  const [mediaFlash, setMediaFlash] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const nextDay = utcDayKey(now);
      setDayKey((current) => (current === nextDay ? current : nextDay));
      setCountdown(formatCountdown(msUntilNextUtcMidnight(now)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const paidItems = useMemo(
    () =>
      items.map((it) => ({
        ...it,
        price: enforcePaidShopPrice(it.price, it.type),
        effectivePrice: enforcePaidShopPrice(it.effectivePrice ?? it.price, it.type),
      })),
    [items],
  );

  const dailySelection = useMemo(
    () => buildDailyShopSelection(paidItems, dayKey),
    [paidItems, dayKey],
  );

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/profile-card/studio?limit=12", { cache: "no-store" });
      if (res.status === 401) {
        setSoldeIndisponible(false);
        setLoggedIn(false);
        return;
      }
      const data = res.ok
        ? ((await res.json().catch(() => null)) as Partial<Balance> | null)
        : null;
      if (!data || !Array.isArray(data.owned) || typeof data.balance !== "number") {
        setSoldeIndisponible(true);
        return;
      }
      setSoldeIndisponible(false);
      setLoggedIn(true);
      setState({
        balance: data.balance,
        owned: data.owned,
        equipped: data.equipped ?? {},
        style: data.style,
        frozen: data.frozen,
        ursaf: data.ursaf ?? [],
      });
    } catch {
      setSoldeIndisponible(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await refresh();
    }
    void init();
    return () => {
      active = false;
    };
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setMediaLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("kind", mediaKind);
        if (mediaSeries) sp.set("series", mediaSeries);
        if (mediaQuery.trim()) sp.set("q", mediaQuery.trim());
        sp.set("limit", "48");
        sp.set("offset", "0");
        const res = await fetch(`/api/profile-card/media?${sp.toString()}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: CardMediaItem[] };
        const raw = Array.isArray(data.items) ? data.items : [];
        const rotated = mediaQuery.trim() ? raw : selectDailyMediaShowcase(raw, dayKey, 16);
        if (!cancelled) setMediaItems(sortShopItemsByRarity(rotated));
      } catch {
        // ignore network error
      } finally {
        if (!cancelled) setMediaLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mediaKind, mediaSeries, mediaQuery, dayKey]);

  const owns = useCallback(
    (it: ShopItem) => {
      if (!state) return false;
      if (it.type === "quote") {
        const bare = it.key.replace(/^quote_/, "");
        return state.owned.some(
          (o) =>
            o.type === "quote" && (o.key === it.key || o.key === bare || o.key === `quote_${bare}`),
        );
      }
      const bare = it.key.replace(/^card_/, "");
      return state.owned.some(
        (o) =>
          o.type === it.type && (o.key === it.key || o.key === bare || o.key === `card_${bare}`),
      );
    },
    [state],
  );

  const isEquipped = useCallback(
    (it: ShopItem) => {
      if (!state) return false;
      if (it.type === "quote") {
        const qid = state.style?.quoteId;
        if (!qid) return false;
        return it.key === qid || it.key === `quote_${qid}`;
      }
      const cur = state.equipped[it.type];
      if (!cur) return false;
      return cur === it.key || cur === it.key.replace(/^card_/, "");
    },
    [state],
  );

  async function act(
    it: ShopItem,
    action: "purchase" | "equip" | "unequip",
    okMsg: string,
    koMsg: string,
  ) {
    setBusy(it.key);
    setFlash(null);
    try {
      const payload =
        action === "purchase"
          ? { action: "buy_shop_item", itemKey: it.key }
          : action === "equip"
            ? { action: "equip_slot", type: it.type, key: it.key }
            : { action: "unequip_slot", type: it.type };
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        reason?: string;
        error?: string;
        balance?: number;
      } | null;
      if (res.ok && data?.ok) {
        setFlash({ key: it.key, ok: true, msg: okMsg });
        await refresh();
      } else {
        setFlash({ key: it.key, ok: false, msg: data?.reason ?? data?.error ?? koMsg });
        if (typeof data?.balance === "number") {
          const bal = data.balance;
          setState((s) => (s ? { ...s, balance: bal } : s));
        }
      }
    } catch {
      setFlash({ key: it.key, ok: false, msg: t("networkError") });
    } finally {
      setBusy(null);
    }
  }

  async function buyMediaItem(item: CardMediaItem) {
    setBuyingMediaKey(item.key);
    setMediaFlash(null);
    try {
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "buy_media", mediaKey: item.key }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        balance?: number;
        error?: string;
      } | null;
      if (res.ok && data?.ok) {
        if (typeof data.balance === "number") {
          const bal = data.balance;
          setState((s) =>
            s
              ? { ...s, balance: bal, owned: [...s.owned, { type: "card_media", key: item.key }] }
              : s,
          );
        }
        setMediaItems((prev) => prev.map((m) => (m.key === item.key ? { ...m, owned: true } : m)));
        setMediaFlash({ ok: true, msg: t("mediaBought", { title: item.title }) });
      } else {
        setMediaFlash({ ok: false, msg: data?.error ?? t("buyFailed") });
      }
    } catch {
      setMediaFlash({ ok: false, msg: t("networkError") });
    } finally {
      setBuyingMediaKey(null);
    }
  }

  const ownedCatalogItems = useMemo(() => paidItems.filter((it) => owns(it)), [paidItems, owns]);

  const filterList = useCallback(
    (source: readonly ShopItem[]) => {
      const q = query.trim().toLowerCase();
      return source.filter((it) => {
        if (typeFilter !== "all" && it.type !== typeFilter) return false;
        if (q && !`${it.name} ${it.description ?? ""}`.toLowerCase().includes(q)) return false;
        return true;
      });
    },
    [typeFilter, query],
  );

  const dailyFiltered = useMemo(
    () => filterList(dailySelection.dailyItems),
    [filterList, dailySelection.dailyItems],
  );
  const vaultFiltered = useMemo(
    () => filterList(ownedCatalogItems),
    [filterList, ownedCatalogItems],
  );
  const archiveFiltered = useMemo(
    () => filterList(dailySelection.vaultItems),
    [filterList, dailySelection.vaultItems],
  );

  const canon = economy?.canonPrices ?? [];
  const index = economy?.priceIndex ?? 1;
  const openNotices = (state?.ursaf ?? []).filter((n) => n.status !== "cancelled");

  const renderItemArtwork = (it: ShopItem, spotlight = false) => {
    const heightClass = spotlight ? "h-32" : "h-24";
    if (it.type === "banner" || it.type === "card") {
      return (
        <div
          className={`relative ${heightClass} w-full overflow-hidden rounded-xl border border-white/15 bg-black/50`}
        >
          {it.preview ? (
            <img
              src={it.preview}
              alt={it.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-gradient-to-br from-dbz-orange/25 via-black/40 to-sky-500/20">
              <DragonBallSphere stars={4} size={spotlight ? 44 : 34} glow decorative />
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
        </div>
      );
    }

    if (it.type === "quote") {
      return (
        <div
          className={`flex ${heightClass} w-full flex-col justify-center rounded-xl border border-sky-400/25 bg-gradient-to-br from-sky-950/65 via-black/55 to-indigo-950/55 px-4 py-3`}
        >
          <p
            className={`line-clamp-3 font-serif italic leading-snug text-white ${
              spotlight ? "text-sm" : "text-xs"
            }`}
          >
            {it.name}
          </p>
          {it.description && (
            <p className="mt-1.5 truncate font-scouter text-[10px] uppercase tracking-wider text-sky-300">
              {it.description}
            </p>
          )}
        </div>
      );
    }

    if (it.type === "title") {
      return (
        <div
          className={`flex ${heightClass} w-full flex-col items-center justify-center rounded-xl border border-amber-400/30 bg-gradient-to-br from-amber-950/55 via-black/55 to-orange-950/45 px-3 text-center`}
        >
          <span className="font-scouter text-[9px] uppercase tracking-[0.22em] text-amber-300/80">
            {t("warriorTitle")}
          </span>
          <p
            className={`mt-1.5 line-clamp-2 font-serif font-bold italic text-amber-200 ${
              spotlight ? "text-base" : "text-sm"
            }`}
          >
            {t("quoted", { name: it.name })}
          </p>
        </div>
      );
    }

    if (it.type === "color") {
      const visual = resolveShopColorVisual(it.key, it.name, it.roleColor);
      const bgStyle = visual.gradient ?? visual.hex;
      return (
        <div
          className={`flex ${heightClass} w-full flex-col justify-between overflow-hidden rounded-xl border border-white/20 bg-black/55 p-2.5`}
        >
          {/* Large vivid color bar so the exact shade/gradient is unmistakable */}
          <div
            className={`relative flex flex-1 items-center justify-between overflow-hidden rounded-lg border px-3 ${
              visual.isDark ? "border-white/40" : "border-black/25"
            }`}
            style={{
              background: bgStyle,
              boxShadow: `0 0 22px ${visual.hex}66`,
            }}
          >
            <span className="rounded-md bg-black/65 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white backdrop-blur-xs">
              {visual.hex.toUpperCase()}
            </span>
            <span
              aria-hidden
              className="h-5 w-5 rounded-full border-2 border-white/80 shadow-md"
              style={{ background: bgStyle }}
            />
          </div>

          {/* Live username preview on a contrasting Discord pill */}
          <div
            className={`mt-2 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
              visual.isDark ? "bg-zinc-200/95" : "bg-[#1e1f22]"
            }`}
          >
            {visual.gradient ? (
              <span
                className="truncate bg-clip-text text-transparent"
                style={{ backgroundImage: visual.gradient }}
              >
                {it.name}
              </span>
            ) : (
              <span className="truncate" style={{ color: visual.hex }}>
                {it.name}
              </span>
            )}
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                visual.isDark ? "border-black/40" : "border-white/40"
              }`}
              style={{ background: bgStyle }}
            />
          </div>
        </div>
      );
    }

    // Badge
    return (
      <div
        className={`flex ${heightClass} w-full items-center justify-center rounded-xl border border-fuchsia-400/25 bg-gradient-to-br from-fuchsia-950/50 via-black/55 to-purple-950/40`}
      >
        {it.preview ? (
          <img
            src={it.preview}
            alt={it.name}
            loading="lazy"
            className={`${spotlight ? "h-16 w-16" : "h-12 w-12"} object-contain`}
          />
        ) : (
          <span className={`font-saiyan text-fuchsia-300 ${spotlight ? "text-5xl" : "text-4xl"}`}>
            {Array.from(it.name)[0] || "★"}
          </span>
        )}
      </div>
    );
  };

  const renderShopCard = (it: ShopItem, opts: { spotlight?: boolean; availableToday: boolean }) => {
    const price = priceOf(it);
    const rarity = rarityForPrice(price);
    const rarityMeta = RARITY_META[rarity];
    const hasItem = owns(it);
    const active = isEquipped(it);
    const isBusy = busy === it.key;
    const canAfford = state ? state.balance >= price : true;
    const eq = canonEquivalent(price, canon);
    const itemFlash = flash?.key === it.key ? flash : null;

    return (
      <article
        key={it.key}
        className={`shop-card group flex flex-col justify-between rounded-2xl border p-4 ${RARITY_CARD_CLASS[rarity]} ${rarityMeta.border} ${rarityMeta.glow} ${
          !opts.availableToday && !hasItem ? "opacity-75" : ""
        }`}
      >
        <div className="relative z-[1]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${rarityMeta.badge}`}
            >
              <Etoile size={10} aria-hidden />
              {t(RARITY_KEY[rarity])}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${TYPE_ACCENTS[it.type]}`}
            >
              {t(`type.${it.type}`)}
            </span>
          </div>

          {renderItemArtwork(it, opts.spotlight)}

          <div className="mt-3">
            {it.type !== "quote" && (
              <h3 className="truncate font-display text-base font-bold text-white" title={it.name}>
                {it.name}
              </h3>
            )}
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/70">
              {it.description || t("descriptionFallback")}
            </p>
          </div>
        </div>

        <div className="relative z-[1] mt-4 space-y-2.5 border-t border-white/10 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="inline-flex items-center gap-1 font-saiyan text-2xl leading-none tabular-nums text-dbz-yellow">
                <Piece size={16} aria-hidden />
                {formatZeni(price, locale)}
              </span>
              {it.effectivePrice && it.effectivePrice !== it.price && (
                <span className="text-xs text-white/45 line-through tabular-nums">
                  {formatZeni(it.price, locale)}
                </span>
              )}
            </div>
            {hasItem ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                <Coche size={11} aria-hidden />
                {active ? t("equipped") : t("owned")}
              </span>
            ) : !opts.availableToday ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white/55">
                <Cadenas size={11} aria-hidden />
                {t("daily.vaultBadge")}
              </span>
            ) : eq ? (
              <span className="truncate text-[10px] text-white/55">
                ≈ {format.number(eq.times, ONE_DECIMAL)} {eq.price.label}
              </span>
            ) : null}
          </div>

          {itemFlash && (
            <p
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                itemFlash.ok
                  ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  : "border border-red-400/40 bg-red-500/15 text-red-200"
              }`}
            >
              {itemFlash.msg}
            </p>
          )}

          <div className="flex items-center gap-2">
            {hasItem ? (
              active ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void act(it, "unequip", t("unequipDone"), t("unequipFailed"))}
                  className="toriyama-btn-secondary min-h-10 flex-1 normal-case tracking-normal text-xs font-bold"
                >
                  {isBusy ? t("buying") : t("unequip")}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void act(it, "equip", t("equipDone"), t("equipFailed"))}
                  className="toriyama-btn min-h-10 flex-1 normal-case tracking-normal text-xs font-bold"
                >
                  {isBusy ? t("buying") : t("equip")}
                </button>
              )
            ) : !opts.availableToday ? (
              <span className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/35 px-3 text-xs font-semibold text-white/55">
                <Horloge size={13} aria-hidden />
                {t("daily.notInStockToday")}
              </span>
            ) : loggedIn === false ? (
              <Link
                href="/signin?callbackURL=%2Fshop"
                className="toriyama-btn-secondary inline-flex min-h-10 flex-1 items-center justify-center normal-case tracking-normal text-xs font-bold"
              >
                {t("signInRequired")}
              </Link>
            ) : (
              <button
                type="button"
                disabled={isBusy || !canAfford || loggedIn === null}
                onClick={() => void act(it, "purchase", t("bought"), t("buyFailed"))}
                className="toriyama-btn min-h-10 flex-1 normal-case tracking-normal text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isBusy
                  ? t("buying")
                  : !canAfford
                    ? t("insufficient")
                    : t("buyWithPrice", { price: formatZeni(price, locale) })}
              </button>
            )}

            {loggedIn && opts.availableToday && it.type !== "quote" && (
              <button
                type="button"
                onClick={() => setGiftItem(it)}
                aria-label={t("giftToMember")}
                title={t("giftToMember")}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/5 text-dbz-yellow transition-colors hover:border-dbz-yellow hover:bg-dbz-yellow/15"
              >
                <Gift className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const renderGroupedByTypeAndRarity = (
    list: readonly ShopItem[],
    opts: { availableResolver: (it: ShopItem) => boolean; emptyText: string },
  ) => {
    const groups = TYPE_ORDER.map((typeKey) => {
      const itemsOfType = sortShopItemsByRarity(list.filter((it) => it.type === typeKey));
      return { typeKey, itemsOfType };
    }).filter((g) => g.itemsOfType.length > 0);

    if (groups.length === 0) {
      return (
        <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-white/70">
          {opts.emptyText}
        </p>
      );
    }

    return (
      <div className="space-y-8">
        {groups.map(({ typeKey, itemsOfType }) => {
          const rarityCounts = (["mythic", "legendary", "epic", "rare", "common"] as const)
            .map((r) => ({
              rarity: r,
              count: itemsOfType.filter((it) => rarityForPrice(priceOf(it)) === r).length,
            }))
            .filter((entry) => entry.count > 0);

          return (
            <section
              key={typeKey}
              aria-labelledby={`shop-aisle-${sectionTab}-${typeKey}`}
              className="space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${TYPE_ACCENTS[typeKey]}`}
                  >
                    {t(`type.${typeKey}`)}
                  </span>
                  <h3
                    id={`shop-aisle-${sectionTab}-${typeKey}`}
                    className="font-display text-lg font-bold text-white sm:text-xl"
                  >
                    {t(`section.${typeKey}`, { count: itemsOfType.length })}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {rarityCounts.map(({ rarity, count }) => (
                    <span
                      key={rarity}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${RARITY_META[rarity].badge}`}
                    >
                      {count} {t(RARITY_KEY[rarity])}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {itemsOfType.map((it) =>
                  renderShopCard(it, { availableToday: opts.availableResolver(it) }),
                )}
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* ── 1. Capsule Corp Storefront Hero + Live Daily Countdown ── */}
      <header className="shop-counter-hero toriyama-halftone relative overflow-hidden rounded-3xl border border-sky-400/40 p-5 sm:p-8">
        <div
          aria-hidden
          className="toriyama-speedlines pointer-events-none absolute inset-0 opacity-30"
        />

        <div className="relative z-[1] grid items-center gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/45 bg-sky-500/15 px-3 py-1 font-scouter text-[11px] font-bold uppercase tracking-[0.2em] text-sky-200">
                <Sac size={12} aria-hidden />
                {t("kicker")}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-dbz-yellow/50 bg-dbz-yellow/12 px-3 py-1 font-mono text-xs font-bold text-dbz-yellow">
                <span aria-hidden className="shop-live-dot h-2 w-2 rounded-full bg-dbz-yellow" />
                <Horloge size={13} aria-hidden />
                <span>{t("daily.refreshIn", { time: countdown })}</span>
              </span>
            </div>

            <div>
              <h1 className="bg-gradient-to-r from-white via-dbz-yellow to-dbz-orange bg-clip-text font-saiyan text-4xl leading-[0.95] text-transparent sm:text-5xl lg:text-6xl">
                {t("title")}
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
                {t("daily.subtitle", {
                  today: dailySelection.dailyItems.length,
                  total: dailySelection.totalCatalogCount,
                })}
              </p>
            </div>

            {/* Member Wallet + Economy Pill Row */}
            <div className="flex flex-wrap items-stretch gap-3">
              <div className="flex min-w-[210px] items-center justify-between gap-4 rounded-2xl border border-dbz-yellow/40 bg-black/45 px-4 py-3 backdrop-blur-sm">
                {loggedIn === false ? (
                  <div className="flex items-center gap-3">
                    <Cadenas size={18} className="shrink-0 text-dbz-orange" aria-hidden />
                    <div>
                      <p className="text-xs text-white/75">{t("signInToBuy")}</p>
                      <Link
                        href="/signin?callbackURL=%2Fshop"
                        className="mt-0.5 inline-block text-xs font-bold text-dbz-yellow underline underline-offset-4 hover:text-white"
                      >
                        {t("signIn")}
                      </Link>
                    </div>
                  </div>
                ) : loggedIn === null && soldeIndisponible ? (
                  <div className="flex items-center gap-3">
                    <p className="text-xs text-white/75">{t("balanceUnavailable")}</p>
                    <button
                      type="button"
                      onClick={() => void refresh()}
                      className="text-xs font-bold text-dbz-orange underline"
                    >
                      {t("retry")}
                    </button>
                  </div>
                ) : loggedIn === null ? (
                  <p className="flex items-center gap-2 text-xs text-white/60">
                    <Chargement size={15} className="animate-spin text-dbz-yellow" aria-hidden />
                    {t("balanceLoading")}
                  </p>
                ) : (
                  <div>
                    <p className="font-scouter text-[10px] uppercase tracking-[0.2em] text-white/55">
                      {t("yourBalance")}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-saiyan text-3xl leading-none text-dbz-yellow tabular-nums">
                      <Piece size={22} aria-hidden />
                      {formatZeni(state?.balance ?? 0, locale)}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-black/40 px-4 py-3 text-xs text-white/80">
                <div>
                  <p className="font-scouter text-[10px] uppercase tracking-[0.18em] text-white/50">
                    {t("priceIndex")}
                  </p>
                  {economy?.inflationEnabled ? (
                    <p className="mt-0.5 font-bold text-white">
                      ×{format.number(index, ONE_DECIMAL)}{" "}
                      <span className={economy.change7d > 0 ? "text-rose-300" : "text-emerald-300"}>
                        {t("change7d", {
                          change: `${economy.change7d > 0 ? "+" : ""}${format.number(economy.change7d, ONE_DECIMAL)}`,
                        })}
                      </span>
                    </p>
                  ) : (
                    <p className="mt-0.5 text-emerald-300">{t("pricesStable")}</p>
                  )}
                </div>
              </div>

              <Link
                href="/profile/me"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-dbz-orange/50 bg-dbz-orange/15 px-4 text-xs font-bold text-dbz-yellow transition-colors hover:border-dbz-yellow hover:bg-dbz-orange/25"
              >
                <Eclair size={15} aria-hidden />
                <span>{t("daily.openStudioCta")}</span>
              </Link>
            </div>
          </div>

          {/* Bulma Capsule Corp Host Artwork */}
          <div className="relative mx-auto hidden items-end justify-center lg:flex">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-4 rounded-full bg-sky-400/20 blur-3xl"
            />
            <img
              src="/dbz/characters/bulma.webp"
              alt=""
              aria-hidden="true"
              className="shop-bulma-float relative z-[1] max-h-64 w-auto select-none object-contain"
            />
          </div>
        </div>
      </header>

      {/* ── Member economy notices (freeze / URSAF) ── */}
      {state?.frozen && (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200"
        >
          {t.rich("frozen", { strong: frozenStrong })}
        </div>
      )}
      {openNotices.length > 0 && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs text-amber-100">
          <p className="font-bold uppercase tracking-wider text-amber-300">{t("ursafTitle")}</p>
          <ul className="mt-2 space-y-1">
            {openNotices.map((n) => (
              <li key={n.reference} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {t("ursafNotice", {
                    amount: formatZeni(n.amount, locale),
                    rate: Math.round(n.rate * 100),
                  })}
                </span>
                <span className="font-mono text-amber-200">
                  {t("ursafCollected", { amount: formatZeni(n.collected, locale) })}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-amber-200/70">{t("ursafFootnote")}</p>
        </div>
      )}

      {/* ── 2. Today's Spotlight (3 High-Rarity Featured Picks) ── */}
      {dailySelection.featured.length > 0 && (
        <section aria-labelledby="shop-featured-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-scouter text-xs font-bold uppercase tracking-[0.22em] text-dbz-yellow">
                {t("daily.featuredEyebrow")}
              </p>
              <h2
                id="shop-featured-heading"
                className="mt-0.5 font-display text-2xl font-bold text-white sm:text-3xl"
              >
                {t("daily.featuredTitle")}
              </h2>
            </div>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-xs text-white/75">
              {dayKey}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {dailySelection.featured.map((it) =>
              renderShopCard(it, { spotlight: true, availableToday: true }),
            )}
          </div>
        </section>
      )}

      {/* ── 3. Store Sections Tabs (Daily Aisles / Daily Media / My Vault / Out-of-Stock Archive) ── */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-dbz-card p-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["daily", t("daily.tabToday", { count: dailySelection.dailyItems.length })],
                ["media", t("daily.tabMedia")],
                ["vault", t("daily.tabOwned", { count: ownedCatalogItems.length })],
                ["archive", t("daily.tabArchive", { count: dailySelection.vaultItems.length })],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setSectionTab(tabId)}
                className={`min-h-10 rounded-xl px-4 text-xs font-extrabold transition-colors ${
                  sectionTab === tabId
                    ? "bg-gradient-to-r from-dbz-orange to-dbz-yellow text-encre shadow-sm"
                    : "border border-white/10 bg-black/30 text-white/80 hover:border-dbz-orange/50 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {sectionTab !== "media" && (
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t("searchLabel")}
              placeholder={t("searchPlaceholder")}
              className="min-h-10 w-full rounded-xl border border-white/15 bg-black/45 px-3.5 text-xs text-white placeholder:text-white/45 focus:border-dbz-yellow focus:outline-none sm:w-64"
            />
          )}
        </div>

        {/* Category Aisle Chips for Cosmetic Tabs */}
        {sectionTab !== "media" && (
          <div className="flex flex-wrap gap-2" aria-label={t("filterLabel")}>
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                typeFilter === "all"
                  ? "border-dbz-yellow bg-dbz-yellow/20 text-dbz-yellow"
                  : "border-white/12 bg-black/35 text-white/75 hover:border-white/30 hover:text-white"
              }`}
            >
              {t("filterAll")}
            </button>
            {TYPE_ORDER.map((typeKey) => (
              <button
                key={typeKey}
                type="button"
                onClick={() => setTypeFilter(typeKey)}
                className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                  typeFilter === typeKey
                    ? TYPE_ACCENTS[typeKey]
                    : "border-white/12 bg-black/35 text-white/75 hover:border-white/30 hover:text-white"
                }`}
              >
                {t(`type.${typeKey}`)}
              </button>
            ))}
          </div>
        )}

        {/* TAB 1: Today's Rotating Aisles — grouped by item type & sorted by rarity */}
        {sectionTab === "daily" &&
          renderGroupedByTypeAndRarity(dailyFiltered, {
            availableResolver: () => true,
            emptyText: t("daily.emptyFilter"),
          })}

        {/* TAB 2: Daily Media Showcase (Episodes, Manga, Databooks) */}
        {sectionTab === "media" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", t("mediaFilterAll")],
                    ["episode", t("mediaFilterEpisode")],
                    ["databook", t("mediaFilterDatabook")],
                    ["manga", t("mediaFilterManga")],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMediaKind(k)}
                    className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                      mediaKind === k
                        ? "border-sky-400 bg-sky-500/20 text-sky-200"
                        : "border-white/12 bg-black/35 text-white/75 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                aria-label={t("mediaSearchPlaceholder")}
                type="search"
                value={mediaQuery}
                onChange={(e) => setMediaQuery(e.target.value)}
                placeholder={t("mediaSearchPlaceholder")}
                className="min-h-10 w-full rounded-xl border border-white/15 bg-black/45 px-3.5 text-xs text-white placeholder:text-white/45 focus:border-sky-400 focus:outline-none sm:w-64"
              />
            </div>

            {(mediaKind === "all" || mediaKind === "episode" || mediaKind === "manga") && (
              <div className="flex flex-wrap gap-1.5">
                {["", "DB", "DBZ", "DBS", "DBGT", "DB_DAIMA"].map((ser) => (
                  <button
                    key={ser || "ALL"}
                    type="button"
                    onClick={() => setMediaSeries(ser)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      mediaSeries === ser
                        ? "border-dbz-orange bg-dbz-orange/20 text-dbz-yellow"
                        : "border-white/10 bg-black/35 text-white/65 hover:text-white"
                    }`}
                  >
                    {ser === "" ? t("allSeries") : ser === "DB_DAIMA" ? t("seriesDaima") : ser}
                  </button>
                ))}
              </div>
            )}

            {mediaFlash && (
              <p
                className={`rounded-xl border p-3 text-xs font-semibold ${
                  mediaFlash.ok
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                    : "border-red-400/40 bg-red-500/15 text-red-200"
                }`}
              >
                {mediaFlash.msg}
              </p>
            )}

            {mediaLoading ? (
              <p className="flex items-center gap-2 py-8 text-sm text-white/65">
                <Chargement size={16} className="animate-spin text-sky-400" aria-hidden />
                {t("mediaLoading")}
              </p>
            ) : mediaItems.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-white/70">
                {t("mediaEmpty")}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {mediaItems.map((item) => {
                  const rarity = rarityForPrice(item.price);
                  const meta = RARITY_META[rarity];
                  const isBuying = buyingMediaKey === item.key;
                  const canAfford = state ? state.balance >= item.price : true;
                  return (
                    <article
                      key={item.key}
                      className={`shop-card flex flex-col justify-between rounded-2xl border p-3 ${RARITY_CARD_CLASS[rarity]} ${meta.border}`}
                    >
                      <div>
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-black/60">
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                          <span
                            className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${meta.badge}`}
                          >
                            {t(RARITY_KEY[rarity])}
                          </span>
                        </div>
                        <p
                          className="mt-2.5 truncate text-xs font-bold text-white"
                          title={item.title}
                        >
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] text-white/65">{item.subtitle}</p>
                      </div>
                      <div className="mt-3">
                        {item.owned ? (
                          <span className="inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-xs font-bold text-emerald-200">
                            <Coche size={13} aria-hidden />
                            {t("owned")}
                          </span>
                        ) : loggedIn === false ? (
                          <Link
                            href="/signin?callbackURL=%2Fshop"
                            className="toriyama-btn-secondary inline-flex min-h-9 w-full items-center justify-center normal-case tracking-normal text-xs font-bold"
                          >
                            {t("signInToBuyShort", { price: formatZeni(item.price, locale) })}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={isBuying || !canAfford || loggedIn === null}
                            onClick={() => void buyMediaItem(item)}
                            className="toriyama-btn min-h-9 w-full normal-case tracking-normal text-xs font-extrabold disabled:opacity-45"
                          >
                            {isBuying
                              ? t("buying")
                              : t("buyWithPrice", { price: formatZeni(item.price, locale) })}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Member's Owned Vault (grouped by type & sorted by rarity, equip anytime) */}
        {sectionTab === "vault" &&
          renderGroupedByTypeAndRarity(vaultFiltered, {
            availableResolver: (it) => dailySelection.activeKeys.has(it.key),
            emptyText: loggedIn === false ? t("signInToBuy") : t("daily.vaultEmpty"),
          })}

        {/* TAB 4: Out-of-Stock Archive (grouped by type & sorted by rarity) */}
        {sectionTab === "archive" && (
          <div className="space-y-5">
            <p className="rounded-xl border border-white/12 bg-black/35 px-4 py-3 text-xs leading-relaxed text-white/75">
              {t("daily.archiveExplain")}
            </p>
            {renderGroupedByTypeAndRarity(archiveFiltered, {
              availableResolver: () => false,
              emptyText: t("daily.emptyFilter"),
            })}
          </div>
        )}
      </section>

      {giftItem && giftItem.type !== "quote" && (
        <ShopGiftModal
          itemKey={giftItem.key}
          itemName={giftItem.name}
          priceLabel={formatZeni(priceOf(giftItem), locale)}
          onClose={() => setGiftItem(null)}
          onGifted={(newBalance) => {
            setGiftItem(null);
            setState((s) => (s ? { ...s, balance: newBalance } : s));
            void refresh();
          }}
        />
      )}
    </div>
  );
}
