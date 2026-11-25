import { singleton, inject } from "tsyringe";
import type { CommandCheckResult, PermissionRule } from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";

export type { PermissionRule };
export type CheckResult = CommandCheckResult;

@singleton()
export class CommandPermissionsService {
  private cache = new Map<string, PermissionRule>();
  private cacheTs = 0;
  private TTL = 30_000;

  constructor(@inject(BackendClient) private backend: BackendClient) {}

  private async refresh(): Promise<void> {
    const rows = await this.backend.rpcOr<PermissionRule[]>("commandPermissions.list", {}, []);
    this.cache.clear();
    if (!Array.isArray(rows)) {
      this.cacheTs = Date.now();
      return;
    }
    const asStringList = (v: unknown): string[] => {
      if (Array.isArray(v)) return v.map(String);
      if (typeof v === "string") {
        try {
          const parsed = JSON.parse(v);
          return Array.isArray(parsed) ? parsed.map(String) : [];
        } catch {
          return [];
        }
      }
      return [];
    };
    for (const r of rows) {
      if (!r || typeof r.name !== "string" || !r.name) continue;
      this.cache.set(r.name, {
        name: r.name,
        enabled: r.enabled !== false,
        allowedRoles: asStringList(r.allowedRoles),
        deniedRoles: asStringList(r.deniedRoles),
        deniedUsers: asStringList(r.deniedUsers),
      });
    }
    this.cacheTs = Date.now();
  }

  private async ensureFresh(): Promise<void> {
    if (Date.now() - this.cacheTs > this.TTL) await this.refresh();
  }

  invalidate(): void {
    this.cacheTs = 0;
  }

  private async resolve(name: string): Promise<PermissionRule | undefined> {
    await this.ensureFresh();
    const exact = this.cache.get(name);
    if (exact) return exact;
    const sep = name.indexOf(" ");
    if (sep > 0) {
      const groupWildcard = this.cache.get(`${name.slice(0, sep)} *`);
      if (groupWildcard) return groupWildcard;
    }
    return this.cache.get("*");
  }

  async check(name: string, userId: string, userRoleIds: readonly string[]): Promise<CheckResult> {
    const rule = await this.resolve(name);
    if (!rule) return { allowed: true };

    if (rule.deniedUsers.includes(userId)) {
      return { allowed: false, reason: "in_denied_users", rule: rule.name };
    }

    if (!rule.enabled) {
      return { allowed: false, reason: "disabled", rule: rule.name };
    }

    if (rule.deniedRoles.length > 0) {
      for (const r of userRoleIds) {
        if (rule.deniedRoles.includes(r)) {
          return { allowed: false, reason: "in_denied_role", rule: rule.name };
        }
      }
    }

    if (rule.allowedRoles.length > 0) {
      const hasAllowed = userRoleIds.some((r) => rule.allowedRoles.includes(r));
      if (!hasAllowed) {
        return {
          allowed: false,
          reason: "not_in_allowed_roles",
          rule: rule.name,
        };
      }
    }

    return { allowed: true };
  }

  async list(): Promise<PermissionRule[]> {
    await this.refresh();
    return [...this.cache.values()].toSorted((a, b) => a.name.localeCompare(b.name));
  }

  async get(name: string): Promise<PermissionRule | undefined> {
    await this.ensureFresh();
    return this.cache.get(name);
  }

  async upsert(rule: Partial<PermissionRule> & { name: string }): Promise<PermissionRule> {
    const next: PermissionRule = {
      name: rule.name,
      enabled: rule.enabled ?? true,
      allowedRoles: rule.allowedRoles ?? [],
      deniedRoles: rule.deniedRoles ?? [],
      deniedUsers: rule.deniedUsers ?? [],
    };
    await this.backend.rpc("commandPermissions.upsert", next as unknown as Record<string, unknown>);
    this.cache.set(next.name, next);
    this.cacheTs = Date.now();
    return next;
  }

  async remove(name: string): Promise<void> {
    await this.backend.rpc("commandPermissions.remove", { name });
    this.cache.delete(name);
  }
}
