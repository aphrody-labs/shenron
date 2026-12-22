"use client";
/* oxlint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions, react/set-state-in-effect -- interactive card studio controls */

import {
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Chargement, Coche, Crayon, Croix, Etincelle, Sac } from "@aphrody/shenron-ui/icones";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { nowMs } from "@/lib/clock";
import {
  AVATAR_FRAME_OPTIONS,
  BANNER_OVERLAY_OPTIONS,
  BG_FILTER_OPTIONS,
  CANON_CARD_QUOTES,
  CARD_LAYOUT_OPTIONS,
  CARD_STAT_OPTIONS,
  CARD_STICKER_OPTIONS,
  DEFAULT_CARD_STYLE,
  RARITY_META,
  XP_GAUGE_OPTIONS,
  clampCropConfig,
  resolveShopColorVisual,
  sanitizeCardStyle,
  type CardBgFilter,
  type CardMediaItem,
  type CardStatKey,
  type CardStickerId,
  type ProfileCardCropConfig,
  type ProfileCardPreset,
  type ProfileCardStyleConfig,
} from "@/lib/profile-card-media";

interface EquippedState {
  card: string | null;
  badge: string | null;
  color: string | null;
  title: string | null;
  banner: string | null;
}

interface InventoryItem {
  type: string;
  key: string;
}

interface ShopCatalogItem {
  key: string;
  type: "card" | "badge" | "color" | "title" | "banner" | "quote";
  name: string;
  description: string | null;
  price: number;
  roleId?: string | null;
  roleName?: string | null;
  roleColor?: string | null;
  preview?: string;
}

type StudioTab = "background" | "style" | "color" | "badge" | "title";
type BackgroundFilter = "all" | "theme" | "banner" | "episode" | "databook" | "manga" | "owned";

const DEFAULT_CARD_THEMES = [
  {
    key: "card_default",
    id: "default",
    name: "DB Classic",
    accent: "#F3E603",
    preview: "/banners/banner-17.jpg",
  },
  {
    key: "card_goku",
    id: "goku",
    name: "Son Goku",
    accent: "#F85B1A",
    preview: "/banners/banner-08.jpg",
  },
  {
    key: "card_vegeta",
    id: "vegeta",
    name: "Prince Vegeta",
    accent: "#2955DC",
    preview: "/banners/banner-03.png",
  },
  {
    key: "card_kaio",
    id: "kaio",
    name: "Kaio-ken",
    accent: "#FA0011",
    preview: "/banners/banner-10.jpg",
  },
  {
    key: "card_ssj",
    id: "ssj",
    name: "Super Saiyan",
    accent: "#F9EE54",
    preview: "/banners/banner-04.jpg",
  },
  {
    key: "card_blue",
    id: "blue",
    name: "Super Saiyan Blue",
    accent: "#00E5FF",
    preview: "/banners/banner-15.jpg",
  },
  {
    key: "card_rose",
    id: "rose",
    name: "Super Saiyan Rosé",
    accent: "#FF4FB0",
    preview: "/banners/banner-16.png",
  },
  {
    key: "card_ultra",
    id: "ultra",
    name: "Ultra Instinct",
    accent: "#E5E9F0",
    preview: "/banners/banner-02.jpg",
  },
];

function sanitizeFilename(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "guerrier"
  );
}

async function renderCardUrlToPngBlob(url: string): Promise<Blob> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ct.includes("image/png")) return await res.blob();
  const svgText = await res.text();
  const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = "sync";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Impossible de charger le rendu SVG."));
      el.src = objectUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 2000;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponible.");
    ctx.drawImage(img, 0, 0, 2000, 720);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png", 1),
    );
    if (!pngBlob) throw new Error("Échec de l'encodage PNG.");
    return pngBlob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function cssFilterForBg(filter: CardBgFilter | undefined): string | undefined {
  switch (filter) {
    case "manga":
      return "grayscale(1) contrast(1.35)";
    case "retro":
      return "sepia(0.28) saturate(1.25) contrast(1.08)";
    case "aura":
      return "saturate(0.35)";
    case "blur":
      return "blur(3px)";
    default:
      return undefined;
  }
}

export function ProfileCardCustomizer({
  discordId,
  username,
  initialEquipped,
  initialCardUrl,
  isOwner,
  hasFusion = false,
}: {
  discordId: string;
  username: string;
  initialEquipped: Partial<EquippedState>;
  initialCardUrl: string;
  isOwner: boolean;
  hasFusion?: boolean;
}) {
  const tUi = useTranslations("uiInline");
  const router = useRouter();
  const t = useTranslations("profile.cardCustomizer");
  const locale = useLocale();
  const formatZ = (n: number) => formatZeni(n, locale);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>("background");
  const [discordPreviewMode, setDiscordPreviewMode] = useState(false);
  const [fusionView, setFusionView] = useState(false);
  /** Guards user edits against late initial `loadStudioData()` responses overwriting drafts. */
  const userDirtyRef = useRef(false);

  const [currentEquipped, setCurrentEquipped] = useState<EquippedState>({
    card: initialEquipped.card ?? null,
    badge: initialEquipped.badge ?? null,
    color: initialEquipped.color ?? null,
    title: initialEquipped.title ?? null,
    banner: initialEquipped.banner ?? null,
  });

  const [draftEquipped, setDraftEquipped] = useState<EquippedState>({
    card: initialEquipped.card ?? null,
    badge: initialEquipped.badge ?? null,
    color: initialEquipped.color ?? null,
    title: initialEquipped.title ?? null,
    banner: initialEquipped.banner ?? null,
  });

  const [savedBg, setSavedBg] = useState<ProfileCardCropConfig | null>(null);
  const [draftBg, setDraftBg] = useState<ProfileCardCropConfig | null>(null);

  const [savedStyle, setSavedStyle] = useState<ProfileCardStyleConfig>(DEFAULT_CARD_STYLE);
  const [draftStyle, setDraftStyle] = useState<ProfileCardStyleConfig>(DEFAULT_CARD_STYLE);
  const [presets, setPresets] = useState<ProfileCardPreset[]>([]);

  const [balance, setBalance] = useState<number | null>(null);
  const [ownedItems, setOwnedItems] = useState<InventoryItem[]>([]);
  const [catalog, setCatalog] = useState<ShopCatalogItem[]>([]);
  const [mediaCatalog, setMediaCatalog] = useState<CardMediaItem[]>([]);
  const [bgFilter, setBgFilter] = useState<BackgroundFilter>("all");
  const [mediaSeries, setMediaSeries] = useState<string>("");
  const [mediaSearch, setMediaSearch] = useState("");
  const [mediaLoading, setMediaLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [buyingKey, setBuyingKey] = useState<string | null>(null);
  const [quickColorBusy, setQuickColorBusy] = useState(false);
  const [quickColorMsg, setQuickColorMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const [pngError, setPngError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [previewTs, setPreviewTs] = useState<number>(() => Date.now());
  const [cardUrl, setCardUrl] = useState<string>(initialCardUrl);

  const cropBoxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origCropX: number;
    origCropY: number;
  } | null>(null);

  const displayedCardUrl = fusionView ? `/api/profile-card/${discordId}?mode=fusion` : cardUrl;

  const loadStudioData = useCallback(
    async (opts?: { kind?: BackgroundFilter; series?: string; q?: string; quiet?: boolean }) => {
      try {
        if (!opts?.quiet) setLoading(true);
        else setMediaLoading(true);
        const params = new URLSearchParams();
        const k = opts?.kind ?? bgFilter;
        const apiKind =
          k === "episode" || k === "databook" || k === "manga" || k === "owned" ? k : "all";
        params.set("kind", apiKind);
        const ser = opts?.series ?? mediaSeries;
        if (ser) params.set("series", ser);
        if ((opts?.q ?? mediaSearch).trim()) {
          params.set("q", (opts?.q ?? mediaSearch).trim());
        }
        const res = await fetch(`/api/profile-card/studio?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          balance?: number;
          equipped?: Partial<EquippedState>;
          owned?: InventoryItem[];
          shopItems?: ShopCatalogItem[];
          customBg?: ProfileCardCropConfig | null;
          style?: Partial<ProfileCardStyleConfig>;
          presets?: ProfileCardPreset[];
          mediaCatalog?: CardMediaItem[];
        };
        if (typeof data.balance === "number") setBalance(data.balance);
        if (data.equipped) {
          const eq: EquippedState = {
            card: data.equipped.card ?? null,
            badge: data.equipped.badge ?? null,
            color: data.equipped.color ?? null,
            title: data.equipped.title ?? null,
            banner: data.equipped.banner ?? null,
          };
          setCurrentEquipped(eq);
          if (!opts?.quiet && !userDirtyRef.current) setDraftEquipped(eq);
        }
        if (Array.isArray(data.owned)) setOwnedItems(data.owned);
        if (Array.isArray(data.shopItems)) setCatalog(data.shopItems);
        if ("customBg" in data) {
          setSavedBg(data.customBg ?? null);
          if (!opts?.quiet && !userDirtyRef.current) setDraftBg(data.customBg ?? null);
        }
        if (data.style) {
          const st = sanitizeCardStyle(data.style);
          setSavedStyle(st);
          if (!opts?.quiet && !userDirtyRef.current) setDraftStyle(st);
        }
        if (Array.isArray(data.presets)) setPresets(data.presets);
        if (Array.isArray(data.mediaCatalog)) setMediaCatalog(data.mediaCatalog);
      } catch {
        // Network error tolerated
      } finally {
        setLoading(false);
        setMediaLoading(false);
      }
    },
    [bgFilter, mediaSeries, mediaSearch],
  );

  useEffect(() => {
    if (isOwner) {
      void loadStudioData();
    }
  }, [isOwner]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen || !isOwner) return;
    if (bgFilter === "theme" || bgFilter === "banner") return;
    const t = setTimeout(() => {
      void loadStudioData({ kind: bgFilter, series: mediaSeries, q: mediaSearch, quiet: true });
    }, 220);
    return () => clearTimeout(t);
  }, [isOpen, isOwner, bgFilter, mediaSeries, mediaSearch, loadStudioData]);

  // Lock background scroll & support Escape close while the portaled studio modal is open.
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const isOwned = (type: string, key: string) => {
    if (type === "card" && (key === "card_default" || key === "default")) return true;
    if (type === "quote") {
      const bare = key.replace(/^quote_/, "");
      return ownedItems.some(
        (it) =>
          it.type === "quote" && (it.key === key || it.key === bare || it.key === `quote_${bare}`),
      );
    }
    const bare = key.replace(/^card_/, "");
    return ownedItems.some(
      (it) => it.type === type && (it.key === key || it.key === bare || it.key === `card_${bare}`),
    );
  };

  const bumpPreview = () => {
    setPreviewLoading(true);
    setPreviewTs(nowMs());
  };

  const handleSelectDraft = (type: keyof EquippedState, key: string | null) => {
    userDirtyRef.current = true;
    setDraftEquipped((prev) => ({ ...prev, [type]: key }));
    bumpPreview();
  };

  const updateDraftStyle = (patch: Partial<ProfileCardStyleConfig>) => {
    userDirtyRef.current = true;
    setDraftStyle((prev) => sanitizeCardStyle({ ...prev, ...patch }));
    bumpPreview();
  };

  const toggleSticker = (sid: CardStickerId) => {
    userDirtyRef.current = true;
    setDraftStyle((prev) => {
      const exists = prev.stickers.includes(sid);
      const next = exists
        ? prev.stickers.filter((s) => s !== sid)
        : [...prev.stickers.slice(-1), sid];
      return { ...prev, stickers: next };
    });
    bumpPreview();
  };

  const setStatSlot = (index: 0 | 1 | 2 | 3, value: CardStatKey) => {
    userDirtyRef.current = true;
    setDraftStyle((prev) => {
      const next = [...prev.stats] as [CardStatKey, CardStatKey, CardStatKey, CardStatKey];
      next[index] = value;
      return { ...prev, stats: next };
    });
    bumpPreview();
  };

  const handleDownloadPng = async () => {
    setDownloadingPng(true);
    setPngError(null);
    try {
      const pngBlob = await renderCardUrlToPngBlob(displayedCardUrl);
      const dlUrl = URL.createObjectURL(pngBlob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${fusionView ? "fusion-dbfr" : "carte-dbfr"}-${sanitizeFilename(username)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
    } catch (err) {
      setPngError(
        err instanceof Error ? `Export PNG impossible (${err.message})` : "Export PNG impossible.",
      );
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleCopyPng = async () => {
    setCopyMsg(null);
    setPngError(null);
    try {
      const pngBlob = await renderCardUrlToPngBlob(displayedCardUrl);
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
        setCopyMsg("Image PNG copiée ! Colle-la directement sur Discord (Ctrl+V).");
      } else {
        await navigator.clipboard.writeText(`${window.location.origin}${displayedCardUrl}`);
        setCopyMsg("Lien de ta carte copié dans le presse-papiers !");
      }
      setTimeout(() => setCopyMsg(null), 2800);
    } catch {
      try {
        await navigator.clipboard.writeText(`${window.location.origin}${displayedCardUrl}`);
        setCopyMsg("Lien de ta carte copié dans le presse-papiers !");
        setTimeout(() => setCopyMsg(null), 2800);
      } catch {
        setPngError("Copie dans le presse-papiers refusée par le navigateur.");
      }
    }
  };

  const handleQuickColorRole = async (colorKey: string | null) => {
    setQuickColorBusy(true);
    setQuickColorMsg(null);
    try {
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "equip_color", colorKey }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setQuickColorMsg({ ok: false, text: data.error || "Impossible de changer la couleur." });
        return;
      }
      setCurrentEquipped((prev) => ({ ...prev, color: colorKey }));
      setDraftEquipped((prev) => ({ ...prev, color: colorKey }));
      setCardUrl(`/api/profile-card/${discordId}?v=${Date.now()}`);
      setQuickColorMsg({
        ok: true,
        text: "Rôle de couleur Discord synchronisé en temps réel (≤ 2 s) !",
      });
    } catch {
      setQuickColorMsg({ ok: false, text: "Erreur réseau." });
    } finally {
      setQuickColorBusy(false);
    }
  };

  const handleBuyMedia = async (item: CardMediaItem) => {
    setBuyingKey(item.key);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy_media", mediaKey: item.key }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        balance?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || "Achat impossible." });
        return;
      }
      if (typeof data.balance === "number") setBalance(data.balance);
      setOwnedItems((prev) => [...prev, { type: "card_media", key: item.key }]);
      setMediaCatalog((prev) => prev.map((m) => (m.key === item.key ? { ...m, owned: true } : m)));
      setDraftBg({
        mediaKey: item.key,
        imageUrl: item.imageUrl,
        title: item.title,
        cropX: 50,
        cropY: 50,
        zoom: 1.15,
        opacity: 0.55,
        flipX: false,
        filter: "none",
      });
      bumpPreview();
      setStatusMsg({
        ok: true,
        text: `Image « ${item.title} » achetée (${formatZ(item.price)}) ! Ajuste le rognage puis enregistre.`,
      });
    } catch {
      setStatusMsg({ ok: false, text: "Erreur réseau lors de l'achat." });
    } finally {
      setBuyingKey(null);
    }
  };

  const handleBuyShopItem = async (item: ShopCatalogItem) => {
    setBuyingKey(item.key);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy_shop_item", itemKey: item.key }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        balance?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || "Achat impossible." });
        return;
      }
      if (typeof data.balance === "number") setBalance(data.balance);
      setOwnedItems((prev) => [...prev, { type: item.type, key: item.key }]);
      if (item.type === "quote") {
        const quoteId = item.key.replace(/^quote_/, "");
        updateDraftStyle({ quoteId });
      } else {
        handleSelectDraft(item.type, item.key);
      }
      setStatusMsg({
        ok: true,
        text: `« ${item.name} » débloqué (${formatZ(item.price)}) et sélectionné !`,
      });
    } catch {
      setStatusMsg({ ok: false, text: "Erreur réseau lors de l'achat." });
    } finally {
      setBuyingKey(null);
    }
  };

  const handleSavePreset = async (slot: 1 | 2 | 3) => {
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_preset",
          slot,
          name: `${draftEquipped.card || "DB"} · ${draftStyle.layout}`,
          equipped: draftEquipped,
          customBg: draftBg,
          style: draftStyle,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        presets?: ProfileCardPreset[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || "Impossible de sauvegarder le préset." });
        return;
      }
      if (Array.isArray(data.presets)) setPresets(data.presets);
      setStatusMsg({ ok: true, text: `Préset #${slot} sauvegardé !` });
    } catch {
      setStatusMsg({ ok: false, text: "Erreur réseau." });
    }
  };

  const handleLoadPreset = (preset: ProfileCardPreset) => {
    userDirtyRef.current = true;
    setDraftEquipped({ ...preset.equipped });
    setDraftBg(preset.customBg);
    setDraftStyle(sanitizeCardStyle(preset.style));
    bumpPreview();
    setStatusMsg({
      ok: true,
      text: `Préset #${preset.slot} (« ${preset.name} ») chargé en aperçu.`,
    });
  };

  const getLivePreviewUrl = () => {
    const params = new URLSearchParams();
    params.set("preview", "1");
    params.set("theme", draftEquipped.card ?? "");
    params.set("banner", draftEquipped.banner ?? "");
    params.set("badge", draftEquipped.badge ?? "");
    params.set("title", draftEquipped.title ?? "");
    params.set("color", draftEquipped.color ?? "");
    params.set("layout", draftStyle.layout);
    params.set("frame", draftStyle.avatarFrame);
    params.set("gauge", draftStyle.xpGauge);
    params.set("overlay", draftStyle.bannerOverlay);
    params.set("stickers", draftStyle.stickers.join(","));
    params.set("stats", draftStyle.stats.join(","));
    params.set("quote", draftStyle.quoteId ?? "");
    if (draftBg?.mediaKey) {
      params.set("bgKey", draftBg.mediaKey);
      params.set("bgX", String(draftBg.cropX));
      params.set("bgY", String(draftBg.cropY));
      params.set("bgZoom", String(draftBg.zoom));
      params.set("bgOpacity", String(draftBg.opacity));
      if (draftBg.flipX) params.set("bgFlipX", "1");
      if (draftBg.filter && draftBg.filter !== "none") params.set("bgFilter", draftBg.filter);
    } else {
      params.set("bgKey", "");
    }
    params.set("ts", String(previewTs));
    return `/api/profile-card/${discordId}?${params.toString()}`;
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_card",
          equipped: draftEquipped,
          customBg: draftBg,
          style: draftStyle,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        equipped?: EquippedState;
        customBg?: ProfileCardCropConfig | null;
        style?: ProfileCardStyleConfig;
      };
      if (!res.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || "Échec de la sauvegarde." });
        return;
      }
      const nextEq = data.equipped ?? draftEquipped;
      const nextBg = "customBg" in data ? (data.customBg ?? null) : draftBg;
      const nextStyle = data.style ? sanitizeCardStyle(data.style) : draftStyle;
      userDirtyRef.current = false;
      setCurrentEquipped({ ...nextEq });
      setDraftEquipped({ ...nextEq });
      setSavedBg(nextBg);
      setDraftBg(nextBg);
      setSavedStyle(nextStyle);
      setDraftStyle(nextStyle);
      setCardUrl(`/api/profile-card/${discordId}?v=${Date.now()}`);
      router.refresh();
      setStatusMsg({
        ok: true,
        text: "Ta carte officielle et ton rôle Discord ont été mis à jour en temps réel !",
      });
      setTimeout(() => {
        setIsOpen(false);
        setStatusMsg(null);
      }, 1100);
    } catch {
      setStatusMsg({ ok: false, text: "Erreur réseau lors de la sauvegarde." });
    } finally {
      setSaving(false);
    }
  };

  const onCropPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draftBg) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origCropX: draftBg.cropX,
      origCropY: draftBg.cropY,
    };
  };

  const onCropPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !cropBoxRef.current || !draftBg) return;
    userDirtyRef.current = true;
    const rect = cropBoxRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.startX) / Math.max(1, rect.width)) * 100;
    const dy = ((e.clientY - dragRef.current.startY) / Math.max(1, rect.height)) * 100;
    const clamped = clampCropConfig({
      cropX: dragRef.current.origCropX - dx,
      cropY: dragRef.current.origCropY - dy,
      zoom: draftBg.zoom,
      opacity: draftBg.opacity,
      flipX: draftBg.flipX,
      filter: draftBg.filter,
    });
    setDraftBg((prev) => (prev ? { ...prev, ...clamped } : prev));
  };

  const onCropPointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    bumpPreview();
  };

  const bgChanged =
    (draftBg?.mediaKey ?? null) !== (savedBg?.mediaKey ?? null) ||
    (draftBg?.cropX ?? 50) !== (savedBg?.cropX ?? 50) ||
    (draftBg?.cropY ?? 50) !== (savedBg?.cropY ?? 50) ||
    (draftBg?.zoom ?? 1.15) !== (savedBg?.zoom ?? 1.15) ||
    (draftBg?.opacity ?? 0.55) !== (savedBg?.opacity ?? 0.55) ||
    Boolean(draftBg?.flipX) !== Boolean(savedBg?.flipX) ||
    (draftBg?.filter ?? "none") !== (savedBg?.filter ?? "none");

  const styleChanged = JSON.stringify(draftStyle) !== JSON.stringify(savedStyle);

  const hasChanges =
    draftEquipped.card !== currentEquipped.card ||
    draftEquipped.badge !== currentEquipped.badge ||
    draftEquipped.title !== currentEquipped.title ||
    draftEquipped.color !== currentEquipped.color ||
    draftEquipped.banner !== currentEquipped.banner ||
    bgChanged ||
    styleChanged;

  const catalogByType = (type: ShopCatalogItem["type"]) => catalog.filter((it) => it.type === type);
  const colorItems = catalogByType("color");
  const ownedColors = colorItems.filter((c) => isOwned("color", c.key));
  const activeColorItem = colorItems.find((c) => c.key === currentEquipped.color) ?? null;
  const draftColorItem = colorItems.find((c) => c.key === draftEquipped.color) ?? null;

  return (
    <figure
      data-studio-open={isOpen ? "true" : undefined}
      className="relative rounded-2xl border border-white/10 bg-black/25 p-3 md:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="font-scouter text-[11px] uppercase tracking-[.18em] text-white/55">
          {fusionView ? t("fusionViewTitle") : t("officialCardTitle")}
        </figcaption>
        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("background");
                setIsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/60 bg-dbz-orange/15 px-3 py-1 text-xs font-semibold text-dbz-orange transition hover:border-yellow-300 hover:bg-dbz-orange/25 hover:text-yellow-200"
            >
              <Crayon className="h-3 w-3" />
              {t("studioButton")}
            </button>
          )}
          {hasFusion && (
            <button
              type="button"
              onClick={() => setFusionView((v) => !v)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                fusionView
                  ? "border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-200"
                  : "border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200 hover:bg-fuchsia-500/20"
              }`}
            >
              {fusionView ? t("soloCardBtn") : t("duoFusionBtn")}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloadingPng}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white transition hover:border-dbz-orange/60 hover:bg-dbz-orange/15 hover:text-yellow-200 disabled:opacity-50"
          >
            {downloadingPng ? (
              <>
                <Chargement className="h-3 w-3 animate-spin" />
                {t("pngShort")}
              </>
            ) : (
              <>{t("downloadPng")}</>
            )}
          </button>
          <button
            type="button"
            onClick={handleCopyPng}
            className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/80 transition hover:border-cyan-400/60 hover:text-cyan-200"
            title={t("copyPngTitle")}
          >
            {t("copy")}
          </button>
          <a
            href={displayedCardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-white/50 hover:text-dbz-orange"
            title={t("openInNewTabTitle")}
          >
            {t("openLink")}
          </a>
        </div>
      </div>

      {copyMsg && (
        <p className="mb-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
          {copyMsg}
        </p>
      )}
      {pngError && (
        <p className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-300">
          {pngError}
        </p>
      )}

      {/* Carte de profil principale (format officiel 1000x360 identique au bot Discord) */}
      <div className="relative overflow-hidden rounded-xl border border-dbz-orange/20">
        <img
          src={displayedCardUrl}
          alt={t("cardAltName", { username })}
          width="1000"
          height="360"
          fetchPriority="high"
          className="aspect-[1000/360] w-full object-cover transition-opacity duration-300"
        />
      </div>

      {/* Sélecteur rapide de rôle de couleur de pseudo Discord */}
      {isOwner && (
        <div className="mt-3 rounded-xl border border-white/10 bg-black/35 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-scouter text-[10px] uppercase tracking-wider text-white/50">
                {t("discordColorLabel")}
              </span>
              <span
                className="font-bold"
                style={{
                  color: activeColorItem
                    ? resolveShopColorVisual(
                        activeColorItem.key,
                        activeColorItem.name,
                        activeColorItem.roleColor,
                      ).hex
                    : "#ffffff",
                }}
              >
                @{username}
              </span>
              {activeColorItem && (
                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-white/70">
                  {activeColorItem.name}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab("color");
                setIsOpen(true);
              }}
              className="text-[11px] font-semibold text-dbz-orange hover:text-yellow-200"
            >
              {t("allColorsCount", { count: colorItems.length })}
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={quickColorBusy}
              onClick={() => void handleQuickColorRole(null)}
              className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                !currentEquipped.color
                  ? "border-dbz-orange bg-dbz-orange/20 font-semibold text-yellow-200"
                  : "border-white/10 bg-black/40 text-white/70 hover:border-white/30"
              }`}
            >
              {t("defaultBtn")}
            </button>
            {ownedColors.map((col) => {
              const active = currentEquipped.color === col.key;
              return (
                <button
                  key={col.key}
                  type="button"
                  disabled={quickColorBusy}
                  onClick={() => void handleQuickColorRole(col.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                    active
                      ? "border-dbz-orange bg-dbz-orange/20 font-semibold text-white"
                      : "border-white/10 bg-black/40 text-white/80 hover:border-white/30"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/30"
                    style={{
                      background:
                        resolveShopColorVisual(col.key, col.name, col.roleColor).gradient ??
                        resolveShopColorVisual(col.key, col.name, col.roleColor).hex,
                    }}
                  />
                  {col.name}
                </button>
              );
            })}
            {ownedColors.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("color");
                  setIsOpen(true);
                }}
                className="text-[11px] text-white/50 hover:text-dbz-orange"
              >
                {t("noColorUnlocked")}
              </button>
            )}
          </div>

          {quickColorMsg && (
            <p
              className={`mt-2 text-[11px] ${
                quickColorMsg.ok ? "text-emerald-300" : "text-red-300"
              }`}
            >
              {quickColorMsg.text}
            </p>
          )}
        </div>
      )}

      <p className="mt-3 text-center text-xs text-white/40">{t("discordModelFooter")}</p>

      {/* MODAL / STUDIO INTERACTIF COMPLET (portaled to document.body to escape .profile-card-holo 3D transform containing block) */}
      {isOpen &&
        isOwner &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsOpen(false);
            }}
            className="fixed inset-0 z-[999] flex items-center justify-center overflow-y-auto bg-black/88 p-3 sm:p-6"
          >
            <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-dbz-orange/40 bg-[#14120e] shadow-2xl">
              {/* En-tête Modal */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                <div className="flex items-center gap-2">
                  <Etincelle className="h-5 w-5 text-dbz-orange" />
                  <h2 className="font-saiyan text-2xl text-white">{t("officialStudioTitle")}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDiscordPreviewMode((v) => !v)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      discordPreviewMode
                        ? "border-indigo-400 bg-indigo-500/25 text-indigo-200"
                        : "border-white/15 bg-white/5 text-white/70 hover:text-white"
                    }`}
                  >
                    {discordPreviewMode ? t("viewStudio") : t("viewDiscord")}
                  </button>
                  {balance !== null && (
                    <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-200">
                      {t("balanceLabel", { amount: formatZ(balance) })}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                    aria-label={t("closeAria")}
                  >
                    <Croix className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Corps de l'éditeur */}
              <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
                {/* 1. Aperçu Temps Réel (Studio ou Simulation Discord #313338) */}
                <div
                  className={`rounded-xl border p-3 sm:p-4 ${
                    discordPreviewMode
                      ? "border-indigo-500/35 bg-[#313338]"
                      : "border-white/10 bg-black/50"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    {discordPreviewMode ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded bg-indigo-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {t("discordAppBadge")}
                        </span>
                        <span className="font-bold text-amber-300">Shenron</span>
                        <span className="text-zinc-400">
                          {t.rich("discordPreviewUsage", {
                            username,
                            code: (chunks) => <code className="text-indigo-300">{chunks}</code>,
                            user: (chunks) => (
                              <strong
                                style={{
                                  color: draftColorItem
                                    ? resolveShopColorVisual(
                                        draftColorItem.key,
                                        draftColorItem.name,
                                        draftColorItem.roleColor,
                                      ).hex
                                    : "#ffffff",
                                }}
                              >
                                {chunks}
                              </strong>
                            ),
                          })}
                        </span>
                      </div>
                    ) : (
                      <span className="font-scouter text-[10px] uppercase tracking-widest text-dbz-orange">
                        {t("officialPreviewLabel")}
                      </span>
                    )}
                    {previewLoading && (
                      <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                        <Chargement className="h-3 w-3 animate-spin text-dbz-orange" />
                        {t("kiRendering")}
                      </span>
                    )}
                  </div>

                  <div className="relative aspect-[1000/360] w-full overflow-hidden rounded-lg border border-dbz-orange/30 bg-black">
                    <img
                      src={getLivePreviewUrl()}
                      alt={t("previewAlt")}
                      onLoad={() => setPreviewLoading(false)}
                      onError={() => setPreviewLoading(false)}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  {/* Barre rapide des 3 Présets (Loadouts) */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                    <span className="font-scouter text-[10px] uppercase tracking-wider text-white/50">
                      {t("presetsLabel")}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {([1, 2, 3] as const).map((slot) => {
                        const existing = presets.find((p) => p.slot === slot);
                        return (
                          <div
                            key={slot}
                            className="inline-flex items-center overflow-hidden rounded-lg border border-white/15 bg-black/40"
                          >
                            {existing && (
                              <button
                                type="button"
                                onClick={() => handleLoadPreset(existing)}
                                className="px-2 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                                title={t("loadPresetTitle", { name: existing.name })}
                              >
                                {t("presetSlotName", { slot, name: existing.name })}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleSavePreset(slot)}
                              className="border-l border-white/10 px-2 py-1 text-[10px] text-white/65 hover:bg-white/10 hover:text-white"
                              title={t("savePresetTitle", { slot })}
                            >
                              {existing ? t("updatePreset") : t("savePresetSlot", { slot })}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {statusMsg && (
                  <div
                    className={`flex items-center gap-2 rounded-xl p-3 text-sm font-medium ${
                      statusMsg.ok
                        ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border border-red-500/40 bg-red-500/10 text-red-300"
                    }`}
                  >
                    {statusMsg.ok && <Coche className="h-4 w-4 shrink-0" />}
                    <span>{statusMsg.text}</span>
                  </div>
                )}

                {loading && (
                  <div className="flex items-center justify-center gap-2 rounded-lg border border-white/5 bg-black/30 py-3 text-xs text-zinc-400">
                    <Chargement className="h-4 w-4 animate-spin text-dbz-orange" />
                    {t("loadingInventory")}
                  </div>
                )}

                {/* 2. Onglets (Fond de carte unifié : Thèmes + Bannières + Épisodes + Databooks + Manga) */}
                <div className="flex gap-2 overflow-x-auto border-b border-white/10 pb-2">
                  {(
                    [
                      ["background", t("tabBackground")],
                      ["style", t("tabStyle")],
                      ["color", t("tabColorsCount", { count: colorItems.length })],
                      ["badge", t("tabBadgesCount", { count: catalogByType("badge").length })],
                      ["title", t("tabTitlesCount", { count: catalogByType("title").length })],
                    ] as const
                  ).map(([tabKey, label]) => (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => setActiveTab(tabKey)}
                      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        activeTab === tabKey
                          ? "border border-dbz-orange/60 bg-dbz-orange/20 text-yellow-200"
                          : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* --- ONGLET STYLE & MISE EN PAGE --- */}
                {activeTab === "style" && (
                  <div className="space-y-5">
                    {/* Layouts */}
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-200">
                        {t("styleSec1")}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 md:grid-cols-5">
                        {CARD_LAYOUT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraftStyle({ layout: opt.id })}
                            className={`rounded-xl border p-2.5 text-left transition ${
                              draftStyle.layout === opt.id
                                ? "border-dbz-orange bg-dbz-orange/20 text-white"
                                : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30"
                            }`}
                          >
                            <p className="text-xs font-bold">{opt.label}</p>
                            <p className="mt-0.5 text-[10px] text-zinc-400">{opt.description}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Cadres d'avatar */}
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-cyan-200">
                        {t("styleSec2")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {AVATAR_FRAME_OPTIONS.map((fr) => (
                          <button
                            key={fr.id}
                            type="button"
                            onClick={() => updateDraftStyle({ avatarFrame: fr.id })}
                            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                              draftStyle.avatarFrame === fr.id
                                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                                : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30"
                            }`}
                          >
                            {fr.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Voile / Filtre par-dessus la bannière */}
                    <div>
                      <p className="mb-1 text-xs font-bold uppercase tracking-wider text-amber-200">
                        {t("styleBannerOverlay")}
                      </p>
                      <p className="mb-2 text-[11px] text-zinc-400">
                        {t("styleBannerOverlayHelp")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {BANNER_OVERLAY_OPTIONS.map((ov) => (
                          <button
                            key={ov.id}
                            type="button"
                            onClick={() => updateDraftStyle({ bannerOverlay: ov.id })}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                              draftStyle.bannerOverlay === ov.id
                                ? "border-amber-400 bg-amber-500/20 text-white"
                                : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30"
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-white/25"
                              style={{ background: ov.swatch }}
                            />
                            {ov.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Jauge XP Kikoha */}
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-sky-200">
                        {t("styleSec3")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {XP_GAUGE_OPTIONS.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => updateDraftStyle({ xpGauge: g.id })}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                              draftStyle.xpGauge === g.id
                                ? "border-sky-400 bg-sky-500/20 text-white"
                                : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30"
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ background: g.color }}
                            />
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Stickers / Kanjis (max 2) */}
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-fuchsia-200">
                        {t("styleSec4")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {CARD_STICKER_OPTIONS.map((st) => {
                          const active = draftStyle.stickers.includes(st.id);
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => toggleSticker(st.id)}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                active
                                  ? "border-fuchsia-400 bg-fuchsia-500/20 text-white"
                                  : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30"
                              }`}
                            >
                              <span style={{ color: st.color }}>{st.glyph}</span>
                              {st.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4 Statistiques affichées */}
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-200">
                        {t("styleSec5")}
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {([0, 1, 2, 3] as const).map((idx) => (
                          <label key={idx} className="space-y-1 text-[11px] text-zinc-400">
                            <span>{t("styleColumnN", { index: idx + 1 })}</span>
                            <select
                              value={draftStyle.stats[idx]}
                              onChange={(e) => setStatSlot(idx, e.target.value as CardStatKey)}
                              className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                            >
                              {CARD_STAT_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Devise canonique du manga (payante en boutique) */}
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
                          {t("styleSec6")}
                        </p>
                        <Link
                          href="/shop"
                          className="text-[11px] font-semibold text-dbz-orange hover:text-dbz-yellow hover:underline"
                        >
                          {t("fullShopLink")}
                        </Link>
                      </div>
                      <select
                        aria-label={tUi("a11y_select_field")}
                        value={draftStyle.quoteId ?? ""}
                        onChange={(e) => {
                          const nextQuote = e.target.value || null;
                          if (
                            nextQuote &&
                            nextQuote !== savedStyle.quoteId &&
                            !isOwned("quote", `quote_${nextQuote}`)
                          ) {
                            setStatusMsg({
                              ok: false,
                              text: "Cette citation s'achète dans la Boutique lors de sa rotation quotidienne.",
                            });
                            return;
                          }
                          setStatusMsg(null);
                          updateDraftStyle({ quoteId: nextQuote });
                        }}
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      >
                        <option value="">{t("defaultXpProgress")}</option>
                        {CANON_CARD_QUOTES.map((q) => {
                          const unlocked = q.id === savedStyle.quoteId || isOwned("quote", q.key);
                          return (
                            <option key={q.id} value={q.id} disabled={!unlocked}>
                              {unlocked ? "" : `[${formatZ(q.price)}] `}
                              {q.text} — {q.source}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                )}

                {/* --- ONGLET UNIFIÉ : FOND DE CARTE (THÈMES + BANNIÈRES + ÉPISODES + DATABOOKS + MANGA + ROGNAGE) --- */}
                {activeTab === "background" && (
                  <div className="space-y-4">
                    {draftBg ? (
                      <div className="space-y-3 rounded-xl border border-cyan-500/35 bg-black/50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-cyan-200">
                              {t("interactiveCropTitle", {
                                name: draftBg.title || draftBg.mediaKey,
                              })}
                            </p>
                            <p className="text-[11px] text-zinc-400">{t("interactiveCropHelp")}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                userDirtyRef.current = true;
                                setDraftBg((prev) =>
                                  prev ? { ...prev, flipX: !prev.flipX } : prev,
                                );
                                bumpPreview();
                              }}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                draftBg.flipX
                                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                                  : "border-white/15 text-white/80 hover:bg-white/10"
                              }`}
                            >
                              {t("mirrorBtn")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftBg((prev) =>
                                  prev ? { ...prev, cropX: 50, cropY: 50, zoom: 1.15 } : prev,
                                );
                                bumpPreview();
                              }}
                              className="rounded-lg border border-white/15 px-2 py-1 text-[11px] text-white/80 hover:bg-white/10"
                            >
                              {t("centerBtn")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftBg((prev) =>
                                  prev ? { ...prev, cropX: 80, cropY: 35, zoom: 1.45 } : prev,
                                );
                                bumpPreview();
                              }}
                              className="rounded-lg border border-white/15 px-2 py-1 text-[11px] text-white/80 hover:bg-white/10"
                            >
                              {t("focusRightBtn")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                userDirtyRef.current = true;
                                setDraftBg(null);
                                bumpPreview();
                              }}
                              className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300 hover:bg-red-500/20"
                            >
                              {t("removeBtn")}
                            </button>
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
                          <div
                            ref={cropBoxRef}
                            onPointerDown={onCropPointerDown}
                            onPointerMove={onCropPointerMove}
                            onPointerUp={onCropPointerUp}
                            onPointerCancel={onCropPointerUp}
                            className="relative aspect-[1000/360] w-full cursor-grab select-none overflow-hidden rounded-lg border-2 border-cyan-400/60 bg-black active:cursor-grabbing touch-none"
                          >
                            <img
                              src={draftBg.imageUrl}
                              alt={draftBg.title || "Rognage"}
                              draggable={false}
                              className="pointer-events-none h-full w-full object-cover"
                              style={{
                                objectPosition: `${draftBg.cropX}% ${draftBg.cropY}%`,
                                transform: `scale(${draftBg.zoom}) scaleX(${draftBg.flipX ? -1 : 1})`,
                                transformOrigin: `${draftBg.cropX}% ${draftBg.cropY}%`,
                                opacity: draftBg.opacity,
                                filter: cssFilterForBg(draftBg.filter),
                              }}
                            />
                            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                              {Array.from({ length: 9 }).map((_, idx) => (
                                <div key={idx} className="border border-white/10" />
                              ))}
                            </div>
                            <div
                              className="pointer-events-none absolute rounded-full border-2 border-dashed border-amber-300/60 bg-black/20"
                              style={{ left: "4.4%", top: "16.1%", width: "16%", height: "44.4%" }}
                            />
                            <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                              {t("cropCoords", {
                                x: draftBg.cropX,
                                y: draftBg.cropY,
                                zoom: draftBg.zoom.toFixed(2),
                              })}
                            </span>
                          </div>

                          <div className="flex flex-col justify-center space-y-3">
                            <label className="block space-y-1 text-xs">
                              <div className="flex justify-between text-zinc-300">
                                <span>{t("zoomLabel")}</span>
                                <span className="font-mono text-cyan-300">
                                  {draftBg.zoom.toFixed(2)}×
                                </span>
                              </div>
                              <input
                                type="range"
                                min={1}
                                max={3}
                                step={0.05}
                                value={draftBg.zoom}
                                onChange={(e) => {
                                  userDirtyRef.current = true;
                                  setDraftBg((prev) =>
                                    prev ? { ...prev, zoom: Number(e.target.value) } : prev,
                                  );
                                }}
                                onMouseUp={bumpPreview}
                                onTouchEnd={bumpPreview}
                                className="w-full accent-cyan-400"
                              />
                            </label>

                            <label className="block space-y-1 text-xs">
                              <div className="flex justify-between text-zinc-300">
                                <span>{t("opacityLabel")}</span>
                                <span className="font-mono text-cyan-300">
                                  {Math.round(draftBg.opacity * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0.2}
                                max={0.85}
                                step={0.05}
                                value={draftBg.opacity}
                                onChange={(e) => {
                                  userDirtyRef.current = true;
                                  setDraftBg((prev) =>
                                    prev ? { ...prev, opacity: Number(e.target.value) } : prev,
                                  );
                                }}
                                onMouseUp={bumpPreview}
                                onTouchEnd={bumpPreview}
                                className="w-full accent-cyan-400"
                              />
                            </label>

                            <div className="space-y-1">
                              <span className="text-[11px] text-zinc-300">
                                {t("visualFilterLabel")}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {BG_FILTER_OPTIONS.map((fx) => (
                                  <button
                                    key={fx.id}
                                    type="button"
                                    onClick={() => {
                                      userDirtyRef.current = true;
                                      setDraftBg((prev) =>
                                        prev ? { ...prev, filter: fx.id } : prev,
                                      );
                                      bumpPreview();
                                    }}
                                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                                      (draftBg.filter ?? "none") === fx.id
                                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                                        : "border-white/10 bg-black/40 text-zinc-400 hover:text-white"
                                    }`}
                                  >
                                    {fx.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-zinc-400">
                        {t("emptyBgHelp")}
                      </p>
                    )}

                    {/* Voile / Teinte par-dessus la bannière (accessible aussi depuis Arrière-plan) */}
                    <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                          {t("styleBannerOverlay")}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {t("styleBannerOverlayHelp")}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {BANNER_OVERLAY_OPTIONS.map((ov) => (
                          <button
                            key={ov.id}
                            type="button"
                            onClick={() => updateDraftStyle({ bannerOverlay: ov.id })}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                              draftStyle.bannerOverlay === ov.id
                                ? "border-amber-400 bg-amber-500/20 text-white"
                                : "border-white/10 bg-black/40 text-zinc-300 hover:border-white/30"
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-white/25"
                              style={{ background: ov.swatch }}
                            />
                            {ov.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Filtres unifiés & recherche catalogue */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ["all", t("bgFilterAll")],
                            ["theme", t("bgFilterTheme")],
                            ["banner", t("bgFilterBanner")],
                            ["episode", t("bgFilterEpisode")],
                            ["databook", t("bgFilterDatabook")],
                            ["manga", t("bgFilterManga")],
                            ["owned", t("bgFilterOwned")],
                          ] as const
                        ).map(([k, label]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setBgFilter(k)}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                              bgFilter === k
                                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                                : "border-white/10 bg-black/40 text-zinc-400 hover:text-white"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <input
                        aria-label={t("mediaSearchPlaceholder")}
                        type="search"
                        value={mediaSearch}
                        onChange={(e) => setMediaSearch(e.target.value)}
                        placeholder={t("mediaSearchPlaceholder")}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none sm:w-72"
                      />
                    </div>

                    {/* Filtre par série (épisodes & manga) */}
                    {(bgFilter === "all" || bgFilter === "episode" || bgFilter === "manga") && (
                      <div className="flex flex-wrap gap-1">
                        {["", "DB", "DBZ", "DBS", "DBGT", "DB_DAIMA"].map((ser) => (
                          <button
                            key={ser || "ALL"}
                            type="button"
                            onClick={() => setMediaSeries(ser)}
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                              mediaSeries === ser
                                ? "border-dbz-orange bg-dbz-orange/20 text-yellow-200"
                                : "border-white/10 bg-black/30 text-zinc-400 hover:text-white"
                            }`}
                          >
                            {ser === ""
                              ? t("allSeries")
                              : ser === "DB_DAIMA"
                                ? t("seriesDaima")
                                : ser}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Section 1 : Thèmes officiels (DB Classic, Goku, Vegeta, SSJ, Blue, Rosé, Ultra) */}
                    {(bgFilter === "all" || bgFilter === "theme" || bgFilter === "owned") && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90">
                          {t("officialThemesCount", { count: DEFAULT_CARD_THEMES.length })}
                        </p>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {DEFAULT_CARD_THEMES.filter((th) => {
                            const owned = isOwned("card", th.key) || isOwned("card", th.id);
                            if (bgFilter === "owned" && !owned) return false;
                            if (
                              mediaSearch.trim() &&
                              !th.name.toLowerCase().includes(mediaSearch.trim().toLowerCase())
                            ) {
                              return false;
                            }
                            return true;
                          }).map((theme) => {
                            const owned = isOwned("card", theme.key) || isOwned("card", theme.id);
                            const shopEntry = catalog.find(
                              (c) =>
                                c.type === "card" && (c.key === theme.key || c.key === theme.id),
                            );
                            const hasNonThemeBg =
                              Boolean(draftBg && !draftBg.mediaKey.startsWith("theme:")) ||
                              Boolean(draftEquipped.banner);
                            const isSelected =
                              draftBg?.mediaKey === `theme:${theme.id}` ||
                              (!hasNonThemeBg &&
                                (draftEquipped.card === theme.id ||
                                  draftEquipped.card === theme.key ||
                                  (!draftEquipped.card && theme.id === "default")));

                            return (
                              <div
                                key={theme.id}
                                onClick={() => {
                                  if (!owned) {
                                    setStatusMsg({
                                      ok: false,
                                      text: `Le thème « ${theme.name} » doit être acheté dans la Boutique avant d'être équipé.`,
                                    });
                                    return;
                                  }
                                  userDirtyRef.current = true;
                                  setStatusMsg(null);
                                  // Un seul fond actif par carte : choisir un thème officiel retire toute bannière ou image personnalisée.
                                  setDraftEquipped((prev) => ({
                                    ...prev,
                                    card: theme.id === "default" ? null : theme.id,
                                    banner: null,
                                  }));
                                  setDraftBg(null);
                                  bumpPreview();
                                }}
                                className={`group relative cursor-pointer overflow-hidden rounded-xl border p-2 transition-all ${
                                  isSelected
                                    ? "border-amber-400 bg-amber-500/10"
                                    : owned
                                      ? "border-white/10 bg-black/40 hover:border-white/30"
                                      : "border-dashed border-zinc-700 bg-black/25 hover:border-amber-400/50"
                                }`}
                              >
                                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-black/60">
                                  <img
                                    src={theme.preview}
                                    alt={theme.name}
                                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                                  <span
                                    className="absolute bottom-1.5 left-2 text-[10px] font-bold"
                                    style={{ color: theme.accent }}
                                  >
                                    {theme.name}
                                  </span>
                                </div>
                                <div className="mt-1.5 flex items-center justify-between gap-1 text-xs">
                                  {isSelected ? (
                                    <span className="flex items-center gap-1 text-[10px] font-bold text-amber-400">
                                      <Coche className="h-3 w-3" />{" "}
                                      {owned ? t("active") : t("preview")}
                                    </span>
                                  ) : owned ? (
                                    <span className="text-[10px] text-zinc-400">{t("owned")}</span>
                                  ) : shopEntry ? (
                                    <button
                                      type="button"
                                      disabled={buyingKey === shopEntry.key}
                                      onClick={(e: MouseEvent) => {
                                        e.stopPropagation();
                                        void handleBuyShopItem(shopEntry);
                                      }}
                                      className="text-[10px] font-semibold text-dbz-orange hover:text-yellow-200"
                                    >
                                      {buyingKey === shopEntry.key ? "…" : formatZ(shopEntry.price)}
                                    </button>
                                  ) : (
                                    <span className="text-[10px] text-zinc-500">
                                      {t("shopTag")}
                                    </span>
                                  )}
                                  {owned && (
                                    <button
                                      type="button"
                                      onClick={(e: MouseEvent) => {
                                        e.stopPropagation();
                                        userDirtyRef.current = true;
                                        setDraftEquipped((prev) => ({
                                          ...prev,
                                          card: theme.id === "default" ? null : theme.id,
                                          banner: null,
                                        }));
                                        setDraftBg({
                                          mediaKey: `theme:${theme.id}`,
                                          imageUrl: theme.preview,
                                          title: `Thème ${theme.name}`,
                                          cropX: 50,
                                          cropY: 50,
                                          zoom: 1.05,
                                          opacity: 0.55,
                                          flipX: false,
                                          filter: "none",
                                        });
                                        bumpPreview();
                                      }}
                                      className="rounded border border-cyan-400/40 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/20"
                                    >
                                      {t("cropBtn")}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Section 2 : Bannières boutique */}
                    {(bgFilter === "all" || bgFilter === "banner" || bgFilter === "owned") &&
                      catalogByType("banner").length > 0 && (
                        <div className="space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/90">
                            {t("shopBannersCount", { count: catalogByType("banner").length })}
                          </p>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            {catalogByType("banner")
                              .filter((ban) => {
                                const owned = isOwned("banner", ban.key);
                                if (bgFilter === "owned" && !owned) return false;
                                if (
                                  mediaSearch.trim() &&
                                  !ban.name.toLowerCase().includes(mediaSearch.trim().toLowerCase())
                                ) {
                                  return false;
                                }
                                return true;
                              })
                              .map((ban) => {
                                const owned = isOwned("banner", ban.key);
                                const isSelected =
                                  draftBg?.mediaKey === `banner:${ban.key}` ||
                                  (!draftBg && draftEquipped.banner === ban.key);
                                return (
                                  <div
                                    key={ban.key}
                                    onClick={() => {
                                      if (!owned) {
                                        setStatusMsg({
                                          ok: false,
                                          text: `La bannière « ${ban.name} » doit être achetée dans la Boutique avant d'être équipée.`,
                                        });
                                        return;
                                      }
                                      userDirtyRef.current = true;
                                      setStatusMsg(null);
                                      // Un seul fond actif par carte : choisir une bannière remplace le thème officiel et tout autre fond.
                                      setDraftEquipped((prev) => ({
                                        ...prev,
                                        card: null,
                                        banner: ban.key,
                                      }));
                                      if (ban.preview) {
                                        setDraftBg({
                                          mediaKey: `banner:${ban.key}`,
                                          imageUrl: ban.preview,
                                          title: ban.name,
                                          cropX: 50,
                                          cropY: 50,
                                          zoom: 1.05,
                                          opacity: 0.55,
                                          flipX: false,
                                          filter: "none",
                                        });
                                      } else {
                                        setDraftBg(null);
                                      }
                                      bumpPreview();
                                    }}
                                    className={`cursor-pointer rounded-xl border p-2 transition ${
                                      isSelected
                                        ? "border-emerald-400 bg-emerald-500/15"
                                        : owned
                                          ? "border-white/10 bg-black/40 hover:border-white/30"
                                          : "border-dashed border-zinc-700 bg-black/25 hover:border-emerald-400/50"
                                    }`}
                                  >
                                    <div className="aspect-[16/9] overflow-hidden rounded-lg bg-black/60">
                                      {ban.preview ? (
                                        <img
                                          src={ban.preview}
                                          alt={ban.name}
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                                          {t("bannerFallback")}
                                        </div>
                                      )}
                                    </div>
                                    <div className="mt-1.5 flex items-center justify-between gap-1 text-xs">
                                      <span className="truncate text-[11px] font-medium text-white">
                                        {ban.name}
                                      </span>
                                      {isSelected ? (
                                        <span className="text-[10px] font-bold text-emerald-400">
                                          {t("activeFeminine")}
                                        </span>
                                      ) : owned ? (
                                        <span className="text-[10px] text-cyan-200">
                                          {t("cropArrow")}
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={buyingKey === ban.key}
                                          onClick={(e: MouseEvent) => {
                                            e.stopPropagation();
                                            void handleBuyShopItem(ban);
                                          }}
                                          className="text-[10px] font-semibold text-dbz-orange hover:underline"
                                        >
                                          {buyingKey === ban.key ? "…" : formatZ(ban.price)}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      )}

                    {/* Section 3 : Scènes d'épisodes, Couvertures Databooks & Tomes Manga */}
                    {bgFilter !== "theme" && bgFilter !== "banner" && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-200/90">
                          {t("mediaArchiveHeading")}
                        </p>
                        {mediaLoading ? (
                          <div className="flex items-center justify-center gap-2 py-8 text-xs text-zinc-400">
                            <Chargement className="h-4 w-4 animate-spin text-cyan-400" />
                            {t("searchingArchives")}
                          </div>
                        ) : mediaCatalog.length === 0 ? (
                          <p className="py-6 text-center text-xs text-zinc-500">
                            {t("noMediaFound")}
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                            {mediaCatalog.map((item) => {
                              const rarity = RARITY_META[item.rarity ?? "common"];
                              const owned = item.owned || isOwned("card_media", item.key);
                              const selected = draftBg?.mediaKey === item.key;
                              const busy = buyingKey === item.key;
                              return (
                                <div
                                  key={item.key}
                                  className={`flex flex-col overflow-hidden rounded-xl border p-2 transition ${
                                    selected
                                      ? "border-cyan-400 bg-cyan-500/10"
                                      : `${rarity.border} bg-black/40 hover:border-white/30`
                                  }`}
                                >
                                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-black">
                                    <img
                                      src={item.imageUrl}
                                      alt={item.title}
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                    <span
                                      className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold ${rarity.badge}`}
                                    >
                                      {rarity.label}
                                    </span>
                                    <span className="absolute right-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white/85">
                                      {item.kind === "databook_cover"
                                        ? t("kindDatabook")
                                        : item.kind === "manga_cover"
                                          ? t("kindManga")
                                          : t("kindEpisode")}
                                    </span>
                                  </div>
                                  <p
                                    className="mt-2 truncate text-xs font-semibold text-white"
                                    title={item.title}
                                  >
                                    {item.title}
                                  </p>
                                  <p className="truncate text-[10px] text-zinc-400">
                                    {item.subtitle}
                                  </p>
                                  <div className="mt-2">
                                    {owned ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          userDirtyRef.current = true;
                                          // Un seul fond actif par carte : choisir un épisode/databook/manga retire thème et bannière.
                                          setDraftEquipped((prev) => ({
                                            ...prev,
                                            card: null,
                                            banner: null,
                                          }));
                                          setDraftBg({
                                            mediaKey: item.key,
                                            imageUrl: item.imageUrl,
                                            title: item.title,
                                            cropX: 50,
                                            cropY: 50,
                                            zoom: 1.15,
                                            opacity: 0.55,
                                            flipX: false,
                                            filter: "none",
                                          });
                                          bumpPreview();
                                        }}
                                        className={`w-full rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                          selected
                                            ? "border border-cyan-400/50 bg-cyan-500/25 text-cyan-200"
                                            : "bg-white/10 text-white hover:bg-cyan-500/20 hover:text-cyan-200"
                                        }`}
                                      >
                                        {selected ? t("selectedCropArrow") : t("useAndCrop")}
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={
                                          busy || (balance !== null && balance < item.price)
                                        }
                                        onClick={() => void handleBuyMedia(item)}
                                        className="w-full rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-1 text-[11px] font-semibold text-dbz-orange transition hover:bg-dbz-orange/25 hover:text-yellow-200 disabled:opacity-40"
                                      >
                                        {busy
                                          ? t("buying")
                                          : t("buyWithPrice", { price: formatZ(item.price) })}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* --- COULEURS DE PSEUDO DISCORD & AURA --- */}
                {activeTab === "color" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 p-3">
                      <div>
                        <p className="text-xs font-semibold text-blue-200">
                          {t("discordPreviewLine")}{" "}
                          <span
                            className="ml-1 font-bold"
                            style={{
                              color: draftColorItem
                                ? resolveShopColorVisual(
                                    draftColorItem.key,
                                    draftColorItem.name,
                                    draftColorItem.roleColor,
                                  ).hex
                                : "#ffffff",
                            }}
                          >
                            @{username}
                          </span>
                        </p>
                        <p className="text-[11px] text-zinc-400">{t("discordColorHint")}</p>
                      </div>
                      {draftEquipped.color && (
                        <button
                          type="button"
                          onClick={() => handleSelectDraft("color", null)}
                          className="text-xs text-red-400 underline hover:text-red-300"
                        >
                          {t("removeColor")}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                      <div
                        onClick={() => handleSelectDraft("color", null)}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 transition ${
                          !draftEquipped.color
                            ? "border-blue-400 bg-blue-500/10"
                            : "border-white/10 bg-black/40 hover:border-white/25"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full border border-white/30 bg-zinc-700" />
                        <span className="text-xs font-semibold text-white">{t("themeColor")}</span>
                      </div>

                      {colorItems.map((col) => {
                        const owned = isOwned("color", col.key);
                        const isSelected = draftEquipped.color === col.key;
                        return (
                          <div
                            key={col.key}
                            onClick={() => {
                              if (owned) handleSelectDraft("color", col.key);
                            }}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                              isSelected
                                ? "border-blue-400 bg-blue-500/15"
                                : owned
                                  ? "cursor-pointer border-white/10 bg-black/40 hover:border-white/30"
                                  : "border-dashed border-zinc-700 bg-black/25"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-4 w-4 shrink-0 rounded-full border border-white/25"
                                style={{
                                  background:
                                    resolveShopColorVisual(col.key, col.name, col.roleColor)
                                      .gradient ??
                                    resolveShopColorVisual(col.key, col.name, col.roleColor).hex,
                                }}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">
                                  {col.name}
                                </p>
                                {col.roleName && (
                                  <p className="truncate text-[10px] text-zinc-400">
                                    {t("roleLabel", { name: col.roleName })}
                                  </p>
                                )}
                              </div>
                            </div>
                            {isSelected ? (
                              <Coche className="h-4 w-4 shrink-0 text-blue-400" />
                            ) : owned ? (
                              <span className="text-[10px] text-zinc-400">{t("owned")}</span>
                            ) : (
                              <button
                                type="button"
                                disabled={buyingKey === col.key}
                                onClick={(e: MouseEvent) => {
                                  e.stopPropagation();
                                  void handleBuyShopItem(col);
                                }}
                                className="shrink-0 rounded-md border border-dbz-orange/50 bg-dbz-orange/15 px-2 py-0.5 text-[10px] font-semibold text-dbz-orange hover:bg-dbz-orange/25"
                              >
                                {buyingKey === col.key ? "…" : formatZ(col.price)}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* --- BADGES --- */}
                {activeTab === "badge" && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div
                      onClick={() => handleSelectDraft("badge", null)}
                      className={`cursor-pointer rounded-xl border p-4 text-center transition ${
                        !draftEquipped.badge
                          ? "border-fuchsia-400 bg-fuchsia-500/10"
                          : "border-white/10 bg-black/40 hover:border-white/25"
                      }`}
                    >
                      <div className="flex h-12 items-center justify-center text-sm text-zinc-500">
                        {t("noneOption")}
                      </div>
                      <p className="text-xs font-semibold text-white">{t("noBadge")}</p>
                    </div>

                    {catalogByType("badge").map((badge) => {
                      const owned = isOwned("badge", badge.key);
                      const isSelected = draftEquipped.badge === badge.key;
                      return (
                        <div
                          key={badge.key}
                          onClick={() => {
                            if (owned) handleSelectDraft("badge", badge.key);
                          }}
                          className={`rounded-xl border p-3 text-center transition ${
                            isSelected
                              ? "border-fuchsia-400 bg-fuchsia-500/15"
                              : owned
                                ? "cursor-pointer border-white/10 bg-black/40 hover:border-white/30"
                                : "border-dashed border-zinc-700 bg-black/25"
                          }`}
                        >
                          <div className="flex h-12 items-center justify-center">
                            {badge.preview ? (
                              <img
                                src={badge.preview}
                                alt={badge.name}
                                className="h-10 w-10 object-contain"
                              />
                            ) : (
                              <span className="font-saiyan text-2xl text-fuchsia-400">
                                {Array.from(badge.name)[0] || "章"}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold text-white">
                            {badge.name}
                          </p>
                          <div className="mt-1.5">
                            {isSelected ? (
                              <span className="text-[10px] font-bold text-fuchsia-400">
                                {t("equipped")}
                              </span>
                            ) : owned ? (
                              <span className="text-[10px] text-zinc-400">{t("owned")}</span>
                            ) : (
                              <button
                                type="button"
                                disabled={buyingKey === badge.key}
                                onClick={(e: MouseEvent) => {
                                  e.stopPropagation();
                                  void handleBuyShopItem(badge);
                                }}
                                className="text-[10px] font-semibold text-dbz-orange hover:underline"
                              >
                                {buyingKey === badge.key ? t("buying") : formatZ(badge.price)}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* --- TITRES --- */}
                {activeTab === "title" && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                    <div
                      onClick={() => handleSelectDraft("title", null)}
                      className={`cursor-pointer rounded-xl border p-3 text-center transition ${
                        !draftEquipped.title
                          ? "border-purple-400 bg-purple-500/10"
                          : "border-white/10 bg-black/40 hover:border-white/25"
                      }`}
                    >
                      <p className="text-xs font-semibold text-zinc-400">{t("noTitle")}</p>
                    </div>

                    {catalogByType("title").map((title) => {
                      const owned = isOwned("title", title.key);
                      const isSelected = draftEquipped.title === title.key;
                      return (
                        <div
                          key={title.key}
                          onClick={() => {
                            if (owned) handleSelectDraft("title", title.key);
                          }}
                          className={`rounded-xl border p-3 transition ${
                            isSelected
                              ? "border-purple-400 bg-purple-500/15"
                              : owned
                                ? "cursor-pointer border-white/10 bg-black/40 hover:border-white/30"
                                : "border-dashed border-zinc-700 bg-black/25"
                          }`}
                        >
                          <p className="font-serif text-xs font-bold italic text-amber-200">
                            « {title.name} »
                          </p>
                          <div className="mt-1.5 flex items-center justify-between text-[10px]">
                            {isSelected ? (
                              <span className="font-bold text-purple-300">{t("equipped")}</span>
                            ) : owned ? (
                              <span className="text-zinc-400">{t("owned")}</span>
                            ) : (
                              <button
                                type="button"
                                disabled={buyingKey === title.key}
                                onClick={(e: MouseEvent) => {
                                  e.stopPropagation();
                                  void handleBuyShopItem(title);
                                }}
                                className="font-mono font-semibold text-dbz-orange hover:underline"
                              >
                                {buyingKey === title.key ? t("buying") : formatZ(title.price)}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pied de Modal */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/40 px-5 py-3.5">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-1.5 text-xs text-dbz-orange hover:text-yellow-200"
                >
                  <Sac className="h-3.5 w-3.5" />
                  {t("fullShopLink")}
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      userDirtyRef.current = false;
                      setDraftEquipped({ ...currentEquipped });
                      setDraftBg(savedBg);
                      setDraftStyle(savedStyle);
                      setStatusMsg(null);
                      setIsOpen(false);
                    }}
                    className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="button"
                    disabled={saving || !hasChanges}
                    onClick={handleSaveAll}
                    className="dbz-button inline-flex items-center gap-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {saving ? (
                      <>
                        <Chargement className="h-3.5 w-3.5 animate-spin" />
                        {t("saving")}
                      </>
                    ) : (
                      <>
                        <Coche className="h-3.5 w-3.5" />
                        {t("saveMyCard")}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </figure>
  );
}
