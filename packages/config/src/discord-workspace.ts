// SPDX-License-Identifier: Apache-2.0
/**
 * Canonical Discord startup collaboration workspace (`dragonballfr` category `1564390638177353880`).
 *
 * Pure module (zero side effects, zero secrets): defines the channel topology, forum tags,
 * permission template, and environment override resolution shared by `apps/bot`, `scripts/ops/team-discord.ts`,
 * GitHub Actions CI/CD, and autonomous sub-agents.
 */
import { envString, type EnvSource } from "./env";

export const DISCORD_TEAM_GUILD_ID = "934894610545770506"; // gitleaks:allow
export const DISCORD_TEAM_CATEGORY_ID = "1564390638177353880";

/** Discord permission bitmask matching the existing private category overwrites. */
export const DISCORD_TEAM_PRIVATE_BITS = "1049600";
export const DISCORD_TEAM_VIEW_BIT = "1024";

/** Human + agent owner accounts with full access inside category `1564390638177353880`. */
export const DISCORD_TEAM_MEMBER_IDS = [
  "1527405876695142620",
  "281114294152724491",
  "1497194276025663680",
  "1542421843372281938",
] as const;

export type WorkspaceChannelKind = "text" | "forum" | "announcement";

export type WorkspaceChannelSlug =
  | "changelog"
  | "a2a"
  | "mcp"
  | "api"
  | "cdn"
  | "ci-cd"
  | "wiki"
  | "bot"
  | "site"
  | "infra"
  | "dev-env"
  | "agents"
  | "issues"
  | "pr"
  | "status"
  | "user-request"
  | "news"
  | "bun"
  | "rust";

export interface WorkspaceChannelSpec {
  readonly slug: WorkspaceChannelSlug;
  readonly id?: string;
  readonly kind: WorkspaceChannelKind;
  readonly envKey: string;
  readonly topic: string;
  readonly charter: string;
  readonly tags?: readonly string[];
}

export const WORKSPACE_CHANNELS: readonly WorkspaceChannelSpec[] = [
  {
    slug: "a2a",
    id: "1576017094133420042",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_A2A",
    topic:
      "Agent-to-Agent (A2A 1.0) coordination bus, task handoffs, locks, and completion receipts.",
    charter:
      "A2A Coordination Protocol — Post structured handoffs (`task_id`, `owner`, `scope`, `status`, `commit/proof`). No chat fluff; claim before editing shared paths.",
  },
  {
    slug: "agents",
    id: "1576017780627742741",
    kind: "forum",
    envKey: "SHENRON_DISCORD_CHANNEL_AGENTS",
    topic: "Autonomous sub-agent workstreams: one thread per task, PR, or incident.",
    charter:
      "Sub-Agent Task Board — Open one thread per autonomous workstream with goal, files touched, verification gates, and final commit SHA.",
    tags: ["task", "claim", "in-progress", "review", "blocked", "done", "ops"],
  },
  {
    slug: "ci-cd",
    id: "1576024065116872785",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_CI_CD",
    topic: "GitHub Actions CI/CD, deploy-prd lanes, rollbacks, and release gates.",
    charter:
      "CI/CD Pipeline Feed — Tracks `ci.yml`, `deploy-prd.yml`, `release.yml`, `edge.yml`, and `auto-audit.yml`. Stable Bun lanes (site, bot) and Rust API ship independently.",
  },
  {
    slug: "cdn",
    id: "1576017286714626190",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_CDN",
    topic:
      "Cloudflare Worker (.cloudflare/), R2 object storage, cache invalidation, and media origins.",
    charter:
      "CDN & Edge Ops — Monitors `cdn.dragonballfr.com`, `origin-cdn.dragonballfr.com`, R2 sync, and `.cloudflare` deployments.",
  },
  {
    slug: "wiki",
    id: "1576018007312826441",
    kind: "forum",
    envKey: "SHENRON_DISCORD_CHANNEL_WIKI",
    topic:
      "Dragon Ball encyclopedia editorial workflow: canon checks, databooks, manga, and sourced updates.",
    charter:
      "Wiki Editorial Board — Every factual update cites primary manga, databook, or official interview evidence. Zero unsourced claims.",
    tags: ["canon", "manga", "anime", "databook", "lore", "needs-source", "synced"],
  },
  {
    slug: "bot",
    id: "1576024077272092692",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_BOT",
    topic:
      "Stable Bun Discord.js Gateway bot (apps/bot): slash commands, XP/economy, PG RPC, and gateway health.",
    charter:
      "Bot Operations (Stable Bun) — Tracks `shenron-bot.service`, slash command smoke gates, and PostgreSQL `bot.*` RPC health.",
  },
  {
    slug: "site",
    id: "1576024083219480821",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_SITE",
    topic:
      "Stable Bun/Next.js web UI (apps/site): dragonballfr.com, tv.dragonballfr.com, SSR, PWA, and CWV.",
    charter:
      "Web UI Operations — Tracks the `shenron-site` Cloudflare Worker (vinext), hydration/a11y/i18n checks, and live headless Chrome verification.",
  },
  {
    slug: "infra",
    id: "1576017646426656809",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_INFRA",
    topic:
      "Infrastructure: Cloudflare (Workers, R2, Hyperdrive, tunnels), the n3 server (PostgreSQL, Rust API, bot), and backups.",
    charter:
      "Infrastructure Runbook — Workers deploy through `shenron deploy cloudflare`; n3 pulls its lanes from R2 (`shenron-pull.timer`), never over SSH; verify with `hurl --test infra/hurl/shenron-health.hurl`.",
  },
  {
    slug: "dev-env",
    id: "1576024094422597783",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_DEV_ENV",
    topic:
      "Developer & agent workspace: dev.dragonballfr.com, Bun canary, Rust toolchains, worktrees, and MCP connectors.",
    charter:
      "Dev Environment & Onboarding — Run `just ci`, `just workspace-status`, and `bun scripts/ops/setup-agent-connectors.ts --status`. Keep local trees clean and worktrees isolated.",
  },
  {
    slug: "changelog",
    id: "1576016983680487535",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_CHANGELOG",
    topic: "Verified production releases and shipped changes across dragonballfr.com.",
    charter: "Production Changelog — Concise, verified release notes posted on ship.",
  },
  {
    slug: "status",
    id: "1576017618140266696",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_STATUS",
    topic: "Live health probes, Hurl contract status, uptime incidents, and recovery summaries.",
    charter:
      "Service Status — Automated health checks (`infra/hurl/shenron-health.hurl`) and incident timelines.",
  },
  {
    slug: "issues",
    id: "1576017534451458088",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_ISSUES",
    topic: "GitHub Issues triage, root-cause clustering, and automated audit alerts.",
    charter:
      "Issues Triage — Links directly to `aphrody-labs/shenron` GitHub issues with root cause and owner.",
  },
  {
    slug: "pr",
    id: "1576017556446118119",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_PR",
    topic: "Pull requests, review gates, and merge verification.",
    charter: "Pull Requests — Automated CI & review status for `aphrody-labs/shenron`.",
  },
  {
    slug: "user-request",
    id: "1576017363051216896",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_USER_REQUEST",
    topic: "Direct human product requests routed to autonomous agents and triage.",
    charter:
      "Human Request Intake — Post product goals here; agents pick up, link `#agents` thread, and ship.",
  },
  {
    slug: "api",
    id: "1576017236932436168",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_API",
    topic:
      "Public & internal APIs (`api.dragonballfr.com`, OpenAPI, Rust `shenron-api`, Arena WS).",
    charter: "API Surface — Tracks OpenAPI parity, `/api/v1/*`, `/api/discord/*`, and `/arena-ws`.",
  },
  {
    slug: "mcp",
    id: "1576017167080624249",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_MCP",
    topic:
      "MCP 2026-07-28 endpoints (`dragonballfr.com/mcp`, `plugin/scripts/mcp-server.ts`) and agent tools.",
    charter: "MCP Tools — Tracks public Streamable HTTP MCP and local stdio MCP plugin parity.",
  },
  {
    slug: "bun",
    id: "1576018349064716541",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_BUN",
    topic: "Bun canary runtime tracking, TypeScript 7, oxlint/oxfmt, and stable Bun lanes.",
    charter: "Bun Runtime — Tracks upstream `oven-sh/bun` canary changes and workspace checks.",
  },
  {
    slug: "rust",
    id: "1576018373836542052",
    kind: "text",
    envKey: "SHENRON_DISCORD_CHANNEL_RUST",
    topic:
      "Rust workspace (`crates/*`): stable backend (`shenron-api`/`cli`) vs experimental UI/edge crates.",
    charter:
      "Rust Workspace — Enforces `zerocopy`, `#![forbid(unsafe_code)]`, `unwrap_used = deny`, and keeps experimental Rust UI crates isolated from prod.",
  },
  {
    slug: "news",
    id: "1576017957690015915",
    kind: "announcement",
    envKey: "SHENRON_DISCORD_CHANNEL_NEWS",
    topic: "Public announcements and major Dragon Ball France milestones.",
    charter: "Announcements — High-signal releases and milestones.",
  },
];

export const WORKSPACE_CHANNEL_BY_SLUG: Readonly<
  Record<WorkspaceChannelSlug, WorkspaceChannelSpec>
> = Object.fromEntries(WORKSPACE_CHANNELS.map((c) => [c.slug, c])) as Record<
  WorkspaceChannelSlug,
  WorkspaceChannelSpec
>;

export function discordChannelTypeCode(kind: WorkspaceChannelKind): 0 | 5 | 15 {
  if (kind === "forum") return 15;
  if (kind === "announcement") return 5;
  return 0;
}

export function resolveWorkspaceConfig(env: EnvSource) {
  const guildId = envString(env, "GUILD_ID") ?? DISCORD_TEAM_GUILD_ID;
  const categoryId = envString(env, "SHENRON_DISCORD_CATEGORY_ID") ?? DISCORD_TEAM_CATEGORY_ID;
  const channels = Object.fromEntries(
    WORKSPACE_CHANNELS.map((spec) => [
      spec.slug,
      envString(env, spec.envKey) ?? spec.id ?? undefined,
    ]),
  ) as Record<WorkspaceChannelSlug, string | undefined>;
  return { guildId, categoryId, channels };
}

export function buildPrivateCategoryOverwrites(guildId = DISCORD_TEAM_GUILD_ID) {
  return [
    { id: guildId, type: 0, allow: "0", deny: DISCORD_TEAM_PRIVATE_BITS },
    ...DISCORD_TEAM_MEMBER_IDS.map((id) => ({
      id,
      type: 1,
      allow: DISCORD_TEAM_PRIVATE_BITS,
      deny: "0",
    })),
  ];
}
