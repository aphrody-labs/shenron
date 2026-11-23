/**
 * Discord user profiles (username + avatar hash) cached in memory and synced to
 * `apps/server` via `BackendClient` (zero direct DB access).
 */
import type { Client, User } from "discord.js";
import { container } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";

export type DiscordUserData = {
  username: string | null;
  avatarHash: string | null;
  expiresAt: number;
};

type ProfileRow = {
  user_id: string;
  username: string | null;
  avatar_hash: string | null;
  updated_at: number;
};

const MEMORY_TTL_MS = 5 * 60_000;
const MEMORY_MAX = 1024;
const PERSISTED_FRESH_MS = 6 * 60 * 60_000;
const REST_TIMEOUT_MS = 2500;

const memory = new Map<string, DiscordUserData>();

async function readPersisted(id: string): Promise<ProfileRow | null> {
  try {
    const backend = container.resolve(BackendClient);
    return await backend.rpc<ProfileRow | null>("discordProfiles.get", { userId: id });
  } catch (err) {
    logger.debug({ err, userId: id }, "discord profile backend read skipped");
    return null;
  }
}

async function persist(
  id: string,
  username: string | null,
  avatarHash: string | null,
): Promise<ProfileRow> {
  const updatedAt = Date.now();
  const fallback: ProfileRow = {
    user_id: id,
    username,
    avatar_hash: avatarHash,
    updated_at: updatedAt,
  };
  try {
    const backend = container.resolve(BackendClient);
    const saved = await backend.rpc<ProfileRow | null>("discordProfiles.upsert", {
      userId: id,
      username,
      avatarHash,
      updatedAt,
    });
    return saved ?? fallback;
  } catch (err) {
    logger.debug({ err, userId: id }, "discord profile backend write skipped");
    return fallback;
  }
}

function remember(id: string, username: string | null, avatarHash: string | null): DiscordUserData {
  const entry: DiscordUserData = {
    username,
    avatarHash,
    expiresAt: Date.now() + MEMORY_TTL_MS,
  };
  memory.delete(id);
  if (memory.size >= MEMORY_MAX) {
    const oldest = memory.keys().next().value;
    if (oldest) memory.delete(oldest);
  }
  memory.set(id, entry);
  return entry;
}

function clients(): Client[] {
  try {
    const map = container.resolve<Map<string, Client>>("ClientMap");
    return [...new Set(map.values())];
  } catch {
    return [];
  }
}

function liveMemberUser(id: string): User | null {
  for (const c of clients()) {
    const member = c.guilds.cache.get(env.GUILD_ID)?.members.cache.get(id);
    if (member && !member.user.partial) return member.user;
  }
  return null;
}

async function restFetch(id: string): Promise<User | null> {
  const [shenron] = clients();
  if (!shenron) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      shenron.users.fetch(id, { force: true }).catch(() => null),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), REST_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function recordDiscordProfile(
  user: Pick<User, "id" | "username" | "avatar">,
): Promise<DiscordUserData> {
  const username = user.username ?? null;
  const avatarHash = user.avatar ?? null;
  const cached = memory.get(user.id);
  const changed = !cached || cached.username !== username || cached.avatarHash !== avatarHash;
  if (changed) {
    const current = await persist(user.id, username, avatarHash);
    return remember(user.id, current.username, current.avatar_hash);
  }
  return remember(user.id, username, avatarHash);
}

export async function fetchDiscordUserCached(id: string): Promise<DiscordUserData> {
  const cached = memory.get(id);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const live = liveMemberUser(id);
  if (live) return recordDiscordProfile(live);

  const stored = await readPersisted(id);
  if (stored && Date.now() - stored.updated_at < PERSISTED_FRESH_MS) {
    return remember(id, stored.username, stored.avatar_hash);
  }

  const fetched = await restFetch(id);
  if (fetched) {
    const current = await persist(id, fetched.username, fetched.avatar);
    return remember(id, current.username, current.avatar_hash);
  }

  return remember(id, stored?.username ?? null, stored?.avatar_hash ?? null);
}
