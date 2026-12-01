// SPDX-License-Identifier: Apache-2.0
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { assetUrl } from "@/lib/assets";
import {
  ArrowUpLeft,
  BookOpen,
  ChevronRight,
  Clock,
  ExternalLink,
  Film,
  GitBranch,
  Radio,
  RotateCcw,
  Search,
  Swords,
  Tv,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ERA_ACCENT,
  ERA_LABELS,
  ERA_ORDER,
  eraOf,
  type Era,
  type ResolvedTimelineItem,
} from "@aphrody/shenron-config/chronology";
import type { TimelineAtlas, TimelineEvent } from "@aphrody/shenron-api/contract";
import { SITE_URL } from "@/lib/config";
import { resolveTvHref } from "@/lib/tv";
import { useTvHost } from "@/components/tv/TvSubNav";

export type TimelineBranchId = "main" | "future" | "cell" | "gt" | "movies";

interface BranchMeta {
  id: TimelineBranchId;
  label: string;
  ageRange: string;
  color: string;
  forkFrom?: TimelineBranchId;
  forkAge?: number;
  description: string;
}

const TIMELINE_BRANCHES: BranchMeta[] = [
  {
    id: "main",
    label: "Ligne Principale (Canon Univers 7)",
    ageRange: "Âge 749 → 784",
    color: "#FF7A1A",
    description: "Dragon Ball, Dragon Ball Z, Dragon Ball Daima, Dragon Ball Super & Manga.",
  },
  {
    id: "future",
    label: "Ligne Futur de Trunks",
    ageRange: "Âge 766 → 796",
    color: "#38BDF8",
    forkFrom: "main",
    forkAge: 766,
    description: "Cyborgs C-17 & C-18, Trunks du Futur, Goku Black & Zamasu.",
  },
  {
    id: "cell",
    label: "Ligne Cell & Machine Temporelle",
    ageRange: "Âge 763 → 788",
    color: "#10B981",
    forkFrom: "future",
    forkAge: 785,
    description: "Timeline d’origine de Cell Parfait avant son voyage vers l’Âge 763.",
  },
  {
    id: "gt",
    label: "Ligne Dragon Ball GT",
    ageRange: "Âge 789 → 889",
    color: "#84CC16",
    forkFrom: "main",
    forkAge: 789,
    description: "Dragon Balls aux étoiles noires, Baby, Super C-17 et Dragons Maléfiques.",
  },
  {
    id: "movies",
    label: "Dimensions Parallèles · Films, OAV & Autres",
    ageRange: "Hors-ligne & Spéciaux",
    color: "#C084FC",
    forkFrom: "main",
    forkAge: 762,
    description: "Films cinéma, OAV, TV Specials, Dragon Ball Heroes et contenus dérivés.",
  },
];

export interface RecursiveNode {
  id: string;
  label: string;
  subtitle: string;
  kind: "root" | "branch" | "era" | "saga" | "arc" | "episode" | "movie" | "manga" | "age";
  branchId: TimelineBranchId;
  era?: Era;
  color: string;
  ageLabel?: string;
  image?: string | null;
  href?: string;
  hasVf?: boolean;
  hasVostfr?: boolean;
  count: number;
  children: RecursiveNode[];
}

interface CanvasRect {
  node: RecursiveNode;
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
}

function classifyBranch(item: ResolvedTimelineItem): TimelineBranchId {
  if (item.era === "GT") return "gt";
  if (item.kind === "movie" || item.era === "Autre") {
    const t = item.title.toLowerCase();
    if (
      t.includes("battle of gods") ||
      t.includes("resurrection") ||
      t.includes("revanche de f") ||
      t.includes("broly") ||
      t.includes("super hero")
    ) {
      return "main";
    }
    return "movies";
  }
  const titleLower = item.title.toLowerCase();
  if (
    titleLower.includes("trunks") &&
    (titleLower.includes("futur") || titleLower.includes("black") || titleLower.includes("zamasu"))
  ) {
    return "future";
  }
  return "main";
}

function classifyEventBranch(ev: TimelineEvent): TimelineBranchId {
  const hay = `${ev.era} ${ev.title} ${ev.description}`.toLowerCase();
  if (hay.includes("gt") || ev.age_year >= 789) return "gt";
  if (hay.includes("futur") || hay.includes("black") || hay.includes("zamasu")) return "future";
  if (hay.includes("cell") && hay.includes("machine")) return "cell";
  if (!ev.canon) return "movies";
  return "main";
}

function classifySagaBranch(saga: TimelineAtlas["sagas"][number]): TimelineBranchId {
  const s = saga.series.toUpperCase();
  const n = saga.name.toLowerCase();
  if (s.includes("GT")) return "gt";
  if (n.includes("futur") || n.includes("black") || n.includes("zamasu")) return "future";
  if (s.includes("MOVIE") || s.includes("OVA") || s.includes("HEROES") || s.includes("SDBH"))
    return "movies";
  return "main";
}

function resolveItemHref(href: string, isTvHost: boolean): string {
  if (href.startsWith("http://") || href.startsWith("https://")) return href;
  if (href.startsWith("/tv/watch/") || href.startsWith("/watch/")) {
    return resolveTvHref(isTvHost, href.replace(/^\/tv/, ""));
  }
  if (href.startsWith("/tv/movies/") || href.startsWith("/movies/")) {
    return resolveTvHref(isTvHost, href.replace(/^\/tv/, ""));
  }
  if (href.startsWith("/wiki/episodes/")) {
    return resolveTvHref(isTvHost, `/watch/${href.slice("/wiki/episodes/".length)}`);
  }
  if (href.startsWith("/wiki/movies/")) {
    return resolveTvHref(isTvHost, `/movies/${href.slice("/wiki/movies/".length)}`);
  }
  if (href.startsWith("/wiki/")) return `${SITE_URL}${href}`;
  return href;
}

function resolveTimelineImage(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\/tv\.dragonballfr\.com\/assets\//i.test(trimmed)) {
    return assetUrl(trimmed.replace(/^https?:\/\/tv\.dragonballfr\.com/i, ""));
  }
  const normalized = assetUrl(trimmed);
  if (normalized) return normalized;
  return trimmed.startsWith("/") ? `${SITE_URL}${trimmed}` : trimmed;
}

function buildRecursiveTree(
  mediaItems: ResolvedTimelineItem[],
  ageEvents: TimelineEvent[],
  sagas: TimelineAtlas["sagas"],
  arcs: TimelineAtlas["arcs"],
  selectedBranch: TimelineBranchId | "all",
  selectedEra: Era | "all",
  searchQuery: string,
  isTvHost: boolean,
): RecursiveNode {
  const q = searchQuery.trim().toLowerCase();
  const matchesQuery = (text: string) => !q || text.toLowerCase().includes(q);

  const arcsBySaga = new Map<number, TimelineAtlas["arcs"]>();
  for (const arc of arcs) {
    const list = arcsBySaga.get(arc.saga_id) ?? [];
    list.push(arc);
    arcsBySaga.set(arc.saga_id, list);
  }

  const branchNodes: RecursiveNode[] = [];

  for (const branch of TIMELINE_BRANCHES) {
    if (selectedBranch !== "all" && branch.id !== selectedBranch) continue;

    const branchItems = mediaItems.filter((it) => {
      if (classifyBranch(it) !== branch.id) return false;
      if (selectedEra !== "all" && it.era !== selectedEra) return false;
      return matchesQuery(`${it.title} ${it.series} ${ERA_LABELS[it.era]} ${it.number ?? ""}`);
    });

    const branchEvents = ageEvents.filter((ev) => {
      if (classifyEventBranch(ev) !== branch.id) return false;
      if (selectedEra !== "all" && eraOf(ev.era) !== selectedEra) return false;
      return matchesQuery(`${ev.title} ${ev.description} age ${ev.age_year}`);
    });

    const branchSagas = sagas.filter((sg) => {
      if (classifySagaBranch(sg) !== branch.id) return false;
      const sgEra = eraOf(sg.series);
      if (selectedEra !== "all" && sgEra !== selectedEra) return false;
      return matchesQuery(`${sg.name} ${sg.series} ${sg.description ?? ""}`);
    });

    const eraNodes: RecursiveNode[] = [];

    for (const era of ERA_ORDER) {
      if (selectedEra !== "all" && era !== selectedEra) continue;
      const eraItems = branchItems.filter((it) => it.era === era);
      const eraSagas = branchSagas.filter((sg) => eraOf(sg.series) === era);
      const eraEvents = branchEvents.filter((ev) => eraOf(ev.era) === era);

      if (eraItems.length === 0 && eraSagas.length === 0 && eraEvents.length === 0) continue;

      const eraChildren: RecursiveNode[] = [];

      // Group sagas & arcs recursively
      if (eraSagas.length > 0) {
        const chunkSize = Math.max(1, Math.ceil(eraItems.length / eraSagas.length));
        eraSagas.forEach((sg, idx) => {
          const sagaArcs = arcsBySaga.get(sg.id) ?? [];
          const assignedItems = eraItems.slice(idx * chunkSize, (idx + 1) * chunkSize);
          const itemNodes: RecursiveNode[] = assignedItems.map((it) => ({
            id: `item-${it.kind}-${it.id}`,
            label: it.number !== null ? `#${it.number} ${it.title}` : it.title,
            subtitle: `${it.series}${it.hasVf ? " · VF" : ""}${it.hasVostfr ? " · VOSTFR" : ""}`,
            kind: it.kind,
            branchId: branch.id,
            era,
            color: ERA_ACCENT[era],
            image: it.image,
            href: resolveItemHref(it.href, isTvHost),
            hasVf: it.hasVf,
            hasVostfr: it.hasVostfr,
            count: 1,
            children: [],
          }));

          const sagaChildren: RecursiveNode[] = [];
          if (sagaArcs.length > 0 && itemNodes.length > 0) {
            const perArc = Math.max(1, Math.ceil(itemNodes.length / sagaArcs.length));
            sagaArcs.forEach((arc, aIdx) => {
              const arcItems = itemNodes.slice(aIdx * perArc, (aIdx + 1) * perArc);
              sagaChildren.push({
                id: `arc-${arc.id}`,
                label: arc.name,
                subtitle: `${arcItems.length} œuvres`,
                kind: "arc",
                branchId: branch.id,
                era,
                color: ERA_ACCENT[era],
                image: arcItems.find((c) => c.image)?.image ?? sg.image,
                href: `${SITE_URL}/wiki/sagas/${sg.slug}`,
                count: Math.max(1, arcItems.length),
                children: arcItems,
              });
            });
          } else {
            sagaChildren.push(...itemNodes);
          }

          eraChildren.push({
            id: `saga-${sg.id}`,
            label: sg.name,
            subtitle:
              sagaArcs.length > 0
                ? `${sagaArcs.length} arcs · ${assignedItems.length} médias`
                : `${assignedItems.length} médias`,
            kind: "saga",
            branchId: branch.id,
            era,
            color: ERA_ACCENT[era],
            image: sg.image ?? assignedItems.find((i) => i.image)?.image ?? null,
            href: `${SITE_URL}/wiki/sagas/${sg.slug}`,
            count: Math.max(1, assignedItems.length),
            children: sagaChildren,
          });
        });
      } else {
        // Chunk large flat eras into interactive sub-blocks of 24 items for recursive zoom
        if (eraItems.length > 24) {
          for (let i = 0; i < eraItems.length; i += 24) {
            const slice = eraItems.slice(i, i + 24);
            const first = slice[0]!;
            const last = slice[slice.length - 1]!;
            const rangeLabel =
              first.number !== null && last.number !== null
                ? `${ERA_LABELS[era]} · #${first.number}–#${last.number}`
                : `${ERA_LABELS[era]} · Lot ${Math.floor(i / 24) + 1}`;
            eraChildren.push({
              id: `chunk-${branch.id}-${era}-${i}`,
              label: rangeLabel,
              subtitle: `${slice.length} œuvres`,
              kind: "saga",
              branchId: branch.id,
              era,
              color: ERA_ACCENT[era],
              image: slice.find((x) => x.image)?.image ?? null,
              count: slice.length,
              children: slice.map((it) => ({
                id: `item-${it.kind}-${it.id}`,
                label: it.number !== null ? `#${it.number} ${it.title}` : it.title,
                subtitle: `${it.series}${it.hasVf ? " · VF" : ""}${it.hasVostfr ? " · VOSTFR" : ""}`,
                kind: it.kind,
                branchId: branch.id,
                era,
                color: ERA_ACCENT[era],
                image: it.image,
                href: resolveItemHref(it.href, isTvHost),
                hasVf: it.hasVf,
                hasVostfr: it.hasVostfr,
                count: 1,
                children: [],
              })),
            });
          }
        } else {
          for (const it of eraItems) {
            eraChildren.push({
              id: `item-${it.kind}-${it.id}`,
              label: it.number !== null ? `#${it.number} ${it.title}` : it.title,
              subtitle: `${it.series}${it.hasVf ? " · VF" : ""}${it.hasVostfr ? " · VOSTFR" : ""}`,
              kind: it.kind,
              branchId: branch.id,
              era,
              color: ERA_ACCENT[era],
              image: it.image,
              href: resolveItemHref(it.href, isTvHost),
              hasVf: it.hasVf,
              hasVostfr: it.hasVostfr,
              count: 1,
              children: [],
            });
          }
        }
      }

      // Append Age milestones in this era
      for (const ev of eraEvents) {
        eraChildren.push({
          id: `age-${ev.id}`,
          label: `Âge ${ev.age_year} · ${ev.title}`,
          subtitle: ev.description.slice(0, 90),
          kind: "age",
          branchId: branch.id,
          era,
          color: branch.color,
          ageLabel: `Âge ${ev.age_year}`,
          count: 1,
          children: [],
        });
      }

      const epCount = eraItems.filter((i) => i.kind === "episode").length;
      const mvCount = eraItems.filter((i) => i.kind === "movie").length;
      const mgCount = eraItems.filter((i) => i.kind === "manga").length;
      const parts: string[] = [];
      if (epCount) parts.push(`${epCount} ép`);
      if (mvCount) parts.push(`${mvCount} films`);
      if (mgCount) parts.push(`${mgCount} tomes`);
      if (eraEvents.length) parts.push(`${eraEvents.length} repères`);

      eraNodes.push({
        id: `era-${branch.id}-${era}`,
        label: ERA_LABELS[era],
        subtitle: parts.join(" · ") || `${eraChildren.length} nœuds`,
        kind: "era",
        branchId: branch.id,
        era,
        color: ERA_ACCENT[era],
        image: eraSagas.find((s) => s.image)?.image ?? eraItems.find((i) => i.image)?.image ?? null,
        count: eraItems.length + eraEvents.length,
        children: eraChildren,
      });
    }

    // If a branch (like Cell or Future) has milestones/lore even with 0 media rows, keep its canonical landmark node
    if (eraNodes.length === 0 && !q && selectedEra === "all") {
      const branchMilestones: RecursiveNode[] = branchEvents.map((ev) => ({
        id: `age-${ev.id}`,
        label: `Âge ${ev.age_year} · ${ev.title}`,
        subtitle: ev.description.slice(0, 90),
        kind: "age",
        branchId: branch.id,
        color: branch.color,
        ageLabel: `Âge ${ev.age_year}`,
        count: 1,
        children: [],
      }));
      eraNodes.push({
        id: `lore-${branch.id}`,
        label: branch.label,
        subtitle: branch.description,
        kind: "saga",
        branchId: branch.id,
        color: branch.color,
        ageLabel: branch.ageRange,
        count: Math.max(1, branchMilestones.length),
        children: branchMilestones,
      });
    }

    if (eraNodes.length === 0) continue;

    const totalBranchCount = eraNodes.reduce((acc, n) => acc + n.count, 0);
    branchNodes.push({
      id: `branch-${branch.id}`,
      label: branch.label,
      subtitle: `${branch.ageRange} · ${totalBranchCount} entrées`,
      kind: "branch",
      branchId: branch.id,
      color: branch.color,
      ageLabel: branch.ageRange,
      image: eraNodes.find((n) => n.image)?.image ?? null,
      count: totalBranchCount,
      children: eraNodes,
    });
  }

  return {
    id: "multiverse-root",
    label: "Multivers Dragon Ball · Toutes Licences & Timelines",
    subtitle: `${mediaItems.length} œuvres · ${sagas.length} sagas · ${ageEvents.length} repères Âge`,
    kind: "root",
    branchId: "main",
    color: "#FF7A1A",
    count: mediaItems.length + ageEvents.length,
    children: branchNodes,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 2 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

const subscribeTimelineSearch = () => () => {};
const readEraSearchParam = () =>
  typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("era") : null;
const serverEraNull = () => null;

export function RecursiveTimelineCanvas({
  mediaItems,
  ageEvents,
  sagas,
  arcs,
}: {
  mediaItems: ResolvedTimelineItem[];
  ageEvents: TimelineEvent[];
  sagas: TimelineAtlas["sagas"];
  arcs: TimelineAtlas["arcs"];
}) {
  const isTvHost = useTvHost();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement | "loading" | "error">>(new Map());
  const rectsRef = useRef<CanvasRect[]>([]);

  const [selectedBranch, setSelectedBranch] = useState<TimelineBranchId | "all">("all");
  const urlEraParam = useSyncExternalStore(
    subscribeTimelineSearch,
    readEraSearchParam,
    serverEraNull,
  );
  const [selectedEraOverride, setSelectedEraOverride] = useState<Era | "all" | null>(null);
  const selectedEra: Era | "all" =
    selectedEraOverride ??
    (urlEraParam && (ERA_ORDER as readonly string[]).includes(urlEraParam)
      ? (urlEraParam as Era)
      : "all");
  const setSelectedEra = setSelectedEraOverride;
  const [searchQuery, setSearchQuery] = useState("");
  const [showLayerSagas, setShowLayerSagas] = useState(true);
  const [showLayerAges, setShowLayerAges] = useState(true);
  const [showLayerMedia, setShowLayerMedia] = useState(true);
  const [pathIds, setPathIds] = useState<string[]>([]);
  const [inspectedNode, setInspectedNode] = useState<RecursiveNode | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [liveClock, setLiveClock] = useState<string | null>(null);

  // Camera transform (pan + zoom)
  const [camera, setCamera] = useState({ x: 32, y: 28, zoom: 1 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  // Live 1s clock tick for real-time telemetry bar (client-only to prevent SSR hydration mismatch)
  useEffect(() => {
    const tick = () =>
      setLiveClock(
        new Date().toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      );
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const rootTree = useMemo(
    () =>
      buildRecursiveTree(
        mediaItems,
        ageEvents,
        sagas,
        arcs,
        selectedBranch,
        selectedEra,
        searchQuery,
        isTvHost,
      ),
    [mediaItems, ageEvents, sagas, arcs, selectedBranch, selectedEra, searchQuery, isTvHost],
  );

  // Resolve current recursive node + breadcrumb stack
  const { currentNode, breadcrumbs } = useMemo(() => {
    const crumbs: RecursiveNode[] = [rootTree];
    let cur = rootTree;
    for (const id of pathIds) {
      const next = cur.children.find((c) => c.id === id);
      if (!next) break;
      cur = next;
      crumbs.push(cur);
    }
    return { currentNode: cur, breadcrumbs: crumbs };
  }, [rootTree, pathIds]);

  // Synchronized filtered slices for the fused Sagas, Chōzenshū 4 / Daizenshuu 7 Âges, and Media Catalogue sections
  const { syncedSagas, syncedAges, syncedMedia, arcsBySagaMap } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = (text: string) => !q || text.toLowerCase().includes(q);
    const activeBranch = currentNode.kind === "root" ? selectedBranch : currentNode.branchId;
    const activeEra = currentNode.era ?? selectedEra;

    const aMap = new Map<number, TimelineAtlas["arcs"]>();
    for (const arc of arcs) {
      const list = aMap.get(arc.saga_id) ?? [];
      list.push(arc);
      aMap.set(arc.saga_id, list);
    }

    const filteredSagas = sagas.filter((sg) => {
      if (activeBranch !== "all" && classifySagaBranch(sg) !== activeBranch) return false;
      if (activeEra !== "all" && eraOf(sg.series) !== activeEra) return false;
      return matches(`${sg.name} ${sg.series} ${sg.description ?? ""}`);
    });

    const filteredAges = ageEvents.filter((ev) => {
      if (activeBranch !== "all" && classifyEventBranch(ev) !== activeBranch) return false;
      if (activeEra !== "all" && eraOf(ev.era) !== activeEra) return false;
      return matches(`${ev.title} ${ev.description} age ${ev.age_year}`);
    });

    const filteredMedia = mediaItems.filter((it) => {
      if (activeBranch !== "all" && classifyBranch(it) !== activeBranch) return false;
      if (activeEra !== "all" && it.era !== activeEra) return false;
      return matches(`${it.title} ${it.series} ${ERA_LABELS[it.era]} ${it.number ?? ""}`);
    });

    return {
      syncedSagas: filteredSagas,
      syncedAges: filteredAges,
      syncedMedia: filteredMedia,
      arcsBySagaMap: aMap,
    };
  }, [arcs, ageEvents, currentNode, mediaItems, sagas, searchQuery, selectedBranch, selectedEra]);

  const resetCamera = useCallback(() => {
    setCamera({ x: 32, y: 28, zoom: 1 });
  }, []);

  const diveInto = useCallback(
    (node: RecursiveNode) => {
      if (node.children.length > 0) {
        setPathIds((prev) => [...prev, node.id]);
        setInspectedNode(node);
        resetCamera();
      } else {
        setInspectedNode(node);
      }
    },
    [resetCamera],
  );

  const navigateBreadcrumb = useCallback(
    (index: number) => {
      if (index <= 0) {
        setPathIds([]);
        setInspectedNode(null);
      } else {
        setPathIds(breadcrumbs.slice(1, index + 1).map((b) => b.id));
        setInspectedNode(breadcrumbs[index] ?? null);
      }
      resetCamera();
    },
    [breadcrumbs, resetCamera],
  );

  const ensureImage = useCallback((url: string | null | undefined): HTMLImageElement | null => {
    const resolved = resolveTimelineImage(url);
    if (!resolved) return null;
    const cache = imageCacheRef.current;
    const existing = cache.get(resolved);
    if (existing instanceof HTMLImageElement) return existing;
    if (existing === "loading" || existing === "error") return null;
    cache.set(resolved, "loading");
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      cache.set(resolved, img);
    };
    img.onerror = () => {
      cache.set(resolved, "error");
    };
    img.src = resolved;
    return null;
  }, []);

  // Compute deterministic timeline layout for current recursive level
  const layoutRects = useMemo((): CanvasRect[] => {
    const rects: CanvasRect[] = [];
    const isRootOverview = currentNode.kind === "root";

    if (isRootOverview) {
      // Multiverse view: each Timeline Branch is a horizontal glowing rail, with its Era/License nodes positioned along it!
      const rowHeight = 132;
      const cardW = 210;
      const cardH = 92;
      const gapX = 28;
      currentNode.children.forEach((branchNode, rowIdx) => {
        const y = 36 + rowIdx * rowHeight;
        // Branch header pill card at x = 0
        rects.push({
          node: branchNode,
          x: 0,
          y,
          w: 250,
          h: cardH,
          row: rowIdx,
        });
        // Direct child eras/licenses laid out along the rail
        branchNode.children.forEach((eraNode, colIdx) => {
          rects.push({
            node: eraNode,
            x: 290 + colIdx * (cardW + gapX),
            y,
            w: cardW,
            h: cardH,
            row: rowIdx,
          });
        });
      });
    } else {
      // Recursive inner view: multi-row chronological snake/rail with illustrated cards
      const cardW = 236;
      const cardH = 116;
      const gapX = 26;
      const gapY = 36;
      const cols = Math.max(
        4,
        Math.min(8, Math.ceil(Math.sqrt(currentNode.children.length * 1.6))),
      );
      currentNode.children.forEach((child, idx) => {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        rects.push({
          node: child,
          x: col * (cardW + gapX),
          y: 28 + row * (cardH + gapY),
          w: cardW,
          h: cardH,
          row,
        });
      });
    }
    return rects;
  }, [currentNode]);

  useEffect(() => {
    rectsRef.current = layoutRects;
  }, [layoutRects]);

  // Real-time 60fps Canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let rafId = 0;

    const render = (timeMs: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = container.clientWidth || 960;
      const cssH = 540;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep space background with subtle grid
      ctx.fillStyle = "#0B0C12";
      ctx.fillRect(0, 0, cssW, cssH);

      const gridStep = 48 * camera.zoom;
      if (gridStep >= 16) {
        ctx.strokeStyle = "rgba(255,255,255,0.035)";
        ctx.lineWidth = 1;
        const offsetX = ((camera.x % gridStep) + gridStep) % gridStep;
        const offsetY = ((camera.y % gridStep) + gridStep) % gridStep;
        ctx.beginPath();
        for (let gx = offsetX; gx < cssW; gx += gridStep) {
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, cssH);
        }
        for (let gy = offsetY; gy < cssH; gy += gridStep) {
          ctx.moveTo(0, gy);
          ctx.lineTo(cssW, gy);
        }
        ctx.stroke();
      }

      // World transform
      ctx.translate(camera.x, camera.y);
      ctx.scale(camera.zoom, camera.zoom);

      const rects = rectsRef.current;
      const pulse = reducedMotion ? 0.5 : (timeMs * 0.00045) % 1;

      // 1. Draw glowing rails & Bezier multiverse fork connectors
      if (currentNode.kind === "root") {
        const byRow = new Map<number, CanvasRect[]>();
        for (const r of rects) {
          const list = byRow.get(r.row) ?? [];
          list.push(r);
          byRow.set(r.row, list);
        }

        // Fork curves from main rail (row 0) to alternate timelines
        const mainRow = byRow.get(0);
        if (mainRow && mainRow.length > 0) {
          const mainY = mainRow[0]!.y + mainRow[0]!.h / 2;
          for (const [rowIdx, rowRects] of byRow.entries()) {
            if (rowIdx === 0 || rowRects.length === 0) continue;
            const target = rowRects[0]!;
            const targetY = target.y + target.h / 2;
            ctx.save();
            ctx.strokeStyle = `${target.node.color}55`;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.moveTo(125, mainY);
            ctx.bezierCurveTo(125, (mainY + targetY) / 2, -24, targetY, 0, targetY);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Horizontal timeline rails with animated energy pulse
        for (const rowRects of byRow.values()) {
          if (rowRects.length === 0) continue;
          const first = rowRects[0]!;
          const last = rowRects[rowRects.length - 1]!;
          const railY = first.y + first.h / 2;
          const startX = first.x + first.w;
          const endX = last.x + last.w + 36;

          ctx.strokeStyle = `${first.node.color}66`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(startX, railY);
          ctx.lineTo(endX, railY);
          ctx.stroke();

          // Moving real-time pulse orb along the rail
          if (endX > startX) {
            const px = startX + (endX - startX) * pulse;
            const grad = ctx.createRadialGradient(px, railY, 1, px, railY, 16);
            grad.addColorStop(0, first.node.color);
            grad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(px, railY, 16, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (rects.length > 1) {
        // Chronological connectors between sequential cards
        ctx.strokeStyle = `${currentNode.color}55`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < rects.length - 1; i++) {
          const a = rects[i]!;
          const b = rects[i + 1]!;
          if (a.row === b.row) {
            ctx.moveTo(a.x + a.w, a.y + a.h / 2);
            ctx.lineTo(b.x, b.y + b.h / 2);
          }
        }
        ctx.stroke();
      }

      // 2. Draw interactive recursive cards with real thumbnails
      for (const r of rects) {
        const isHovered = hoveredId === r.node.id;
        const isSelected = inspectedNode?.id === r.node.id;
        const isBranch = r.node.kind === "branch";

        ctx.save();
        drawRoundedRect(ctx, r.x, r.y, r.w, r.h, 14);
        ctx.fillStyle = isBranch ? "#151724" : isHovered || isSelected ? "#1B1E2E" : "#121420";
        ctx.fill();

        ctx.lineWidth = isHovered || isSelected ? 2.2 : 1.2;
        ctx.strokeStyle = isHovered || isSelected ? r.node.color : "rgba(255,255,255,0.12)";
        ctx.stroke();

        // Left color accent bar
        drawRoundedRect(ctx, r.x, r.y, 5, r.h, 3);
        ctx.fillStyle = r.node.color;
        ctx.fill();

        // Thumbnail on card (real image loaded onto canvas)
        let textX = r.x + 16;
        const thumbSize = r.h - 20;
        if (r.node.image) {
          const img = ensureImage(r.node.image);
          ctx.save();
          drawRoundedRect(ctx, r.x + 12, r.y + 10, thumbSize, thumbSize, 8);
          ctx.clip();
          if (img) {
            ctx.drawImage(img, r.x + 12, r.y + 10, thumbSize, thumbSize);
          } else {
            ctx.fillStyle = "rgba(255,255,255,0.06)";
            ctx.fillRect(r.x + 12, r.y + 10, thumbSize, thumbSize);
          }
          ctx.restore();
          textX = r.x + 12 + thumbSize + 10;
        }

        const maxTextW = Math.max(40, r.x + r.w - textX - 12);

        // Kind / Age badge
        ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = r.node.color;
        const badge =
          r.node.ageLabel ??
          (r.node.kind === "branch"
            ? "TIMELINE"
            : r.node.kind === "era"
              ? "LICENCE"
              : r.node.kind === "saga"
                ? "SAGA"
                : r.node.kind === "arc"
                  ? "ARC"
                  : r.node.kind === "episode"
                    ? "ÉPISODE"
                    : r.node.kind === "movie"
                      ? "FILM"
                      : r.node.kind === "manga"
                        ? "MANGA"
                        : "ÂGE");
        ctx.fillText(truncateText(ctx, badge.toUpperCase(), maxTextW), textX, r.y + 24);

        // Title
        ctx.font = "700 13px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = "#F8FAFC";
        ctx.fillText(truncateText(ctx, r.node.label, maxTextW), textX, r.y + 44);

        // Subtitle
        ctx.font = "500 11px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = "rgba(226,232,240,0.68)";
        ctx.fillText(truncateText(ctx, r.node.subtitle, maxTextW), textX, r.y + 64);

        // Recursive dive indicator
        if (r.node.children.length > 0) {
          ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillStyle = isHovered ? "#FFFFFF" : "rgba(255,255,255,0.55)";
          ctx.fillText(
            truncateText(ctx, `▸ Plonger (${r.node.children.length})`, maxTextW),
            textX,
            r.y + r.h - 14,
          );
        }

        ctx.restore();
      }

      ctx.restore();

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [camera, currentNode, ensureImage, hoveredId, inspectedNode]);

  // Hit-testing helper
  const hitTest = useCallback(
    (clientX: number, clientY: number): RecursiveNode | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const wx = (clientX - rect.left - camera.x) / camera.zoom;
      const wy = (clientY - rect.top - camera.y) / camera.zoom;
      for (let i = rectsRef.current.length - 1; i >= 0; i--) {
        const r = rectsRef.current[i]!;
        if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) {
          return r.node;
        }
      }
      return null;
    },
    [camera],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: camera.x,
      origY: camera.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragRef.current.moved = true;
      }
      setCamera((prev) => ({
        ...prev,
        x: dragRef.current.origX + dx,
        y: dragRef.current.origY + dy,
      }));
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    setHoveredId(hit?.id ?? null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!wasMoved) {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) {
        diveInto(hit);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setCamera((prev) => {
      const nextZoom = Math.max(0.45, Math.min(2.4, prev.zoom * factor));
      const scaleChange = nextZoom / prev.zoom;
      return {
        zoom: nextZoom,
        x: mouseX - (mouseX - prev.x) * scaleChange,
        y: mouseY - (mouseY - prev.y) * scaleChange,
      };
    });
  };

  return (
    <section
      aria-label="Frise chronologique interactive récursive temps réel"
      className="flex flex-col gap-4"
    >
      {/* Top Control Strip: Real-time badge + Branch Filter + License Filter + Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#11131E] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
              <Radio size={12} className="animate-pulse" aria-hidden="true" />
              <span className="tabular-nums">
                {liveClock ? `Canvas temps réel · ${liveClock}` : "Canvas temps réel"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-[11px] font-medium text-white/75">
              <GitBranch size={12} aria-hidden="true" />
              <span>
                5 timelines · Toutes licences · {currentNode.children.length} nœuds affichés
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCamera((c) => ({ ...c, zoom: Math.min(2.4, c.zoom * 1.2) }))}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Zoomer sur le canvas"
              title="Zoom +"
            >
              <ZoomIn size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCamera((c) => ({ ...c, zoom: Math.max(0.45, c.zoom / 1.2) }))}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Dézoomer sur le canvas"
              title="Zoom -"
            >
              <ZoomOut size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={resetCamera}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Réinitialiser la vue du canvas"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Centrer</span>
            </button>
            {pathIds.length > 0 && (
              <button
                type="button"
                onClick={() => navigateBreadcrumb(breadcrumbs.length - 2)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-500"
              >
                <ArrowUpLeft size={14} aria-hidden="true" />
                <span>Niveau parent</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <label htmlFor="canvas-timeline-search" className="relative md:col-span-4">
            <span className="sr-only">Rechercher dans toutes les timelines et licences</span>
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/45"
            />
            <input
              id="canvas-timeline-search"
              name="canvasQuery"
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPathIds([]);
              }}
              placeholder="Filtrer saga, épisode, film, tome, Âge…"
              className="min-h-10 w-full rounded-lg border border-white/10 bg-black/40 pl-9 pr-3 text-xs text-white placeholder:text-white/45 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-orange-500"
            />
          </label>

          {/* Timeline Branch Selector */}
          <div className="flex flex-wrap items-center gap-1.5 md:col-span-8">
            <button
              type="button"
              onClick={() => {
                setSelectedBranch("all");
                setPathIds([]);
              }}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                selectedBranch === "all"
                  ? "bg-white text-black"
                  : "bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              Toutes timelines
            </button>
            {TIMELINE_BRANCHES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setSelectedBranch(b.id);
                  setPathIds([]);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  selectedBranch === b.id
                    ? "bg-white text-black"
                    : "bg-white/5 text-white/75 hover:bg-white/10"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: b.color }}
                />
                <span>{b.label.split("·")[0]?.trim()}</span>
              </button>
            ))}
          </div>
        </div>

        {/* License Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedEra("all");
              setPathIds([]);
            }}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              selectedEra === "all"
                ? "bg-orange-600 text-white"
                : "bg-white/5 text-white/70 hover:bg-white/10"
            }`}
          >
            Toutes licences
          </button>
          {ERA_ORDER.map((era) => (
            <button
              key={era}
              type="button"
              onClick={() => {
                setSelectedEra(era);
                setPathIds([]);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                selectedEra === era
                  ? "bg-orange-600 text-white"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: ERA_ACCENT[era] }}
              />
              <span>{ERA_LABELS[era]}</span>
            </button>
          ))}
        </div>

        {/* Recursive Breadcrumb + Unified Layer Toggles (zero duplicate tabs) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
          <nav
            aria-label="Fil d’Ariane récursif de la frise"
            className="flex flex-wrap items-center gap-1 text-xs"
          >
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight size={13} className="text-white/35" aria-hidden="true" />}
                <button
                  type="button"
                  onClick={() => navigateBreadcrumb(idx)}
                  className={`rounded-md px-2 py-1 font-medium transition-colors ${
                    idx === breadcrumbs.length - 1
                      ? "bg-white/10 text-white"
                      : "text-white/60 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {crumb.label}
                </button>
              </React.Fragment>
            ))}
          </nav>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <button
              type="button"
              aria-pressed={showLayerSagas}
              onClick={() => setShowLayerSagas((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold transition-colors ${
                showLayerSagas
                  ? "bg-orange-500/20 text-orange-200 ring-1 ring-orange-400/40"
                  : "bg-white/5 text-white/50 hover:text-white"
              }`}
            >
              <Swords size={12} aria-hidden="true" />
              <span>Sagas ({syncedSagas.length})</span>
            </button>
            <button
              type="button"
              aria-pressed={showLayerAges}
              onClick={() => setShowLayerAges((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold transition-colors ${
                showLayerAges
                  ? "bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40"
                  : "bg-white/5 text-white/50 hover:text-white"
              }`}
            >
              <Clock size={12} aria-hidden="true" />
              <span>Chōzenshū 4 · Âges ({syncedAges.length})</span>
            </button>
            <button
              type="button"
              aria-pressed={showLayerMedia}
              onClick={() => setShowLayerMedia((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold transition-colors ${
                showLayerMedia
                  ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                  : "bg-white/5 text-white/50 hover:text-white"
              }`}
            >
              <Tv size={12} aria-hidden="true" />
              <span>Œuvres ({syncedMedia.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive High-DPI Canvas Stage */}
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0B0C12] shadow-2xl"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            dragRef.current.active = false;
            setHoveredId(null);
          }}
          onWheel={handleWheel}
          className="block h-[540px] w-full touch-none cursor-grab active:cursor-grabbing"
          aria-label="Canvas interactif de la chronologie Dragon Ball — cliquer pour plonger dans une timeline, licence ou saga, glisser pour déplacer, molette pour zoomer"
        />

        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-black/75 px-3 py-1.5 text-[11px] text-white/75 backdrop-blur-md ring-1 ring-white/10">
          Glisser : déplacer · Molette : zoomer ({Math.round(camera.zoom * 100)}%) · Clic : plonger
          récursivement
        </div>
      </div>

      {/* Inspected Node Live Card */}
      {inspectedNode && (
        <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#141726] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            {inspectedNode.image && (
              <img
                src={resolveTimelineImage(inspectedNode.image) ?? inspectedNode.image}
                alt={inspectedNode.label}
                className="h-16 w-24 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase text-black"
                  style={{ backgroundColor: inspectedNode.color }}
                >
                  {inspectedNode.kind === "episode" ? (
                    <Tv size={11} aria-hidden="true" />
                  ) : inspectedNode.kind === "movie" ? (
                    <Film size={11} aria-hidden="true" />
                  ) : inspectedNode.kind === "manga" ? (
                    <BookOpen size={11} aria-hidden="true" />
                  ) : inspectedNode.kind === "age" ? (
                    <Clock size={11} aria-hidden="true" />
                  ) : (
                    <Swords size={11} aria-hidden="true" />
                  )}
                  <span>{inspectedNode.kind}</span>
                </span>
                {inspectedNode.hasVf && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-white">
                    VF
                  </span>
                )}
                {inspectedNode.hasVostfr && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-white">
                    VOSTFR
                  </span>
                )}
              </div>
              <h3 className="mt-1 truncate text-base font-bold text-white">
                {inspectedNode.label}
              </h3>
              <p className="text-xs text-white/70">{inspectedNode.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {inspectedNode.children.length > 0 && inspectedNode.id !== currentNode.id && (
              <button
                type="button"
                onClick={() => diveInto(inspectedNode)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <span>Explorer ({inspectedNode.children.length})</span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            )}
            {inspectedNode.href && (
              <a
                href={inspectedNode.href}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-500"
              >
                <span>Ouvrir</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Fused Synchronized Layer 1: Sagas, Combats & Arcs */}
      {showLayerSagas && syncedSagas.length > 0 && (
        <section
          aria-label="Sagas, Combats et Arcs synchronisés"
          className="space-y-3 rounded-2xl border border-white/10 bg-[#11131E] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-white">
              <Swords size={15} className="text-orange-400" aria-hidden="true" />
              <span>Sagas, Combats &amp; Arcs</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-mono text-white/75">
                {syncedSagas.length}
              </span>
            </h2>
            <a
              href={`${SITE_URL}/wiki/sagas`}
              className="inline-flex items-center gap-1 text-xs font-medium text-orange-300 hover:text-orange-200"
            >
              <span>Atlas complet des sagas</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {syncedSagas.map((sg) => {
              const sgEra = eraOf(sg.series);
              const sgArcs = arcsBySagaMap.get(sg.id) ?? [];
              return (
                <a
                  key={sg.id}
                  href={`${SITE_URL}/wiki/sagas/${sg.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#161927] transition-colors hover:border-orange-400/50 [content-visibility:auto]"
                >
                  <div className="relative aspect-video w-full bg-black/50">
                    {sg.image ? (
                      <img
                        src={resolveTimelineImage(sg.image) ?? sg.image}
                        alt={sg.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-white/25">
                        <Swords size={22} aria-hidden="true" />
                      </div>
                    )}
                    <span
                      className="absolute left-2 top-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-black"
                      style={{ backgroundColor: ERA_ACCENT[sgEra] }}
                    >
                      {ERA_LABELS[sgEra]}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    <h3 className="line-clamp-1 text-xs font-bold text-white group-hover:text-orange-300">
                      {sg.name}
                    </h3>
                    {sg.description && (
                      <p className="line-clamp-2 text-[11px] leading-relaxed text-white/65">
                        {sg.description}
                      </p>
                    )}
                    {sgArcs.length > 0 && (
                      <div className="mt-auto flex flex-wrap gap-1 pt-1">
                        {sgArcs.map((arc) => (
                          <span
                            key={arc.id}
                            className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-white/75"
                          >
                            {arc.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Fused Synchronized Layer 2: Chronologie Officielle Chōzenshū 4 & Daizenshuu 7 (Âges) */}
      {showLayerAges && syncedAges.length > 0 && (
        <section
          aria-label="Repères officiels Chōzenshū 4 et Daizenshuu 7"
          className="space-y-3 rounded-2xl border border-white/10 bg-[#11131E] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-white">
              <Clock size={15} className="text-sky-400" aria-hidden="true" />
              <span>Repères Officiels · Chōzenshū 4 &amp; Daizenshuu 7</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-mono text-white/75">
                {syncedAges.length}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {syncedAges.map((ev) => (
              <article
                key={ev.id}
                className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-[#161927] p-3.5 [content-visibility:auto]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                    Âge {ev.age_year}
                    {ev.age_month ? ` · M${ev.age_month}` : ""}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      ev.canon
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-purple-500/15 text-purple-300"
                    }`}
                  >
                    {ev.canon ? "Canon" : "Hors-canon"}
                  </span>
                </div>
                <h3 className="text-xs font-bold text-white">{ev.title}</h3>
                <p className="text-[11px] leading-relaxed text-white/70">{ev.description}</p>
                {ev.source_ref && (
                  <span className="mt-auto pt-1 text-[10px] font-mono text-white/45">
                    Source : {ev.source_ref}
                  </span>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Fused Synchronized Layer 3: Catalogue Illustré Complet des Œuvres (Épisodes, Films & Manga) */}
      {showLayerMedia && syncedMedia.length > 0 && (
        <section
          aria-label="Catalogue illustré complet synchronisé des œuvres"
          className="space-y-3 rounded-2xl border border-white/10 bg-[#11131E] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-sm font-bold text-white">
              <Tv size={15} className="text-emerald-400" aria-hidden="true" />
              <span>Catalogue Complet des Œuvres (Épisodes, Films &amp; Manga)</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-mono text-white/75 tabular-nums">
                {syncedMedia.length}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {syncedMedia.map((item) => (
              <a
                key={`${item.kind}-${item.id}`}
                href={resolveItemHref(item.href, isTvHost)}
                className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#161927] transition-colors hover:border-orange-400/50 [content-visibility:auto]"
              >
                <div className="relative aspect-video w-full bg-black/50">
                  {item.image ? (
                    <img
                      src={resolveTimelineImage(item.image) ?? item.image}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-white/25">
                      {item.kind === "movie" ? (
                        <Film size={20} aria-hidden="true" />
                      ) : item.kind === "manga" ? (
                        <BookOpen size={20} aria-hidden="true" />
                      ) : (
                        <Tv size={20} aria-hidden="true" />
                      )}
                    </div>
                  )}
                  <span
                    className="absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-black"
                    style={{ backgroundColor: ERA_ACCENT[item.era] }}
                  >
                    {item.kind === "episode" && item.number !== null
                      ? `Ép. ${item.number}`
                      : item.kind === "manga" && item.number !== null
                        ? `T.${item.number}`
                        : item.kind === "movie"
                          ? "Film"
                          : item.series}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-2.5">
                  <h3 className="line-clamp-2 text-[11px] font-semibold leading-snug text-white group-hover:text-orange-300">
                    {item.title}
                  </h3>
                  <div className="mt-auto flex flex-wrap items-center gap-1 pt-1 text-[9px] font-mono text-white/60">
                    <span>{ERA_LABELS[item.era]}</span>
                    {item.hasVf && <span className="rounded bg-white/10 px-1 text-white">VF</span>}
                    {item.hasVostfr && (
                      <span className="rounded bg-white/10 px-1 text-white">VOSTFR</span>
                    )}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
