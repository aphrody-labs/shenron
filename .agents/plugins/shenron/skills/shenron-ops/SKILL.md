---
name: shenron-ops
description: Gate and deploy-plan commands of the Shenron repository (type check, lint, format, tests, deploy lanes).
---

# shenron-ops

- Type check: `just check`.
- Lint and format: `just lint`, `just format-check`.
- Scoped tests: `bun test apps/server`, `bun test packages/db packages/pipeline packages/media packages/api packages/dbxv2`.
- Native quality & drift: `bun scripts/testing/native-quality.ts check`, `bun scripts/deploy/environment.ts --check`.
- Pipeline Dragon Ball: `bun run pipeline dragon-ball streams-sync`, `bun run pipeline dragon-ball web-crawl`, `bun run pipeline dragon-ball games-assets`.
- Native `shenron-server` API probes: `/api/v1/health`, `/api/v1/series`, `/api/v1/sources`, `/api/v1/corpus/search?q=...`, `/api/v1/stream/episode/:slug`.
- Affected deploy lanes: `just deploy-plan`.
