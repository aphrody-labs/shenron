# infra — Cloudflare Workers + `n3` systemd (ADR 0013)

Toute l'infrastructure de production Shenron est pilotée par les manifestes déclaratifs `infra/cloudflare.json` et `infra/environment.json`, et exécutée par le binaire unique Rust `shenron` (`crates/shenron-cli/src/deploy_cmd.rs` & `ops_cmd.rs`). Zéro conteneur Docker/OCI, zéro script shell de migration.

## Architecture de production

| Cible        | Rôle                                                                                                                                                             |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Cloudflare` | Site public (`shenron-site` via vinext + Hyperdrive + KV), CDN R2 (`shenron-cdn`), DNS, TLS, WAF, Tunnel `shenron-n3` (`infra/cloudflare.json`)                  |
| `n3` (OVH)   | Hôte unique (`51.255.162.6`, compte OVH `dbfr`) : PostgreSQL 18 + `pgvector`, Rust `shenron.service`, `shenron-bot.service`, `shenron-n3-tunnel.service`, timers |

## Commandes de déploiement (`shenron deploy`)

- `shenron deploy check` — vérifie `infra/environment.json`, les unités systemd, zéro Docker/shell résiduel et la classification Git.
- `shenron deploy plan` — calcule les lanes modifiées (`rust`, `site`, `bot`) entre deux révisions.
- `shenron deploy cloudflare [--target all|site|cdn] [--apply]` — déploie `shenron-site` et `shenron-cdn` depuis `infra/cloudflare.json` et valide avec `hurl --test infra/hurl/shenron-health.hurl`.
- `bun .cloudflare/cli/secrets-sync.ts check|to-cloudflare|to-github` — synchronise les secrets GitHub et Cloudflare Workers déclarés dans `infra/cloudflare.json` (`workers.*.secrets`).
- `n3` n'est jamais joint en SSH : `bun scripts/release/publish-server.ts` publie les lanes `rust` et `bot` sur R2 (`server/<sha>/`, puis `server/latest.json`), et `shenron-pull.timer` sur `n3` (`scripts/release/pull-server.ts`) les active sous `flock`, avec contrôle sha256, santé locale et retour arrière (`docs/operations/deploy.md`).

## Contenu de `infra/`

- **`infra/cloudflare.json`** : manifeste unique Cloudflare Workers, R2, Hyperdrive, Tunnel et VPS `n3`.
- **`infra/environment.json`** : définition des lanes, toolchains (`bun` canary + Rust) et invariants vérifiés par `shenron deploy check`.
- **`infra/hurl/shenron-health.hurl`** : suite Hurl de vérification live (site, API v1, MCP, TV, CDN R2).
- **`infra/systemd/`** : unités et timers systemd durcis pour `n3` (`shenron.service`, `shenron-bot.service`, `shenron-n3-tunnel.service`, `shenron-pull.timer`, `shenron-postgres-backup.timer`, `shenron-tv-sources-refresh.timer`).
- **`infra/sql/`** : migrations SQL versionnées et rollbacks.
- **`infra/install/install.ps1`** : installateur Windows natif.
