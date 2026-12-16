// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import type { APIEmbed } from "discord.js";
import { buildGuideNoticeMessages } from "~/lib/guide-notice";
import { DEFAULT_XP_BOOST_CONFIG } from "~/lib/xp-boosts";

function embedCharCount(e: APIEmbed): number {
  let n = (e.title?.length ?? 0) + (e.description?.length ?? 0) + (e.footer?.text?.length ?? 0);
  for (const f of e.fields ?? []) {
    n += f.name.length + f.value.length;
  }
  return n;
}

describe("buildGuideNoticeMessages", () => {
  const sampleInput = {
    messageXp: { min: 1, max: 2, cooldownMs: 60_000 },
    voicePerMinute: 2,
    boosts: { ...DEFAULT_XP_BOOST_CONFIG, maxMultiplier: 2e27 },
    boosterMultiplier: 2,
    regen: { xp: 200, zeni: 200 },
    thresholds: [
      { level: 1, xp: 100 },
      { level: 10, xp: 50_000 },
      { level: 50, xp: 1e29 },
    ],
    xpBoostRolesCount: 83,
    roleBoostStats: { count: 83, minMultiplier: 1.5, maxMultiplier: 1e27 },
    commands: [
      { name: "profil", description: "Voir le profil d'un membre" },
      { name: "boosts", description: "Tes multiplicateurs d'XP actifs" },
      { name: "daily", description: "Calendrier 7 jours et Senzu" },
      { name: "help", description: "Open the Shenron help center" },
      { name: "saiyan", description: "Measure a member's Saiyan blood with Bulma's scouter" },
      { name: "shop", description: "Boutique retirée" },
      { name: "eprofil", description: "Édition retirée" },
      { name: "inventaire", description: "Inventaire retiré" },
      { name: "admin", description: "Admin only", adminOnly: true },
      { name: "ban", description: "Bannir un membre" },
      { name: "tournoi-cell", description: "Nouvelle commande auto-détectée !" },
    ],
    updatedAtIso: "2026-12-15T09:00:00.000Z",
  };

  test("stays strictly within Discord embed & field character limits across all 3 messages", () => {
    const built = buildGuideNoticeMessages(sampleInput);
    expect(built.messages.length).toBe(3);
    for (const msg of built.messages) {
      expect(msg.embeds.length).toBeGreaterThan(0);
      expect(msg.embeds.length).toBeLessThanOrEqual(10);
      const totalChars = msg.embeds.reduce((acc, e) => acc + embedCharCount(e), 0);
      expect(totalChars).toBeLessThanOrEqual(6000);
      for (const embed of msg.embeds) {
        for (const f of embed.fields ?? []) {
          expect(f.name.length).toBeLessThanOrEqual(256);
          expect(f.value.length).toBeLessThanOrEqual(1024);
        }
      }
    }
  });

  test("excludes retired shop/inventory/eprofil & staff commands, uses French descriptions, and covers Senzu Fusion powers", () => {
    const built = buildGuideNoticeMessages(sampleInput);
    const serialized = JSON.stringify(built.messages);
    expect(serialized).toContain("/tournoi-cell");
    expect(serialized).toContain("Nouvelles commandes");
    expect(serialized).toContain("Éveil Senzu de Fusion");
    expect(serialized).toContain("dragonballfr.com/shop");
    expect(serialized).not.toContain("`/shop`");
    expect(serialized).not.toContain("`/buy`");
    expect(serialized).not.toContain("`/eprofil`");
    expect(serialized).not.toContain("`/inventaire`");
    expect(serialized).not.toContain("`/admin`");
    expect(serialized).not.toContain("`/ban`");
    expect(serialized).not.toContain("Open the Shenron help center");
    expect(serialized).not.toContain("Measure a member");
  });

  test("produces a deterministic hash independent of updatedAtIso, and changes when settings change", () => {
    const a = buildGuideNoticeMessages({
      ...sampleInput,
      updatedAtIso: "2026-12-15T09:00:00.000Z",
    });
    const b = buildGuideNoticeMessages({
      ...sampleInput,
      updatedAtIso: "2026-12-15T10:00:00.000Z",
    });
    expect(a.hash).toBe(b.hash);

    const c = buildGuideNoticeMessages({
      ...sampleInput,
      messageXp: { min: 5, max: 10, cooldownMs: 30_000 },
    });
    expect(c.hash).not.toBe(a.hash);
  });
});
