"use client";
/* oxlint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions, react/set-state-in-effect -- reviewed: drag-and-drop & tap-to-place interactions */

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { assetUrl } from "@/lib/assets";
import type { TierlistItem, TierlistTier } from "@/db/schema";
import {
  MAX_TIERS,
  type OfficialTierlistPayload,
  type SaveTierlistResult,
} from "@/lib/tierlist-input";
import {
  TIERLIST_CUSTOM_CATEGORY,
  TIERLIST_FILTER_ALL,
  TIERLIST_OTHER_CATEGORY,
  extractPoolFacets,
  filterAndSortPool,
  type AffiliationMatchMode,
  type TierlistSortMode,
} from "@/lib/tierlist-filter";

interface Board {
  tiers: TierlistTier[];
  pool: TierlistItem[];
}

const POOL_PAGE_SIZE = 180;
const POOL_SCROLL_STEP = 200;

/**
 * Portrait d'une carte avec repli automatique (`image` → `fallbackImage` → monogramme DBZ)
 * pour garantir qu'aucun personnage n'apparaisse cassé ou vide.
 */
function CardPortrait({ item, compact = false }: { item: TierlistItem; compact?: boolean }) {
  const [stage, setStage] = useState<"primary" | "fallback" | "monogram">(
    item.image ? "primary" : item.fallbackImage ? "fallback" : "monogram",
  );

  const src = stage === "primary" ? item.image : stage === "fallback" ? item.fallbackImage : null;

  if (!src || stage === "monogram") {
    return (
      <span className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_top,rgba(243,132,24,.22),rgba(12,12,16,.9))] px-1 text-center">
        <span
          className={`font-saiyan leading-none text-dbz-amber/90 ${compact ? "text-sm" : "text-base"}`}
        >
          {item.label.slice(0, 2).toUpperCase()}
        </span>
        {!compact && (
          <span className="mt-1 line-clamp-2 text-[9px] font-semibold leading-tight text-white/80">
            {item.label}
          </span>
        )}
      </span>
    );
  }

  return (
    <>
      <img
        src={assetUrl(src)}
        alt={item.label}
        loading="lazy"
        onError={() => {
          if (stage === "primary" && item.fallbackImage) {
            setStage("fallback");
          } else {
            setStage("monogram");
          }
        }}
        className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
      />
      {!compact && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/95 via-black/70 to-transparent px-1 pb-0.5 pt-3 text-center text-[10px] font-semibold leading-tight text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          {item.label}
        </span>
      )}
    </>
  );
}

const TIER_COLOR_PRESETS = [
  "#ff5252",
  "#ff9800",
  "#ffd54f",
  "#66bb6a",
  "#42a5f5",
  "#ab47bc",
  "#ec407a",
  "#26c6da",
  "#8d6e63",
  "#78909c",
];

/**
 * Éditeur de tierlist Dragon Ball modernisé :
 *  - Pool complet du wiki filtrable par Série, Saga, Race, Affiliation et recherche
 *    (accent-insensitive + nom japonais), triable (Canon, A→Z, Z→A) ;
 *  - Personnalisation des tiers (renommer, couleur, réordonner, ajouter, vider, supprimer) ;
 *  - Barre d'assignation rapide au clic/tap + glisser-déposer HTML5 fluide ;
 *  - Pagination progressive de la réserve pour garder 600+ personnages ultra-rapides ;
 *  - Ajout de cartes personnalisées (upload, URL HTTPS ou texte).
 */
export function TierlistEditor({
  templateKey,
  defaultTitle,
  defaultDescription,
  pool,
  initialTiers,
  admin = false,
  tierlistId = null,
  initialOfficial = true,
  initialFeatured = false,
  initialPublished = true,
  onSave,
}: {
  templateKey: string | null;
  defaultTitle: string;
  defaultDescription: string;
  pool: TierlistItem[];
  initialTiers: TierlistTier[];
  /** Active le mode admin : drapeaux de curation + sauvegarde via `onSave`. */
  admin?: boolean;
  /** Id de la tier list à mettre à jour (édition). `null` = création. */
  tierlistId?: string | null;
  initialOfficial?: boolean;
  initialFeatured?: boolean;
  initialPublished?: boolean;
  /** Server Action de sauvegarde (mode admin). Si absent → flux public `/api/tierlists`. */
  onSave?: (input: OfficialTierlistPayload) => Promise<SaveTierlistResult>;
}) {
  const tEditor = useTranslations("tierlists.editor");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState(defaultDescription);
  const [board, setBoard] = useState<Board>({ tiers: initialTiers, pool });
  const [selected, setSelected] = useState<string | null>(null);
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [dragOverZone, setDragOverZone] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);

  // Drapeaux de curation (mode admin uniquement).
  const [official, setOfficial] = useState(initialOfficial);
  const [featured, setFeatured] = useState(initialFeatured);
  const [published, setPublished] = useState(initialPublished);
  const isAdmin = admin && typeof onSave === "function";

  // Filtres & tri de la réserve.
  const [search, setSearch] = useState("");
  const [activeRace, setActiveRace] = useState<string>(TIERLIST_FILTER_ALL);
  const [activeSeries, setActiveSeries] = useState<string>(TIERLIST_FILTER_ALL);
  const [activeSaga, setActiveSaga] = useState<string>(TIERLIST_FILTER_ALL);
  const [selectedAffiliations, setSelectedAffiliations] = useState<string[]>([]);
  const [affiliationMatchMode, setAffiliationMatchMode] = useState<AffiliationMatchMode>("all");
  const [affiliationDropdownOpen, setAffiliationDropdownOpen] = useState(false);
  const [affiliationSearch, setAffiliationSearch] = useState("");
  const affiliationDropdownRef = useRef<HTMLDivElement | null>(null);
  const [onlyWithImage, setOnlyWithImage] = useState(false);
  const [sortMode, setSortMode] = useState<TierlistSortMode>("canonical");
  const [displayLimit, setDisplayLimit] = useState(POOL_PAGE_SIZE);
  const poolScrollRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Panneau d'ajout de carte custom.
  const [addOpen, setAddOpen] = useState(false);
  const [addLabel, setAddLabel] = useState("");
  const [addUrl, setAddUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Remettre la pagination à zéro quand les filtres changent.
  useEffect(() => {
    setDisplayLimit(POOL_PAGE_SIZE);
  }, [
    search,
    activeRace,
    activeSeries,
    activeSaga,
    selectedAffiliations,
    affiliationMatchMode,
    onlyWithImage,
    sortMode,
  ]);

  // Fermer le menu déroulant des affiliations au clic extérieur ou Échap.
  useEffect(() => {
    if (!affiliationDropdownOpen) return;
    function onDocPointerDown(e: MouseEvent) {
      if (
        affiliationDropdownRef.current &&
        !affiliationDropdownRef.current.contains(e.target as Node)
      ) {
        setAffiliationDropdownOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setAffiliationDropdownOpen(false);
    }
    document.addEventListener("mousedown", onDocPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [affiliationDropdownOpen]);

  function toggleAffiliation(aff: string) {
    setSelectedAffiliations((prev) =>
      prev.includes(aff) ? prev.filter((x) => x !== aff) : [...prev, aff],
    );
  }

  function place(itemId: string, targetId: string) {
    setBoard((prev) => {
      let moved: TierlistItem | undefined;
      const take = (arr: TierlistItem[]) =>
        arr.filter((i) => {
          if (i.id === itemId) {
            moved = i;
            return false;
          }
          return true;
        });
      const tiers = prev.tiers.map((t) => ({ ...t, items: take(t.items) }));
      let pool2 = take(prev.pool);
      if (!moved) return prev;
      if (targetId === "pool") {
        pool2 = [moved, ...pool2];
      } else {
        const t = tiers.find((x) => x.id === targetId);
        if (t) t.items = [...t.items, moved];
        else pool2 = [moved, ...pool2];
      }
      return { tiers, pool: pool2 };
    });
    setSelected(null);
  }

  function onTapZone(targetId: string) {
    if (selected) place(selected, targetId);
  }

  function onDrop(e: DragEvent<HTMLElement>, targetId: string) {
    e.preventDefault();
    setDragOverZone(null);
    if (dragId.current) place(dragId.current, targetId);
    dragId.current = null;
  }

  // ── Gestion des tiers (renommer, couleur, ordre, ajout, suppression) ──────
  function updateTier(tierId: string, patch: Partial<Pick<TierlistTier, "label" | "color">>) {
    setBoard((prev) => ({
      ...prev,
      tiers: prev.tiers.map((t) => (t.id === tierId ? { ...t, ...patch } : t)),
    }));
  }

  function moveTier(tierId: string, direction: -1 | 1) {
    setBoard((prev) => {
      const idx = prev.tiers.findIndex((t) => t.id === tierId);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.tiers.length) return prev;
      const next = [...prev.tiers];
      const [removed] = next.splice(idx, 1);
      next.splice(nextIdx, 0, removed);
      return { ...prev, tiers: next };
    });
  }

  function clearTier(tierId: string) {
    setBoard((prev) => {
      const target = prev.tiers.find((t) => t.id === tierId);
      if (!target || target.items.length === 0) return prev;
      return {
        tiers: prev.tiers.map((t) => (t.id === tierId ? { ...t, items: [] } : t)),
        pool: [...target.items, ...prev.pool],
      };
    });
  }

  function removeTier(tierId: string) {
    setBoard((prev) => {
      if (prev.tiers.length <= 1) return prev;
      const target = prev.tiers.find((t) => t.id === tierId);
      const returned = target ? target.items : [];
      return {
        tiers: prev.tiers.filter((t) => t.id !== tierId),
        pool: [...returned, ...prev.pool],
      };
    });
    if (editingTierId === tierId) setEditingTierId(null);
  }

  function addTier() {
    setBoard((prev) => {
      if (prev.tiers.length >= MAX_TIERS) return prev;
      const color = TIER_COLOR_PRESETS[prev.tiers.length % TIER_COLOR_PRESETS.length];
      const nextLabel = `T${prev.tiers.length + 1}`;
      return {
        ...prev,
        tiers: [
          ...prev.tiers,
          { id: `tier-${crypto.randomUUID().slice(0, 8)}`, label: nextLabel, color, items: [] },
        ],
      };
    });
  }

  // ── Ajout de carte personnalisée ──────────────────────────────────────────
  function addCard(image: string | null, libelle?: string) {
    const label = (libelle ?? addLabel).trim() || (image ? tEditor("defaultCardLabel") : "");
    if (!label) {
      setAddError(tEditor("cardNameRequired"));
      return;
    }
    const item: TierlistItem = {
      id: `custom:${crypto.randomUUID().slice(0, 12)}`,
      label: label.slice(0, 60),
      image,
      category: TIERLIST_CUSTOM_CATEGORY,
    };
    setBoard((prev) => ({ ...prev, pool: [item, ...prev.pool] }));
    setAddLabel("");
    setAddUrl("");
    setAddError(null);
    setActiveRace(TIERLIST_CUSTOM_CATEGORY);
    setActiveSeries(TIERLIST_FILTER_ALL);
    setActiveSaga(TIERLIST_FILTER_ALL);
    setSelectedAffiliations([]);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onPickFile(file: File) {
    setAddError(null);
    if (file.size > 4 * 1024 * 1024) {
      setAddError(tEditor("imageTooLarge"));
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/tierlists/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        setAddError(data.error ?? tEditor("uploadError"));
        return;
      }
      const nomFichier = file.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 60);
      addCard(data.path, addLabel.trim() || nomFichier);
    } catch {
      setAddError(tEditor("uploadNetworkError"));
    } finally {
      setUploading(false);
    }
  }

  function addByUrl() {
    const u = addUrl.trim();
    if (!/^https:\/\//i.test(u)) {
      setAddError(tEditor("httpsUrlRequired"));
      return;
    }
    addCard(u);
  }

  async function save() {
    setError(null);
    if (title.trim().length < 2) {
      setError(tEditor("titleRequired"));
      return;
    }
    if (board.tiers.every((t) => t.items.length === 0)) {
      setError(tEditor("placeOneCard"));
      return;
    }
    setSaving(true);

    if (isAdmin && onSave) {
      try {
        const res = await onSave({
          id: tierlistId,
          title: title.trim(),
          description: description.trim() || null,
          templateKey,
          tiers: board.tiers,
          official,
          featured,
          published,
        });
        if (!res.ok) {
          setError(res.error);
          setSaving(false);
          return;
        }
        router.push("/admin/tierlists");
        router.refresh();
      } catch {
        setError(tEditor("saveErrorRetry"));
        setSaving(false);
      }
      return;
    }

    // Flux public : PATCH /api/tierlists/[id] (édition) ou POST /api/tierlists (création).
    try {
      const isEdit = !!tierlistId;
      const res = await fetch(isEdit ? `/api/tierlists/${tierlistId}` : "/api/tierlists", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          templateKey,
          tiers: board.tiers,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { slug?: string; error?: string };
      if (!res.ok || !data.slug) {
        setError(data.error ?? tEditor("saveError"));
        setSaving(false);
        return;
      }
      router.push(`/tierlists/${data.slug}`);
      router.refresh();
    } catch {
      setError(tEditor("networkErrorRetry"));
      setSaving(false);
    }
  }

  // Facettes dynamiques calculées depuis la réserve courante.
  const facets = useMemo(() => extractPoolFacets(board.pool), [board.pool]);

  useEffect(() => {
    if (activeRace !== TIERLIST_FILTER_ALL && !facets.races.some((r) => r.value === activeRace)) {
      setActiveRace(TIERLIST_FILTER_ALL);
    }
  }, [facets.races, activeRace]);

  useEffect(() => {
    if (
      activeSeries !== TIERLIST_FILTER_ALL &&
      !facets.series.some((s) => s.value === activeSeries)
    ) {
      setActiveSeries(TIERLIST_FILTER_ALL);
    }
  }, [facets.series, activeSeries]);

  useEffect(() => {
    if (activeSaga !== TIERLIST_FILTER_ALL && !facets.sagas.some((s) => s.value === activeSaga)) {
      setActiveSaga(TIERLIST_FILTER_ALL);
    }
  }, [facets.sagas, activeSaga]);

  useEffect(() => {
    if (selectedAffiliations.length === 0) return;
    const available = new Set(facets.affiliations.map((a) => a.value));
    const pruned = selectedAffiliations.filter((a) => available.has(a));
    if (pruned.length !== selectedAffiliations.length) {
      setSelectedAffiliations(pruned);
    }
  }, [facets.affiliations, selectedAffiliations]);

  const filteredAffiliationOptions = useMemo(() => {
    const q = affiliationSearch.trim().toLowerCase();
    if (!q) return facets.affiliations;
    return facets.affiliations.filter((a) => a.value.toLowerCase().includes(q));
  }, [facets.affiliations, affiliationSearch]);

  const visiblePool = useMemo(
    () =>
      filterAndSortPool(board.pool, {
        search,
        race: activeRace,
        series: activeSeries,
        saga: activeSaga,
        affiliations: selectedAffiliations,
        affiliationMatchMode,
        onlyWithImage,
        sort: sortMode,
      }),
    [
      board.pool,
      search,
      activeRace,
      activeSeries,
      activeSaga,
      selectedAffiliations,
      affiliationMatchMode,
      onlyWithImage,
      sortMode,
    ],
  );

  const displayedPool = useMemo(
    () => visiblePool.slice(0, displayLimit),
    [visiblePool, displayLimit],
  );

  // Chargement automatique fluide au défilement dans la réserve : tous les personnages
  // apparaissent sans effort dès qu'on scrolle.
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    const root = poolScrollRef.current;
    if (!sentinel || !root || displayLimit >= visiblePool.length) return;
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDisplayLimit((n) => Math.min(visiblePool.length, n + POOL_SCROLL_STEP));
        }
      },
      { root, rootMargin: "240px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [displayLimit, visiblePool.length]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    activeRace !== TIERLIST_FILTER_ALL ||
    activeSeries !== TIERLIST_FILTER_ALL ||
    activeSaga !== TIERLIST_FILTER_ALL ||
    selectedAffiliations.length > 0 ||
    onlyWithImage ||
    sortMode !== "canonical";

  function clearFilters() {
    setSearch("");
    setActiveRace(TIERLIST_FILTER_ALL);
    setActiveSeries(TIERLIST_FILTER_ALL);
    setActiveSaga(TIERLIST_FILTER_ALL);
    setSelectedAffiliations([]);
    setAffiliationSearch("");
    setOnlyWithImage(false);
    setSortMode("canonical");
  }

  const placedCount = board.tiers.reduce((n, t) => n + t.items.length, 0);
  const totalCount = placedCount + board.pool.length;

  const selectedItem = useMemo(() => {
    if (!selected) return null;
    const inPool = board.pool.find((i) => i.id === selected);
    if (inPool) return inPool;
    for (const t of board.tiers) {
      const found = t.items.find((i) => i.id === selected);
      if (found) return found;
    }
    return null;
  }, [selected, board]);

  const renderCard = (it: TierlistItem) => {
    const isSel = selected === it.id;
    const subtitle = it.sagas?.[0] || it.category || null;
    return (
      <button
        key={it.id}
        type="button"
        draggable
        onDragStart={() => {
          dragId.current = it.id;
        }}
        onDragEnd={() => {
          setDragOverZone(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          setSelected((s) => (s === it.id ? null : it.id));
        }}
        aria-pressed={isSel}
        title={subtitle ? `${it.label} — ${subtitle}` : it.label}
        className={`group relative block h-16 w-16 shrink-0 cursor-grab overflow-hidden rounded-lg border bg-gradient-to-b from-white/10 to-black/60 transition-all duration-150 active:cursor-grabbing sm:h-[4.5rem] sm:w-[4.5rem] ${
          isSel
            ? "z-10 scale-105 border-dbz-amber ring-2 ring-dbz-amber shadow-[0_0_18px_rgba(246,177,45,.45)]"
            : "border-white/12 hover:z-10 hover:scale-105 hover:border-dbz-orange/70 hover:shadow-[0_0_12px_rgba(243,132,24,.3)]"
        }`}
      >
        <CardPortrait item={it} />
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* En-tête : titre, description & progression */}
      <div className="rounded-2xl border border-white/12 bg-[linear-gradient(145deg,rgba(243,132,24,.08),rgba(0,0,0,.45))] p-4 shadow-[0_12px_36px_rgba(0,0,0,.35)]">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            aria-label={tEditor("titleLabel")}
            placeholder={tEditor("titleLabel")}
            className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm font-bold text-white outline-none transition-colors focus:border-dbz-amber"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
            aria-label={tEditor("descriptionLabel")}
            placeholder={tEditor("descriptionPlaceholder")}
            className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white/85 outline-none transition-colors focus:border-dbz-amber"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-white/60">
          <p className="flex items-center gap-1.5">
            <Sparkles size={14} className="shrink-0 text-dbz-amber" aria-hidden />
            <span>{tEditor("instructions")}</span>
          </p>
          <span className="inline-flex items-center gap-2 rounded-full border border-dbz-amber/30 bg-dbz-amber/10 px-3 py-1 text-[11px] font-bold text-dbz-amber">
            {tEditor("progress", { placed: placedCount, total: totalCount })}
          </span>
        </div>
      </div>

      {/* Barre d'assignation rapide quand une carte est sélectionnée */}
      {selectedItem && (
        <div className="sticky top-2 z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dbz-amber/50 bg-[#17130d]/95 p-3 shadow-[0_12px_36px_rgba(0,0,0,.65)] backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-dbz-amber/50 bg-black/50">
              <CardPortrait item={selectedItem} compact />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">{selectedItem.label}</p>
              <p className="truncate text-[11px] text-white/55">
                {[selectedItem.category, selectedItem.sagas?.[0]].filter(Boolean).join(" · ") ||
                  tEditor("cardSelected")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {board.tiers.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => place(selectedItem.id, t.id)}
                className="min-w-9 rounded-lg px-2.5 py-1.5 text-xs font-black text-black/90 shadow-sm transition-transform hover:scale-105"
                style={{ background: t.color }}
              >
                {t.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => place(selectedItem.id, "pool")}
              className="rounded-lg border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:border-white/45"
            >
              {tEditor("sendToPoolShort")}
            </button>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label={tCommon("close")}
              className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Tiers */}
      <div className="flex flex-col gap-2">
        {board.tiers.map((t, tierIdx) => {
          const isEditing = editingTierId === t.id;
          const isOver = dragOverZone === t.id;
          return (
            <div
              key={t.id}
              onClick={() => onTapZone(t.id)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverZone !== t.id) setDragOverZone(t.id);
              }}
              onDragLeave={() => {
                if (dragOverZone === t.id) setDragOverZone(null);
              }}
              onDrop={(e) => onDrop(e, t.id)}
              className={`overflow-hidden rounded-xl border transition-all ${
                isOver
                  ? "border-dbz-amber bg-dbz-amber/10 ring-1 ring-dbz-amber"
                  : selected
                    ? "cursor-pointer border-dbz-amber/40 bg-black/35"
                    : "border-white/12 bg-black/35"
              }`}
            >
              <div className="flex">
                <div
                  className="relative flex w-16 shrink-0 flex-col items-center justify-center px-1 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.35)] sm:w-20"
                  style={{ background: t.color }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTapZone(t.id);
                    }}
                    aria-label={tEditor("placeInTier", { tier: t.label })}
                    className="w-full cursor-pointer break-words text-lg font-black leading-tight text-black/85 sm:text-xl"
                  >
                    {t.label}
                  </button>
                  <span className="mt-0.5 rounded-full bg-black/20 px-1.5 text-[10px] font-bold text-black/80">
                    {t.items.length}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingTierId((cur) => (cur === t.id ? null : t.id));
                    }}
                    aria-label={tEditor("editTier", { tier: t.label })}
                    className="mt-1 rounded p-0.5 text-black/60 transition-colors hover:bg-black/20 hover:text-black"
                  >
                    <Settings2 size={13} />
                  </button>
                </div>

                <div className="flex min-h-[5rem] flex-1 flex-wrap content-start gap-1.5 p-2">
                  {t.items.map(renderCard)}
                  {t.items.length === 0 && (
                    <span className="self-center px-2 text-[12px] italic text-white/30">
                      {selected ? tEditor("tapToDropHere") : "—"}
                    </span>
                  )}
                </div>
              </div>

              {/* Panneau d'édition du tier */}
              {isEditing && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-wrap items-center gap-3 border-t border-white/10 bg-[#121217] px-3 py-2.5 text-xs"
                >
                  <input
                    value={t.label}
                    onChange={(e) => updateTier(t.id, { label: e.target.value.slice(0, 24) })}
                    maxLength={24}
                    aria-label={tEditor("tierNameLabel")}
                    className="w-28 rounded-md border border-white/15 bg-black/60 px-2 py-1 text-xs font-bold text-white outline-none focus:border-dbz-amber"
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    {TIER_COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateTier(t.id, { color: c })}
                        aria-label={c}
                        className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                          t.color.toLowerCase() === c
                            ? "border-white ring-2 ring-white/50"
                            : "border-black/40"
                        }`}
                        style={{ background: c }}
                      />
                    ))}
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(t.color) ? t.color : "#ff9800"}
                      onChange={(e) => updateTier(t.id, { color: e.target.value })}
                      aria-label={tEditor("tierColorLabel")}
                      className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveTier(t.id, -1)}
                      disabled={tierIdx === 0}
                      title={tEditor("moveTierUp")}
                      className="rounded-md border border-white/15 p-1 text-white/75 hover:border-white/40 disabled:opacity-30"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTier(t.id, 1)}
                      disabled={tierIdx === board.tiers.length - 1}
                      title={tEditor("moveTierDown")}
                      className="rounded-md border border-white/15 p-1 text-white/75 hover:border-white/40 disabled:opacity-30"
                    >
                      <ArrowDown size={13} />
                    </button>
                    {t.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => clearTier(t.id)}
                        className="rounded-md border border-white/15 px-2 py-1 text-[11px] font-semibold text-white/75 hover:border-dbz-amber/50 hover:text-dbz-amber"
                      >
                        {tEditor("clearTier")}
                      </button>
                    )}
                    {board.tiers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTier(t.id)}
                        title={tEditor("deleteTier")}
                        className="rounded-md border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {board.tiers.length < MAX_TIERS && (
          <button
            type="button"
            onClick={addTier}
            className="inline-flex w-fit items-center gap-1.5 self-start rounded-lg border border-dashed border-white/20 px-3 py-1.5 text-xs font-semibold text-white/65 transition-colors hover:border-dbz-amber/60 hover:text-dbz-amber"
          >
            <Plus size={14} />
            {tEditor("addTier")}
          </button>
        )}
      </div>

      {/* Réserve (cartes non classées) + filtres avancés + ajout */}
      <div
        onClick={() => onTapZone("pool")}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverZone !== "pool") setDragOverZone("pool");
        }}
        onDragLeave={() => {
          if (dragOverZone === "pool") setDragOverZone(null);
        }}
        onDrop={(e) => onDrop(e, "pool")}
        className={`rounded-2xl border bg-[#121116]/90 p-4 transition-colors ${
          dragOverZone === "pool"
            ? "border-dbz-amber ring-1 ring-dbz-amber"
            : selected
              ? "cursor-pointer border-dbz-amber/40"
              : "border-white/12"
        }`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTapZone("pool");
            }}
            aria-label={tEditor("returnToPool")}
            className="cursor-pointer font-scouter text-[12px] font-bold uppercase tracking-[0.16em] text-dbz-amber"
          >
            {tEditor("pool", { count: visiblePool.length })}
            {visiblePool.length !== board.pool.length ? ` / ${board.pool.length}` : ""}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {visiblePool.length > displayLimit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDisplayLimit(visiblePool.length);
                }}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[12px] font-semibold text-white/80 transition-colors hover:border-dbz-amber/50 hover:text-dbz-amber"
              >
                {tEditor("showAll", { count: visiblePool.length })}
              </button>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  clearFilters();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[12px] font-semibold text-white/70 hover:border-white/40 hover:text-white"
              >
                <RotateCcw size={12} />
                {tEditor("resetFilters")}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAddOpen((v) => !v);
              }}
              className="rounded-lg border border-dbz-amber/45 bg-dbz-amber/10 px-3 py-1 text-[12px] font-bold text-dbz-amber transition-colors hover:bg-dbz-amber/20"
            >
              {addOpen ? tCommon("close") : tEditor("addImage")}
            </button>
          </div>
        </div>

        {/* Panneau d'ajout de carte custom */}
        {addOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mb-4 grid gap-2.5 rounded-xl border border-white/12 bg-black/45 p-3.5 sm:grid-cols-[1fr_auto]"
          >
            <input
              value={addLabel}
              onChange={(e) => setAddLabel(e.target.value)}
              maxLength={60}
              aria-label={tEditor("newCardName")}
              placeholder={tEditor("newCardNamePlaceholder")}
              className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-sm text-white outline-none focus:border-dbz-amber sm:col-span-2"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                aria-label={tEditor("newCardImage")}
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onPickFile(f);
                }}
                className="max-w-[13rem] text-[12px] text-white/70 file:mr-2 file:rounded file:border-0 file:bg-dbz-amber file:px-2.5 file:py-1 file:text-[12px] file:font-bold file:text-black"
              />
              {uploading && (
                <span className="text-[12px] text-white/50">{tEditor("uploading")}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                value={addUrl}
                onChange={(e) => setAddUrl(e.target.value)}
                aria-label={tEditor("imageUrlLabel")}
                placeholder={tEditor("imageUrlPlaceholder")}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-sm text-white outline-none focus:border-dbz-amber"
              />
              <button
                type="button"
                onClick={addByUrl}
                className="shrink-0 rounded-lg border border-white/20 px-3 py-1.5 text-[12px] font-bold text-white/85 hover:border-white/50"
              >
                URL
              </button>
            </div>
            <button
              type="button"
              onClick={() => addCard(null)}
              className="justify-self-start text-[12px] text-white/55 hover:text-white/85 sm:col-span-2"
            >
              {tEditor("addTextCard")}
            </button>
            {addError && (
              <p role="alert" className="text-[12px] font-semibold text-rose-400 sm:col-span-2">
                {addError}
              </p>
            )}
          </div>
        )}

        {/* Barre de filtres multi-critères (Recherche, Saga, Affiliations à cocher, Tri, Série, Race) */}
        {board.pool.length > 0 && (
          <div className="mb-3.5 flex flex-col gap-2.5" onClick={(e) => e.stopPropagation()}>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {/* Recherche */}
              <div className="relative">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
                  aria-hidden
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label={tEditor("searchLabel")}
                  placeholder={tEditor("searchPlaceholder")}
                  className="w-full rounded-lg border border-white/15 bg-black/55 py-1.5 pl-8 pr-3 text-sm text-white outline-none focus:border-dbz-amber"
                />
              </div>

              {/* Filtre Saga */}
              {facets.sagas.length > 0 && (
                <select
                  value={activeSaga}
                  onChange={(e) => setActiveSaga(e.target.value)}
                  aria-label={tEditor("filterSaga")}
                  className="rounded-lg border border-white/15 bg-black/70 px-2.5 py-1.5 text-sm text-white outline-none focus:border-dbz-amber"
                >
                  <option value={TIERLIST_FILTER_ALL}>{tEditor("allSagas")}</option>
                  {facets.sagas.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.value} ({s.count})
                    </option>
                  ))}
                </select>
              )}

              {/* Champ défilant multi-cases à cocher : Affiliations */}
              {facets.affiliations.length > 0 && (
                <div ref={affiliationDropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setAffiliationDropdownOpen((v) => !v)}
                    aria-expanded={affiliationDropdownOpen}
                    aria-haspopup="listbox"
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors ${
                      selectedAffiliations.length > 0
                        ? "border-emerald-400/70 bg-emerald-400/10 text-emerald-200"
                        : "border-white/15 bg-black/70 text-white hover:border-white/35"
                    }`}
                  >
                    <span className="truncate">
                      {selectedAffiliations.length === 0
                        ? tEditor("allAffiliations")
                        : tEditor("selectedAffiliationsCount", {
                            count: selectedAffiliations.length,
                          })}
                    </span>
                    <ChevronDown
                      size={15}
                      className={`shrink-0 transition-transform ${
                        affiliationDropdownOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden
                    />
                  </button>

                  {affiliationDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full z-40 mt-1.5 min-w-[17rem] rounded-xl border border-white/15 bg-[#121117] p-2.5 shadow-[0_18px_48px_rgba(0,0,0,.75)]">
                      {/* Recherche rapide dans les affiliations */}
                      <div className="relative mb-2">
                        <Search
                          size={13}
                          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/40"
                          aria-hidden
                        />
                        <input
                          aria-label={tEditor("searchAffiliationPlaceholder")}
                          value={affiliationSearch}
                          onChange={(e) => setAffiliationSearch(e.target.value)}
                          placeholder={tEditor("searchAffiliationPlaceholder")}
                          className="w-full rounded-lg border border-white/12 bg-black/60 py-1 pl-7 pr-2 text-xs text-white outline-none focus:border-emerald-400"
                        />
                      </div>

                      {/* Mode ET / OU + Tout décocher */}
                      <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-2 text-[11px]">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setAffiliationMatchMode("all")}
                            className={`rounded px-2 py-0.5 font-bold transition-colors ${
                              affiliationMatchMode === "all"
                                ? "bg-emerald-400/20 text-emerald-300"
                                : "text-white/55 hover:text-white"
                            }`}
                          >
                            {tEditor("matchAll")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setAffiliationMatchMode("any")}
                            className={`rounded px-2 py-0.5 font-bold transition-colors ${
                              affiliationMatchMode === "any"
                                ? "bg-emerald-400/20 text-emerald-300"
                                : "text-white/55 hover:text-white"
                            }`}
                          >
                            {tEditor("matchAny")}
                          </button>
                        </div>
                        {selectedAffiliations.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedAffiliations([])}
                            className="font-semibold text-white/55 hover:text-rose-300"
                          >
                            {tEditor("clearAffiliations")}
                          </button>
                        )}
                      </div>

                      {/* Liste défilante de cases à cocher */}
                      <div className="max-h-64 space-y-0.5 overflow-y-auto pr-1">
                        {filteredAffiliationOptions.map((a) => {
                          const checked = selectedAffiliations.includes(a.value);
                          return (
                            <label
                              key={a.value}
                              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                                checked
                                  ? "bg-emerald-400/15 text-emerald-200"
                                  : "text-white/80 hover:bg-white/5"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAffiliation(a.value)}
                                  className="h-3.5 w-3.5 shrink-0 accent-emerald-400"
                                />
                                <span className="truncate font-medium">{a.value}</span>
                              </span>
                              <span className="shrink-0 text-[11px] text-white/45">
                                ({a.count})
                              </span>
                            </label>
                          );
                        })}
                        {filteredAffiliationOptions.length === 0 && (
                          <p className="px-2 py-2 text-center text-xs italic text-white/45">
                            {tEditor("noMatch")}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tri */}
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as TierlistSortMode)}
                aria-label={tEditor("sortLabel")}
                className="rounded-lg border border-white/15 bg-black/70 px-2.5 py-1.5 text-sm text-white outline-none focus:border-dbz-amber"
              >
                <option value="canonical">{tEditor("sortCanonical")}</option>
                <option value="alpha-asc">{tEditor("sortAlphaAsc")}</option>
                <option value="alpha-desc">{tEditor("sortAlphaDesc")}</option>
              </select>
            </div>

            {/* Étiquettes des affiliations cochées (retrait en 1 clic) */}
            {selectedAffiliations.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
                  {tEditor("filterAffiliation")} (
                  {affiliationMatchMode === "all" ? tEditor("matchAll") : tEditor("matchAny")})
                </span>
                {selectedAffiliations.map((aff) => (
                  <button
                    key={aff}
                    type="button"
                    onClick={() => toggleAffiliation(aff)}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/25"
                  >
                    <span>{aff}</span>
                    <X size={11} aria-hidden />
                  </button>
                ))}
              </div>
            )}

            {/* Pilules Série + filtre image */}
            {(facets.series.length > 0 || board.pool.some((i) => !i.image)) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {facets.series.length > 0 && (
                  <>
                    <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-white/40">
                      {tEditor("filterSeries")}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSeries(TIERLIST_FILTER_ALL)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        activeSeries === TIERLIST_FILTER_ALL
                          ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                          : "border-white/12 text-white/60 hover:border-white/35"
                      }`}
                    >
                      {tCommon("filterAll")}
                    </button>
                    {facets.series.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => setActiveSeries(s.value)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                          activeSeries === s.value
                            ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                            : "border-white/12 text-white/60 hover:border-white/35"
                        }`}
                      >
                        {s.value} <span className="opacity-65">({s.count})</span>
                      </button>
                    ))}
                  </>
                )}

                {board.pool.some((i) => !i.image) && (
                  <button
                    type="button"
                    onClick={() => setOnlyWithImage((v) => !v)}
                    aria-pressed={onlyWithImage}
                    className={`ml-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                      onlyWithImage
                        ? "border-sky-400/60 bg-sky-400/15 text-sky-300"
                        : "border-white/12 text-white/55 hover:border-white/35"
                    }`}
                  >
                    <ImageIcon size={11} />
                    {tEditor("onlyWithImage")}
                  </button>
                )}
              </div>
            )}

            {/* Pilules Race */}
            {facets.races.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-white/40">
                  {tEditor("filterRace")}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveRace(TIERLIST_FILTER_ALL)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    activeRace === TIERLIST_FILTER_ALL
                      ? "border-dbz-amber bg-dbz-amber/15 text-dbz-amber"
                      : "border-white/12 text-white/60 hover:border-white/35"
                  }`}
                >
                  {tCommon("filterAll")}
                </button>
                {facets.races.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setActiveRace(r.value)}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                      activeRace === r.value
                        ? "border-dbz-amber bg-dbz-amber/15 text-dbz-amber"
                        : "border-white/12 text-white/60 hover:border-white/35"
                    }`}
                  >
                    {r.value === TIERLIST_CUSTOM_CATEGORY
                      ? tEditor("customCategory")
                      : r.value === TIERLIST_OTHER_CATEGORY
                        ? tEditor("otherCategory")
                        : r.value}{" "}
                    <span className="opacity-65">({r.count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Grille de cartes de la réserve (scroll infini fluide pour 1 300+ personnages) */}
        <div
          ref={poolScrollRef}
          className="flex max-h-[36rem] flex-wrap content-start gap-1.5 overflow-y-auto pr-1"
        >
          {displayedPool.map(renderCard)}
          {visiblePool.length > displayLimit && (
            <div ref={loadMoreRef} className="h-6 w-full shrink-0" aria-hidden />
          )}
          {board.pool.length === 0 &&
            (placedCount > 0 ? (
              <span className="text-[12px] italic text-white/50">{tEditor("allPlaced")}</span>
            ) : (
              <span className="text-[12px] italic text-white/50">{tEditor("addOwnCards")}</span>
            ))}
          {board.pool.length > 0 && visiblePool.length === 0 && (
            <span className="text-[12px] italic text-white/50">{tEditor("noMatch")}</span>
          )}
        </div>

        {/* Boutons d'expansion rapide si des cartes restent au-delà de la fenêtre chargée */}
        {visiblePool.length > displayLimit && (
          <div
            className="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDisplayLimit((n) => n + POOL_SCROLL_STEP)}
              className="rounded-lg border border-dbz-amber/40 bg-dbz-amber/10 px-4 py-1.5 text-xs font-bold text-dbz-amber transition-colors hover:bg-dbz-amber/20"
            >
              {tEditor("showMore", {
                remaining: visiblePool.length - displayLimit,
              })}
            </button>
            <button
              type="button"
              onClick={() => setDisplayLimit(visiblePool.length)}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/65 transition-colors hover:border-white/40 hover:text-white"
            >
              {tEditor("showAll", { count: visiblePool.length })}
            </button>
          </div>
        )}
      </div>

      {/* Drapeaux de curation — admin uniquement. */}
      {isAdmin && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dbz-amber/25 bg-black/30 p-3.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-dbz-amber/80">
            {tEditor("curation")}
          </span>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-white/85">
            <input
              type="checkbox"
              checked={official}
              onChange={(e) => setOfficial(e.target.checked)}
              className="h-4 w-4 accent-dbz-amber"
            />
            {tEditor("official")}
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-white/85">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="h-4 w-4 accent-dbz-amber"
            />
            {tEditor("featured")}
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-white/85">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-4 w-4 accent-dbz-amber"
            />
            {tEditor("published")}
          </label>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[13px] font-semibold text-rose-400">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-xl bg-gradient-to-r from-dbz-orange to-dbz-amber px-6 py-2.5 text-sm font-bold text-black shadow-[0_6px_24px_rgba(243,132,24,.35)] transition-all hover:brightness-110 disabled:opacity-50"
        >
          {saving
            ? tEditor("saving")
            : tierlistId
              ? tEditor("update")
              : isAdmin
                ? tEditor("create")
                : tEditor("publish")}
        </button>
        <button
          type="button"
          onClick={() => {
            setBoard((prev) => {
              const vues = new Set<string>();
              const reserve = [...prev.pool, ...prev.tiers.flatMap((t) => t.items)].filter(
                (i) => !vues.has(i.id) && vues.add(i.id),
              );
              return { tiers: prev.tiers.map((t) => ({ ...t, items: [] })), pool: reserve };
            });
            setSelected(null);
          }}
          className="rounded-xl border border-white/15 px-4 py-2.5 text-[13px] font-semibold text-white/60 transition-colors hover:border-white/35 hover:text-white"
        >
          {tEditor("reset")}
        </button>
      </div>
    </div>
  );
}
