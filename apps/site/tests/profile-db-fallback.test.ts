// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { buildShenronUserFromDbSnapshot } from "@/lib/profile-db-mapper";

describe("profile-db-mapper: PostgreSQL fallback for /profile/[id]", () => {
  test("builds a complete ShenronUser from mirrored bot + Discord rows", () => {
    const user = buildShenronUserFromDbSnapshot("1527405876695142620", {
      botUser: {
        id: "1527405876695142620",
        xp: 12500,
        zeni: 4200,
        last_level_reached: 3,
        equipped_card: "goku-ssj",
        equipped_badge: "dragon-4",
        equipped_color: "#f97316",
        equipped_title: "Guerrier Z",
        equipped_banner: null,
      },
      discordMember: {
        user_id: "1527405876695142620",
        username: "omar_dbfr",
        global_name: "Omar",
        nickname: null,
        avatar_hash: "a_abc123",
        top_role_id: "999",
      },
      topRole: {
        id: "999",
        name: "Administrateur",
        color: 0xff8800,
      },
      siteUser: null,
      achievements: [{ code: "FIRST_MESSAGE", unlocked_at: 1700000000000 }],
      inventory: [{ item_type: "card", item_key: "goku-ssj" }],
      fusion: {
        partnerId: "123456789012345678",
        partnerName: "Vegeta",
        createdAt: 1700000000000,
      },
    });

    expect(user).not.toBeNull();
    expect(user!.username).toBe("Omar");
    expect(user!.avatarUrl).toBe(
      "https://cdn.discordapp.com/avatars/1527405876695142620/a_abc123.gif?size=512",
    );
    expect(user!.topRole).toEqual({
      id: "999",
      name: "Administrateur",
      color: "#ff8800",
    });
    expect(user!.level).toBe(3);
    expect(user!.xp).toBe(12500);
    expect(user!.zeni).toBe(4200);
    expect(user!.xpProgress?.nextLevel).toBe(4);
    expect(user!.xpProgress?.nextLevelXp).toBe(25000);
    expect(user!.achievements).toHaveLength(1);
    expect(user!.inventory).toHaveLength(1);
    expect(user!.fusion?.partnerName).toBe("Vegeta");
  });

  test("still renders a valid profile when only public.users exists (new site member)", () => {
    const user = buildShenronUserFromDbSnapshot("1527405876695142620", {
      botUser: null,
      discordMember: null,
      topRole: null,
      siteUser: {
        discord_id: "1527405876695142620",
        username: "NouveauMembre",
        avatar: "https://cdn.discordapp.com/avatars/1527405876695142620/xyz.png",
      },
      achievements: [],
      inventory: [],
      fusion: null,
    });

    expect(user).not.toBeNull();
    expect(user!.username).toBe("NouveauMembre");
    expect(user!.level).toBe(0);
    expect(user!.xp).toBe(0);
    expect(user!.xpProgress?.nextLevel).toBe(1);
  });

  test("returns null when no row exists in any table", () => {
    const user = buildShenronUserFromDbSnapshot("1527405876695142620", {
      botUser: null,
      discordMember: null,
      topRole: null,
      siteUser: null,
      achievements: [],
      inventory: [],
      fusion: null,
    });
    expect(user).toBeNull();
  });
});
