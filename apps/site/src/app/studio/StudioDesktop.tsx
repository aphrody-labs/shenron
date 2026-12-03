// SPDX-License-Identifier: Apache-2.0
"use client";
import { ThemeProvider } from "next-themes";
import { Providers, type AtlasPreviewFactory } from "@aphrody/shenron-ui/koharu/providers";
import type { HostLocales } from "@aphrody/shenron-ui/koharu/lib/host-locale";
import { openSpriteAtlas } from "@aphrody/shenron-engine/sprite-atlas";
import { KoharuApp } from "@aphrody/shenron-ui/koharu/components/app/KoharuApp";
import { useMemo } from "react";
import { useLangue } from "@/lib/i18n/client";
import { LOCALES_INFO, SUPPORTED_LOCALES, normalizeLocale } from "@/lib/i18n/types";
import { StudioCatalogueImport } from "@/components/studio/StudioCatalogueImport";

const atlasRenderer: AtlasPreviewFactory = async (manifest, image, signal) => {
  const clip = await openSpriteAtlas(manifest, image, signal);
  const [width, height] = clip.player.atlas.tile;
  return {
    frameCount: clip.player.atlas.frames.length,
    fps: clip.player.atlas.fps,
    width,
    height,
    draw(canvas, elapsedMs) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas 2D unavailable");
      context.clearRect(0, 0, width, height);
      return clip.player.draw(context, clip.image, elapsedMs);
    },
    close: clip.close,
  };
};

/**
 * The full editor, loaded only once an engine is reachable (see `StudioEditor`), inside the
 * page of the site. The editor speaks the locale of the site: it reads it, with the `koharu`
 * namespace of the site catalogue, from the site's `NextIntlClientProvider`, and its language
 * setting switches the site locale.
 */
export default function StudioDesktop() {
  const { changerLangue } = useLangue();
  const locales = useMemo<HostLocales>(
    () => ({
      names: Object.fromEntries(
        SUPPORTED_LOCALES.map((code) => [code, LOCALES_INFO[code].nativeName]),
      ),
      change: (code) => changerLangue(normalizeLocale(code)),
    }),
    [changerLangue],
  );
  return (
    <div
      className="flex h-[calc(100dvh-8rem)] min-h-[440px] w-full min-w-0 overflow-hidden"
      data-koharu-host
    >
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <Providers locales={locales} embedded atlasRenderer={atlasRenderer}>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <StudioCatalogueImport />
            <KoharuApp embedded />
          </div>
        </Providers>
      </ThemeProvider>
    </div>
  );
}
