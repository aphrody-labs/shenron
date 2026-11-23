import "./setup";
import { describe, expect, test } from "bun:test";
import { GuildMirrorStore, type MemberRow } from "../src/services/GuildMirrorService";

const member = (id: string, extra: Partial<MemberRow> = {}): MemberRow => ({
  user_id: id,
  username: `user${id}`,
  global_name: null,
  nickname: null,
  avatar_hash: null,
  guild_avatar_hash: null,
  bot: 0,
  joined_at: 1_700_000_000_000,
  premium_since: null,
  timeout_until: null,
  pending: 0,
  role_ids: "[]",
  top_role_id: null,
  ...extra,
});

const role = (id: string, name: string) => ({
  id,
  name,
  color: 0,
  position: 1,
  hoist: 0,
  managed: 0,
  mentionable: 0,
  permissions: "0",
  icon: null,
  unicode_emoji: null,
  member_count: 0,
});

const channel = (id: string, name: string) => ({
  id,
  name,
  type: 0,
  parent_id: null,
  position: 0,
  topic: null,
  nsfw: 0,
  rate_limit: 0,
});

describe("GuildMirrorStore (in-memory)", () => {
  test("full sync marks absent entities without deleting them", async () => {
    const store = new GuildMirrorStore();
    store.replaceAll({
      members: [member("1"), member("2", { premium_since: 1, role_ids: '["10"]' })],
      roles: [role("10", "Saiyan"), role("11", "Namek")],
      channels: [channel("100", "général"), channel("101", "bot")],
    });
    expect(store.stats()).toMatchObject({
      membersPresent: 2,
      membersLeft: 0,
      boosters: 1,
      roles: 2,
      channels: 2,
    });

    await Bun.sleep(2);
    const gone = store.replaceAll({
      members: [member("2", { nickname: "Vegeta" })],
      roles: [role("10", "Saiyan")],
      channels: [channel("100", "général")],
    });
    expect(gone).toEqual({ membersLeft: 1, rolesDeleted: 1, channelsDeleted: 1 });
    expect(store.stats()).toMatchObject({
      membersPresent: 1,
      membersLeft: 1,
      roles: 1,
      channels: 1,
    });
    expect(store.findMembers("Vege")).toHaveLength(1);
  });

  test("returning member becomes present again", () => {
    const store = new GuildMirrorStore();
    store.upsertMembers([member("7")]);
    store.markMemberLeft("7");
    expect(store.stats()).toMatchObject({ membersPresent: 0, membersLeft: 1 });
    store.upsertMembers([member("7")]);
    expect(store.stats()).toMatchObject({ membersPresent: 1, membersLeft: 0 });
  });
});
