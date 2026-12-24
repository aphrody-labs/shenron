// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import { logAdminAudit } from "@/lib/card-warriors/db-admin-ops";
import { getGameSettings, saveGameSettings } from "@/lib/card-warriors/db-settings";
import { sendCardWarriorsDiscordAnnouncement } from "@/lib/card-warriors/discord-webhook";
import { getActiveFlashEvent } from "@/lib/card-warriors/game-settings";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  await requireAdmin();
  try {
    const settings = await getGameSettings(true);
    return NextResponse.json({ ok: true, settings }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "settings_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function PUT(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  try {
    const body = (await req.json().catch(() => null)) as { settings?: unknown } | null;
    if (!body || typeof body.settings !== "object" || body.settings === null) {
      return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
    }
    const prevSettings = await getGameSettings(true).catch(() => null);
    const settings = await saveGameSettings(
      body.settings,
      admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
    );
    await logAdminAudit({
      adminId: admin.sessionUserId,
      adminName: admin.user?.username ?? admin.discordId ?? admin.sessionUserId,
      action: "save_settings",
      target: "game_settings",
      summary: `audioRev=${settings.audio.revision ?? 0} flash=${settings.flashEvent.enabled ? "on" : "off"}`,
    });
    const activeFe = getActiveFlashEvent(settings);
    if (activeFe && !prevSettings?.flashEvent?.enabled) {
      const parts: string[] = [];
      if (activeFe.zeniMultiplier > 1) parts.push(`x${activeFe.zeniMultiplier} Zénis`);
      if (activeFe.passXpMultiplier > 1) parts.push(`x${activeFe.passXpMultiplier} XP Pass`);
      if (activeFe.packDiscountPercent > 0)
        parts.push(`-${activeFe.packDiscountPercent}% Boosters`);
      void sendCardWarriorsDiscordAnnouncement({
        title: activeFe.label
          ? `Événement Flash : ${activeFe.label}`
          : "Événement Flash Card Warriors",
        description:
          parts.length > 0
            ? parts.join(" · ")
            : "Des bonus temporaires sont actifs sur dragonballfr.com/card-warriors.",
        color: 0xf97316,
      });
    }
    return NextResponse.json({ ok: true, settings }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "settings_save_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
