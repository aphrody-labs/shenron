# .cloudflare

Worker CDN (`cdn-worker.ts`) devant le bucket Cloudflare R2 (`shenron-cdn`) et outils d'opérations dans `cli/`.

## Architecture Edge (ADR 0013 — Cloudflare intégral + VPS unique `n3`)

- **Cloudflare Workers & R2** :
  - `shenron-site` (`apps/site/cloudflare.config.ts`) : rendu Next.js 16 (vinext), Better Auth local et lecture PostgreSQL via Hyperdrive (`588492aed0e64580ae827b9e60a45b1b`) sur `dragonballfr.com`, `www.`, `wiki.`, `tv.`, `games.`.
  - `shenron-cdn` (`.cloudflare/wrangler.jsonc`) : diffusion R2 sur `cdn.dragonballfr.com/*`.
- **VPS unique `n3` (`51.255.162.6`, OVH compte `dbfr`)** : PostgreSQL 18 + `pgvector`, backend Rust `shenron.service` (`/api/v1/*`, `/api/local/*`, `/api/public/*`, `/mcp`), bot Discord `shenron-bot.service`, exposés exclusivement par le tunnel Cloudflare `shenron-n3` (`aa58ae10-248c-479c-a5e7-cfcd914c00a5`). Les anciens nœuds `n1` et `n2` sont résiliés.
- **Reduction des Round-Trips & Cache Isolate** : les requetes `GET` lisent et verifient l'objet R2 en un seul appel `CDN.get()` sans `CDN.head()` redondant prealable, et mettent en cache les shards de manifestes immuables en memoire d'isolate.
- **Cache Immutable Maximal & Assets WASM / 3D / Crawl** : tous les assets hashes (`/_next/static/`, `/fonts/`, `/wasm/`, `/objects/<sha256>`) recoivent `Cache-Control: public, max-age=31536000, immutable` tandis que les index mutables (`*/index.json`) conservent `no-store`. Les routes `/wasm/*`, `/assets/crawl/*`, `/wiki-diorama/*` et les fichiers `.wasm` (`application/wasm`) / `.glb` (`model/gltf-binary`) supportent le preflight CORS `OPTIONS` et `Access-Control-Allow-Origin: *`.
- **Fallback Transparent R2 / Garage S3 (`GARAGE_ORIGIN`)** : support natif des endpoints Cloudflare R2 et Garage S3 (`http://10.200.77.3:3900`) avec verification stricte du digest SHA-256.
- **Headers Zero-Trust & Compression Zstd/Brotli** : application systematique de `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cross-Origin-Resource-Policy`, `Strict-Transport-Security`, `Permissions-Policy` et negociation `zstd` / `br` a la volee pour les payloads compressibles.

Le Worker ne sert que les chemins presents dans les manifests du bucket (plus fallback origine controle pour `/_next/static/`, `/wasm/`, `/assets/crawl/`, `/wiki-diorama/`). Configuration: `wrangler.jsonc` (`keep_vars: true` preserve `MANIFEST_SHARD_HASHES_0..3`).

```sh
just cf-check
just cf-deploy --dry-run
```

Aucun secret ni manifeste reel dans ce dossier. Les exemples de configuration sont les fichiers `*.example*`.
