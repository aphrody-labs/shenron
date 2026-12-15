// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { isAdminOrToken } from "@/lib/admin-guard";
import {
  readPowerConsensusConfig,
  resetPowerConsensusConfig,
  savePowerConsensusConfig,
  type PowerConsensusCustomEntry,
  type PowerConsensusEntryOverride,
  type PowerConsensusSagaId,
  type PowerConsensusSagaMetaOverride,
  type PowerConsensusScalingLink,
  type PowerConsensusSnapshot,
} from "@/lib/power-consensus";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const config = await readPowerConsensusConfig();
  return NextResponse.json(
    { ok: true, config },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    action?: "save" | "reset";
    sagaOrder?: PowerConsensusSagaId[];
    sagaMetaOverrides?: Partial<Record<PowerConsensusSagaId, PowerConsensusSagaMetaOverride>>;
    sagaOverrides?: Record<string, PowerConsensusSagaId>;
    entryOverrides?: Record<string, PowerConsensusEntryOverride>;
    customEntries?: PowerConsensusCustomEntry[];
    generalOrder?: string[];
    scalingLinks?: PowerConsensusScalingLink[];
    snapshots?: PowerConsensusSnapshot[];
  } | null;

  if (!body) {
    return NextResponse.json({ ok: false, error: "Corps JSON invalide." }, { status: 400 });
  }

  try {
    if (body.action === "reset") {
      await resetPowerConsensusConfig();
      return NextResponse.json(
        { ok: true, reset: true },
        { status: 200, headers: { "cache-control": "no-store" } },
      );
    }

    await savePowerConsensusConfig({
      sagaOrder: body.sagaOrder,
      sagaMetaOverrides: body.sagaMetaOverrides,
      sagaOverrides: body.sagaOverrides,
      entryOverrides: body.entryOverrides,
      customEntries: body.customEntries,
      generalOrder: body.generalOrder,
      scalingLinks: body.scalingLinks,
      snapshots: body.snapshots,
    });

    return NextResponse.json(
      { ok: true, savedAt: new Date().toISOString() },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/power-consensus] failed:", err);
    return NextResponse.json(
      { ok: false, error: "Impossible d'enregistrer le classement en base." },
      { status: 500 },
    );
  }
}
