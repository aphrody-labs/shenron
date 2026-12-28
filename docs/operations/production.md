# Production (Cloudflare + VPS unique `n3`)

État relevé le 2026-12-01 (ADR 0013 — `n1` et `n2` résiliés).

## 1. Topologie de production

| Surface                     | Cible                                                                       | Rôle pour Shenron                                                                                                                                                                                                      |
| --------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers & R2** | `shenron-site` + `shenron-cdn`                                              | Site éditorial (`dragonballfr.com`, `www.`, `wiki.`, `games.`), pôle média canonique (`dbmedia.fun`, alias 308 `tv.dragonballfr.com`, `manga.dragonballfr.com`, `www.dbmedia.fun`, `tv.dbmedia.fun`, `manga.dbmedia.fun`), Better Auth local, CDN R2 canonique (`cdn.dbmedia.fun`, alias zéro perte `cdn.dragonballfr.com` et `media.dbmedia.fun` avec en-têtes `Link: rel="canonical"` et `X-Canonical-CDN`), DNS, TLS, WAF, Hyperdrive (`588492aed0e64580ae827b9e60a45b1b`). |
| **`n3` (OVH `dbfr`)**       | `51.255.162.6` (`vps-6732365f.vps.ovh.net`, 6 vCore, 12 Go RAM, 100 Go SSD) | Hôte unique conservé : PostgreSQL 18 + `pgvector`, backend natif Rust `shenron.service` (`/api/v1/*`, `/api/local/*`, `/api/public/*`, `/mcp`), bot Discord `shenron-bot.service`, tunnel `shenron-n3-tunnel.service`. |
| **Poste / GitHub Actions**  | WSL du poste, `ubuntu-24.04` quand Actions tourne                           | Builds Rust/Bun, `shenron deploy cloudflare`, publication des lanes `n3` sur R2 (`scripts/release/publish-server.ts`, `deploy-prd.yml`). Aucun accès SSH à `n3`.                                                       |

## 2. Services actifs sur `n3`

- `postgresql.service` : PostgreSQL 18 + `pgvector` (base `shenron_site`, écoute `localhost:5432` avec TLS + `scram-sha-256`, exposé uniquement via Access + Hyperdrive sur `db.dragonballfr.com`).
- `shenron.service` : backend unifié Rust sur `127.0.0.1:3000` (API v1/local/public, MCP `/mcp`, proxy média).
- `shenron-bot.service` : passerelle Discord.js v14 (`SHENRON_API_URL=https://api.dragonballfr.com`).
- `shenron-n3-tunnel.service` : connecteur `cloudflared` du tunnel `shenron-n3` (`aa58ae10-248c-479c-a5e7-cfcd914c00a5`).
- `shenron-pull.timer` : chaque minute, `shenron-pull.service` tire `server/latest.json` de R2 et active les lanes `rust` et `bot` (vérification sha256, santé locale, retour arrière). Détails : `docs/operations/deploy.md`.

## 2 bis. Amorçage du déploiement tiré (une seule fois)

Tant que `shenron-pull.timer` n'est pas installé, rien ne tire les releases. Une seule action manuelle, en root sur `n3` depuis la console KVM OVH :

1. Sur le poste : `bun scripts/release/publish-server.ts --bootstrap-url` (publie et affiche une URL présignée d'une heure vers `shenron-pull`).
2. Sur `n3` : `curl -fsSL '<bootstrapUrl>' -o /tmp/shenron-pull && install -m 0755 /tmp/shenron-pull /usr/local/sbin/shenron-pull && /usr/local/sbin/shenron-pull --json`.

Ce premier passage active la lane `rust`, qui installe et active `shenron-pull.service` / `shenron-pull.timer` ; ensuite tout passe par le timer. Prérequis déjà en place : `/etc/shenron/cloudflare/api-token` et `s3-renew.env` (`CLOUDFLARE_MANIFEST`) ; sinon déposer `/etc/shenron/pull.env` (`SHENRON_S3_*` en lecture seule).

## 3. Contrats de vérification live

```sh
hurl --test infra/hurl/shenron-health.hurl
```

## 4. Variables d'environnement (noms uniquement)

- Cloudflare Workers (`shenron-site`) : `SHENRON_AUTH_LOCAL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DATABASE_URL`, `SHENRON_ADMIN_TOKEN`, `SHENRON_HOST_URL`, `SHENRON_USER_SECRET`, `OWNER_ID`.
- Administration : `SHENRON_API_ADMIN_TOKEN`, `DBFR_TOKEN`.
- Contrôle databooks : `DATABOOKS_FREEZE_FILE`.

Synchronisation GitHub <-> Cloudflare (`.cloudflare/cli/secrets-sync.ts`, workflow `secrets-sync`) : GitHub Actions est la source des valeurs. `to-github --env-file <fichier> --apply --dispatch` dépose les valeurs d'un fichier dotenv de production dans GitHub puis déclenche le workflow, qui les pousse vers les Workers (`to-cloudflare --apply`) ; chaque exécution (push, quotidienne) échoue sur toute dérive de noms dans un sens ou dans l'autre (`check`). Aucune des deux API ne relit une valeur : seuls les noms circulent en sens inverse.

## Automatisation, auto-restart et propriétaires uniques

Chaque tâche vitale appartient à un seul propriétaire sans duplication :

- **Services persistants `n3` (`infra/systemd/*.service`)** : `shenron.service` (API Rust + MCP), `shenron-bot.service` (Discord Gateway), `shenron-n3-tunnel.service` (Cloudflare Tunnel) et `fluxdown.service` (téléchargement loopback) utilisent tous `Restart=always`, `RestartSec=5` et `StartLimitIntervalSec=0`.
- **Timers `n3` (`infra/systemd/*.timer`)** :
  - `shenron-pull.timer` (chaque minute) : tire les releases R2 publiées par CI.
  - `shenron-tv-sources-refresh.timer` (toutes les 30 min, `Persistent=true`, `Restart=on-failure`) : vérifie les sources vidéo TV, puis revalide `POST /api/admin/tv-sync` et précharge `POST /api/v1/crawl/enrich`.
  - `shenron-postgres-backup.timer` (quotidien) : sauvegarde PostgreSQL (`shenron ops backup-pg`).
- **Workflows planifiés GitHub Actions (`.github/workflows/`)** : `auto-audit.yml` (`0 4 * * *`), `wiki-sources-sync.yml` (`15 4 * * *`, synchronise Crunchyroll, streams, crawl/VFS/RAG puis déclenche `/api/admin/tv-sync`), `secrets-sync.yml` (`17 5 * * *`), `manga-factory.yml` & `ops-verify.yml` (`0 */6 * * *`), `bun-canary-watch.yml` (`0 7 * * *`), `update-deps.yml` (lundi `0 6 * * 1`), `codeql.yml` (mardi `0 7 * * 2`).
- **Cloudflare Workers** : `shenron-site`, `shenron-docs` et `shenron-cdn` servent l'edge SSR, la documentation MDX et le CDN R2 sans dépendance SSH.
