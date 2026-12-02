// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { accessTcpCommand, openDbAccess, redactDbUrl, rewriteDbUrl } from "./db-access";

describe("db-access", () => {
  test("forwards the Access hostname with cloudflared, never ssh", () => {
    const command = accessTcpCommand(15432, "db.dragonballfr.com");
    expect(command.slice(0, 3)).toEqual(["cloudflared", "access", "tcp"]);
    expect(command).toContain("127.0.0.1:15432");
    expect(command).not.toContain("ssh");
  });

  test("rewrites host and port, redacts credentials", () => {
    const url = rewriteDbUrl(
      "postgres://u:secret@db.example:5432/shenron_site",
      "127.0.0.1",
      15432,
    );
    expect(url).toBe("postgres://u:secret@127.0.0.1:15432/shenron_site");
    expect(redactDbUrl(url)).toBe("postgres://127.0.0.1:15432/shenron_site");
    expect(redactDbUrl(url)).not.toContain("secret");
  });

  test("keeps a reachable URL as is", async () => {
    const server = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } });
    try {
      const url = `postgres://u:p@127.0.0.1:${server.port}/db`;
      const access = await openDbAccess(url);
      expect(access).toMatchObject({ url, via: "direct" });
    } finally {
      server.stop(true);
    }
  });
});
