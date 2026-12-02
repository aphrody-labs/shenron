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
- `shenron deploy bot [--apply]` — compile `apps/bot` via Bun et active `shenron-bot.service` sous `flock` sur `n3`.
- `shenron deploy ship|rollback|status` — activation, retour arrière et statut des services systemd sur `n3`.

## Contenu de `infra/`

- **`infra/cloudflare.json`** : manifeste unique Cloudflare Workers, R2, Hyperdrive, Tunnel et VPS `n3`.
- **`infra/environment.json`** : définition des lanes, toolchains (`bun` canary + Rust) et invariants vérifiés par `shenron deploy check`.
- **`infra/hurl/shenron-health.hurl`** : suite Hurl de vérification live (site, API v1, MCP, TV, CDN R2).
- **`infra/systemd/`** : unités et timers systemd durcis pour `n3` (`shenron.service`, `shenron-bot.service`, `shenron-n3-tunnel.service`, `shenron-postgres-backup.timer`, `shenron-tv-sources-refresh.timer`).
- **`infra/sql/`** : migrations SQL versionnées et rollbacks.
- **`infra/install/install.ps1`** : installateur Windows natif.
