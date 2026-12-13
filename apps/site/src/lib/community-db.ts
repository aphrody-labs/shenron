// SPDX-License-Identifier: Apache-2.0
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { discordDefaultAvatarUrl } from "@aphrody/shenron-config/public-urls";
import {
  CORE_RACE_WAR_KEYS,
  RACE_WAR_META,
  SHENRON_WISHES,
  normalizeRaceKey,
  prevUtcDayKey,
  sanitizeCommunityConfig,
  utcDayKey,
  utcWeekKey,
  weeklyDragonBallSpots,
  type CommunityConfig,
  type DailyQuestId,
  type DragonBallSpot,
  type ShenronWishId,
} from "@/lib/community";
import { notifyBotProfileSync, readMergedShopCatalogFromDb } from "@/lib/profile-card-studio-db";

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function parsePrefs(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return p && typeof p === "object" ? (p as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function resolveMemberName(r: {
  nickname?: string | null;
  global_name?: string | null;
  username?: string | null;
  id?: string;
}): string {
  return (
    r.nickname?.trim() ||
    r.global_name?.trim() ||
    r.username?.trim() ||
    `Guerrier #${(r.id ?? "0000").slice(-4)}`
  );
}

function resolveMemberAvatar(r: { id: string; avatar_hash?: string | null }): string {
  if (r.avatar_hash) {
    return `https://cdn.discordapp.com/avatars/${r.id}/${r.avatar_hash}.png?size=128`;
  }
  return discordDefaultAvatarUrl(r.id) ?? "https://cdn.discordapp.com/embed/avatars/0.png";
}

export interface CommunityPulse {
  totalWarriors: number;
  activeWeek: number;
  totalFusions: number;
  totalZeni: number;
  totalXp: number;
  nightBoostActive: boolean;
  currentSeason: string;
}

export interface CommunityCardGalleryItem {
  discordId: string;
  username: string;
  avatarUrl: string;
  xp: number;
  zeni: number;
  rank: number;
  race: string | null;
  raceKey: string;
  layout: string;
  theme: string;
  kiCount: number;
  updatedAt: number;
}

export interface CommunityFusionPair {
  id: number;
  userA: { id: string; username: string; avatarUrl: string; xp: number };
  userB: { id: string; username: string; avatarUrl: string; xp: number };
  combinedXp: number;
  createdAt: number;
}

export interface CommunityRaceStanding {
  key: string;
  label: string;
  color: string;
  motto: string;
  emoji: string;
  perk: string;
  wikiHref: string;
  members: number;
  totalXp: number;
  avgXp: number;
  sharePct: number;
  totalMessages: number;
  leaderName: string | null;
  leaderId: string | null;
}

export interface CommunityActivityItem {
  id: string;
  kind: "fusion" | "purchase" | "achievement" | "profile" | "gift";
  actorId: string;
  actorName: string;
  actorAvatar: string;
  text: string;
  at: number;
}

export interface CommunityMemberSummary {
  id: string;
  username: string;
  avatarUrl: string;
  xp: number;
  zeni: number;
  messages: number;
  race: string | null;
}

export interface MemberCommunityState {
  discordId: string;
  dayKey: string;
  weekKey: string;
  streak: number;
  quests: Array<{
    id: DailyQuestId;
    title: string;
    description: string;
    platform: "site" | "discord" | "both";
    rewardZeni: number;
    rewardXp: number;
    actionHref: string;
    actionLabel: string;
    completed: boolean;
    claimed: boolean;
  }>;
  dragonBalls: {
    weekKey: string;
    collected: number[];
    wishedThisWeek: boolean;
    wishesTotal: number;
    spots: DragonBallSpot[];
  };
  kiGivenToday: string[];
  kiReceived: number;
  receivedGifts: Array<{
    fromId: string;
    fromName: string;
    itemKey: string;
    itemName: string;
    message: string | null;
    at: number;
  }>;
}

export interface CommunityHubData {
  config: CommunityConfig;
  pulse: CommunityPulse;
  gallery: CommunityCardGalleryItem[];
  fusions: CommunityFusionPair[];
  races: CommunityRaceStanding[];
  activity: CommunityActivityItem[];
  podium: CommunityMemberSummary[];
}

const COMMUNITY_CONFIG_IDENTITY = "sys:community_config";

export async function readCommunityConfig(): Promise<CommunityConfig> {
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(
        sql`SELECT prefs FROM public.user_preferences WHERE identity = ${COMMUNITY_CONFIG_IDENTITY} LIMIT 1`,
      )
      .catch(() => []),
  );
  if (rows.length === 0) return sanitizeCommunityConfig(null);
  const prefs = parsePrefs(rows[0]?.prefs);
  return sanitizeCommunityConfig(prefs.communityConfig ?? prefs);
}

export async function writeCommunityConfig(config: CommunityConfig): Promise<CommunityConfig> {
  const clean = sanitizeCommunityConfig(config);
  const payload = JSON.stringify({ communityConfig: clean });
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES ('sys_community_config', ${COMMUNITY_CONFIG_IDENTITY}, 'system', ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);
  return clean;
}

async function readUserPrefsRow(discordId: string): Promise<{
  exists: boolean;
  prefs: Record<string, unknown>;
}> {
  const identity = `d:${discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  if (rows.length === 0) return { exists: false, prefs: {} };
  return { exists: true, prefs: parsePrefs(rows[0]?.prefs) };
}

async function writeUserPrefsRow(
  discordId: string,
  nextPrefs: Record<string, unknown>,
): Promise<void> {
  const identity = `d:${discordId}`;
  const payload = JSON.stringify(nextPrefs);
  const newId = `cp_${discordId}_${Date.now().toString(36)}`;
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${discordId}, ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);
}

function getParisHour(): number {
  try {
    const h = Number(
      // Server-side Paris night boost window, not visitor-facing.
      new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Europe/Paris",
        hour: "2-digit",
        hour12: false,
      }).format(new Date()),
    );
    return Number.isFinite(h) ? h : new Date().getUTCHours();
  } catch {
    return new Date().getUTCHours();
  }
}

export async function readCommunityHubData(): Promise<CommunityHubData> {
  const config = await readCommunityConfig();
  const sevenDaysAgo = Date.now() - 7 * 86_400_000;
  const parisHour = getParisHour();
  const startH = config.nightBoostStartHour;
  const endH = config.nightBoostEndHour;
  const nightBoostActive =
    startH > endH
      ? parisHour >= startH || parisHour < endH
      : parisHour >= startH && parisHour < endH;
  const now = new Date();
  const defaultSeason = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(now);
  const currentSeason =
    config.seasonLabel || defaultSeason.charAt(0).toUpperCase() + defaultSeason.slice(1);

  // Run sequential queries on the shared Hyperdrive pg.Client (no concurrent Promise.all).
  const pulseRes = await db
    .execute(sql`
      SELECT
        COUNT(*)::int AS total_warriors,
        COUNT(*) FILTER (WHERE COALESCE(updated_at, 0) >= ${sevenDaysAgo})::int AS active_week,
        COALESCE(SUM(GREATEST(0, COALESCE(zeni, 0))), 0)::bigint AS total_zeni,
        COALESCE(SUM(GREATEST(0, COALESCE(xp, 0))), 0)::bigint AS total_xp
      FROM bot.users
    `)
    .catch(() => []);
  const fusionsCountRes = await db
    .execute(sql`SELECT COUNT(*)::int AS c FROM bot.fusions`)
    .catch(() => []);
  const podiumRes = await db
    .execute(sql`
      SELECT u.id, u.xp, u.zeni, u.message_count, u.race,
             m.username, m.global_name, m.nickname, m.avatar_hash
      FROM bot.users u
      LEFT JOIN bot.discord_members m ON m.user_id = u.id
      WHERE COALESCE(m.bot, 0) = 0
      ORDER BY COALESCE(u.xp, 0) DESC
      LIMIT 6
    `)
    .catch(() => []);
  const galleryRes = await db
    .execute(sql`
      SELECT
        u.id, u.xp, u.zeni, u.race, u.equipped_card, u.updated_at,
        m.username, m.global_name, m.nickname, m.avatar_hash,
        p.prefs,
        (SELECT COUNT(*) + 1 FROM bot.users o WHERE COALESCE(o.xp, 0) > COALESCE(u.xp, 0))::int AS server_rank
      FROM bot.users u
      LEFT JOIN bot.discord_members m ON m.user_id = u.id
      LEFT JOIN public.user_preferences p ON p.identity = ('d:' || u.id)
      WHERE COALESCE(m.bot, 0) = 0
        AND (
          p.prefs ? 'profileCardStyle'
          OR p.prefs ? 'profileCardBg'
          OR u.equipped_card IS NOT NULL
          OR u.equipped_banner IS NOT NULL
          OR u.equipped_color IS NOT NULL
          OR COALESCE(u.xp, 0) > 0
        )
      ORDER BY
        COALESCE((p.prefs->>'communityKiCount')::int, 0) DESC,
        CASE WHEN (p.prefs ? 'profileCardStyle' OR p.prefs ? 'profileCardBg') THEN 1 ELSE 0 END DESC,
        COALESCE(u.xp, 0) DESC
      LIMIT 24
    `)
    .catch(() => []);
  const fusionsRes = await db
    .execute(sql`
      SELECT
        f.id, f.user_a, f.user_b, f.created_at,
        ua.xp AS xp_a, ub.xp AS xp_b,
        ma.username AS un_a, ma.global_name AS gn_a, ma.nickname AS nn_a, ma.avatar_hash AS av_a,
        mb.username AS un_b, mb.global_name AS gn_b, mb.nickname AS nn_b, mb.avatar_hash AS av_b
      FROM bot.fusions f
      LEFT JOIN bot.users ua ON ua.id = f.user_a
      LEFT JOIN bot.users ub ON ub.id = f.user_b
      LEFT JOIN bot.discord_members ma ON ma.user_id = f.user_a
      LEFT JOIN bot.discord_members mb ON mb.user_id = f.user_b
      WHERE f.user_a IS NOT NULL AND f.user_b IS NOT NULL
      ORDER BY (COALESCE(ua.xp, 0) + COALESCE(ub.xp, 0)) DESC
      LIMIT 12
    `)
    .catch(() => []);
  const raceRes = await db
    .execute(sql`
      SELECT
        u.id, u.race, u.xp, u.message_count,
        m.username, m.global_name, m.nickname
      FROM bot.users u
      LEFT JOIN bot.discord_members m ON m.user_id = u.id
      WHERE COALESCE(m.bot, 0) = 0 AND COALESCE(u.xp, 0) > 0
    `)
    .catch(() => []);
  const recentInvRes = await db
    .execute(sql`
      SELECT i.id, i.user_id, i.item_type, i.item_key, i.acquired_at,
             m.username, m.global_name, m.nickname, m.avatar_hash
      FROM bot.inventory i
      LEFT JOIN bot.discord_members m ON m.user_id = i.user_id
      WHERE COALESCE(i.acquired_at, 0) > 0
      ORDER BY i.acquired_at DESC
      LIMIT 10
    `)
    .catch(() => []);
  const recentAchRes = await db
    .execute(sql`
      SELECT a.id, a.user_id, a.code, a.unlocked_at,
             m.username, m.global_name, m.nickname, m.avatar_hash
      FROM bot.achievements a
      LEFT JOIN bot.discord_members m ON m.user_id = a.user_id
      WHERE COALESCE(a.unlocked_at, 0) > 0
      ORDER BY a.unlocked_at DESC
      LIMIT 8
    `)
    .catch(() => []);

  const pr = toRows<{
    total_warriors?: number;
    active_week?: number;
    total_zeni?: string | number;
    total_xp?: string | number;
  }>(pulseRes)[0];
  const fc = toRows<{ c?: number }>(fusionsCountRes)[0];

  const pulse: CommunityPulse = {
    totalWarriors: num(pr?.total_warriors, 0),
    activeWeek: num(pr?.active_week, 0),
    totalFusions: num(fc?.c, 0),
    totalZeni: num(pr?.total_zeni, 0),
    totalXp: num(pr?.total_xp, 0),
    nightBoostActive,
    currentSeason: currentSeason.charAt(0).toUpperCase() + currentSeason.slice(1),
  };

  const podium: CommunityMemberSummary[] = toRows<{
    id: string;
    xp?: number;
    zeni?: number;
    message_count?: number;
    race?: string | null;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
    avatar_hash?: string | null;
  }>(podiumRes).map((r) => ({
    id: r.id,
    username: resolveMemberName(r),
    avatarUrl: resolveMemberAvatar(r),
    xp: num(r.xp, 0),
    zeni: num(r.zeni, 0),
    messages: num(r.message_count, 0),
    race: r.race ?? null,
  }));

  const gallery: CommunityCardGalleryItem[] = toRows<{
    id: string;
    xp?: number;
    zeni?: number;
    race?: string | null;
    equipped_card?: string | null;
    updated_at?: number;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
    avatar_hash?: string | null;
    prefs?: unknown;
    server_rank?: number;
  }>(galleryRes).map((r) => {
    const prefs = parsePrefs(r.prefs);
    const style =
      prefs.profileCardStyle && typeof prefs.profileCardStyle === "object"
        ? (prefs.profileCardStyle as Record<string, unknown>)
        : {};
    return {
      discordId: r.id,
      username: resolveMemberName(r),
      avatarUrl: resolveMemberAvatar(r),
      xp: num(r.xp, 0),
      zeni: num(r.zeni, 0),
      rank: num(r.server_rank, 0),
      race: r.race ?? null,
      raceKey: normalizeRaceKey(r.race),
      layout: typeof style.layout === "string" ? style.layout : "classic",
      theme: r.equipped_card || "default",
      kiCount: num(prefs.communityKiCount, 0),
      updatedAt: num(r.updated_at, 0),
    };
  });

  const fusions: CommunityFusionPair[] = toRows<{
    id: number;
    user_a: string;
    user_b: string;
    created_at?: number;
    xp_a?: number;
    xp_b?: number;
    un_a?: string | null;
    gn_a?: string | null;
    nn_a?: string | null;
    av_a?: string | null;
    un_b?: string | null;
    gn_b?: string | null;
    nn_b?: string | null;
    av_b?: string | null;
  }>(fusionsRes).map((r) => {
    const xpA = num(r.xp_a, 0);
    const xpB = num(r.xp_b, 0);
    return {
      id: num(r.id, 0),
      userA: {
        id: r.user_a,
        username: resolveMemberName({
          id: r.user_a,
          username: r.un_a,
          global_name: r.gn_a,
          nickname: r.nn_a,
        }),
        avatarUrl: resolveMemberAvatar({ id: r.user_a, avatar_hash: r.av_a }),
        xp: xpA,
      },
      userB: {
        id: r.user_b,
        username: resolveMemberName({
          id: r.user_b,
          username: r.un_b,
          global_name: r.gn_b,
          nickname: r.nn_b,
        }),
        avatarUrl: resolveMemberAvatar({ id: r.user_b, avatar_hash: r.av_b }),
        xp: xpB,
      },
      combinedXp: xpA + xpB,
      createdAt: num(r.created_at, 0),
    };
  });

  // Aggregate Race War standings (always include all 6 core playable factions, including Démons du Froid)
  const raceMap = new Map<
    string,
    {
      members: number;
      totalXp: number;
      totalMessages: number;
      bestXp: number;
      leaderName: string | null;
      leaderId: string | null;
    }
  >();
  for (const coreKey of CORE_RACE_WAR_KEYS) {
    raceMap.set(coreKey, {
      members: 0,
      totalXp: 0,
      totalMessages: 0,
      bestXp: -1,
      leaderName: null,
      leaderId: null,
    });
  }
  for (const r of toRows<{
    id: string;
    race?: string | null;
    xp?: number;
    message_count?: number;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
  }>(raceRes)) {
    const key = normalizeRaceKey(r.race);
    const cur = raceMap.get(key) ?? {
      members: 0,
      totalXp: 0,
      totalMessages: 0,
      bestXp: -1,
      leaderName: null,
      leaderId: null,
    };
    const xpVal = num(r.xp, 0);
    cur.members += 1;
    cur.totalXp += xpVal;
    cur.totalMessages += num(r.message_count, 0);
    if (xpVal > cur.bestXp) {
      cur.bestXp = xpVal;
      cur.leaderName = resolveMemberName(r);
      cur.leaderId = r.id;
    }
    raceMap.set(key, cur);
  }

  const grandTotalRaceXp = Math.max(
    1,
    [...raceMap.values()].reduce((acc, agg) => acc + agg.totalXp, 0),
  );

  const races: CommunityRaceStanding[] = [...raceMap.entries()]
    .map(([key, agg]) => {
      const meta = RACE_WAR_META[key] ?? RACE_WAR_META.other!;
      return {
        key,
        label: meta.label,
        color: meta.color,
        motto: meta.motto,
        emoji: meta.emoji,
        perk: meta.perk,
        wikiHref: meta.wikiHref,
        members: agg.members,
        totalXp: agg.totalXp,
        avgXp: agg.members > 0 ? Math.round(agg.totalXp / agg.members) : 0,
        sharePct: Math.round((agg.totalXp / grandTotalRaceXp) * 1000) / 10,
        totalMessages: agg.totalMessages,
        leaderName: agg.leaderName,
        leaderId: agg.leaderId,
      };
    })
    .toSorted((a, b) => b.totalXp - a.totalXp || b.members - a.members);

  // Merge real live activity items
  const activity: CommunityActivityItem[] = [];
  for (const f of fusions.slice(0, 6)) {
    if (f.createdAt > 0) {
      activity.push({
        id: `fusion-${f.id}`,
        kind: "fusion",
        actorId: f.userA.id,
        actorName: f.userA.username,
        actorAvatar: f.userA.avatarUrl,
        text: `a fusionné avec ${f.userB.username}`,
        at: f.createdAt,
      });
    }
  }
  for (const inv of toRows<{
    id: number;
    user_id: string;
    item_type: string;
    item_key: string;
    acquired_at: number;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
    avatar_hash?: string | null;
  }>(recentInvRes)) {
    const typeLabel =
      inv.item_type === "card_media"
        ? "un fond d'archive"
        : inv.item_type === "banner"
          ? "une bannière"
          : inv.item_type === "title"
            ? "un titre"
            : inv.item_type === "badge"
              ? "un badge"
              : inv.item_type === "color"
                ? "une aura couleur"
                : "un article boutique";
    activity.push({
      id: `inv-${inv.id}`,
      kind: "purchase",
      actorId: inv.user_id,
      actorName: resolveMemberName({ ...inv, id: inv.user_id }),
      actorAvatar: resolveMemberAvatar({ id: inv.user_id, avatar_hash: inv.avatar_hash }),
      text: `a débloqué ${typeLabel} (${inv.item_key})`,
      at: num(inv.acquired_at, 0),
    });
  }
  for (const ach of toRows<{
    id: number;
    user_id: string;
    code: string;
    unlocked_at: number;
    username?: string | null;
    global_name?: string | null;
    nickname?: string | null;
    avatar_hash?: string | null;
  }>(recentAchRes)) {
    activity.push({
      id: `ach-${ach.id}`,
      kind: "achievement",
      actorId: ach.user_id,
      actorName: resolveMemberName({ ...ach, id: ach.user_id }),
      actorAvatar: resolveMemberAvatar({ id: ach.user_id, avatar_hash: ach.avatar_hash }),
      text: `a débloqué le succès « ${ach.code} »`,
      at: num(ach.unlocked_at, 0),
    });
  }
  activity.sort((a, b) => b.at - a.at);

  return {
    config,
    pulse,
    gallery,
    fusions,
    races,
    activity: activity.slice(0, 14),
    podium,
  };
}

export async function readMemberCommunityState(discordId: string): Promise<MemberCommunityState> {
  const dayKey = utcDayKey();
  const weekKey = utcWeekKey();
  const config = await readCommunityConfig();
  const { prefs } = await readUserPrefsRow(discordId);
  const userRows = await db
    .execute(sql`
      SELECT daily_streak, last_daily_quest_at, updated_at, message_count
      FROM bot.users
      WHERE id = ${discordId}
      LIMIT 1
    `)
    .catch(() => []);

  const u = toRows<{
    daily_streak?: number;
    last_daily_quest_at?: number;
    updated_at?: number;
    message_count?: number;
  }>(userRows)[0];

  const comm = (
    prefs.community && typeof prefs.community === "object" ? prefs.community : {}
  ) as Record<string, unknown>;
  const dailyMap = (comm.daily && typeof comm.daily === "object" ? comm.daily : {}) as Record<
    string,
    { completed?: string[]; claimed?: string[]; kiGiven?: string[] }
  >;
  const today = dailyMap[dayKey] ?? {};

  const completedSet = new Set<string>(Array.isArray(today.completed) ? today.completed : []);
  const claimedSet = new Set<string>(Array.isArray(today.claimed) ? today.claimed : []);
  const kiGivenToday = Array.isArray(today.kiGiven)
    ? today.kiGiven.filter((x) => typeof x === "string")
    : [];

  // Auto-complete visit_sanctuary and check Discord activity today
  completedSet.add("visit_sanctuary");
  if (kiGivenToday.length > 0) completedSet.add("give_ki");
  const startOfDayMs = Date.parse(`${dayKey}T00:00:00.000Z`);
  if (num(u?.last_daily_quest_at, 0) >= startOfDayMs || num(u?.updated_at, 0) >= startOfDayMs) {
    completedSet.add("discord_activity");
  }

  const dbMap = (
    comm.dragonBalls && typeof comm.dragonBalls === "object" ? comm.dragonBalls : {}
  ) as Record<string, { collected?: number[]; wished?: boolean }>;
  const weekDb = dbMap[weekKey] ?? {};
  const collected = Array.isArray(weekDb.collected)
    ? [...new Set(weekDb.collected.map(Number).filter((n) => n >= 1 && n <= 7))].toSorted(
        (a, b) => a - b,
      )
    : [];

  const receivedGifts = Array.isArray(prefs.receivedGifts)
    ? (prefs.receivedGifts as MemberCommunityState["receivedGifts"]).slice(0, 12)
    : [];

  const activeSpots = config.dragonBalls.useCustomSpots
    ? config.dragonBalls.customSpots
    : weeklyDragonBallSpots(weekKey);

  return {
    discordId,
    dayKey,
    weekKey,
    streak: Math.max(num(comm.streak, 0), num(u?.daily_streak, 0)),
    quests: config.quests
      .filter((q) => q.enabled)
      .map((q) => ({
        id: q.id,
        title: q.title,
        description: q.description,
        platform: q.platform,
        rewardZeni: q.rewardZeni,
        rewardXp: q.rewardXp,
        actionHref: q.actionHref,
        actionLabel: q.actionLabel,
        completed: completedSet.has(q.id),
        claimed: claimedSet.has(q.id),
      })),
    dragonBalls: {
      weekKey,
      collected,
      wishedThisWeek: Boolean(weekDb.wished),
      wishesTotal: num(comm.wishesTotal, 0),
      spots: activeSpots,
    },
    kiGivenToday,
    kiReceived: num(prefs.communityKiCount, 0),
    receivedGifts,
  };
}

export async function giveCardKi(
  giverDiscordId: string,
  targetDiscordId: string,
): Promise<{ ok: boolean; error?: string; kiCount?: number; alreadyGiven?: boolean }> {
  if (giverDiscordId === targetDiscordId) {
    return { ok: false, error: "Tu ne peux pas t'envoyer du Ki à toi-même." };
  }
  const dayKey = utcDayKey();
  const giverRow = await readUserPrefsRow(giverDiscordId);
  const targetRow = await readUserPrefsRow(targetDiscordId);

  const gComm = (
    giverRow.prefs.community && typeof giverRow.prefs.community === "object"
      ? { ...(giverRow.prefs.community as Record<string, unknown>) }
      : {}
  ) as Record<string, unknown>;
  const daily = (
    gComm.daily && typeof gComm.daily === "object"
      ? {
          ...(gComm.daily as Record<
            string,
            { completed?: string[]; claimed?: string[]; kiGiven?: string[] }
          >),
        }
      : {}
  ) as Record<string, { completed?: string[]; claimed?: string[]; kiGiven?: string[] }>;
  const today = { ...daily[dayKey] };
  const kiGiven = Array.isArray(today.kiGiven) ? [...today.kiGiven] : [];

  if (kiGiven.includes(targetDiscordId)) {
    return {
      ok: true,
      alreadyGiven: true,
      kiCount: num(targetRow.prefs.communityKiCount, 0),
    };
  }

  kiGiven.push(targetDiscordId);
  const completed = new Set<string>(Array.isArray(today.completed) ? today.completed : []);
  completed.add("give_ki");
  daily[dayKey] = {
    ...today,
    kiGiven,
    completed: [...completed],
  };
  gComm.daily = daily;

  const nextKiCount = num(targetRow.prefs.communityKiCount, 0) + 1;
  await writeUserPrefsRow(giverDiscordId, { ...giverRow.prefs, community: gComm });
  await writeUserPrefsRow(targetDiscordId, { ...targetRow.prefs, communityKiCount: nextKiCount });

  return { ok: true, kiCount: nextKiCount, alreadyGiven: false };
}

export async function trackDailyQuest(
  discordId: string,
  questId: DailyQuestId,
): Promise<{ ok: boolean }> {
  const dayKey = utcDayKey();
  const row = await readUserPrefsRow(discordId);
  const comm = (
    row.prefs.community && typeof row.prefs.community === "object"
      ? { ...(row.prefs.community as Record<string, unknown>) }
      : {}
  ) as Record<string, unknown>;
  const daily = (
    comm.daily && typeof comm.daily === "object"
      ? {
          ...(comm.daily as Record<
            string,
            { completed?: string[]; claimed?: string[]; kiGiven?: string[] }
          >),
        }
      : {}
  ) as Record<string, { completed?: string[]; claimed?: string[]; kiGiven?: string[] }>;
  const today = { ...daily[dayKey] };
  const completed = new Set<string>(Array.isArray(today.completed) ? today.completed : []);
  completed.add(questId);
  daily[dayKey] = { ...today, completed: [...completed] };
  comm.daily = daily;
  await writeUserPrefsRow(discordId, { ...row.prefs, community: comm });
  return { ok: true };
}

export async function claimDailyQuestReward(
  discordId: string,
  questId: DailyQuestId,
): Promise<{
  ok: boolean;
  error?: string;
  rewardZeni?: number;
  rewardXp?: number;
  streakBonusZeni?: number;
  streak?: number;
}> {
  const config = await readCommunityConfig();
  if (!config.features.questsEnabled) {
    return { ok: false, error: "Les quêtes quotidiennes sont temporairement désactivées." };
  }
  const quest = config.quests.find((q) => q.id === questId && q.enabled);
  if (!quest) return { ok: false, error: "Quête inconnue ou désactivée." };

  const state = await readMemberCommunityState(discordId);
  const qState = state.quests.find((q) => q.id === questId);
  if (!qState) return { ok: false, error: "Quête introuvable." };
  if (qState.claimed) return { ok: false, error: "Récompense déjà réclamée aujourd'hui." };
  if (!qState.completed) {
    return { ok: false, error: "Termine d'abord l'objectif avant de réclamer la récompense." };
  }

  const dayKey = state.dayKey;
  const prevKey = prevUtcDayKey();
  const row = await readUserPrefsRow(discordId);
  const comm = (
    row.prefs.community && typeof row.prefs.community === "object"
      ? { ...(row.prefs.community as Record<string, unknown>) }
      : {}
  ) as Record<string, unknown>;
  const daily = (
    comm.daily && typeof comm.daily === "object"
      ? {
          ...(comm.daily as Record<
            string,
            { completed?: string[]; claimed?: string[]; kiGiven?: string[] }
          >),
        }
      : {}
  ) as Record<string, { completed?: string[]; claimed?: string[]; kiGiven?: string[] }>;
  const today = { ...daily[dayKey] };
  const claimed = new Set<string>(Array.isArray(today.claimed) ? today.claimed : []);
  const completed = new Set<string>(Array.isArray(today.completed) ? today.completed : []);
  claimed.add(questId);
  completed.add(questId);
  daily[dayKey] = { ...today, claimed: [...claimed], completed: [...completed] };
  comm.daily = daily;

  // Update daily streak once per day when first quest is claimed
  let streak = num(comm.streak, 0);
  let streakBonusZeni = 0;
  if (comm.lastClaimDay !== dayKey) {
    streak = comm.lastClaimDay === prevKey ? streak + 1 : 1;
    comm.streak = streak;
    comm.lastClaimDay = dayKey;
    const milestone = config.streakMilestones.find((m) => m.days === streak);
    if (milestone) streakBonusZeni = milestone.bonusZeni;
  }

  const totalZeni = quest.rewardZeni + streakBonusZeni;
  await db.execute(sql`
    UPDATE bot.users
    SET zeni = COALESCE(zeni, 0) + ${totalZeni},
        xp = COALESCE(xp, 0) + ${quest.rewardXp},
        updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
    WHERE id = ${discordId}
  `);
  await writeUserPrefsRow(discordId, { ...row.prefs, community: comm });
  await notifyBotProfileSync(discordId, `quest:${questId}`);

  return {
    ok: true,
    rewardZeni: quest.rewardZeni,
    rewardXp: quest.rewardXp,
    streakBonusZeni,
    streak,
  };
}

export async function collectWeeklyDragonBall(
  discordId: string,
  star: number,
): Promise<{ ok: boolean; error?: string; collected?: number[]; allSeven?: boolean }> {
  if (!Number.isInteger(star) || star < 1 || star > 7) {
    return { ok: false, error: "Numéro de Dragon Ball invalide (1 à 7)." };
  }
  const weekKey = utcWeekKey();
  const row = await readUserPrefsRow(discordId);
  const comm = (
    row.prefs.community && typeof row.prefs.community === "object"
      ? { ...(row.prefs.community as Record<string, unknown>) }
      : {}
  ) as Record<string, unknown>;
  const dbMap = (
    comm.dragonBalls && typeof comm.dragonBalls === "object"
      ? { ...(comm.dragonBalls as Record<string, { collected?: number[]; wished?: boolean }>) }
      : {}
  ) as Record<string, { collected?: number[]; wished?: boolean }>;
  const cur = { ...dbMap[weekKey] };
  const collected = new Set<number>(
    Array.isArray(cur.collected) ? cur.collected.map(Number).filter((n) => n >= 1 && n <= 7) : [],
  );
  collected.add(star);
  const sorted = [...collected].toSorted((a, b) => a - b);
  dbMap[weekKey] = { ...cur, collected: sorted };
  comm.dragonBalls = dbMap;
  await writeUserPrefsRow(discordId, { ...row.prefs, community: comm });
  return { ok: true, collected: sorted, allSeven: sorted.length === 7 };
}

export async function invokeShenronWish(
  discordId: string,
  wishId: ShenronWishId,
): Promise<{ ok: boolean; error?: string; summary?: string }> {
  const config = await readCommunityConfig();
  if (!config.features.dragonBallsEnabled) {
    return { ok: false, error: "La chasse aux Dragon Balls est temporairement désactivée." };
  }
  const wish = SHENRON_WISHES.find((w) => w.id === wishId);
  if (!wish) return { ok: false, error: "Vœu inconnu." };

  const weekKey = utcWeekKey();
  const row = await readUserPrefsRow(discordId);
  const comm = (
    row.prefs.community && typeof row.prefs.community === "object"
      ? { ...(row.prefs.community as Record<string, unknown>) }
      : {}
  ) as Record<string, unknown>;
  const dbMap = (
    comm.dragonBalls && typeof comm.dragonBalls === "object"
      ? { ...(comm.dragonBalls as Record<string, { collected?: number[]; wished?: boolean }>) }
      : {}
  ) as Record<string, { collected?: number[]; wished?: boolean }>;
  const cur = { ...dbMap[weekKey] };
  const collected = Array.isArray(cur.collected)
    ? [...new Set(cur.collected.map(Number).filter((n) => n >= 1 && n <= 7))]
    : [];

  if (collected.length < 7) {
    return {
      ok: false,
      error: `Il te manque encore ${7 - collected.length} Dragon Ball(s) cette semaine.`,
    };
  }
  if (cur.wished) {
    return {
      ok: false,
      error: "Tu as déjà invoqué Shenron cette semaine. Reviens la semaine prochaine !",
    };
  }

  const addZeni =
    wishId === "zeni"
      ? config.dragonBalls.wishZeniAmount
      : wishId === "badge"
        ? config.dragonBalls.wishBadgeBonusZeni
        : 0;
  const addXp = wishId === "xp" ? config.dragonBalls.wishXpAmount : 0;
  const badgeKey = config.dragonBalls.wishBadgeKey || "badge_shenron_invoker";

  await db.execute(sql`
    UPDATE bot.users
    SET zeni = COALESCE(zeni, 0) + ${addZeni},
        xp = COALESCE(xp, 0) + ${addXp},
        updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
    WHERE id = ${discordId}
  `);

  if (wishId === "badge") {
    const nowMs = Date.now();
    await db
      .execute(sql`
        INSERT INTO bot.inventory (id, user_id, item_type, item_key, acquired_at)
        SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${discordId}, 'badge', ${badgeKey}, ${nowMs}
        FROM bot.inventory
        WHERE NOT EXISTS (
          SELECT 1 FROM bot.inventory
          WHERE user_id = ${discordId} AND item_type = 'badge' AND item_key = ${badgeKey}
        )
      `)
      .catch(() => {});
  }

  dbMap[weekKey] = { ...cur, collected, wished: true };
  comm.dragonBalls = dbMap;
  comm.wishesTotal = num(comm.wishesTotal, 0) + 1;
  await writeUserPrefsRow(discordId, { ...row.prefs, community: comm });
  await notifyBotProfileSync(discordId, `shenron_wish:${wishId}`);

  const summary =
    wishId === "zeni"
      ? `+${addZeni} Ƶ`
      : wishId === "xp"
        ? `+${addXp} XP`
        : `Badge ${badgeKey} + ${addZeni} Ƶ`;
  return { ok: true, summary };
}

export async function searchCommunityMembers(
  query: string,
  limit = 10,
): Promise<CommunityMemberSummary[]> {
  const q = query.trim();
  const capped = Math.min(20, Math.max(1, limit));
  const rows = q
    ? toRows<{
        id: string;
        xp?: number;
        zeni?: number;
        message_count?: number;
        race?: string | null;
        username?: string | null;
        global_name?: string | null;
        nickname?: string | null;
        avatar_hash?: string | null;
      }>(
        await db
          .execute(sql`
            SELECT u.id, u.xp, u.zeni, u.message_count, u.race,
                   m.username, m.global_name, m.nickname, m.avatar_hash
            FROM bot.users u
            LEFT JOIN bot.discord_members m ON m.user_id = u.id
            WHERE COALESCE(m.bot, 0) = 0
              AND (
                u.id = ${q}
                OR LOWER(COALESCE(m.nickname, '')) LIKE ${`%${q.toLowerCase()}%`}
                OR LOWER(COALESCE(m.global_name, '')) LIKE ${`%${q.toLowerCase()}%`}
                OR LOWER(COALESCE(m.username, '')) LIKE ${`%${q.toLowerCase()}%`}
              )
            ORDER BY COALESCE(u.xp, 0) DESC
            LIMIT ${capped}
          `)
          .catch(() => []),
      )
    : toRows<{
        id: string;
        xp?: number;
        zeni?: number;
        message_count?: number;
        race?: string | null;
        username?: string | null;
        global_name?: string | null;
        nickname?: string | null;
        avatar_hash?: string | null;
      }>(
        await db
          .execute(sql`
            SELECT u.id, u.xp, u.zeni, u.message_count, u.race,
                   m.username, m.global_name, m.nickname, m.avatar_hash
            FROM bot.users u
            LEFT JOIN bot.discord_members m ON m.user_id = u.id
            WHERE COALESCE(m.bot, 0) = 0
            ORDER BY COALESCE(u.xp, 0) DESC
            LIMIT ${capped}
          `)
          .catch(() => []),
      );

  return rows.map((r) => ({
    id: r.id,
    username: resolveMemberName(r),
    avatarUrl: resolveMemberAvatar(r),
    xp: num(r.xp, 0),
    zeni: num(r.zeni, 0),
    messages: num(r.message_count, 0),
    race: r.race ?? null,
  }));
}

export async function giftShopItemToMember(opts: {
  senderDiscordId: string;
  senderName: string;
  recipientDiscordId: string;
  itemKey: string;
  message?: string | null;
}): Promise<{ ok: boolean; error?: string; balance?: number; itemName?: string }> {
  const config = await readCommunityConfig();
  if (!config.features.giftingEnabled) {
    return { ok: false, error: "Les cadeaux entre membres sont temporairement désactivés." };
  }
  if (opts.senderDiscordId === opts.recipientDiscordId) {
    return { ok: false, error: "Tu ne peux pas t'offrir un cadeau à toi-même." };
  }
  const catalog = await readMergedShopCatalogFromDb();
  const item = catalog.find((it) => it.key === opts.itemKey);
  if (!item) return { ok: false, error: "Article introuvable dans la boutique." };

  const senderRows = await db.execute(
    sql`SELECT zeni FROM bot.users WHERE id = ${opts.senderDiscordId} LIMIT 1`,
  );
  const recipientRows = await db.execute(
    sql`SELECT id FROM bot.users WHERE id = ${opts.recipientDiscordId} LIMIT 1`,
  );
  const existingInv = await db.execute(sql`
    SELECT 1 FROM bot.inventory
    WHERE user_id = ${opts.recipientDiscordId} AND item_type = ${item.type} AND item_key = ${item.key}
    LIMIT 1
  `);

  const senderZeni = num(toRows<{ zeni?: number }>(senderRows)[0]?.zeni, 0);
  if (toRows(recipientRows).length === 0) {
    return { ok: false, error: "Ce destinataire n'a pas encore de profil sur le serveur." };
  }
  if (toRows(existingInv).length > 0) {
    return { ok: false, error: "Ce membre possède déjà cet article !" };
  }
  if (senderZeni < item.price) {
    return {
      ok: false,
      error: `Solde insuffisant (${senderZeni} Ƶ disponibles pour ${item.price} Ƶ).`,
    };
  }

  const nowMs = Date.now();
  const debitRes = await db.execute(sql`
    UPDATE bot.users
    SET zeni = zeni - ${item.price},
        updated_at = GREATEST(COALESCE(updated_at, 0) + 1, FLOOR(EXTRACT(EPOCH FROM NOW()) * 1000)::bigint)
    WHERE id = ${opts.senderDiscordId} AND COALESCE(zeni, 0) >= ${item.price}
    RETURNING zeni
  `);
  const updatedRow = toRows<{ zeni?: number }>(debitRes)[0];
  if (!updatedRow) {
    return { ok: false, error: "Solde insuffisant au moment du débit." };
  }

  await db.execute(sql`
    INSERT INTO bot.inventory (id, user_id, item_type, item_key, acquired_at)
    SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${opts.recipientDiscordId}, ${item.type}, ${item.key}, ${nowMs}
    FROM bot.inventory
  `);

  const recPrefs = await readUserPrefsRow(opts.recipientDiscordId);
  const prevGifts = Array.isArray(recPrefs.prefs.receivedGifts)
    ? (recPrefs.prefs.receivedGifts as Array<Record<string, unknown>>)
    : [];
  const nextGifts = [
    {
      fromId: opts.senderDiscordId,
      fromName: opts.senderName,
      itemKey: item.key,
      itemName: item.name,
      message: opts.message?.trim().slice(0, 140) || null,
      at: nowMs,
    },
    ...prevGifts,
  ].slice(0, 20);
  await writeUserPrefsRow(opts.recipientDiscordId, { ...recPrefs.prefs, receivedGifts: nextGifts });
  await notifyBotProfileSync(opts.recipientDiscordId, `gift:${item.key}`);

  return {
    ok: true,
    balance: num(updatedRow.zeni, 0),
    itemName: item.name,
  };
}
