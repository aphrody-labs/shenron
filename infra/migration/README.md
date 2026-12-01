# Scripts de migration vers Cloudflare (ADR 0013)

Scripts à usage unique de la bascule décrite dans
[`docs/operations/migration-cloudflare-n3.md`](../../docs/operations/migration-cloudflare-n3.md).
Ils ne font pas partie du chemin de déploiement courant (`shenron deploy`, pur Rust) et seront
retirés une fois `n1` et `n2` arrêtés.

| Script             | Hôte  | Rôle                                                                         |
| ------------------ | ----- | ---------------------------------------------------------------------------- |
| `n3-pg-setup.sh`   | `n3`  | Crée le rôle et la base `shenron_site` à partir de `/etc/shenron/server.env` |
| `n3-pg-restore.sh` | `n3`  | Tire le vidage de `n2` par le maillage et le restaure                        |
| `n3-pg-tls.sh`     | `n3`  | Active TLS, `scram-sha-256` et l'écoute `localhost`                          |
| `n3-data-sync.sh`  | `n3`  | Transfère `/var/lib/shenron` depuis `n2` (débit plafonné)                    |
| `cf-tunnel-n3.sh`  | poste | Crée le tunnel `shenron-n3`, son ingress TCP et l'entrée DNS                 |

Aucun script ne contient de secret : les identifiants sont lus sur l'hôte
(`/etc/shenron/*.env`) ou dans l'environnement (`CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`).
