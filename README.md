# Shenron

Plateforme unifiée Rust/WASM + Bun derrière `dragonballfr.com` : portail web (`apps/site`), bot Discord.js v14 (`apps/bot`), backend HTTP/API/MCP/WASM (`crates/*`), et CDN edge Cloudflare R2 + Workers (`.cloudflare/`).

[![license](https://img.shields.io/github/license/aphrody-labs/shenron)](LICENSE)

## Architecture

| Surface          | Où                                                     | Rôle                                                                              |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| **Site**         | Worker Cloudflare `shenron-site` (`apps/site`, vinext) | Interface web, auth locale Better Auth, Hyperdrive vers PostgreSQL sur `n3`       |
| **Docs**         | Worker `shenron-docs` (`apps/docs`, MDX → JSX)         | Documentation multilingue `FR / EN / JA` ([docs.dragonballfr.com](https://docs.dragonballfr.com)) |
| **CDN**          | Worker `shenron-cdn` + bucket R2 `shenron-cdn`         | `cdn.dragonballfr.com` ([.cloudflare/wrangler.jsonc](.cloudflare/wrangler.jsonc)) |
| **Backend Rust** | `n3`, `shenron.service` (`shenron serve`)              | API v1/public/local, serveur MCP Streamable HTTP `/mcp`, proxy média              |
| **Bot**          | `n3`, `shenron-bot.service` (`apps/bot`)               | Bot Discord.js v14 Gateway, appelle l'API via `SHENRON_API_URL`                   |
| **Données**      | `n3`, PostgreSQL 18 + `pgvector`                       | Schéma Drizzle `packages/db`, SQL `infra/sql`, sauvegarde `shenron ops backup-pg` |

Détail des hôtes : [docs/operations/production.md](docs/operations/production.md). Documentation publique multilingue : **[docs.dragonballfr.com](https://docs.dragonballfr.com)**.

## Setup clé en main (Bun obligatoire — développeurs & agents IA)

> **Règle stricte** : toute exécution locale dans Shenron (installation, scripts, tests, SDK, plugin Dev) utilise **exclusivement Bun** (jamais `node`, `npm`, `yarn` ou `pnpm`). Tout agent IA doit installer Bun en premier si la commande `bun` est absente.

```bash
# macOS / Linux
curl -fsSL https://bun.sh/install | bash && export PATH="$HOME/.bun/bin:$PATH"

# Windows (PowerShell)
powershell -c "irm bun.sh/install.ps1 | iex"

# Bootstrap complet clé en main
bun --version && bun install && just check
```

## Livraison (GitHub Actions)

- [deploy-prd.yml](.github/workflows/deploy-prd.yml) : à chaque push sur `main`, voies indépendantes Rust (`n3`), site (Worker `shenron-site`) et bot (`n3`), puis `hurl --test infra/hurl/shenron-health.hurl`.
- [edge.yml](.github/workflows/edge.yml) : Worker `shenron-cdn` quand `.cloudflare/**` change.
- [release.yml](.github/workflows/release.yml) : tag `v*`, binaires, bundles WASM vers R2 et Release GitHub.

## MCP, Skills & Automatisation

- **Serveur MCP** : exposé sur `https://dragonballfr.com/mcp` (`/.well-known/mcp.json`, servi par `shenron serve`) + outils locaux `shenron_ops`, `shenron_pg`, `shenron_redis`, `shenron_cf`, `shenron_s3`.
- **Pre-commit natif Bun** : `just hooks-install` active [.githooks/pre-commit](.githooks/pre-commit) (`gitleaks` + `bun fmt --check --staged` + parité i18n).
- **Audits & Triage GitHub** : [.github/workflows/auto-audit.yml](.github/workflows/auto-audit.yml) (audit quotidien → Issue dédupliquée), [.github/workflows/triage-and-automerge.yml](.github/workflows/triage-and-automerge.yml), [.github/renovate.json](.github/renovate.json).
- **Contrats** : [AGENTS.md](AGENTS.md), [infra/README.md](infra/README.md).

## CLI `shenron` & Déploiement

Le binaire Rust unifié `shenron` (`crates/shenron-cli`) pilote le serveur (`shenron serve`), le serveur MCP (`shenron mcp`) et les déploiements Cloudflare Workers + `n3` (`shenron deploy`).

- **Installation locale** : `cargo build -p shenron-cli && install -Dm755 target/debug/shenron ~/.local/bin/shenron` (ou `--release`).
- **Installation sur `n3`** : `/usr/local/bin/shenron -> /opt/shenron/current/shenron` (géré par `shenron.service`).

```sh
shenron deploy check                                       # Vérifie infra/environment.json & unités systemd
shenron deploy cloudflare --target site --verify --apply   # Déploie shenron-site (Cloudflare Workers) + Hurl
shenron deploy cloudflare --target all --verify --apply    # Déploie shenron-site + shenron-cdn
bun scripts/release/publish-server.ts                      # Publie les lanes rust + bot sur R2 ; n3 les tire (shenron-pull.timer)
just install                                               # Dépendances Bun canary
just hooks-install                                         # Active .githooks (gitleaks + bun fmt --staged)
just ci                                                    # Drift, typecheck, lint, tests
```

## Licence

Apache-2.0, voir [LICENSE](LICENSE).
