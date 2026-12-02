# ADR 0010 : Backend unique, Dioxus 0.8 (`0.8.0-alpha.3` + Blitz `2026.11.0`) Fullstack SSR sur Axum, purge de Docker et de Next.js

- **Statut** : Accepté
- **Date** : 2026-11-23
- **Décideurs** : aphrody-dev
- **Pilier(s) concerné(s)** : apps, packages, crates (`aphrody-labs/wiki`), deploy, CI, hôtes `prd`, `fr1`, `fr2`
- **Remplace / Tranche** : résout formellement la contradiction entre l’ADR 0008 (`gpui-kit`) et l’ADR 0009 (étape 7, Leptos), et met fin à l’exploitation Docker / Compose ainsi qu’à Next.js.

## Contexte

Deux décisions précédentes laissaient une ambiguïté bloquante sur le rendu du site public `dragonballfr.com` et prolongeaient une dette d’exploitation devenue coûteuse :

1. **Contradiction ADR 0008 / ADR 0009** : l’ADR 0008 retenait `gpui-kit` pour toutes les surfaces bureau et web, tandis que l’ADR 0009 mentionnait encore Leptos à l’étape 7 pour le site public. Un rendu purement canevas GPU ne produit pas le HTML sémantique W3C indispensable à l’indexation SEO, au partage Open Graph et aux lecteurs d’écran (ARIA / DOM réel).
2. **Duplication des chemins d’accès aux données** : la frontière entre l’interface web, le bot Discord et l’accès PostgreSQL restait poreuse, ce qui multipliait les pilotes SQL, les caches externes et les chemins de logique métier.
3. **Coût de Docker et Next.js** : les builds d’images Docker sur `fr1` dépassaient 39 minutes sous charge, dupliquaient les couches système, empilaient des fichiers Compose et des unités systemd enveloppant `docker compose`, tout en maintenant Next.js et Redis en production sur `prd`.

## Décision

### 1. Séparation stricte des surfaces d’interface (résolution ADR 0008 vs ADR 0009)

- **Site public web (`crates/shenron-site` dans `aphrody-labs/wiki`)** : **Dioxus 0.8 (`0.8.0-alpha.3` + Blitz `2026.11.0`) Fullstack SSR** monté sur **Axum** via `DioxusRouterExt`. Chaque page publique est rendue côté serveur en HTML5 W3C valide avec un DOM réel, des repères sémantiques (`header`, `nav`, `main`, `article`), des attributs ARIA complets et des métadonnées SEO natives.
- **Surfaces applicatives GPU (`shenron-desktop`, `shenron-studio`, `koharu-app`, `shenron-admin-ui`)** : **`gpui-kit` / Blitz** pour les applications de bureau et les ateliers visuels à haute fréquence d’images (édition manga Koharu, administration, lecteurs avancés).
- **Retrait de Leptos et de Next.js** : Leptos est définitivement écarté ; Next.js est retiré au fil de la bascule de chaque route publique vers le rendu serveur Bun puis Dioxus 0.8 (`0.8.0-alpha.3` + Blitz `2026.11.0`) sur Axum.

### 2. Backend unique et frontière API stricte

- **Backend de transition unique (Bun 1.4.5)** : `apps/server` repose sur `Bun.serve`, `Bun.SQL`, Drizzle et des schémas Zod générant un contrat OpenAPI 3.1. Il porte l’API HTTP, l’authentification, les accès PostgreSQL et le rendu serveur de transition avec **Redis 8 natif** via `REDIS_URL` (`Bun.RedisClient` dans `@aphrody/shenron-db/redis`) et repli transparent vers `MemoryCache` (LRU 10 000 entrées en mémoire bornée) lorsque `REDIS_URL` est absent ou indisponible.
- **Cible Rust (`shenron-api`)** : le binaire Rust Axum (`shenron-api`) reprend progressivement les routes d’API et le rendu Dioxus 0.8 (`0.8.0-alpha.3` + Blitz `2026.11.0`) Fullstack SSR derrière `shenron-edge`.
- **Zéro HTTP / zéro SQL dans le frontal et le bot** :
  - le frontal web consomme uniquement l’API HTTP documentée (`SHENRON_API_URL`), sans aucun accès direct à PostgreSQL ni logique serveur embarquée ;
  - le bot Discord (`apps/bot`, puis `crates/shenron-bot`) est un client pur de la passerelle Discord (Gateway) qui appelle exclusivement `SHENRON_API_URL`, sans serveur HTTP interne ni connexion SQL directe.

### 3. Purge intégrale de Docker et passage aux unités systemd natives

- **Suppression de tous les artefacts Docker** : suppression des `Dockerfile*`, `.dockerignore`, `docker-bake.hcl`, du dossier `deploy/docker/`, des fichiers Compose dans `deploy/prod/` ainsi que des scripts et recettes `just` de construction ou d’envoi d’images.
- **Exécution native sous systemd sur `prd`** :
  - `deploy/systemd/shenron-server.service` : binaire natif Bun 1.4.5 (`/opt/shenron/current/shenron-server serve --host 127.0.0.1 --port 3000`), utilisateur dédié `shenron` (`DynamicUser=no`), `ProtectSystem=strict`, `ReadWritePaths=/var/lib/shenron /var/log/shenron`, `MemoryMax=2G`, `CPUQuota=200%`, `EnvironmentFile=/etc/shenron/server.env` ;
  - `deploy/systemd/shenron-bot.service` : client Gateway Discord (`/opt/shenron/current/shenron-bot`), `ProtectSystem=strict`, `MemoryMax=512M`, `EnvironmentFile=/etc/shenron/bot.env` ;
  - `deploy/systemd/shenron-api.service` : service Rust Axum + Dioxus 0.8 (`0.8.0-alpha.3` + Blitz `2026.11.0`) Fullstack SSR (`MemoryDenyWriteExecute=yes`, `ProtectSystem=strict`) ;
  - `deploy/systemd/shenron-postgres-backup.service` et `.timer` : sauvegarde quotidienne `pg_dump` de la base native PostgreSQL dans `/var/backups/shenron`.
- **Bascule outillée et réversible** : `scripts/ops/cutover-systemd-prd.ts` (`--dry-run`, `--apply`, `--rollback`) acquiert systématiquement le verrou `/run/lock/shenron-deploy.lock` (`flock`), exporte `shenron_site` depuis le conteneur PostgreSQL avant bascule, valide PostgreSQL natif et les unités systemd, contrôle la santé HTTP sur `127.0.0.1:3000/api/local/health`, puis arrête exclusivement les conteneurs Shenron sans jamais toucher aux services `rosegriffon`.

## Tableau récapitulatif des composants

| Domaine                         | Transition Bun 1.4.5                                                                                          | Cible Rust (`aphrody-labs/wiki`)                                                                                  | Retiré                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Site public (HTML / SEO / ARIA) | `apps/server` (Bun SSR)                                                                                       | `crates/shenron-site` (Dioxus 0.8 (`0.8.0-alpha.3` + Blitz `2026.11.0`) Fullstack SSR sur Axum `DioxusRouterExt`) | Next.js, Leptos                                       |
| Surfaces bureau et ateliers GPU | —                                                                                                             | `gpui-kit` / Blitz (`shenron-desktop`, `shenron-studio`, `koharu-app`, `shenron-admin-ui`)                        | Tauri, CEF                                            |
| API et accès base de données    | `apps/server` (`Bun.serve` + `Bun.SQL` + Drizzle + Zod/OpenAPI 3.1)                                           | `shenron-api` (Axum + SQLx)                                                                                       | Accès DB direct dans le site ou le bot, `postgres-js` |
| Bot Discord                     | `apps/bot` (client Gateway pur vers `SHENRON_API_URL`)                                                        | `crates/shenron-bot` (Twilight vers `SHENRON_API_URL`)                                                            | Serveur HTTP et SQL embarqués dans le bot             |
| Données et cache                | PostgreSQL natif sous systemd + Redis 8 natif (`REDIS_URL` / `Bun.RedisClient`) + repli `MemoryCache` LRU 10k | PostgreSQL natif + Redis 8 / `moka`                                                                               | PostgreSQL et Redis en conteneur Docker               |
| Déploiement et supervision      | Binaires natifs `/opt/shenron/releases/<sha>` + lien `current` + unités systemd                               | `shenron-deployd` (manifestes signés ed25519) + unités systemd                                                    | Docker, Docker Compose, BuildKit, `docker-bake.hcl`   |

## Options considérées

| Option                                                                                                                                                     | Avantages                                                                                                                         | Inconvénients                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Dioxus 0.8 (`0.8.0-alpha.3` + Blitz `2026.11.0`) Fullstack SSR (web public) + `gpui-kit` / Blitz (surfaces GPU) + backend unique + systemd natif (retenue) | HTML5 W3C et ARIA natifs pour le SEO, performances GPU sur bureau, séparation stricte API/UI, fin des builds Docker de 39 minutes | Maintien de deux bibliothèques d’interface distinctes selon la nature de la surface (HTML public vs rendu GPU)   |
| Tout en `gpui-kit` WebGPU pour le site public                                                                                                              | Un seul moteur d’interface                                                                                                        | Absence de DOM HTML natif, SEO dégradé, incompatibilité avec les lecteurs d’écran et les navigateurs sans WebGPU |
| Conserver Leptos pour le site public                                                                                                                       | Rendu HTML SSR en Rust                                                                                                            | Contredit l’écosystème Dioxus déjà maîtrisé et réintroduit une troisième famille d’interface                     |
| Conserver Docker sur `prd`                                                                                                                                 | Isolation par conteneur déjà connue                                                                                               | Builds longs sur `fr1`, couche réseau/stockage superflue, maintenance Compose en double avec systemd             |

## Conséquences

- **Positives** :
  - résolution définitive du conflit entre l’ADR 0008 et l’ADR 0009 ;
  - contrat clair entre backend unique, frontal sans base de données et bot Discord purement Gateway ;
  - déploiements plus rapides et prévisibles sur `prd` via binaires natifs Bun 1.4.5 et Rust, liens symboliques atomiques et unités systemd durcies ;
  - isolation explicite vis-à-vis du produit voisin `rosegriffon` via `/run/lock/shenron-deploy.lock` et des listes blanches strictes de services.
- **Négatives** :
  - les machines `prd` et `fr1` doivent disposer de PostgreSQL natif, de Bun 1.4.5 épinglé et des répertoires `/opt/shenron`, `/etc/shenron`, `/var/lib/shenron`, `/var/log/shenron` et `/var/backups/shenron` ;
  - pendant la transition, `apps/server` (Bun 1.4.5) cohabite temporairement avec le portage progressif vers `shenron-api` et `crates/shenron-site`.

## Critères de vérification

1. Aucun `Dockerfile*`, fichier Compose ni script d’image Docker ne subsiste dans le dépôt Shenron.
2. Les unités `deploy/systemd/shenron-{server,bot,api}.service` et `shenron-postgres-backup.{service,timer}` sont validées par `bun scripts/deploy/environment.ts --check`.
3. `bun test scripts/deploy scripts/ops/cutover-systemd-prd.test.ts` passe sans échec.
4. Sur `prd`, la bascule via `scripts/ops/cutover-systemd-prd.ts --apply` répond en HTTP 200 sur `http://127.0.0.1:3000/api/local/health` avant l’arrêt des anciens conteneurs Shenron, sans affecter aucune unité `rosegriffon`.
