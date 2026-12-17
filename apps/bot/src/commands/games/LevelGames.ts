// SPDX-License-Identifier: Apache-2.0
/**
 * Level-linked Dragon Ball games:
 *   - /tower (FR: tour-karin): 10-floor Dragon Ball ascension gated & scaled by real Discord Level
 *   - /gravity (FR: gravite): Capsule Corp Gravity Room push-your-luck scaled by real Discord Level
 */
import { singleton, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash, SlashChoice, SlashOption } from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  type ButtonInteraction,
  type CommandInteraction,
  type GuildMember,
} from "discord.js";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { GuildOnly } from "~/guards/GuildOnly";
import { EconomyService } from "~/services/EconomyService";
import { LevelService } from "~/services/LevelService";
import { GameRewardService } from "~/services/GameRewardService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { SettingsService } from "~/services/SettingsService";
import { resolveFusionRank } from "~/lib/fusion-synergy";
import { memberRaceId } from "~/lib/race-levels";
import { levelFromXp } from "~/lib/xp";
import { logger } from "~/lib/logger";
import { BRAND_FOOTER, brandedEmbed, errorEmbed, warningEmbed } from "~/lib/embeds";
import {
  KARIN_FLOORS,
  computeGravityOverloadRisk,
  computeGravityReward,
  computeTowerStats,
  renderGravityCard,
  renderKarinTowerCard,
  type GravitySessionState,
  type TowerBattleState,
} from "~/lib/level-games";

interface TowerProgressRecord {
  highestCleared: number; // 0..10
  username: string;
  updatedAt: number;
}

interface GravityRecord {
  bestG: number;
  username: string;
  updatedAt: number;
  lastDayKey: string;
  todayRuns: number;
}

const TOWER_PROGRESS_KEY = "engage.karin.progress";
const GRAVITY_RECORDS_KEY = "engage.gravity.records";
const MAX_GRAVITY_RUNS_PER_DAY = 3;

// Module-level session stores so slash commands and button interactions always share state.
export const activeTowers = new Map<string, TowerBattleState>();
export const activeGravity = new Map<string, GravitySessionState>();

export function getLevelGamesStats() {
  return {
    activeTowers: activeTowers.size,
    activeGravity: activeGravity.size,
  };
}

function dayKeyUtc(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

function resolveDisplayName(interaction: CommandInteraction | ButtonInteraction): string {
  if (interaction.inCachedGuild() && interaction.member?.displayName) {
    return interaction.member.displayName;
  }
  return interaction.user.displayName ?? interaction.user.username;
}

function resolveCachedMember(
  interaction: CommandInteraction | ButtonInteraction,
): GuildMember | undefined {
  return interaction.inCachedGuild() ? interaction.member : undefined;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@singleton()
export class LevelGameCommands {
  constructor(
    @inject(SettingsService) private settings: SettingsService,
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(GameRewardService) private gameRewards: GameRewardService,
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
    @inject(FusionSynergyService) private fusionSynergy: FusionSynergyService,
  ) {}

  private async loadTowerProgress(): Promise<Record<string, TowerProgressRecord>> {
    const raw = await this.settings.getRaw(TOWER_PROGRESS_KEY).catch(() => undefined);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, TowerProgressRecord>;
    } catch {
      return {};
    }
  }

  private async saveTowerProgress(map: Record<string, TowerProgressRecord>): Promise<void> {
    await this.settings.set(TOWER_PROGRESS_KEY, JSON.stringify(map)).catch(() => null);
  }

  private async loadGravityRecords(): Promise<Record<string, GravityRecord>> {
    const raw = await this.settings.getRaw(GRAVITY_RECORDS_KEY).catch(() => undefined);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, GravityRecord>;
    } catch {
      return {};
    }
  }

  private async saveGravityRecords(map: Record<string, GravityRecord>): Promise<void> {
    await this.settings.set(GRAVITY_RECORDS_KEY, JSON.stringify(map)).catch(() => null);
  }

  private buildTowerButtons(state: TowerBattleState) {
    const disabled = state.status !== "fighting";
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`tower:act:${state.id}:strike`)
        .setLabel("Frappe Rapide (+25 Ki)")
        .setEmoji("🥊")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`tower:act:${state.id}:ult`)
        .setLabel("Technique Ultime (60 Ki)")
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled || state.playerKi < 60),
      new ButtonBuilder()
        .setCustomId(`tower:act:${state.id}:guard`)
        .setLabel("Garde & Charge (+45 Ki)")
        .setEmoji("🛡️")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`tower:act:${state.id}:senzu`)
        .setLabel("Haricot Senzu")
        .setEmoji("🌿")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled || state.senzuUsed),
    );
    const rows = [row];
    if (state.status === "won" && state.floor.floor < KARIN_FLOORS.length) {
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`tower:next:${state.userId}:${state.floor.floor + 1}`)
            .setLabel(`Défier l'Étage ${state.floor.floor + 1}`)
            .setEmoji("☁️")
            .setStyle(ButtonStyle.Success),
        ),
      );
    }
    return rows;
  }

  private buildGravityButtons(state: GravitySessionState) {
    const disabled = state.status !== "active";
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`grav:act:${state.id}:push20`)
        .setLabel("Pousser +20G")
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled || state.gravityG >= 500),
      new ButtonBuilder()
        .setCustomId(`grav:act:${state.id}:push50`)
        .setLabel("Pousser +50G (Risqué)")
        .setEmoji("🔥")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled || state.gravityG >= 500),
      new ButtonBuilder()
        .setCustomId(`grav:act:${state.id}:senzu`)
        .setLabel("1 Senzu (+Stabilité)")
        .setEmoji("🌿")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled || state.senzuUsed),
      new ButtonBuilder()
        .setCustomId(`grav:act:${state.id}:cash`)
        .setLabel("Encaisser")
        .setEmoji("🏆")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled || state.gravityG <= 10),
    );
    const rows = [row];
    if (state.status !== "active") {
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`grav:retry:${state.userId}`)
            .setLabel("Nouvelle séance")
            .setEmoji("🔄")
            .setStyle(ButtonStyle.Primary),
        ),
      );
    }
    return rows;
  }

  private async renderTowerPayload(state: TowerBattleState) {
    const components = this.buildTowerButtons(state);
    try {
      const png = await renderKarinTowerCard(state);
      return {
        attachments: [],
        embeds: [],
        files: [new AttachmentBuilder(png, { name: `tour-karin-${state.id}-t${state.turn}.png` })],
        components,
      };
    } catch (err) {
      logger.warn({ err, battleId: state.id }, "tower: canvas render fallback to embed");
      return {
        attachments: [],
        files: [],
        embeds: [
          brandedEmbed({
            title: `Tour de Karin — Étage ${state.floor.floor}/10 (${state.floor.bossName})`,
            description: [
              `**${state.username}** (Niv. ${state.level}) — PV **${state.playerHp}/${state.playerMaxHp}** · Ki **${state.playerKi}/100**`,
              `**${state.floor.bossName}** — PV **${state.bossHp}/${state.bossMaxHp}**`,
              "",
              `> ${state.lastLog}`,
            ].join("\n"),
            kind: state.status === "won" ? "success" : state.status === "lost" ? "error" : "brand",
            footer: BRAND_FOOTER,
          }),
        ],
        components,
      };
    }
  }

  private async renderGravityPayload(state: GravitySessionState) {
    const components = this.buildGravityButtons(state);
    try {
      const png = await renderGravityCard(state);
      return {
        attachments: [],
        embeds: [],
        files: [new AttachmentBuilder(png, { name: `gravite-${state.id}-s${state.steps}.png` })],
        components,
      };
    } catch (err) {
      logger.warn({ err, sessionId: state.id }, "gravity: canvas render fallback to embed");
      const potential = computeGravityReward(state.gravityG, state.level);
      const risk20 = Math.round(
        computeGravityOverloadRisk(state.gravityG + 20, 20, state.level, state.stability) * 100,
      );
      const risk50 = Math.round(
        computeGravityOverloadRisk(state.gravityG + 50, 50, state.level, state.stability) * 100,
      );
      return {
        attachments: [],
        files: [],
        embeds: [
          brandedEmbed({
            title: `Capsule Corp · Salle de Gravité — ${state.gravityG} G`,
            description: [
              `**${state.username}** (Niv. ${state.level}) · Stabilité **${state.stability}%**${state.protectedNext ? " *(Bouclier Senzu)*" : ""}`,
              `Gain accumulé : **+${formatZeni(potential, "fr-FR")}**`,
              `Risque surcharge : +20G (**${risk20}%**) · +50G (**${risk50}%**)`,
              "",
              `> ${state.lastLog}`,
            ].join("\n"),
            kind:
              state.status === "cashed"
                ? "success"
                : state.status === "overloaded"
                  ? "error"
                  : "brand",
            footer: BRAND_FOOTER,
          }),
        ],
        components,
      };
    }
  }

  private async createTowerSession(
    interaction: CommandInteraction | ButtonInteraction,
    targetFloorNum: number,
  ): Promise<
    { ok: true; state: TowerBattleState } | { ok: false; embed: ReturnType<typeof warningEmbed> }
  > {
    const [progressMap, userRow] = await Promise.all([
      this.loadTowerProgress(),
      this.levels.getUser(interaction.user.id).catch(() => undefined),
    ]);
    const xpInfo = { xp: userRow?.xp ?? 0, level: levelFromXp(userRow?.xp ?? 0) };
    const userProg = progressMap[interaction.user.id]?.highestCleared ?? 0;
    const clampedFloor = Math.max(1, Math.min(KARIN_FLOORS.length, targetFloorNum));
    const floor = KARIN_FLOORS[clampedFloor - 1]!;

    if (clampedFloor > userProg + 1) {
      return {
        ok: false,
        embed: warningEmbed(
          "Étage verrouillé",
          `Tu dois d'abord vaincre l'**Étage ${userProg + 1}** avant de défier l'Étage ${clampedFloor}.`,
        ),
      };
    }
    if (xpInfo.level < floor.requiredLevel) {
      return {
        ok: false,
        embed: warningEmbed(
          "Niveau insuffisant",
          `L'**Étage ${floor.floor} (${floor.bossName})** exige le **Niveau ${floor.requiredLevel}** sur le serveur (tu es actuellement Niveau **${xpInfo.level}**).\nContinue à participer en chat/vocal pour débloquer la suite de la Tour !`,
        ),
      };
    }

    const cachedMember = resolveCachedMember(interaction);
    const race = cachedMember ? memberRaceId(cachedMember) : ((userRow?.race as never) ?? null);
    let fusionRank = 0;
    const partner = await this.fusionSynergy
      .getActivePartner(interaction.user.id)
      .catch(() => null);
    if (partner) {
      const fState = await this.fusionSynergy.getState(partner.pairKey).catch(() => null);
      if (fState) fusionRank = resolveFusionRank(fState.points).current.rank;
    }
    const stats = computeTowerStats(xpInfo.level, race, fusionRank);

    const state: TowerBattleState = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      userId: interaction.user.id,
      username: resolveDisplayName(interaction),
      level: xpInfo.level,
      floor,
      playerHp: stats.maxHp,
      playerMaxHp: stats.maxHp,
      playerKi: 30,
      stats,
      bossHp: floor.bossHp,
      bossMaxHp: floor.bossHp,
      turn: 1,
      senzuUsed: false,
      lastLog: `${floor.bossName} se dresse devant toi a l'Etage ${floor.floor} ! Choisis ton attaque.`,
      status: "fighting",
    };
    activeTowers.set(state.id, state);
    setTimeout(() => activeTowers.delete(state.id), 15 * 60_000);
    return { ok: true, state };
  }

  private async createGravitySession(
    interaction: CommandInteraction | ButtonInteraction,
  ): Promise<
    { ok: true; state: GravitySessionState } | { ok: false; embed: ReturnType<typeof warningEmbed> }
  > {
    const [records, userRow] = await Promise.all([
      this.loadGravityRecords(),
      this.levels.getUser(interaction.user.id).catch(() => undefined),
    ]);
    const today = dayKeyUtc();
    const rec = records[interaction.user.id];
    const usedToday = rec && rec.lastDayKey === today ? rec.todayRuns : 0;
    if (usedToday >= MAX_GRAVITY_RUNS_PER_DAY) {
      return {
        ok: false,
        embed: warningEmbed(
          "Salle en refroidissement",
          `Tu as déjà effectué tes **${MAX_GRAVITY_RUNS_PER_DAY} séances** de gravité aujourd'hui. Reviens demain !`,
        ),
      };
    }

    const displayName = resolveDisplayName(interaction);
    const xpInfo = { xp: userRow?.xp ?? 0, level: levelFromXp(userRow?.xp ?? 0) };
    const state: GravitySessionState = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      userId: interaction.user.id,
      username: displayName,
      level: xpInfo.level,
      gravityG: 10,
      stability: 100,
      steps: 0,
      senzuUsed: false,
      protectedNext: false,
      status: "active",
      lastLog: `Seance ${usedToday + 1}/${MAX_GRAVITY_RUNS_PER_DAY} a 10 G -- Niv. ${xpInfo.level} booste stabilite & Zenis !`,
    };

    records[interaction.user.id] = {
      bestG: rec?.bestG ?? 0,
      username: displayName,
      updatedAt: Date.now(),
      lastDayKey: today,
      todayRuns: usedToday + 1,
    };
    await this.saveGravityRecords(records);

    activeGravity.set(state.id, state);
    setTimeout(() => activeGravity.delete(state.id), 10 * 60_000);
    return { ok: true, state };
  }

  // ────────────────────────────── /tower (FR: tour-karin)
  @Slash({
    name: "tower",
    nameLocalizations: { fr: "tour-karin" },
    description:
      "Gravir la Tour de Karin (10 étages débloqués & boostés par ton vrai Niveau Discord)",
  })
  async tower(
    @SlashChoice({ name: "climb", value: "climb" })
    @SlashChoice({ name: "status", value: "status" })
    @SlashChoice({ name: "top", value: "top" })
    @SlashOption({
      name: "mode",
      description: "Lancer l'ascension, voir les étages ou consulter le classement",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    mode: "climb" | "status" | "top" | undefined,
    @SlashOption({
      name: "floor",
      nameLocalizations: { fr: "etage" },
      description: "Étage précis à défier (1-10, défaut : prochain étage débloqué)",
      type: ApplicationCommandOptionType.Integer,
      required: false,
      minValue: 1,
      maxValue: 10,
    })
    requestedFloor: number | undefined,
    interaction: CommandInteraction,
  ) {
    const selectedMode = mode ?? "climb";
    await interaction.deferReply({
      flags: selectedMode === "status" ? MessageFlags.Ephemeral : undefined,
    });

    if (selectedMode === "top") {
      const progressMap = await this.loadTowerProgress();
      const ranked = Object.entries(progressMap)
        .toSorted(
          (a, b) => b[1].highestCleared - a[1].highestCleared || a[1].updatedAt - b[1].updatedAt,
        )
        .slice(0, 10);
      const desc =
        ranked.length === 0
          ? "Aucun guerrier n'a encore franchi le premier étage. Lance `/tour-karin` !"
          : ranked
              .map(([uid, r], i) => `**${i + 1}.** <@${uid}> — Étage **${r.highestCleared}/10**`)
              .join("\n");
      await interaction.editReply({
        embeds: [
          brandedEmbed({
            title: "☁️ Classement — Tour de Karin",
            description: desc,
            kind: "brand",
            footer: BRAND_FOOTER,
          }),
        ],
      });
      return;
    }

    if (selectedMode === "status") {
      const [progressMap, userRow] = await Promise.all([
        this.loadTowerProgress(),
        this.levels.getUser(interaction.user.id).catch(() => undefined),
      ]);
      const xpInfo = { xp: userRow?.xp ?? 0, level: levelFromXp(userRow?.xp ?? 0) };
      const userProg = progressMap[interaction.user.id]?.highestCleared ?? 0;
      const lines = KARIN_FLOORS.map((f) => {
        const cleared = userProg >= f.floor;
        const levelOk = xpInfo.level >= f.requiredLevel;
        const icon = cleared ? "✅" : levelOk ? "⚔️" : "🔒";
        return `${icon} **Étage ${f.floor}** — ${f.bossName} *(Niv. ${f.requiredLevel}+)* · +${f.firstClearZeni} Ƶ${f.firstClearSenzu > 0 ? ` + ${f.firstClearSenzu} 🌿` : ""}`;
      });
      await interaction.editReply({
        embeds: [
          brandedEmbed({
            title: `☁️ Tour de Karin — Ton niveau : ${xpInfo.level}`,
            description: [
              `Progression actuelle : **${userProg}/10** étages vaincus.`,
              `Tes statistiques de combat augmentent directement avec ton **Niveau Discord**, ta **Race** et ta **Fusion** !`,
              "",
              ...lines,
            ].join("\n"),
            kind: "brand",
          }),
        ],
      });
      return;
    }

    const progressMap = await this.loadTowerProgress();
    const userProg = progressMap[interaction.user.id]?.highestCleared ?? 0;
    const targetFloorNum = requestedFloor ?? Math.min(KARIN_FLOORS.length, userProg + 1);
    const created = await this.createTowerSession(interaction, targetFloorNum);
    if (!created.ok) {
      await interaction.editReply({ embeds: [created.embed] });
      return;
    }

    await interaction.editReply(await this.renderTowerPayload(created.state));
  }

  @ButtonComponent({ id: /^tower:next:\d+:\d+$/ })
  async onTowerNextFloor(interaction: ButtonInteraction) {
    const [, , ownerId, floorRaw] = interaction.customId.split(":");
    if (ownerId !== interaction.user.id) {
      await interaction.reply({
        embeds: [errorEmbed("Pas ton ascension", "Lance ta propre ascension avec `/tour-karin`.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferUpdate();
    const nextFloor = Number.parseInt(floorRaw ?? "1", 10) || 1;
    const created = await this.createTowerSession(interaction, nextFloor);
    if (!created.ok) {
      await interaction.followUp({ embeds: [created.embed], flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.editReply(await this.renderTowerPayload(created.state));
  }

  @ButtonComponent({ id: /^tower:act:[a-z0-9]+:(?:strike|ult|guard|senzu)$/ })
  async onTowerAction(interaction: ButtonInteraction) {
    const [, , battleId, act] = interaction.customId.split(":");
    const state = battleId ? activeTowers.get(battleId) : undefined;
    if (!state) {
      await interaction.reply({
        embeds: [warningEmbed("Combat expiré", "Relance `/tour-karin` pour un nouvel essai.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (state.userId !== interaction.user.id) {
      await interaction.reply({
        embeds: [errorEmbed("Pas ton combat", "Lance ta propre ascension avec `/tour-karin`.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (state.status !== "fighting") {
      await interaction.reply({
        embeds: [warningEmbed("Combat déjà terminé", "Lance `/tour-karin` pour un nouvel étage.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferUpdate();

    let guardActive = false;
    let playerMsg = "";

    if (act === "senzu") {
      const senzuCount = await this.rewards.getSenzuCount(state.userId).catch(() => 0);
      if (senzuCount < 1) {
        await interaction.followUp({
          embeds: [
            warningEmbed(
              "Aucun Haricot Senzu",
              "Tu n'as aucun Haricot Senzu en stock (gagne-en via `/daily` ou les défis !).",
            ),
          ],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await this.rewards.addSenzu(state.userId, -1).catch(() => null);
      state.senzuUsed = true;
      state.playerHp = state.playerMaxHp;
      state.playerKi = Math.min(100, state.playerKi + 40);
      playerMsg = "[SENZU] PV restaures a 100% (+40 Ki)";
    } else if (act === "guard") {
      guardActive = true;
      state.playerKi = Math.min(100, state.playerKi + 45);
      const heal = Math.round(state.playerMaxHp * 0.08);
      state.playerHp = Math.min(state.playerMaxHp, state.playerHp + heal);
      playerMsg = `[GARDE] +45 Ki, +${heal} PV`;
    } else if (act === "ult" && state.playerKi >= 60) {
      state.playerKi -= 60;
      const crit = Math.random() < state.stats.critChance + 0.1;
      const dmg = Math.round(state.stats.atk * (crit ? 2.85 : 2.1) * (0.92 + Math.random() * 0.16));
      state.bossHp = Math.max(0, state.bossHp - dmg);
      playerMsg = `[ULTIME] -${dmg} PV${crit ? " (CRITIQUE!)" : ""}`;
    } else {
      state.playerKi = Math.min(100, state.playerKi + 25);
      const crit = Math.random() < state.stats.critChance;
      const dmg = Math.round(state.stats.atk * (crit ? 1.55 : 1.0) * (0.9 + Math.random() * 0.2));
      state.bossHp = Math.max(0, state.bossHp - dmg);
      playerMsg = `[FRAPPE] -${dmg} PV${crit ? " (CRIT!)" : ""}`;
    }

    const cachedMember = resolveCachedMember(interaction);

    if (state.bossHp <= 0) {
      state.status = "won";
      activeTowers.delete(state.id);
      const progressMap = await this.loadTowerProgress();
      const prev = progressMap[state.userId]?.highestCleared ?? 0;
      const isFirstClear = state.floor.floor > prev;
      if (isFirstClear) {
        progressMap[state.userId] = {
          highestCleared: state.floor.floor,
          username: state.username,
          updatedAt: Date.now(),
        };
        await this.saveTowerProgress(progressMap);
      }
      const zeniGain = isFirstClear ? state.floor.firstClearZeni : state.floor.repeatZeni;
      await this.eco
        .addZeni(state.userId, zeniGain, { source: "game", kind: "game" })
        .catch(() => null);
      if (isFirstClear && state.floor.firstClearSenzu > 0) {
        await this.rewards.addSenzu(state.userId, state.floor.firstClearSenzu).catch(() => null);
      }
      const xpGrant = await this.gameRewards
        .grantGameXp({
          userId: state.userId,
          outcome: "win",
          game: `tower-f${state.floor.floor}`,
          member: cachedMember,
        })
        .catch(() => ({ xp: 0, capped: false, levelUp: false, oldLevel: 0, newLevel: 0 }));

      state.lastLog = `VICTOIRE Etage ${state.floor.floor} ! +${formatZeni(zeniGain, "fr-FR")}${isFirstClear && state.floor.firstClearSenzu > 0 ? ` + ${state.floor.firstClearSenzu} Senzu` : ""}${xpGrant.xp > 0 ? ` + ${xpGrant.xp} XP` : ""}`;
    } else {
      const rawBoss = state.floor.bossAtk * (0.88 + Math.random() * 0.24);
      const mitigated = Math.max(
        12,
        Math.round((rawBoss - state.stats.def * 0.45) * (guardActive ? 0.45 : 1)),
      );
      state.playerHp = Math.max(0, state.playerHp - mitigated);
      state.turn++;
      if (state.playerHp <= 0) {
        state.status = "lost";
        activeTowers.delete(state.id);
        await this.gameRewards
          .grantGameXp({
            userId: state.userId,
            outcome: "play",
            game: `tower-f${state.floor.floor}`,
            member: cachedMember,
          })
          .catch(() => null);
        state.lastLog = `DEFAITE a l'Etage ${state.floor.floor} -- Monte de Niveau ou utilise un Senzu !`;
      } else {
        state.lastLog = `${playerMsg} | ${state.floor.bossName} riposte (-${mitigated} PV)`;
      }
    }

    await interaction.editReply(await this.renderTowerPayload(state));
  }

  // ────────────────────────────── /gravity (FR: gravite)
  @Slash({
    name: "gravity",
    nameLocalizations: { fr: "gravite" },
    description:
      "Salle de Gravité ×100 : pousse la gravité selon ton Niveau Discord ou encaisse avant surcharge !",
  })
  async gravity(
    @SlashChoice({ name: "train", value: "train" })
    @SlashChoice({ name: "top", value: "top" })
    @SlashOption({
      name: "mode",
      description: "Entrer dans la salle ou voir les records de gravité",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    mode: "train" | "top" | undefined,
    interaction: CommandInteraction,
  ) {
    const selectedMode = mode ?? "train";
    await interaction.deferReply();

    if (selectedMode === "top") {
      const records = await this.loadGravityRecords();
      const ranked = Object.entries(records)
        .filter(([, r]) => r.bestG > 0)
        .toSorted((a, b) => b[1].bestG - a[1].bestG)
        .slice(0, 10);
      const desc =
        ranked.length === 0
          ? "Aucun record enregistré. Entre dans la salle avec `/gravite` !"
          : ranked.map(([uid, r], i) => `**${i + 1}.** <@${uid}> — **${r.bestG} G**`).join("\n");
      await interaction.editReply({
        embeds: [
          brandedEmbed({
            title: "🌌 Records — Salle de Gravité Capsule Corp",
            description: desc,
            kind: "brand",
            footer: BRAND_FOOTER,
          }),
        ],
      });
      return;
    }

    const created = await this.createGravitySession(interaction);
    if (!created.ok) {
      await interaction.editReply({ embeds: [created.embed] });
      return;
    }

    await interaction.editReply(await this.renderGravityPayload(created.state));
  }

  @ButtonComponent({ id: /^grav:retry:\d+$/ })
  async onGravityRetry(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2];
    if (ownerId !== interaction.user.id) {
      await interaction.reply({
        embeds: [errorEmbed("Pas ta séance", "Entre dans ta propre salle avec `/gravite`.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferUpdate();
    const created = await this.createGravitySession(interaction);
    if (!created.ok) {
      await interaction.followUp({ embeds: [created.embed], flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.editReply(await this.renderGravityPayload(created.state));
  }

  @ButtonComponent({ id: /^grav:act:[a-z0-9]+:(?:push20|push50|senzu|cash)$/ })
  async onGravityAction(interaction: ButtonInteraction) {
    const [, , sessId, act] = interaction.customId.split(":");
    const state = sessId ? activeGravity.get(sessId) : undefined;
    if (!state) {
      await interaction.reply({
        embeds: [warningEmbed("Séance expirée", "Relance `/gravite` pour une nouvelle séance.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (state.userId !== interaction.user.id) {
      await interaction.reply({
        embeds: [errorEmbed("Pas ta séance", "Entre dans ta propre salle avec `/gravite`.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (state.status !== "active") {
      await interaction.reply({
        embeds: [
          warningEmbed(
            "Séance déjà terminée",
            "Clique sur **Nouvelle séance** ou relance `/gravite`.",
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferUpdate();
    const cachedMember = resolveCachedMember(interaction);

    if (act === "senzu") {
      const senzuCount = await this.rewards.getSenzuCount(state.userId).catch(() => 0);
      if (senzuCount < 1) {
        await interaction.followUp({
          embeds: [warningEmbed("Aucun Senzu", "Tu n'as aucun Haricot Senzu en stock.")],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await this.rewards.addSenzu(state.userId, -1).catch(() => null);
      state.senzuUsed = true;
      state.stability = 100;
      state.protectedNext = true;
      state.steps++;
      state.lastLog = "[SENZU] Stabilite 100% + prochaine poussee garantie sans surcharge !";
    } else if (act === "cash") {
      state.status = "cashed";
      state.steps++;
      activeGravity.delete(state.id);
      const reward = computeGravityReward(state.gravityG, state.level);
      await this.eco
        .addZeni(state.userId, reward, { source: "game", kind: "game" })
        .catch(() => null);
      const xpGrant = await this.gameRewards
        .grantGameXp({
          userId: state.userId,
          outcome: "win",
          game: "gravity-room",
          member: cachedMember,
        })
        .catch(() => ({ xp: 0, capped: false, levelUp: false, oldLevel: 0, newLevel: 0 }));

      const records = await this.loadGravityRecords();
      const today = dayKeyUtc();
      const rec = records[state.userId] ?? {
        bestG: 0,
        username: state.username,
        updatedAt: Date.now(),
        lastDayKey: today,
        todayRuns: 1,
      };
      if (state.gravityG > rec.bestG) {
        rec.bestG = state.gravityG;
        rec.updatedAt = Date.now();
        records[state.userId] = rec;
        await this.saveGravityRecords(records);
      }
      state.lastLog = `ENTRAINEMENT VALIDE a ${state.gravityG} G ! +${formatZeni(reward, "fr-FR")}${xpGrant.xp > 0 ? ` + ${xpGrant.xp} XP` : ""}`;
    } else {
      const delta = act === "push50" ? 50 : 20;
      const nextG = Math.min(500, state.gravityG + delta);
      const risk = state.protectedNext
        ? 0
        : computeGravityOverloadRisk(nextG, delta, state.level, state.stability);
      state.protectedNext = false;
      state.steps++;

      if (Math.random() < risk) {
        state.status = "overloaded";
        activeGravity.delete(state.id);
        state.stability = 0;
        await this.gameRewards
          .grantGameXp({
            userId: state.userId,
            outcome: "play",
            game: "gravity-room",
            member: cachedMember,
          })
          .catch(() => null);
        state.lastLog = `SURCHARGE a ${nextG} G ! Tu t'ecroules au sol -- gains perdus.`;
      } else {
        state.gravityG = nextG;
        const drain = delta === 50 ? 22 : 11;
        state.stability = Math.max(10, state.stability - drain);
        state.lastLog = `Palier ${nextG} G maitrise ! Encaisse maintenant ou repousse tes limites !`;
      }
    }

    await interaction.editReply(await this.renderGravityPayload(state));
  }
}
