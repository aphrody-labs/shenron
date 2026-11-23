// SPDX-License-Identifier: Apache-2.0
/**
 * Agent homes for Discord DM users, resolved via the backend HTTP API
 * (`apps/server`) with an in-process cache. Zero direct DB access.
 */
import { inject, singleton } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { logger } from "~/lib/logger";

export interface AgentHomeSnapshot {
  agentId: string;
  name?: string | null;
  language?: string | null;
  avatarUrl?: string | null;
  persona?: {
    tone?: string;
    brevity?: string;
    vibe?: string;
    [key: string]: unknown;
  } | null;
  userNote?: string | null;
  files?: Record<string, string>;
  updatedAt?: number | string | null;
  [key: string]: unknown;
}

export interface DiscordAuthor {
  id: string;
  username: string;
  globalName?: string | null;
  avatarUrl?: string | null;
  locale?: string | null;
}

export function agentHomeId(discordUserId: string): string {
  const clean = discordUserId.trim();
  return clean ? `discord:${clean}` : "local";
}

@singleton()
export class AgentHomeService {
  private readonly known = new Map<string, AgentHomeSnapshot>();

  constructor(@inject(BackendClient) private readonly backend: BackendClient) {}

  async forDiscordUser(author: DiscordAuthor): Promise<AgentHomeSnapshot | null> {
    const agentId = agentHomeId(author.id);
    if (agentId === "local") return null;
    const cached = this.known.get(agentId);
    if (cached) return cached;
    try {
      const home = await this.backend.rpc<AgentHomeSnapshot | null>("agentHome.ensure", {
        agentId,
        name: author.globalName ?? author.username,
        language: author.locale ?? null,
        avatarUrl: author.avatarUrl ?? null,
      });
      if (!home) return null;
      if (this.known.size > 10_000) this.known.clear();
      this.known.set(agentId, home);
      return home;
    } catch (error) {
      logger.warn(
        { err: error instanceof Error ? error.message : String(error) },
        "[agent-home] backend agent home unavailable",
      );
      return null;
    }
  }
}
