#!/usr/bin/env bun
/** Actions déterministes du workflow Dragon Ball.
 *
 * Les sous-agents ne mutent rien. Ce programme prépare et simule les dépôts,
 * puis ne les applique qu'avec `--apply`, après une sauvegarde PostgreSQL.
 * Tout s'exécute sur ce poste contre `DATABASE_URL` : la base de n3 est jointe
 * par Cloudflare Access (`scripts/dev/db-access.ts`), jamais par SSH.
 */
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { classerDefaut } from "@aphrody/shenron-config/databooks-defauts";
import { type DbAccess, openDbAccess } from "./dev/db-access";

const ROOT = resolve(import.meta.dir, "..");
const args = Bun.argv.slice(2);
const command = args[0];
const apply = args.includes("--apply");
const sourceRoot = resolve(ROOT, option("source") ?? "data/sj-ocr");
const runDir = resolve(ROOT, option("run-dir") ?? join("var", "dragon-ball-workflow-actions"));
const actionDir = join(runDir, "actions");

/** Base de production jointe une seule fois par run (directe ou via Cloudflare Access). */
let access: DbAccess | undefined;
async function dbEnv(): Promise<Record<string, string | undefined>> {
  if (!access) {
    const url = process.env.DATABASE_URL?.trim();
    if (!url) throw new Error("DATABASE_URL manquant : URL PostgreSQL de shenron_site (n3)");
    access = await openDbAccess(url);
  }
  return { ...process.env, DATABASE_URL: access.url };
}

function option(name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}

async function run(
  commandLine: string[],
  options: { cwd?: string; log?: string; env?: Record<string, string | undefined> } = {},
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn(commandLine, {
    cwd: options.cwd ?? ROOT,
    env: options.env ?? process.env,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [exitCode, stdout, stderr] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  if (options.log) await writeFile(options.log, `${stdout}${stderr}`, "utf8");
  return { exitCode, stdout, stderr };
}

let backupDone = false;
async function backupPostgres(): Promise<void> {
  if (backupDone || !apply) return;
  await mkdir(actionDir, { recursive: true });
  const logPath = join(actionDir, "postgres-backup.log");
  if (existsSync(logPath)) {
    const previous = await readFile(logPath, "utf8");
    if (/shenron_site-\d{8}T\d{6}Z\.dump/.test(previous)) {
      backupDone = true;
      console.log("✓ sauvegarde PostgreSQL déjà validée pour ce run");
      return;
    }
  }
  const shenron = Bun.which("shenron");
  if (!shenron) throw new Error("binaire shenron absent du PATH (just build-shenron)");
  const result = await run(
    [
      shenron,
      "ops",
      "backup-pg",
      "--analyze",
      "--json",
      "--dest-dir",
      join(runDir, "postgres-backup"),
    ],
    { log: logPath, env: await dbEnv() },
  );
  if (result.exitCode !== 0) {
    throw new Error(
      `sauvegarde PostgreSQL refusée (code ${result.exitCode}): ${result.stderr.trim()}`,
    );
  }
  backupDone = true;
  console.log("✓ sauvegarde PostgreSQL terminée");
}

interface ManifestEntry {
  image?: string;
}

interface OcrResult {
  image?: string;
  text?: { kind?: string; markdown?: string };
}

interface PreparedLot {
  name: string;
  path: string;
  expected: number;
  healthy: number;
  rejected: number;
}

async function prepareOcrLots(): Promise<{
  prepared: PreparedLot[];
  incompleteLots: number;
  unreadableLines: number;
}> {
  const outputRoot = join(actionDir, "ocr-approved");
  await mkdir(outputRoot, { recursive: true });
  const directories = (await readdir(sourceRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^lot-\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .toSorted();
  const prepared: PreparedLot[] = [];
  let incompleteLots = 0;
  let unreadableLines = 0;

  for (const name of directories) {
    const sourceLot = join(sourceRoot, name);
    const manifestPath = join(sourceLot, "manifeste.json");
    const resultsPath = join(sourceLot, "resultats.jsonl");
    if (!existsSync(manifestPath) || !existsSync(resultsPath)) {
      incompleteLots++;
      continue;
    }
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
      planches?: number;
      entrees?: ManifestEntry[];
    };
    const expectedNames = new Set(
      (manifest.entrees ?? []).map((entry) => basename(entry.image ?? "")),
    );
    const expected = expectedNames.size || Number(manifest.planches ?? 0);
    const unique = new Map<string, { raw: string; result: OcrResult }>();
    for (const line of (await readFile(resultsPath, "utf8")).split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const result = JSON.parse(line) as OcrResult;
        const key = basename(result.image ?? "").toLowerCase();
        if (key) unique.set(key, { raw: JSON.stringify(result), result });
      } catch {
        unreadableLines++;
      }
    }
    const complete =
      expectedNames.size > 0 &&
      expected > 0 &&
      [...expectedNames].every((key) => unique.has(key.toLowerCase()));
    if (!complete) {
      incompleteLots++;
      continue;
    }

    const healthy: string[] = [];
    let rejected = 0;
    for (const { raw, result } of unique.values()) {
      const markdown = result.text?.kind === "text" ? (result.text.markdown ?? "").trim() : "";
      if (!markdown || classerDefaut(markdown) !== null) {
        rejected++;
        continue;
      }
      healthy.push(raw);
    }
    if (healthy.length === 0) continue;
    const targetLot = join(outputRoot, name);
    await mkdir(targetLot, { recursive: true });
    await Promise.all([
      copyFile(manifestPath, join(targetLot, "manifeste.json")),
      writeFile(join(targetLot, "resultats.jsonl"), `${healthy.join("\n")}\n`, "utf8"),
    ]);
    prepared.push({ name, path: targetLot, expected, healthy: healthy.length, rejected });
  }
  return { prepared, incompleteLots, unreadableLines };
}

async function ocr(): Promise<void> {
  const report = await prepareOcrLots();
  const reportPath = join(actionDir, "ocr-prepare.json");
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(
    `${report.prepared.length} lot(s) complet(s) préparé(s) · ${report.incompleteLots} incomplet(s) · ${report.prepared.reduce((sum, lot) => sum + lot.healthy, 0)} page(s) saines · ${report.prepared.reduce((sum, lot) => sum + lot.rejected, 0)} rejetée(s)`,
  );
  if (report.unreadableLines > 0)
    throw new Error(`${report.unreadableLines} ligne(s) JSONL illisible(s)`);
  if (report.prepared.length === 0) return;

  const targets = report.prepared.map((lot) => lot.path);
  const verify = await run(["bun", "apps/site/scripts/databooks.ts", "verifie", ...targets], {
    log: join(actionDir, "ocr-verify.log"),
  });
  if (verify.exitCode !== 0) throw new Error("le filtre OCR a laissé passer une page fautive");

  const simulation = await run(
    ["bun", "apps/site/scripts/databooks.ts", "depose", ...targets, "--simulation"],
    { log: join(actionDir, "ocr-deposit-simulation.log") },
  );
  if (simulation.exitCode !== 0)
    throw new Error(`simulation du dépôt OCR en échec: ${simulation.stderr.trim()}`);
  console.log("✓ simulation du dépôt OCR validée");
  if (!apply) return;

  await backupPostgres();
  const deposit = await run(["bun", "apps/site/scripts/databooks.ts", "depose", ...targets], {
    log: join(actionDir, "ocr-deposit.log"),
    env: await dbEnv(),
  });
  if (deposit.exitCode !== 0) throw new Error(`dépôt OCR en échec: ${deposit.stderr.trim()}`);
  console.log(
    `✓ ${report.prepared.reduce((sum, lot) => sum + lot.healthy, 0)} page(s) OCR saines déposées`,
  );
}

interface WikiProposal {
  target: string;
  field: string;
  value: string;
  source_refs: string[];
  decision: "propose" | "accept" | "leave_empty" | "reject";
  operation: "fill_empty" | "correct_existing";
  section_label: string;
}

interface ConsensusProposal extends WikiProposal {
  reviewers: string[];
}

const WIKI_TABLES = new Set([
  "db_characters",
  "db_planets",
  "db_techniques",
  "db_transformations",
  "db_races",
  "db_sagas",
  "db_arcs",
  "db_episodes",
  "db_movies",
  "db_games",
  "db_databooks",
]);
const WIKI_FIELDS = new Set(["description", "article", "synopsis", "name_ja"]);
const WIKI_SECTION_TYPES = new Set([
  "character",
  "planet",
  "technique",
  "transformation",
  "race",
  "saga",
  "episode",
  "movie",
  "game",
]);

function proposalKey(proposal: WikiProposal): string {
  return JSON.stringify({
    target: proposal.target,
    field: proposal.field,
    value: proposal.value,
    source_refs: [...proposal.source_refs].toSorted(),
    operation: proposal.operation,
    section_label: proposal.section_label,
  });
}

function validPrimaryRefs(refs: string[]): boolean {
  if (refs.length === 0) return false;
  return refs.every((ref) => {
    const normalized = ref.toLowerCase();
    return (
      !/^https?:\/\//.test(normalized) &&
      !/(fandom|wikipedia|anilist|jikan)/.test(normalized) &&
      /(manga|databook|planche|tome|data\/sj-ocr|wiki\/databooks)/.test(normalized)
    );
  });
}

function validateWikiProposal(proposal: WikiProposal): string | null {
  if (!proposal.value.trim()) return "valeur vide";
  if (proposal.value.length > 40_000) return "valeur trop longue";
  if (!validPrimaryRefs(proposal.source_refs)) return "référence primaire locale absente";
  if (!new Set(["fill_empty", "correct_existing"]).has(proposal.operation))
    return "opération invalide";
  const fieldTarget = /^(db_[a-z_]+)#(\d+)$/.exec(proposal.target);
  if (fieldTarget) {
    if (!WIKI_TABLES.has(fieldTarget[1]!)) return "table interdite";
    if (!WIKI_FIELDS.has(proposal.field)) return "colonne interdite";
    if (proposal.section_label !== "") return "section_label doit être vide pour un champ";
    return null;
  }
  const sectionTarget = /^section:([a-z]+):(\d+):([a-z0-9-]+)$/.exec(proposal.target);
  if (!sectionTarget) return "cible invalide";
  if (!WIKI_SECTION_TYPES.has(sectionTarget[1]!)) return "type de section interdit";
  if (proposal.field !== "body") return "champ de section invalide";
  if (!proposal.section_label.trim()) return "libellé de section manquant";
  return null;
}

async function wiki(): Promise<void> {
  const reviewDir = join(runDir, "shenron-review");
  if (!existsSync(reviewDir)) throw new Error("sorties de revue Shenron absentes");
  const reviewFiles = (await readdir(reviewDir))
    .filter((name) => /^shenron-review-\d+\.json$/.test(name))
    .toSorted();
  if (reviewFiles.length !== 4)
    throw new Error(`consensus impossible: ${reviewFiles.length}/4 revues présentes`);

  const accepted = new Map<string, { proposal: WikiProposal; reviewers: Set<string> }>();
  for (const file of reviewFiles) {
    const parsed = JSON.parse(await readFile(join(reviewDir, file), "utf8")) as {
      proposals?: WikiProposal[];
    };
    const seen = new Set<string>();
    for (const proposal of parsed.proposals ?? []) {
      if (proposal.decision !== "accept") continue;
      const key = proposalKey(proposal);
      if (seen.has(key)) continue;
      seen.add(key);
      const current = accepted.get(key) ?? { proposal, reviewers: new Set<string>() };
      current.reviewers.add(file.replace(/\.json$/, ""));
      accepted.set(key, current);
    }
  }

  const consensus: ConsensusProposal[] = [];
  const rejected: { target: string; reason: string; votes: number }[] = [];
  for (const { proposal, reviewers } of accepted.values()) {
    if (reviewers.size < 3) {
      rejected.push({
        target: proposal.target,
        reason: "moins de 3 acceptations sur 4",
        votes: reviewers.size,
      });
      continue;
    }
    const invalid = validateWikiProposal(proposal);
    if (invalid) {
      rejected.push({ target: proposal.target, reason: invalid, votes: reviewers.size });
      continue;
    }
    consensus.push({
      ...proposal,
      source_refs: [...proposal.source_refs].toSorted(),
      reviewers: [...reviewers].toSorted(),
    });
  }

  const consensusRoot = join(actionDir, "wiki-consensus");
  await mkdir(consensusRoot, { recursive: true });
  for (const [index, proposal] of consensus.entries()) {
    const directory = join(consensusRoot, `proposal-${String(index + 1).padStart(4, "0")}`);
    await mkdir(directory, { recursive: true });
    await Promise.all([
      writeFile(join(directory, "value.md"), `${proposal.value.trim()}\n`, "utf8"),
      writeFile(
        join(directory, "sources.json"),
        `${JSON.stringify(proposal.source_refs, null, 2)}\n`,
        "utf8",
      ),
    ]);
  }

  const report = {
    reviewers: reviewFiles.length,
    consensus: consensus.map((proposal) => ({
      ...proposal,
      value: `[${proposal.value.length} signes]`,
    })),
    rejected,
    simulated: [] as string[],
    blocked_precondition: [] as { target: string; operation: string; observed: string }[],
    applied: [] as string[],
  };
  if (consensus.length === 0) {
    await writeFile(
      join(actionDir, "wiki-consensus.json"),
      `${JSON.stringify(report, null, 2)}\n`,
      "utf8",
    );
    console.log("✓ aucune proposition wiki n'atteint le consensus 3/4");
    return;
  }

  const eligible: { proposal: ConsensusProposal; command: string[] }[] = [];
  for (const [index, proposal] of consensus.entries()) {
    const directory = join(consensusRoot, `proposal-${String(index + 1).padStart(4, "0")}`);
    const fieldTarget = /^(db_[a-z_]+)#(\d+)$/.exec(proposal.target);
    const sectionTarget = /^section:([a-z]+):(\d+):([a-z0-9-]+)$/.exec(proposal.target);
    const argumentsPart = fieldTarget
      ? ["champ", "--table", fieldTarget[1]!, "--id", fieldTarget[2]!, "--colonne", proposal.field]
      : [
          "section",
          "--type",
          sectionTarget![1]!,
          "--id",
          sectionTarget![2]!,
          "--cle",
          sectionTarget![3]!,
          "--label",
          proposal.section_label,
        ];
    const deposeCommand = [
      "bun",
      "apps/site/scripts/depose-wiki.ts",
      ...argumentsPart,
      "--fichier",
      join(directory, "value.md"),
      "--sources",
      join(directory, "sources.json"),
    ];
    const simulation = await run(deposeCommand, {
      log: join(actionDir, `wiki-simulation-${String(index + 1).padStart(4, "0")}.log`),
      env: await dbEnv(),
    });
    if (simulation.exitCode !== 0)
      throw new Error(`simulation wiki ${proposal.target} en échec: ${simulation.stderr.trim()}`);
    const empty = /avant\s*:\s*∅/.test(simulation.stdout);
    if (
      (proposal.operation === "fill_empty" && !empty) ||
      (proposal.operation === "correct_existing" && empty)
    ) {
      report.blocked_precondition.push({
        target: proposal.target,
        operation: proposal.operation,
        observed: empty ? "vide" : "non vide",
      });
      continue;
    }
    report.simulated.push(proposal.target);
    eligible.push({ proposal, command: deposeCommand });
  }
  console.log(
    `✓ ${eligible.length}/${consensus.length} proposition(s) wiki simulée(s) et préconditions validées`,
  );

  if (apply && eligible.length > 0) {
    await backupPostgres();
    for (const [index, item] of eligible.entries()) {
      const result = await run([...item.command, "--appliquer"], {
        log: join(actionDir, `wiki-apply-${String(index + 1).padStart(4, "0")}.log`),
        env: await dbEnv(),
      });
      if (result.exitCode !== 0)
        throw new Error(`dépôt wiki ${item.proposal.target} en échec: ${result.stderr.trim()}`);
      report.applied.push(item.proposal.target);
    }
    console.log(`✓ ${report.applied.length} proposition(s) wiki déposée(s) et versionnée(s)`);
  }
  await writeFile(
    join(actionDir, "wiki-consensus.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
}

await mkdir(actionDir, { recursive: true });
try {
  switch (command) {
    case "ocr":
      await ocr();
      break;
    case "wiki":
      await wiki();
      break;
    default:
      console.error(
        "Usage: bun scripts/workflow-actions.ts <ocr|wiki> [--run-dir <dir>] [--apply]",
      );
      process.exitCode = 2;
  }
} finally {
  access?.close();
}
