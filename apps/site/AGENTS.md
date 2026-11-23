# apps/site

Commandes et règles du dossier : `README.md`. Règles du dépôt : `AGENTS.md` à la racine.

`apps/site` expose uniquement les ressources statiques (`public/` : polices auto-hébergées `Google Sans Flex`, `JetBrains Mono`, `Newsreader`, `Noto Sans JP`, modules `wasm/`, médias), les catalogues i18n trilingues (`messages/{fr,en,ja}.json`), les migrations SQL canoniques (`src/db/migrations/`) et le manifeste `src/index.ts`.

Le serveur HTTP, l'API et le rendu SSR résident dans `apps/server` (Bun 1.4.5) et `wiki/crates/shenron-site` (Rust Dioxus 0.8 + Axum + Blitz). Ne jamais réintroduire Next.js, de route API ou d'accès base de données directe dans `apps/site`.
