import { singleton, inject } from "tsyringe";
import { Client } from "discordx";
import { BackendClient } from "~/lib/backend-client";

export interface PidUsage {
  cpu: number;
  memory: number;
  uptime: number;
  rss: number;
}

export interface HostUsage {
  cpu: { count: number; usage: number };
  memory: { total: number; free: number; used: number; usage: number };
  platform: string;
  uptime: number;
}

export interface LatencyStats {
  ws: number;
  api: number;
}

@singleton()
export class StatsService {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(Client) private client: Client,
  ) {}

  async getLatency(): Promise<LatencyStats> {
    const ws = Math.max(0, this.client.ws.ping);
    const t0 = Bun.nanoseconds() / 1e6;
    await this.backend.health().catch(() => null);
    const api = Bun.nanoseconds() / 1e6 - t0;
    return { ws, api: Math.round(api * 100) / 100 };
  }

  async getPidUsage(): Promise<PidUsage> {
    const memUsage = process.memoryUsage();
    const cpu = process.cpuUsage();
    const totalCpu = (cpu.user + cpu.system) / 1000;
    const upMs = Math.round(process.uptime() * 1000);
    const cpuPct = upMs > 0 ? Math.min(100, (totalCpu / upMs) * 100) : 0;
    return {
      cpu: Math.round(cpuPct * 100) / 100,
      memory: memUsage.heapUsed,
      rss: memUsage.rss,
      uptime: upMs,
    };
  }

  async getHostUsage(): Promise<HostUsage> {
    const os = await import("node:os");
    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    let total = 0;
    let idle = 0;
    for (const c of cpus) {
      for (const t of Object.values(c.times)) total += t;
      idle += c.times.idle;
    }
    const usage = total > 0 ? ((total - idle) / total) * 100 : 0;
    return {
      cpu: { count: cpus.length, usage: Math.round(usage * 100) / 100 },
      memory: {
        total: totalMem,
        free: freeMem,
        used: totalMem - freeMem,
        usage: Math.round(((totalMem - freeMem) / totalMem) * 10_000) / 100,
      },
      platform: process.platform,
      uptime: Math.round(process.uptime()),
    };
  }
}
