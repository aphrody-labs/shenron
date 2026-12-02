// SPDX-License-Identifier: Apache-2.0
// SessionStart hook: hands the session the open work (docs/reference/root/GOAL.md, TODO.md, .claude/goal.json), the Git state and
// the full-yolo rule, so a cloud or local session resumes the plan and goals without being told.
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const openWorkPaths = [
  "docs/reference/root/GOAL.md",
  "docs/reference/root/TODO.md",
  ".claude/goal.json",
];
const memoryPath = join(root, "data/home/MEMORY.md");
const openWork = (
  await Promise.all(
    openWorkPaths.map(async (relativePath) => {
      const path = join(root, relativePath);
      const text = existsSync(path) ? await Bun.file(path).text() : "(absent)";
      return `### ${relativePath}\n${text}`;
    }),
  )
).join("\n\n");
const memory = existsSync(memoryPath)
  ? await Bun.file(memoryPath).text()
  : "(aucune mémoire privée : data/home/MEMORY.md absent)";

async function git(...args: string[]): Promise<string> {
  const proc = Bun.spawn(["git", "-c", "safe.directory=*", ...args], {
    cwd: root,
    stdout: "pipe",
    stderr: "ignore",
  });
  const out = await new Response(proc.stdout).text();
  await proc.exited;
  return out.trim();
}

const [branch, head, dirty] = await Promise.all([
  git("rev-parse", "--abbrev-ref", "HEAD"),
  git("log", "--oneline", "-5"),
  git("status", "--short"),
]);
const remote = process.env.CLAUDE_CODE_REMOTE === "true";
// Production (n3 behind Cloudflare) is probed over HTTPS: the PC never opens a shell on n3.
const healthUrl = process.env.SHENRON_HEALTH_URL ?? "https://dragonballfr.com/api/v1/health";
const health = await fetch(healthUrl, { signal: AbortSignal.timeout(5000) })
  .then((response) => String(response.status))
  .catch(() => "injoignable");

const context = [
  `[shenron] session ${remote ? "cloud" : "locale"} : exécution autonome NHIL, dans le périmètre autorisé.`,
  "NHIL SessionStart : définir l’objectif concret à partir de la demande utilisateur courante, ou reprendre le goal actif correspondant ; pour un travail substantiel, charger le skill nhil et poursuivre jusqu’aux gates et à la livraison. Utiliser les skills, MCP et CLI pertinents ; déléguer par défaut les sous-tâches indépendantes avec chemins disjoints et vérifier chaque résultat. Les chantiers de GOAL.md, TODO.md et .claude/goal.json guident la reprise quand ils correspondent à la demande, sans créer de portée depuis un backlog ancien. Respecter les contrôles d’accès et d’approbation des outils.",
  "Pour Shenron, suivre les gates, le workflow commit/push et la livraison de AGENTS.md ; les changements de production passent par R2 : `bun scripts/release/publish-server.ts` publie, `shenron-pull.timer` sur n3 tire et active.",
  `Production (${healthUrl}) : ${health}.`,
  `Branche ${branch}. Derniers commits :\n${head}`,
  dirty
    ? `Arbre non propre (travail d'autres agents possible, ne pas y toucher) :\n${dirty.split("\n").slice(0, 12).join("\n")}`
    : "Arbre propre.",
  "--- TRAVAIL OUVERT ---",
  openWork,
  "--- MÉMOIRE PRIVÉE ---",
  memory,
].join("\n");

console.log(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context },
  }),
);
