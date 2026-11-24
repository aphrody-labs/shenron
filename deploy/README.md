# deploy — Infrastructure unifiée native (sans Docker)

Toute l'infrastructure Shenron est dédupliquée autour de binaires natifs (Rust + Bun canary) supervisés par `systemd`, du proxy inverse Pingora (`shenron edge`), de Garage S3 et des migrations SQL.

## Inventaire unique

- `systemd/`: **toutes** les unités systemd durcies en un seul endroit :
  - `shenron.service` : binaire unique auto-hébergeable (`shenron serve --listen ... --public` : API + MCP + proxy Pingora optionnel) ;
  - `shenron-edge.service` : proxy inverse Pingora TLS/ACME/cache (`shenron edge --config /etc/shenron-edge/edge.toml`) ;
  - `shenron-api.service` : écoute API Rust dédiée (`shenron api --listen 127.0.0.1:3010`) ;
  - `shenron-server.service` / `shenron-bot.service` : unités Bun de transition ;
  - `shenron-postgres-backup.{service,timer}`, `shenron-nightly-sync.{service,timer}`, `shenron-auto-indexer.service`, `shenron-deployd.service.in`.
- `edge/`: configuration Pingora de production (`prd.toml`) et modèle `fr2.example.toml`.
- `garage/`: origine CDN S3 auto-hébergée (`cdn-origin.ts`, `cluster.toml`, `garage.service`).
- `cloudflare/`: Worker CDN public (`cdn-worker.ts`, `wrangler.jsonc`) et outils CLI de publication R2.
- `zellij/shenron.kdl`: espace de travail Zellij (`just zellij`) combinant `shenron serve`, `shenron edge --check` et sondes `xh` (`just probe`).
- `sql/`: migrations SQL versionnées et leurs scripts de retour arrière.
- `nginx/`: vhosts de transition pendant la bascule complète vers `shenron edge` (Pingora).
- `privoxy/`: proxy média local.
- `environment.json`: manifeste déclaratif unique de la triade (`fr1`/`vps`, `fr2`/`cdn`, `prd`), vérifié en **full Rust** par `shenron deploy check` et `shenron deploy plan` (`crates/shenron-cli/src/deploy_cmd.rs`). Zéro script Bash, PowerShell ou JS/TS pour l'infrastructure et le déploiement.

## Hôtes

| Hôte | Rôle |
| --- | --- |
| `fr1` | Builds Rust/Bun, CI, travaux lourds (`/srv/xbuild/src`) |
| `fr2` | Prévisualisations, tests, edge Pingora & Garage S3 |
| `prd` | Production (`dragonballfr.com`, `tv.dragonballfr.com`), partagée avec `rosegriffon` via `/run/lock/shenron-deploy.lock` |

Procédure complète et coordination : [`docs/operations/deploy.md`](../docs/operations/deploy.md) et [`docs/development/rust.md`](../docs/development/rust.md).
