# Plan d’aplatissement du monorepo Shenron (31 → 10 packages)

Audit généré le 2026-11-22 depuis les imports réels (`rg -l` sur `apps/`, `packages/`, `scripts/`) et aligné sur les conventions Bun natif (`.agents/skills/bun/SKILL.md`), `impeccable` (`apps/site/DESIGN.md`) et `ui-ux-pro-max`.

## 1. État actuel (31 packages dans `packages/*`)

| Package         | Visibilité | Fichiers `src/` | Importeurs | Destination cible                                    |
| --------------- | ---------- | --------------: | ---------: | ---------------------------------------------------- |
| `crunchyroll`   | private    |              18 |          0 | Fusionner dans `packages/media` (`./crunchyroll/*`)  |
| `compression`   | private    |               7 |          1 | Fusionner dans `packages/native` ou `packages/media` |
| `hyperframes`   | private    |               4 |          3 | Fusionner dans `packages/media` (`./hyperframes`)    |
| `remotion`      | private    |               4 |          5 | Fusionner dans `packages/media` (`./remotion`)       |
| `video`         | private    |               5 |         10 | Fusionner dans `packages/media` (`./video/*`)        |
| `images`        | public     |              10 |         12 | Fusionner dans `packages/media` (`./images/*`)       |
| `m3-theme`      | private    |               5 |          4 | Fusionner dans `packages/ui` (`./m3/theme`)          |
| `m3-ai`         | private    |              10 |          5 | Fusionner dans `packages/ui` (`./m3/ai`)             |
| `m3-tokens`     | private    |              11 |         10 | Fusionner dans `packages/ui` (`./m3/tokens`)         |
| `m3-motion`     | private    |              13 |         10 | Fusionner dans `packages/ui` (`./m3/motion`)         |
| `m3-reader`     | private    |               7 |         13 | Fusionner dans `packages/ui` (`./m3/reader`)         |
| `m3-primitives` | private    |              54 |         21 | Fusionner dans `packages/ui` (`./m3/primitives`)     |
| `kit`           | private    |               4 |         31 | Fusionner dans `packages/ui` (`./kit`)               |
| `test-dom`      | private    |               1 |          8 | Garder ou intégrer à `scripts/testing/`              |
| `next-host`     | private    |               7 |          6 | Intégrer dans `apps/site` / `apps/server`            |
| `decision`      | private    |               3 |         13 | Fusionner dans `packages/config`                     |
| `stores`        | public     |              12 |          2 | Fusionner dans `packages/db`                         |
| `discord-kit`   | private    |              11 |         27 | Intégrer dans `apps/bot`                             |
| `activity`      | private    |              23 |         34 | Intégrer dans `apps/activity`                        |

## 2. Les 10 piliers cibles

1. `@aphrody/shenron-config` (configuration, providers, constantes, `decision`)
2. `@aphrody/shenron-db` (PostgreSQL `Bun.SQL`, Drizzle, `stores`, VFS)
3. `@aphrody/shenron-auth` (Better Auth, OAuth, sessions)
4. `@aphrody/shenron-api` (contrats, clients, serveurs, streams)
5. `@aphrody/shenron-media` (vidéo, HLS, Crunchyroll, R2/Garage, images, hyperframes, remotion, compression)
6. `@aphrody/shenron-ui` (UI publique, Base UI admin/Koharu, `m3-*`, `kit`)
7. `@aphrody/shenron-pipeline` (OCR, traduction, ingestion)
8. `@aphrody/shenron-koharu` (Shenron Studio)
9. `@aphrody/shenron-engine` + `@aphrody/shenron-dbxv2` + `@aphrody/shenron-lexicon` (moteurs jeux & lexique)
10. `@aphrody/shenron-native` (pont `bun:ffi`)

## 3. Vagues d’exécution (avec gates `bun check` + `bun test` à chaque vague)

- **Vague 1 (Média)** : fusionner `crunchyroll`, `hyperframes`, `remotion`, `video`, `compression` dans `packages/media` (20 importeurs au total).
- **Vague 2 (Design System / UI)** : fusionner `m3-theme`, `m3-ai`, `m3-tokens`, `m3-motion`, `m3-reader`, `m3-primitives`, `kit` dans `packages/ui` en alignant les tokens sur `apps/site/DESIGN.md` (YouTube New Red + Crunchyroll Dark Cinema).
- **Vague 3 (Apps & Infra)** : rapatrier `next-host` dans `apps/site`, `discord-kit` dans `apps/bot`, `activity` dans `apps/activity`, `decision` dans `packages/config`, `stores` dans `packages/db`.
- **Vague 4 (Gate final)** : `just ci`, mise à jour `MAP.tsv`, build `fr1` et déploiement `prd`.
