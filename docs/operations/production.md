# Production (Cloudflare + VPS unique `n3`)

État relevé le 2026-12-01 (ADR 0013 — `n1` et `n2` résiliés).

## 1. Topologie de production

| Surface                     | Cible                                                                       | Rôle pour Shenron                                                                                                                                                                                                      |
| --------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers & R2** | `shenron-site` + `shenron-cdn`                                              | Site public (`dragonballfr.com`, `www.`, `wiki.`, `tv.`, `games.`), Better Auth local, CDN R2 (`cdn.dragonballfr.com`), DNS, TLS, WAF, Hyperdrive (`588492aed0e64580ae827b9e60a45b1b`).                                |
| **`n3` (OVH `dbfr`)**       | `51.255.162.6` (`vps-6732365f.vps.ovh.net`, 6 vCore, 12 Go RAM, 100 Go SSD) | Hôte unique conservé : PostgreSQL 18 + `pgvector`, backend natif Rust `shenron.service` (`/api/v1/*`, `/api/local/*`, `/api/public/*`, `/mcp`), bot Discord `shenron-bot.service`, tunnel `shenron-n3-tunnel.service`. |
| **GitHub Actions**          | `ubuntu-24.04`                                                              | CI/CD, builds Rust/Bun et déploiements Cloudflare (`deploy-prd.yml`, `edge.yml`, `release.yml`).                                                                                                                       |

## 2. Services actifs sur `n3`

- `postgresql.service` : PostgreSQL 18 + `pgvector` (base `shenron_site`, écoute `localhost:5432` avec TLS + `scram-sha-256`, exposé uniquement via Access + Hyperdrive sur `db.dragonballfr.com`).
- `shenron.service` : backend unifié Rust sur `127.0.0.1:3000` (API v1/local/public, MCP `/mcp`, proxy média).
- `shenron-bot.service` : passerelle Discord.js v14 (`SHENRON_API_URL=https://api.dragonballfr.com`).
- `shenron-n3-tunnel.service` : connecteur `cloudflared` du tunnel `shenron-n3` (`aa58ae10-248c-479c-a5e7-cfcd914c00a5`).

## 3. Contrats de vérification live

```sh
hurl --test infra/hurl/shenron-health.hurl
```

## 4. Variables d'environnement (noms uniquement)

- Cloudflare Workers (`shenron-site`) : `SHENRON_AUTH_LOCAL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DATABASE_URL`, `SHENRON_ADMIN_TOKEN`, `SHENRON_HOST_URL`, `SHENRON_USER_SECRET`, `OWNER_ID`.
- Administration : `SHENRON_API_ADMIN_TOKEN`, `DBFR_TOKEN`.
- Contrôle databooks : `DATABOOKS_FREEZE_FILE`.
