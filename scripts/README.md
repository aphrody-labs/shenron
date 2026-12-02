# Scripts

Scripts Bun et shell du dépôt. Le projet suit en continu le canal `canary` officiel de Bun (`oven-sh/bun`) sans épinglage de version (`just bun-canary`). Les tâches courantes passent par `just` (`justfile`), qui appelle ces scripts.

## Arborescence

- `audit/` : gardes statiques (`check-paths.ts`, `check-workspace-*.ts`, `workspace-policy.ts`, `source-readiness.ts`) et audits UI/UX.
- `build/` : compilation et empaquetage (`server.ts`, `bot.ts`, `container.ts`, `local.ts`, `video-assets.ts`, `wiki-objects.ts`).
- `data/` : bases et catalogues dérivés (`build-vfs.ts`, `build-dbxv2-*.ts`, `export-catalogues.ts`, `lexicon.ts`, `crawl-beerus-site.ts`).
- Déploiement et infrastructure : **100 % Rust** dans le binaire unique `shenron` (`crates/shenron-cli/src/deploy_cmd.rs` & `ops_cmd.rs` : `shenron deploy check|plan|build|stage-native|cloudflare`, `shenron ops backup-pg|backup-sqlite|migrate|verify`) ; les lanes de `n3` sont publiées sur R2 par `release/publish-server.ts` et tirées par `n3` (`release/pull-server.ts`, `shenron-pull.timer`), sans SSH.
- `design/` : polices, lettrage, wordmark, catalogue Toriyama, mascottes du wiki.
- `dev/` : poste de développement (`start-prod-dev.ts`, `db-access.ts` : base de n3 par Cloudflare Access, `workstation.ts` : nettoyage et sauvegarde locale, `session-start.ts`).
- `editorial/`, `i18n/` : audit des sources de databooks et contrat de complétude des catalogues `fr|en|ja` (`i18n/complete-contract.ts`).
- `media/` : `wiki-scene-assets/` (scènes et vidéos du wiki).
- `ops/` : exploitation, CDN, OCR, lecteurs manga, synchronisations de bases, preuves navigateur ; un script par tâche, usage en en-tête de chaque fichier.
- `parity/` : parité de pixels entre la galerie web et la galerie GPUI.
- `plugin/` : génération et empaquetage du plugin `plugin/` (`build-references.ts`, `agy-manifest.ts`, `pack.ts`, `sync.ts`).
- `release/` : version et publication des téléchargements (`check-version.ts`, `publish-downloads.ts`, `ship-downloads.ts` : envoi sur R2 sous `releases/`, servi par le Worker CDN).
- `testing/` : tests d'intégration, navigateur et portes de qualité native.
- `tools/unified-pipeline/` : orchestrateur de reconnaissance, rendu et audit.
- `video/` : plan et rendu vidéo (`plan.ts`, `render.ts`).
- Racine : `workflow.ts`, `workflow-actions.ts`. Les anciens scripts shell/Python isolés (`backup-shenron-pg.sh`, `backup-shenron-sqlite.sh`, `shenron-guild-sync.sh`, `apply-migrations.py`, `deploy-subdomains-prd.sh`, `assemble-shenron.py`, `cloud-*.sh`, `install-media-vpn-proxy.sh`) sont remplacés par les fonctionnalités natives testées et automatisées du binaire unique `shenron ops` (`backup-pg`, `backup-sqlite`, `migrate`, `verify`), `infra/systemd/shenron-postgres-backup.timer` et `.github/workflows/ops-verify.yml`.

## Commandes

```sh
just check          # bun check sur packages et scripts
just lint           # oxlint
just test           # tests des paquets Bun, puis des scripts
just deploy-check   # portes de définition du déploiement
just publish-server # publication R2 des lanes n3 (--dry-run par défaut)
just wasm-sync      # copie les wasm construits dans aphrody-labs/wiki (voir docs/development/rust.md)
```
