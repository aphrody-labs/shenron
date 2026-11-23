import "./setup";
import { describe, expect, it } from "bun:test";
import { CronRegistry } from "../src/lib/cron-registry";

describe("CronRegistry drain on shutdown", () => {
  it("drains immediately when no jobs are executing", async () => {
    const registry = new CronRegistry();
    registry.register({
      name: "fast-job",
      intervalMs: 10_000,
      fn: () => {},
    });

    const result = await registry.drain(500);
    expect(result.drained).toBe(true);
    expect(result.pending).toEqual([]);
    expect(registry.isDraining).toBe(true);
  });

  it("waits for an active long-running job to finish within timeout", async () => {
    const registry = new CronRegistry();
    let completed = false;

    registry.register({
      name: "slow-job",
      intervalMs: 60_000,
      fn: async () => {
        await Bun.sleep(100);
        completed = true;
      },
    });

    const runPromise = registry.run("slow-job");
    const drainResult = await registry.drain(1_000);
    await runPromise;

    expect(completed).toBe(true);
    expect(drainResult.drained).toBe(true);
    expect(drainResult.pending).toEqual([]);
  });

  it("times out and reports pending jobs if execution exceeds timeout", async () => {
    const registry = new CronRegistry();
    let jobFinished = false;

    registry.register({
      name: "hanging-job",
      intervalMs: 60_000,
      fn: async () => {
        await Bun.sleep(250);
        jobFinished = true;
      },
    });

    const runPromise = registry.run("hanging-job");
    const drainResult = await registry.drain(50);

    expect(drainResult.drained).toBe(false);
    expect(drainResult.pending).toContain("hanging-job");

    await runPromise;
    expect(jobFinished).toBe(true);
  });

  it("rejects new job runs when draining", async () => {
    const registry = new CronRegistry();
    registry.register({
      name: "sample-job",
      intervalMs: 60_000,
      fn: () => {},
    });

    await registry.drain(100);
    const result = await registry.run("sample-job");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("cron is draining");
  });

  it("ignores register when draining", () => {
    const registry = new CronRegistry();
    void registry.drain(100);
    registry.register({
      name: "after-drain-job",
      intervalMs: 10_000,
      fn: () => {},
    });

    expect(registry.list().find((j) => j.name === "after-drain-job")).toBeUndefined();
  });
});
