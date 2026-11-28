// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: 2026 Shenron contributors

//! Native Rust WebSocket room, matchmaking & 25 Hz authoritative PvP combat server
//! for Dragon Crystal Arena (`GET /arena-ws`, `GET /arena-ws/health`).
//!
//! Replaces the standalone Bun `realtime-server` sidecar so clients on
//! `https://dragonballfr.com/games/dragon-pixel/arena` connect natively over `wss://<host>/arena-ws`
//! with HMAC token authentication and direct PostgreSQL reward persistence.

use std::{
    collections::HashMap,
    sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant},
};

use axum::{
    Json,
    extract::{
        Query, State, WebSocketUpgrade,
        ws::{Message, WebSocket},
    },
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use base64::{Engine as _, engine::general_purpose::URL_SAFE_NO_PAD};
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tokio::sync::{Mutex, mpsc};

use crate::{
    AppState,
    auth::{constant_time_eq_bytes, hmac_sha256_bytes, now_ms},
    db::BackendStore,
};

const ARENA_W: f64 = 960.0;
const GROUND_Y: f64 = 448.0;
const PVP_WIN_REWARD: i64 = 250;
const PVP_PARTICIPATION_REWARD: i64 = 40;
const DEFAULT_DEV_SECRET: &str = "dev-dragon-crystal-secret-change-me";

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WsTokenPayload {
    pub discord_id: String,
    pub username: String,
    pub avatar: Option<String>,
    #[serde(default = "default_char")]
    pub equipped_id: String,
    #[serde(default)]
    pub pvp_wins: i64,
    pub exp: u64,
}

fn default_char() -> String {
    "goku_base".to_owned()
}

/// Verify an Arena WebSocket token (`<base64url_payload>.<base64url_hmac_sha256>`).
#[must_use]
pub fn verify_ws_token(token: &str, secret: &str, now_millis: u64) -> Option<WsTokenPayload> {
    let (encoded, sig) = token.trim().split_once('.')?;
    if encoded.is_empty() || sig.is_empty() || sig.contains('.') {
        return None;
    }
    let expected = URL_SAFE_NO_PAD.encode(hmac_sha256_bytes(secret.as_bytes(), encoded.as_bytes()));
    if !constant_time_eq_bytes(sig.as_bytes(), expected.as_bytes()) {
        return None;
    }
    let decoded = URL_SAFE_NO_PAD.decode(encoded.as_bytes()).ok()?;
    let payload: WsTokenPayload = serde_json::from_slice(&decoded).ok()?;
    if payload.discord_id.trim().is_empty() || payload.exp < now_millis {
        return None;
    }
    Some(payload)
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PvpInputState {
    #[serde(default)]
    left: bool,
    #[serde(default)]
    right: bool,
    #[serde(default)]
    up: bool,
    #[serde(default)]
    down: bool,
    #[serde(default)]
    melee: bool,
    #[serde(default)]
    blast: bool,
    #[serde(default)]
    charge: bool,
    #[serde(default)]
    guard_or_vanish: bool,
    #[serde(default)]
    special: bool,
    #[serde(default)]
    ultimate: bool,
    #[serde(default)]
    transform: bool,
    #[serde(default)]
    mash: bool,
}

#[derive(Debug, Clone)]
struct LobbyPlayer {
    discord_id: String,
    username: String,
    avatar: Option<String>,
    equipped_id: String,
    pvp_wins: i64,
    in_battle: bool,
    room_id: Option<String>,
    x: f64,
    y: f64,
    facing: i8,
    anim: String,
    last_challenge_sent_at: u64,
    tx: mpsc::UnboundedSender<String>,
}

#[derive(Debug, Clone)]
struct PvpFighter {
    discord_id: String,
    x: f64,
    y: f64,
    vx: f64,
    vy: f64,
    facing: i8,
    hp: i64,
    max_hp: i64,
    ki: f64,
    ki_max: f64,
    form_level: i64,
    flying: bool,
    guarding: bool,
    anim: String,
    cooldown: f64,
    i_frames: f64,
    hitstun: f64,
    input: PvpInputState,
}

#[derive(Debug, Clone)]
struct PvpProjectile {
    id: u64,
    owner: String,
    x: f64,
    y: f64,
    vx: f64,
    damage: i64,
    is_beam: bool,
    width: f64,
    height: f64,
    color: &'static str,
    life: f64,
}

#[derive(Debug, Clone)]
struct ClashState {
    active: bool,
    x: f64,
    y: f64,
    tension: f64,
    timer: f64,
}

#[derive(Debug, Clone)]
struct PvpRoom {
    id: String,
    p1: PvpFighter,
    p2: PvpFighter,
    projectiles: Vec<PvpProjectile>,
    clash: Option<ClashState>,
    next_proj_id: u64,
    finished: bool,
    disconnect_deadline: Option<(String, Instant)>,
}

#[derive(Debug, Clone)]
struct PendingChallenge {
    expires_at: u64,
}

#[derive(Default)]
struct ArenaInner {
    players: HashMap<String, LobbyPlayer>,
    rooms: HashMap<String, PvpRoom>,
    challenges: HashMap<String, PendingChallenge>,
    quick_queue: Vec<String>,
    room_seq: u64,
}

/// Shared Arena lobby + room state owned by [`AppState`].
pub struct ArenaState {
    inner: Mutex<ArenaInner>,
    loop_started: AtomicBool,
}

impl ArenaState {
    #[must_use]
    pub fn new() -> Arc<Self> {
        Arc::new(Self {
            inner: Mutex::new(ArenaInner::default()),
            loop_started: AtomicBool::new(false),
        })
    }

    fn ensure_tick_loop(self: &Arc<Self>, store: BackendStore) {
        if self.loop_started.swap(true, Ordering::SeqCst) {
            return;
        }
        let Ok(handle) = tokio::runtime::Handle::try_current() else {
            self.loop_started.store(false, Ordering::SeqCst);
            return;
        };
        let state = Arc::clone(self);
        handle.spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_millis(40));
            loop {
                interval.tick().await;
                let completed_matches = state.step_tick().await;
                for (winner, loser, completed) in completed_matches {
                    record_pvp_outcome(&store, &winner, &loser, completed).await;
                }
            }
        });
    }

    async fn step_tick(&self) -> Vec<(String, String, bool)> {
        let now_millis = now_ms();
        let now_inst = Instant::now();
        let mut inner = self.inner.lock().await;
        inner.challenges.retain(|_, c| c.expires_at > now_millis);

        let room_ids: Vec<String> = inner.rooms.keys().cloned().collect();
        let mut finished: Vec<(String, String, bool)> = Vec::new();
        let mut broadcasts: Vec<(mpsc::UnboundedSender<String>, String)> = Vec::new();

        for rid in room_ids {
            let Some(room) = inner.rooms.get_mut(&rid) else {
                continue;
            };
            if room.finished {
                continue;
            }
            if let Some((loser_id, deadline)) = &room.disconnect_deadline
                && now_inst >= *deadline
            {
                let loser = loser_id.clone();
                let winner = if room.p1.discord_id == loser {
                    room.p2.discord_id.clone()
                } else {
                    room.p1.discord_id.clone()
                };
                finished.push((winner, loser, false));
                continue;
            }

            let dt = 0.04;
            if let Some(clash) = &mut room.clash {
                if clash.active {
                    if room.p1.input.mash {
                        clash.tension += 12.0;
                    }
                    if room.p2.input.mash {
                        clash.tension -= 12.0;
                    }
                    clash.timer -= dt;
                    if clash.tension >= 100.0 || clash.tension <= -100.0 || clash.timer <= 0.0 {
                        let p1_won = clash.tension >= 0.0;
                        let loser = if p1_won { &mut room.p2 } else { &mut room.p1 };
                        loser.hp = (loser.hp - 36).max(0);
                        loser.hitstun = 0.35;
                        loser.i_frames = 0.75;
                        room.clash = None;
                    }
                }
            } else {
                let mut p1 = room.p1.clone();
                let mut p2 = room.p2.clone();
                let mut projs = std::mem::take(&mut room.projectiles);
                let mut next_proj = room.next_proj_id;

                step_fighter(&mut p1, &mut p2, &mut projs, &mut next_proj, dt);
                step_fighter(&mut p2, &mut p1, &mut projs, &mut next_proj, dt);

                room.p1 = p1;
                room.p2 = p2;
                room.next_proj_id = next_proj;

                for pr in &mut projs {
                    pr.x += pr.vx * dt;
                    pr.life -= dt;
                }

                let b1 = projs
                    .iter()
                    .find(|p| p.owner == room.p1.discord_id && p.is_beam)
                    .map(|p| (p.x, p.y));
                let b2 = projs
                    .iter()
                    .find(|p| p.owner == room.p2.discord_id && p.is_beam)
                    .map(|p| (p.x, p.y));
                if let (Some((x1, y1)), Some((x2, _))) = (b1, b2)
                    && (x1 - x2).abs() < 120.0
                {
                    room.clash = Some(ClashState {
                        active: true,
                        x: (x1 + x2) / 2.0,
                        y: y1,
                        tension: 0.0,
                        timer: 3.5,
                    });
                    projs.clear();
                } else {
                    projs.retain(|pr| {
                        if pr.life <= 0.0 || pr.x < -80.0 || pr.x > ARENA_W + 80.0 {
                            return false;
                        }
                        let target = if pr.owner == room.p1.discord_id {
                            &mut room.p2
                        } else {
                            &mut room.p1
                        };
                        if target.i_frames <= 0.0
                            && (target.x - pr.x).abs() < pr.width / 2.0 + 18.0
                            && (target.y - 36.0 - pr.y).abs() < pr.height / 2.0 + 24.0
                        {
                            let dmg = if target.guarding {
                                ((pr.damage as f64) * 0.2).round().max(2.0) as i64
                            } else {
                                pr.damage
                            };
                            target.hp = (target.hp - dmg).max(0);
                            if pr.is_beam && !target.guarding {
                                target.hitstun = 0.3;
                                target.i_frames = 0.7;
                            }
                            return false;
                        }
                        true
                    });
                }
                room.projectiles = projs;
            }

            if room.p1.hp <= 0 {
                finished.push((room.p2.discord_id.clone(), room.p1.discord_id.clone(), true));
                continue;
            }
            if room.p2.hp <= 0 {
                finished.push((room.p1.discord_id.clone(), room.p2.discord_id.clone(), true));
                continue;
            }

            let snap = json!({
                "type": "pvp_state",
                "p1": fighter_json(&room.p1),
                "p2": fighter_json(&room.p2),
                "projectiles": room.projectiles.iter().map(|pr| json!({
                    "id": pr.id,
                    "x": pr.x.round() as i64,
                    "y": pr.y.round() as i64,
                    "isBeam": pr.is_beam,
                    "width": pr.width,
                    "height": pr.height,
                    "color": pr.color,
                })).collect::<Vec<_>>(),
                "clash": room.clash.as_ref().map(|c| json!({
                    "active": c.active,
                    "x": c.x,
                    "y": c.y,
                    "tension": c.tension,
                    "timer": c.timer,
                })),
            })
            .to_string();

            let p1_id = room.p1.discord_id.clone();
            let p2_id = room.p2.discord_id.clone();
            if let Some(p1_client) = inner.players.get(&p1_id) {
                broadcasts.push((p1_client.tx.clone(), snap.clone()));
            }
            if let Some(p2_client) = inner.players.get(&p2_id) {
                broadcasts.push((p2_client.tx.clone(), snap));
            }
        }

        let lobby_changed = !finished.is_empty();
        for (winner_id, loser_id, completed) in &finished {
            let room_key = inner
                .rooms
                .values()
                .find(|r| {
                    (r.p1.discord_id == *winner_id && r.p2.discord_id == *loser_id)
                        || (r.p1.discord_id == *loser_id && r.p2.discord_id == *winner_id)
                })
                .map(|r| r.id.clone());
            if let Some(rk) = room_key {
                inner.rooms.remove(&rk);
                let end_payload = json!({
                    "type": "pvp_end",
                    "roomId": rk,
                    "winnerDiscordId": winner_id,
                    "loserDiscordId": loser_id,
                    "completed": completed,
                })
                .to_string();
                for pid in [winner_id, loser_id] {
                    if let Some(pl) = inner.players.get_mut(pid) {
                        pl.in_battle = false;
                        pl.room_id = None;
                        if pid == winner_id {
                            pl.pvp_wins += 1;
                        }
                        let _ = pl.tx.send(end_payload.clone());
                    }
                }
            }
        }
        if lobby_changed {
            enqueue_lobby_broadcast(&inner, &mut broadcasts);
        }
        drop(inner);

        for (tx, msg) in broadcasts {
            let _ = tx.send(msg);
        }
        finished
    }
}

fn fighter_json(f: &PvpFighter) -> Value {
    json!({
        "x": f.x.round() as i64,
        "y": f.y.round() as i64,
        "facing": f.facing,
        "hp": f.hp,
        "maxHp": f.max_hp,
        "ki": f.ki.round() as i64,
        "kiMax": f.ki_max,
        "formLevel": f.form_level,
        "guarding": f.guarding,
        "anim": f.anim,
    })
}

fn step_fighter(
    f: &mut PvpFighter,
    other: &mut PvpFighter,
    projectiles: &mut Vec<PvpProjectile>,
    next_proj_id: &mut u64,
    dt: f64,
) {
    f.cooldown = (f.cooldown - dt).max(0.0);
    f.i_frames = (f.i_frames - dt).max(0.0);
    f.hitstun = (f.hitstun - dt).max(0.0);
    f.ki = (f.ki + 5.0 * dt).min(f.ki_max);

    if f.hitstun > 0.0 {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 680.0 * dt;
        f.vx *= 0.94;
        f.anim = "hit".to_owned();
    } else {
        f.facing = if other.x >= f.x { 1 } else { -1 };
        f.guarding = f.input.guard_or_vanish;
        let charging = f.input.charge && !f.guarding;

        if f.input.guard_or_vanish
            && other.cooldown > 0.12
            && f.ki >= 20.0
            && (f.x - other.x).abs() < 140.0
        {
            f.ki -= 20.0;
            f.i_frames = 0.25;
            f.x = (other.x - f64::from(other.facing) * 58.0).clamp(36.0, ARENA_W - 36.0);
            f.y = other.y;
            f.anim = "teleport".to_owned();
        } else if charging {
            f.ki = (f.ki + 38.0 * dt).min(f.ki_max);
            f.anim = "ki_charge".to_owned();
        } else if f.input.transform && f.form_level < 2 && f.ki >= 35.0 {
            f.ki -= 35.0;
            f.form_level += 1;
            f.anim = "transform".to_owned();
        } else if !f.guarding {
            let speed = 270.0 * (1.0 + (f.form_level as f64) * 0.15);
            let mx = f64::from(i8::from(f.input.right) - i8::from(f.input.left));
            f.x += mx * speed * dt;
            if f.input.up {
                f.flying = true;
                f.vy = -speed * 0.78;
            } else if f.input.down && f.y < GROUND_Y {
                f.flying = true;
                f.vy = speed * 0.85;
            } else if f.flying {
                f.vy *= 0.85;
            } else if f.y < GROUND_Y {
                f.vy += 680.0 * dt;
            }
            f.y += f.vy * dt;
            f.anim = if f.y < GROUND_Y - 4.0 {
                "fly"
            } else if mx != 0.0 {
                "move"
            } else {
                "idle"
            }
            .to_owned();
        }

        if f.cooldown <= 0.0 && !f.guarding && !charging {
            if f.input.melee {
                f.cooldown = 0.22;
                f.anim = "melee_1".to_owned();
                if (other.x - f.x).abs() < 74.0
                    && (other.y - f.y).abs() < 64.0
                    && other.i_frames <= 0.0
                {
                    let dmg = if other.guarding {
                        4
                    } else {
                        (14.0 * (1.0 + (f.form_level as f64) * 0.2)).round() as i64
                    };
                    other.hp = (other.hp - dmg).max(0);
                    if !other.guarding {
                        other.hitstun = 0.18;
                        other.vx = f64::from(f.facing) * 180.0;
                    }
                }
            } else if f.input.blast && f.ki >= 12.0 {
                f.ki -= 12.0;
                f.cooldown = 0.28;
                f.anim = "ki_blast".to_owned();
                let pid = *next_proj_id;
                *next_proj_id += 1;
                projectiles.push(PvpProjectile {
                    id: pid,
                    owner: f.discord_id.clone(),
                    x: f.x + f64::from(f.facing) * 28.0,
                    y: f.y - 36.0,
                    vx: f64::from(f.facing) * 560.0,
                    damage: 14,
                    is_beam: false,
                    width: 18.0,
                    height: 18.0,
                    color: "#38bdf8",
                    life: 1.6,
                });
            } else if (f.input.special && f.ki >= 40.0) || (f.input.ultimate && f.ki >= 75.0) {
                let ult = f.input.ultimate && f.ki >= 75.0;
                f.ki -= if ult { 75.0 } else { 40.0 };
                f.cooldown = if ult { 0.8 } else { 0.6 };
                f.anim = "special".to_owned();
                let pid = *next_proj_id;
                *next_proj_id += 1;
                projectiles.push(PvpProjectile {
                    id: pid,
                    owner: f.discord_id.clone(),
                    x: f.x + f64::from(f.facing) * 56.0,
                    y: f.y - 36.0,
                    vx: f64::from(f.facing) * 720.0,
                    damage: if ult { 44 } else { 28 },
                    is_beam: true,
                    width: if ult { 185.0 } else { 145.0 },
                    height: if ult { 36.0 } else { 26.0 },
                    color: if ult { "#fde047" } else { "#38bdf8" },
                    life: 0.75,
                });
            }
        }
    }

    f.x = f.x.clamp(36.0, ARENA_W - 36.0);
    if f.y >= GROUND_Y {
        f.y = GROUND_Y;
        f.vy = 0.0;
        f.flying = false;
    } else if f.y < 64.0 {
        f.y = 64.0;
        f.vy = 0.0;
    }
}

fn make_fighter(p: &LobbyPlayer, x: f64, facing: i8) -> PvpFighter {
    PvpFighter {
        discord_id: p.discord_id.clone(),
        x,
        y: GROUND_Y,
        vx: 0.0,
        vy: 0.0,
        facing,
        hp: 140,
        max_hp: 140,
        ki: 45.0,
        ki_max: 120.0,
        form_level: 0,
        flying: false,
        guarding: false,
        anim: "idle".to_owned(),
        cooldown: 0.0,
        i_frames: 0.0,
        hitstun: 0.0,
        input: PvpInputState::default(),
    }
}

fn enqueue_lobby_broadcast(
    inner: &ArenaInner,
    out: &mut Vec<(mpsc::UnboundedSender<String>, String)>,
) {
    let list: Vec<Value> = inner
        .players
        .values()
        .map(|p| {
            json!({
                "discordId": p.discord_id,
                "username": p.username,
                "avatar": p.avatar,
                "equippedId": p.equipped_id,
                "pvpWins": p.pvp_wins,
                "status": if p.in_battle { "in_battle" } else { "available" },
                "x": p.x.round() as i64,
                "y": p.y.round() as i64,
                "facing": p.facing,
                "anim": p.anim,
            })
        })
        .collect();
    let payload = json!({ "type": "lobby_state", "players": list }).to_string();
    for p in inner.players.values() {
        if !p.in_battle {
            out.push((p.tx.clone(), payload.clone()));
        }
    }
}

fn start_pvp_room(
    inner: &mut ArenaInner,
    id_a: &str,
    id_b: &str,
    out: &mut Vec<(mpsc::UnboundedSender<String>, String)>,
) {
    inner.quick_queue.retain(|id| id != id_a && id != id_b);
    let Some(a) = inner.players.get(id_a).cloned() else {
        return;
    };
    let Some(b) = inner.players.get(id_b).cloned() else {
        return;
    };
    inner.room_seq += 1;
    let room_id = format!("room_{}_{}", now_ms(), inner.room_seq);
    let room = PvpRoom {
        id: room_id.clone(),
        p1: make_fighter(&a, 200.0, 1),
        p2: make_fighter(&b, ARENA_W - 200.0, -1),
        projectiles: Vec::new(),
        clash: None,
        next_proj_id: 1,
        finished: false,
        disconnect_deadline: None,
    };
    inner.rooms.insert(room_id.clone(), room);
    if let Some(pa) = inner.players.get_mut(id_a) {
        pa.in_battle = true;
        pa.room_id = Some(room_id.clone());
    }
    if let Some(pb) = inner.players.get_mut(id_b) {
        pb.in_battle = true;
        pb.room_id = Some(room_id.clone());
    }
    let start_payload = json!({
        "type": "pvp_start",
        "roomId": room_id,
        "p1": { "discordId": a.discord_id, "username": a.username, "characterId": a.equipped_id },
        "p2": { "discordId": b.discord_id, "username": b.username, "characterId": b.equipped_id },
    })
    .to_string();
    out.push((a.tx, start_payload.clone()));
    out.push((b.tx, start_payload));
    enqueue_lobby_broadcast(inner, out);
}

async fn record_pvp_outcome(store: &BackendStore, winner_id: &str, loser_id: &str, completed: bool) {
    let Ok(client) = store.pg_client().await else {
        return;
    };
    let _ = client
        .execute(
            r#"UPDATE "DragonCrystalProfile" SET "zenis" = "zenis" + $1, "pvpWins" = "pvpWins" + 1, "updatedAt" = now() WHERE "discordId" = $2"#,
            &[&PVP_WIN_REWARD, &winner_id],
        )
        .await;
    let loser_bonus = if completed { PVP_PARTICIPATION_REWARD } else { 0 };
    let _ = client
        .execute(
            r#"UPDATE "DragonCrystalProfile" SET "zenis" = "zenis" + $1, "pvpLosses" = "pvpLosses" + 1, "updatedAt" = now() WHERE "discordId" = $2"#,
            &[&loser_bonus, &loser_id],
        )
        .await;
}

#[derive(Deserialize)]
pub struct ArenaWsQuery {
    pub token: Option<String>,
}

fn signing_secret(state: &AppState) -> &str {
    state
        .env
        .arena_ws_secret
        .as_ref()
        .or(state.env.better_auth_secret.as_ref())
        .map(|v| v.value.as_str())
        .unwrap_or(DEFAULT_DEV_SECRET)
}

/// `GET /arena-ws/health`
pub async fn handle_arena_ws_health(State(state): State<AppState>) -> Response {
    let inner = state.arena.inner.lock().await;
    Json(json!({
        "ok": true,
        "players": inner.players.len(),
        "rooms": inner.rooms.len(),
        "runtime": "rust",
    }))
    .into_response()
}

/// `GET /arena-ws?token=...` — WebSocket upgrade handler.
pub async fn handle_arena_ws(
    State(state): State<AppState>,
    Query(q): Query<ArenaWsQuery>,
    _headers: HeaderMap,
    ws: WebSocketUpgrade,
) -> Response {
    let token = q.token.as_deref().unwrap_or("");
    let secret = signing_secret(&state).to_owned();
    let Some(auth) = verify_ws_token(token, &secret, now_ms()) else {
        return (StatusCode::UNAUTHORIZED, "Unauthorized").into_response();
    };
    state.arena.ensure_tick_loop(state.store.clone());
    ws.on_upgrade(move |socket| serve_socket(socket, state, auth, secret))
}

async fn serve_socket(
    socket: WebSocket,
    state: AppState,
    initial_auth: WsTokenPayload,
    secret: String,
) {
    let (mut ws_tx, mut ws_rx) = socket.split();
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();
    let _ = tx.send(
        json!({ "type": "connected", "discordId": initial_auth.discord_id }).to_string(),
    );

    let writer = tokio::spawn(async move {
        while let Some(text) = rx.recv().await {
            if ws_tx.send(Message::Text(text.into())).await.is_err() {
                break;
            }
        }
    });

    let my_id = initial_auth.discord_id.clone();
    while let Some(Ok(frame)) = ws_rx.next().await {
        let Message::Text(raw) = frame else {
            if matches!(frame, Message::Close(_)) {
                break;
            }
            continue;
        };
        let Ok(msg) = serde_json::from_str::<Value>(raw.as_str()) else {
            continue;
        };
        let msg_type = msg.get("type").and_then(Value::as_str).unwrap_or("");

        if msg_type == "ping" {
            let _ = tx.send(
                json!({ "type": "pong", "ts": msg.get("ts").cloned().unwrap_or(Value::Null) })
                    .to_string(),
            );
            continue;
        }

        let mut sends: Vec<(mpsc::UnboundedSender<String>, String)> = Vec::new();
        let mut should_close = false;
        {
            let mut inner = state.arena.inner.lock().await;
            if msg_type == "auth_join" {
                let tok = msg.get("token").and_then(Value::as_str).unwrap_or("");
                if let Some(auth) = verify_ws_token(tok, &secret, now_ms())
                    && auth.discord_id == my_id
                {
                    let slot = (inner.players.len() % 5) as f64;
                    inner.players.insert(
                        auth.discord_id.clone(),
                        LobbyPlayer {
                            discord_id: auth.discord_id,
                            username: auth.username,
                            avatar: auth.avatar,
                            equipped_id: auth.equipped_id,
                            pvp_wins: auth.pvp_wins,
                            in_battle: false,
                            room_id: None,
                            x: 200.0 + slot * 95.0,
                            y: GROUND_Y,
                            facing: 1,
                            anim: "idle".to_owned(),
                            last_challenge_sent_at: 0,
                            tx: tx.clone(),
                        },
                    );
                    enqueue_lobby_broadcast(&inner, &mut sends);
                } else {
                    should_close = true;
                }
            } else if let Some(me) = inner.players.get(&my_id).cloned() {
                match msg_type {
                    "lobby_move" if !me.in_battle => {
                        if let Some(p) = inner.players.get_mut(&my_id) {
                            if let Some(x) = msg.get("x").and_then(Value::as_f64) {
                                p.x = x.clamp(40.0, ARENA_W - 40.0);
                            }
                            if let Some(y) = msg.get("y").and_then(Value::as_f64) {
                                p.y = y.clamp(70.0, GROUND_Y);
                            }
                            p.facing = if msg.get("facing").and_then(Value::as_i64) == Some(-1) {
                                -1
                            } else {
                                1
                            };
                            p.anim = msg
                                .get("anim")
                                .and_then(Value::as_str)
                                .unwrap_or("idle")
                                .to_owned();
                        }
                        enqueue_lobby_broadcast(&inner, &mut sends);
                    }
                    "quick_match" if !me.in_battle => {
                        if !inner.quick_queue.contains(&my_id) {
                            inner.quick_queue.push(my_id.clone());
                        }
                        let opponent = inner
                            .quick_queue
                            .iter()
                            .find(|id| {
                                *id != &my_id
                                    && inner.players.get(*id).is_some_and(|p| !p.in_battle)
                            })
                            .cloned();
                        if let Some(opp_id) = opponent {
                            start_pvp_room(&mut inner, &opp_id, &my_id, &mut sends);
                        } else {
                            sends.push((tx.clone(), json!({ "type": "queue_waiting" }).to_string()));
                        }
                    }
                    "challenge" if !me.in_battle => {
                        let target_id = msg
                            .get("targetDiscordId")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let now = now_ms();
                        let valid_target = inner
                            .players
                            .get(target_id)
                            .filter(|t| t.discord_id != my_id && !t.in_battle)
                            .cloned();
                        if let Some(target) = valid_target
                            && now.saturating_sub(me.last_challenge_sent_at) >= 5000
                        {
                            let key = format!("{my_id}->{target_id}");
                            if !inner.challenges.contains_key(&key) {
                                if let Some(p) = inner.players.get_mut(&my_id) {
                                    p.last_challenge_sent_at = now;
                                }
                                inner.challenges.insert(
                                    key,
                                    PendingChallenge {
                                        expires_at: now + 15_000,
                                    },
                                );
                                sends.push((
                                    target.tx,
                                    json!({
                                        "type": "challenge_received",
                                        "fromDiscordId": me.discord_id,
                                        "fromUsername": me.username,
                                        "expiresIn": 15,
                                    })
                                    .to_string(),
                                ));
                            }
                        }
                    }
                    "challenge_response" => {
                        let from_id = msg
                            .get("fromDiscordId")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let accept = msg
                            .get("accept")
                            .and_then(Value::as_bool)
                            .unwrap_or(false);
                        let key = format!("{from_id}->{my_id}");
                        if inner.challenges.remove(&key).is_some()
                            && let Some(challenger) = inner.players.get(from_id).cloned()
                            && !challenger.in_battle
                            && !me.in_battle
                        {
                            if accept {
                                start_pvp_room(&mut inner, from_id, &my_id, &mut sends);
                            } else {
                                sends.push((
                                    challenger.tx,
                                    json!({
                                        "type": "challenge_declined",
                                        "byUsername": me.username,
                                    })
                                    .to_string(),
                                ));
                            }
                        }
                    }
                    "pvp_input" if me.in_battle => {
                        if let Some(rid) = me.room_id
                            && let Some(room) = inner.rooms.get_mut(&rid)
                            && !room.finished
                            && let Some(raw_input) = msg.get("input")
                            && let Ok(parsed) = serde_json::from_value::<PvpInputState>(raw_input.clone())
                        {
                            if room.p1.discord_id == my_id {
                                room.p1.input = parsed;
                            } else if room.p2.discord_id == my_id {
                                room.p2.input = parsed;
                            }
                        }
                    }
                    _ => {}
                }
            }
        }
        for (target_tx, payload) in sends {
            let _ = target_tx.send(payload);
        }
        if should_close {
            break;
        }
    }

    let mut close_sends = Vec::new();
    {
        let mut inner = state.arena.inner.lock().await;
        inner.quick_queue.retain(|id| id != &my_id);
        let dead_room = inner
            .players
            .get(&my_id)
            .filter(|p| p.in_battle)
            .and_then(|p| p.room_id.clone());
        if let Some(rid) = dead_room
            && let Some(room) = inner.rooms.get_mut(&rid)
            && !room.finished
        {
            room.disconnect_deadline = Some((my_id.clone(), Instant::now() + Duration::from_secs(5)));
        }
        inner.players.remove(&my_id);
        enqueue_lobby_broadcast(&inner, &mut close_sends);
    }
    for (target_tx, payload) in close_sends {
        let _ = target_tx.send(payload);
    }
    drop(tx);
    let _ = writer.await;
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;
    use super::*;

    #[test]
    fn verifies_signed_arena_ws_tokens() {
        let payload = json!({
            "discordId": "test-goku-uid",
            "username": "Son Goku",
            "avatar": null,
            "equippedId": "goku_base",
            "pvpWins": 4,
            "exp": 9_999_999_999_999_u64,
        });
        let encoded = URL_SAFE_NO_PAD.encode(serde_json::to_vec(&payload).unwrap());
        let hmac_key = "unit-test-hmac-key";
        let sig = URL_SAFE_NO_PAD.encode(hmac_sha256_bytes(hmac_key.as_bytes(), encoded.as_bytes()));
        let token = format!("{encoded}.{sig}");

        let parsed = verify_ws_token(&token, hmac_key, 1000).expect("valid token");
        assert_eq!(parsed.discord_id, "test-goku-uid");
        assert_eq!(parsed.pvp_wins, 4);

        assert!(verify_ws_token(&token, "wrong-key", 1000).is_none());
        let used_ids: HashSet<&str> = ["test-goku-uid"].into_iter().collect();
        assert!(used_ids.contains(parsed.discord_id.as_str()));
    }
}
