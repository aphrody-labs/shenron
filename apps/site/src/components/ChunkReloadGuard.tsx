"use client";

import { useEffect } from "react";
import { browserReloadDeps, recoverFromChunkError } from "@/lib/chunk-reload";

/**
 * Listens for chunk & static stylesheet/script load failures anywhere on the page and reloads once
 * (`lib/chunk-reload`). Resource load failures on `<link>` / `<script>` do not bubble, so capture
 * phase (`true`) is required to recover tabs holding stale HTML from a previous release.
 */
export function ChunkReloadGuard() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      const target = event.target;
      if (target && target !== window && target instanceof HTMLElement) {
        const assetUrl =
          target instanceof HTMLScriptElement
            ? target.src
            : target instanceof HTMLLinkElement && target.rel === "stylesheet"
              ? target.href
              : "";
        if (assetUrl.includes("/_next/static/")) {
          recoverFromChunkError(new Error(`Failed to load chunk ${assetUrl}`), browserReloadDeps());
          return;
        }
      }
      recoverFromChunkError(event.error ?? { message: event.message }, browserReloadDeps());
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      recoverFromChunkError(event.reason, browserReloadDeps());
    };
    window.addEventListener("error", onError, true);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError, true);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
