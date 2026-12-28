// SPDX-License-Identifier: Apache-2.0
/**
 * ZeroClaw Gateway client for the living voice agent.
 *
 * Connects to a ZeroClaw daemon (`http(s)://<host>:42617`, e.g. APHRODY on the WireGuard mesh
 * `http://10.200.77.2:42617` or local loopback `http://127.0.0.1:42617`):
 *  - `GET /health` and `GET /api/agents/available` for liveness and active agent discovery;
 *  - `ws(s)://<host>/ws/chat?session_id=<id>&agent=<alias>` using subprotocol `zeroclaw.v1`
 *    (plus `bearer.<token>` when a token is configured) for streaming turns, reasoning traces,
 *    persistent SQLite hybrid memory, and live MCP tool execution.
 */

export interface ZeroClawConfig {
  readonly baseUrl: string;
  readonly agentAlias: string;
  readonly token?: string | null;
  readonly timeoutMs?: number;
}

export type ZeroClawDelta =
  | { readonly kind: "thinking"; readonly text: string }
  | { readonly kind: "chunk"; readonly text: string }
  | { readonly kind: "chunk_reset" }
  | { readonly kind: "tool_call"; readonly id: string; readonly name: string }
  | {
      readonly kind: "tool_result";
      readonly id: string;
      readonly name: string;
      readonly status: "done" | "error";
      readonly summary?: string;
    };

export interface ZeroClawTurnRequest {
  readonly sessionId: string;
  readonly content: string;
  readonly agentAlias?: string;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: ZeroClawDelta) => void;
}

export interface ZeroClawTurnResult {
  readonly ok: true;
  readonly content: string;
  readonly thinking?: string;
  readonly hadToolCall: boolean;
}

export interface ZeroClawTurnFailure {
  readonly ok: false;
  readonly reason: "aborted" | "timeout" | "unreachable" | "protocol" | "error";
  readonly detail: string;
}

export type ZeroClawOutcome = ZeroClawTurnResult | ZeroClawTurnFailure;

export interface ZeroClawHealth {
  readonly ok: boolean;
  readonly version?: string;
  readonly model?: string;
  readonly agents: readonly string[];
}

export interface ZeroClawSocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(
    type: "open" | "close" | "error" | "message",
    listener: (ev: unknown) => void,
  ): void;
}

export interface ZeroClawPort {
  readonly configured: boolean;
  health(): Promise<ZeroClawHealth>;
  runTurn(request: ZeroClawTurnRequest): Promise<ZeroClawOutcome>;
}

export interface ZeroClawClientOptions {
  readonly fetch?: typeof fetch;
  readonly createSocket?: (url: string, protocols: string[]) => ZeroClawSocketLike;
}

const DEFAULT_TIMEOUT_MS = 60_000;
const HEALTH_TIMEOUT_MS = 3_000;

function wsBaseUrl(httpUrl: string): string {
  const parsed = new URL(httpUrl);
  parsed.protocol = parsed.protocol === "https:" ? "wss:" : "ws:";
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

function summarizeOutput(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text =
    typeof value === "string"
      ? value
      : (() => {
          try {
            return JSON.stringify(value);
          } catch {
            return String(value);
          }
        })();
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) return undefined;
  return compact.length > 240 ? `${compact.slice(0, 237)}...` : compact;
}

function defaultSocketFactory(url: string, protocols: string[]): ZeroClawSocketLike {
  return new WebSocket(url, protocols) as unknown as ZeroClawSocketLike;
}

export function createZeroClawClient(
  config: ZeroClawConfig,
  options: ZeroClawClientOptions = {},
): ZeroClawPort {
  const base = config.baseUrl.replace(/\/+$/, "");
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const doFetch = options.fetch ?? globalThis.fetch;
  const makeSocket = options.createSocket ?? defaultSocketFactory;

  function authHeaders(): Record<string, string> {
    const out: Record<string, string> = { accept: "application/json" };
    if (config.token) out.authorization = `Bearer ${config.token}`;
    return out;
  }

  return {
    configured: true,

    async health(): Promise<ZeroClawHealth> {
      try {
        const [healthRes, statusRes, agentsRes] = await Promise.all([
          doFetch(`${base}/health`, {
            headers: authHeaders(),
            signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
          }).catch(() => null),
          doFetch(`${base}/api/status`, {
            headers: authHeaders(),
            signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
          }).catch(() => null),
          doFetch(`${base}/api/agents/available`, {
            headers: authHeaders(),
            signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
          }).catch(() => null),
        ]);

        if (!healthRes?.ok) return { ok: false, agents: [] };
        const healthBody = (await healthRes.json().catch(() => null)) as { status?: string } | null;
        if (healthBody?.status !== "ok") return { ok: false, agents: [] };

        const statusBody = statusRes?.ok
          ? ((await statusRes.json().catch(() => null)) as {
              version?: string;
              model?: string;
            } | null)
          : null;
        const agentsBody = agentsRes?.ok
          ? ((await agentsRes.json().catch(() => null)) as {
              agents?: Array<{ alias?: string; enabled?: boolean }>;
            } | null)
          : null;
        const agents = (agentsBody?.agents ?? [])
          .filter((entry) => entry.enabled !== false && typeof entry.alias === "string")
          .map((entry) => entry.alias as string);

        return {
          ok: true,
          version: statusBody?.version,
          model: statusBody?.model,
          agents,
        };
      } catch {
        return { ok: false, agents: [] };
      }
    },

    runTurn(request: ZeroClawTurnRequest): Promise<ZeroClawOutcome> {
      if (request.signal?.aborted) {
        return Promise.resolve({ ok: false, reason: "aborted", detail: "turn aborted" });
      }

      const params = new URLSearchParams();
      params.set("session_id", request.sessionId);
      params.set("agent", request.agentAlias ?? config.agentAlias);
      const url = `${wsBaseUrl(base)}/ws/chat?${params.toString()}`;
      const protocols = ["zeroclaw.v1"];
      if (config.token) protocols.push(`bearer.${config.token}`);

      return new Promise<ZeroClawOutcome>((resolve) => {
        let settled = false;
        let pendingContent = "";
        let pendingThinking = "";
        let capturedThinking = "";
        let hadToolCall = false;
        let toolSeq = 0;
        let socket: ZeroClawSocketLike;

        const finish = (outcome: ZeroClawOutcome) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          request.signal?.removeEventListener("abort", onAbort);
          try {
            socket?.close(1000, "turn finished");
          } catch {
            // Socket may already be closed.
          }
          resolve(outcome);
        };

        const onAbort = () => {
          finish({ ok: false, reason: "aborted", detail: "turn aborted by voice room" });
        };

        const timer = setTimeout(() => {
          finish({
            ok: false,
            reason: "timeout",
            detail: `zeroclaw turn timed out (${timeoutMs}ms)`,
          });
        }, timeoutMs);

        request.signal?.addEventListener("abort", onAbort, { once: true });

        try {
          socket = makeSocket(url, protocols);
        } catch (error) {
          finish({
            ok: false,
            reason: "unreachable",
            detail: error instanceof Error ? error.message : String(error),
          });
          return;
        }

        socket.addEventListener("open", () => {
          if (settled) return;
          try {
            socket.send(JSON.stringify({ type: "message", content: request.content }));
          } catch (error) {
            finish({
              ok: false,
              reason: "unreachable",
              detail: error instanceof Error ? error.message : String(error),
            });
          }
        });

        socket.addEventListener("message", (event) => {
          if (settled) return;
          const raw = (event as { data?: unknown })?.data;
          if (typeof raw !== "string") return;
          let frame: Record<string, unknown>;
          try {
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object") return;
            frame = parsed as Record<string, unknown>;
          } catch {
            return;
          }

          const type = typeof frame.type === "string" ? frame.type : "";
          switch (type) {
            case "thinking": {
              const chunk = typeof frame.content === "string" ? frame.content : "";
              if (chunk) {
                pendingThinking += chunk;
                request.onDelta?.({ kind: "thinking", text: chunk });
              }
              break;
            }
            case "chunk": {
              const chunk = typeof frame.content === "string" ? frame.content : "";
              if (chunk) {
                pendingContent += chunk;
                request.onDelta?.({ kind: "chunk", text: chunk });
              }
              break;
            }
            case "chunk_reset": {
              capturedThinking = pendingThinking;
              pendingContent = "";
              pendingThinking = "";
              request.onDelta?.({ kind: "chunk_reset" });
              break;
            }
            case "tool_call": {
              const name =
                typeof frame.name === "string" && frame.name.trim()
                  ? frame.name.trim()
                  : typeof frame.tool === "string" && frame.tool.trim()
                    ? frame.tool.trim()
                    : "";
              if (name) {
                hadToolCall = true;
                toolSeq += 1;
                const id =
                  typeof frame.id === "string" && frame.id.trim()
                    ? frame.id.trim()
                    : `tool-${toolSeq}`;
                request.onDelta?.({ kind: "tool_call", id, name });
              }
              break;
            }
            case "tool_result": {
              const name =
                typeof frame.name === "string" && frame.name.trim()
                  ? frame.name.trim()
                  : typeof frame.tool === "string" && frame.tool.trim()
                    ? frame.tool.trim()
                    : "tool";
              const id =
                typeof frame.id === "string" && frame.id.trim()
                  ? frame.id.trim()
                  : `tool-${Math.max(1, toolSeq)}`;
              const isError = frame.ok === false || frame.error === true;
              request.onDelta?.({
                kind: "tool_result",
                id,
                name,
                status: isError ? "error" : "done",
                summary: summarizeOutput(frame.output ?? frame.content ?? frame.result),
              });
              break;
            }
            case "done":
            case "message": {
              const full =
                typeof frame.full_response === "string"
                  ? frame.full_response
                  : typeof frame.content === "string"
                    ? frame.content
                    : pendingContent;
              const finalText = full.trim();
              const thinking = (capturedThinking || pendingThinking).trim() || undefined;
              if (!finalText && !hadToolCall) {
                finish({ ok: false, reason: "protocol", detail: "empty zeroclaw response" });
                return;
              }
              finish({
                ok: true,
                content: finalText || pendingContent.trim(),
                thinking,
                hadToolCall,
              });
              break;
            }
            case "aborted": {
              finish({ ok: false, reason: "aborted", detail: "zeroclaw aborted turn" });
              break;
            }
            case "error": {
              const detail =
                typeof frame.message === "string"
                  ? frame.message
                  : typeof frame.error === "string"
                    ? frame.error
                    : "zeroclaw error";
              finish({ ok: false, reason: "error", detail });
              break;
            }
            default:
              break;
          }
        });

        socket.addEventListener("error", () => {
          finish({ ok: false, reason: "unreachable", detail: "zeroclaw websocket error" });
        });

        socket.addEventListener("close", (event) => {
          if (settled) return;
          if (pendingContent.trim()) {
            finish({
              ok: true,
              content: pendingContent.trim(),
              thinking: (capturedThinking || pendingThinking).trim() || undefined,
              hadToolCall,
            });
            return;
          }
          const code = (event as { code?: number })?.code ?? 1006;
          finish({
            ok: false,
            reason: "unreachable",
            detail: `zeroclaw websocket closed (${code})`,
          });
        });
      });
    },
  };
}

export function createDisabledZeroClawClient(): ZeroClawPort {
  return {
    configured: false,
    async health() {
      return { ok: false, agents: [] };
    },
    async runTurn() {
      return { ok: false, reason: "unreachable", detail: "zeroclaw not configured" };
    },
  };
}
