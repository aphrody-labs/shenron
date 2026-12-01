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
      VINEXT_KV_CACHE: bindings.kv({ id: "d4870b21dc4841fbac87cfb9db049071" }),
      // Pooled route to the PostgreSQL cluster of the kept VPS, across the shenron-n3 tunnel.
      HYPERDRIVE: bindings.hyperdrive({ id: "588492aed0e64580ae827b9e60a45b1b" }),
      // Better Auth runs directly inside the Worker over Hyperdrive -> n3 PostgreSQL.
      SHENRON_AUTH_LOCAL: bindings.text("1"),
    },
  }),
});
