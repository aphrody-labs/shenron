# Shenron

Plateforme unifiée Rust + Bun derrière `dragonballfr.com` : backend HTTP/API/MCP/Edge/OCR/RAG/Studio natif en Rust (`crates/*`), interface web pure Bun (`apps/site`, `apps/activity`), bot Discord.js v14 pur (`apps/bot`), et schéma/migrations Drizzle (`packages/db`).

[![license](https://img.shields.io/github/license/aphrody-labs/shenron)](LICENSE)

## Architecture racine

| Chemin | Rôle |
| --- | --- |
| `crates/` | Backend natif Rust complet (`shenron-api`, `shenron-cli`, `shenron-edge`, `shenron-mcp`, `shenron-ocr-core`, `shenron-rag`, `shenron-manga`, `shenron-studio`) |
| `apps/` | Surfaces Bun uniquement : `apps/site` (UI web derrière Rust `shenron serve`), `apps/bot` (bot Discord.js v14), `apps/activity` (Discord Activity) |
| `packages/` | Bibliothèques TypeScript `@aphrody/shenron-*` (dont `packages/db` Drizzle et `packages/engine/unreal`) |
| `data/` | Contenu canonique Dragon Ball (`SHENRON_DATA_DIR`) |
| `deploy/` | Unités systemd durcies, configuration Pingora (`deploy/edge/`), Garage S3 et manifeste déclaratif (`deploy/environment.json`) |
| `config/` | Configuration IA, nommage (`naming.toml`) et règles i18n (`i18n.toml`) |
| `docs/` | ADR (`docs/decisions/`), runbooks (`docs/runbooks/`), design (`docs/design/`) et suivi (`docs/reference/root/`) |
| `scripts/` | Outils de build UI/bot, audits, tests d'intégration et recettes spécialisées (`scripts/ops.just`) |
| `services/` | Services auxiliaires (`services/python-media`) |
| `plugin/` & `templates/` | Artefacts plugin et gabarit `agent-home` |

## Commandes essentielles

```sh
just install        # Installe les dépendances Bun (canal canary officiel)
just ci             # Drift, typecheck, lint, tests packages et scripts
just dev-backend    # Lance le backend Rust sur 127.0.0.1:3000 (proxy UI -> :3001)
just dev-site       # Lance l'UI Bun apps/site sur 127.0.0.1:3001
just dev-bot        # Lance le bot Discord.js v14 en mode watch
just dashboard      # Ouvre le Control Plane isolé (127.0.0.1:5090)
just deploy-check   # Vérification complète Rust de l'infra et des unités systemd
just bump           # Vérification / synchronisation SemVer package.json + Cargo.toml
```

Les builds Rust lourds (`just build-shenron`, `just cargo-test`, `just cargo-lint`) s'exécutent sur `fr1`. Le contrat d'exploitation complet est défini dans [AGENTS.md](AGENTS.md).

## Licence

Apache-2.0, voir [LICENSE](LICENSE).
