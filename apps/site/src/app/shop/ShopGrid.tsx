/* oxlint-disable jsx-a11y/prefer-tag-over-role, react/set-state-in-effect -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

/**
 * Boutique Shenron — le comptoir de la Capsule Corporation.
 *
 * Catalogue public (rendu serveur, caché) + îlot client qui lit le solde et
 * l'inventaire du membre connecté (proxy bot-user signé) pour ACHETER, ÉQUIPER
 * et RETIRER directement sur le site.
 *
 * Trois informations économiques nouvelles, toutes mesurées côté bot :
 *  - le prix du jour, indexé sur l'inflation du serveur (prix de base barré
 *    quand il a bougé) ;
 *  - un repère canon par article (« ≈ 77 courses de taxi »), tiré de la grille
 *    de prix du Chōzenshū 4 — la planche est citée et cliquable ;
 *  - les avis URSAF et le gel des gains du membre, affichés AVANT l'achat : un
 *    joueur ne doit pas découvrir un prélèvement en ouvrant son solde.
 *
 * Design system : surface + filet 1 px, rayon 12 px, survol or, aucune ombre
 * portée, aucun emoji.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Gift } from "lucide-react";
import { Cadenas, Chargement, Coche, Piece, Sac } from "@aphrody/shenron-ui/icones";
import { onTablistKeyDown } from "@/lib/tablist-keys";
import { VieEmpty } from "@/components/site/VieEmpty";
import type { CanonPrice, ShopEconomy } from "@/lib/shenron";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { RARITY_META, type CardMediaItem } from "@/lib/profile-card-media";
import { ShopGiftModal } from "@/components/community/ShopGiftModal";

interface ShopItem {
  key: string;
  type: "card" | "badge" | "color" | "title" | "banner";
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
  frozen?: boolean;
  ursaf?: UrsafNotice[];
};

const TYPE_KANJI: Record<ShopItem["type"], string> = {
  card: "札",
  badge: "章",
  color: "色",
  title: "号",
  banner: "旗",
};
/** Decorative glyphs (aria-hidden): the zeni coin of the header, the Goku initial of the card preview. */
const CURRENCY_GLYPH = "銭";
const PREVIEW_AVATAR_GLYPH = "悟";
const TYPE_ORDER: ShopItem["type"][] = ["banner", "card", "badge", "color", "title"];

/** Indexes and ratios: one decimal at most, in the reader's language. */
const ONE_DECIMAL = { maximumFractionDigits: 1 } as const;

/** Prix réellement débité (indexé si l'inflation est active). */
const priceOf = (it: ShopItem) => it.effectivePrice ?? it.price;

/** Repère canon le plus parlant : le plus cher qui tient dans le montant. */
function canonEquivalent(zeni: number, prices: readonly CanonPrice[]) {
  let best: CanonPrice | null = null;
  for (const p of prices) if (p.zeni <= zeni && (!best || p.zeni >= best.zeni)) best = p;
  return best ? { price: best, times: zeni / best.zeni } : null;
}

const surface = "rounded-xl border border-white/10 bg-dbz-card";

/** Rich-text tags of the `shop` messages. */
const frozenStrong = (chunks: ReactNode) => <strong className="font-semibold">{chunks}</strong>;
/** The sample name takes the colour set on its paragraph (`--sample-color`). */
const sampleStrong = (chunks: ReactNode) => (
  <strong style={{ color: "var(--sample-color)" }}>{chunks}</strong>
);

export function ShopGrid({ items, economy }: { items: ShopItem[]; economy: ShopEconomy | null }) {
  const t = useTranslations("shop");
  const format = useFormatter();
  const locale = useLocale();
  const [state, setState] = useState<Balance | null>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ key: string; ok: boolean; msg: string } | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(items[0]?.key ?? null);
  const [filter, setFilter] = useState<ShopItem["type"] | "all">("all");
  const [expandedTypes, setExpandedTypes] = useState<Partial<Record<ShopItem["type"], boolean>>>(
    {},
  );
  const [query, setQuery] = useState("");
  /** Le solde n'a pas pu être lu alors qu'on ne sait rien de la session. */
  const [soldeIndisponible, setSoldeIndisponible] = useState(false);

  // Galerie complète des scènes d'épisodes, couvertures de databooks et tomes manga dans la boutique
  const [mediaItems, setMediaItems] = useState<CardMediaItem[]>([]);
  const [mediaKind, setMediaKind] = useState<"all" | "episode" | "databook" | "manga">("all");
  const [mediaSeries, setMediaSeries] = useState<string>("");
  const [mediaQuery, setMediaQuery] = useState<string>("");
  const [mediaOffset, setMediaOffset] = useState<number>(0);
  const [mediaHasMore, setMediaHasMore] = useState<boolean>(false);
  const [mediaLoading, setMediaLoading] = useState<boolean>(false);
  const [buyingMediaKey, setBuyingMediaKey] = useState<string | null>(null);
  const [mediaFlash, setMediaFlash] = useState<{ ok: boolean; msg: string } | null>(null);
  const [giftItem, setGiftItem] = useState<ShopItem | null>(null);

  const loadShopMedia = useCallback(
    async (opts: {
      kind: "all" | "episode" | "databook" | "manga";
      series: string;
      q: string;
      offset: number;
      append: boolean;
    }) => {
      setMediaLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("kind", opts.kind);
        if (opts.series) sp.set("series", opts.series);
        if (opts.q.trim()) sp.set("q", opts.q.trim());
        sp.set("limit", "36");
        sp.set("offset", String(opts.offset));
        const res = await fetch(`/api/profile-card/media?${sp.toString()}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: CardMediaItem[]; hasMore?: boolean };
        const next = Array.isArray(data.items) ? data.items : [];
        setMediaItems((prev) => (opts.append ? [...prev, ...next] : next));
        setMediaHasMore(Boolean(data.hasMore));
      } catch {
        // ignore
      } finally {
        setMediaLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setMediaOffset(0);
      void loadShopMedia({
        kind: mediaKind,
        series: mediaSeries,
        q: mediaQuery,
        offset: 0,
        append: false,
      });
    }, 220);
    return () => clearTimeout(timer);
  }, [mediaKind, mediaSeries, mediaQuery, loadShopMedia]);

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
        frozen: data.frozen,
        ursaf: data.ursaf ?? [],
      });
    } catch {
      setSoldeIndisponible(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const owns = (it: ShopItem) => state?.owned.some((o) => o.type === it.type && o.key === it.key);
  const equipped = (it: ShopItem) => state?.equipped[it.type] === it.key;

  async function act(
    it: ShopItem,
    path: "purchase" | "equip" | "unequip",
    _body: Record<string, string>,
    okMsg: string,
    koMsg: string,
  ) {
    setBusy(it.key);
    setFlash(null);
    try {
      const payload =
        path === "purchase"
          ? { action: "buy_shop_item", itemKey: it.key }
          : path === "equip"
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
          const balance = data.balance;
          setState((s) => (s ? { ...s, balance } : s));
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
        setMediaFlash({
          ok: true,
          msg: `« ${item.title} » acheté ! Tu peux maintenant le rogner dans le Studio de ton profil.`,
        });
      } else {
        setMediaFlash({ ok: false, msg: data?.error ?? "Achat impossible." });
      }
    } catch {
      setMediaFlash({ ok: false, msg: "Erreur réseau." });
    } finally {
      setBuyingMediaKey(null);
    }
  }

  const buy = (it: ShopItem) => act(it, "purchase", { key: it.key }, t("bought"), t("buyFailed"));
  const equip = (it: ShopItem) =>
    act(it, "equip", { type: it.type, key: it.key }, t("equipDone"), t("equipFailed"));
  const unequip = (it: ShopItem) =>
    act(it, "unequip", { type: it.type }, t("unequipDone"), t("unequipFailed"));

  const visibleItems = useMemo(
    () =>
      items.filter(
        (it) =>
          (filter === "all" || it.type === filter) &&
          (!query.trim() ||
            `${it.name} ${it.description ?? ""}`.toLowerCase().includes(query.toLowerCase())),
      ),
    [filter, items, query],
  );
  const selected = visibleItems.find((it) => it.key === selectedKey) ?? visibleItems[0] ?? items[0];
  const selectedColor =
    selected?.roleColor ??
    (selected?.type === "color" ? "var(--color-dbz-purple)" : "var(--color-dbz-amber)");
  const grouped = visibleItems.reduce<Partial<Record<ShopItem["type"], ShopItem[]>>>((acc, it) => {
    (acc[it.type] ??= []).push(it);
    return acc;
  }, {});
  for (const list of Object.values(grouped)) list?.sort((a, b) => priceOf(a) - priceOf(b));

  const canon = economy?.canonPrices ?? [];
  const index = economy?.priceIndex ?? 1;
  const openNotices = (state?.ursaf ?? []).filter((n) => n.status !== "cancelled");

  return (
    <div className="space-y-8">
      {/* ── Comptoir : titre, solde, indice des prix ─────────────────── */}
      <header className={`${surface} relative overflow-hidden p-6 md:p-9`}>
        <span
          aria-hidden
          className="pointer-events-none absolute -right-4 -top-10 font-saiyan text-[11rem] leading-none text-dbz-orange/[.07]"
        >
          {CURRENCY_GLYPH}
        </span>
        <div className="relative grid gap-6 md:grid-cols-[1.3fr_.7fr] md:items-end">
          <div>
            <p className="font-scouter text-[11px] uppercase tracking-[.28em] text-dbz-orange">
              {t("kicker")}
            </p>
            <h1 className="mt-2 font-saiyan text-4xl leading-none text-white md:text-6xl">
              {t("title")}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/60">{t("lead")}</p>
          </div>
          <div className="grid gap-3">
            <div className={`${surface} bg-black/30 p-4`}>
              {loggedIn === false ? (
                <p className="flex items-center gap-2 text-sm text-white/70">
                  <Cadenas className="h-4 w-4 text-dbz-orange" />
                  {t("signInToBuy")}
                </p>
              ) : loggedIn === null && soldeIndisponible ? (
                <p className="text-sm text-white/70">{t("balanceUnavailable")}</p>
              ) : loggedIn === null ? (
                <p className="flex items-center gap-2 text-sm text-white/50">
                  <Chargement className="h-4 w-4 animate-spin" /> {t("balanceLoading")}
                </p>
              ) : (
                <>
                  <p className="text-[10px] uppercase tracking-[.2em] text-white/45">
                    {t("yourBalance")}
                  </p>
                  <p className="mt-1 flex items-center gap-2 font-saiyan text-3xl text-dbz-yellow">
                    <Piece className="h-6 w-6" />
                    {formatZeni(state?.balance ?? 0, locale)}
                  </p>
                </>
              )}
              {loggedIn === false && (
                <a href="/signin" className="dbz-button mt-3 inline-flex text-sm">
                  {t("signIn")}
                </a>
              )}
              {loggedIn === null && soldeIndisponible && (
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="cible-44 mt-3 rounded-xl border border-dbz-orange/50 px-4 py-2 text-xs font-semibold text-dbz-orange hover:border-dbz-yellow hover:text-dbz-yellow"
                >
                  {t("retry")}
                </button>
              )}
            </div>
            <div className={`${surface} bg-black/30 px-4 py-3`}>
              <p className="text-[10px] uppercase tracking-[.2em] text-white/45">
                {t("priceIndex")}
              </p>
              {economy?.inflationEnabled ? (
                <p className="mt-1 text-sm text-white/80">
                  <strong className="font-saiyan text-xl text-white">
                    ×{format.number(index, ONE_DECIMAL)}
                  </strong>{" "}
                  <span className={economy.change7d > 0 ? "text-red-300" : "text-emerald-300"}>
                    {t("change7d", {
                      change: `${economy.change7d > 0 ? "+" : ""}${format.number(economy.change7d, ONE_DECIMAL)}`,
                    })}
                  </span>
                  <span className="block text-[11px] text-white/40">
                    {t("ceiling", { ceiling: format.number(economy.ceiling, ONE_DECIMAL) })}
                  </span>
                </p>
              ) : (
                <p className="mt-1 text-sm text-white/60">{t("pricesStable")}</p>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── Alertes du membre : gel et avis URSAF ────────────────────── */}
      {state?.frozen && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-200"
        >
          {t.rich("frozen", { strong: frozenStrong })}
        </div>
      )}
      {openNotices.length > 0 && (
        <section
          aria-labelledby="ursaf-title"
          className="rounded-xl border border-amber-400/50 bg-amber-400/[.07] p-4"
        >
          <h2 id="ursaf-title" className="text-sm font-semibold text-amber-200">
            {t("ursafTitle")}
          </h2>
          <ul className="mt-2 divide-y divide-amber-400/15 text-sm">
            {openNotices.map((n) => (
              <li
                key={n.reference}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="font-mono text-xs text-amber-100/80">{n.reference}</span>
                <span className="text-amber-100">
                  {n.status === "collected"
                    ? t("ursafCollected", { amount: formatZeni(n.collected, locale) })
                    : t("ursafNotice", {
                        amount: formatZeni(n.amount, locale),
                        rate: Math.round(n.rate * 100),
                      })}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-amber-100/60">{t("ursafFootnote")}</p>
        </section>
      )}

      {/* ── Repères canon ────────────────────────────────────────────── */}
      {canon.length > 0 && (
        <section aria-labelledby="canon-prices-title" className={`${surface} p-5`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="canon-prices-title" className="font-saiyan text-xl text-white">
              {t("canonTitle")}
            </h2>
            {economy?.parity && (
              <a
                href={economy.parity.source.url}
                className="text-xs text-white/50 underline-offset-4 hover:text-dbz-yellow hover:underline"
              >
                {t("parity")}
              </a>
            )}
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {canon
              .filter((p) => ["taxi", "capsule", "house", "aircar"].includes(p.key))
              .map((p) => (
                <li key={p.key}>
                  <a
                    href={p.source.url}
                    className="block h-full rounded-xl border border-white/10 bg-black/25 p-3 transition-colors hover:border-dbz-yellow"
                  >
                    <span className="block font-saiyan text-lg text-dbz-yellow">
                      {formatZeni(p.zeni, locale)}
                    </span>
                    <span className="block text-xs text-white/65">{p.label}</span>
                    <span className="mt-1 block text-[10px] text-white/35">{p.source.title}</span>
                  </a>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* ── Aperçu en direct ─────────────────────────────────────────── */}
      {selected && (
        <section
          className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]"
          aria-labelledby="shop-preview-title"
        >
          <div className={`${surface} p-5 md:p-7`}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[.2em] text-dbz-orange">
                  {t("previewEyebrow")}
                </p>
                <h2 id="shop-preview-title" className="mt-1 font-saiyan text-2xl text-white">
                  {selected.type === "card"
                    ? t("previewTitle.card")
                    : selected.type === "banner"
                      ? t("previewTitle.banner")
                      : selected.type === "title"
                        ? t("previewTitle.title")
                        : selected.type === "badge"
                          ? t("previewTitle.badge")
                          : t("previewTitle.color")}
                </h2>
              </div>
              <span className="rounded-xl border border-white/10 px-3 py-1 text-[10px] uppercase tracking-wider text-white/45">
                {t(`type.${selected.type}`)}
              </span>
            </div>

            {/* Aperçu dynamique adapté au type d'article */}
            {selected.type === "card" && (
              <div className="mt-6 overflow-hidden rounded-xl border border-white/15 bg-black p-4">
                <div className="relative aspect-[1000/360] w-full overflow-hidden rounded-lg border border-white/10">
                  {selected.preview ? (
                    <img src={selected.preview} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-r from-dbz-card to-dbz-bg" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent" />
                  <div className="absolute inset-y-0 left-4 flex items-center gap-4">
                    <div
                      className="h-14 w-14 sm:h-16 sm:w-16 rounded-full border-2 bg-black/60 flex items-center justify-center font-saiyan text-2xl text-white"
                      style={{
                        borderColor: (selected.meta?.accent as string) || "var(--color-dbz-orange)",
                      }}
                    >
                      {PREVIEW_AVATAR_GLYPH}
                    </div>
                    <div>
                      <p className="text-sm sm:text-base font-bold text-white">Son Goku</p>
                      <p className="text-[11px] sm:text-xs text-dbz-yellow font-scouter">
                        {t("previewCardStats")}
                      </p>
                      <span
                        className="mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                        style={{
                          background: `color-mix(in srgb, ${(selected.meta?.accent as string) || "var(--color-dbz-orange)"} 20%, transparent)`,
                          color: (selected.meta?.accent as string) || "var(--color-dbz-orange)",
                        }}
                      >
                        {selected.name}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {selected.type === "banner" && (
              <div className="mt-6 overflow-hidden rounded-xl border border-white/15 bg-black">
                {selected.preview ? (
                  <img src={selected.preview} alt="" className="aspect-[3/1] w-full object-cover" />
                ) : (
                  <div className="aspect-[3/1] flex items-center justify-center text-zinc-500">
                    {t("type.banner")}
                  </div>
                )}
              </div>
            )}

            {selected.type === "badge" && (
              <div className="mt-6 rounded-xl border border-fuchsia-500/30 bg-dbz-bg p-6 flex flex-col items-center justify-center text-center">
                {selected.preview ? (
                  <img
                    src={selected.preview}
                    alt=""
                    className="h-20 w-20 object-contain drop-shadow"
                  />
                ) : (
                  <span className="font-saiyan text-5xl text-fuchsia-400">{TYPE_KANJI.badge}</span>
                )}
                <p className="mt-3 font-semibold text-white">{selected.name}</p>
                <p className="text-xs text-zinc-400 mt-1">{t("badgeHint")}</p>
              </div>
            )}

            {selected.type === "title" && (
              <div className="mt-6 rounded-xl border border-purple-500/30 bg-dbz-bg p-6 text-center">
                <p className="text-[10px] uppercase tracking-widest text-purple-400 font-mono">
                  {t("titleEquipped")}
                </p>
                <p className="mt-2 font-serif italic text-xl font-bold text-amber-300">
                  {t("quoted", { name: selected.name })}
                </p>
                <p className="mt-3 text-xs text-zinc-400">{t("titleHint")}</p>
              </div>
            )}

            {selected.type === "color" && (
              <div
                className="mt-6 rounded-xl border bg-dbz-bg p-4"
                style={{ borderColor: `color-mix(in srgb, ${selectedColor} 33%, transparent)` }}
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full border border-white/20 bg-gradient-to-br from-dbz-orange to-dbz-yellow" />
                  <div>
                    <p className="font-semibold" style={{ color: selectedColor }}>
                      Son Goku <span className="text-white/40">{t("previewLevel")}</span>
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-white/35">
                      {t("previewChatMeta")}
                    </p>
                  </div>
                </div>
                <p
                  className="mt-4 rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm text-white/80"
                  style={{ "--sample-color": selectedColor } as CSSProperties}
                >
                  {t.rich("colorSample", { name: selected.name, strong: sampleStrong })}
                </p>
              </div>
            )}
          </div>
          <div className={`${surface} p-5 md:p-7`}>
            <p className="text-[10px] uppercase tracking-[.2em] text-dbz-orange">
              {t("selection")}
            </p>
            <h2 className="mt-1 font-saiyan text-2xl text-white">{selected.name}</h2>
            <p className="mt-3 text-sm leading-6 text-white/55">
              {selected.description || t("descriptionFallback")}
            </p>
            <PriceBlock item={selected} canon={canon} large />
          </div>
        </section>
      )}

      {/* ── Filtres ──────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          tabIndex={0}
          className="mobile-scroll-x flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="tablist"
          aria-label={t("filterLabel")}
          onKeyDown={onTablistKeyDown}
        >
          {(["all", ...TYPE_ORDER] as const).map((type) => (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={filter === type}
              tabIndex={filter === type ? 0 : -1}
              onClick={() => setFilter(type)}
              className={`cible-44 inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                filter === type
                  ? "border-dbz-yellow bg-dbz-yellow/15 text-dbz-yellow"
                  : "border-white/10 text-white/55 hover:border-dbz-yellow/60 hover:text-white"
              }`}
            >
              {type !== "all" && (
                <span aria-hidden className="font-saiyan text-[11px] opacity-70">
                  {TYPE_KANJI[type]}
                </span>
              )}
              {type === "all" ? t("filterAll") : t(`type.${type}`)}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="shop-search">
          {t("searchLabel")}
        </label>
        <input
          id="shop-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="min-h-11 rounded-xl border border-white/10 bg-dbz-card px-4 text-sm text-white outline-none placeholder:text-white/30 focus:border-dbz-yellow sm:w-64"
        />
      </div>
      {visibleItems.length === 0 && <VieEmpty kind="shop" />}

      {/* ── Catalogue ────────────────────────────────────────────────── */}
      {TYPE_ORDER.filter((kind) => grouped[kind]?.length).map((type) => {
        const list = grouped[type]!;
        const shouldTruncate =
          filter === "all" && !query.trim() && !expandedTypes[type] && list.length > 8;
        const displayed = shouldTruncate ? list.slice(0, 8) : list;
        return (
          <section key={type} aria-labelledby={`shop-${type}`}>
            <h2
              id={`shop-${type}`}
              className="mb-5 flex items-center gap-2 border-b border-white/10 pb-2 font-saiyan text-2xl uppercase text-dbz-orange"
            >
              <span aria-hidden className="text-dbz-yellow/70">
                {TYPE_KANJI[type]}
              </span>
              {t(`section.${type}`, { count: list.length })}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {displayed.map((it) => {
                const isOwned = owns(it);
                const isEquipped = equipped(it);
                const canAfford = (state?.balance ?? 0) >= priceOf(it);
                const isBusy = busy === it.key;
                const f = flash?.key === it.key ? flash : null;
                return (
                  <article
                    key={it.key}
                    className={`vie-glow group flex flex-col overflow-hidden rounded-xl border bg-dbz-card transition-colors hover:border-dbz-yellow ${
                      selected?.key === it.key ? "border-dbz-yellow/70" : "border-white/10"
                    }`}
                  >
                    {/* L'aperçu est le point d'entrée clavier de la sélection. */}
                    <button
                      type="button"
                      onClick={() => setSelectedKey(it.key)}
                      aria-pressed={selected?.key === it.key}
                      aria-label={t("previewItem", { name: it.name })}
                      className="block w-full text-left"
                    >
                      <ItemPreview item={it} />
                    </button>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="text-base font-bold leading-tight text-white">{it.name}</h3>
                      {it.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-white/50">{it.description}</p>
                      )}
                      <PriceBlock item={it} canon={canon} />
                      <div className="mt-auto pt-3">
                        {loggedIn !== true ? (
                          <div className="rounded-xl border border-white/10 p-2 text-center text-[11px] text-white/50">
                            {loggedIn === null && soldeIndisponible
                              ? t("purchaseUnavailable")
                              : t("signInRequired")}
                          </div>
                        ) : isEquipped ? (
                          // Un objet équipé restait figé sur un badge « Équipé » : impossible
                          // de revenir en arrière (vécu sur les bannières). Le badge est un
                          // bouton de retrait, l'état « équipé » reste lisible.
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void unequip(it)}
                            aria-label={t("unequipItem", { name: it.name })}
                            className="group/eq flex min-h-11 w-full items-center justify-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-2 text-sm font-bold text-emerald-300 transition-colors hover:border-red-400/60 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Chargement className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <Coche className="h-4 w-4 group-hover/eq:hidden" />
                                <span className="group-hover/eq:hidden">{t("equipped")}</span>
                                <span className="hidden group-hover/eq:inline">{t("unequip")}</span>
                              </>
                            )}
                          </button>
                        ) : isOwned ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void equip(it)}
                            className="dbz-button w-full justify-center disabled:opacity-50"
                          >
                            {isBusy ? <Chargement className="h-4 w-4 animate-spin" /> : t("equip")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy || !canAfford}
                            onClick={() => void buy(it)}
                            className="dbz-button w-full justify-center gap-1 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {isBusy ? (
                              <Chargement className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <Sac className="h-4 w-4" />
                                {canAfford ? t("buy") : t("insufficient")}
                              </>
                            )}
                          </button>
                        )}
                        {loggedIn && state && (
                          <button
                            type="button"
                            onClick={() => setGiftItem(it)}
                            className="mt-1.5 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
                          >
                            <Gift className="h-3 w-3 shrink-0" aria-hidden />
                            <span>{t("giftToMember")}</span>
                          </button>
                        )}
                        {f && (
                          <p
                            role="status"
                            className={`mt-1.5 text-center text-[11px] ${f.ok ? "text-emerald-300" : "text-red-300"}`}
                          >
                            {f.msg}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {shouldTruncate && (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setExpandedTypes((prev) => ({ ...prev, [type]: true }))}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-dbz-orange/45 bg-dbz-orange/15 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-200 transition hover:bg-dbz-orange/25"
                >
                  + {list.length - displayed.length} ({list.length})
                </button>
              </div>
            )}
          </section>
        );
      })}

      {/* ── Galerie d'images d'épisodes (GIF), Databooks & Tomes Manga ── */}
      <section className={`${surface} space-y-5 p-5 md:p-7`}>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="font-scouter text-[11px] uppercase tracking-[.22em] text-cyan-300">
              {t("mediaEyebrow")}
            </p>
            <h2 className="mt-1 font-saiyan text-3xl text-white">{t("mediaTitle")}</h2>
            <p className="mt-1 text-xs text-white/55">{t("mediaLead")}</p>
          </div>
          <input
            type="search"
            value={mediaQuery}
            onChange={(e) => setMediaQuery(e.target.value)}
            placeholder={t("mediaSearchPlaceholder")}
            className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-xs text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none sm:w-72"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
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
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  mediaKind === k
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                    : "border-white/10 bg-black/40 text-white/65 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            {["", "DB", "DBZ", "DBS", "DBGT", "DB_DAIMA"].map((ser) => (
              <button
                key={ser || "ALL"}
                type="button"
                onClick={() => setMediaSeries(ser)}
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                  mediaSeries === ser
                    ? "border-dbz-orange bg-dbz-orange/20 text-yellow-200"
                    : "border-white/10 bg-black/30 text-white/55 hover:text-white"
                }`}
              >
                {ser === "" ? t("allSeries") : ser === "DB_DAIMA" ? t("seriesDaima") : ser}
              </button>
            ))}
          </div>
        </div>

        {mediaFlash && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              mediaFlash.ok
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/40 bg-red-500/10 text-red-300"
            }`}
          >
            {mediaFlash.msg}
          </div>
        )}

        {mediaLoading && mediaItems.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-white/50">
            <Chargement className="h-4 w-4 animate-spin text-cyan-400" />
            {t("mediaLoading")}
          </div>
        ) : mediaItems.length === 0 ? (
          <p className="py-10 text-center text-xs text-white/45">{t("mediaEmpty")}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {mediaItems.map((item) => {
                const rarity = RARITY_META[item.rarity];
                const isOwned =
                  item.owned ||
                  Boolean(state?.owned.some((o) => o.type === "card_media" && o.key === item.key));
                const isBusy = buyingMediaKey === item.key;
                const canAfford = state ? state.balance >= item.price : false;
                return (
                  <article
                    key={item.key}
                    className={`flex flex-col overflow-hidden rounded-xl border bg-black/40 ${rarity.border}`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span
                        className={`absolute left-2 top-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${rarity.badge}`}
                      >
                        {rarity.label}
                      </span>
                      <span className="absolute right-2 top-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white/85">
                        {item.kind === "databook_cover"
                          ? t("kindDatabook")
                          : item.kind === "manga_cover"
                            ? t("kindManga")
                            : t("kindEpisode")}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div>
                        <p className="truncate text-xs font-bold text-white" title={item.title}>
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-white/50">{item.subtitle}</p>
                      </div>
                      <div className="mt-3">
                        {isOwned ? (
                          <span className="flex w-full items-center justify-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 py-1.5 text-xs font-semibold text-emerald-300">
                            <Coche className="h-3.5 w-3.5" /> {t("owned")}
                          </span>
                        ) : loggedIn === false ? (
                          <span className="block text-center text-[11px] text-white/45">
                            {t("signInToBuyShort", { price: formatZeni(item.price, locale) })}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy || !canAfford}
                            onClick={() => void buyMediaItem(item)}
                            className="w-full rounded-lg border border-dbz-orange/60 bg-dbz-orange/15 py-1.5 text-xs font-semibold text-dbz-orange transition hover:bg-dbz-orange/25 hover:text-yellow-200 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {isBusy
                              ? t("buying")
                              : t("buyWithPrice", { price: formatZeni(item.price, locale) })}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {mediaHasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={mediaLoading}
                  onClick={() => {
                    const nextOffset = mediaOffset + 36;
                    setMediaOffset(nextOffset);
                    void loadShopMedia({
                      kind: mediaKind,
                      series: mediaSeries,
                      q: mediaQuery,
                      offset: nextOffset,
                      append: true,
                    });
                  }}
                  className="rounded-xl border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-white hover:border-cyan-400/60 hover:bg-cyan-500/15 disabled:opacity-50"
                >
                  {mediaLoading ? t("mediaLoadingBtn") : t("loadMoreMedia")}
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {giftItem && (
        <ShopGiftModal
          itemKey={giftItem.key}
          itemName={giftItem.name}
          priceLabel={formatZeni(priceOf(giftItem), locale)}
          onClose={() => setGiftItem(null)}
          onGifted={(newBalance, recipientName) => {
            setState((prev) => (prev ? { ...prev, balance: newBalance } : prev));
            setFlash({
              key: giftItem.key,
              ok: true,
              msg: `🎁 « ${giftItem.name} » offert à ${recipientName} !`,
            });
          }}
        />
      )}
    </div>
  );
}

/** Prix du jour, prix de base barré s'il a bougé, et repère canon. */
function PriceBlock({
  item,
  canon,
  large = false,
}: {
  item: ShopItem;
  canon: readonly CanonPrice[];
  large?: boolean;
}) {
  const t = useTranslations("shop");
  const format = useFormatter();
  const locale = useLocale();
  const price = priceOf(item);
  const moved = price !== item.price;
  const eq = canonEquivalent(price, canon);
  return (
    <div className={`mt-3 border-t border-white/10 pt-3 ${large ? "mt-6 pt-4" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-white/40">
          {t("priceToday")}
        </span>
        <span className="text-right">
          {moved && <s className="mr-2 text-xs text-white/35">{formatZeni(item.price, locale)}</s>}
          <strong className={`font-saiyan text-dbz-yellow ${large ? "text-3xl" : "text-xl"}`}>
            {formatZeni(price, locale)}
          </strong>
        </span>
      </div>
      {eq && (
        <p className="mt-1 text-right text-[11px] text-white/40">
          ≈ {format.number(eq.times, ONE_DECIMAL)} × {eq.price.label}
        </p>
      )}
    </div>
  );
}

/** Aperçu « exemple si achat » selon le type d'article. */
function ItemPreview({ item }: { item: ShopItem }) {
  const t = useTranslations("shop");
  // 1. Badge : l'emblème vectoriel seul, centré
  if (item.type === "badge") {
    return (
      <div className="flex aspect-[16/9] items-center justify-center border-b border-white/10 bg-gradient-to-b from-fuchsia-950/20 to-black/60 p-3">
        {item.preview ? (
          <img
            src={item.preview}
            alt={item.name}
            loading="lazy"
            className="h-20 w-20 object-contain transition-transform duration-300 group-hover:scale-110 drop-shadow"
          />
        ) : (
          <span className="font-saiyan text-4xl text-fuchsia-400">
            {item.name.match(/[\u3400-\u9FFF]/)?.[0] ?? TYPE_KANJI.badge}
          </span>
        )}
      </div>
    );
  }

  // 2. Thème de carte de profil : aperçu de fond + pastille thème
  if (item.type === "card") {
    const accent = (item.meta?.accent as string) || "var(--color-dbz-yellow)";
    return (
      <div className="relative aspect-[16/9] overflow-hidden border-b border-white/10 bg-black">
        {item.preview ? (
          <img
            src={item.preview}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            className="h-full w-full"
            style={{
              background: `linear-gradient(135deg, color-mix(in srgb, ${accent} 27%, transparent), var(--color-dbz-bg))`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className="absolute bottom-2 left-2 flex items-center gap-2">
          <div
            className="h-7 w-7 rounded-full border bg-black/60 flex items-center justify-center text-xs font-bold"
            style={{ borderColor: accent, color: accent }}
          >
            {TYPE_KANJI.card}
          </div>
          <div>
            <div className="text-[11px] font-bold text-white leading-tight">{item.name}</div>
            <div className="text-[9px] text-white/50">{t("cardTheme")}</div>
          </div>
        </div>
        <span
          className="absolute right-2 top-2 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-black"
          style={{ background: accent }}
        >
          {t("themeTag")}
        </span>
      </div>
    );
  }

  // 3. Titre honorifique : plaque de titre stylisée
  if (item.type === "title") {
    return (
      <div className="relative flex aspect-[16/9] flex-col items-center justify-center border-b border-white/10 bg-gradient-to-br from-dbz-card via-black to-dbz-bg p-4 text-center">
        <span className="text-[9px] uppercase tracking-[.25em] text-purple-400 font-mono">
          {t("warriorTitle")}
        </span>
        <span className="mt-1.5 font-serif italic text-sm font-bold text-amber-200 line-clamp-2 px-2">
          {t("quoted", { name: item.name })}
        </span>
        <span className="absolute bottom-2 right-2 text-[10px] font-saiyan text-purple-400/50">
          {TYPE_KANJI.title}
        </span>
      </div>
    );
  }

  // 4. Bannière
  if (item.preview) {
    return (
      <div className="relative aspect-[16/9] overflow-hidden border-b border-white/10 bg-black">
        <img
          src={item.preview}
          alt={item.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute bottom-2 left-2 flex items-center gap-2">
          <div className="h-8 w-8 rounded-full border border-white/70 bg-white/20" />
          <div>
            <div className="h-2 w-16 rounded bg-white/70" />
            <div className="mt-1 h-1.5 w-10 rounded bg-dbz-yellow/80" />
          </div>
        </div>
        <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/70">
          {t("type.banner")}
        </span>
      </div>
    );
  }

  // 5. Couleur
  if (item.type === "color") {
    return (
      <div
        className="flex aspect-[16/9] items-center justify-center border-b border-white/10"
        style={{ background: item.roleColor ?? "var(--color-dbz-purple)" }}
      >
        <span className="rounded bg-black/40 px-2 py-1 text-xs font-bold uppercase tracking-widest text-white">
          {item.roleColor ?? t("nameColor")}
        </span>
      </div>
    );
  }

  return (
    <div className="flex aspect-[16/9] items-center justify-center gap-2 border-b border-white/10 bg-black/40">
      <span
        aria-hidden
        className="font-saiyan text-2xl"
        style={{ color: item.roleColor ?? "var(--color-dbz-amber)" }}
      >
        {TYPE_KANJI[item.type]}
      </span>
      <span
        className="rounded-xl border px-3 py-1 text-sm font-bold"
        style={{
          borderColor: item.roleColor ?? "var(--color-dbz-amber)",
          color: item.roleColor ?? "var(--color-dbz-amber)",
        }}
      >
        {item.name}
      </span>
    </div>
  );
}
