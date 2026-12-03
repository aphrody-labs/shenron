# @aphrody/shenron-ui

Couche UI actuelle: système de design Dragon Ball, composants du site, lecteurs, primitives d'admin, éditeur Koharu. `gpui-kit` (ADR 0008) la remplace.

## Commandes

```sh
bun run --filter @aphrody/shenron-ui test
bun run --filter @aphrody/shenron-ui lint
bun run --filter @aphrody/shenron-ui typecheck
```

Les tests utilisent `bun test`. Lancer `test` avant tout commit qui touche ce dossier.

## Règles du dossier

- Une seule trousse de primitives : `src/components/<nom-en-kebab-case>.tsx`, importée par `@aphrody/shenron-ui/<nom>`. Un composant n’existe qu’une fois dans `src/`; les surfaces `toriyama` et `planche` passent par `SurfaceScope`.
- `src/tokens.ts` se régénère avec `bun run --filter @aphrody/shenron-ui tokens`; `tokens:check` détecte l'écart.

Règles générales: `AGENTS.md` à la racine.
