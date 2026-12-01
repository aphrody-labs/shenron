import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "shenron-site",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-01",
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
      // Private Workers VPC Service (Beta) reaching Rust shenron-api on n3 (127.0.0.1:3000) over shenron-n3 tunnel.
      N3_API: bindings.vpcService({ id: "01a2316b-ca9c-7241-b989-928c8a19cee9" }),
      // Better Auth runs directly inside the Worker over Hyperdrive -> n3 PostgreSQL.
      SHENRON_AUTH_LOCAL: bindings.text("1"),
      // Serve Vite/vinext static assets & fonts from Workers Static Assets on the site origin.
      SHENRON_WORKERS_ASSETS: bindings.text("1"),
      // CDN images on R2 are already AVIF/WebP; serve directly without /_next/image double-hop.
      SHENRON_IMAGES_UNOPTIMIZED: bindings.text("1"),
      NEXT_PUBLIC_SHENRON_IMAGES_UNOPTIMIZED: bindings.text("1"),
    },
  }),
});
