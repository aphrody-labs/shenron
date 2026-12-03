import * as matchers from "@testing-library/jest-dom/matchers";
import { configure } from "@testing-library/react";
import { afterEach, beforeEach, expect, mock, vi } from "bun:test";
import { createElement } from "react";

expect.extend(matchers);
configure({ asyncUtilTimeout: process.platform === "win32" ? 10_000 : 1000 });

import { queryClient } from "@aphrody/shenron-ui/koharu/lib/queries";
import { defaultShortcuts, useKoharuStore } from "@aphrody/shenron-ui/koharu/lib/store";

import { KoharuIntl } from "./intl";

// Every render runs under the host IntlProvider (English messages of the site catalogue), around
// any wrapper the test brings; a test wrapper with its own KoharuIntl picks another locale.
const testingLibrary = await import("@testing-library/react");
// Bun patches the namespace of an already loaded module in place: keep the original functions.
const { render, renderHook } = testingLibrary;
type Wrapper = React.JSXElementConstructor<{ children: React.ReactNode }>;
function withIntl(Inner?: Wrapper): Wrapper {
  return function IntlWrapper({ children }) {
    return createElement(KoharuIntl, null, Inner ? createElement(Inner, null, children) : children);
  };
}
mock.module("@testing-library/react", () => ({
  ...testingLibrary,
  render: (ui: React.ReactNode, options?: Parameters<typeof render>[1]) =>
    render(ui, { ...options, wrapper: withIntl(options?.wrapper) }),
  renderHook: <Result, Props>(
    hook: (props: Props) => Result,
    options?: Parameters<typeof renderHook<Result, Props>>[1],
  ) => renderHook(hook, { ...options, wrapper: withIntl(options?.wrapper) }),
}));

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, "ResizeObserver", { value: Observer, writable: true });
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })),
});
Element.prototype.scrollIntoView = vi.fn();
Element.prototype.setPointerCapture = vi.fn();
Element.prototype.hasPointerCapture = vi.fn(() => true);
Element.prototype.releasePointerCapture = vi.fn();
Element.prototype.getAnimations = vi.fn(() => []);
Object.defineProperty(URL, "createObjectURL", {
  value: vi.fn(() => "blob:koharu-thumbnail"),
  writable: true,
});
Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), writable: true });

// The engine transport: protocol commands resolve to the protocol's empty values for
// unconfigured read commands (query functions must never resolve undefined, even when a test
// does not care about the corresponding fixture); channels deliver what a test hands them.
let channelId = 0;
mock.module("@aphrody/shenron-koharu/transport", () => ({
  Channel: class<T> {
    readonly id = ++channelId;
    onmessage: (message: T) => void;
    constructor(onmessage?: (message: T) => void) {
      // oxlint-disable-next-line unicorn/prefer-add-event-listener -- Protocol channels are not DOM event targets.
      this.onmessage = onmessage ?? (() => undefined);
    }
    toJSON() {
      return `__CHANNEL__:${this.id}`;
    }
  },
  invoke: vi.fn(async (command: string) => {
    switch (command) {
      case "get_project":
      case "get_page":
        return null;
      case "get_pages":
      case "get_fonts":
        return [];
      default:
        return undefined;
    }
  }),
}));

const initial = useKoharuStore.getState();
beforeEach(() => {
  mock.clearAllMocks(); // vitest `clearMocks: true` equivalent
  queryClient.clear();
  useKoharuStore.setState({
    ...initial,
    initialized: false,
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
    processingStages: ["detection", "ocr", "translation", "inpainting"],
    settingsOpen: false,
    shortcuts: defaultShortcuts,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
