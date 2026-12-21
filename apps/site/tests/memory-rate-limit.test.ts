import { describe, expect, test } from "bun:test";
import { createMemoryRateLimiter } from "../src/lib/memory-rate-limit";

describe("createMemoryRateLimiter", () => {
  test("compte atomiquement les lots pondérés", async () => {
    let count = 0;
    const backend = async () => ({
      onclose: null,
      async connect() {},
      async send(_command: string, args: string[]) {
        count += Number(args[3]);
        return [count, 1_000];
      },
    });
    const limiter = createMemoryRateLimiter({ windowMs: 1_000, limit: 5, backend });
    expect((await limiter.consume("visiteur", 4)).limited).toBe(false);
    expect((await limiter.consume("visiteur", 2)).limited).toBe(true);
  });

  test("bascule sur le compteur mémoire borné sous Cloudflare Workers au lieu de rejeter en 429", async () => {
    const workersBackend = async () => {
      throw new Error("RedisClient is unavailable on Cloudflare Workers: use Workers Cache or KV");
    };
    const limiter = createMemoryRateLimiter({
      windowMs: 60_000,
      limit: 3,
      namespace: "workers-test",
      backend: workersBackend,
    });
    const r1 = await limiter.consume("ip-1", 2);
    expect(r1.limited).toBe(false);
    expect(r1.backend).toBe("memory");
    expect(r1.remaining).toBe(1);

    const r2 = await limiter.consume("ip-1", 1);
    expect(r2.limited).toBe(false);
    expect(r2.remaining).toBe(0);

    const r3 = await limiter.consume("ip-1", 1);
    expect(r3.limited).toBe(true);
    expect(r3.backend).toBe("memory");
  });
});
