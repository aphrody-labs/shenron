// SPDX-License-Identifier: Apache-2.0

import { createHmac, timingSafeEqual } from "node:crypto";
import type { ServerWebSocket } from "bun";

const PORT = Number(process.env.PORT ?? "3005");
const SECRET = (
  process.env.ARENA_WS_SECRET ??
  process.env.BETTER_AUTH_SECRET ??
  "dev-dragon-crystal-secret-change-me"
).trim();
const ALLOWED_ORIGIN = (process.env.ALLOWED_ORIGIN ?? "*").trim();
const SITE_URL = (process.env.SITE_URL ?? "http://localhost:3000").trim().replace(/\/+$/, "");

const ARENA_W = 960;
const ARENA_H = 540;
const GROUND_Y = 448;

interface WsTokenPayload {
  discordId: string;
  username: string;
  avatar: string | null;
  equippedId: string;
  pvpWins: number;
  exp: number;
}

interface LobbyPlayer {
  discordId: string;
  username: string;
  avatar: string | null;
  equippedId: string;
  pvpWins: number;
  status: "available" | "in_battle";
  roomId: string | null;
  x: number;
  y: number;
  facing: 1 | -1;
  anim: string;
  lastChallengeSentAt: number;
  ws: ServerWebSocket<WsClientData>;
}

interface WsClientData {
  discordId: string;
}

interface PvpInputState {
  left?: boolean;
  right?: boolean;
  up?: boolean;
  down?: boolean;
  melee?: boolean;
  blast?: boolean;
  charge?: boolean;
  guardOrVanish?: boolean;
  special?: boolean;
  ultimate?: boolean;
  transform?: boolean;
  mash?: boolean;
}

interface PvpFighter {
  discordId: string;
  username: string;
  characterId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  ki: number;
  kiMax: number;
  formLevel: number;
  flying: boolean;
  guarding: boolean;
  anim: string;
  cooldown: number;
  iFrames: number;
  hitstun: number;
  input: PvpInputState;
}

interface PvpProjectile {
  id: number;
  owner: string;
  x: number;
  y: number;
  vx: number;
  damage: number;
  isBeam: boolean;
  width: number;
  height: number;
  color: string;
  life: number;
}

interface PvpRoom {
  id: string;
  p1: PvpFighter;
  p2: PvpFighter;
  projectiles: PvpProjectile[];
  clash: { active: boolean; x: number; y: number; tension: number; timer: number } | null;
  nextProjId: number;
  status: "playing" | "finished";
  winnerDiscordId: string | null;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

interface PendingChallenge {
  fromDiscordId: string;
  toDiscordId: string;
  expiresAt: number;
  timer: ReturnType<typeof setTimeout>;
}

const players = new Map<string, LobbyPlayer>();
const rooms = new Map<string, PvpRoom>();
const challenges = new Map<string, PendingChallenge>();
const quickQueue = new Set<string>();

function verifyToken(token: string): WsTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expected = createHmac("sha256", SECRET).update(encoded).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as WsTokenPayload;
    if (!payload.discordId || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function sendJson(ws: ServerWebSocket<WsClientData>, msg: unknown): void {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // Ignore closed socket
  }
}

function broadcastLobbyState(): void {
  const list = Array.from(players.values()).map((p) => ({
    discordId: p.discordId,
    username: p.username,
    avatar: p.avatar,
    equippedId: p.equippedId,
    pvpWins: p.pvpWins,
    status: p.status,
    x: Math.round(p.x),
    y: Math.round(p.y),
    facing: p.facing,
    anim: p.anim,
  }));
  const payload = JSON.stringify({ type: "lobby_state", players: list });
  for (const p of players.values()) {
    if (p.status === "available") {
      try {
        p.ws.send(payload);
      } catch {
        // Ignore
      }
    }
  }
}

async function reportPvpResult(
  winnerDiscordId: string,
  loserDiscordId: string,
  completed: boolean,
) {
  try {
    await fetch(`${SITE_URL}/api/games/dragon-crystal/pvp-result`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SECRET}`,
      },
      body: JSON.stringify({ winnerDiscordId, loserDiscordId, completed }),
    });
  } catch {
    // Non-fatal if site is unreachable in isolated test
  }
}

function makePvpFighter(p: LobbyPlayer, x: number, facing: 1 | -1): PvpFighter {
  return {
    discordId: p.discordId,
    username: p.username,
    characterId: p.equippedId,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: 140,
    maxHp: 140,
    ki: 45,
    kiMax: 120,
    formLevel: 0,
    flying: false,
    guarding: false,
    anim: "idle",
    cooldown: 0,
    iFrames: 0,
    hitstun: 0,
    input: {},
  };
}

function startPvpRoom(a: LobbyPlayer, b: LobbyPlayer): void {
  quickQueue.delete(a.discordId);
  quickQueue.delete(b.discordId);

  const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const room: PvpRoom = {
    id: roomId,
    p1: makePvpFighter(a, 200, 1),
    p2: makePvpFighter(b, ARENA_W - 200, -1),
    projectiles: [],
    clash: null,
    nextProjId: 1,
    status: "playing",
    winnerDiscordId: null,
    disconnectTimer: null,
  };

  rooms.set(roomId, room);
  a.status = "in_battle";
  a.roomId = roomId;
  b.status = "in_battle";
  b.roomId = roomId;

  const startPayload = {
    type: "pvp_start",
    roomId,
    p1: { discordId: a.discordId, username: a.username, characterId: a.equippedId },
    p2: { discordId: b.discordId, username: b.username, characterId: b.equippedId },
  };
  sendJson(a.ws, startPayload);
  sendJson(b.ws, startPayload);
  broadcastLobbyState();
}

function finishRoom(room: PvpRoom, winnerId: string, loserId: string, completed: boolean): void {
  if (room.status === "finished") return;
  room.status = "finished";
  room.winnerDiscordId = winnerId;
  if (room.disconnectTimer) clearTimeout(room.disconnectTimer);

  const p1Player = players.get(room.p1.discordId);
  const p2Player = players.get(room.p2.discordId);

  const endPayload = {
    type: "pvp_end",
    roomId: room.id,
    winnerDiscordId: winnerId,
    loserDiscordId: loserId,
    completed,
  };

  if (p1Player) {
    sendJson(p1Player.ws, endPayload);
    p1Player.status = "available";
    p1Player.roomId = null;
    if (p1Player.discordId === winnerId) p1Player.pvpWins += 1;
  }
  if (p2Player) {
    sendJson(p2Player.ws, endPayload);
    p2Player.status = "available";
    p2Player.roomId = null;
    if (p2Player.discordId === winnerId) p2Player.pvpWins += 1;
  }

  rooms.delete(room.id);
  void reportPvpResult(winnerId, loserId, completed);
  broadcastLobbyState();
}

function stepPvpFighter(room: PvpRoom, f: PvpFighter, other: PvpFighter, dt: number): void {
  f.cooldown = Math.max(0, f.cooldown - dt);
  f.iFrames = Math.max(0, f.iFrames - dt);
  f.hitstun = Math.max(0, f.hitstun - dt);
  f.ki = Math.min(f.kiMax, f.ki + 5 * dt);

  if (f.hitstun > 0) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 680 * dt;
    f.vx *= 0.94;
    f.anim = "hit";
  } else {
    f.facing = other.x >= f.x ? 1 : -1;
    f.guarding = Boolean(f.input.guardOrVanish);
    const charging = Boolean(f.input.charge && !f.guarding);

    if (
      f.input.guardOrVanish &&
      other.cooldown > 0.12 &&
      f.ki >= 20 &&
      Math.abs(f.x - other.x) < 140
    ) {
      f.ki -= 20;
      f.iFrames = 0.25;
      f.x = Math.max(36, Math.min(ARENA_W - 36, other.x - other.facing * 58));
      f.y = other.y;
      f.anim = "teleport";
    } else if (charging) {
      f.ki = Math.min(f.kiMax, f.ki + 38 * dt);
      f.anim = "ki_charge";
    } else if (f.input.transform && f.formLevel < 2 && f.ki >= 35) {
      f.ki -= 35;
      f.formLevel += 1;
      f.anim = "transform";
    } else if (!f.guarding) {
      const speed = 270 * (1 + f.formLevel * 0.15);
      const mx = (f.input.right ? 1 : 0) - (f.input.left ? 1 : 0);
      f.x += mx * speed * dt;
      if (f.input.up) {
        f.flying = true;
        f.vy = -speed * 0.78;
      } else if (f.input.down && f.y < GROUND_Y) {
        f.flying = true;
        f.vy = speed * 0.85;
      } else if (f.flying) {
        f.vy *= 0.85;
      } else if (f.y < GROUND_Y) {
        f.vy += 680 * dt;
      }
      f.y += f.vy * dt;
      f.anim = f.y < GROUND_Y - 4 ? "fly" : mx !== 0 ? "move" : "idle";
    }

    if (f.cooldown <= 0 && !f.guarding && !charging) {
      if (f.input.melee) {
        f.cooldown = 0.22;
        f.anim = "melee_1";
        if (Math.abs(other.x - f.x) < 74 && Math.abs(other.y - f.y) < 64 && other.iFrames <= 0) {
          const dmg = other.guarding ? 4 : Math.round(14 * (1 + f.formLevel * 0.2));
          other.hp = Math.max(0, other.hp - dmg);
          if (!other.guarding) {
            other.hitstun = 0.18;
            other.vx = f.facing * 180;
          }
        }
      } else if (f.input.blast && f.ki >= 12) {
        f.ki -= 12;
        f.cooldown = 0.28;
        f.anim = "ki_blast";
        room.projectiles.push({
          id: room.nextProjId++,
          owner: f.discordId,
          x: f.x + f.facing * 28,
          y: f.y - 36,
          vx: f.facing * 560,
          damage: 14,
          isBeam: false,
          width: 18,
          height: 18,
          color: "#38bdf8",
          life: 1.6,
        });
      } else if ((f.input.special && f.ki >= 40) || (f.input.ultimate && f.ki >= 75)) {
        const ult = Boolean(f.input.ultimate && f.ki >= 75);
        f.ki -= ult ? 75 : 40;
        f.cooldown = ult ? 0.8 : 0.6;
        f.anim = "special";
        room.projectiles.push({
          id: room.nextProjId++,
          owner: f.discordId,
          x: f.x + f.facing * 56,
          y: f.y - 36,
          vx: f.facing * 720,
          damage: ult ? 44 : 28,
          isBeam: true,
          width: ult ? 185 : 145,
          height: ult ? 36 : 26,
          color: ult ? "#fde047" : "#38bdf8",
          life: 0.75,
        });
      }
    }
  }

  f.x = Math.max(36, Math.min(ARENA_W - 36, f.x));
  if (f.y >= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
    f.flying = false;
  } else if (f.y < 64) {
    f.y = 64;
    f.vy = 0;
  }
}

// 25 Hz authoritative PvP loop
setInterval(() => {
  const dt = 0.04;
  for (const room of rooms.values()) {
    if (room.status !== "playing") continue;

    if (room.clash?.active) {
      if (room.p1.input.mash) room.clash.tension += 12;
      if (room.p2.input.mash) room.clash.tension -= 12;
      room.clash.timer -= dt;
      if (room.clash.tension >= 100 || room.clash.tension <= -100 || room.clash.timer <= 0) {
        const p1Won = room.clash.tension >= 0;
        const loser = p1Won ? room.p2 : room.p1;
        loser.hp = Math.max(0, loser.hp - 36);
        loser.hitstun = 0.35;
        loser.iFrames = 0.75;
        room.clash = null;
      }
    } else {
      stepPvpFighter(room, room.p1, room.p2, dt);
      stepPvpFighter(room, room.p2, room.p1, dt);

      for (const pr of room.projectiles) {
        pr.x += pr.vx * dt;
        pr.life -= dt;
      }

      const b1 = room.projectiles.find((p) => p.owner === room.p1.discordId && p.isBeam);
      const b2 = room.projectiles.find((p) => p.owner === room.p2.discordId && p.isBeam);
      if (b1 && b2 && Math.abs(b1.x - b2.x) < 120 && Math.abs(b1.y - b2.y) < 55) {
        room.clash = { active: true, x: (b1.x + b2.x) / 2, y: b1.y, tension: 0, timer: 3.5 };
        room.projectiles = [];
      } else {
        room.projectiles = room.projectiles.filter((pr) => {
          if (pr.life <= 0 || pr.x < -80 || pr.x > ARENA_W + 80) return false;
          const target = pr.owner === room.p1.discordId ? room.p2 : room.p1;
          if (
            target.iFrames <= 0 &&
            Math.abs(target.x - pr.x) < pr.width / 2 + 18 &&
            Math.abs(target.y - 36 - pr.y) < pr.height / 2 + 24
          ) {
            const dmg = target.guarding ? Math.max(2, Math.round(pr.damage * 0.2)) : pr.damage;
            target.hp = Math.max(0, target.hp - dmg);
            if (pr.isBeam && !target.guarding) {
              target.hitstun = 0.3;
              target.iFrames = 0.7;
            }
            return false;
          }
          return true;
        });
      }
    }

    if (room.p1.hp <= 0) {
      finishRoom(room, room.p2.discordId, room.p1.discordId, true);
      continue;
    }
    if (room.p2.hp <= 0) {
      finishRoom(room, room.p1.discordId, room.p2.discordId, true);
      continue;
    }

    const snap = JSON.stringify({
      type: "pvp_state",
      p1: {
        x: Math.round(room.p1.x),
        y: Math.round(room.p1.y),
        facing: room.p1.facing,
        hp: room.p1.hp,
        maxHp: room.p1.maxHp,
        ki: Math.round(room.p1.ki),
        kiMax: room.p1.kiMax,
        formLevel: room.p1.formLevel,
        guarding: room.p1.guarding,
        anim: room.p1.anim,
      },
      p2: {
        x: Math.round(room.p2.x),
        y: Math.round(room.p2.y),
        facing: room.p2.facing,
        hp: room.p2.hp,
        maxHp: room.p2.maxHp,
        ki: Math.round(room.p2.ki),
        kiMax: room.p2.kiMax,
        formLevel: room.p2.formLevel,
        guarding: room.p2.guarding,
        anim: room.p2.anim,
      },
      projectiles: room.projectiles.map((pr) => ({
        id: pr.id,
        x: Math.round(pr.x),
        y: Math.round(pr.y),
        isBeam: pr.isBeam,
        width: pr.width,
        height: pr.height,
        color: pr.color,
      })),
      clash: room.clash,
    });

    const p1Client = players.get(room.p1.discordId);
    const p2Client = players.get(room.p2.discordId);
    if (p1Client) p1Client.ws.send(snap);
    if (p2Client) p2Client.ws.send(snap);
  }
}, 40);

Bun.serve<WsClientData>({
  port: PORT,
  fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === "/health") {
      return Response.json(
        { ok: true, players: players.size, rooms: rooms.size },
        {
          headers: {
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
          },
        },
      );
    }

    if (ALLOWED_ORIGIN !== "*") {
      const origin = req.headers.get("origin");
      if (origin && origin !== ALLOWED_ORIGIN) {
        return new Response("Forbidden origin", { status: 403 });
      }
    }

    const token = url.searchParams.get("token") ?? "";
    const auth = verifyToken(token);
    if (!auth) {
      return new Response("Unauthorized", { status: 401 });
    }

    const upgraded = server.upgrade(req, {
      data: { discordId: auth.discordId },
    });
    if (!upgraded) {
      return new Response("Upgrade failed", { status: 400 });
    }
    (req as unknown as { __auth?: WsTokenPayload }).__auth = auth;
    return undefined;
  },
  websocket: {
    open(ws) {
      // Wait for hello or use existing entry
      sendJson(ws, { type: "connected", discordId: ws.data.discordId });
    },
    message(ws, raw) {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? "");
      if (type === "ping") {
        sendJson(ws, { type: "pong", ts: msg.ts });
        return;
      }

      if (type === "auth_join") {
        const token = String(msg.token ?? "");
        const auth = verifyToken(token);
        if (!auth || auth.discordId !== ws.data.discordId) {
          ws.close(1008, "Invalid token");
          return;
        }
        players.set(auth.discordId, {
          discordId: auth.discordId,
          username: auth.username,
          avatar: auth.avatar,
          equippedId: auth.equippedId,
          pvpWins: auth.pvpWins,
          status: "available",
          roomId: null,
          x: 200 + Math.random() * 520,
          y: GROUND_Y,
          facing: 1,
          anim: "idle",
          lastChallengeSentAt: 0,
          ws,
        });
        broadcastLobbyState();
        return;
      }

      const me = players.get(ws.data.discordId);
      if (!me) return;

      if (type === "lobby_move" && me.status === "available") {
        me.x = Math.max(40, Math.min(ARENA_W - 40, Number(msg.x ?? me.x)));
        me.y = Math.max(70, Math.min(GROUND_Y, Number(msg.y ?? me.y)));
        me.facing = msg.facing === -1 ? -1 : 1;
        me.anim = String(msg.anim ?? "idle");
        broadcastLobbyState();
        return;
      }

      if (type === "quick_match" && me.status === "available") {
        quickQueue.add(me.discordId);
        const opponentId = Array.from(quickQueue).find(
          (id) => id !== me.discordId && players.get(id)?.status === "available",
        );
        if (opponentId) {
          const opp = players.get(opponentId)!;
          startPvpRoom(opp, me);
        } else {
          sendJson(ws, { type: "queue_waiting" });
        }
        return;
      }

      if (type === "challenge" && me.status === "available") {
        const targetId = String(msg.targetDiscordId ?? "");
        const target = players.get(targetId);
        const now = Date.now();
        if (!target || target.discordId === me.discordId || target.status !== "available") return;
        if (now - me.lastChallengeSentAt < 5000) return;

        me.lastChallengeSentAt = now;
        const key = `${me.discordId}->${target.discordId}`;
        if (challenges.has(key)) return;

        const timer = setTimeout(() => {
          challenges.delete(key);
        }, 15_000);
        challenges.set(key, {
          fromDiscordId: me.discordId,
          toDiscordId: target.discordId,
          expiresAt: now + 15_000,
          timer,
        });
        sendJson(target.ws, {
          type: "challenge_received",
          fromDiscordId: me.discordId,
          fromUsername: me.username,
          expiresIn: 15,
        });
        return;
      }

      if (type === "challenge_response") {
        const fromId = String(msg.fromDiscordId ?? "");
        const accept = Boolean(msg.accept);
        const key = `${fromId}->${me.discordId}`;
        const pending = challenges.get(key);
        if (!pending) return;
        clearTimeout(pending.timer);
        challenges.delete(key);

        const challenger = players.get(fromId);
        if (!challenger || challenger.status !== "available" || me.status !== "available") return;
        if (accept) {
          startPvpRoom(challenger, me);
        } else {
          sendJson(challenger.ws, { type: "challenge_declined", byUsername: me.username });
        }
        return;
      }

      if (type === "pvp_input" && me.status === "in_battle" && me.roomId) {
        const room = rooms.get(me.roomId);
        if (!room || room.status !== "playing") return;
        const fighter = room.p1.discordId === me.discordId ? room.p1 : room.p2;
        fighter.input = (msg.input ?? {}) as PvpInputState;
      }
    },
    close(ws) {
      const id = ws.data.discordId;
      const me = players.get(id);
      if (!me) return;
      quickQueue.delete(id);

      if (me.status === "in_battle" && me.roomId) {
        const room = rooms.get(me.roomId);
        if (room && room.status === "playing") {
          const winnerId = room.p1.discordId === id ? room.p2.discordId : room.p1.discordId;
          room.disconnectTimer = setTimeout(() => {
            finishRoom(room, winnerId, id, false);
          }, 5000);
        }
      }

      players.delete(id);
      broadcastLobbyState();
    },
  },
});

console.log(`[dragon-crystal-realtime] listening on ws://0.0.0.0:${PORT}`);
