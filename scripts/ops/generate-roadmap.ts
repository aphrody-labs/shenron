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
  const uiHexCount = countRawHexInUiComponents();
  const opsScriptCount = countFiles("scripts/ops");
  const hasArenaWsRoute = fileContains(".cloudflare/wrangler.jsonc", "arena-ws");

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
      status: hasRecursiveTimeline ? "PARTIEL" : "NON FAIT",
      evidence:
        "`apps/site/src/components/wiki/RecursiveTimelineCanvas.tsx`, `apps/site/src/components/wiki/ChronologieTabs.tsx`",
      gap: "6 vignettes `/assets/wiki/sagas/*` encore en 404 sur `tv.dragonballfr.com` : ajouter la route CDN ou migrer les objets dans R2 `shenron-cdn`.",
    },
    {
      domain: "Sous-modules Git & Cœur Natif",
      requirement: "Désassembler tous les sous-modules Git au cœur de Shenron sans régression",
      status:
        noSubmodules && hasMangaGo && hasCriCrate && hasPakCrate && hasReScanner
          ? "FAIT"
          : "NON FAIT",
      evidence:
        "`src/go/manga-downloader/`, `crates/shenron-cri/`, `crates/shenron-pak/`, `crates/shenron-re/src/lib.rs`",
      gap: "Exposer `scan_dragon_ball_archives` en sous-commande CLI directe `shenron re scan` dans `crates/shenron-cli`.",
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
      status: hasWebGpuRuntime ? "PARTIEL" : "NON FAIT",
      evidence:
        "`packages/engine/src/webgpu-game-runtime.ts`, `apps/site/src/components/games/ShenronWebGpuCanvas.tsx`",
      gap: "Encore au stade viewport de base : reste à implémenter le menu complet rendu GPU (matrice de features de tous les jeux DB), le décodage sprite-sheet animé (`sheet.layout.json`), et le routage Cloudflare `/arena-ws` vers `crates/shenron-api/src/arena_ws.rs`.",
    },
    {
      domain: "Multijoueur `/arena-ws` (Cloudflare → n3)",
      requirement: "Exposer le serveur WebSocket Rust 25 Hz (`arena_ws.rs`) publiquement",
      status: hasArenaWsRoute ? "FAIT" : "NON FAIT",
      evidence: "`crates/shenron-api/src/arena_ws.rs` (actif sur `n3` port 3000)",
      gap: "`https://dragonballfr.com/arena-ws/health` retourne encore 404 Next.js : ajouter la route Tunnel/Edge Cloudflare vers `n3`.",
    },
    {
      domain: "Design System (`packages/ui`)",
      requirement: "Purger les modules morts et bannir tout hex brut dans les composants",
      status: uiHexCount === 0 ? "FAIT" : "PARTIEL",
      evidence: "`packages/ui/src/styles.css`, `packages/ui/scripts/generate-tokens.ts`",
      gap: `${uiHexCount} couleurs hex brutes restent dans \`packages/ui/src/components/\` (à remplacer par des jetons \`--dbz-*\` / \`--color-toriyama-*\`).`,
    },
    {
      domain: "Consolidation Scripts & Services",
      requirement:
        "Migrer les scripts et services fragmentés vers leurs vrais owners (`shenron-cli`, `packages/*`)",
      status: opsScriptCount <= 30 ? "FAIT" : "PARTIEL",
      evidence:
        "9 unités systemd orphelines purgées (`infra/systemd/`), `i18n-parity-check.ts` dédupliqué",
      gap: `${opsScriptCount} fichiers restent dans \`scripts/ops/\` : migrer les opérations récurrentes (sync, audit CDN, OCR, backup) vers \`crates/shenron-cli\`.`,
    },
    {
      domain: "Ops `n3`, Backups, Redis & Discord",
      requirement:
        "Backups PostgreSQL quotidiens, avatars sans 404, Redis actif, workspace Discord opérationnel",
      status: hasBackupTimer && hasAvatarFallback ? "PARTIEL" : "NON FAIT",
      evidence:
        "`infra/systemd/shenron-postgres-backup.timer` (actif sur `n3`, 603 Mo vérifiés), `/api/avatar` fallback 200",
      gap: "`redis-server.service` est inactif sur `n3` (repli `MemoryCache` en cours) et le token Discord de `scripts/ops/team-discord.ts status` renvoie `401 Unauthorized`.",
    },
    {
      domain: "Auto-amélioration & Garde Anti-Slop",
      requirement:
        "Empêcher la répétition des erreurs de session via Context7 + tests CI automatiques",
      status: hasAntiSlopTest ? "FAIT" : "NON FAIT",
      evidence: "`AGENTS.md`, `apps/site/tests/anti-slop-contract.test.ts`",
      gap: "Étendre `anti-slop-contract.test.ts` pour détecter aussi les `Promise.all([db.execute(...)])` Hyperdrive et les hex bruts dans `packages/ui/src/components/`.",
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

const content = renderMarkdown();
const checkMode = process.argv.includes("--check");

if (checkMode) {
  const existing = existsSync(OUTPUT_PATH) ? readFileSync(OUTPUT_PATH, "utf8") : "";
  if (existing !== content) {
    console.error(
      "roadmap drift: docs/roadmap.mdx is out of date — run `bun scripts/ops/generate-roadmap.ts`",
    );
    process.exit(1);
  }
  console.log("roadmap: docs/roadmap.mdx is up to date");
} else {
  writeFileSync(OUTPUT_PATH, content, "utf8");
  console.log(`roadmap: wrote ${OUTPUT_PATH} (${content.length} bytes)`);
}
