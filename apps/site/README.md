# @aphrody/shenron-site

Ressources statiques (`public/`), catalogues i18n trilingues (`messages/{fr,en,ja}.json`) et manifeste léger (`src/index.ts`) pour **dragonballfr.com** (ADR 0010).

Next.js a été purgé. Le rendu SSR piloté en temps réel par les frames du CDN et l'API consolidée sont servis par `apps/server` (`Bun.serve` + `Bun.SQL`) et par la cible Rust `wiki/crates/shenron-site` (Dioxus 0.8 + Axum + Blitz).

## Commandes

```sh
bun run --filter @aphrody/shenron-site typecheck
bun run --filter @aphrody/shenron-site lint
bun run --filter @aphrody/shenron-site test
bun run --filter @aphrody/shenron-site fonts:check
```

## Règles du dossier

- Aucune dépendance Next.js, React ou client SQL dans `apps/site`.
- Textes visibles dans `apps/site/messages/{fr,en,ja}.json` et `apps/site/messages/<espace>/{fr,en,ja}.json`, jamais en dur.
- Polices auto-hébergées vérifiées par `bun apps/site/scripts/fonts.ts --check`.
- Migrations SQL canoniques conservées dans `apps/site/src/db/migrations/` (auditées par `@aphrody/shenron-db`).

Règles générales : `AGENTS.md` à la racine.
