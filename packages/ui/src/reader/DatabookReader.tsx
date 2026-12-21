/* oxlint-disable eslint/no-unused-vars, react/incompatible-library, react-hooks/exhaustive-deps, react/no-object-type-as-default-prop, jsx-a11y/prefer-tag-over-role, react/no-array-index-key, jsx-a11y/no-noninteractive-tabindex, jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-static-element-interactions -- behavior-preserving legacy pattern, reviewed */
"use client";
// SPDX-License-Identifier: Apache-2.0
// Copied from @aphrody/shenron-m3-reader@3.3.4 (src/DatabookReader.tsx); owned by @aphrody/shenron-ui since the Shenron extraction.
/**
 * Lecteur de databook / interview — format manga + légende.
 *
 * Deux modes :
 *  - Vertical (défaut) : défilement webtoon, image puis texte en dessous.
 *  - Paginé : une planche à la fois (Swiper). Sur grand écran, layout
 *    planche | texte côte à côte pour que les légendes longues ne mangent
 *    plus l'image, ou double page (touche D) pour feuilleter les scans.
 *    Clic sur la planche → lightbox plein écran : pincement, double tap,
 *    glisser une planche agrandie, balayage pour tourner la page.
 *
 * Plein écran (touche F) : plein écran d'élément du navigateur, offert quand il est disponible.
 *
 * Les pages sans image ni texte sont filtrées côté public (slots admin vides).
 * LTR par défaut. Affiche le `number` éditorial (pas seulement l'index).
 */

import type React from "react";
import type { ReactNode } from "react";
import {
  type ReactElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useTranslations } from "use-intl";
import { useFocusTrap } from "./use-focus-trap";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ExternalLink,
  LayoutGrid,
  Link2,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  RotateCcw,
  ScrollText,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Mousewheel, Virtual, Zoom } from "swiper/modules";

// eslint-disable-next-line import/no-unassigned-import -- Swiper layout and interactions require this stylesheet.
import "swiper/css";
// eslint-disable-next-line import/no-unassigned-import -- Swiper layout and interactions require this stylesheet.
import "swiper/css/zoom";
// eslint-disable-next-line import/no-unassigned-import -- Swiper layout and interactions require this stylesheet.
import "swiper/css/virtual";

import {
  LARGE_SCREEN_QUERY,
  SHOW_STRIP_MAX,
  type ViewMode,
  useFullscreen,
  useMediaQuery,
  useSwiperSync,
  useVerticalScrollSync,
  virtualRowStyle,
} from "./use-reader-core";
import { ZOOM_MAX, usePinchZoom } from "./use-pinch-zoom";

export type DatabookReaderPage = {
  /** Numéro affiché (auto 1…N, modifiable côté admin). */
  number?: number | null;
  image?: string | null;
  /**
   * Transcription — présente pour les premières planches seulement.
   * Au-delà, la fiche envoie `text: null` et `aDuTexte: true`, et le lecteur
   * demande le texte au fournisseur de transcriptions au fil du défilement :
   * embarquer les 313 transcriptions d'un Daizenshuu pesait 412 Ko de charge
   * RSC pour une planche lue.
   */
  text?: string | null;
  /** La planche PORTE une transcription, même si elle n'est pas encore chargée. */
  aDuTexte?: boolean;
  /** Transcription relue à l'image : pas d'avertissement de lecture douteuse. */
  verifiee?: boolean;
};

export type ReaderTranscription = { text: string; page: number; verified: boolean };

export type DatabookReaderProps = {
  pages: DatabookReaderPage[];
  title: string;
  resolveAssetUrl?: (path: string) => string;
  imageSrc?: (url: string, width: number) => string;
  imageSrcSet?: (url: string, widths: number[]) => string | null;
  loadTranscriptions?: (pages: number[], signal: AbortSignal) => Promise<Record<string, string>>;
  renderTranscription?: (transcription: ReaderTranscription) => ReactNode;
  preloadCount?: number;
  /** Optional editorial page number to open on initial mount (e.g. from `?page=7`). */
  initialPage?: number;
  /** Canonical printed page number, unlike the manga reader's one-based ordinal. */
  onPageChange?: (number: number) => void;
  /** Optional HD original scan toggle controlled by the host. */
  hdMode?: boolean;
  onToggleHdMode?: () => void;
};

type ResolvedPage = {
  /** Numéro affiché (édition admin) — pas forcément = position dans le lecteur. */
  number: number;
  imageUrl: string | null;
  text: string | null;
  /** Une transcription existe côté serveur, chargée ou non. */
  aDuTexte: boolean;
  /** Transcription acquittée à la main (drapeau porté par la fiche). */
  verifiee: boolean;
};

function pageNumber(p: DatabookReaderPage, fallback: number): number {
  const raw = p.number as unknown;
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.trunc(raw);
  if (typeof raw === "string" && String(raw).trim() && Number.isFinite(Number(raw))) {
    return Math.trunc(Number(raw));
  }
  return fallback;
}

function resolvePages(
  pages: DatabookReaderPage[],
  resolveAssetUrl: (path: string) => string,
): ResolvedPage[] {
  const out: ResolvedPage[] = [];
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const img = typeof p.image === "string" && p.image.trim() ? p.image.trim() : null;
    const text = typeof p.text === "string" && p.text.trim() ? p.text.trim() : null;
    const aDuTexte = p.aDuTexte === true || text !== null;
    // Une planche sans image ET sans transcription est un emplacement vide
    // réservé côté studio : elle ne se montre pas au public.
    if (!img && !aDuTexte) continue;
    out.push({
      number: pageNumber(p, i + 1),
      imageUrl: img ? resolveAssetUrl(img) : null,
      text,
      aDuTexte,
      verifiee: p.verifiee === true,
    });
  }
  return out;
}

/** Combien de planches autour de la courante on charge d'avance. */
const FENETRE_TEXTE = 6;

/**
 * Transcriptions chargées à la demande.
 *
 * La fiche n'embarque que les premières ; celles qu'on approche sont demandées
 * par fenêtres au fournisseur transmis par l'hôte. Une planche déjà connue n'est
 * jamais redemandée, et un échec réseau laisse simplement la planche sans
 * texte — jamais d'erreur jetée à la figure d'un lecteur qui feuillette.
 */
function useTextesPlanches(
  loadTranscriptions: DatabookReaderProps["loadTranscriptions"],
  items: ResolvedPage[],
  current: number,
): Map<number, string> {
  const [charges, setCharges] = useState<Map<number, string>>(() => new Map());
  // Les numéros déjà demandés (succès ou échec) : sans cette mémoire, une
  // planche sans transcription serait redemandée à chaque défilement.
  const demandes = useRef<Set<number>>(new Set());

  const manquants = useMemo(() => {
    if (!loadTranscriptions) return [];
    const de = Math.max(0, current - FENETRE_TEXTE);
    const a = Math.min(items.length, current + FENETRE_TEXTE + 1);
    const out: number[] = [];
    for (let i = de; i < a; i++) {
      const it = items[i];
      if (!it || !it.aDuTexte || it.text !== null) continue;
      if (charges.has(it.number)) continue;
      out.push(it.number);
    }
    return out;
  }, [loadTranscriptions, items, current, charges]);

  useEffect(() => {
    const aDemander = manquants.filter((n) => !demandes.current.has(n));
    if (aDemander.length === 0) return;
    for (const n of aDemander) demandes.current.add(n);
    const stop = new AbortController();
    let abouti = false;
    loadTranscriptions!(aDemander, stop.signal)
      .then((textes) => ({ textes }))
      .then((d: { textes?: Record<string, string> }) => {
        abouti = true;
        const recus = Object.entries(d.textes ?? {});
        if (recus.length === 0) return undefined;
        setCharges((prec) => {
          const suiv = new Map(prec);
          for (const [n, t] of recus) suiv.set(Number(n), t);
          return suiv;
        });
        return undefined;
      })
      .catch(() => {
        // Hors ligne : ces planches seront redemandées au prochain défilement
        // (une annulation est déjà traitée par le nettoyage de l'effet).
        if (!stop.signal.aborted) for (const n of aDemander) demandes.current.delete(n);
      });
    return () => {
      stop.abort();
      // Requête annulée avant sa réponse : libérer ses numéros avant le prochain passage de l'effet.
      if (!abouti) for (const n of aDemander) demandes.current.delete(n);
    };
  }, [manquants, loadTranscriptions]);

  return charges;
}

export function DatabookReader({
  pages,
  title,
  resolveAssetUrl = (path) => path,
  imageSrc = (url) => url,
  imageSrcSet = () => null,
  loadTranscriptions,
  renderTranscription,
  preloadCount = 4,
  initialPage,
  onPageChange,
  hdMode = false,
  onToggleHdMode,
}: DatabookReaderProps): ReactElement {
  const t = useTranslations("reader");
  const tCommon = useTranslations("common");
  const containerRef = useRef<HTMLDivElement>(null);
  const lightboxRef = useRef<HTMLDivElement>(null);
  const contactSheetRef = useRef<HTMLDivElement>(null);
  const thumbStripRef = useRef<HTMLDivElement>(null);
  const baseId = useId();

  const items = useMemo(() => resolvePages(pages, resolveAssetUrl), [pages, resolveAssetUrl]);
  const total = items.length;

  const initialIndex = useMemo(() => {
    if (total === 0 || initialPage == null || !Number.isFinite(initialPage)) return 0;
    const target = Math.trunc(initialPage);
    if (target <= 0) return 0;
    const byNumber = items.findIndex((it) => it.number === target);
    if (byNumber >= 0) return byNumber;
    return Math.min(Math.max(target - 1, 0), total - 1);
  }, [items, total, initialPage]);

  const [mode, setMode] = useState<ViewMode>("vertical");
  const [current, setCurrent] = useState(initialIndex);
  const [retriedUrls, setRetriedUrls] = useState<Record<string, boolean>>({});
  const [wideMode, setWideMode] = useState(false);
  const [landscapeRows, setLandscapeRows] = useState<Record<number, boolean>>({});
  const [contactSheetOpen, setContactSheetOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const selectedNumber = items[current]?.number;
  useEffect(() => {
    if (selectedNumber !== undefined) onPageChange?.(selectedNumber);
  }, [selectedNumber, onPageChange]);
  const { isFullscreen, toggleFullscreen } = useFullscreen(containerRef);
  /** Double page : seulement en paginé et à partir de `lg` (lisibilité mobile). */
  const isLarge = useMediaQuery(LARGE_SCREEN_QUERY);
  const [spread, setSpread] = useState(false);
  const useSpread = spread && isLarge && mode === "paged";
  const step = useSpread ? 2 : 1;
  const { swiperRef, handleSwiper, handleSlideChange } = useSwiperSync(setCurrent);
  /** Lightbox plein écran sur la planche courante (indépendant du mode). */
  const [lightbox, setLightbox] = useState(false);

  const textesCharges = useTextesPlanches(loadTranscriptions, items, current);
  /** Le texte d'une planche : celui de la fiche, sinon celui chargé après coup. */
  const texteDe = useCallback(
    (p: ResolvedPage | undefined): string | null =>
      p ? (p.text ?? textesCharges.get(p.number) ?? null) : null,
    [textesCharges],
  );
  useFocusTrap(lightboxRef, lightbox, () => setLightbox(false));
  useFocusTrap(contactSheetRef, contactSheetOpen, () => setContactSheetOpen(false));

  // Clamp l'index si le nombre de pages change (édition live / revalidation).
  useEffect(() => {
    if (current >= total && total > 0) setCurrent(total - 1);
    if (total === 0) setCurrent(0);
  }, [total, current]);

  // Précharge uniquement la planche suivante via la variante active (WebP rapide par défaut)
  // pour ne pas saturer la bande passante sur des scans haute résolution (5 à 20 Mo).
  useEffect(() => {
    if (total === 0) return;
    const url = items[current + 1]?.imageUrl;
    if (!url) return;
    const img = new Image();
    img.src = imageSrc(url, 1080);
  }, [current, items, total, imageSrc]);

  // Détection côté client uniquement (`document` absent au rendu serveur).
  const [fullscreenDispo, setFullscreenDispo] = useState(false);
  useEffect(() => {
    setFullscreenDispo(
      typeof document !== "undefined" &&
        document.fullscreenEnabled &&
        typeof containerRef.current?.requestFullscreen === "function",
    );
  }, []);

  /* ------------------------------ Vertical ------------------------------ */

  const scrollParentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: total,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () =>
      typeof window === "undefined" ? 1100 : Math.round(window.innerHeight * 0.95),
    // Marge de préchargement réglée sur les capacités : 4 planches rendent le
    // défilement continu sur un scan de 1 à 2 Mo, mais les précharger sur un
    // mobile en 2G dépense des données pour des pages qu'on ne verra
    // peut-être jamais. `prechargement` vaut 1 sur réseau lent, 6 sur une
    // machine confortable.
    overscan: Math.max(2, preloadCount),
  });

  const goTo = useCallback(
    (idx: number) => {
      const i = Math.min(Math.max(idx, 0), Math.max(0, total - 1));
      setCurrent(i);
      if (mode === "paged") swiperRef.current?.slideTo(i);
      else virtualizer.scrollToIndex(i, { align: "start" });
    },
    [mode, total, virtualizer, swiperRef],
  );

  const previousMode = useRef(mode);
  const initialScrollPending = useRef(initialIndex > 0);
  const restoringVerticalPage = useRef(false);
  useLayoutEffect(() => {
    const changed = previousMode.current !== mode;
    previousMode.current = mode;
    const needsInitialScroll = initialScrollPending.current && mode === "vertical";
    if (needsInitialScroll) initialScrollPending.current = false;
    if ((!changed && !needsInitialScroll) || mode !== "vertical" || total === 0) return;
    const viewport = scrollParentRef.current;
    if (!viewport) return;

    // Rows acquire their actual heights after mounting and image loading. Keep
    // the selected page aligned through those measurements, until the reader
    // deliberately scrolls or navigates. A single estimated offset can land
    // several pages away once the rows above it shrink.
    const align: "start" | "center" = needsInitialScroll ? "start" : "center";
    restoringVerticalPage.current = true;
    let frame = 0;
    const restore = () => {
      frame = 0;
      if (restoringVerticalPage.current) virtualizer.scrollToIndex(current, { align });
    };
    const scheduleRestore = () => {
      if (restoringVerticalPage.current && !frame) frame = requestAnimationFrame(restore);
    };
    const sizes = new ResizeObserver(scheduleRestore);
    const observeRows = () => {
      for (const row of viewport.querySelectorAll("[data-index]")) sizes.observe(row);
      scheduleRestore();
    };
    const rows = new MutationObserver(observeRows);
    rows.observe(viewport, { childList: true, subtree: true });
    sizes.observe(viewport);
    observeRows();
    restore();

    const release = () => {
      restoringVerticalPage.current = false;
      cancelAnimationFrame(frame);
      rows.disconnect();
      sizes.disconnect();
    };
    const intentions = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    for (const event of intentions) viewport.addEventListener(event, release, { passive: true });
    return () => {
      release();
      for (const event of intentions) viewport.removeEventListener(event, release);
    };
  }, [mode, current, total, virtualizer]);

  const syncVerticalPage = useCallback((index: number) => {
    if (!restoringVerticalPage.current) setCurrent(index);
  }, []);
  useVerticalScrollSync(mode, scrollParentRef, virtualizer, syncVerticalPage);

  // Navigation clavier des planches.
  //
  // Une SEULE source de vérité : ce handler, qui passe par `goTo` (donc
  // `slideTo` en mode paginé). Le module `Keyboard` de Swiper est
  // volontairement absent : il écoute lui aussi `keydown`, sur `document`,
  // et faisait AVANCER DEUX FOIS — Swiper glissait d'une planche et émettait
  // `slideChange` (`setCurrent(index)`), puis ce handler ajoutait +1 par-dessus.
  // `current` se décalait durablement de la planche affichée, si bien que la
  // transcription montrée à côté du scan était celle d'une AUTRE page (mesuré
  // sur /wiki/databooks/305 : compteur « n°3 · 3/20 » sur la planche 2).
  useEffect(() => {
    const actif = lightbox || mode === "paged";
    if (!actif) return;
    const onKey = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement | null;
      const tag = cible?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || cible?.isContentEditable)
        return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const root = containerRef.current;
      if (!lightbox && !isFullscreen && !(root && cible && root.contains(cible))) return;
      switch (e.key) {
        case "Escape":
          if (lightbox) {
            e.preventDefault();
            setLightbox(false);
          }
          return;
        case "ArrowLeft":
          e.preventDefault();
          goTo(current - step);
          return;
        case "ArrowRight":
          e.preventDefault();
          goTo(current + step);
          return;
        case "Home":
          e.preventDefault();
          goTo(0);
          return;
        case "End":
          e.preventDefault();
          goTo(total - 1);
          return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, isFullscreen, mode, total, current, goTo, step]);

  // Raccourcis du lecteur (F : plein écran, D : double page), seulement quand le focus est
  // dans le lecteur ou qu'il occupe l'écran : la lettre ne doit pas fuir vers la page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const cible = e.target as HTMLElement | null;
      const tag = cible?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || cible?.isContentEditable)
        return;
      // La cible de l'événement, pas l'élément actif : une touche frappée ailleurs dans
      // la page ne bascule pas le lecteur, même s'il a gardé le focus auparavant.
      const root = containerRef.current;
      if (!isFullscreen && !(root && cible && root.contains(cible))) return;
      const key = e.key.toLowerCase();
      if (key === "f" && fullscreenDispo) {
        e.preventDefault();
        void toggleFullscreen();
      } else if (key === "d" && isLarge && mode === "paged") {
        e.preventDefault();
        setSpread((s) => !s);
      } else if (key === "g" && total > 1) {
        e.preventDefault();
        setContactSheetOpen((o) => !o);
      } else if (key === "w" && mode === "vertical") {
        e.preventDefault();
        setWideMode((w) => !w);
      } else if (key === "h" && onToggleHdMode) {
        e.preventDefault();
        onToggleHdMode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreenDispo, isFullscreen, isLarge, mode, toggleFullscreen, total, onToggleHdMode]);

  // Garde la vignette active centrée dans la bande inférieure (mobile et PC).
  useEffect(() => {
    const strip = thumbStripRef.current;
    if (!strip) return;
    const activeThumb = strip.querySelector<HTMLElement>('[aria-current="true"]');
    activeThumb?.scrollIntoView?.({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [current]);

  const goPrevPage = useCallback(() => {
    goTo(current - step);
  }, [current, goTo, step]);

  const goNextPage = useCallback(() => {
    goTo(current + step);
  }, [current, goTo, step]);

  const openLightbox = useCallback(
    (idx?: number) => {
      if (typeof idx === "number") setCurrent(idx);
      const item = items[typeof idx === "number" ? idx : current];
      if (item?.imageUrl) setLightbox(true);
    },
    [items, current],
  );

  // Visionneuse : pincement, double tap, glisser une planche agrandie, et balayage horizontal
  // pour tourner la page (planche non agrandie). `goTo` et non `setCurrent` : il fait suivre
  // le Swiper sous-jacent, sans quoi refermer la visionneuse laisserait la planche paginée sur
  // l'ancienne page. Le zoom repart de 1× à chaque page.
  const visionneuse = usePinchZoom({
    onSwipe: (direction) => goTo(current + direction),
    resetKey: lightbox ? current : -1,
  });
  const { zoomIn, zoomOut, reset: resetZoom } = visionneuse;

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "+" || e.key === "=") zoomIn();
      else if (e.key === "-" || e.key === "_") zoomOut();
      else if (e.key === "0") resetZoom();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, zoomIn, zoomOut, resetZoom]);

  const currentItem = items[current];
  const currentNum = currentItem?.number ?? current + 1;
  /** Position dans le lecteur, distincte du numéro éditorial de la planche. */
  const position = total ? `${Math.min(current + 1, total)} / ${total}` : "0 / 0";
  const currentText = texteDe(currentItem);
  const currentImage = currentItem?.imageUrl ?? null;

  const copyDirectPageLink = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("planche");
      url.searchParams.set("page", String(currentNum));
      void navigator.clipboard?.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context.
    }
  }, [currentNum]);

  if (total === 0) {
    return (
      <div className="m3-reader-frame flex min-h-[200px] items-center justify-center rounded-xl p-8 text-[18px] text-[var(--reader-on-surface)]/50">
        {t("empty")}
      </div>
    );
  }

  const legendBlock = (
    <div className="flex h-full min-h-0 flex-col p-4 bg-[var(--reader-surface)] border-t lg:border-t-0 lg:border-l border-[var(--reader-outline)]">
      <div className="mb-2 shrink-0 flex items-center justify-between">
        <span className="m3-reader-badge bg-[var(--reader-accent)] text-[var(--reader-on-accent)] px-3 py-0.5 text-[18px] font-bold tabular-nums">
          <span>{t("plate", { number: currentNum })}</span>
        </span>
        <span className="text-[18px] font-bold tabular-nums text-[var(--reader-on-surface)]/60">
          {current + 1} / {total}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 m3-reader-scroll">
        {currentText ? (
          (renderTranscription?.({
            text: currentText,
            page: currentNum,
            verified: currentItem?.verifiee ?? false,
          }) ?? currentText)
        ) : currentItem?.aDuTexte ? (
          // La planche PORTE une transcription : dire « aucune description »
          // pendant qu'elle arrive ferait croire à une lacune du corpus.
          <p className="text-[18px] italic text-[var(--reader-on-surface)]/50">
            {t("transcriptionLoading")}
          </p>
        ) : (
          <p className="text-[18px] italic text-[var(--reader-on-surface)]/50">
            {t("noDescription")}
          </p>
        )}
      </div>
    </div>
  );

  const progressPct = total > 0 ? Math.min(100, Math.round(((current + 1) / total) * 100)) : 0;

  return (
    <div
      ref={containerRef}
      className="m3-reader m3-reader-container m3-reader-scroll flex h-[84svh] min-h-[460px] w-full min-w-0 flex-col overflow-hidden rounded-lg bg-[var(--reader-surface)] [contain:inline-size] sm:rounded-xl [&:fullscreen]:h-screen [&:fullscreen]:min-h-screen [&:fullscreen]:rounded-none"
      data-spread={useSpread ? "" : undefined}
      data-databook-reader
      data-m3-component="DatabookReader"
      data-testid="databook-reader"
      role="region"
      aria-label={title}
    >
      {/* Barre de contrôles adaptative PC / Téléphone (une seule ligne compacte) */}
      <div className="m3-reader-hud relative z-10 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-2 py-1.5 [scrollbar-width:none] sm:gap-2 sm:px-3 sm:py-2 [&::-webkit-scrollbar]:hidden">
        <span className="mr-1 hidden min-w-0 max-w-[22ch] truncate text-[14px] font-semibold text-[var(--reader-on-surface)] lg:block xl:max-w-[32ch]">
          {title}
        </span>
        <span className="m3-reader-badge shrink-0 bg-[var(--reader-accent)] text-[var(--reader-on-accent)] px-2.5 py-0.5 text-[13px] font-bold tabular-nums sm:text-[14px] lg:ml-auto">
          <span>{t("numberBadge", { number: currentNum })}</span>
        </span>
        <span
          className="shrink-0 text-[13px] tabular-nums text-[var(--reader-on-surface)]/70 sm:text-[14px]"
          aria-label={t("positionLabel", { position: Math.min(current + 1, total), total })}
        >
          {position}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5 lg:ml-0">
          <button
            type="button"
            className={mode === "vertical" ? "m3-reader-btn-active" : "m3-reader-btn"}
            onClick={() => setMode("vertical")}
            aria-pressed={mode === "vertical"}
            aria-label={t("verticalMode")}
            title={t("verticalMode")}
          >
            <ScrollText size={14} aria-hidden />
            <span className="hidden md:inline">{t("scroll")}</span>
          </button>
          <button
            type="button"
            className={mode === "paged" ? "m3-reader-btn-active" : "m3-reader-btn"}
            onClick={() => setMode("paged")}
            aria-pressed={mode === "paged"}
            aria-label={t("pagedMode")}
            title={t("pagedMode")}
          >
            <BookOpen size={14} aria-hidden />
            <span className="hidden md:inline">{t("paged")}</span>
          </button>
          {mode === "vertical" && isLarge && (
            <button
              type="button"
              className={wideMode ? "m3-reader-btn-active" : "m3-reader-btn"}
              onClick={() => setWideMode((w) => !w)}
              aria-pressed={wideMode}
              aria-label={t("widthToggleLabel")}
              title={t("widthToggleLabel")}
            >
              <MoveHorizontal size={14} aria-hidden />
              <span className="hidden xl:inline">
                {wideMode ? t("wideLayout") : t("comfortLayout")}
              </span>
            </button>
          )}
          {total > 1 && (
            <button
              type="button"
              className={contactSheetOpen ? "m3-reader-btn-active" : "m3-reader-btn"}
              onClick={() => setContactSheetOpen(true)}
              aria-pressed={contactSheetOpen}
              aria-label={t("contactSheetLabel")}
              title={t("contactSheetLabel")}
            >
              <LayoutGrid size={14} aria-hidden />
              <span className="hidden lg:inline">{t("contactSheet")}</span>
            </button>
          )}
          <button
            type="button"
            className="m3-reader-btn"
            onClick={() => openLightbox()}
            disabled={!currentImage}
            aria-label={t("enlargePlate")}
            title={t("enlargePlate")}
          >
            <ZoomIn size={14} aria-hidden />
          </button>
          <button
            type="button"
            className={copiedLink ? "m3-reader-btn-active" : "m3-reader-btn"}
            onClick={copyDirectPageLink}
            aria-label={copiedLink ? t("copiedPageLink") : t("copyPageLink")}
            title={copiedLink ? t("copiedPageLink") : t("copyPageLink")}
          >
            {copiedLink ? <Check size={14} aria-hidden /> : <Link2 size={14} aria-hidden />}
          </button>
          {currentImage && (
            <a
              href={currentImage}
              target="_blank"
              rel="noopener noreferrer"
              className="m3-reader-btn hidden sm:inline-flex"
              aria-label={t("openOriginalScan")}
              title={t("openOriginalScan")}
            >
              <ExternalLink size={14} aria-hidden />
            </a>
          )}
          {isLarge && mode === "paged" && (
            <button
              type="button"
              className={useSpread ? "m3-reader-btn-active" : "m3-reader-btn"}
              onClick={() => setSpread((s) => !s)}
              aria-pressed={useSpread}
              aria-label={t("doublePage")}
              aria-keyshortcuts="D"
              title={t("doublePageShortcut")}
            >
              <Columns2 size={14} aria-hidden />
              <span className="hidden xl:inline">{t("double")}</span>
            </button>
          )}
          {onToggleHdMode && (
            <button
              type="button"
              className={hdMode ? "m3-reader-btn-active" : "m3-reader-btn"}
              onClick={onToggleHdMode}
              aria-pressed={hdMode}
              aria-label={t("hdToggleLabel")}
              title={t("hdToggleLabel")}
            >
              <span>{hdMode ? t("hdOriginal") : t("hdOptimized")}</span>
            </button>
          )}
          {fullscreenDispo && (
            <button
              type="button"
              className="m3-reader-btn"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}
              aria-keyshortcuts="F"
              title={isFullscreen ? t("exitFullscreenShortcut") : t("fullscreenShortcut")}
            >
              {isFullscreen ? (
                <Minimize2 size={14} aria-hidden />
              ) : (
                <Maximize2 size={14} aria-hidden />
              )}
            </button>
          )}
        </div>
        {/* Barre de progression fine de lecture */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[var(--reader-outline)]/40"
        >
          <div
            className="h-full bg-[var(--reader-accent)] transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Zone de lecture */}
      <div className="m3-reader-viewport relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[var(--reader-surface)]">
        {mode === "paged" ? (
          /* Layout côte à côte ≥ lg : planche fixe à gauche, texte scrollable
					   à droite ; sur téléphone, la planche occupe au moins 62 % de l'écran. */
          <div className="flex h-full min-h-0 flex-col lg:flex-row">
            {/* Zone planche */}
            <div className="relative min-h-[62%] min-w-0 flex-[2.2] lg:h-full lg:min-h-0 lg:flex-[1.25]">
              <Swiper
                // Remonté au changement de double page : on repart de la planche courante.
                key={useSpread ? "databook-ltr-spread" : "databook-ltr"}
                initialSlide={current}
                dir="ltr"
                modules={[Zoom, Virtual, Mousewheel]}
                className="h-full w-full"
                slidesPerView={useSpread ? 2 : 1}
                slidesPerGroup={useSpread ? 2 : 1}
                spaceBetween={useSpread ? 8 : 0}
                mousewheel={{ forceToAxis: true }}
                zoom={{ maxRatio: 3, toggle: true }}
                virtual
                onSwiper={handleSwiper}
                onSlideChange={handleSlideChange}
              >
                {items.map((item, i) => (
                  <SwiperSlide
                    key={`db-page-${item.number}-${i}`}
                    virtualIndex={i}
                    zoom={Boolean(item.imageUrl)}
                    className="flex items-center justify-center"
                  >
                    <div className="swiper-zoom-container flex h-full w-full items-center justify-center bg-[var(--reader-surface)]">
                      {item.imageUrl ? (
                        <button
                          type="button"
                          className="group relative flex h-full w-full cursor-zoom-in items-center justify-center border-0 bg-transparent p-0"
                          onClick={() => openLightbox(i)}
                          aria-label={t("enlargePage", { number: item.number })}
                        >
                          <img
                            src={imageSrc(item.imageUrl, 1080)}
                            srcSet={imageSrcSet(item.imageUrl, [828, 1080, 1920]) || undefined}
                            sizes="(min-width: 1024px) 900px, 100vw"
                            // Dimensions intrinsèques indicatives (planche portrait 2:3) : réservent le rapport
                            // avant le chargement (CLS, unsized-images) ; le vrai rapport prend le relais.
                            width={1080}
                            height={1620}
                            alt={t("pageAlt", { title, number: item.number })}
                            loading={Math.abs(i - current) <= 1 ? "eager" : "lazy"}
                            draggable={false}
                            className="max-h-full max-w-full object-contain transition-opacity group-hover:opacity-95"
                          />
                          <span className="pointer-events-none absolute right-3 bottom-3 rounded-full border border-[var(--reader-outline)] bg-[var(--reader-surface)] px-3 py-1 text-[18px] font-semibold text-[var(--reader-on-surface)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none">
                            {t("enlarge")}
                          </span>
                        </button>
                      ) : (
                        <div className="px-6 text-center text-[18px] text-[var(--reader-on-surface)]/50">
                          {t("pageNoImage", { number: item.number })}
                        </div>
                      )}
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>

              <button
                type="button"
                aria-label={t("previousPage")}
                onClick={goPrevPage}
                disabled={current <= 0}
                className="absolute top-1/2 left-2 z-10 -translate-y-1/2 rounded-full border border-[var(--reader-outline)] bg-[var(--reader-surface)] p-3 text-[var(--reader-on-surface)] transition-colors hover:border-[var(--reader-accent)] hover:text-[var(--reader-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)] disabled:opacity-30"
              >
                <ChevronLeft size={20} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={t("nextPage")}
                onClick={goNextPage}
                disabled={current >= total - 1}
                className="absolute top-1/2 right-2 z-10 -translate-y-1/2 rounded-full border border-[var(--reader-outline)] bg-[var(--reader-surface)] p-3 text-[var(--reader-on-surface)] transition-colors hover:border-[var(--reader-accent)] hover:text-[var(--reader-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)] disabled:opacity-30"
              >
                <ChevronRight size={20} aria-hidden />
              </button>
            </div>

            {/* Légende — panneau scrollable indépendant (ne compresse plus l'image). La double
						    page la replie : on feuillette les scans, le texte revient en simple page. */}
            <div
              hidden={useSpread}
              className="min-h-0 max-h-[38%] shrink-0 border-t border-[var(--reader-outline)] bg-[var(--reader-surface)]/90 px-3 py-2.5 sm:max-h-[48%] sm:px-5 sm:py-4 lg:max-h-none lg:w-[min(420px,38%)] lg:overflow-hidden lg:border-l lg:border-t-0"
            >
              {legendBlock}
            </div>
          </div>
        ) : (
          <div
            ref={scrollParentRef}
            tabIndex={0}
            // `overscroll-y-auto` et non `contain` : arrivé en bout de lecteur,
            // la molette doit rendre la main au document. Avec `contain`, le
            // lecteur avalait le geste et la page restait bloquée — on ne
            // pouvait plus descendre vers la suite de la fiche sans sortir la
            // souris de la zone. Le risque d'origine (l'inertie mobile qui
            // éjectait le lecteur en pleine lecture) est traité autrement : les
            // planches s'accrochent au défilement, donc le mouvement s'arrête
            // franchement sur une page au lieu de filer.
            //
            // `snap-y snap-proximity` : le « vrai effet de page » — le
            // défilement s'arrête franchement sur une planche au lieu de
            // s'immobiliser entre deux images. `proximity` et non `mandatory` :
            // la liste est virtualisée (éléments montés/démontés en cours de
            // route, hauteurs mesurées après coup), et une accroche
            // obligatoire se bat avec ces remesures — elle produit des sauts au
            // moment où une planche entre dans la fenêtre.
            className="h-full w-full snap-y snap-proximity overflow-y-auto overflow-x-hidden overscroll-y-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--reader-focus,#fcf03a)]"
            aria-label={t("verticalReading", { title })}
          >
            <div
              style={{
                height: virtualizer.getTotalSize(),
                width: "100%",
                position: "relative",
              }}
            >
              {virtualizer.getVirtualItems().map((vi) => {
                const item = items[vi.index];
                if (!item) return null;
                return (
                  <div
                    key={`${baseId}-${vi.key}`}
                    data-index={vi.index}
                    ref={virtualizer.measureElement}
                    style={virtualRowStyle(vi.start)}
                    className="snap-start snap-always border-b border-white/5 px-0 py-2 sm:px-4 sm:py-5"
                  >
                    <div
                      className={`group/planche mx-auto flex w-full flex-col gap-2 transition-[max-width] duration-200 sm:gap-3 ${
                        wideMode || landscapeRows[vi.index] ? "max-w-5xl" : "max-w-3xl"
                      }`}
                    >
                      <span className="px-2 text-[13px] font-semibold tabular-nums text-[var(--reader-on-surface)]/70 sm:px-0 sm:text-[15px]">
                        {t("page", { number: item.number })}
                      </span>
                      {item.imageUrl ? (
                        <button
                          type="button"
                          className="group relative w-full min-w-0 cursor-zoom-in rounded-sm border-0 bg-transparent p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)]"
                          onClick={() => openLightbox(vi.index)}
                          aria-label={t("openPageFullscreen", { number: item.number })}
                        >
                          <img
                            src={
                              retriedUrls[item.imageUrl]
                                ? `${imageSrc(item.imageUrl, 1080)}${imageSrc(item.imageUrl, 1080).includes("?") ? "&" : "?"}retry=1`
                                : imageSrc(item.imageUrl, 1080)
                            }
                            srcSet={
                              retriedUrls[item.imageUrl]
                                ? undefined
                                : imageSrcSet(item.imageUrl, [828, 1080, 1920]) || undefined
                            }
                            sizes={
                              wideMode || landscapeRows[vi.index]
                                ? "(min-width: 1024px) 1024px, 100vw"
                                : "(min-width: 768px) 768px, 100vw"
                            }
                            // Dimensions intrinsèques indicatives (planche portrait 2:3) : réservent le rapport
                            // avant le chargement (CLS, unsized-images) ; le vrai rapport prend le relais.
                            width={1080}
                            height={1620}
                            alt={t("pageAlt", { title, number: item.number })}
                            // Priorise la planche courante et ses deux voisines immédiates afin
                            // d'éviter que 7 scans haute définition (jusqu'à 20 Mo chacun) ne se
                            // disputent la bande passante en parallèle.
                            loading={Math.abs(vi.index - current) <= 1 ? "eager" : "lazy"}
                            // `high` sur la planche courante : le navigateur la sert
                            // avant les voisines préchargées.
                            fetchPriority={vi.index === current ? "high" : "auto"}
                            decoding="async"
                            draggable={false}
                            onLoad={(e) => {
                              const img = e.currentTarget;
                              if (
                                img.naturalWidth > 0 &&
                                img.naturalHeight > 0 &&
                                img.naturalWidth > img.naturalHeight * 1.15 &&
                                !landscapeRows[vi.index]
                              ) {
                                setLandscapeRows((prev) =>
                                  prev[vi.index] ? prev : { ...prev, [vi.index]: true },
                                );
                              }
                              const row = img.closest<HTMLElement>("[data-index]");
                              if (row) virtualizer.measureElement(row);
                            }}
                            onError={() => {
                              const failed = item.imageUrl;
                              if (failed && !retriedUrls[failed]) {
                                setRetriedUrls((prev) => ({ ...prev, [failed]: true }));
                              }
                            }}
                            className="h-auto w-full rounded-sm border border-[var(--reader-outline)] bg-[var(--reader-surface)] object-contain"
                          />
                          {/* Appel au plein écran : au survol, au focus, et toujours au doigt. */}
                          <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--reader-outline)] bg-[var(--reader-surface)] px-3 py-1.5 text-[18px] font-semibold text-[var(--reader-on-surface)] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none">
                            <ZoomIn size={12} aria-hidden />
                            {t("fullscreen")}
                          </span>
                        </button>
                      ) : (
                        <div className="flex min-h-[120px] items-center justify-center rounded border border-dashed border-white/10 bg-[var(--reader-surface)]/40 text-[18px] text-[var(--reader-on-surface)]/50">
                          {t("noImageForPage")}
                        </div>
                      )}
                      {texteDe(item) ? (
                        <div className="rounded-md border border-[var(--reader-outline)]/40 bg-[var(--reader-surface)]/50 px-4 py-3">
                          {renderTranscription?.({
                            text: texteDe(item) as string,
                            page: item.number,
                            verified: item.verifiee,
                          }) ?? texteDe(item)}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bande de vignettes (databooks courts — compacte sur téléphone, centrée automatiquement). */}
      {total > 1 && total <= SHOW_STRIP_MAX && (
        <div
          ref={thumbStripRef}
          className="z-10 flex items-center gap-3 overflow-x-auto border-t border-[var(--reader-outline)] bg-[var(--reader-surface)]/95 px-2 py-1.5 [scrollbar-width:none] sm:px-4 sm:py-2 [&::-webkit-scrollbar]:hidden"
        >
          <div className="mx-auto flex gap-1.5 sm:gap-2">
            {items.map((item, idx) => (
              <button
                key={`thumb-${item.number}-${idx}`}
                type="button"
                onClick={() => goTo(idx)}
                className={`relative h-11 w-8 flex-shrink-0 overflow-hidden rounded border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)] sm:h-14 sm:w-11 sm:rounded-md ${
                  current === idx
                    ? "border-[var(--reader-focus,#fcf03a)]"
                    : "border-[var(--reader-outline)] hover:border-[var(--reader-on-surface)]/40"
                }`}
                title={t("page", { number: item.number })}
                aria-label={t("goToPage", { number: item.number })}
                aria-current={current === idx ? "true" : undefined}
              >
                {item.imageUrl ? (
                  <img
                    // Vignette compacte servie en variante AVIF/WebP 160 px.
                    src={imageSrc(item.imageUrl, 96)}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-[var(--reader-surface)] text-[11px] text-[var(--reader-on-surface)]/50 sm:text-[14px]">
                    {t("textThumb")}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-[var(--reader-surface)]/90 text-center text-[10px] font-semibold tabular-nums text-[var(--reader-on-surface)] sm:text-[12px]">
                  {item.number}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Saut direct pour les longs databooks. */}
      {total > SHOW_STRIP_MAX && (
        <form
          className="z-10 flex items-center justify-center gap-3 border-t border-[var(--reader-outline)] bg-[var(--reader-surface)] px-4 py-3"
          onSubmit={(e) => {
            e.preventDefault();
            const field = e.currentTarget.elements.namedItem("goto") as HTMLInputElement | null;
            const wanted = Number(field?.value);
            if (!Number.isFinite(wanted)) return;
            // Cherche d'abord par numéro éditorial, sinon par position 1-based.
            const byNumber = items.findIndex((it) => it.number === Math.trunc(wanted));
            if (byNumber >= 0) goTo(byNumber);
            else goTo(Math.trunc(wanted) - 1);
          }}
        >
          <label
            htmlFor={`${baseId}-goto`}
            className="text-[18px] font-semibold text-[var(--reader-on-surface)]"
          >
            {t("jumpToPlateNumber")}
          </label>
          <input
            id={`${baseId}-goto`}
            name="goto"
            type="number"
            key={currentNum}
            defaultValue={currentNum}
            className="min-h-11 w-20 rounded-lg border border-[var(--reader-outline)] bg-[var(--reader-surface)] px-2.5 py-1 text-center text-[18px] font-semibold tabular-nums text-[var(--reader-on-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)]"
          />
          <button type="submit" className="m3-reader-btn-active">
            {t("go")}
          </button>
        </form>
      )}

      {/* Planche-contact (grille de toutes les pages pour saut visuel instantané) */}
      {contactSheetOpen && (
        <div
          ref={contactSheetRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={t("contactSheetTitle", { count: total })}
          className="fixed inset-0 z-[100] flex flex-col bg-[var(--reader-surface)]/95"
          onClick={() => setContactSheetOpen(false)}
        >
          <div
            className="flex items-center justify-between gap-3 border-b border-[var(--reader-outline)] bg-[var(--reader-surface)] px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <LayoutGrid size={18} aria-hidden className="shrink-0 text-[var(--reader-accent)]" />
              <span className="truncate text-[18px] font-semibold text-[var(--reader-on-surface)]">
                {t("contactSheetTitle", { count: total })}
              </span>
            </div>
            <button
              type="button"
              className="m3-reader-btn"
              onClick={() => setContactSheetOpen(false)}
              aria-label={tCommon("close")}
            >
              <X size={16} aria-hidden />
            </button>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 m3-reader-scroll"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto grid max-w-6xl grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8">
              {items.map((item, idx) => (
                <button
                  key={`sheet-${item.number}-${idx}`}
                  type="button"
                  onClick={() => {
                    setContactSheetOpen(false);
                    goTo(idx);
                  }}
                  aria-current={current === idx ? "true" : undefined}
                  aria-label={t("goToPage", { number: item.number })}
                  className={`group relative flex aspect-[2/3] flex-col overflow-hidden rounded-lg border-2 bg-[var(--reader-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)] ${
                    current === idx
                      ? "border-[var(--reader-focus,#fcf03a)]"
                      : "border-[var(--reader-outline)] hover:border-[var(--reader-accent)]"
                  }`}
                >
                  {item.imageUrl ? (
                    <img
                      src={imageSrc(item.imageUrl, 160)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[14px] text-[var(--reader-on-surface)]/55">
                      {t("textThumb")}
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-[var(--reader-surface)]/90 py-0.5 text-center text-[13px] font-semibold tabular-nums text-[var(--reader-on-surface)]">
                    {item.number}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox agrandissement planche */}
      {lightbox && currentImage && (
        <div
          ref={lightboxRef}
          // `tabIndex={-1}` : requis par `useFocusTrap`, qui donne le focus au
          // panneau à l'ouverture. Sans piège, la tabulation continuait DERRIÈRE
          // la visionneuse plein écran — le focus disparaissait pour l'utilisateur
          // clavier et pour le lecteur d'écran.
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={t("enlargedPage", { title, number: currentNum })}
          className="fixed inset-0 z-[100] flex flex-col bg-[var(--reader-surface)]/95"
          onClick={() => setLightbox(false)}
        >
          <div className="flex items-center gap-3 border-b border-[var(--reader-outline)] bg-[var(--reader-surface)] px-4 py-3">
            <span className="hidden min-w-0 flex-1 truncate text-[18px] font-semibold text-[var(--reader-on-surface)] sm:block">
              {title}
            </span>
            <span className="m3-reader-badge bg-[var(--reader-accent)] text-[var(--reader-on-accent)] px-3 py-0.5 text-[18px] font-bold tabular-nums">
              <span>{t("numberBadge", { number: currentNum })}</span>
            </span>
            <div
              className="ml-auto flex items-center gap-1.5"
              role="group"
              aria-label={t("zoom")}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="m3-reader-btn"
                onClick={zoomOut}
                disabled={!visionneuse.zoomed}
                aria-label={t("zoomOut")}
                aria-keyshortcuts="-"
                title={t("zoomOutShortcut")}
              >
                <ZoomOut size={16} aria-hidden />
              </button>
              <output
                className="hidden min-w-[4ch] text-center text-[18px] font-bold tabular-nums text-[var(--reader-on-surface)] sm:inline"
                aria-live="polite"
              >
                {Math.round(visionneuse.zoom.scale * 100)} %
              </output>
              <button
                type="button"
                className="m3-reader-btn"
                onClick={zoomIn}
                disabled={visionneuse.zoom.scale >= ZOOM_MAX}
                aria-label={t("zoomIn")}
                aria-keyshortcuts="+"
                title={t("zoomInShortcut")}
              >
                <ZoomIn size={16} aria-hidden />
              </button>
              <button
                type="button"
                className="m3-reader-btn"
                onClick={resetZoom}
                disabled={!visionneuse.zoomed}
                aria-label={t("fitScreen")}
                aria-keyshortcuts="0"
                title={t("fitScreenShortcut")}
              >
                <RotateCcw size={16} aria-hidden />
              </button>
              <button
                type="button"
                className="m3-reader-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox(false);
                }}
                aria-label={tCommon("close")}
              >
                <X size={16} aria-hidden />
              </button>
            </div>
          </div>
          <div
            ref={visionneuse.surfaceRef}
            className={`relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden p-2 select-none sm:p-4 ${visionneuse.zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
            data-zoomed={visionneuse.zoomed ? "" : undefined}
            data-testid="databook-lightbox-surface"
            onClick={(e) => e.stopPropagation()}
            {...visionneuse.handlers}
          >
            <img
              src={currentImage}
              width={1080}
              height={1620}
              alt={t("pageAlt", { title, number: currentNum })}
              className="max-h-full max-w-full object-contain will-change-transform motion-safe:transition-transform motion-safe:duration-75"
              style={visionneuse.style}
              draggable={false}
            />
            <button
              type="button"
              aria-label={t("previousPage")}
              onClick={() => goTo(current - 1)}
              disabled={current <= 0}
              className="absolute top-1/2 left-2 sm:left-4 -translate-y-1/2 rounded-full border border-[var(--reader-outline)] bg-[var(--reader-surface)] p-3 text-[var(--reader-on-surface)] transition-colors hover:bg-[var(--reader-accent)] hover:text-[var(--reader-on-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)] disabled:opacity-30"
            >
              <ChevronLeft size={22} aria-hidden />
            </button>
            <button
              type="button"
              aria-label={t("nextPage")}
              onClick={() => goTo(current + 1)}
              disabled={current >= total - 1}
              className="absolute top-1/2 right-2 sm:right-4 -translate-y-1/2 rounded-full border border-[var(--reader-outline)] bg-[var(--reader-surface)] p-3 text-[var(--reader-on-surface)] transition-colors hover:bg-[var(--reader-accent)] hover:text-[var(--reader-on-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--reader-focus,#fcf03a)] disabled:opacity-30"
            >
              <ChevronRight size={22} aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
