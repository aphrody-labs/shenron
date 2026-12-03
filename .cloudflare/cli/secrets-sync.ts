#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Keeps GitHub Actions secrets and Cloudflare Worker secrets in step. The declared names come from
 * infra/cloudflare.json (`cloudflare.workers.*.secrets`) and from every `secrets.NAME` reference in
 * .github/workflows; nothing else is listed here.
 *
 *   bun .cloudflare/cli/secrets-sync.ts check                         drift report, exit 1 on drift
 *   bun .cloudflare/cli/secrets-sync.ts to-cloudflare [--apply]       GitHub/env values -> Worker secrets
 *   bun .cloudflare/cli/secrets-sync.ts to-github --env-file <file> [--apply] [--dispatch]
 *                                                                     env values -> GitHub secrets, then
 *                                                                     run the secrets-sync workflow
 *
 * Neither GitHub nor Cloudflare reveals a stored value, so values travel from whatever process holds
 * them: inside Actions the job passes `toJSON(secrets)` as SHENRON_GITHUB_SECRETS; on an operator
 * machine only the dotenv file named by --env-file does, never the ambient shell (which may point at
 * another database).
 * Only names are ever printed.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { api } from "./cloudflare-ops";

const ROOT = resolve(import.meta.dir, "../..");
const WORKFLOW = "secrets-sync.yml";
/** Provided by GitHub Actions itself; never stored as a repository secret. */
const GITHUB_PROVIDED = new Set(["GITHUB_TOKEN", "github_token"]);

export type WorkerSpec = { name: string; secrets?: string[] };
export type SecretsManifest = {
  cloudflare: { accountEnv: string; workers: Record<string, WorkerSpec> };
};

export function workflowSecretNames(workflows: string[]): string[] {
  const names = new Set<string>();
  for (const text of workflows)
    for (const match of text.matchAll(/\bsecrets\.([A-Za-z_][A-Za-z0-9_]*)/g))
      if (!GITHUB_PROVIDED.has(match[1])) names.add(match[1]);
  return [...names].sort();
}

/** Every name GitHub must hold: workflow references plus every Worker secret (GitHub is the source). */
export function expectedGithubSecrets(manifest: SecretsManifest, workflows: string[]): string[] {
  const names = new Set(workflowSecretNames(workflows));
  for (const worker of Object.values(manifest.cloudflare.workers))
    for (const name of worker.secrets ?? []) names.add(name);
  return [...names].sort();
}

export type Drift = {
  githubMissing: string[];
  workers: Record<string, { missing: string[]; undeclared: string[] }>;
};

export function drift(
  manifest: SecretsManifest,
  workflows: string[],
  githubNames: string[],
  workerNames: Record<string, string[]>,
): Drift {
  const github = new Set(githubNames);
  const workers: Drift["workers"] = {};
  for (const worker of Object.values(manifest.cloudflare.workers)) {
    const declared = new Set(worker.secrets ?? []);
    const live = new Set(workerNames[worker.name] ?? []);
    workers[worker.name] = {
      missing: [...declared].filter((n) => !live.has(n)).sort(),
      undeclared: [...live].filter((n) => !declared.has(n)).sort(),
    };
  }
  return {
    githubMissing: expectedGithubSecrets(manifest, workflows).filter((n) => !github.has(n)),
    workers,
  };
}

export function hasDrift(d: Drift): boolean {
  return (
    d.githubMissing.length > 0 ||
    Object.values(d.workers).some((w) => w.missing.length > 0 || w.undeclared.length > 0)
  );
}

/** Secret values handed over by Actions (`toJSON(secrets)`), else undefined. */
export function actionsSecrets(raw: string | undefined): Record<string, string> | undefined {
  if (!raw) return undefined;
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed))
    if (typeof v === "string" && v !== "" && !GITHUB_PROVIDED.has(k)) out[k] = v;
  return out;
}

async function loadManifest(): Promise<SecretsManifest> {
  return (await Bun.file(resolve(ROOT, "infra/cloudflare.json")).json()) as SecretsManifest;
}

async function loadWorkflows(): Promise<string[]> {
  const glob = new Bun.Glob("*.{yml,yaml}");
  const dir = resolve(ROOT, ".github/workflows");
  const texts: string[] = [];
  for await (const file of glob.scan(dir)) texts.push(await Bun.file(resolve(dir, file)).text());
  return texts;
}

/** owner/name of the GitHub repository: GITHUB_REPOSITORY in Actions, else the first GitHub fetch remote. */
export function repoSlug(env = process.env.GITHUB_REPOSITORY, origin?: string): string {
  if (env) return env;
  const url =
    origin ??
    Bun.spawnSync(["git", "remote", "-v"], { cwd: ROOT })
      .stdout.toString()
      .split("\n")
      .find((l) => l.includes("github.com") && l.endsWith("(fetch)"))
      ?.split(/\s+/)[1] ??
    "";
  const match = url.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/);
  if (!match) throw new Error("no GitHub remote; set GITHUB_REPOSITORY");
  return match[1];
}

function gh(args: string[], stdin?: string): string {
  const p = Bun.spawnSync(["gh", ...args, "-R", repoSlug()], {
    cwd: ROOT,
    stdin: stdin === undefined ? "ignore" : new TextEncoder().encode(stdin),
    stdout: "pipe",
    stderr: "pipe",
  });
  if (p.exitCode !== 0)
    throw new Error(`gh ${args[0]} ${args[1] ?? ""} failed (exit ${p.exitCode})`);
  return p.stdout.toString();
}

/**
 * Values of one dotenv file, parsed by Bun itself in a child started with an empty environment in an
 * empty directory, so neither the operator shell nor a stray .env leaks in.
 */
export function readEnvFile(path: string): Record<string, string> {
  const cwd = mkdtempSync(join(tmpdir(), "secrets-sync-"));
  try {
    const p = Bun.spawnSync(
      [
        process.execPath,
        `--env-file=${path}`,
        "-e",
        "process.stdout.write(JSON.stringify(process.env))",
      ],
      { cwd, env: {}, stdout: "pipe", stderr: "pipe" },
    );
    if (p.exitCode !== 0) throw new Error(`cannot read env file (exit ${p.exitCode})`);
    const parsed = JSON.parse(p.stdout.toString()) as Record<string, string>;
    return Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== ""));
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function cloudflareContext(manifest: SecretsManifest): {
  token: string;
  account: string;
} {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  const account = process.env[manifest.cloudflare.accountEnv];
  if (!token || !account)
    throw new Error(`CLOUDFLARE_API_TOKEN and ${manifest.cloudflare.accountEnv} are required`);
  return { token, account };
}

async function liveWorkerSecrets(manifest: SecretsManifest): Promise<Record<string, string[]>> {
  const { token, account } = cloudflareContext(manifest);
  const out: Record<string, string[]> = {};
  for (const worker of Object.values(manifest.cloudflare.workers)) {
    const list = (await api(
      token,
      `/accounts/${account}/workers/scripts/${worker.name}/secrets`,
    )) as Array<{ name: string }>;
    out[worker.name] = list.map((s) => s.name).sort();
  }
  return out;
}

export async function run(argv: string[]): Promise<number> {
  const [mode, ...flags] = argv;
  const apply = flags.includes("--apply");
  const manifest = await loadManifest();
  const workflows = await loadWorkflows();
  const fromActions = actionsSecrets(process.env.SHENRON_GITHUB_SECRETS);
  const valueOf = (name: string) => fromActions?.[name] ?? process.env[name] ?? undefined;

  if (mode === "check") {
    const githubNames = fromActions
      ? Object.keys(fromActions)
      : gh(["secret", "list", "--json", "name", "-q", ".[].name"]).split("\n").filter(Boolean);
    const report = drift(manifest, workflows, githubNames, await liveWorkerSecrets(manifest));
    console.log(JSON.stringify({ mode, drift: hasDrift(report), ...report }));
    return hasDrift(report) ? 1 : 0;
  }

  if (mode === "to-cloudflare") {
    const { token, account } = cloudflareContext(manifest);
    const pushed: string[] = [];
    const absent: string[] = [];
    for (const worker of Object.values(manifest.cloudflare.workers))
      for (const name of worker.secrets ?? []) {
        const text = valueOf(name);
        if (!text) {
          absent.push(`${worker.name}:${name}`);
          continue;
        }
        if (apply)
          await api(token, `/accounts/${account}/workers/scripts/${worker.name}/secrets`, "PUT", {
            name,
            text,
            type: "secret_text",
          });
        pushed.push(`${worker.name}:${name}`);
      }
    console.log(JSON.stringify({ mode, apply, pushed, absent }));
    return 0;
  }

  if (mode === "to-github") {
    const fileFlag = flags.indexOf("--env-file");
    const file = fileFlag >= 0 ? flags[fileFlag + 1] : undefined;
    if (!file) {
      console.error(
        "to-github needs --env-file <file>; the ambient shell environment is never used",
      );
      return 2;
    }
    const values = readEnvFile(resolve(file));
    const pushed: string[] = [];
    const absent: string[] = [];
    for (const name of expectedGithubSecrets(manifest, workflows)) {
      const value = values[name];
      if (!value) {
        absent.push(name);
        continue;
      }
      if (apply) gh(["secret", "set", name], value);
      pushed.push(name);
    }
    const dispatched = apply && flags.includes("--dispatch") && pushed.length > 0;
    if (dispatched) gh(["workflow", "run", WORKFLOW]);
    console.log(JSON.stringify({ mode, apply, pushed, absent, dispatched }));
    return 0;
  }

  console.error(
    "usage: secrets-sync.ts check | to-cloudflare [--apply] | to-github --env-file <file> [--apply] [--dispatch]",
  );
  return 2;
}

if (import.meta.main) process.exit(await run(process.argv.slice(2)));
