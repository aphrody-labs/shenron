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
import { Chargement, Coche, Crayon, Croix, Etincelle, Sac } from "@aphrody/shenron-ui/icones";
import Link from "next/link";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { nowMs } from "@/lib/clock";
import {
  clampCropConfig,
  type CardMediaItem,
  type ProfileCardCropConfig,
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
  type: "card" | "badge" | "color" | "title" | "banner";
  name: string;
  description: string | null;
  price: number;
  roleId?: string | null;
  roleName?: string | null;
  roleColor?: string | null;
  preview?: string;
}

type StudioTab = "card" | "media" | "color" | "badge" | "title" | "banner";
type MediaFilter = "all" | "episode" | "databook" | "owned";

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

const fmtZeni = (n: number) => formatZeni(n, "fr");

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
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ct.includes("image/png")) {
    return await res.blob();
  }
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

export function ProfileCardCustomizer({
  discordId,
  username,
  initialEquipped,
  initialCardUrl,
  isOwner,
}: {
  discordId: string;
  username: string;
  initialEquipped: Partial<EquippedState>;
  initialCardUrl: string;
  isOwner: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>("card");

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

  const [balance, setBalance] = useState<number | null>(null);
  const [ownedItems, setOwnedItems] = useState<InventoryItem[]>([]);
  const [catalog, setCatalog] = useState<ShopCatalogItem[]>([]);
  const [mediaCatalog, setMediaCatalog] = useState<CardMediaItem[]>([]);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("all");
  const [mediaSearch, setMediaSearch] = useState("");
  const [mediaLoading, setMediaLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [buyingKey, setBuyingKey] = useState<string | null>(null);
  const [quickColorBusy, setQuickColorBusy] = useState(false);
  const [quickColorMsg, setQuickColorMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);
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

  const loadStudioData = useCallback(
    async (opts?: { kind?: MediaFilter; q?: string; quiet?: boolean }) => {
      try {
        if (!opts?.quiet) setLoading(true);
        else setMediaLoading(true);
        const params = new URLSearchParams();
        params.set("kind", opts?.kind ?? mediaFilter);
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
          if (!opts?.quiet) setDraftEquipped(eq);
        }
        if (Array.isArray(data.owned)) setOwnedItems(data.owned);
        if (Array.isArray(data.shopItems)) setCatalog(data.shopItems);
        if ("customBg" in data) {
          setSavedBg(data.customBg ?? null);
          if (!opts?.quiet) setDraftBg(data.customBg ?? null);
        }
        if (Array.isArray(data.mediaCatalog)) setMediaCatalog(data.mediaCatalog);
      } catch {
        // Network error tolerated
      } finally {
        setLoading(false);
        setMediaLoading(false);
      }
    },
    [mediaFilter, mediaSearch],
  );

  // Load studio state on mount for the owner so the quick Discord color role bar works immediately.
  useEffect(() => {
    if (isOwner) {
      void loadStudioData();
    }
  }, [isOwner]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reload media catalog when filter or search changes inside the modal.
  useEffect(() => {
    if (!isOpen || !isOwner) return;
    const t = setTimeout(() => {
      void loadStudioData({ kind: mediaFilter, q: mediaSearch, quiet: true });
    }, 220);
    return () => clearTimeout(t);
  }, [isOpen, isOwner, mediaFilter, mediaSearch, loadStudioData]);

  const isOwned = (type: string, key: string) => {
    if (type === "card" && (key === "card_default" || key === "default")) return true;
    const bare = key.replace(/^card_/, "");
    return ownedItems.some(
      (it) => it.type === type && (it.key === key || it.key === bare || it.key === `card_${bare}`),
    );
  };

  const handleSelectDraft = (type: keyof EquippedState, key: string | null) => {
    setDraftEquipped((prev) => ({ ...prev, [type]: key }));
    setPreviewLoading(true);
    setPreviewTs(nowMs());
  };

  const handleDownloadPng = async () => {
    setDownloadingPng(true);
    setPngError(null);
    try {
      const pngBlob = await renderCardUrlToPngBlob(cardUrl);
      const dlUrl = URL.createObjectURL(pngBlob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `carte-dbfr-${sanitizeFilename(username)}.png`;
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
        discordRoleSynced?: boolean;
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
        text: data.discordRoleSynced
          ? "Rôle de couleur Discord mis à jour sur le serveur !"
          : "Couleur enregistrée sur ton profil (rôle Discord synchronisé dès reconnexion du bot).",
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
      });
      setPreviewLoading(true);
      setPreviewTs(nowMs());
      setStatusMsg({
        ok: true,
        text: `Image « ${item.title} » achetée (${fmtZeni(item.price)}) ! Ajuste le rognage puis enregistre.`,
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
      handleSelectDraft(item.type, item.key);
      setStatusMsg({
        ok: true,
        text: `« ${item.name} » débloqué (${fmtZeni(item.price)}) et sélectionné !`,
      });
    } catch {
      setStatusMsg({ ok: false, text: "Erreur réseau lors de l'achat." });
    } finally {
      setBuyingKey(null);
    }
  };

  const getLivePreviewUrl = () => {
    const params = new URLSearchParams();
    if (draftEquipped.card) params.set("theme", draftEquipped.card);
    if (draftEquipped.badge) params.set("badge", draftEquipped.badge);
    if (draftEquipped.title) params.set("title", draftEquipped.title);
    if (draftEquipped.color) params.set("color", draftEquipped.color);
    if (draftBg?.mediaKey) {
      params.set("bgKey", draftBg.mediaKey);
      params.set("bgX", String(draftBg.cropX));
      params.set("bgY", String(draftBg.cropY));
      params.set("bgZoom", String(draftBg.zoom));
      params.set("bgOpacity", String(draftBg.opacity));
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
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        customBg?: ProfileCardCropConfig | null;
        discordRoleSynced?: boolean;
      };
      if (!res.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || "Échec de la sauvegarde." });
        return;
      }
      setCurrentEquipped({ ...draftEquipped });
      setSavedBg(data.customBg ?? draftBg);
      setCardUrl(`/api/profile-card/${discordId}?v=${Date.now()}`);
      setStatusMsg({
        ok: true,
        text: data.discordRoleSynced
          ? "Ta carte officielle et ton rôle Discord ont été mis à jour !"
          : "Ta carte officielle a été enregistrée !",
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

  // Interactive drag-to-crop pointer handlers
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
    const rect = cropBoxRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.startX) / Math.max(1, rect.width)) * 100;
    const dy = ((e.clientY - dragRef.current.startY) / Math.max(1, rect.height)) * 100;
    const clamped = clampCropConfig({
      cropX: dragRef.current.origCropX - dx,
      cropY: dragRef.current.origCropY - dy,
      zoom: draftBg.zoom,
      opacity: draftBg.opacity,
    });
    setDraftBg((prev) => (prev ? { ...prev, ...clamped } : prev));
  };

  const onCropPointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setPreviewLoading(true);
    setPreviewTs(nowMs());
  };

  const bgChanged =
    (draftBg?.mediaKey ?? null) !== (savedBg?.mediaKey ?? null) ||
    (draftBg?.cropX ?? 50) !== (savedBg?.cropX ?? 50) ||
    (draftBg?.cropY ?? 50) !== (savedBg?.cropY ?? 50) ||
    (draftBg?.zoom ?? 1.15) !== (savedBg?.zoom ?? 1.15) ||
    (draftBg?.opacity ?? 0.55) !== (savedBg?.opacity ?? 0.55);

  const hasChanges =
    draftEquipped.card !== currentEquipped.card ||
    draftEquipped.badge !== currentEquipped.badge ||
    draftEquipped.title !== currentEquipped.title ||
    draftEquipped.color !== currentEquipped.color ||
    draftEquipped.banner !== currentEquipped.banner ||
    bgChanged;

  const catalogByType = (type: ShopCatalogItem["type"]) => catalog.filter((it) => it.type === type);
  const colorItems = catalogByType("color");
  const ownedColors = colorItems.filter((c) => isOwned("color", c.key));
  const activeColorItem = colorItems.find((c) => c.key === currentEquipped.color) ?? null;
  const draftColorItem = colorItems.find((c) => c.key === draftEquipped.color) ?? null;

  return (
    <figure className="relative rounded-2xl border border-white/10 bg-black/25 p-3 md:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="font-scouter text-[11px] uppercase tracking-[.18em] text-white/55">
          Carte officielle
        </figcaption>
        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("card");
                setIsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/60 bg-dbz-orange/15 px-3 py-1 text-xs font-semibold text-dbz-orange transition hover:border-yellow-300 hover:bg-dbz-orange/25 hover:text-yellow-200"
            >
              <Crayon className="h-3 w-3" />
              Personnaliser ma carte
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
                PNG…
              </>
            ) : (
              <>Télécharger PNG ↓</>
            )}
          </button>
          <a
            href={cardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-white/50 hover:text-dbz-orange"
            title="Ouvrir la carte dans un nouvel onglet"
          >
            Ouvrir ↗
          </a>
        </div>
      </div>

      {pngError && (
        <p className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-300">
          {pngError}
        </p>
      )}

      {/* Carte de profil principale (format officiel 1000x360 identique au bot Discord) */}
      <div className="relative overflow-hidden rounded-xl border border-dbz-orange/20">
        <img
          src={cardUrl}
          alt={`Carte de ${username}`}
          width="1000"
          height="360"
          fetchPriority="high"
          className="aspect-[1000/360] w-full object-cover transition-opacity duration-300"
        />
      </div>

      {/* Sélecteur rapide de rôle de couleur de pseudo Discord (directement sur l'espace profil) */}
      {isOwner && (
        <div className="mt-3 rounded-xl border border-white/10 bg-black/35 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-scouter text-[10px] uppercase tracking-wider text-white/50">
                Couleur pseudo Discord :
              </span>
              <span
                className="font-bold"
                style={{ color: activeColorItem?.roleColor || "#ffffff" }}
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
              Toutes les couleurs ({colorItems.length}) →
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
              Défaut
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
                    style={{ background: col.roleColor || "#f59e0b" }}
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
                Aucune couleur débloquée — clique ici pour en acheter avec tes Zénis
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

      <p className="mt-3 text-center text-xs text-white/40">
        Modèle officiel Discord 1000×360 · Export PNG HD 2× (2000×720)
      </p>

      {/* MODAL / ÉDITEUR INTERACTIF COMPLET */}
      {isOpen && isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-md sm:p-6">
          <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-dbz-orange/40 bg-[#14120e] shadow-2xl">
            {/* En-tête Modal */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2">
                <Etincelle className="h-5 w-5 text-dbz-orange" />
                <h2 className="font-saiyan text-2xl text-white">Studio Carte Officielle</h2>
              </div>
              <div className="flex items-center gap-3">
                {balance !== null && (
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-200">
                    Solde : {fmtZeni(balance)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                  aria-label="Fermer"
                >
                  <Croix className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Corps de l'éditeur */}
            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
              {/* 1. Aperçu Temps Réel (vrai ratio 1200x630) */}
              <div className="rounded-xl border border-white/10 bg-black/50 p-3 sm:p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-scouter text-[10px] uppercase tracking-widest text-dbz-orange">
                    Aperçu officiel 1000×360 (modèle bot Discord)
                  </span>
                  {previewLoading && (
                    <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <Chargement className="h-3 w-3 animate-spin text-dbz-orange" />
                      Rendu du ki en cours…
                    </span>
                  )}
                </div>

                <div className="relative aspect-[1000/360] w-full overflow-hidden rounded-lg border border-dbz-orange/30 bg-black">
                  <img
                    src={getLivePreviewUrl()}
                    alt="Aperçu carte"
                    onLoad={() => setPreviewLoading(false)}
                    onError={() => setPreviewLoading(false)}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-amber-200">
                    Thème : {draftEquipped.card || "DB Classic"}
                  </span>
                  {draftBg && (
                    <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-cyan-200">
                      Fond rogné : {draftBg.title || draftBg.mediaKey} (
                      {Math.round(draftBg.zoom * 100)}%)
                    </span>
                  )}
                  <span className="rounded-md border border-blue-500/30 bg-blue-500/10 px-2 py-1 text-blue-200">
                    Couleur Discord : {draftColorItem?.name || draftEquipped.color || "Défaut"}
                  </span>
                  <span className="rounded-md border border-fuchsia-500/30 bg-fuchsia-500/10 px-2 py-1 text-fuchsia-200">
                    Badge : {draftEquipped.badge || "Aucun"}
                  </span>
                  <span className="rounded-md border border-purple-500/30 bg-purple-500/10 px-2 py-1 text-purple-200">
                    Titre : {draftEquipped.title || "Aucun"}
                  </span>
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
                  Chargement de ton inventaire, des images et des rôles…
                </div>
              )}

              {/* 2. Onglets */}
              <div className="flex gap-2 overflow-x-auto border-b border-white/10 pb-2">
                {(
                  [
                    ["card", `札 Thèmes (${DEFAULT_CARD_THEMES.length})`, "amber"],
                    ["media", "🖼 Épisodes & Databooks (Rognage)", "cyan"],
                    ["color", `色 Couleur Discord (${colorItems.length})`, "blue"],
                    ["badge", "章 Badges", "fuchsia"],
                    ["title", "号 Titres", "purple"],
                    ["banner", "旗 Bannières", "emerald"],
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

              {/* --- ONGLET FOND PERSONNALISÉ (ÉPISODES / GIF & COUVERTURES DATABOOKS + ROGNAGE) --- */}
              {activeTab === "media" && (
                <div className="space-y-4">
                  {/* Outil de rognage interactif si une image est sélectionnée */}
                  {draftBg ? (
                    <div className="rounded-xl border border-cyan-500/35 bg-black/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-cyan-200">
                            Rognage interactif — {draftBg.title || draftBg.mediaKey}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            Glisse l&apos;image dans le cadre 1000×360 pour choisir le cadrage exact
                            (le cercle indique la position de ton avatar).
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDraftBg((prev) =>
                                prev
                                  ? { ...prev, cropX: 50, cropY: 50, zoom: 1.15, opacity: 0.55 }
                                  : prev,
                              );
                              setPreviewLoading(true);
                              setPreviewTs(nowMs());
                            }}
                            className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-white/80 hover:bg-white/10"
                          >
                            Recentrer
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDraftBg(null);
                              setPreviewLoading(true);
                              setPreviewTs(nowMs());
                            }}
                            className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300 hover:bg-red-500/20"
                          >
                            Retirer l&apos;image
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
                              transform: `scale(${draftBg.zoom})`,
                              transformOrigin: `${draftBg.cropX}% ${draftBg.cropY}%`,
                              opacity: draftBg.opacity,
                            }}
                          />
                          {/* Guide silhouette avatar + grille des tiers (format 1000x360 du bot) */}
                          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                            {Array.from({ length: 9 }).map((_, idx) => (
                              <div key={idx} className="border border-white/10" />
                            ))}
                          </div>
                          <div
                            className="pointer-events-none absolute rounded-full border-2 border-dashed border-amber-300/60 bg-black/20"
                            style={{
                              left: "4.4%",
                              top: "16.1%",
                              width: "16%",
                              height: "44.4%",
                            }}
                          />
                          <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                            X {draftBg.cropX}% · Y {draftBg.cropY}% · {draftBg.zoom.toFixed(2)}×
                          </span>
                        </div>

                        <div className="flex flex-col justify-center space-y-4">
                          <label className="block space-y-1 text-xs">
                            <div className="flex justify-between text-zinc-300">
                              <span>Zoom</span>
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
                              onChange={(e) =>
                                setDraftBg((prev) =>
                                  prev ? { ...prev, zoom: Number(e.target.value) } : prev,
                                )
                              }
                              onMouseUp={() => {
                                setPreviewLoading(true);
                                setPreviewTs(nowMs());
                              }}
                              onTouchEnd={() => {
                                setPreviewLoading(true);
                                setPreviewTs(nowMs());
                              }}
                              className="w-full accent-cyan-400"
                            />
                          </label>

                          <label className="block space-y-1 text-xs">
                            <div className="flex justify-between text-zinc-300">
                              <span>Opacité du fond</span>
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
                              onChange={(e) =>
                                setDraftBg((prev) =>
                                  prev ? { ...prev, opacity: Number(e.target.value) } : prev,
                                )
                              }
                              onMouseUp={() => {
                                setPreviewLoading(true);
                                setPreviewTs(nowMs());
                              }}
                              onTouchEnd={() => {
                                setPreviewLoading(true);
                                setPreviewTs(nowMs());
                              }}
                              className="w-full accent-cyan-400"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              setPreviewLoading(true);
                              setPreviewTs(nowMs());
                            }}
                            className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                          >
                            Mettre à jour l&apos;aperçu de la carte
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-zinc-400">
                      Achète une image d&apos;épisode (scène utilisée pour les GIFs) ou une
                      couverture de databook ci-dessous avec tes Zénis, puis rogne-la au format
                      1200×630 sur ta carte officielle.
                    </p>
                  )}

                  {/* Filtres & recherche catalogue */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["all", "Tout"],
                          ["episode", "Scènes d'épisodes (GIF)"],
                          ["databook", "Couvertures Databooks"],
                          ["owned", "Mes images"],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setMediaFilter(k)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            mediaFilter === k
                              ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                              : "border-white/10 bg-black/40 text-zinc-400 hover:text-white"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="search"
                      value={mediaSearch}
                      onChange={(e) => setMediaSearch(e.target.value)}
                      placeholder="Rechercher un épisode, série (DBZ, DBS…), Daizenshuu…"
                      className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none sm:w-72"
                    />
                  </div>

                  {mediaLoading ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-zinc-400">
                      <Chargement className="h-4 w-4 animate-spin text-cyan-400" />
                      Recherche dans les archives d&apos;épisodes et databooks…
                    </div>
                  ) : mediaCatalog.length === 0 ? (
                    <p className="py-8 text-center text-xs text-zinc-500">
                      Aucune image trouvée pour ce filtre.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {mediaCatalog.map((item) => {
                        const owned = item.owned || isOwned("card_media", item.key);
                        const selected = draftBg?.mediaKey === item.key;
                        const busy = buyingKey === item.key;
                        return (
                          <div
                            key={item.key}
                            className={`flex flex-col overflow-hidden rounded-xl border p-2 transition ${
                              selected
                                ? "border-cyan-400 bg-cyan-500/10"
                                : "border-white/10 bg-black/40 hover:border-white/25"
                            }`}
                          >
                            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-black">
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white/85">
                                {item.kind === "databook_cover" ? "Databook" : "Épisode"}
                              </span>
                            </div>
                            <p
                              className="mt-2 truncate text-xs font-semibold text-white"
                              title={item.title}
                            >
                              {item.title}
                            </p>
                            <p className="truncate text-[10px] text-zinc-400">{item.subtitle}</p>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              {owned ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDraftBg({
                                      mediaKey: item.key,
                                      imageUrl: item.imageUrl,
                                      title: item.title,
                                      cropX: 50,
                                      cropY: 50,
                                      zoom: 1.15,
                                      opacity: 0.55,
                                    });
                                    setPreviewLoading(true);
                                    setPreviewTs(nowMs());
                                  }}
                                  className={`w-full rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                    selected
                                      ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/50"
                                      : "bg-white/10 text-white hover:bg-cyan-500/20 hover:text-cyan-200"
                                  }`}
                                >
                                  {selected ? "Sélectionnée · Rogner ↑" : "Utiliser & Rogner"}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy || (balance !== null && balance < item.price)}
                                  onClick={() => void handleBuyMedia(item)}
                                  className="w-full rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-1 text-[11px] font-semibold text-dbz-orange transition hover:bg-dbz-orange/25 hover:text-yellow-200 disabled:opacity-40"
                                >
                                  {busy ? "Achat…" : `Acheter · ${fmtZeni(item.price)}`}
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

              {/* --- THÈMES DE CARTE --- */}
              {activeTab === "card" && (
                <div className="space-y-3">
                  <p className="text-xs text-zinc-400">
                    Sélectionne le thème visuel de ta carte officielle (cumulable avec un fond
                    d&apos;épisode ou de databook rogné).
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                    {DEFAULT_CARD_THEMES.map((theme) => {
                      const owned = isOwned("card", theme.key) || isOwned("card", theme.id);
                      const shopEntry = catalog.find(
                        (c) => c.type === "card" && (c.key === theme.key || c.key === theme.id),
                      );
                      const isSelected =
                        draftEquipped.card === theme.id ||
                        draftEquipped.card === theme.key ||
                        (!draftEquipped.card && theme.id === "default");

                      return (
                        <div
                          key={theme.id}
                          onClick={() => {
                            // Permet de prévisualiser immédiatement le thème et son visuel sur la carte
                            handleSelectDraft("card", theme.id === "default" ? null : theme.id);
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

                          <div className="mt-2 flex items-center justify-between gap-1 text-xs">
                            {isSelected ? (
                              <span className="flex items-center gap-1 text-[11px] font-bold text-amber-400">
                                <Coche className="h-3 w-3" /> {owned ? "Sélectionné" : "Aperçu"}
                              </span>
                            ) : owned ? (
                              <span className="text-[11px] text-zinc-400">Possédé</span>
                            ) : shopEntry ? (
                              <button
                                type="button"
                                disabled={buyingKey === shopEntry.key}
                                onClick={(e: MouseEvent) => {
                                  e.stopPropagation();
                                  void handleBuyShopItem(shopEntry);
                                }}
                                className="text-[11px] font-semibold text-dbz-orange hover:text-yellow-200"
                              >
                                {buyingKey === shopEntry.key
                                  ? "Achat…"
                                  : `Acheter · ${fmtZeni(shopEntry.price)}`}
                              </button>
                            ) : (
                              <Link
                                href="/shop"
                                onClick={(e: MouseEvent<HTMLAnchorElement>) => e.stopPropagation()}
                                className="text-[10px] text-dbz-orange hover:underline"
                              >
                                Boutique ↗
                              </Link>
                            )}
                            {owned && (
                              <button
                                type="button"
                                onClick={(e: MouseEvent) => {
                                  e.stopPropagation();
                                  handleSelectDraft(
                                    "card",
                                    theme.id === "default" ? null : theme.id,
                                  );
                                  setDraftBg({
                                    mediaKey: `theme:${theme.id}`,
                                    imageUrl: theme.preview,
                                    title: `Thème ${theme.name}`,
                                    cropX: 50,
                                    cropY: 50,
                                    zoom: 1.05,
                                    opacity: 0.55,
                                  });
                                  setActiveTab("media");
                                  setPreviewLoading(true);
                                  setPreviewTs(nowMs());
                                }}
                                className="rounded border border-cyan-400/40 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/20"
                              >
                                Rogner
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* --- COULEURS DE PSEUDO DISCORD & AURA --- */}
              {activeTab === "color" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 p-3">
                    <div>
                      <p className="text-xs font-semibold text-blue-200">
                        Aperçu sur le serveur Discord :{" "}
                        <span
                          className="ml-1 font-bold"
                          style={{ color: draftColorItem?.roleColor || "#ffffff" }}
                        >
                          @{username}
                        </span>
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Change ton rôle de couleur Discord et la teinte de l&apos;aura sur ta carte
                        officielle.
                      </p>
                    </div>
                    {draftEquipped.color && (
                      <button
                        type="button"
                        onClick={() => handleSelectDraft("color", null)}
                        className="text-xs text-red-400 underline hover:text-red-300"
                      >
                        Retirer la couleur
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
                      <span className="text-xs font-semibold text-white">Couleur du thème</span>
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
                              style={{ background: col.roleColor || "#f59e0b" }}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-white">
                                {col.name}
                              </p>
                              {col.roleName && (
                                <p className="truncate text-[10px] text-zinc-400">
                                  Rôle : {col.roleName}
                                </p>
                              )}
                            </div>
                          </div>
                          {isSelected ? (
                            <Coche className="h-4 w-4 shrink-0 text-blue-400" />
                          ) : owned ? (
                            <span className="text-[10px] text-zinc-400">Possédé</span>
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
                              {buyingKey === col.key ? "…" : fmtZeni(col.price)}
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
                      ∅ Aucun
                    </div>
                    <p className="text-xs font-semibold text-white">Sans badge</p>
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
                            <span className="font-saiyan text-2xl text-fuchsia-400">章</span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-xs font-semibold text-white">
                          {badge.name}
                        </p>
                        <div className="mt-1.5">
                          {isSelected ? (
                            <span className="text-[10px] font-bold text-fuchsia-400">Équipé</span>
                          ) : owned ? (
                            <span className="text-[10px] text-zinc-400">Possédé</span>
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
                              {buyingKey === badge.key ? "Achat…" : fmtZeni(badge.price)}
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
                    <p className="text-xs font-semibold text-zinc-400">∅ Aucun titre</p>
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
                            <span className="font-bold text-purple-300">Équipé</span>
                          ) : owned ? (
                            <span className="text-zinc-400">Possédé</span>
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
                              {buyingKey === title.key ? "Achat…" : fmtZeni(title.price)}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* --- BANNIÈRES --- */}
              {activeTab === "banner" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div
                    onClick={() => handleSelectDraft("banner", null)}
                    className={`cursor-pointer rounded-xl border p-3 text-center transition ${
                      !draftEquipped.banner
                        ? "border-emerald-400 bg-emerald-500/10"
                        : "border-white/10 bg-black/40 hover:border-white/25"
                    }`}
                  >
                    <div className="mb-1.5 flex aspect-[3/1] items-center justify-center rounded-lg bg-black/50 text-xs text-zinc-500">
                      ∅ Aucune bannière
                    </div>
                    <span className="text-xs font-semibold text-white">Bannière par défaut</span>
                  </div>

                  {catalogByType("banner").map((ban) => {
                    const owned = isOwned("banner", ban.key);
                    const isSelected = draftEquipped.banner === ban.key;
                    return (
                      <div
                        key={ban.key}
                        onClick={() => {
                          if (owned) handleSelectDraft("banner", ban.key);
                        }}
                        className={`rounded-xl border p-2 transition ${
                          isSelected
                            ? "border-emerald-400 bg-emerald-500/15"
                            : owned
                              ? "cursor-pointer border-white/10 bg-black/40 hover:border-white/30"
                              : "border-dashed border-zinc-700 bg-black/25"
                        }`}
                      >
                        <div className="aspect-[3/1] overflow-hidden rounded-lg bg-black/60">
                          {ban.preview ? (
                            <img
                              src={ban.preview}
                              alt={ban.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                              Bannière
                            </div>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-xs">
                          <span className="truncate text-[11px] font-medium text-white">
                            {ban.name}
                          </span>
                          {isSelected ? (
                            <span className="text-[10px] font-bold text-emerald-400">Équipée</span>
                          ) : owned ? (
                            <span className="text-[10px] text-zinc-400">Possédée</span>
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
                              {buyingKey === ban.key ? "…" : fmtZeni(ban.price)}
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
                Boutique complète Shenron
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftEquipped({ ...currentEquipped });
                    setDraftBg(savedBg);
                    setIsOpen(false);
                  }}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  Annuler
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
                      Enregistrement…
                    </>
                  ) : (
                    <>
                      <Coche className="h-3.5 w-3.5" />
                      Enregistrer ma carte
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
