import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";
import { imagesOptimizer } from "@vinext/cloudflare/images/images-optimizer";
import { createHash } from "node:crypto";
import { patchCssModules } from "vite-css-modules";
import path from "node:path";

// Workers have no Bun runtime. `bun` is re-implemented on Hyperdrive and Workers APIs; `bun:sqlite`
// and `bun:ffi` reach the file system and a native library, which belong to the n3 VPS and fail
// loudly if a Worker route ever calls them.
const workersShim = (name: string) => path.join(import.meta.dirname, "src/workers", name);

export default defineConfig({
  plugins: [
    patchCssModules({ exportMode: "default" }),
    vinext({
      cache: { data: kvDataAdapter() },
      images: { optimizer: imagesOptimizer() },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
  // The three graphs together produce ~62 MiB of encoded source maps, above the 60 MiB a Worker
  // version accepts, and nearly all of it is the client bundle (editor, studio, hls). Keeping maps
  // for the server environments only stays far below the cap and makes a server render error name
  // its own file instead of a minified identifier.
  build: { sourcemap: false },
  environments: {
    rsc: { build: { sourcemap: true } },
  },
  resolve: {
    // One copy for the editor (Tiptap) and its extensions.
    dedupe: ["prosemirror-transform"],
    alias: [
      { find: /^bun$/, replacement: workersShim("bun.ts") },
      { find: /^bun:sqlite$/, replacement: workersShim("bun-native-unavailable.ts") },
      { find: /^bun:ffi$/, replacement: workersShim("bun-native-unavailable.ts") },
    ],
  },
  css: {
    modules: {
      generateScopedName(name: string, filename: string) {
        const relativePath = path
          .relative(import.meta.dirname, filename.replace(/\?.*$/, ""))
          .replaceAll("\\", "/");
        return `_${name}_${createHash("sha256").update(relativePath).digest("hex").slice(0, 7)}`;
      },
    },
  },
});
