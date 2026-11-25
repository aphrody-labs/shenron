# deploy — Stack 3 conteneurs OCI + Cloudflare R2/Workers + Cluster Sync

Toute la production Shenron est packagée en **3 conteneurs OCI reproductibles** (publiés sur GitHub Packages `ghcr.io/aphrody-labs/shenron-*`) associés au CDN **Cloudflare R2 + Workers**, et déployée exclusivement par le workflow unique [`.github/workflows/shenron-ship.yml`](../.github/workflows/shenron-ship.yml) — sans build ni déploiement manuel sur `prd`.

## Les 3 conteneurs (`deploy/containers/`)

| Conteneur      | Containerfile                          | Image GHCR                                     | Port / Healthcheck                                                    |
| -------------- | -------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------- |
| `shenron-site` | `deploy/containers/Containerfile.site` | `ghcr.io/aphrody-labs/shenron-site@sha256:...` | `127.0.0.1:3001` — `GET /api/auth/get-session` (`200`)                |
| `shenron-bot`  | `deploy/containers/Containerfile.bot`  | `ghcr.io/aphrody-labs/shenron-bot@sha256:...`  | Gateway Discord.js v14 — `/app/shenron-bot --smoke`                   |
| `shenron-wasm` | `deploy/containers/Containerfile.wasm` | `ghcr.io/aphrody-labs/shenron-wasm@sha256:...` | `127.0.0.1:3000` — `GET /api/health` (`200`, API + MCP `/mcp` + WASM) |

- **`deploy/containers/compose.yaml`** : définition canonique des 3 services (`read_only: true`, digests `@sha256` immuables, dépendance `service_healthy`, connexion aux services hôtes PostgreSQL `5432` et Redis 8 `6379`).
- **`deploy/containers/cluster-sync.ts`** : script Bun natif de bascule zéro-downtime (pré-pull des 3 digests pendant que la prod sert le trafic, purge optionnelle `--purge-legacy` des anciennes unités systemd Shenron sans toucher `rosegriffon`, `compose up -d --remove-orphans`, vérification des 3 endpoints de santé, écriture de `/opt/shenron/active-release.json`).

## Cloudflare R2 & Workers (`deploy/cloudflare/`)

- **`wrangler.jsonc`** : Worker `shenron-cdn` lié au bucket R2 `shenron-cdn` (`keep_vars: true`, appelé via service binding `SVC_SHENRON_CDN` par `ay-edge`).
- **`cdn-worker.ts`** & **`cli/deploy-worker.ts`** : déployés automatiquement dans le job `cloudflare` de `shenron-ship.yml` après `just cf-check`.

## Contrats & Audit (`deploy/hurl/`, `deploy/sql/`, `deploy/checkouts.json`)

- **`deploy/hurl/shenron-health.hurl`** : suite Hurl exécutée à chaque déploiement et chaque nuit par `auto-audit.yml` (API v1, leaderboard, Better Auth `200`, MCP JSON-RPC, `tv.dragonballfr.com` `/`, `/movies`, `/timeline`, `/fonts/fonts.css`, CDN R2).
- **`deploy/sql/`** : migrations SQL versionnées et rollbacks.
- **`deploy/systemd/`** : conservé uniquement pour les timers de sauvegarde/sync hôte (`shenron-postgres-backup.timer`, `shenron-fluxdown-backfill.timer`) et la transition `--purge-legacy`.

## Hôtes

| Hôte  | Rôle                                                                                                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------- |
| `fr1` | Runner GitHub Actions self-hosted (`shenron-factory`) pour le cluster sync                                              |
| `fr2` | Prévisualisations & tests                                                                                               |
| `prd` | Production (`dragonballfr.com`, `tv.dragonballfr.com`), partagée avec `rosegriffon` via `/var/lock/shenron-deploy.lock` |
