"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";

import { StartupView } from "./components/app/StartupView";
import { ClientOnly } from "./components/ClientOnly";
import { refreshTranslationModels } from "./lib/backend";
import { HostLocaleContext, type HostLocales } from "./lib/host-locale";
import { pageKey, pagesKey, projectKey, queryClient, refresh } from "./lib/queries";
import {
  receiveCanvas,
  failStartup,
  receiveDownload,
  receiveStartupState,
  receiveJob,
  receiveResources,
  notices,
  useKoharuStore,
} from "./lib/store";
import {
  Channel,
  commands,
  type CanvasState,
  type Download,
  type Job,
  type ModelResources,
  type ProjectInfo,
} from "@aphrody/shenron-koharu/protocol";
import { useTranslations } from "use-intl";

import { Toaster } from "../components/toast";
import { TooltipProvider } from "../components/tooltip";
import { KoharuSurface } from "./internal/koharu-surface";
import { AtlasPreviewContext, type AtlasPreviewFactory } from "./lib/atlas-preview";
export type { AtlasPreviewFactory } from "./lib/atlas-preview";

/** How long the editor waits for the engine's startup state before showing an error. */
const STARTUP_TIMEOUT_MS = 30_000;

/**
 * The editor runs under the host's `IntlProvider` (next-intl's `NextIntlClientProvider` on the
 * site): it speaks the host locale with the `koharu` namespace of the host catalogue.
 * `locales`: the locales the host offers and its switch, shown in the editor settings.
 */
export function Providers({
  children,
  locales = null,
  embedded = false,
  atlasRenderer = null,
}: {
  children: ReactNode;
  locales?: HostLocales | null;
  embedded?: boolean;
  atlasRenderer?: AtlasPreviewFactory | null;
}) {
  const runtime = useRef({ active: false, bound: false });

  useEffect(() => {
    const lifecycle = runtime.current;
    lifecycle.active = true;
    if (!lifecycle.bound) {
      lifecycle.bound = true;
      const completed = new Map<string, number>();
      const channel = <T,>(receive: (value: T) => void) =>
        new Channel<T>((value) => {
          if (lifecycle.active) receive(value);
        });

      void refreshTranslationModels().catch(() => undefined);
      // Never wait forever on the engine: a missing or stuck engine becomes a visible error.
      const watchdog = setTimeout(() => failStartup("timeout"), STARTUP_TIMEOUT_MS);

      void commands
        .subscribe(
          channel<CanvasState>(receiveCanvas),
          channel<Job>((job) => {
            const previous = completed.get(job.id) ?? 0;
            completed.set(job.id, job.completed);
            receiveJob(job);
            if (job.completed > previous || job.state !== "running") {
              void refresh(projectKey, pagesKey, pageKey).catch(() => undefined);
            }
          }),
          channel<Download>(receiveDownload),
          channel<ModelResources>(receiveResources),
          channel<ProjectInfo | null>((project) => {
            const previous = queryClient.getQueryData<ProjectInfo | null>(projectKey);
            queryClient.setQueryData(projectKey, project);
            if (previous?.name !== project?.name) {
              const store = useKoharuStore.getState();
              store.selectPages(project?.active_page ? [project.active_page] : []);
              store.selectLayers([]);
            }
            if (project) {
              void refresh(pagesKey, pageKey).catch(() => undefined);
            } else {
              queryClient.setQueryData(pagesKey, []);
              queryClient.setQueryData(pageKey, null);
            }
          }),
        )
        .then((state) => {
          clearTimeout(watchdog);
          if (lifecycle.active) receiveStartupState(state);
          return undefined;
        })
        .catch((error: unknown) => {
          clearTimeout(watchdog);
          console.error("Shenron Studio engine unavailable", error);
          failStartup(error instanceof Error ? error.message : String(error));
        });
    }

    return () => {
      lifecycle.active = false;
    };
  }, []);

  useEffect(() => {
    if (embedded) return;
    // Prevent the host webview from applying browser zoom; keep Ctrl+wheel for app handlers.
    const preventViewportScaling = (event: WheelEvent) => {
      if (event.ctrlKey) event.preventDefault();
    };

    window.addEventListener("wheel", preventViewportScaling, { capture: true, passive: false });
    return () => window.removeEventListener("wheel", preventViewportScaling, { capture: true });
  }, [embedded]);

  return (
    <AtlasPreviewContext.Provider value={atlasRenderer}>
      <QueryClientProvider client={queryClient}>
        <HostLocaleContext.Provider value={locales}>
          <TooltipProvider delay={0}>
            <ClientOnly>
              <StartupBoundary embedded={embedded}>{children}</StartupBoundary>
              <EditorNotices />
            </ClientOnly>
          </TooltipProvider>
        </HostLocaleContext.Provider>
      </QueryClientProvider>
    </AtlasPreviewContext.Provider>
  );
}

/** The store's notices (`notices`), on the editor's planche surface and portal layer. */
function EditorNotices() {
  const t = useTranslations("koharu");
  return (
    <KoharuSurface>
      <Toaster toastManager={notices} closeLabel={t("common.close")} />
    </KoharuSurface>
  );
}

function StartupBoundary({ children, embedded }: { children: ReactNode; embedded: boolean }) {
  const initialized = useKoharuStore((state) => state.initialized);
  return initialized ? <>{children}</> : <StartupView embedded={embedded} />;
}

export default Providers;
