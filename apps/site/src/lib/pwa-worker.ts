import type { SupportedLocale } from "@/lib/i18n";
import { offlineDocument } from "./pwa";

/** Only immutable application assets are cached; pages and media remain network owned. */
export function serviceWorkerSource(locale: SupportedLocale, staticOrigin: string): string {
  const config = JSON.stringify({
    locale,
    theme: "neutral",
    staticOrigin,
    offline: offlineDocument(locale),
    documents: Object.fromEntries(
      (["fr", "en", "ja"] as const).map((lang) => [
        lang,
        {
          neutral: offlineDocument(lang, "neutral"),
          beerus: offlineDocument(lang, "beerus"),
          goku: offlineDocument(lang, "goku"),
        },
      ]),
    ),
  });
  return String.raw`"use strict";
const config = ${config};
const prefix = "dbfr-pwa-";
const cacheName = prefix + "v2";
const offlineUrl = new URL("/__dbfr_offline__", self.location.origin).href;
const icons = new Set(["/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png"]);
const fallback = (locale = config.locale, theme = config.theme) => new Response(config.documents[locale]?.[theme] || config.offline, {headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-DBFR-Locale": locale, "X-DBFR-Theme": theme}});
let documentUpdate = Promise.resolve();
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    if (!(await cache.match(offlineUrl))) await cache.put(offlineUrl, fallback());
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
    const cache = await caches.open(cacheName);
    const previous = await cache.match(offlineUrl);
    const locale = previous?.headers.get("X-DBFR-Locale");
    const theme = previous?.headers.get("X-DBFR-Theme");
    await cache.put(offlineUrl, fallback(Object.hasOwn(config.documents, locale) ? locale : config.locale, theme === "goku" || theme === "beerus" ? theme : "neutral"));
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if (event.data?.type === "DBFR_ACTIVATE_UPDATE") self.skipWaiting();
  if (event.data?.type === "DBFR_LOCALE" && Object.hasOwn(config.documents, event.data.locale)) {
    documentUpdate = documentUpdate.catch(() => {}).then(async () => {
      const cache = await caches.open(cacheName);
      const previous = await cache.match(offlineUrl);
      const theme = ["neutral", "goku", "beerus"].includes(event.data.theme) ? event.data.theme : previous?.headers.get("X-DBFR-Theme") || "neutral";
      await cache.put(offlineUrl, fallback(event.data.locale, theme));
    });
    event.waitUntil(documentUpdate);
  }
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range") || request.headers.has("authorization")) return;
  if ((request.headers.get("sec-purpose") || "").includes("prefetch")) return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(offlineUrl)) || fallback()));
    return;
  }
  const immutable = (url.origin === self.location.origin || url.origin === config.staticOrigin) &&
    url.pathname.startsWith("/_next/static/") && /\.(?:js|css|woff2)$/.test(url.pathname);
  const icon = url.origin === self.location.origin && icons.has(url.pathname) && !url.search;
  if ((!immutable && !icon) || url.search || request.headers.has("rsc") || request.headers.has("next-router-state-tree")) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(request);
    if (saved && !icon) return saved;
    let response;
    try { response = await fetch(request, icon ? {cache:"no-cache"} : undefined); }
    catch (error) { if (saved) return saved; throw error; }
    if (icon && !response.ok && saved) return saved;
    const control = response.headers.get("cache-control") || "";
    if (response.ok && !response.redirected && response.type !== "opaque" && (icon || /immutable/i.test(control)) && !/private|no-store/i.test(control) && !/cookie|authorization/i.test(response.headers.get("vary") || "")) {
      event.waitUntil((async () => {
        const declared = Number(response.headers.get("content-length"));
        if (Number.isFinite(declared) && declared > 2097152) return;
        const copy = response.clone();
        if (!Number.isFinite(declared) && (await copy.clone().arrayBuffer()).byteLength > 2097152) return;
        await cache.put(request, copy);
        const keys = await cache.keys();
        const assets = keys.filter(key => key.url !== offlineUrl);
        await Promise.all(assets.slice(0, Math.max(0, assets.length - 60)).map(key => cache.delete(key)));
      })().catch(() => {}));
    }
    return response;
  })());
});
`;
}
