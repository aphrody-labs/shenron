# SPDX-License-Identifier: Apache-2.0
# Specialized editorial, crawl, media, and design recipes (imported by root `justfile` via `mod ops`).

set shell := ["bun", "exec"]
set windows-shell := ["bun", "exec"]

remote *args="up":
    bun scripts/dev/remote-dev.ts {{ args }}

env *args="pull":
    bun scripts/dev/env-pull.ts {{ args }}

setup-connectors:
    bun scripts/ops/setup-agent-connectors.ts --write --status

connectors-status:
    bun scripts/ops/setup-agent-connectors.ts --status

db-games *args="help":
    bun scripts/ops/dragon-ball-games-manager.ts {{ args }}

dbfz-pipeline *args="":
    bun scripts/ops/dbfz-full-dump-converter.ts {{ args }}

compression-bench:
    bun scripts/ops/compression-benchmark.ts

check-catalog:
    bun scripts/audit/check-workspace-catalog.ts

audit-click-through:
    bun scripts/audit/click-through.ts

audit-players:
    bun scripts/ops/crawl-and-audit-players.ts

audit-assets:
    bun scripts/audit/assets-dedup.ts

audit-uiux *args="":
    bun scripts/audit/uiux-audit.ts {{ args }}

source-readiness *args="":
    bun scripts/audit/source-readiness.ts {{ args }}

i18n-contract:
    bun scripts/i18n/complete-contract.ts

i18n-parity base="origin/main":
    bun scripts/dev/i18n-parity-check.ts {{ base }}

test-integration:
    bun scripts/testing/integration/run.ts

export-catalogues *args="":
    bun scripts/data/export-catalogues.ts {{ args }}

nourrir-shenron *args="":
    bun scripts/ops/nourrir-shenron.ts {{ args }}

planches-complete *args="":
    bun scripts/ops/planches-complete.ts {{ args }}

databooks-translate *args="--statut":
    bun scripts/ops/translate-databooks-corpus.ts {{ args }}

package-publication *args="":
    bun scripts/release/publication.ts {{ args }}

wasm-sync:
    bun packages/koharu/scripts/sync-wasm.ts
    bun packages/engine/scripts/sync-wasm.ts
    bun packages/pipeline/scripts/sync-re-wasm.ts

manga-factory-build:
    bun scripts/ops/manga-factory.ts build

manga-factory *args="status":
    bun scripts/ops/manga-factory.ts {{ args }}
