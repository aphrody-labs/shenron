# Shenron

Plateforme unifiée Rust/WASM + Bun derrière `dragonballfr.com` : portail web (`apps/site`), bot Discord.js v14 (`apps/bot`), backend HTTP/API/MCP/WASM (`crates/*`), et CDN edge Cloudflare R2 + Workers (`.cloudflare/`).

[![license](https://img.shields.io/github/license/aphrody-labs/shenron)](LICENSE)

## Architecture 3 conteneurs + Cloudflare + Workflow unique

Toute la production repose sur **3 conteneurs OCI immuables** publiés sur **GitHub Packages (GHCR)** et **Cloudflare R2 + Workers**, orchestrés par **un seul workflow GitHub Actions reproductible** ([.github/workflows/shenron-ship.yml](.github/workflows/shenron-ship.yml)) — **zéro build manuel, zéro déploiement SSH ad-hoc**.

| Composant                          | Artefact / Paquet                                                                                                                     | Rôle                                                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Conteneur 1 — Site**             | `ghcr.io/aphrody-labs/shenron-site@sha256:...`                                                                                        | Interface web Bun canary Next.js standalone (`apps/site`, port `3001`, auth locale Better Auth)                                                                      |
| **Conteneur 2 — Bot**              | `ghcr.io/aphrody-labs/shenron-bot@sha256:...`                                                                                         | Bot Discord.js v14 Gateway (`apps/bot`, Redis 8 + PostgreSQL)                                                                                                        |
| **Conteneur 3 — WASM / API / MCP** | `ghcr.io/aphrody-labs/shenron-wasm@sha256:...`                                                                                        | Backend Rust unifié (`shenron serve`: API v1/public, serveur MCP Streamable HTTP `/mcp`, proxy média, modules WASM `shenron-re`, port `3000`)                        |
| **Edge & Assets — Cloudflare**     | Worker `shenron-cdn` + bucket R2 `shenron-cdn`                                                                                        | Diffusion immuable `cdn.dragonballfr.com`, cache edge, manifestes R2 ([.cloudflare/wrangler.jsonc](.cloudflare/wrangler.jsonc))                                      |
| **Cluster Sync**                   | [infra/containers/compose.yaml](infra/containers/compose.yaml) + [infra/containers/cluster-sync.ts](infra/containers/cluster-sync.ts) | Pré-téléchargement par digest `@sha256`, bascule zéro-downtime avec healthchecks, purge optionnelle des anciennes unités systemd (`--purge-legacy`), validation Hurl |

## Pipeline unique reproductible (GitHub Actions)

Un push sur `main` ou un tag `v*` déclenche [.github/workflows/shenron-ship.yml](.github/workflows/shenron-ship.yml) :

1. **Verify** : parité i18n (`fr`/`en`/`ja`), manifeste `infra/environment.json`, tests + typecheck Cloudflare (`just cf-check`).
2. **GitHub Packages (GHCR)** : build et push des 3 images OCI (`Containerfile.{site,bot,wasm}`) avec SBOM et attestation de provenance (`actions/attest-build-provenance`).
3. **Cloudflare R2 & Workers** : déploiement du Worker `shenron-cdn` (`.cloudflare/cli/deploy-worker.ts --apply`) en préservant les bindings R2.
4. **GitHub Tag & Release** : génération de `release-manifest.json` (digests `@sha256` exacts des 3 images + révision Cloudflare) et `SHA256SUMS.txt` attachés à la Release GitHub `v*`.
5. **Cluster Sync** : déploiement déclaratif sur `prd` sous verrou `/var/lock/shenron-deploy.lock`, attente des healthchecks (`:3000/api/health`, `:3001/api/auth/get-session`, `:3000/api/public/leaderboard`), puis validation complète par [infra/hurl/shenron-health.hurl](infra/hurl/shenron-health.hurl).

## MCP, Skills & Automatisation

- **Serveur MCP** : exposé sur `https://dragonballfr.com/mcp` (`/.well-known/mcp.json`, outil `shenron-mcp` dans `shenron-wasm`) + outils locaux `shenron_ops`, `shenron_pg`, `shenron_redis`, `shenron_cf`, `shenron_s3`.
- **Pre-commit natif Bun** : `just hooks-install` active [.githooks/pre-commit](.githooks/pre-commit) (`gitleaks` + `bun fmt --check --staged` + parité i18n).
- **Audits & Triage GitHub** : [.github/workflows/auto-audit.yml](.github/workflows/auto-audit.yml) (audit quotidien → Issue dédupliquée), [.github/workflows/triage-and-automerge.yml](.github/workflows/triage-and-automerge.yml), [.github/renovate.json](.github/renovate.json).
- **Contrats & Skills** : [AGENTS.md](AGENTS.md), [infra/README.md](infra/README.md), [.agents/skills/shenron-cluster-sync/SKILL.md](.agents/skills/shenron-cluster-sync/SKILL.md).

## CLI `shenron` & Déploiement

Le binaire Rust unifié `shenron` (`crates/shenron-cli`) pilote le serveur (`shenron serve`), le serveur MCP (`shenron mcp`) et les déploiements Cloudflare Workers + `n3` (`shenron deploy`).

- **Installation locale** : `cargo build -p shenron-cli && install -Dm755 target/debug/shenron ~/.local/bin/shenron` (ou `--release`).
- **Installation sur `n3`** : `/usr/local/bin/shenron -> /opt/shenron/current/shenron` (géré par `shenron.service`).

```sh
shenron deploy check                                       # Vérifie infra/environment.json & unités systemd
shenron deploy cloudflare --target site --verify --apply   # Déploie shenron-site (Cloudflare Workers) + Hurl
shenron deploy cloudflare --target all --verify --apply    # Déploie shenron-site + shenron-cdn
shenron deploy bot --apply                                 # Déploie apps/bot sur n3 (shenron-bot.service)
just install                                               # Dépendances Bun canary
just hooks-install                                         # Active .githooks (gitleaks + bun fmt --staged)
just ci                                                    # Drift, typecheck, lint, tests
```

## Licence

Apache-2.0, voir [LICENSE](LICENSE).
