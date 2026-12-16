// SPDX-License-Identifier: Apache-2.0
import { singleton, inject } from "tsyringe";
import type { Client, TextBasedChannel } from "discord.js";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from "discord.js";
import { SettingsService } from "~/services/SettingsService";
import { EconomyService } from "~/services/EconomyService";
import { LevelService } from "~/services/LevelService";
import { GameRewardService } from "~/services/GameRewardService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import {
  RACE_SPECIAL_ATTACKS,
  SHENRON_WISHES,
  bossById,
  bossPhaseOf,
  createWeeklyChallenge,
  emptyDragonBallsState,
  isWeeklyChallengeComplete,
  missingDragonBallStars,
  pickBossForIndex,
  renderBossRaidCard,
  topRaidParticipants,
  type ActiveWorldRaid,
  type DragonBallsState,
  type ShenronWishId,
  type WeeklyChallengeGoals,
  type WeeklyChallengeState,
} from "~/lib/community-events";
import { RaceWarService } from "~/services/RaceWarService";
import { isoWeekKey } from "~/lib/fusion-synergy";
import { SHENRON_THEME } from "~/lib/embeds";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { randomInt } from "~/lib/xp";
import type { RaceId } from "@aphrody/shenron-config/races";
import { logger } from "~/lib/logger";

const KEY_RAID = "engage.raid.active";
const KEY_RAID_COUNT = "engage.raid.count";
const KEY_DBALLS = "engage.dragonballs.state";
const KEY_WEEKLY = "engage.weekly.state";
const KEY_SERVER_XP_BOOST = "engage.server_xp_boost";

const RAID_DURATION_MS = 3 * 3_600_000;
const KIKOHA_CD_MS = 20_000;
const SPECIAL_CD_MS = 45_000;
const DBALL_DROP_COOLDOWN_MS = 25 * 60_000;

export interface ActiveDragonBallDrop {
  id: string;
  star: number;
  createdAt: number;
  expiresAt: number;
  claimed: boolean;
}

@singleton()
export class CommunityEventsService {
  private readonly liveDrops = new Map<string, ActiveDragonBallDrop>();

  constructor(
    @inject(SettingsService) private settings: SettingsService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(LevelService) private levels: LevelService,
    @inject(GameRewardService) private gameRewards: GameRewardService,
    @inject(FusionSynergyService) private fusionSynergy: FusionSynergyService,
    @inject(RewardsProgressionService) private rewardsProg: RewardsProgressionService,
    @inject(RaceWarService) private raceWar: RaceWarService,
  ) {}

  // ─── Global Server XP Boost (Shenron Wish / Weekly Challenge) ────────────

  async getServerXpBoost(nowMs = Date.now()): Promise<{
    active: boolean;
    multiplier: number;
    untilMs: number | null;
    label: string | null;
  }> {
    const raw = await this.settings.getRaw(KEY_SERVER_XP_BOOST);
    if (!raw) return { active: false, multiplier: 1, untilMs: null, label: null };
    try {
      const parsed = JSON.parse(raw) as { multiplier?: number; untilMs?: number; label?: string };
      if (parsed.untilMs && parsed.untilMs > nowMs && (parsed.multiplier ?? 1) > 1) {
        return {
          active: true,
          multiplier: Math.min(3, parsed.multiplier ?? 1),
          untilMs: parsed.untilMs,
          label: parsed.label ?? "Vœu de Shenron",
        };
      }
    } catch {}
    return { active: false, multiplier: 1, untilMs: null, label: null };
  }

  async activateServerXpBoost(
    multiplier: number,
    durationMs: number,
    label: string,
    nowMs = Date.now(),
  ): Promise<number> {
    const current = await this.getServerXpBoost(nowMs);
    const base = current.active && current.untilMs ? current.untilMs : nowMs;
    const untilMs = Math.min(nowMs + 24 * 3_600_000, base + durationMs);
    await this.settings.set(
      KEY_SERVER_XP_BOOST,
      JSON.stringify({ multiplier: Math.max(current.multiplier, multiplier), untilMs, label }),
    );
    return untilMs;
  }

  // ─── World Boss Raids ────────────────────────────────────────────────────

  async getActiveRaid(nowMs = Date.now()): Promise<ActiveWorldRaid | null> {
    const raw = await this.settings.getRaw(KEY_RAID);
    if (!raw) return null;
    try {
      const raid = JSON.parse(raw) as ActiveWorldRaid;
      if (!raid || !raid.id) return null;
      if (!raid.finished && nowMs > raid.expiresAt) {
        raid.finished = true;
        raid.lastLog = "Le Boss s'est retiré dans l'espace avant d'être vaincu.";
        await this.saveRaid(raid);
      }
      return raid;
    } catch {
      return null;
    }
  }

  private async saveRaid(raid: ActiveWorldRaid): Promise<void> {
    await this.settings.set(KEY_RAID, JSON.stringify(raid));
  }

  async spawnRaid(
    channelId: string,
    bossId?: string,
    nowMs = Date.now(),
  ): Promise<ActiveWorldRaid> {
    const countRaw = await this.settings.getRaw(KEY_RAID_COUNT);
    const count = (Number.parseInt(countRaw ?? "0", 10) || 0) + 1;
    await this.settings.set(KEY_RAID_COUNT, String(count));
    const boss = bossId ? bossById(bossId) : pickBossForIndex(count - 1);
    const raid: ActiveWorldRaid = {
      id: `raid-${nowMs.toString(36)}`,
      bossId: boss.id,
      hp: boss.maxHp,
      maxHp: boss.maxHp,
      startedAt: nowMs,
      expiresAt: nowMs + RAID_DURATION_MS,
      channelId,
      messageId: null,
      senzuBoostUntil: 0,
      genkiCharges: 0,
      genkiRequired: 5,
      participants: {},
      finished: false,
      lastHitBy: null,
      lastLog: boss.quote,
    };
    await this.saveRaid(raid);
    return raid;
  }

  async buildRaidPayload(raid: ActiveWorldRaid): Promise<{
    embeds: EmbedBuilder[];
    files: AttachmentBuilder[];
    components: ActionRowBuilder<ButtonBuilder>[];
  }> {
    const boss = bossById(raid.bossId);
    const buf = await renderBossRaidCard(raid);
    const file = new AttachmentBuilder(buf, { name: `raid-${raid.id}.png` });
    const top = topRaidParticipants(raid, 5);
    const embed = new EmbedBuilder()
      .setColor(Number.parseInt(boss.accent.slice(1), 16))
      .setTitle(`☄️ RAID BOSS MONDIAL — ${boss.name}`)
      .setDescription(
        [
          `*${boss.quote}*`,
          "",
          raid.finished
            ? raid.hp <= 0
              ? `🏆 **VICTOIRE !** Coup fatal porté par <@${raid.lastHitBy}> — tous les participants ont reçu leur butin !`
              : "⌛ **Temps écoulé !** Le boss a quitté le sanctuaire."
            : `⏱️ Fin du raid <t:${Math.floor(raid.expiresAt / 1000)}:R> · **${Object.keys(raid.participants).length}** guerrier(s) engagé(s)`,
          `> ${raid.lastLog}`,
        ].join("\n"),
      )
      .setImage(`attachment://raid-${raid.id}.png`)
      .setFooter({
        text: "Attaque combinée Fusion = ×1,5 dégâts · Senzu = ×2 dégâts équipe (3 min)",
      });

    if (top.length > 0) {
      embed.addFields({
        name: "⚔️ Classement Dégâts",
        value: top
          .map(
            (p, i) =>
              `**#${i + 1}** <@${p.userId}> — **${p.damage.toLocaleString("fr-FR")}** dég. (${p.hits} coups)`,
          )
          .join("\n"),
      });
    }

    const disabled = raid.finished;
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`raid:atk:kikoha:${raid.id}`)
        .setLabel("Kikoha")
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`raid:atk:special:${raid.id}`)
        .setLabel("Spéciale Race")
        .setEmoji("🔥")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`raid:atk:genki:${raid.id}`)
        .setLabel(`Genki Dama (${raid.genkiCharges}/${raid.genkiRequired})`)
        .setEmoji("🙌")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`raid:atk:senzu:${raid.id}`)
        .setLabel("Senzu ×2 (3m)")
        .setEmoji("🌿")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled),
    );

    return { embeds: [embed], files: [file], components: [row] };
  }

  async attackRaid(
    raidId: string,
    kind: "kikoha" | "special" | "genki" | "senzu",
    userId: string,
    username: string,
    client?: Client,
  ): Promise<{
    ok: boolean;
    reply: string;
    raid: ActiveWorldRaid | null;
    defeated?: boolean;
  }> {
    const nowMs = Date.now();
    const raid = await this.getActiveRaid(nowMs);
    if (!raid || raid.id !== raidId || raid.finished) {
      return { ok: false, reply: "Ce raid est terminé ou expiré.", raid };
    }

    const user = await this.levels.getUser(userId);
    const race = (user?.race as RaceId | null) ?? null;
    const existing = raid.participants[userId] ?? {
      userId,
      username,
      damage: 0,
      hits: 0,
      lastKikohaAt: 0,
      lastSpecialAt: 0,
      genkiCharged: false,
    };
    existing.username = username;

    if (kind === "senzu") {
      const stock = await this.rewardsProg.getSenzuCount(userId);
      if (stock <= 0) {
        return {
          ok: false,
          reply: "Tu n'as aucun Haricot Senzu en réserve (gagnes-en via `/daily` !).",
          raid,
        };
      }
      await this.rewardsProg.addSenzu(userId, -1);
      raid.senzuBoostUntil = Math.max(raid.senzuBoostUntil, nowMs) + 3 * 60_000;
      existing.damage += 350;
      existing.hits += 1;
      raid.hp = Math.max(0, raid.hp - 350);
      raid.lastHitBy = userId;
      raid.lastLog = `🌿 ${username} distribue un Haricot Senzu : dégâts de l'équipe ×2 pendant 3 min !`;
      raid.participants[userId] = existing;
      const defeated = await this.finalizeIfDefeated(raid, client);
      await this.saveRaid(raid);
      return {
        ok: true,
        reply:
          "🌿 **Haricot Senzu activé !** Toute l'équipe inflige **×2 dégâts** pendant 3 min (+350 dég.).",
        raid,
        defeated,
      };
    }

    if (kind === "genki") {
      if (existing.genkiCharged) {
        return {
          ok: false,
          reply: "Tu as déjà levé les mains pour le Genki Dama de ce cycle !",
          raid,
        };
      }
      existing.genkiCharged = true;
      raid.genkiCharges += 1;
      let dmg = 250;
      if (raid.genkiCharges >= raid.genkiRequired) {
        dmg = 2_400;
        raid.genkiCharges = 0;
        for (const p of Object.values(raid.participants)) p.genkiCharged = false;
        raid.lastLog = `🌍 GENKI DAMA DÉCHAÎNÉ par ${username} ! -${dmg.toLocaleString("fr-FR")} PV !`;
      } else {
        raid.lastLog = `🙌 ${username} lève les mains pour le Genki Dama (${raid.genkiCharges}/${raid.genkiRequired}) !`;
      }
      if (raid.senzuBoostUntil > nowMs) dmg = Math.round(dmg * 2);
      existing.damage += dmg;
      existing.hits += 1;
      raid.hp = Math.max(0, raid.hp - dmg);
      raid.lastHitBy = userId;
      raid.participants[userId] = existing;
      const defeated = await this.finalizeIfDefeated(raid, client);
      await this.saveRaid(raid);
      return {
        ok: true,
        reply: `🙌 Énergie transmise ! **-${dmg.toLocaleString("fr-FR")} PV** au Boss.`,
        raid,
        defeated,
      };
    }

    if (kind === "kikoha" && nowMs - existing.lastKikohaAt < KIKOHA_CD_MS) {
      const wait = Math.ceil((KIKOHA_CD_MS - (nowMs - existing.lastKikohaAt)) / 1000);
      return { ok: false, reply: `⏱️ Recharge ton Ki ! Réessaie dans **${wait} s**.`, raid };
    }
    if (kind === "special" && nowMs - existing.lastSpecialAt < SPECIAL_CD_MS) {
      const wait = Math.ceil((SPECIAL_CD_MS - (nowMs - existing.lastSpecialAt)) / 1000);
      return { ok: false, reply: `⏱️ Technique Spéciale en recharge (**${wait} s**).`, raid };
    }

    const spec = RACE_SPECIAL_ATTACKS[race ?? "default"] ?? RACE_SPECIAL_ATTACKS.default;
    let dmg = kind === "kikoha" ? randomInt(180, 320) : randomInt(spec.minDmg, spec.maxDmg);
    if (kind === "kikoha") existing.lastKikohaAt = nowMs;
    else existing.lastSpecialAt = nowMs;

    // Fusion Combo check: both partners engaged on this boss -> ×1.5 damage!
    const partner = await this.fusionSynergy.getActivePartner(userId).catch(() => null);
    let fusionCombo = false;
    if (partner && raid.participants[partner.partnerId]) {
      dmg = Math.round(dmg * 1.5);
      fusionCombo = true;
    }
    // Critical Hit (15% chance -> ×1.75 damage!)
    const isCrit = Math.random() < 0.15;
    if (isCrit) {
      dmg = Math.round(dmg * 1.75);
    }
    if (raid.senzuBoostUntil > nowMs) {
      dmg = Math.round(dmg * 2);
    }

    const prevPhase = bossPhaseOf(raid).phase;
    existing.damage += dmg;
    existing.hits += 1;
    raid.hp = Math.max(0, raid.hp - dmg);
    const nextPhase = bossPhaseOf(raid).phase;
    raid.lastHitBy = userId;
    const attackLabel = kind === "kikoha" ? "Kikoha" : spec.name;
    const phaseAlert =
      nextPhase > prevPhase && raid.hp > 0
        ? ` ⚠️ ${bossById(raid.bossId).name} entre en Phase ${nextPhase} !`
        : "";
    raid.lastLog = `${isCrit ? "💥 CRITIQUE ! " : ""}${fusionCombo ? "💫 Combo Fusion ! " : ""}${username} (${attackLabel}) : -${dmg.toLocaleString("fr-FR")} PV !${phaseAlert}`;
    raid.participants[userId] = existing;
    if (race) {
      void this.raceWar.addRacePoints(race, userId, kind === "special" ? 25 : 15).catch(() => {});
    }

    const defeated = await this.finalizeIfDefeated(raid, client);
    await this.saveRaid(raid);
    return {
      ok: true,
      reply: `${isCrit ? "💥 **COUP CRITIQUE !** " : ""}${kind === "kikoha" ? "⚡" : spec.emoji} **${attackLabel}** inflige **-${dmg.toLocaleString("fr-FR")} PV**${fusionCombo ? " *(💫 Combo Fusion ×1,5 !)*" : ""}${raid.senzuBoostUntil > nowMs ? " *(🌿 Senzu ×2 !)*" : ""} !${phaseAlert}`,
      raid,
      defeated,
    };
  }

  private async finalizeIfDefeated(raid: ActiveWorldRaid, _client?: Client): Promise<boolean> {
    if (raid.hp > 0 || raid.finished) return false;
    raid.finished = true;
    const boss = bossById(raid.bossId);
    const list = topRaidParticipants(raid, 50);
    const totalDmg = list.reduce((s, p) => s + p.damage, 0) || 1;
    const mvpId = list[0]?.userId;

    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      const share = Math.max(150, Math.round((p.damage / totalDmg) * boss.rewardZeniPool));
      const bonus = (p.userId === mvpId ? 500 : 0) + (p.userId === raid.lastHitBy ? 350 : 0);
      await this.eco
        .creditZeni(p.userId, share + bonus, {
          kind: "game",
          source: "game",
          propagateFusion: false,
        })
        .catch(() => {});
      await this.gameRewards
        .grantGameXp({
          userId: p.userId,
          outcome: i < 3 ? "win" : "play",
          game: "world_raid",
        })
        .catch(() => {});
    }
    await this.recordWeeklyProgress("raidsCleared", 1, raid.lastHitBy ?? undefined).catch(() => {});
    return true;
  }

  // ─── 7 Dragon Balls & Shenron Collective Wishes ──────────────────────────

  async getDragonBalls(): Promise<DragonBallsState> {
    const raw = await this.settings.getRaw(KEY_DBALLS);
    if (!raw) return emptyDragonBallsState();
    try {
      const parsed = JSON.parse(raw) as Partial<DragonBallsState>;
      return {
        found: parsed.found ?? {},
        wishOpen: Boolean(parsed.wishOpen),
        wishVotes: parsed.wishVotes ?? {},
        wishOpenedAt: parsed.wishOpenedAt ?? null,
        totalSummons: Number(parsed.totalSummons ?? 0) || 0,
        lastDropAt: Number(parsed.lastDropAt ?? 0) || 0,
      };
    } catch {
      return emptyDragonBallsState();
    }
  }

  private async saveDragonBalls(state: DragonBallsState): Promise<void> {
    await this.settings.set(KEY_DBALLS, JSON.stringify(state));
  }

  async maybeSpawnDragonBallDrop(channel: TextBasedChannel, nowMs = Date.now()): Promise<boolean> {
    if (!("send" in channel)) return false;
    const state = await this.getDragonBalls();
    if (state.wishOpen) return false;
    const missing = missingDragonBallStars(state);
    if (missing.length === 0) return false;
    if (nowMs - state.lastDropAt < DBALL_DROP_COOLDOWN_MS) return false;

    const chance = await this.settings.getFloat("engage.dragonball.drop_chance", 0.008);
    if (chance <= 0 || Math.random() >= chance) return false;

    const star = missing[randomInt(0, missing.length - 1)]!;
    const dropId = `db${star}-${nowMs.toString(36)}`;
    this.liveDrops.set(dropId, {
      id: dropId,
      star,
      createdAt: nowMs,
      expiresAt: nowMs + 90_000,
      claimed: false,
    });
    state.lastDropAt = nowMs;
    await this.saveDragonBalls(state);

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.orange)
      .setTitle(`🟠 UNE DRAGON BALL À ${star} ÉTOILE${star > 1 ? "S" : ""} APPARAÎT !`)
      .setDescription(
        `Le Radar Dragon détecte un signal puissant !\nClique le premier sur le bouton ci-dessous pour récupérer la **Dragon Ball ${star}★** (+350 Ƶ & +XP) et rapprocher le serveur de l'invocation de **Shenron** !`,
      )
      .setFooter({ text: `Disparaît dans 90 s · ${7 - missing.length}/7 réunies` });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`dball:catch:${dropId}`)
        .setLabel(`Attraper la Dragon Ball ${star}★`)
        .setEmoji("🟠")
        .setStyle(ButtonStyle.Success),
    );
    await channel.send({ embeds: [embed], components: [row] }).catch((err) => {
      logger.debug({ err }, "[dragonballs] failed to post drop");
    });
    return true;
  }

  async catchDragonBall(
    dropId: string,
    userId: string,
    username: string,
  ): Promise<{ ok: boolean; reply: string; allSeven: boolean; star?: number }> {
    const drop = this.liveDrops.get(dropId);
    if (!drop || drop.claimed || Date.now() > drop.expiresAt) {
      return {
        ok: false,
        reply: "Trop tard ! Cette Dragon Ball a déjà été récupérée ou s'est volatilisée.",
        allSeven: false,
      };
    }
    drop.claimed = true;
    const state = await this.getDragonBalls();
    state.found[String(drop.star)] = {
      star: drop.star,
      userId,
      username,
      foundAt: Date.now(),
    };
    const missing = missingDragonBallStars(state);
    const allSeven = missing.length === 0;
    if (allSeven) {
      state.wishOpen = true;
      state.wishOpenedAt = Date.now();
      state.wishVotes = {};
    }
    await this.saveDragonBalls(state);
    await this.eco
      .creditZeni(userId, 350, { kind: "game", source: "game", propagateFusion: false })
      .catch(() => {});
    await this.gameRewards
      .grantGameXp({ userId, outcome: "win", game: "dragonball_catch" })
      .catch(() => {});

    return {
      ok: true,
      star: drop.star,
      allSeven,
      reply: allSeven
        ? `🐉 **INCROYABLE !** <@${userId}> a trouvé la **7e Dragon Ball (${drop.star}★)** ! **SHENRON S'ÉVEILLE !** Utilisez \`/dragon-balls\` ou votez ci-dessous pour exaucer le Vœu Collectif !`
        : `🟠 **Bravo <@${userId}> !** Tu as attrapé la **Dragon Ball ${drop.star}★** (+**350 Ƶ** + XP) ! Il reste **${missing.length}** boule(s) à trouver.`,
    };
  }

  async voteShenronWish(
    userId: string,
    wish: ShenronWishId,
  ): Promise<{ ok: boolean; reply: string; executed?: { wish: ShenronWishId; summary: string } }> {
    const state = await this.getDragonBalls();
    if (!state.wishOpen) {
      return {
        ok: false,
        reply: "Shenron n'est pas encore invoqué — réunissez d'abord les 7 Dragon Balls !",
      };
    }
    state.wishVotes[userId] = wish;
    const voteCount = Object.keys(state.wishVotes).length;
    const REQUIRED_VOTES = 5;

    if (voteCount < REQUIRED_VOTES) {
      await this.saveDragonBalls(state);
      return {
        ok: true,
        reply: `🐉 Vote enregistré pour **${SHENRON_WISHES[wish].emoji} ${SHENRON_WISHES[wish].label}** (${voteCount}/${REQUIRED_VOTES} votes avant exaucement).`,
      };
    }

    // Tally winning wish
    const counts: Record<ShenronWishId, number> = { xp: 0, zeni: 0, senzu: 0 };
    for (const v of Object.values(state.wishVotes)) counts[v] = (counts[v] ?? 0) + 1;
    const winner = (Object.entries(counts).toSorted((a, b) => b[1] - a[1])[0]?.[0] ??
      "xp") as ShenronWishId;

    const beneficiaries = new Set<string>([
      ...Object.values(state.found).map((h) => h.userId),
      ...Object.keys(state.wishVotes),
    ]);

    let summary = "";
    if (winner === "xp") {
      await this.activateServerXpBoost(2, 60 * 60_000, "Vœu de Shenron (×2 XP)");
      summary = "⚡ **Pluie d'XP ×2 activée sur tout le serveur pendant 1 heure !**";
    } else if (winner === "zeni") {
      for (const uid of beneficiaries) {
        await this.eco
          .creditZeni(uid, 1_000, { source: "other", propagateFusion: false })
          .catch(() => {});
      }
      summary = `💰 **+1 000 Zénis** distribués aux **${beneficiaries.size}** chasseurs & votants !`;
    } else {
      for (const uid of beneficiaries) {
        await this.rewardsProg.addSenzu(uid, 1).catch(() => {});
      }
      summary = `🌿 **+1 Haricot Senzu** offert aux **${beneficiaries.size}** chasseurs & votants !`;
    }

    const next = emptyDragonBallsState();
    next.totalSummons = state.totalSummons + 1;
    await this.saveDragonBalls(next);

    return {
      ok: true,
      reply: `🐉 **TON VŒU EST EXAUCÉ !**\n${summary}\n*Les 7 Dragon Balls se dispersent à nouveau à travers le serveur…*`,
      executed: { wish: winner, summary },
    };
  }

  // ─── Weekly Community Challenge ──────────────────────────────────────────

  async getWeeklyChallenge(nowMs = Date.now()): Promise<WeeklyChallengeState> {
    const wk = isoWeekKey(nowMs);
    const raw = await this.settings.getRaw(KEY_WEEKLY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as WeeklyChallengeState;
        if (parsed && parsed.weekKey === wk) return parsed;
      } catch {}
    }
    const fresh = createWeeklyChallenge(nowMs);
    await this.settings.set(KEY_WEEKLY, JSON.stringify(fresh));
    return fresh;
  }

  async recordWeeklyProgress(
    metric: keyof WeeklyChallengeGoals,
    delta: number,
    userId?: string,
    nowMs = Date.now(),
  ): Promise<WeeklyChallengeState> {
    if (delta <= 0) return this.getWeeklyChallenge(nowMs);
    const state = await this.getWeeklyChallenge(nowMs);
    state.progress[metric] += delta;
    if (userId && !state.contributors.includes(userId) && state.contributors.length < 500) {
      state.contributors.push(userId);
    }
    if (!state.completedAt && isWeeklyChallengeComplete(state)) {
      state.completedAt = nowMs;
      await this.activateServerXpBoost(1.5, 6 * 3_600_000, "Défi Communautaire accompli (×1,5 XP)");
    }
    await this.settings.set(KEY_WEEKLY, JSON.stringify(state));
    return state;
  }

  async claimWeeklyChallengeReward(
    userId: string,
    nowMs = Date.now(),
  ): Promise<{ ok: boolean; reply: string }> {
    const state = await this.getWeeklyChallenge(nowMs);
    if (!state.completedAt) {
      return {
        ok: false,
        reply: "Le Défi Communautaire de la semaine n'est pas encore accompli !",
      };
    }
    if (state.claimedBy.includes(userId)) {
      return {
        ok: false,
        reply: "Tu as déjà réclamé ton coffre du Défi Communautaire cette semaine !",
      };
    }
    state.claimedBy.push(userId);
    await this.settings.set(KEY_WEEKLY, JSON.stringify(state));
    await this.eco
      .creditZeni(userId, 1_500, { source: "other", propagateFusion: false })
      .catch(() => {});
    await this.rewardsProg.addSenzu(userId, 1).catch(() => {});
    return {
      ok: true,
      reply: `🏆 **Coffre du Défi Communautaire réclamé !** +**${formatZeni(1_500, "fr")}** et **+1 Haricot Senzu 🌿** !`,
    };
  }
}
