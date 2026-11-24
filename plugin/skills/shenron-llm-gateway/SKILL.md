---
name: shenron-llm-gateway
description: "Accès ultra-rapide et sans cérémonie d'authentification (loopback) à PostgreSQL, Redis 8, HTTP/2 Proxy et toute l'API serveur Shenron avec exactement le même scope que le serveur."
---

# Shenron LLM Data & Server Gateway

Le binaire unifié Rust `shenron` expose une passerelle dédiée aux LLMs sur la boucle locale (`127.0.0.1:5091` via `shenron llm-gateway`, et également montée sur `shenron dashboard` `127.0.0.1:5090`), avec **zéro cérémonie d'authentification sur loopback** et **exactement le même scope que le serveur** (`DATABASE_URL`, `REDIS_URL`, `SHENRON_BOT_API_TOKEN`, pool HTTP/2 `reqwest`, routeur `shenron-api` en mémoire sans saut réseau).

> Sécurité : cette passerelle n'est **jamais** montée sur `shenron serve --public`. Toute liaison hors loopback exige `--token` (`SHENRON_LLM_GATEWAY_TOKEN`).

## Endpoints (`/api/llm/*`)

| Méthode & route | Rôle | Exemple de corps JSON |
| --- | --- | --- |
| `GET /api/llm/status` | Santé DB/Redis/API + carte complète des endpoints | — |
| `GET /api/llm/schema` | Catalogue PostgreSQL (`bot.*`, `public.*`, colonnes, types, estimation lignes) + toutes les routes serveur en 1 appel | — |
| `GET /api/llm/env` | Audit complet des variables d'environnement, résolution d'alias et conflits (zéro secret exposé) | — |
| `GET /api/llm/providers` | Matrice unifiée de tous les providers (PG, Redis, Cloudflare API/Access, S3/R2/Garage, Games CDN, Steam, AI, Discord/Crunchyroll OAuth ; `?probe=1` pour sonde réseau réelle) | — |
| `POST /api/llm/pg` | Requête PostgreSQL typée (JSON natif via `row_to_json`, paramètres `$1..$n`, `readOnly`, `maxRows`) | `{"sql":"SELECT slug, title FROM bot.db_series LIMIT 10","readOnly":true}` |
| `POST /api/llm/pg/batch` | Lot multi-requêtes dans une transaction atomique (`BEGIN`/`COMMIT`/`ROLLBACK`) | `{"transaction":true,"statements":[{"sql":"SELECT 1"}]}` |
| `POST /api/llm/redis` | Commande ou pipeline Redis 8 natif (repli transparent `MemoryCache` hors ligne) | `{"pipeline":[["GET","k1"],["KEYS","shenron:*"]]}` |
| `POST /api/llm/proxy` | Proxy HTTP/2 mutualisé avec décodage JSON/texte/base64 | `{"method":"GET","url":"https://api.dragonballfr.com/api/v1/health"}` |
| `POST /api/llm/cf` | Client Cloudflare API v4 natif avec le token et les identifiants `{account_id}` / `{zone_id}` du serveur (`shenron_cf`) | `{"method":"GET","path":"/accounts/{account_id}/r2/buckets"}` |
| `POST /api/llm/s3` | Client S3 / Cloudflare R2 / Garage signé en AWS SigV4 pur Rust (`list`, `head`, `get`, `put`, `delete`, outil `shenron_s3`) | `{"op":"list","prefix":"frames/","maxKeys":20}` |
| `POST /api/llm/api` | Appel in-process zéro-saut (unitaire ou batch concurrent) vers n'importe quelle route serveur (`/api/v1/*`, `/api/v1/admin/*`, `/api/public/*`, `/api/local/*`, `/api/internal/bot/*` auto-authentifié au scope serveur) | `{"requests":[{"method":"GET","path":"/api/v1/series"},{"method":"GET","path":"/api/v1/providers/status"}]}` |
| `ANY /api/llm/server/{*path}` | Relais transparent direct vers le routeur serveur interne avec scope complet | `GET /api/llm/server/api/v1/series` |
