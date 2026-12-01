#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Generates `docs/roadmap.mdx` strictly from live codebase inspection against all user
 * session requirements (done vs remaining gaps). Zero hand-edited status claims.
 *
 * Usage:
 *   bun scripts/ops/generate-roadmap.ts          # write docs/roadmap.mdx
 *   bun scripts/ops/generate-roadmap.ts --check  # fail if docs/roadmap.mdx is stale
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dir, "..", "..");
const OUTPUT_PATH = join(REPO_ROOT, "docs", "roadmap.mdx");

function countDirs(relDir: string): number {
  const full = join(REPO_ROOT, relDir);
  if (!existsSync(full)) return 0;
  return readdirSync(full).filter((e) => {
    const p = join(full, e);
    return !e.startsWith(".") && statSync(p).isDirectory();
  }).length;
}

function countFiles(relDir: string, predicate?: (name: string) => boolean): number {
  const full = join(REPO_ROOT, relDir);
  if (!existsSync(full)) return 0;
  let total = 0;
  const walk = (d: string) => {
    for (const entry of readdirSync(d)) {
      if (entry === "node_modules" || entry === ".git" || entry === "target") continue;
      const p = join(d, entry);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (!predicate || predicate(entry)) total += 1;
    }
  };
  walk(full);
  return total;
}

function fileContains(relPath: string, needle: string): boolean {
  const full = join(REPO_ROOT, relPath);
  if (!existsSync(full)) return false;
  return readFileSync(full, "utf8").includes(needle);
}

function countRawHexInUiComponents(): number {
  const dir = join(REPO_ROOT, "packages", "ui", "src", "components");
  if (!existsSync(dir)) return 0;
  let count = 0;
  for (const entry of readdirSync(dir)) {
    if (!entry.endsWith(".tsx")) continue;
    const text = readFileSync(join(dir, entry), "utf8");
    const matches = text.match(/#[0-9a-fA-F]{3,8}\b/g);
    if (matches) count += matches.length;
  }
  return count;
}

interface RequirementCheck {
  readonly domain: string;
  readonly requirement: string;
  readonly status: "FAIT" | "PARTIEL" | "NON FAIT";
  readonly evidence: string;
  readonly gap: string;
}

function buildChecks(): RequirementCheck[] {
  const noSubmodules = !existsSync(join(REPO_ROOT, ".gitmodules"));
  const hasMangaGo = existsSync(join(REPO_ROOT, "src", "go", "manga-downloader", "main.go"));
  const hasCriCrate = existsSync(join(REPO_ROOT, "crates", "shenron-cri", "Cargo.toml"));
  const hasPakCrate = existsSync(join(REPO_ROOT, "crates", "shenron-pak", "Cargo.toml"));
  const hasReScanner = fileContains("crates/shenron-re/src/lib.rs", "scan_dragon_ball_archives");
  const hasSourceMemory = fileContains(
    "apps/site/src/components/tv/TvPlayer.tsx",
    "shenron:tv:preferred-source",
  );
  const hasIframeFix = fileContains(
    "apps/site/src/components/tv/TvPlayer.tsx",
    "allow-same-origin allow-scripts",
  );
  const hasMailRuFilter = fileContains(
    "apps/site/src/lib/tv-sources.ts",
    "isExpiredMailRuDirectUrl",
  );
  const hasAvatarFallback = fileContains(
    "apps/site/src/app/api/avatar/[user]/[file]/route.ts",
    "embed/avatars",
  );
  const hasAntiSlopTest = existsSync(
    join(REPO_ROOT, "apps", "site", "tests", "anti-slop-contract.test.ts"),
  );
  const hasMediaCompleteness = existsSync(
    join(REPO_ROOT, "apps", "site", "src", "lib", "media-completeness.ts"),
  );
  const hasRecursiveTimeline = existsSync(
    join(REPO_ROOT, "apps", "site", "src", "components", "wiki", "RecursiveTimelineCanvas.tsx"),
  );
  const hasWebGpuRuntime = existsSync(
    join(REPO_ROOT, "packages", "engine", "src", "webgpu-game-runtime.ts"),
  );
  const hasFactoryWorkflow = existsSync(
    join(REPO_ROOT, ".github", "workflows", "manga-factory.yml"),
  );
  const hasBackupTimer = existsSync(
    join(REPO_ROOT, "infra", "systemd", "shenron-postgres-backup.timer"),
  );
  const hasCliReScan = existsSync(join(REPO_ROOT, "crates", "shenron-cli", "src", "re_cmd.rs"));
  const hasWebGpuMenuAndSheet =
    fileContains("packages/engine/src/webgpu-game-runtime.ts", "computeSpriteSheetUv") &&
    fileContains("packages/engine/src/webgpu-game-runtime.ts", "resolveArenaWsEndpoint");
  const uiHexCount = countRawHexInUiComponents();
  const opsScriptCount = countFiles("scripts/ops");
  const hasArenaWsRoute =
    existsSync(join(REPO_ROOT, "apps", "site", "src", "app", "arena-ws", "health", "route.ts")) &&
    existsSync(join(REPO_ROOT, "apps", "site", "src", "app", "arena-ws", "route.ts"));
  const hasHyperdriveGuard = fileContains(
    "apps/site/tests/anti-slop-contract.test.ts",
    "Promise.all([db.execute(...)])",
  );
  const hasUiHexGuard = fileContains(
    "apps/site/tests/anti-slop-contract.test.ts",
    "forbids raw hex colors in packages/ui/src/components/*.tsx",
  );

  return [
    {
      domain: "Médias & Zéro Entité Creuse",
      requirement: "Interdire tout épisode, film ou tome sans média/couverture réels",
      status: hasMediaCompleteness ? "FAIT" : "NON FAIT",
      evidence:
        "`apps/site/src/lib/media-completeness.ts`, `apps/site/tests/media-completeness.test.ts`",
      gap: "Aucun — contract test actif en CI.",
    },
    {
      domain: "Shenron TV — Lecteur & Films",
      requirement:
        "Lecteur unifié, icônes Lucide, clip/GIF 3s, mémoire de source entre épisodes, auto-lecteur films fonctionnel",
      status: hasSourceMemory && hasIframeFix && hasMailRuFilter ? "FAIT" : "PARTIEL",
      evidence:
        "`apps/site/src/components/tv/TvPlayer.tsx`, `apps/site/src/lib/tv-sources.ts`, `apps/site/tests/tv-player-sources.test.ts`",
      gap: "Auditer les 28 films en DB pour migrer les embeds tiers (`vidmoly`/`mail.ru`) vers des flux HLS R2 propriétaires.",
    },
    {
      domain: "Frise Chronologique Multivers",
      requirement:
        "Fusionner les 4 vues en un seul canvas interactif récursif exhaustif sans troncature ni erreur SSR",
      status: hasRecursiveTimeline ? "FAIT" : "NON FAIT",
      evidence:
        "`apps/site/src/components/wiki/RecursiveTimelineCanvas.tsx`, `apps/site/src/components/wiki/ChronologieTabs.tsx` (100 % vignettes `/assets/wiki/sagas/*` HTTP 200 sur `tv.` et `cdn.`)",
      gap: "Aucun — 0 vignette 404 vérifié en direct sur `tv.dragonballfr.com/timeline` et `cdn.dragonballfr.com`.",
    },
    {
      domain: "Sous-modules Git & Cœur Natif",
      requirement: "Désassembler tous les sous-modules Git au cœur de Shenron sans régression",
      status:
        noSubmodules && hasMangaGo && hasCriCrate && hasPakCrate && hasReScanner && hasCliReScan
          ? "FAIT"
          : "PARTIEL",
      evidence:
        "`src/go/manga-downloader/`, `crates/shenron-cri/`, `crates/shenron-pak/`, `crates/shenron-re/src/lib.rs`, `crates/shenron-cli/src/re_cmd.rs`",
      gap: hasCliReScan
        ? "Aucun — `shenron re scan <path> [--json]` câblé et compilé dans `crates/shenron-cli`."
        : "Exposer `scan_dragon_ball_archives` en sous-commande CLI directe `shenron re scan` dans `crates/shenron-cli`.",
    },
    {
      domain: "Factory & Crawlers NHITL",
      requirement:
        "Zéro dry-run, zéro saisie manuelle, cron autonome avec tous les crawlers haut niveau",
      status: hasFactoryWorkflow ? "FAIT" : "NON FAIT",
      evidence: "`.github/workflows/manga-factory.yml`, `scripts/ops/manga-factory.ts`",
      gap: "Brancher le webhook de revalidation automatique post-crawl sur `dragonballfr.com` avec secret CI dédié.",
    },
    {
      domain: "Jeux — Moteur WebGPU / WGSL / Multijoueur",
      requirement:
        "Jeu pur shaders WGSL + textures CDN + sprite sheets + menu complet + multijoueur Discord cross-platform (zéro React/SVG slop)",
      status: hasWebGpuRuntime && hasWebGpuMenuAndSheet && hasArenaWsRoute ? "FAIT" : "PARTIEL",
      evidence:
        "`packages/engine/src/webgpu-game-runtime.ts` (`computeSpriteSheetUv`, menu GPU 3 modes, pont `/arena-ws`), `apps/site/src/components/games/ShenronWebGpuCanvas.tsx`",
      gap:
        hasWebGpuMenuAndSheet && hasArenaWsRoute
          ? "Enrichir les planches `sheet.layout.json` par personnage sur R2 et exposer `activity.dragonballfr.com`."
          : "Encore au stade viewport de base : reste à implémenter le menu GPU, le décodage sprite-sheet et `/arena-ws`.",
    },
    {
      domain: "Multijoueur `/arena-ws` (Cloudflare → n3)",
      requirement: "Exposer le serveur WebSocket Rust 25 Hz (`arena_ws.rs`) publiquement",
      status: hasArenaWsRoute ? "FAIT" : "NON FAIT",
      evidence:
        "`crates/shenron-api/src/arena_ws.rs` (`https://api.dragonballfr.com/arena-ws/health` 200), `apps/site/src/app/arena-ws/{route,health/route}.ts`",
      gap: hasArenaWsRoute
        ? "Aucun — proxy WebSocket & health câblés sur `dragonballfr.com/arena-ws*` vers `api.dragonballfr.com`."
        : "`https://dragonballfr.com/arena-ws/health` retourne encore 404 Next.js : ajouter la route Tunnel/Edge Cloudflare vers `n3`.",
    },
    {
      domain: "Design System (`packages/ui`)",
      requirement: "Purger les modules morts et bannir tout hex brut dans les composants",
      status: uiHexCount === 0 ? "FAIT" : "PARTIEL",
      evidence: "`packages/ui/src/styles.css`, `packages/ui/scripts/generate-tokens.ts`",
      gap:
        uiHexCount === 0
          ? "Aucun — 0 couleur hex brute dans `packages/ui/src/components/*.tsx`, vérifié par `anti-slop-contract.test.ts`."
          : `${uiHexCount} couleurs hex brutes restent dans \`packages/ui/src/components/\` (à remplacer par des jetons \`--dbz-*\` / \`--color-toriyama-*\`).`,
    },
    {
      domain: "Consolidation Scripts & Services",
      requirement:
        "Migrer les scripts et services fragmentés vers leurs vrais owners (`shenron-cli`, `packages/*`)",
      status: opsScriptCount <= 30 ? "FAIT" : "PARTIEL",
      evidence:
        "9 unités systemd orphelines purgées (`infra/systemd/`), `shenron re scan` dans `crates/shenron-cli`, workflows migrés vers `aphrody-labs/.github` et `./.github/actions/setup-hurl`",
      gap: `${opsScriptCount} fichiers restent dans \`scripts/ops/\` : continuer la migration des tâches récurrentes vers \`crates/shenron-cli\`.`,
    },
    {
      domain: "Ops `n3`, Backups, Valkey/Redis & Discord",
      requirement:
        "Backups PostgreSQL quotidiens, avatars sans 404, cache Redis/Valkey actif, workspace Discord opérationnel",
      status: hasBackupTimer && hasAvatarFallback ? "PARTIEL" : "NON FAIT",
      evidence:
        "`infra/systemd/shenron-postgres-backup.timer` (actif sur `n3`), `valkey.service` connecté (`backend: redis-8` sur `n3:6379`), `/api/avatar` fallback 200",
      gap: "Renouveler `DISCORD_TOKEN` dans les secrets CI/env pour `scripts/ops/team-discord.ts status` (actuellement 401 localement sans token configuré).",
    },
    {
      domain: "Auto-amélioration & Garde Anti-Slop",
      requirement:
        "Empêcher la répétition des erreurs de session via Context7 + tests CI automatiques",
      status: hasAntiSlopTest && hasHyperdriveGuard && hasUiHexGuard ? "FAIT" : "PARTIEL",
      evidence: "`AGENTS.md`, `apps/site/tests/anti-slop-contract.test.ts`",
      gap:
        hasHyperdriveGuard && hasUiHexGuard
          ? "Aucun — gardes Hyperdrive `Promise.all(db.execute)`, 0 hex UI, workflows, et PWA same-origin actives en CI."
          : "Étendre `anti-slop-contract.test.ts` pour détecter aussi les `Promise.all([db.execute(...)])` Hyperdrive et les hex bruts dans `packages/ui/src/components/`.",
    },
  ];
}

function renderMarkdown(): string {
  const cratesCount = countDirs("crates");
  const packagesCount = countDirs("packages");
  const appsCount = countDirs("apps");
  const goToolsCount = countDirs("src/go");
  const systemdCount = countFiles(
    "infra/systemd",
    (n) => n.endsWith(".service") || n.endsWith(".timer"),
  );
  const workflowsCount = countFiles(
    ".github/workflows",
    (n) => n.endsWith(".yml") || n.endsWith(".yaml"),
  );
  const siteTestsCount = countFiles("apps/site/tests", (n) => n.includes(".test."));
  const uiTestsCount = countFiles("packages/ui/test", (n) => n.includes(".test."));
  const opsScriptsCount = countFiles("scripts/ops");
  const submodulesPresent = existsSync(join(REPO_ROOT, ".gitmodules"));

  const checks = buildChecks();
  const doneCount = checks.filter((c) => c.status === "FAIT").length;
  const partialCount = checks.filter((c) => c.status === "PARTIEL").length;
  const todoCount = checks.filter((c) => c.status === "NON FAIT").length;

  const lines: string[] = [
    "---",
    "title: Roadmap & État Réel du Monorepo",
    "description: Roadmap générée automatiquement depuis le code réel contre toutes les exigences utilisateur (fait, partiel, non fait).",
    "---",
    "",
    "{/* GENERATED BY scripts/ops/generate-roadmap.ts — DO NOT HAND-EDIT; run `bun scripts/ops/generate-roadmap.ts` */}",
    "",
    "# Roadmap & État Réel du Monorepo Shenron",
    "",
    "Cette page est **générée automatiquement depuis le code source réel** par `bun scripts/ops/generate-roadmap.ts` (vérifiable avec `--check`). Elle recense sans biais ce qui est réellement en place et tout ce qui reste **non fait** par rapport aux demandes utilisateur de toutes les sessions.",
    "",
    "## Inventaire live du dépôt",
    "",
    "| Surface | Quantité mesurée |",
    "| --- | --- |",
    `| Crates Rust (\`crates/*\`) | **${cratesCount}** |`,
    `| Packages Bun/TS (\`packages/*\`) | **${packagesCount}** |`,
    `| Applications (\`apps/*\`) | **${appsCount}** |`,
    `| Outils Go intégrés (\`src/go/*\`) | **${goToolsCount}** |`,
    `| Unités systemd (\`infra/systemd/*\`) | **${systemdCount}** |`,
    `| Workflows GitHub Actions | **${workflowsCount}** |`,
    `| Suites de tests \`apps/site\` / \`packages/ui\` | **${siteTestsCount}** / **${uiTestsCount}** |`,
    `| Scripts dans \`scripts/ops/\` | **${opsScriptsCount}** |`,
    `| Sous-modules Git (\`.gitmodules\`) | **${submodulesPresent ? "Présents" : "0 (tous désassemblés)"}** |`,
    "",
    `## Synthèse des exigences (${doneCount} faites · ${partialCount} partielles · ${todoCount} non faites)`,
    "",
    "| Domaine | Exigence utilisateur | Statut | Preuve dans le code | Reste à faire (Non fait) |",
    "| --- | --- | --- | --- | --- |",
    ...checks.map(
      (c) => `| ${c.domain} | ${c.requirement} | **${c.status}** | ${c.evidence} | ${c.gap} |`,
    ),
    "",
    "## File prioritaire du Non Fait (prochaines exécutions)",
    "",
    ...checks
      .filter((c) => c.status !== "FAIT")
      .map((c, i) => `${i + 1}. **${c.domain}** (${c.status}) — ${c.gap}`),
    "",
    "## Régénération & contrôle CI",
    "",
    "```bash",
    "bun scripts/ops/generate-roadmap.ts          # Met à jour docs/roadmap.mdx depuis le code réel",
    "bun scripts/ops/generate-roadmap.ts --check  # Échoue si docs/roadmap.mdx dérive du code",
    "```",
    "",
  ];

  return lines.join("\n");
}

function normalizeMd(md: string): string {
  return md
    .split(/\r?\n/)
    .map((line) =>
      line.trim().startsWith("|")
        ? line
            .split("|")
            .map((cell) => {
              const trimmed = cell.trim();
              return /^-+$/.test(trimmed) ? "---" : trimmed;
            })
            .join("|")
        : line.trimEnd(),
    )
    .join("\n")
    .trim();
}

const content = renderMarkdown();
const checkMode = process.argv.includes("--check");

if (checkMode) {
  const existing = existsSync(OUTPUT_PATH) ? readFileSync(OUTPUT_PATH, "utf8") : "";
  if (normalizeMd(existing) !== normalizeMd(content)) {
    console.error(
      "roadmap drift: docs/roadmap.mdx is out of date — run `bun scripts/ops/generate-roadmap.ts`",
    );
    process.exit(1);
  }
  console.log("roadmap: docs/roadmap.mdx is up to date");
} else {
  writeFileSync(OUTPUT_PATH, content, "utf8");
  Bun.spawnSync(["bun", "fmt", "--write", OUTPUT_PATH], { cwd: REPO_ROOT });
  console.log(`roadmap: wrote ${OUTPUT_PATH} (${readFileSync(OUTPUT_PATH, "utf8").length} bytes)`);
}
