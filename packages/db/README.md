# @aphrody/shenron-db

PostgreSQL partagé de Shenron: schéma Drizzle et driver natif Bun.SQL pour le site, le bot, les scripts et l'API.

## Commandes

```sh
bun run --filter @aphrody/shenron-db test
bun run --filter @aphrody/shenron-db lint
bun run --filter @aphrody/shenron-db typecheck
```

Les tests utilisent `bun test`. Lancer `test` avant tout commit qui touche ce dossier.

## Règles du dossier

- Toute migration passe d'abord par un dry-run. `audit:migrations` et `audit:schema` restent verts.

Règles générales: `AGENTS.md` à la racine.
