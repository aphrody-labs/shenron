// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { CARD_BY_ID } from "@/lib/card-warriors/catalog";
import { listCardOverrides } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const overrides = await listCardOverrides();
    const notes = overrides.map((ov) => {
      const base = CARD_BY_ID.get(ov.cardId);
      const changes: string[] = [];
      if (ov.patch.rarity !== undefined) changes.push(`Rareté → ${ov.patch.rarity}★`);
      if (ov.patch.cost !== undefined) changes.push(`Coût → ${ov.patch.cost}`);
      if (ov.patch.attack !== undefined) changes.push(`ATK → ${ov.patch.attack}`);
      if (ov.patch.hp !== undefined) changes.push(`PV → ${ov.patch.hp}`);
      if (ov.patch.effects !== undefined) changes.push("Effets mis à jour");
      return {
        cardId: ov.cardId,
        name: ov.patch.name ?? base?.name ?? `#${ov.cardId}`,
        changes,
        updatedAt: ov.updatedAt,
      };
    });
    return NextResponse.json({ ok: true, notes }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "patch_notes_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
