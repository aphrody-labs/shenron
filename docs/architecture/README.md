# Architecture de Shenron

## 1. Vue d'ensemble

Shenron est le monorepo autonome qui sert **dragonballfr.com** selon l'[ADR 0013](../decisions/0013-cloudflare-integral-vps-unique.md) (`infra/environment.json`) :

- **Cloudflare (Edge & Web)** : Worker `shenron-site` (Next.js 16 via `vinext`, Better Auth local, Hyperdrive vers `n3`), Worker `shenron-cdn` + bucket R2, DNS, TLS, WAF et tunnel `shenron-n3`.
- **`n3`** (`51.255.162.6`, VPS OVH `vps-6732365f.vps.ovh.net`, compte `dbfr`) : hôte unique conservé hébergeant PostgreSQL 18 + `pgvector`, le backend natif Rust `shenron.service` (`/api/v1/*`, `/api/local/*`, `/api/public/*`, `/mcp`), le bot Discord `shenron-bot.service` et le connecteur `shenron-n3-tunnel.service`.
- **GitHub Actions (`ubuntu-24.04`)** : builds Rust/Bun et déploiements Cloudflare (`n1` et `n2` sont résiliés).

---

## 2. Pile de production (ADR 0010)

- **Backend natif Rust (`crates/shenron-api` + `crates/shenron-cli`)** : binaire unique `shenron` (`infra/systemd/shenron.service`) assurant 100 % des API publiques/v1/internes, le serveur MCP, le routage de sous-domaines, le proxy média/HLS, OCR/ML/RAG/Studio et le plan de contrôle `deploy`/`ops`. L'ancien backend Bun `apps/server` est retiré.
- **Surfaces Bun (`apps/site`, `apps/activity`, `apps/bot`)** :
  - `apps/site` et `apps/activity` : UI web Bun servie derrière `shenron serve`.
  - `apps/bot` : bot Discord.js v14 pur (Gateway) consommant `SHENRON_API_URL`, sans accès direct à la base de données.
- **Base de données et cache** : PostgreSQL natif sous systemd (`packages/db` Drizzle ORM pour les schémas et migrations) avec sauvegardes quotidiennes `shenron ops backup-pg`, et Redis 8 via `REDIS_URL` avec repli automatique sur `MemoryCache` (LRU 10k) en mémoire dans `shenron-api`.
- **CDN et livraison** : Cloudflare Workers + R2 (`.cloudflare/wrangler.jsonc`) synchronisés avec Garage S3 ; releases reproductibles via `.github/workflows/shenron-ship.yml` (3 images OCI sur GHCR + `infra/containers/cluster-sync.ts` + `hurl --test infra/hurl/shenron-health.hurl`).

---

## 3. Couches du monorepo

- **`crates/*`** : backend Rust (`shenron-api`, `shenron-cli`, `shenron-home`, `shenron-mcp`, `shenron-edge`, `shenron-ocr-core`, `shenron-rag`, `shenron-lexicon`, `shenron-manga`, `koharu-*`, `dragon-pixel`, `shenron-engine`).
- **`packages/*`** : paquets workspace Bun (`@aphrody/shenron-*` : `db`, `api`, `auth`, `config`, `lexicon`, `media`, `native`, `pipeline`, `ui`, `engine`, `koharu`, `dbxv2`, `discord-kit`, `activity`).
- **`data/`** : données canoniques Dragon Ball (`SHENRON_DATA_DIR`).
- **`plugin/`** : plugin Antigravity/Claude/OpenAI hors-ligne (`skills/`, `hooks/guard.ts`, `scripts/mcp-server.ts`, `references/`).
- **`infra/`** : unités systemd, conteneurs OCI, migrations SQL, Edge/Garage/Nginx et manifests d'environnement.

---

## 4. Invariants

1. **Lexique unique** : `crates/shenron-lexicon` et `packages/lexicon` constituent la seule source de vérité terminologique (FR/EN/JA).
2. **Backend unique** : les frontends (`apps/site`, `apps/activity`) et `apps/bot` n'ouvrent jamais de connexion directe à PostgreSQL et n'embarquent pas de serveur HTTP backend.
3. **Zéro dérive** : `just check`, `just test` et `just deploy-check` valident la cohérence du workspace, des contrats API et de `infra/environment.json`.
