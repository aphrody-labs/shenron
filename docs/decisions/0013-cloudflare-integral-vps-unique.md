# ADR 0013 : Cloudflare intégral, VPS unique n3 (6 cœurs OVH), arrêt de n1 et n2

- **Statut** : Appliqué (bascule complète vers Cloudflare + `n3` le 2026-12-01 ; `n1` et `n2` résiliés)
- **Date** : 2026-12-01
- **Décideurs** : aphrody-dev
- **Remplace en partie** : ADR 0012 (le bord Rust `shenron-edge` et nginx disparaissent au lieu d'être unifiés), ADR 0010 (la triade `n1` / `n2` / `n3` est ramenée à un hôte unique)

## Contexte

La triade d'hôtes est vendue pour supprimer la dépense d'infrastructure :

| Hôte                   | Cœurs | RAM    | Fournisseur | Rôle actuel                                                            | Décision                  |
| ---------------------- | ----- | ------ | ----------- | ---------------------------------------------------------------------- | ------------------------- |
| `n1` (`51.77.147.152`) | 12    | 45 Gio | OVH         | Build hub, CI auto-hébergée, mesh                                      | **Vendu**                 |
| `n2` (`72.60.186.43`)  | 8     | 31 Gio | Hostinger   | Origine de production (PostgreSQL, API Rust, site Next.js, bot, nginx) | **Vendu**                 |
| `n3` (`51.255.162.6`)  | 6     | 11 Gio | OVH         | Bord, aperçus, Garage S3                                               | **Conservé, hôte unique** |

Toute la production tient aujourd'hui sur `n2` : PostgreSQL 18 (2,2 Gio), `/var/lib/shenron/data` (25 Gio), `shenron.service` (API Rust), `shenron-site.service` (Next.js), `shenron-bot.service` (passerelle Discord), nginx et `cloudflared`. La vente de `n2` impose de déplacer cet ensemble avant coupure.

## Décision

### 1. Partage des responsabilités

Ce qui ne peut **physiquement pas** s'exécuter dans un Worker reste sur le VPS conservé ; tout le reste part sur Cloudflare.

| Charge                                     | Destination                              | Raison                                                                            |
| ------------------------------------------ | ---------------------------------------- | --------------------------------------------------------------------------------- |
| PostgreSQL 18 (`shenron_site`)             | **n3**                                   | Base relationnelle persistante, `pgvector`, 2,2 Gio                               |
| Bot Discord (`apps/bot`)                   | **n3**                                   | Connexion WebSocket permanente à la passerelle Discord, impossible dans un Worker |
| Données (`/var/lib/shenron/data`, 25 Gio)  | **n3** (source) + **R2** (diffusion)     | Corpus de travail des pipelines OCR / RAG / médias                                |
| Pipelines natifs (ONNX, FFmpeg, GPU, `uv`) | **n3**                                   | Dépendances natives hors du bac à sable Workers                                   |
| Site public `apps/site` (Next.js 16)       | **Cloudflare Workers** (vinext)          | 93 % compatible, mesuré par `vinext check`                                        |
| API HTTP publique, routes `/api/*`         | **Cloudflare Workers**                   | Lecture PostgreSQL par Hyperdrive                                                 |
| CDN, images, médias statiques              | **Cloudflare R2 + Worker `shenron-cdn`** | Déjà en place                                                                     |
| Build et publication                       | **GitHub Actions**                       | Remplace le build hub `n1`                                                        |
| TLS, DNS, cache, WAF                       | **Cloudflare**                           | Remplace nginx et `shenron-edge`                                                  |

### 2. Chemin d'accès à la base depuis Cloudflare

Aucun port n'est ouvert sur l'interface publique de `n3`. Le chemin est :

```
Worker  ->  Hyperdrive  ->  Cloudflare Access (jeton de service)  ->  Cloudflare Tunnel  ->  127.0.0.1:5432 (n3)
```

- `postgresql.service` écoute sur `localhost` uniquement, TLS activé (`ssl = on`), `scram-sha-256` exigé sur TCP.
- `shenron-n3-tunnel.service` (`cloudflared`) publie `db.dragonballfr.com` en `tcp://127.0.0.1:5432`.
- L'application Access `Shenron n3 PostgreSQL (Hyperdrive origin)` n'accepte qu'une règle `non_identity` portant le jeton de service `hyperdrive-shenron-n3` ; tous les fournisseurs d'identité sont retirés et la durée de session est nulle.
- La configuration Hyperdrive `shenron-n3-postgres` (`588492aed0e64580ae827b9e60a45b1b`) porte `sslmode = require` et un cache de 60 s.

### 3. Abandons

- `shenron-edge` (Pingora) et nginx : Cloudflare assure le TLS, le routage de sous-domaines et le cache.
- `n1` comme hub de build : les images et artefacts sont produits par GitHub Actions.
- Valkey / Redis en production : le cache applicatif passe par Workers Cache et le repli `MemoryCache` déjà présent.
- Le tunnel historique `shenron` (hébergé par `n2`) est remplacé par `shenron-n3`.

## Conséquences

- Une seule facture d'infrastructure subsiste (VPS OVH 6 cœurs) ; Cloudflare couvre le calcul web, le stockage objet et le réseau.
- `n3` perd sa marge de calcul : aucun build lourd (`cargo build --release`, `next build`) ne doit plus s'y exécuter. Les builds passent par GitHub Actions.
- L'API Rust `shenron-api` cesse d'être l'origine HTTP publique ; ses routes de lecture sont reprises par les gestionnaires de routes du Worker de site, qui lisent PostgreSQL via Hyperdrive.
- Rose Griffon partage `n2` (base `rg`, 381 Mio, unités `rg-*`). Sa migration appartient à son agent : ce dépôt ne touche pas ses services. Coordination par ce tableau et `AGENTS.md`.

## Vérification

Chaque étape est prouvée par une commande réelle, consignée dans `docs/operations/migration-cloudflare-n3.md`.
