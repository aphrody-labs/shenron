#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Active upstream `oven-sh/bun` canary evolution & changelog tracker.
 *
 * Compares the locally running `bun --revision` commit against upstream `oven-sh/bun`
 * `main`, groups commits affecting Shenron runtime areas (`aot`, `redis`, `postgres`,
 * `serve`, `bundler`, `s3`, `sqlite`, `diff`, `syscall`, `webkit`), and optionally
 * upgrades to the newest upstream canary binary (`--upgrade`).
 *
 * Usage:
 *   bun scripts/ops/bun-canary-watch.ts [--limit 25] [--json] [--markdown] [--upgrade]
 */
/** Channel and commit of `bun --revision`: `1.4.6-canary.1+6bd9289db` is canary. */
export function bunBuildOf(revision: string): { channel: string; commit: string } {
  const text = revision.trim();
  if (!text) return { channel: "", commit: "" };
  return {
    channel: text.includes("-canary") ? "canary" : "stable",
    commit: text.split("+")[1]?.trim() ?? "",
  };
}

export type CanarySubsystem =
  | "aot-compiler"
  | "redis"
  | "postgres"
  | "http-serve"
  | "bundler"
  | "s3-archive"
  | "sqlite"
  | "diff-utils"
  | "security-syscall"
  | "webkit-rsc"
  | "runtime";

export interface CanaryChangelogCommit {
  sha: string;
  shortSha: string;
  date: string;
  subject: string;
  subsystem: CanarySubsystem;
  impactHigh: boolean;
}

export interface CanaryWatchReport {
  localVersion: string;
  localRevision: string;
  localChannel: string;
  localCommit: string;
  upstreamHeadSha: string;
  aheadBy: number;
  commits: CanaryChangelogCommit[];
  highlights: Record<CanarySubsystem, number>;
}

const SUBSYSTEM_RULES: ReadonlyArray<{
  subsystem: CanarySubsystem;
  pattern: RegExp;
  highImpact?: boolean;
}> = [
  { subsystem: "aot-compiler", pattern: /\b(aot|bytecode|compile|codegen)\b/i, highImpact: true },
  { subsystem: "redis", pattern: /\b(redis|valkey)\b/i, highImpact: true },
  { subsystem: "postgres", pattern: /\b(postgres|pg|sql)\b/i, highImpact: true },
  {
    subsystem: "http-serve",
    pattern: /\b(serve|http\/?2|http\/?3|fetch|websocket|tls)\b/i,
    highImpact: true,
  },
  { subsystem: "bundler", pattern: /\b(bundler|transpil|css|resolver|minify)\b/i },
  { subsystem: "s3-archive", pattern: /\b(s3|zstd|archive|zip|gzip|deflate)\b/i },
  { subsystem: "sqlite", pattern: /\b(sqlite)\b/i },
  { subsystem: "diff-utils", pattern: /\b(bun\.diff|diff|patch)\b/i },
  {
    subsystem: "security-syscall",
    pattern: /\b(mincore|seccomp|syscall|sandbox|lto)\b/i,
    highImpact: true,
  },
  { subsystem: "webkit-rsc", pattern: /\b(webkit|jsc|regexp|react)\b/i },
];

/** Classify a commit headline into the Shenron-relevant Bun subsystem. */
export function classifyCanaryCommit(subject: string): {
  subsystem: CanarySubsystem;
  impactHigh: boolean;
} {
  for (const rule of SUBSYSTEM_RULES) {
    if (rule.pattern.test(subject)) {
      return { subsystem: rule.subsystem, impactHigh: Boolean(rule.highImpact) };
    }
  }
  return { subsystem: "runtime", impactHigh: false };
}

/** Build a summary count per subsystem and format human/Markdown output. */
export function formatCanaryReportMarkdown(report: CanaryWatchReport): string {
  const lines: string[] = [
    `# Bun Upstream Canary Watch (\`oven-sh/bun\`)`,
    ``,
    `- Local: \`${report.localVersion}\` (\`${report.localRevision}\`, channel \`${report.localChannel}\`)`,
    `- Upstream \`main\` commits ahead: **${report.aheadBy}**`,
    ``,
  ];
  if (report.commits.length === 0) {
    lines.push(`Already at latest upstream canary commit \`${report.localCommit}\`.`);
    return `${lines.join("\n")}\n`;
  }
  const active = Object.entries(report.highlights)
    .filter(([, count]) => count > 0)
    .map(([name, count]) => `\`${name}\`: ${count}`);
  if (active.length > 0) {
    lines.push(`## Impacted Subsystems`, ``, active.join(" | "), ``);
  }
  lines.push(`## Latest Upstream Commits (${report.commits.length} shown)`, ``);
  for (const c of report.commits) {
    const marker = c.impactHigh ? "[HIGH] " : "";
    lines.push(
      `- ${marker}\`${c.shortSha}\` (${c.subsystem}, ${c.date.slice(0, 10)}): ${c.subject}`,
    );
  }
  return `${lines.join("\n")}\n`;
}

async function fetchJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

/** Read CLI `--revision` output (e.g. `1.4.6-canary.1+6bd9289db`) with `Bun.revision` fallback. */
export function readLocalBunRevision(): { revision: string; channel: string; commit: string } {
  const proc = Bun.spawnSync([process.execPath, "--revision"], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const cliRevision = proc.exitCode === 0 ? proc.stdout.toString().trim() : "";
  const parsed = bunBuildOf(cliRevision);
  if (parsed.commit) {
    return {
      revision: cliRevision,
      channel: parsed.channel || "unknown",
      commit: parsed.commit,
    };
  }
  return {
    revision: Bun.revision,
    channel: "unknown",
    commit: Bun.revision.trim(),
  };
}

/** Query `oven-sh/bun` for commits since `localCommit`. */
export async function fetchCanaryReport(limit = 25): Promise<CanaryWatchReport> {
  const localVersion = Bun.version;
  const local = readLocalBunRevision();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "shenron-canary-watch",
  };
  const token = process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;

  type GitHubCommit = {
    sha: string;
    commit: { committer?: { date?: string }; message?: string };
  };

  let aheadBy = 0;
  let upstreamHeadSha = "";
  let rawCommits: GitHubCommit[] = [];

  if (local.commit) {
    try {
      const compare = await fetchJson<{
        ahead_by?: number;
        total_commits?: number;
        commits?: GitHubCommit[];
      }>(`https://api.github.com/repos/oven-sh/bun/compare/${local.commit}...main`, headers);
      aheadBy = compare.ahead_by ?? 0;
      const list = compare.commits ?? [];
      upstreamHeadSha = list[list.length - 1]?.sha ?? local.commit;
      rawCommits = list.slice(-limit).toReversed();
    } catch {
      // Fallback to listing main head commits when base commit is truncated/force-pushed.
    }
  }

  if (rawCommits.length === 0 && (!local.commit || aheadBy === 0)) {
    const recent = await fetchJson<GitHubCommit[]>(
      `https://api.github.com/repos/oven-sh/bun/commits?sha=main&per_page=${Math.min(limit, 30)}`,
      headers,
    );
    upstreamHeadSha = recent[0]?.sha ?? upstreamHeadSha;
    if (local.commit && upstreamHeadSha.startsWith(local.commit)) {
      aheadBy = 0;
      rawCommits = [];
    } else {
      rawCommits = recent;
      aheadBy = aheadBy || recent.length;
    }
  }

  const highlights: Record<CanarySubsystem, number> = {
    "aot-compiler": 0,
    redis: 0,
    postgres: 0,
    "http-serve": 0,
    bundler: 0,
    "s3-archive": 0,
    sqlite: 0,
    "diff-utils": 0,
    "security-syscall": 0,
    "webkit-rsc": 0,
    runtime: 0,
  };

  const commits: CanaryChangelogCommit[] = rawCommits.map((item) => {
    const subject = (item.commit.message ?? "").split("\n")[0] ?? "";
    const { subsystem, impactHigh } = classifyCanaryCommit(subject);
    highlights[subsystem]++;
    return {
      sha: item.sha,
      shortSha: item.sha.slice(0, 9),
      date: item.commit.committer?.date ?? "",
      subject,
      subsystem,
      impactHigh,
    };
  });

  return {
    localVersion,
    localRevision: local.revision,
    localChannel: local.channel,
    localCommit: local.commit,
    upstreamHeadSha,
    aheadBy,
    commits,
    highlights,
  };
}

async function runUpgrade(): Promise<void> {
  const proc = Bun.spawn(["bun", "upgrade", "--canary"], {
    stdout: "inherit",
    stderr: "inherit",
  });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`bun upgrade --canary exited with code ${code}`);
}

async function main(argv: string[]): Promise<void> {
  if (argv.includes("--upgrade")) {
    await runUpgrade();
  }
  const limitIndex = argv.indexOf("--limit");
  const limit =
    limitIndex >= 0 ? Math.max(1, Math.min(100, Number(argv[limitIndex + 1]) || 25)) : 25;
  const report = await fetchCanaryReport(limit);
  if (argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  process.stdout.write(formatCanaryReportMarkdown(report));
}

if (import.meta.main) {
  await main(process.argv.slice(2));
}
