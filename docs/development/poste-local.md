# Poste de développement local

Le cluster se limite à `n3`, Cloudflare et ce poste : il n'y a plus d'hôte de build distant ni d'accès SSH. Installation, portes et serveur de dev tournent ici.

| Besoin                                                                               | Commande                                |
| ------------------------------------------------------------------------------------ | --------------------------------------- |
| Serveur de dev du site sur la base de `n3` (Cloudflare Access, rechargement à chaud) | `just ops dev-prod`                     |
| Portes complètes : typecheck, lint, tests                                            | `just check`, `just test`               |
| Lister (ou supprimer) les artefacts régénérables de chaque extraction locale         | `just ops workstation clean [--apply]`  |
| Archiver l'état privé vital (hors Git) vers `SHENRON_VITAL_DIR`                      | `just ops workstation backup [--apply]` |

`scripts/dev/start-prod-dev.ts` lit `DATABASE_URL` (environnement ou `apps/site/.env.local`). Si l'hôte ne répond pas, `scripts/dev/db-access.ts` ouvre `cloudflared access tcp --hostname db.dragonballfr.com` vers `127.0.0.1:15432` (jeton de service via `TUNNEL_SERVICE_TOKEN_ID` / `TUNNEL_SERVICE_TOKEN_SECRET`, sinon connexion Access interactive) et réécrit l'URL en mémoire. Les mêmes accès servent à `scripts/workflow-actions.ts` et à `packages/db/src/stores/cli.ts --apply`.

Sans base de données jointe, les routes de wiki sont très lentes en dev : le serveur de dev ne doit pas pointer vers une base absente.

## Coque native

`shenron-desktop` (`../wiki/crates/shenron-desktop`) assemble en onglets trois espaces GPUI (`koharu-app`, `shenron-studio`, `shenron-admin-ui`) sur `gpui-kit` (`src/main.rs` : 71 lignes ; `shenron-admin-ui/src/view.rs` : 120 lignes ; `shenron-studio/src/lib.rs` : 51 lignes, relevé du 2026-11-21). Le reste de l'interface (site, wiki, TV) n'y est pas : la migration du site suit `docs/plans/base-ui-vers-gpui.md`.
