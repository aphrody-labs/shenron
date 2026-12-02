// SPDX-License-Identifier: Apache-2.0
/**
 * Reaches the n3 PostgreSQL cluster from the PC through Cloudflare Access, never SSH:
 * `shenron-n3-tunnel.service` publishes it as `db.dragonballfr.com` (tcp://127.0.0.1:5432) and
 * `cloudflared access tcp` forwards it to a local port. A service token is used when
 * `TUNNEL_SERVICE_TOKEN_ID` / `TUNNEL_SERVICE_TOKEN_SECRET` are set (read by cloudflared itself),
 * otherwise cloudflared opens the Access login once.
 *
 * A `DATABASE_URL` whose host already answers is used as is.
 */
import { createConnection } from "node:net";

export const DB_ACCESS_HOSTNAME = process.env.SHENRON_DB_ACCESS_HOSTNAME ?? "db.dragonballfr.com";

export function isTcpReachable(hostname: string, port: number, timeoutMs = 1500): Promise<boolean> {
  return new Promise<boolean>((resolvePromise) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(ok);
    };
    const socket = createConnection({ host: hostname, port }, () => finish(true));
    socket.on("error", () => finish(false));
    socket.setTimeout(timeoutMs, () => finish(false));
  });
}

export async function waitForTcp(
  hostname: string,
  port: number,
  maxWaitMs: number,
): Promise<boolean> {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    if (await isTcpReachable(hostname, port, 500)) return true;
    await Bun.sleep(250);
  }
  return false;
}

export function rewriteDbUrl(rawUrl: string, host: string, port: number): string {
  const parsed = new URL(rawUrl);
  parsed.hostname = host;
  parsed.port = String(port);
  return parsed.toString();
}

/** Connection string without credentials, safe to print. */
export function redactDbUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.hostname}:${parsed.port || "5432"}${parsed.pathname}`;
  } catch {
    return "<invalid-url>";
  }
}

/** `cloudflared access tcp` command forwarding the Access hostname to `127.0.0.1:<port>`. */
export function accessTcpCommand(localPort: number, hostname = DB_ACCESS_HOSTNAME): string[] {
  return [
    "cloudflared",
    "access",
    "tcp",
    "--hostname",
    hostname,
    "--url",
    `127.0.0.1:${localPort}`,
  ];
}

export interface DbAccess {
  url: string;
  via: "direct" | "access";
  close: () => void;
}

/**
 * Returns a reachable database URL: `rawUrl` itself when its host answers, else the same
 * credentials through a local `cloudflared access tcp` forward on `localPort`.
 */
export async function openDbAccess(rawUrl: string, localPort = 15432): Promise<DbAccess> {
  const parsed = new URL(rawUrl);
  if (await isTcpReachable(parsed.hostname || "127.0.0.1", Number(parsed.port || 5432)))
    return { url: rawUrl, via: "direct", close: () => {} };
  const url = rewriteDbUrl(rawUrl, "127.0.0.1", localPort);
  if (await isTcpReachable("127.0.0.1", localPort, 600))
    return { url, via: "access", close: () => {} };
  if (!Bun.which("cloudflared"))
    throw new Error(
      `database unreachable and cloudflared is not installed (needed for ${DB_ACCESS_HOSTNAME})`,
    );
  const proc = Bun.spawn(accessTcpCommand(localPort), {
    stdin: "ignore",
    stdout: "ignore",
    stderr: "pipe",
  });
  if (!(await waitForTcp("127.0.0.1", localPort, 20_000))) {
    proc.kill();
    const stderr = await new Response(proc.stderr).text();
    throw new Error(
      `cloudflared access tcp ${DB_ACCESS_HOSTNAME} failed: ${stderr.trim() || "timed out"}`,
    );
  }
  return { url, via: "access", close: () => proc.kill() };
}
