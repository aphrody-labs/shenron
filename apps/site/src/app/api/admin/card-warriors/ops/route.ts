// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import {
  adjustPlayerRankAndRecord,
  adjustPlayerTickets,
  clearPlayerPvpCooldown,
  forceClosePvpRoomAdmin,
  getAdminPlayerExtra,
  getLiveOpsSnapshot,
  getRoomChatTranscriptAdmin,
  listActivePvpRoomsAdmin,
  listAdminAuditLogs,
  listPvpReports,
  logAdminAudit,
  previewBulkRecipients,
  resetPlayerDailyMissions,
  resetTournamentAdmin,
  resetWorldBossAdmin,
  resolvePvpReport,
  runCardIntegrityDiagnostic,
  sendBulkCompensation,
  type BulkScope,
} from "@/lib/card-warriors/db-admin-ops";
import { getGameSettings } from "@/lib/card-warriors/db-settings";
import { sendCardWarriorsDiscordAnnouncement } from "@/lib/card-warriors/discord-webhook";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  await requireAdmin();
  const sp = req.nextUrl.searchParams;
  const view = sp.get("view") ?? "reports";
  try {
    if (view === "reports") {
      const [reports, rooms] = await Promise.all([listPvpReports(), listActivePvpRoomsAdmin()]);
      return NextResponse.json(
        { ok: true, reports, rooms },
        { headers: { "cache-control": "no-store" } },
      );
    }
    if (view === "room_chat") {
      const code = sp.get("roomCode") ?? "";
      const messages = code ? await getRoomChatTranscriptAdmin(code) : [];
      return NextResponse.json(
        { ok: true, messages },
        { headers: { "cache-control": "no-store" } },
      );
    }
    if (view === "audit") {
      const logs = await listAdminAuditLogs(80);
      return NextResponse.json({ ok: true, logs }, { headers: { "cache-control": "no-store" } });
    }
    if (view === "liveops") {
      const [snapshot, logs] = await Promise.all([getLiveOpsSnapshot(), listAdminAuditLogs(50)]);
      return NextResponse.json(
        { ok: true, ...snapshot, logs },
        { headers: { "cache-control": "no-store" } },
      );
    }
    if (view === "integrity") {
      const report = await runCardIntegrityDiagnostic();
      return NextResponse.json(
        { ok: true, ...report },
        { headers: { "cache-control": "no-store" } },
      );
    }
    if (view === "player_extra") {
      const userId = sp.get("userId")?.trim() ?? "";
      if (!userId) return NextResponse.json({ ok: false, error: "missing_user" }, { status: 400 });
      const extra = await getAdminPlayerExtra(userId);
      if (!extra) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
      return NextResponse.json({ ok: true, extra }, { headers: { "cache-control": "no-store" } });
    }
    return NextResponse.json({ ok: false, error: "unknown_view" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "ops_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  const adminId = admin.sessionUserId;
  const adminName = admin.user?.username ?? admin.discordId ?? adminId;

  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    reportId?: string;
    status?: "resolved" | "closed";
    roomCode?: string;
    userId?: string;
    rankPoints?: number;
    pvpWins?: number;
    pvpLosses?: number;
    scope?: BulkScope;
    zeni?: number;
    shards?: number;
    tickets?: number;
    delta?: number;
    packId?: string;
    packQty?: number;
    maxHp?: number;
    fullHeal?: boolean;
    webhookUrl?: string;
  };

  switch (body.action) {
    case "resolve_report": {
      const ok = await resolvePvpReport(
        String(body.reportId ?? ""),
        body.status === "closed" ? "closed" : "resolved",
      );
      if (ok) {
        await logAdminAudit({
          adminId,
          adminName,
          action: "resolve_report",
          target: String(body.reportId ?? ""),
          summary: `Report marked ${body.status ?? "resolved"}`,
        });
      }
      return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
    }
    case "close_room": {
      const code = String(body.roomCode ?? "")
        .trim()
        .toUpperCase();
      const ok = code ? await forceClosePvpRoomAdmin(code) : false;
      if (ok) {
        await logAdminAudit({
          adminId,
          adminName,
          action: "close_room",
          target: code,
          summary: "Forced PvP room closed by admin",
        });
      }
      return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
    }
    case "clear_cooldown": {
      const uid = String(body.userId ?? "").trim();
      const ok = uid ? await clearPlayerPvpCooldown(uid) : false;
      if (ok) {
        await logAdminAudit({
          adminId,
          adminName,
          action: "clear_cooldown",
          target: uid,
          summary: "PvP ragequit cooldown cleared and strikes reset",
        });
      }
      return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
    }
    case "adjust_rank": {
      const uid = String(body.userId ?? "").trim();
      const ok = uid
        ? await adjustPlayerRankAndRecord({
            userId: uid,
            rankPoints: body.rankPoints,
            pvpWins: body.pvpWins,
            pvpLosses: body.pvpLosses,
          })
        : false;
      if (ok) {
        await logAdminAudit({
          adminId,
          adminName,
          action: "adjust_rank",
          target: uid,
          summary: `Elo=${body.rankPoints ?? "-"} W=${body.pvpWins ?? "-"} L=${body.pvpLosses ?? "-"}`,
        });
      }
      return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
    }
    case "reset_dailies": {
      const uid = String(body.userId ?? "").trim();
      if (!uid) return NextResponse.json({ ok: false, error: "missing_user" }, { status: 400 });
      const cleared = await resetPlayerDailyMissions(uid);
      await logAdminAudit({
        adminId,
        adminName,
        action: "reset_dailies",
        target: uid,
        summary: `Cleared ${cleared} daily mission lock(s)`,
      });
      return NextResponse.json({ ok: true, cleared });
    }
    case "bulk_preview": {
      const count = await previewBulkRecipients(body.scope ?? "active7d");
      return NextResponse.json({ ok: true, count });
    }
    case "grant_tickets": {
      const uid = String(body.userId ?? "").trim();
      const total = uid ? await adjustPlayerTickets(uid, Number(body.delta ?? 1)) : null;
      if (total !== null) {
        await logAdminAudit({
          adminId,
          adminName,
          action: "grant_tickets",
          target: uid,
          summary: `delta=${body.delta ?? 1} -> total=${total}`,
        });
      }
      return NextResponse.json(
        { ok: total !== null, tickets: total },
        { status: total !== null ? 200 : 400 },
      );
    }
    case "bulk_grant": {
      const res = await sendBulkCompensation({
        scope: body.scope ?? "active7d",
        zeni: body.zeni,
        shards: body.shards,
        tickets: body.tickets,
        packId: body.packId,
        packQty: body.packQty,
      });
      if (res.ok) {
        await logAdminAudit({
          adminId,
          adminName,
          action: "bulk_grant",
          target: String(body.scope ?? "active7d"),
          summary: `Sent to ${res.recipients} player(s): zeni=${body.zeni ?? 0}, shards=${body.shards ?? 0}, pack=${body.packId ?? "none"}x${body.packQty ?? 0}`,
        });
      }
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }
    case "boss_reset": {
      await resetWorldBossAdmin(body.fullHeal !== false, body.maxHp);
      await logAdminAudit({
        adminId,
        adminName,
        action: "boss_reset",
        target: "world_boss",
        summary: `fullHeal=${body.fullHeal !== false} maxHp=${body.maxHp ?? "unchanged"}`,
      });
      return NextResponse.json({ ok: true, ...(await getLiveOpsSnapshot()) });
    }
    case "tournament_reset": {
      await resetTournamentAdmin();
      await logAdminAudit({
        adminId,
        adminName,
        action: "tournament_reset",
        target: "tenkaichi",
        summary: "Reset weekly Tenkaichi Tournament",
      });
      return NextResponse.json({ ok: true, ...(await getLiveOpsSnapshot()) });
    }
    case "test_webhook": {
      const settings = await getGameSettings(true);
      const url = (body.webhookUrl?.trim() || settings.discordWebhookUrl?.trim() || "").trim();
      if (!/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//.test(url)) {
        return NextResponse.json({ ok: false, error: "invalid_webhook_url" }, { status: 400 });
      }
      const hookRes = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          embeds: [
            {
              title: "Test Webhook — Card Warriors Admin Studio",
              description: `Connexion vérifiée par ${adminName} depuis dragonballfr.com/admin/card-warriors.`,
              color: 0x22c55e,
            },
          ],
        }),
      }).catch(() => null);
      if (!hookRes || !hookRes.ok) {
        await sendCardWarriorsDiscordAnnouncement({
          title: "Test Webhook",
          description: "Fallback check",
        }).catch(() => {});
        return NextResponse.json({ ok: false, error: "webhook_delivery_failed" }, { status: 502 });
      }
      await logAdminAudit({
        adminId,
        adminName,
        action: "test_webhook",
        target: "discord_webhook",
        summary: "Sent test webhook message",
      });
      return NextResponse.json({ ok: true });
    }
    default:
      return NextResponse.json({ ok: false, error: "unknown_action" }, { status: 400 });
  }
}
