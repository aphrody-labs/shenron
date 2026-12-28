import { bindings, defineConfig, defineWorker } from "cf/config";

// Local prod-wired dev (`scripts/dev/start-prod-dev.ts`) passes `SHENRON_PROD_DEV=1` in memory so
// Miniflare exposes the local `.env.local` secrets inside the Worker isolate without committing
// secrets or affecting production builds/deployments.
const localDevBindings =
  process.env.SHENRON_PROD_DEV === "1"
    ? Object.fromEntries(
        (
          [
            "DATABASE_URL",
            "BETTER_AUTH_SECRET",
            "BETTER_AUTH_URL",
            "DISCORD_CLIENT_ID",
            "DISCORD_CLIENT_SECRET",
            "SHENRON_API_URL",
            "SHENRON_HOST_URL",
            "SHENRON_USER_SECRET",
            "NEXT_PUBLIC_SITE_URL",
            "NEXT_PUBLIC_CDN_URL",
            "NEXT_PUBLIC_SHENRON_API_URL",
            "NEXT_PUBLIC_SHENRON_ASSETS_URL",
            "NEXT_PUBLIC_DISCORD_INVITE_URL",
          ] as const
        )
          .filter((key) => Boolean(process.env[key]))
          .map((key) => [key, bindings.text(process.env[key]!)]),
      )
    : {};

export default defineConfig({
  worker: defineWorker({
    name: "shenron-site",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-28",
    placement: { mode: "smart" },
    workersDev: false,
    previewUrls: false,
    observability: {
      enabled: true,
      headSamplingRate: 0.1,
      logs: { enabled: true, invocationLogs: false },
      traces: { enabled: true, headSamplingRate: 0.05 },
    },
    // `node-postgres` drives the Hyperdrive connection and needs the Node.js built-ins.
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      CDN: bindings.r2({ name: "shenron-cdn" }),
      VINEXT_KV_CACHE: bindings.kv({ id: "d4870b21dc4841fbac87cfb9db049071" }),
      // Pooled route to the PostgreSQL cluster of the kept VPS, across the shenron-n3 tunnel.
      HYPERDRIVE: bindings.hyperdrive({ id: "588492aed0e64580ae827b9e60a45b1b" }),
      // Production mode is mandatory at runtime on Workers so Better Auth sets Secure cookies
      // (`__Secure-better-auth.*`), disables Drizzle query debug logging, and enforces rate limits.
      NODE_ENV: bindings.text("production"),
      // Better Auth runs directly inside the Worker over Hyperdrive -> n3 PostgreSQL.
      SHENRON_AUTH_LOCAL: bindings.text("1"),
      // Canonical public origins baked into the Worker runtime (site + dbmedia.fun media hub + R2 CDN).
      NEXT_PUBLIC_SITE_URL: bindings.text("https://dragonballfr.com"),
      NEXT_PUBLIC_MEDIA_URL: bindings.text("https://dbmedia.fun"),
      NEXT_PUBLIC_TV_URL: bindings.text("https://dbmedia.fun"),
      NEXT_PUBLIC_CDN_URL: bindings.text("https://cdn.dbmedia.fun"),
      NEXT_PUBLIC_SHENRON_ASSETS_URL: bindings.text("https://cdn.dbmedia.fun"),
      // Serve Vite/vinext static assets & fonts from Workers Static Assets on the site origin.
      SHENRON_WORKERS_ASSETS: bindings.text("1"),
      // CDN images on R2 are already AVIF/WebP; serve directly without /_next/image double-hop.
      SHENRON_IMAGES_UNOPTIMIZED: bindings.text("1"),
      NEXT_PUBLIC_SHENRON_IMAGES_UNOPTIMIZED: bindings.text("1"),
      // Public Google AdSense publisher account ID (aligned with public/ads.txt and layout meta tag).
      NEXT_PUBLIC_ADSENSE_CLIENT: bindings.text("ca-pub-3412964128786100"),
      // Databook editorial writes are unfrozen (PLAN.md 2026-10-11); Workers has no filesystem for DATABOOKS_FREEZE_FILE.
      DATABOOKS_FROZEN: bindings.text("false"),
      ...localDevBindings,
    },
  }),
});
