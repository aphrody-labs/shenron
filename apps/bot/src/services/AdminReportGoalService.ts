import { inject, singleton } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { sendAdminLabMessage, type AdminLabMessageOptions } from "~/lib/admin-lab";
import { COLORS, shenronEmbed, truncate } from "~/lib/embeds";

export interface CreateReportInput {
  userId: string;
  userTag: string;
  category: "wiki" | "bot" | "site" | "rag" | "manga" | "canon" | "databook" | "other";
  title: string;
  description: string;
  severity?: "minor" | "major" | "critical";
  targetUrl?: string;
}

export interface CreateGoalInput {
  userId: string;
  userTag: string;
  title: string;
  description: string;
  priority?: "p0" | "p1" | "p2" | "p3";
  targetSession?: string;
  assignedTo?: string;
}

export type ReportSeverity = NonNullable<CreateReportInput["severity"]>;

export const REPORT_SEVERITY_COLORS: Record<ReportSeverity, number> = {
  critical: COLORS.error,
  major: COLORS.warning,
  minor: COLORS.info,
};

export function escapeMdCell(value: unknown): string {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n+/g, " ")
    .trim();
}

export type AdminLabNotifier = (options: AdminLabMessageOptions) => Promise<unknown>;

export interface AdminReportGoalOptions {
  docsDir?: string;
  notify?: AdminLabNotifier | null;
}

export function isBunTestRunner(): boolean {
  return process.env.NODE_ENV === "test" || process.argv.some((a) => a.includes(".test."));
}

export interface AdminReportRow {
  id: number;
  user_id: string;
  user_tag: string;
  category: string;
  title: string;
  description: string;
  severity: string;
  target_url: string | null;
  status: string;
  resolution_notes: string | null;
  created_at: number;
  resolved_at: number | null;
}

export interface AdminGoalRow {
  id: number;
  user_id: string;
  user_tag: string;
  title: string;
  description: string;
  priority: string;
  target_session: string;
  assigned_to?: string | null;
  status: string;
  notes: string | null;
  created_at: number;
  completed_at: number | null;
}

@singleton()
export class AdminReportGoalService {
  private notifier: AdminLabNotifier | null = sendAdminLabMessage;

  constructor(@inject(BackendClient) private backend: BackendClient) {}

  static create(
    backend: BackendClient,
    options: AdminReportGoalOptions = {},
  ): AdminReportGoalService {
    const service = new AdminReportGoalService(backend);
    if (options.notify !== undefined) service.notifier = options.notify;
    return service;
  }

  async createReport(input: CreateReportInput): Promise<{ id: number }> {
    const severity: ReportSeverity = input.severity ?? "minor";
    const res = await this.backend.rpc<{ id: number }>("admin.createReport", {
      ...input,
      severity,
    });
    if (this.notifier && !isBunTestRunner()) {
      await this.notifier({
        embeds: [
          shenronEmbed({
            header: "SIGNALEMENT ADMIN",
            color: REPORT_SEVERITY_COLORS[severity],
            title: `#${res.id} — ${truncate(input.title, 180)}`,
            description: truncate(input.description, 1500),
          }).toJSON(),
        ],
      }).catch(() => undefined);
    }
    return res;
  }

  async resolveReport(
    id: number,
    resolutionNotes: string,
    resolverTag?: string,
  ): Promise<AdminReportRow | null> {
    return this.backend.rpcOr<AdminReportRow | null>(
      "admin.resolveReport",
      { id, resolutionNotes, resolverTag: resolverTag ?? null },
      null,
    );
  }

  async listReports(status?: string): Promise<AdminReportRow[]> {
    return this.backend.rpcOr<AdminReportRow[]>(
      "admin.listReports",
      status ? { status } : {},
      [],
    );
  }

  async createGoal(input: CreateGoalInput): Promise<{ id: number }> {
    const res = await this.backend.rpc<{ id: number }>("admin.createGoal", {
      ...input,
      priority: input.priority ?? "p1",
      targetSession: input.targetSession ?? "next_session",
      assignedTo: input.assignedTo ?? "all_agents",
    });
    if (this.notifier && !isBunTestRunner()) {
      await this.notifier({
        embeds: [
          shenronEmbed({
            header: "OBJECTIF ADMIN",
            color: COLORS.success,
            title: `#${res.id} — ${truncate(input.title, 180)}`,
            description: truncate(input.description, 1500),
          }).toJSON(),
        ],
      }).catch(() => undefined);
    }
    return res;
  }

  async completeGoal(id: number, notes?: string): Promise<AdminGoalRow | null> {
    return this.backend.rpcOr<AdminGoalRow | null>(
      "admin.completeGoal",
      { id, notes: notes ?? null },
      null,
    );
  }

  async listGoals(status?: string): Promise<AdminGoalRow[]> {
    return this.backend.rpcOr<AdminGoalRow[]>("admin.listGoals", status ? { status } : {}, []);
  }
}
