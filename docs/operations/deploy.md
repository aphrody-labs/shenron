# Déploiement

Aucun déploiement ne passe par SSH ni scp. Le poste de travail (ou `deploy-prd.yml` quand GitHub Actions tourne) **publie** sur R2 ; `n3` **tire** la release lui-même.

## 1. Lanes et cibles

| Lane   | Construction                                                                                                           | Cible                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `site` | `shenron deploy cloudflare --target site --apply` (vinext + Hyperdrive)                                                | Worker `shenron-site`                                       |
| `cdn`  | `shenron deploy cloudflare --target cdn --apply`                                                                       | Worker `shenron-cdn` + R2                                   |
| `rust` | `cargo build --release --target x86_64-unknown-linux-gnu` (`RUSTFLAGS=-C target-cpu=x86-64-v3`), `deploy stage-native` | R2 `server/<sha>/rust/` puis `n3` (`shenron.service`, etc.) |
| `bot`  | `bun scripts/build/bot.ts --target linux-x64` + `--smoke`                                                              | R2 `server/<sha>/bot/` puis `n3` (`shenron-bot.service`)    |

## 2. Publication (`scripts/release/publish-server.ts`)

```sh
just publish-server                                   # --dry-run : prépare, hache, lit server/latest.json, n'envoie rien
bun scripts/release/publish-server.ts                 # construit rust + bot, envoie, écrit server/latest.json
bun scripts/release/publish-server.ts --lanes bot     # une seule lane ; l'autre garde son entrée précédente
bun scripts/release/publish-server.ts --skip-build    # réutilise target/ et dist/ (CI)
```

- Chaque fichier est haché (`Bun.CryptoHasher` sha256) puis envoyé par `Bun.S3Client` sous `server/<sha>/<lane>/<chemin>` ; `server/latest.json` (`{ sha, lanes, files: [{ lane, path, key, sha256, size, mode }] }`) est écrit **en dernier** et relu juste avant pour ne pas perdre une lane publiée entre-temps.
- La lane `rust` embarque aussi `shenron-pull` (le tireur compilé par `bun build --compile`) et `infra/systemd/*`.
- Identifiants : `SHENRON_S3_*`, sinon un identifiant R2 temporaire (1 h) limité au préfixe `server/`, émis sous `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` (`scripts/release/s3.ts`, `.cloudflare/cli/s3-profile.ts`). Le préfixe `server/` n'est jamais servi par le Worker CDN.
- Refus si des fichiers suivis ne sont pas commités (`--allow-dirty` pour forcer) : le sha publié doit décrire le contenu.

## 3. Activation sur `n3` (`shenron-pull.timer`)

`shenron-pull.service` (root, chaque minute) exécute `/opt/shenron/current/shenron-pull` sous `/run/lock/shenron-deploy.lock` :

1. lit `server/latest.json` ; une lane dont le sha égale `lanes/<lane>/current` est ignorée ;
2. télécharge dans `/opt/shenron/lanes/<lane>/<sha>.partial`, vérifie chaque sha256 et taille, renomme en `<sha>` ;
3. `current` devient `previous`, `current` pointe sur la nouvelle release, les liens composites `/opt/shenron/current/*` sont refaits ;
4. installe les unités de la lane (`shenron*.service`, `shenron-postgres-backup.timer`, `shenron-pull.*` ou `shenron-bot.service`), `daemon-reload`, redémarrage ;
5. santé locale : `http://127.0.0.1:3000/api/v1/health` et `/api/local/health` (rust, 20 s) ou `systemctl is-active shenron-bot` (bot, 15 s) ;
6. échec : retour à `previous`, redémarrage, sha noté dans `lanes/<lane>/failed` (pas de nouvelle tentative de ce sha).

Identifiants côté `n3` : `/etc/shenron/pull.env` (`SHENRON_S3_*` en lecture seule) ou, à défaut, le jeton API déjà présent (`/etc/shenron/cloudflare/api-token`, `CLOUDFLARE_MANIFEST` de `s3-renew.env`) qui émet un identifiant temporaire en lecture seule sur `server/`, mis en cache dans `/run/shenron-pull/s3.json`.

## 4. Vérification

```sh
just deploy-check                              # infra/environment.json, unités requises (dont shenron-pull.*)
hurl --test infra/hurl/shenron-health.hurl     # contrats live
journalctl -u shenron-pull.service             # sur n3 : activations, retours arrière
```
