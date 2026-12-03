"use client";

import { createElement } from "react";
import { useTranslations } from "use-intl";
import { create } from "zustand";

import type {
  CanvasState,
  Download,
  EntityId,
  Job,
  Model,
  Frame,
  Preferences,
  Stage,
  StartupState,
  ModelResources,
  PageSize,
} from "@aphrody/shenron-koharu/protocol";
import { createToastManager } from "../../components/toast";

export type CanvasTool = "select" | "text" | "draw" | "eraser" | "color_picker" | "remove" | "pan";
export const MIN_BRUSH_DIAMETER = 1;
/** Preserve the upstream brush scale for high-resolution manga and databook scans. */
export function maxBrushDiameter(size: PageSize): number {
  const width = Number.isFinite(size.width) && size.width > 0 ? size.width : 2048;
  return Math.round(Math.max(width / 2048, 1) * 128);
}

export function isBrushTool(tool: CanvasTool): boolean {
  return tool === "draw" || tool === "eraser" || tool === "remove";
}

export interface CanvasBrush {
  diameter: number;
  color: string;
}
export type InspectorSection = "copy" | "type" | "layers";
export type ShortcutAction = CanvasTool | "fit";
export type Shortcuts = Record<ShortcutAction, string>;
export type PipelineScope = "page" | "selected-pages" | "project";
export const pipelineStages: readonly Stage[] = ["detection", "ocr", "translation", "inpainting"];

interface KoharuStore {
  initialized: boolean;
  /** Why the engine never delivered its startup state (failure or timeout); `null` while waiting. */
  startupError: string | null;
  preferences: Preferences | null;
  translationModels: Model[];
  resources: ModelResources | null;
  jobs: Record<string, Job>;
  downloads: Record<string, Download>;
  camera: { zoom: number; translation: [number, number]; fitted: boolean };
  canvasPage: EntityId | null;
  canvasRevision: number | null;
  canvasGeneration: number;
  canvasSize: [number, number];
  fitCanvasRequest: number;
  layerFrames: Record<EntityId, Frame>;
  selectedLayers: EntityId[];
  selectedPages: EntityId[];
  tool: CanvasTool;
  brush: CanvasBrush;
  inspector: InspectorSection;
  processingScope: PipelineScope;
  processingStages: Stage[];
  settingsOpen: boolean;
  shortcuts: Shortcuts;
  selectPages: (pages: EntityId[]) => void;
  showInspector: (section: InspectorSection) => void;
  setProcessingScope: (scope: PipelineScope) => void;
  setProcessingStages: (stages: Stage[]) => void;
  setSettingsOpen: (open: boolean) => void;
  selectLayers: (layers: EntityId[]) => void;
  setTool: (tool: CanvasTool) => void;
  setBrush: (brush: CanvasBrush) => void;
  setShortcut: (action: ShortcutAction, key: string) => void;
  requestCanvasFit: () => void;
  dismissJob: (id: string) => void;
  dismissDownload: (id: number) => void;
}

export const defaultShortcuts: Shortcuts = {
  select: "v",
  text: "t",
  draw: "b",
  eraser: "e",
  color_picker: "i",
  remove: "j",
  pan: "h",
  fit: "0",
};

export const useKoharuStore = create<KoharuStore>()((set) => ({
  initialized: false,
  startupError: null,
  preferences: null,
  translationModels: [],
  resources: null,
  jobs: {},
  downloads: {},
  camera: { zoom: 1, translation: [0, 0], fitted: true },
  canvasPage: null,
  canvasRevision: null,
  canvasGeneration: 0,
  canvasSize: [0, 0],
  fitCanvasRequest: 0,
  layerFrames: {},
  selectedLayers: [],
  selectedPages: [],
  tool: "select",
  brush: { diameter: 48, color: "#FFFFFF" },
  inspector: "copy",
  processingScope: "selected-pages",
  processingStages: [...pipelineStages],
  settingsOpen: false,
  shortcuts: defaultShortcuts,
  selectPages: (selectedPages) => set({ selectedPages: [...new Set(selectedPages)] }),
  showInspector: (inspector) => set({ inspector }),
  setProcessingScope: (processingScope) => set({ processingScope }),
  setProcessingStages: (processingStages) => set({ processingStages }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  selectLayers: (selectedLayers) => set({ selectedLayers: [...new Set(selectedLayers)] }),
  setTool: (tool) => set({ tool }),
  setBrush: (brush) => set({ brush }),
  setShortcut: (action, key) =>
    set((state) => ({
      shortcuts: { ...state.shortcuts, [action]: key.toLowerCase().slice(0, 1) },
    })),
  requestCanvasFit: () => set((state) => ({ fitCanvasRequest: state.fitCanvasRequest + 1 })),
  dismissJob: (id) =>
    set((state) => {
      const jobs = { ...state.jobs };
      delete jobs[id];
      return { jobs };
    }),
  dismissDownload: (id) =>
    set((state) => {
      const downloads = { ...state.downloads };
      delete downloads[String(id)];
      return { downloads };
    }),
}));

/** The engine failed (or never answered): the startup view turns into an error with a retry. */
export function failStartup(reason: string): void {
  if (!useKoharuStore.getState().initialized) useKoharuStore.setState({ startupError: reason });
}

export function receiveStartupState(state: StartupState): void {
  useKoharuStore.setState({
    initialized: true,
    startupError: null,
    preferences: state.preferences,
    jobs: byId(state.jobs),
    ...canvasSnapshot(state.canvas),
  });
}

export function receiveCanvas(canvas: CanvasState): void {
  useKoharuStore.setState(canvasSnapshot(canvas));
}

export function receiveJob(job: Job): void {
  useKoharuStore.setState((state) => ({ jobs: { ...state.jobs, [job.id]: job } }));
}

export function receiveDownload(download: Download): void {
  useKoharuStore.setState((state) => {
    const downloads = { ...state.downloads };
    if (download.state === "finished") delete downloads[String(download.id)];
    else downloads[String(download.id)] = download;
    return { downloads };
  });
}

export function receivePreferences(preferences: Preferences): void {
  useKoharuStore.setState({ preferences });
}

export function receiveTranslationModels(translationModels: Model[]): void {
  useKoharuStore.setState({ translationModels });
}

export function receiveResources(resources: ModelResources): void {
  useKoharuStore.setState({ resources });
}

/** The notice title, translated where the Toaster renders it: inside the host's `IntlProvider`. */
function ActionFailed() {
  return useTranslations("koharu")("errors.actionFailed");
}

/** Editor notices: the kit `Toaster` mounted by `providers.tsx` renders what lands here. */
export const notices = createToastManager();

export function receiveError(message: string): void {
  notices.add({
    title: createElement(ActionFailed),
    description: message,
    type: "error",
    priority: "high",
  });
}

function canvasSnapshot(canvas: CanvasState) {
  return {
    canvasPage: canvas.page,
    canvasRevision: canvas.revision,
    canvasGeneration: canvas.generation,
    canvasSize: canvas.size,
    layerFrames: Object.fromEntries(
      canvas.element_frames.map(({ element, frame }) => [element, frame]),
    ),
  };
}

function byId<T extends { id: string | number }>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item) => [String(item.id), item]));
}
