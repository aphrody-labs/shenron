import { z } from "zod";
import { botApiBaseUrl, CDN_ORIGIN, DOCS_ORIGIN } from "@/lib/config";
import { env } from "@/lib/env";
import { isAdminOrToken } from "@/lib/admin-guard";
import {
  CacheHealth,
  DashboardBots,
  DatabaseHealth,
  type LiveDashboardResponse,
  type LiveService,
} from "@/lib/admin-dashboard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ServiceProbe = LiveService;
type LivePayload = LiveDashboardResponse;

// Brief private snapshot cache; every caller is authorized before cache access.
let cachedPayload: { data: LivePayload; expiresAt: number } | null = null;
const CACHE_TTL_MS = 6_000;
const PROBE_TIMEOUT_MS = 3_000;

const V1HealthSchema = z.object({
  ok: z.boolean(),
  status: z.string(),
  service: z.string().optional(),
  version: z.string().default("unknown"),
  runtime: z.string().default("rust"),
  database: DatabaseHealth,
  cache: CacheHealth,
});

const LocalHealthSchema = z.object({
  ok: z.boolean(),
  corpusDocs: z.number().finite().nonnegative().optional(),
  groups: z
    .object({
      mcp: z.boolean().optional(),
    })
    .optional(),
});

const DocsHealthSchema = z.object({
  ok: z.boolean(),
});

const ArenaHealthSchema = z.object({
  ok: z.boolean(),
  runtime: z.string().optional(),
});

function resolveApiOrigin(): string {
  const host = env.SHENRON_HOST_URL?.trim();
  return (host || botApiBaseUrl()).replace(/\/+$/, "");
}

async function fetchTimed(
  url: string,
  headers?: HeadersInit,
  timeoutMs = PROBE_TIMEOUT_MS,
): Promise<{ response: Response; latencyMs: number } | { error: true; latencyMs: number }> {
  const started = performance.now();
  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { response, latencyMs: Math.round(performance.now() - started) };
  } catch {
    return { error: true, latencyMs: Math.round(performance.now() - started) };
  }
}

async function probeApiDatabaseRedis(apiOrigin: string): Promise<{
  api: ServiceProbe;
  database: ServiceProbe;
  redis: ServiceProbe;
  runtime: {
    runtime: string;
    version: string;
    cacheBackend: string;
    cacheEntries: number;
  } | null;
}> {
  const result = await fetchTimed(`${apiOrigin}/api/v1/health`);
  if ("error" in result) {
    return {
      api: {
        id: "api",
        label: "shenron-api",
        state: "down",
        latencyMs: result.latencyMs,
        detail: "probe_unavailable",
      },
      database: {
        id: "database",
        label: "PostgreSQL",
        state: "unknown",
        latencyMs: null,
        detail: "api_unreachable",
      },
      redis: {
        id: "redis",
        label: "Redis 8",
        state: "unknown",
        latencyMs: null,
        detail: "api_unreachable",
      },
      runtime: null,
    };
  }

  if (!result.response.ok) {
    const detail = `HTTP ${result.response.status}`;
    return {
      api: {
        id: "api",
        label: "shenron-api",
        state: "degraded",
        latencyMs: result.latencyMs,
        detail,
      },
      database: {
        id: "database",
        label: "PostgreSQL",
        state: "unknown",
        latencyMs: null,
        detail: "api_unreachable",
      },
      redis: {
        id: "redis",
        label: "Redis 8",
        state: "unknown",
        latencyMs: null,
        detail: "api_unreachable",
      },
      runtime: null,
    };
  }

  const json = await result.response.json().catch(() => null);
  const parsed = V1HealthSchema.safeParse(json);
  if (!parsed.success) {
    return {
      api: {
        id: "api",
        label: "shenron-api",
        state: "degraded",
        latencyMs: result.latencyMs,
        detail: "invalid_response",
      },
      database: {
        id: "database",
        label: "PostgreSQL",
        state: "unknown",
        latencyMs: null,
        detail: "invalid_response",
      },
      redis: {
        id: "redis",
        label: "Redis 8",
        state: "unknown",
        latencyMs: null,
        detail: "invalid_response",
      },
      runtime: null,
    };
  }

  const data = parsed.data;
  const apiOk = data.ok && data.status === "ok";
  const dbOk = data.database.configured && data.database.connected;
  const redisOk = data.cache.connected;

  return {
    api: {
      id: "api",
      label: "shenron-api",
      state: apiOk ? "ok" : "degraded",
      latencyMs: result.latencyMs,
      detail: apiOk ? "response_ok" : "service_degraded",
    },
    database: {
      id: "database",
      label: "PostgreSQL",
      state: dbOk ? "ok" : data.database.configured ? "down" : "degraded",
      latencyMs: data.database.latencyMs,
      detail: dbOk ? "database_ok" : "database_failed",
    },
    redis: {
      id: "redis",
      label: data.cache.backend || "Redis 8",
      state: redisOk ? "ok" : "down",
      latencyMs: result.latencyMs,
      detail: redisOk ? "redis_ok" : "redis_failed",
    },
    runtime: {
      runtime: data.runtime,
      version: data.version,
      cacheBackend: data.cache.backend,
      cacheEntries: data.cache.memoryEntries,
    },
  };
}

async function probeBot(apiOrigin: string, token: string | undefined): Promise<ServiceProbe> {
  const headers = token ? { authorization: `Bearer ${token}` } : undefined;
  const result = await fetchTimed(`${apiOrigin}/api/bots`, headers);
  if ("error" in result) {
    return {
      id: "bot",
      label: "Discord Bot",
      state: "down",
      latencyMs: result.latencyMs,
      detail: "probe_unavailable",
    };
  }
  if (!result.response.ok) {
    return {
      id: "bot",
      label: "Discord Bot",
      state:
        result.response.status === 401 || result.response.status === 503 ? "unknown" : "degraded",
      latencyMs: result.latencyMs,
      detail:
        result.response.status === 401 || result.response.status === 503
          ? "admin_unconfigured"
          : `HTTP ${result.response.status}`,
    };
  }
  const parsed = DashboardBots.safeParse(await result.response.json().catch(() => null));
  if (!parsed.success) {
    return {
      id: "bot",
      label: "Discord Bot",
      state: "degraded",
      latencyMs: result.latencyMs,
      detail: "invalid_response",
    };
  }
  const bots = parsed.data.bots;
  const allOnline = bots.length > 0 && bots.every((bot) => bot.status === "online");
  return {
    id: "bot",
    label: "Discord Bot",
    state: allOnline ? "ok" : bots.length === 0 ? "down" : "degraded",
    latencyMs: result.latencyMs,
    detail: allOnline ? "response_ok" : "bot_offline",
  };
}

async function probeMcp(apiOrigin: string): Promise<{
  probe: ServiceProbe;
  corpusDocs: number | null;
}> {
  const result = await fetchTimed(`${apiOrigin}/api/local/health`);
  if ("error" in result) {
    return {
      probe: {
        id: "mcp",
        label: "shenron-mcp",
        state: "down",
        latencyMs: result.latencyMs,
        detail: "probe_unavailable",
      },
      corpusDocs: null,
    };
  }
  if (!result.response.ok) {
    return {
      probe: {
        id: "mcp",
        label: "shenron-mcp",
        state: "degraded",
        latencyMs: result.latencyMs,
        detail: `HTTP ${result.response.status}`,
      },
      corpusDocs: null,
    };
  }
  const parsed = LocalHealthSchema.safeParse(await result.response.json().catch(() => null));
  if (!parsed.success) {
    return {
      probe: {
        id: "mcp",
        label: "shenron-mcp",
        state: "degraded",
        latencyMs: result.latencyMs,
        detail: "invalid_response",
      },
      corpusDocs: null,
    };
  }
  const mcpReady = parsed.data.ok && parsed.data.groups?.mcp === true;
  return {
    probe: {
      id: "mcp",
      label: "shenron-mcp",
      state: mcpReady ? "ok" : "degraded",
      latencyMs: result.latencyMs,
      detail: mcpReady ? "response_ok" : "service_degraded",
    },
    corpusDocs: parsed.data.corpusDocs ?? null,
  };
}

async function probeDocs(): Promise<ServiceProbe> {
  const result = await fetchTimed(`${DOCS_ORIGIN}/health`);
  if ("error" in result) {
    return {
      id: "docs",
      label: "shenron-docs",
      state: "down",
      latencyMs: result.latencyMs,
      detail: "probe_unavailable",
    };
  }
  if (!result.response.ok) {
    return {
      id: "docs",
      label: "shenron-docs",
      state: "degraded",
      latencyMs: result.latencyMs,
      detail: `HTTP ${result.response.status}`,
    };
  }
  const parsed = DocsHealthSchema.safeParse(await result.response.json().catch(() => null));
  const ok = parsed.success && parsed.data.ok;
  return {
    id: "docs",
    label: "shenron-docs",
    state: ok ? "ok" : "degraded",
    latencyMs: result.latencyMs,
    detail: ok ? "response_ok" : "invalid_response",
  };
}

async function probeCdn(): Promise<ServiceProbe> {
  const result = await fetchTimed(`${CDN_ORIGIN}/health`);
  if ("error" in result) {
    return {
      id: "cdn",
      label: "shenron-cdn",
      state: "down",
      latencyMs: result.latencyMs,
      detail: "probe_unavailable",
    };
  }
  if (!result.response.ok) {
    return {
      id: "cdn",
      label: "shenron-cdn",
      state: "degraded",
      latencyMs: result.latencyMs,
      detail: `HTTP ${result.response.status}`,
    };
  }
  const body = (await result.response.text().catch(() => "")).trim().toLowerCase();
  const ok = body.includes("ok");
  return {
    id: "cdn",
    label: "shenron-cdn",
    state: ok ? "ok" : "degraded",
    latencyMs: result.latencyMs,
    detail: ok ? "response_ok" : "invalid_response",
  };
}

async function probeArena(apiOrigin: string): Promise<ServiceProbe> {
  const result = await fetchTimed(`${apiOrigin}/arena-ws/health`);
  if ("error" in result) {
    return {
      id: "arena",
      label: "Arena WS",
      state: "down",
      latencyMs: result.latencyMs,
      detail: "probe_unavailable",
    };
  }
  if (!result.response.ok) {
    return {
      id: "arena",
      label: "Arena WS",
      state: "degraded",
      latencyMs: result.latencyMs,
      detail: `HTTP ${result.response.status}`,
    };
  }
  const parsed = ArenaHealthSchema.safeParse(await result.response.json().catch(() => null));
  const ok = parsed.success && parsed.data.ok;
  return {
    id: "arena",
    label: "Arena WS",
    state: ok ? "ok" : "degraded",
    latencyMs: result.latencyMs,
    detail: ok ? "response_ok" : "invalid_response",
  };
}

export async function GET(req: Request) {
  if (!(await isAdminOrToken(req))) {
    return Response.json({ error: "Accès réservé aux administrateurs." }, { status: 403 });
  }

  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  const now = Date.now();
  if (!fresh && cachedPayload && now < cachedPayload.expiresAt) {
    return Response.json(cachedPayload.data, {
      headers: { "cache-control": "private, no-store, max-age=0" },
    });
  }

  const apiOrigin = resolveApiOrigin();
  const token = env.SHENRON_ADMIN_TOKEN?.trim();

  const [core, bot, mcp, docs, cdn, arena] = await Promise.all([
    probeApiDatabaseRedis(apiOrigin),
    probeBot(apiOrigin, token),
    probeMcp(apiOrigin),
    probeDocs(),
    probeCdn(),
    probeArena(apiOrigin),
  ]);

  const payload: LivePayload = {
    services: [core.api, core.database, core.redis, bot, mcp.probe, docs, cdn, arena],
    runtime: core.runtime
      ? {
          ...core.runtime,
          corpusDocs: mcp.corpusDocs,
        }
      : null,
    sampledAt: new Date().toISOString(),
    refreshAfterMs: 10_000,
  };

  cachedPayload = {
    data: payload,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };

  return Response.json(payload, {
    headers: { "cache-control": "private, no-store, max-age=0" },
  });
}
