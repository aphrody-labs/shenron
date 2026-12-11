/**
 * Le plugin « shenron » servi par le site, synchronisé avec l'arbre `plugin/` déployé.
 *
 * Un seul port pour l'API publique (`/api/public/plugin*`, montée par `site-api.ts`) et
 * pour les adresses lisibles destinées aux LLM (`/plugin`, `/plugin.md`, `/plugin.txt`,
 * `/plugin.json`, `/plugin.tar.gz`, `/plugin/<fichier>`), qui ne font que déléguer à l'API dans le même
 * processus : mêmes rendus, même ETag, aucune seconde implémentation.
 *
 * Invisible pour le lecteur humain (aucun lien dans l'interface) ; annoncé aux robots par
 * `llms.txt`.
 */
import "server-only";
import { createHash } from "node:crypto";
import {
  createPluginPort,
  resolvePluginRoot,
  type PluginArchiver,
  type PluginBundle,
  type PluginFile,
  type PluginPort,
} from "@aphrody/shenron-api/plugin";

const REMOTE_PLUGIN_RAW = "https://raw.githubusercontent.com/aphrody-labs/shenron-plugin/main";
const REMOTE_PLUGIN_RELEASE = "https://github.com/aphrody-labs/shenron-plugin/releases/download";
const REMOTE_PLUGIN_FILES = [
  ".claude-plugin/plugin.json",
  ".mcp.json",
  "README.md",
  "plugin.json",
  "skills/dragon-ball/SKILL.md",
  "skills/dragon-ball/references/api.md",
  "skills/dragon-ball/references/mcp-graphql.md",
] as const;

/** `/plugin.tar.gz` : tarball gzip de `Bun.Archive` (disponible sous `bun --bun`, absent sur Workers). */
const bunArchiver: PluginArchiver | undefined =
  typeof Bun !== "undefined" && typeof Bun.Archive === "function"
    ? (entries) => new Bun.Archive(entries, { compress: "gzip", level: 9 }).bytes()
    : undefined;

function sha256Hex(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/**
 * Fallback sans système de fichiers (Cloudflare Workers) : relit le dépôt public
 * `aphrody-labs/shenron-plugin` avec cache mémoire de 5 minutes.
 */
function createRemotePluginPort(): PluginPort {
  let cached: { bundle: PluginBundle; expiresAt: number } | null = null;
  return {
    async load(): Promise<PluginBundle> {
      if (cached && cached.expiresAt > Date.now()) return cached.bundle;
      const fetched = await Promise.all(
        REMOTE_PLUGIN_FILES.map(async (path): Promise<PluginFile | null> => {
          const res = await fetch(`${REMOTE_PLUGIN_RAW}/${path}`);
          if (!res.ok) return null;
          const text = await res.text();
          return {
            path,
            bytes: Buffer.byteLength(text, "utf8"),
            sha256: sha256Hex(text),
            text,
          };
        }),
      );
      const files = fetched.filter((f): f is PluginFile => f !== null);
      const manifestRaw = files.find((f) => f.path === ".claude-plugin/plugin.json")?.text;
      const manifest = manifestRaw
        ? (JSON.parse(manifestRaw) as { name?: string; version?: string; description?: string })
        : {};
      const hash = createHash("sha256");
      for (const f of files) hash.update(`${f.path}\0${f.sha256}\n`);
      const bundle: PluginBundle = {
        name: manifest.name ?? "shenron",
        version: manifest.version ?? "1.4.7",
        description: manifest.description ?? "Dragon Ball FR plugin",
        entries: [
          {
            kind: "skill",
            name: "dragon-ball",
            description: manifest.description ?? "Dragon Ball FR reference skill",
            path: "skills/dragon-ball/SKILL.md",
          },
        ],
        files,
        sha256: hash.digest("hex"),
        loadedAt: new Date().toISOString(),
      };
      cached = { bundle, expiresAt: Date.now() + 5 * 60_000 };
      return bundle;
    },
    async archive(bundle: PluginBundle): Promise<Uint8Array<ArrayBuffer>> {
      const res = await fetch(
        `${REMOTE_PLUGIN_RELEASE}/v${bundle.version}/shenron-plugin-v${bundle.version}.tar.gz`,
      );
      if (!res.ok) throw new Error(`remote plugin archive ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    },
  };
}

let port: PluginPort | null | undefined;

/** Port du plugin : disque (`plugin/`) en local/n3, sinon fallback public `aphrody-labs/shenron-plugin` sur Workers. */
export function sitePluginPort(): PluginPort | null {
  if (port === undefined) {
    const root = resolvePluginRoot(process.env);
    port = root
      ? createPluginPort(root, { archiver: bunArchiver, agentHome: true })
      : createRemotePluginPort();
  }
  return port;
}

/** Relaie `request` vers une route plugin de l'API publique du site (même processus). */
export async function forwardToPluginApi(request: Request, apiPath: string): Promise<Response> {
  const { siteShenronApi } = await import("@/lib/site-api");
  const target = new URL(apiPath, request.url);
  const headers = new Headers();
  const etag = request.headers.get("if-none-match");
  if (etag) headers.set("if-none-match", etag);
  return siteShenronApi.fetch(new Request(target, { method: request.method, headers }));
}
