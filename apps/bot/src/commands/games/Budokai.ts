// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  SelectMenuComponent,
  Slash,
  SlashChoice,
  SlashOption,
} from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  type ButtonInteraction,
  type CommandInteraction,
  type StringSelectMenuInteraction,
  type User,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { BackendClient } from "~/lib/backend-client";
import { DBZ_COLORS, errorEmbed, shenronEmbed } from "~/lib/embeds";
import { interactionLang, t } from "~/lib/i18n";
import { userTransformer } from "~/lib/slash-user";
import { logger } from "~/lib/logger";
import { LevelService } from "~/services/LevelService";
import { EconomyService } from "~/services/EconomyService";
import { GameRewardService } from "~/services/GameRewardService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { RaceWarService } from "~/services/RaceWarService";
import { CommunityEventsService } from "~/services/CommunityEventsService";
import {
  chooseAiMove,
  createBudokaiFighter,
  rankRaceWarFactions,
  renderBudokaiDuelCard,
  renderRaceWarCard,
  renderTournamentBracketCard,
  resolveBudokaiTurn,
  type BudokaiFighter,
  type BudokaiMatch,
  type BudokaiMove,
} from "~/lib/budokai-combat";
import { resolveFusionRank } from "~/lib/fusion-synergy";
import { RACES, type RaceId } from "@aphrody/shenron-config/races";
import { SHENRON_THEME } from "~/lib/embeds";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { randomInt } from "~/lib/xp";

export interface ActiveDuelSession {
  id: string;
  mode: "solo" | "fusion";
  fighterA: BudokaiFighter;
  fighterB: BudokaiFighter;
  ownerIdsA: string[];
  ownerIdsB: string[];
  moveA: BudokaiMove | null;
  moveB: BudokaiMove | null;
  turn: number;
  stake: number;
  log: string[];
  finished: boolean;
}

export interface TournamentParticipant {
  id: string;
  name: string;
  race: RaceId | null;
  isAi?: boolean;
}

export interface ActiveTournament {
  id: string;
  guildId: string;
  hostId: string;
  maxSlots: number;
  participants: TournamentParticipant[];
  bets: Record<string, { bettorId: string; pickId: string; amount: number }>;
  started: boolean;
  finished: boolean;
  cancelled: boolean;
  matches: BudokaiMatch[];
  champion: { id: string; name: string; isAi?: boolean } | null;
}

const AI_ROSTER: readonly TournamentParticipant[] = [
  { id: "ai-vegeta", name: "Vegeta (IA)", race: "saiyan", isAi: true },
  { id: "ai-piccolo", name: "Piccolo (IA)", race: "namek", isAi: true },
  { id: "ai-gohan", name: "Gohan Ultime (IA)", race: "saiyan", isAi: true },
  { id: "ai-freezer", name: "Freezer Doré (IA)", race: "mutant", isAi: true },
  { id: "ai-cell", name: "Cell Parfait (IA)", race: "cyborg", isAi: true },
  { id: "ai-trunks", name: "Trunks du Futur (IA)", race: "saiyan", isAi: true },
  { id: "ai-boo", name: "Majin Boo (IA)", race: "majin", isAi: true },
  { id: "ai-krilin", name: "Krilin (IA)", race: "humain", isAi: true },
];

export const activeDuels = new Map<string, ActiveDuelSession>();
export const activeTournaments = new Map<string, ActiveTournament>();
const MAX_DUEL_STAKE = 5_000;
export const TOURNAMENT_BET_AMOUNT = 250;

export function getBudokaiStats() {
  return {
    activeDuels: activeDuels.size,
    activeTournaments: [...activeTournaments.values()].filter((t) => !t.finished && !t.cancelled)
      .length,
  };
}

function isHostOrAdmin(
  interaction: ButtonInteraction | CommandInteraction,
  hostId: string,
): boolean {
  if (interaction.user.id === hostId) return true;
  if (
    interaction.inCachedGuild() &&
    interaction.member.permissions.has(PermissionFlagsBits.Administrator)
  ) {
    return true;
  }
  return false;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class BudokaiCommands {
  constructor(
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(GameRewardService) private gameRewards: GameRewardService,
    @inject(FusionSynergyService) private fusionSynergy: FusionSynergyService,
    @inject(RewardsProgressionService) private rewardsProg: RewardsProgressionService,
    @inject(RaceWarService) private raceWar: RaceWarService,
    @inject(CommunityEventsService) private events: CommunityEventsService,
    @inject(BackendClient) private backend?: BackendClient,
  ) {}

  // ─── 1. /race-war (FR: /guerre-races) ────────────────────────────────────

  @Slash({
    name: "race-war",
    nameLocalizations: { fr: "guerre-races" },
    description: "Guerre des Races hebdomadaire : classement des 6 factions et bonus champion",
  })
  async raceWarStatus(interaction: CommandInteraction) {
    await interaction.deferReply();
    const state = await this.raceWar.getState();
    const ranked = rankRaceWarFactions(state);
    let file: AttachmentBuilder | null = null;
    try {
      const buf = await renderRaceWarCard(state);
      file = new AttachmentBuilder(buf, { name: `racewar-${state.weekKey}.png` });
    } catch (err) {
      logger.warn({ err }, "race-war: canvas render fallback to embed");
    }

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.gold)
      .setTitle(`⚔️ GUERRE DES RACES · SEMAINE ${state.weekKey}`)
      .setDescription(
        [
          "Chaque message, minute de vocal, mini-jeu, raid Boss et duel rapporte des points à **ta faction** !",
          "*Le score est normalisé par le nombre de guerriers actifs pour que chaque race puisse l'emporter.*",
          "",
          state.championRace
            ? `👑 **Champion en titre (${state.championWeekKey}) :** **${RACES[state.championRace].name}** *(+10 % Zénis toute la semaine !)*`
            : "🏆 La race gagnante dimanche soir débloque **+10 % Zénis** pour tous ses membres la semaine suivante !",
          "",
          ...ranked.map(
            (r, i) =>
              `**#${i + 1} ${r.name}** — **${r.normalizedScore.toLocaleString("fr-FR")} pts** *(brut : ${r.rawPoints.toLocaleString("fr-FR")} · ${r.activeWarriors} actif(s))*`,
          ),
        ].join("\n"),
      )
      .setFooter({ text: "Choisis ta race via /race · dragonballfr.com" });

    if (file) embed.setImage(`attachment://racewar-${state.weekKey}.png`);

    await interaction.editReply({ embeds: [embed], files: file ? [file] : [] });
  }

  // ─── 2. /duel — Combat Budokai PvP / IA + Classement ELO ────────────────

  @Slash({
    name: "duel",
    nameLocalizations: { fr: "duel" },
    description: "Combat Budokai au tour par tour (PvP ou contre IA, avec mise Zéni & ELO)",
  })
  async duel(
    @SlashOption(
      {
        name: "opponent",
        nameLocalizations: { fr: "adversaire" },
        description: "Membre à défier (laisser vide pour combattre l'IA Budokai)",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    opponent: User | undefined,
    @SlashOption({
      name: "stake",
      nameLocalizations: { fr: "mise" },
      description: "Mise en Zénis (optionnel, max 5 000 Ƶ en PvP)",
      type: ApplicationCommandOptionType.Integer,
      required: false,
      minValue: 0,
      maxValue: MAX_DUEL_STAKE,
    })
    stake: number | undefined,
    @SlashChoice(
      { name: "Lancer un combat", value: "fight" },
      { name: "Classement ELO Budokai", value: "ranking" },
      { name: "Profil Card Warriors", value: "cw_profile" },
      { name: "Défi Card Warriors", value: "cw_duel" },
    )
    @SlashOption({
      name: "action",
      nameLocalizations: { fr: "action" },
      description: "Combattre, classement ELO ou Card Warriors",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    action: "fight" | "ranking" | "cw_profile" | "cw_duel" | undefined,
    interaction: CommandInteraction,
  ) {
    if (action === "cw_profile" || action === "cw_duel") {
      const lang = interactionLang(interaction);
      const cwUrl = "https://dragonballfr.com/card-warriors";
      const linkRow = (label: string, url: string) =>
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label).setURL(url),
        );

      if (action === "cw_duel") {
        if (!opponent || opponent.bot || opponent.id === interaction.user.id) {
          await interaction.reply({
            embeds: [
              errorEmbed(
                t(lang, "commands.cwDuel.errTitle"),
                t(lang, "commands.cwDuel.errInvalid"),
              ),
            ],
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        await interaction.reply({
          content: `${opponent}`,
          embeds: [
            shenronEmbed({
              header: t(lang, "commands.cwDuel.header"),
              title: t(lang, "commands.cwDuel.title", {
                challenger: interaction.user.username,
                opponent: opponent.username,
              }),
              description: t(lang, "commands.cwDuel.body", {
                challenger: `<@${interaction.user.id}>`,
                opponent: `<@${opponent.id}>`,
              }),
              color: DBZ_COLORS.kaio,
            }),
          ],
          components: [linkRow(t(lang, "commands.cwDuel.openArenaBtn"), `${cwUrl}?tab=pvp`)],
        });
        return;
      }

      const target = opponent ?? interaction.user;
      await interaction.deferReply();
      try {
        if (!this.backend) throw new Error("backend_client_missing");
        const data = await this.backend.requestSite<{
          ok: boolean;
          profile?: {
            username: string;
            avatar: string | null;
            rankPoints: number;
            pvpWins: number;
            pvpLosses: number;
            winRate: number;
            aiLevelCleared: number;
            unlockedBadgesCount: number;
            totalBadgesCount: number;
            activeDeckName: string | null;
            uniqueCards: number;
            totalCopies: number;
          };
        }>(`/api/card-warriors/player/${encodeURIComponent(target.id)}`, { timeoutMs: 8000 });
        const p = data.profile;
        if (!data.ok || !p) {
          await interaction.editReply({
            embeds: [
              shenronEmbed({
                header: t(lang, "commands.cwProfile.header"),
                title: target.username,
                description: t(lang, "commands.cwProfile.notFound"),
                color: DBZ_COLORS.saiyan,
              }),
            ],
            components: [linkRow(t(lang, "commands.cwProfile.playBtn"), cwUrl)],
          });
          return;
        }
        const embed = shenronEmbed({
          header: t(lang, "commands.cwProfile.header"),
          title: p.username,
          color: DBZ_COLORS.goku,
        })
          .setThumbnail(p.avatar ?? target.displayAvatarURL({ size: 256 }))
          .addFields(
            {
              name: t(lang, "commands.cwProfile.fieldRank"),
              value: t(lang, "commands.cwProfile.rankValue", {
                elo: p.rankPoints,
                wins: p.pvpWins,
                losses: p.pvpLosses,
                rate: p.winRate,
              }),
              inline: true,
            },
            {
              name: t(lang, "commands.cwProfile.fieldCollection"),
              value: t(lang, "commands.cwProfile.collectionValue", {
                unique: p.uniqueCards,
                copies: p.totalCopies,
              }),
              inline: true,
            },
            {
              name: t(lang, "commands.cwProfile.fieldProgress"),
              value: t(lang, "commands.cwProfile.progressValue", {
                stage: p.aiLevelCleared,
                badges: p.unlockedBadgesCount,
                totalBadges: p.totalBadgesCount,
              }),
              inline: true,
            },
          );
        if (p.activeDeckName) {
          embed.addFields({
            name: t(lang, "commands.cwProfile.fieldDeck"),
            value: p.activeDeckName,
            inline: false,
          });
        }
        await interaction.editReply({
          embeds: [embed],
          components: [linkRow(t(lang, "commands.cwProfile.playBtn"), cwUrl)],
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("404") || msg.includes("player_not_found")) {
          await interaction.editReply({
            embeds: [
              shenronEmbed({
                header: t(lang, "commands.cwProfile.header"),
                title: target.username,
                description: t(lang, "commands.cwProfile.notFound"),
                color: DBZ_COLORS.saiyan,
              }),
            ],
            components: [linkRow(t(lang, "commands.cwProfile.playBtn"), cwUrl)],
          });
          return;
        }
        logger.warn({ err, targetId: target.id }, "cw_profile lookup failed");
        await interaction.editReply({
          embeds: [
            errorEmbed(
              t(lang, "commands.cwProfile.errTitle"),
              t(lang, "commands.cwProfile.errBody"),
            ),
          ],
        });
      }
      return;
    }

    await interaction.deferReply();

    if (action === "ranking") {
      const top = await this.raceWar.getDuelLeaderboard(10);
      const embed = new EmbedBuilder()
        .setColor(SHENRON_THEME.orange)
        .setTitle("🥊 CLASSEMENT ELO — DUELS BUDOKAI")
        .setDescription(
          top.length === 0
            ? "*Aucun duel classé disputé pour le moment. Lance `/duel` pour inaugurer l'arène !*"
            : top
                .map(
                  (e, i) =>
                    `**#${i + 1}** <@${e.userId}> — **${e.elo} ELO** *(${e.wins}V / ${e.losses}D)*`,
                )
                .join("\n"),
        );
      await interaction.editReply({ embeds: [embed] });
      return;
    }

    if (opponent && (opponent.bot || opponent.id === interaction.user.id)) {
      await interaction.editReply({
        content:
          "Choisis un autre membre (non bot) ou laisse `adversaire` vide pour affronter l'IA !",
      });
      return;
    }

    const wager = opponent ? Math.min(MAX_DUEL_STAKE, Math.max(0, stake ?? 0)) : 0;
    const [userA, userB] = await Promise.all([
      this.levels.getUser(interaction.user.id).catch(() => undefined),
      opponent ? this.levels.getUser(opponent.id).catch(() => undefined) : Promise.resolve(null),
    ]);

    if (wager > 0 && opponent) {
      if ((userA?.zeni ?? 0) < wager || (userB?.zeni ?? 0) < wager) {
        await interaction.editReply({
          content: `Les deux combattants doivent posséder au moins **${formatZeni(wager, "fr")}** pour miser cette somme.`,
        });
        return;
      }
    }

    const fighterA = createBudokaiFighter({
      id: interaction.user.id,
      name: interaction.user.displayName ?? interaction.user.username,
      race: (userA?.race as RaceId | null) ?? null,
    });
    const fighterB = opponent
      ? createBudokaiFighter({
          id: opponent.id,
          name: opponent.displayName ?? opponent.username,
          race: (userB?.race as RaceId | null) ?? null,
        })
      : createBudokaiFighter({
          id: "ai-vegeta",
          name: "Clone Vegeta (IA)",
          race: "saiyan",
          isBot: true,
        });

    const id = `duel-${Date.now().toString(36)}-${randomInt(10, 99)}`;
    const session: ActiveDuelSession = {
      id,
      mode: "solo",
      fighterA,
      fighterB,
      ownerIdsA: [interaction.user.id],
      ownerIdsB: opponent ? [opponent.id] : [],
      moveA: null,
      moveB: null,
      turn: 1,
      stake: wager,
      log: [
        `⚔️ **${fighterA.name}** affronte **${fighterB.name}**${wager > 0 ? ` pour **${formatZeni(wager, "fr")}**` : ""} !`,
      ],
      finished: false,
    };
    activeDuels.set(id, session);
    setTimeout(() => activeDuels.delete(id), 180_000);

    await interaction.editReply(await this.buildDuelPayload(session));
  }

  // ─── 3. /fusion-duel (FR: /duel-fusion) — Combat 2v2 entre Fusions ──────

  @Slash({
    name: "fusion-duel",
    nameLocalizations: { fr: "duel-fusion" },
    description: "Défier une autre Fusion en combat 2v2 avec bonus de Synergie & Haricot Senzu",
  })
  async fusionDuel(
    @SlashOption(
      {
        name: "opponent",
        nameLocalizations: { fr: "adversaire" },
        description: "Un des deux membres de la Fusion adverse",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    opponent: User,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();
    const myFusion = await this.fusionSynergy.getActivePartner(interaction.user.id);
    if (!myFusion) {
      await interaction.editReply({
        content: "Tu dois être fusionné (`/fusion`) pour lancer un Duel de Fusions 2v2 !",
      });
      return;
    }
    const oppFusion = await this.fusionSynergy.getActivePartner(opponent.id);
    if (!oppFusion) {
      await interaction.editReply({
        content: `<@${opponent.id}> n'est pas fusionné ! Choisis un membre appartenant à une Fusion active.`,
      });
      return;
    }
    if (oppFusion.pairKey === myFusion.pairKey) {
      await interaction.editReply({ content: "Tu ne peux pas défier ta propre Fusion !" });
      return;
    }

    const [synA, synB, userA, userB] = await Promise.all([
      this.fusionSynergy.getState(myFusion.pairKey),
      this.fusionSynergy.getState(oppFusion.pairKey),
      this.levels.getUser(interaction.user.id).catch(() => undefined),
      this.levels.getUser(opponent.id).catch(() => undefined),
    ]);
    const rankA = resolveFusionRank(synA.points).current;
    const rankB = resolveFusionRank(synB.points).current;

    const fighterA = createBudokaiFighter({
      id: myFusion.pairKey,
      name: `Fusion ${interaction.user.displayName ?? interaction.user.username} (Rang ${rankA.rank})`,
      race: (userA?.race as RaceId | null) ?? null,
      maxHp: 1_200 + rankA.rank * 100,
      attackBonus: 1 + rankA.rank * 0.06,
    });
    const fighterB = createBudokaiFighter({
      id: oppFusion.pairKey,
      name: `Fusion ${opponent.displayName ?? opponent.username} (Rang ${rankB.rank})`,
      race: (userB?.race as RaceId | null) ?? null,
      maxHp: 1_200 + rankB.rank * 100,
      attackBonus: 1 + rankB.rank * 0.06,
    });

    const id = `fduel-${Date.now().toString(36)}-${randomInt(10, 99)}`;
    const session: ActiveDuelSession = {
      id,
      mode: "fusion",
      fighterA,
      fighterB,
      ownerIdsA: [interaction.user.id, myFusion.partnerId],
      ownerIdsB: [opponent.id, oppFusion.partnerId],
      moveA: null,
      moveB: null,
      turn: 1,
      stake: 0,
      log: [
        `💫 **DUEL DE FUSIONS 2v2 !** ${fighterA.name} VS ${fighterB.name} !`,
        "*Chaque duo peut utiliser **1 Haricot Senzu (+40 % PV)** en plein combat !*",
      ],
      finished: false,
    };
    activeDuels.set(id, session);
    setTimeout(() => activeDuels.delete(id), 240_000);

    await interaction.editReply(await this.buildDuelPayload(session));
  }

  private async buildDuelPayload(s: ActiveDuelSession) {
    const fLine = (f: BudokaiFighter) =>
      `**${f.name}** — ❤️ **${f.hp}/${f.maxHp}** · ⚡ **${f.ki}% Ki**`;

    let file: AttachmentBuilder | null = null;
    try {
      const buf = await renderBudokaiDuelCard({
        mode: s.mode,
        turn: s.turn,
        stake: s.stake,
        fighterA: s.fighterA,
        fighterB: s.fighterB,
        lastLine: s.log.at(-1) ?? "Le combat commence !",
        finished: s.finished,
      });
      file = new AttachmentBuilder(buf, { name: `duel-${s.id}-t${s.turn}.png` });
    } catch (err) {
      logger.warn({ err, duelId: s.id }, "duel: canvas render fallback to embed");
    }

    const embed = new EmbedBuilder()
      .setColor(s.finished ? SHENRON_THEME.gold : SHENRON_THEME.orange)
      .setTitle(
        s.mode === "fusion"
          ? `💫 DUEL DE FUSIONS 2v2 · TOUR ${s.turn}`
          : `🥊 DUEL BUDOKAI · TOUR ${s.turn}`,
      )
      .setDescription(
        [
          `${fLine(s.fighterA)}\n${fLine(s.fighterB)}`,
          "",
          "**Dernières actions :**",
          ...s.log.slice(-4).map((l) => `> ${l}`),
        ].join("\n"),
      )
      .setFooter({
        text: "Garde bloque Frappe · Vague brise Garde · Ultime à 100 % Ki",
      });

    if (file) embed.setImage(`attachment://${file.name}`);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`bduel:${s.id}:strike`)
        .setLabel("Frappe (+25% Ki)")
        .setEmoji("👊")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(s.finished),
      new ButtonBuilder()
        .setCustomId(`bduel:${s.id}:blast`)
        .setLabel("Vague (-30% Ki)")
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(s.finished),
      new ButtonBuilder()
        .setCustomId(`bduel:${s.id}:guard`)
        .setLabel("Garde (+40% Ki)")
        .setEmoji("🛡️")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(s.finished),
      new ButtonBuilder()
        .setCustomId(`bduel:${s.id}:ultimate`)
        .setLabel("Ultime (100% Ki)")
        .setEmoji("🔥")
        .setStyle(ButtonStyle.Success)
        .setDisabled(s.finished),
    );
    const rows = [row];
    if (s.mode === "fusion" && !s.finished) {
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`bduel:${s.id}:senzu`)
            .setLabel("Croquer 1 Haricot Senzu (+40% PV)")
            .setEmoji("🌿")
            .setStyle(ButtonStyle.Success),
        ),
      );
    }
    return { attachments: [], embeds: [embed], files: file ? [file] : [], components: rows };
  }

  @ButtonComponent({ id: /^bduel:[a-z0-9-]+:(strike|blast|guard|ultimate|senzu)$/ })
  async onDuelMove(interaction: ButtonInteraction) {
    const [, id, moveRaw] = interaction.customId.split(":");
    const move = moveRaw as BudokaiMove;
    const s = activeDuels.get(id ?? "");
    if (!s || s.finished) {
      await interaction.reply({ content: "Ce combat est terminé.", flags: MessageFlags.Ephemeral });
      return;
    }

    const isA = s.ownerIdsA.includes(interaction.user.id);
    const isB = s.ownerIdsB.includes(interaction.user.id);
    if (!isA && !isB) {
      await interaction.reply({
        content: "Tu es spectateur de ce combat ! Lance `/duel` pour ouvrir le tien.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    // Determine whether this click resolves the turn so we acknowledge within Discord's 3s window.
    const willResolve = s.fighterB.isBot || (isA ? s.moveB !== null : s.moveA !== null);

    if (move === "senzu") {
      if (willResolve) {
        await interaction.deferUpdate();
      } else {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      }
      const count = await this.rewardsProg.getSenzuCount(interaction.user.id).catch(() => 0);
      if (count <= 0) {
        const text = "Tu n'as aucun Haricot Senzu en réserve (`/daily`) !";
        if (willResolve) {
          await interaction.followUp({ content: text, flags: MessageFlags.Ephemeral });
        } else {
          await interaction.editReply({ content: text });
        }
        return;
      }
      await this.rewardsProg.addSenzu(interaction.user.id, -1).catch(() => null);
    }

    if (isA) s.moveA = move;
    else s.moveB = move;

    if (s.fighterB.isBot && s.moveA) {
      s.moveB = chooseAiMove(s.fighterB);
    }

    if (!s.moveA || !s.moveB) {
      const waitMsg = "✅ Coup verrouillé ! En attente de l'adversaire…";
      if (interaction.deferred) {
        await interaction.editReply({ content: waitMsg });
      } else {
        await interaction.reply({ content: waitMsg, flags: MessageFlags.Ephemeral });
      }
      return;
    }

    // Always deferUpdate BEFORE running multi-step DB/API settlement calls!
    if (!interaction.deferred) {
      await interaction.deferUpdate();
    }

    const res = resolveBudokaiTurn(s.fighterA, s.moveA, s.fighterB, s.moveB);
    s.log.push(...res.log);
    s.moveA = null;
    s.moveB = null;
    s.turn += 1;

    if (res.finished) {
      s.finished = true;
      await this.settleFinishedDuel(s, res.winnerId);
    }

    await interaction.editReply(await this.buildDuelPayload(s));
  }

  private async settleFinishedDuel(s: ActiveDuelSession, winnerId: string | null) {
    if (!winnerId) {
      s.log.push("🤝 **DOUBLE K.O. !** Match nul héroïque !");
      return;
    }
    const aWon = winnerId === s.fighterA.id;
    const winFighter = aWon ? s.fighterA : s.fighterB;
    const loseFighter = aWon ? s.fighterB : s.fighterA;
    const winUsers = aWon ? s.ownerIdsA : s.ownerIdsB;
    const loseUsers = aWon ? s.ownerIdsB : s.ownerIdsA;

    if (s.stake > 0 && s.mode === "solo" && winUsers[0] && loseUsers[0]) {
      const taken = await this.eco.removeZeniUpTo(loseUsers[0], s.stake).catch(() => 0);
      if (taken > 0) {
        await this.eco
          .creditZeni(winUsers[0], taken, { kind: "stake", source: "game", propagateFusion: false })
          .catch(() => {});
      }
    }

    if (s.mode === "solo" && !s.fighterB.isBot && winUsers[0] && loseUsers[0]) {
      const elo = await this.raceWar
        .recordDuelResult(
          { id: winUsers[0], name: winFighter.name },
          { id: loseUsers[0], name: loseFighter.name },
        )
        .catch(() => null);
      if (elo) {
        s.log.push(
          `🏆 **${winFighter.name}** remporte le duel ! (+**${elo.delta} ELO** → **${elo.winnerElo}**)`,
        );
      } else {
        s.log.push(`🏆 **${winFighter.name}** remporte le duel !`);
      }
    } else {
      s.log.push(`🏆 **${winFighter.name}** remporte la victoire !`);
    }

    await Promise.all([
      ...winUsers.map(async (uid) => {
        await this.eco
          .creditZeni(uid, s.mode === "fusion" ? 400 : 250, {
            kind: "game",
            source: "game",
            propagateFusion: false,
          })
          .catch(() => {});
        await this.gameRewards
          .grantGameXp({ userId: uid, outcome: "win", game: "budokai_duel" })
          .catch(() => {});
        await this.events.recordWeeklyProgress("gamesWon", 1, uid).catch(() => {});
        const u = await this.levels.getUser(uid).catch(() => undefined);
        await this.raceWar.addRacePoints(u?.race as RaceId | null, uid, 40).catch(() => {});
      }),
      ...loseUsers.map((uid) =>
        this.gameRewards
          .grantGameXp({ userId: uid, outcome: "play", game: "budokai_duel" })
          .catch(() => {}),
      ),
    ]);
  }

  // ─── 4. /budokai (FR: /tournoi) — Tenkaichi Budokai automatisé + Paris ──

  @Slash({
    name: "budokai",
    nameLocalizations: { fr: "tournoi" },
    description:
      "Tenkaichi Budokai : ouvrir un tournoi, s'inscrire, parier des Zénis et lancer l'arbre",
  })
  async budokai(
    @SlashChoice(
      { name: "Ouvrir tournoi (8 places)", value: "open8" },
      { name: "Ouvrir mini-tournoi (4 places)", value: "open4" },
      { name: "Afficher le tournoi en cours", value: "view" },
    )
    @SlashOption({
      name: "action",
      nameLocalizations: { fr: "action" },
      description: "Ouvrir ou consulter le Tenkaichi Budokai",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    action: "open8" | "open4" | "view" | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();
    const guildKey = interaction.guildId ?? "global";
    const existing = activeTournaments.get(guildKey);
    const hasOpenTournament = Boolean(existing && !existing.finished && !existing.cancelled);

    if (action === "view") {
      if (!existing || existing.cancelled) {
        await interaction.editReply({
          content:
            "Aucun Tenkaichi Budokai en cours ! Utilise `/tournoi action:open4` ou `open8` pour ouvrir les inscriptions.",
        });
        return;
      }
      await interaction.editReply(await this.buildTournamentPayload(existing));
      return;
    }

    // Never silently destroy an active tournament and eat players' bets!
    if (hasOpenTournament && existing) {
      await interaction.editReply({
        ...(await this.buildTournamentPayload(existing)),
        content:
          "Un Tenkaichi Budokai est déjà ouvert ! Rejoins-le, complète-le avec l'IA ou annule-le si tu en es l'hôte.",
      });
      return;
    }

    const maxSlots = action === "open4" ? 4 : 8;
    const hostUser = await this.levels.getUser(interaction.user.id).catch(() => undefined);
    const tournament: ActiveTournament = {
      id: `tourn-${Date.now().toString(36)}-${randomInt(10, 99)}`,
      guildId: guildKey,
      hostId: interaction.user.id,
      maxSlots,
      participants: [
        {
          id: interaction.user.id,
          name: interaction.user.displayName ?? interaction.user.username,
          race: (hostUser?.race as RaceId | null) ?? null,
        },
      ],
      bets: {},
      started: false,
      finished: false,
      cancelled: false,
      matches: [],
      champion: null,
    };
    activeTournaments.set(guildKey, tournament);

    await interaction.editReply(await this.buildTournamentPayload(tournament));
  }

  private findTournamentById(id: string): ActiveTournament | undefined {
    for (const t of activeTournaments.values()) {
      if (t.id === id) return t;
    }
    return undefined;
  }

  private async buildTournamentPayload(t: ActiveTournament) {
    let file: AttachmentBuilder | null = null;
    try {
      const buf = await renderTournamentBracketCard({
        title: `Tenkaichi Budokai (${t.maxSlots} combattants)`,
        participants: t.participants,
        matches: t.matches,
        championName: t.champion?.name ?? null,
      });
      file = new AttachmentBuilder(buf, { name: `budokai-${t.id}.png` });
    } catch (err) {
      logger.warn({ err, tournamentId: t.id }, "budokai: bracket canvas fallback to embed");
    }

    const betCount = Object.keys(t.bets).length;
    let description: string;
    if (t.cancelled) {
      description =
        "Tournoi annulé par l'hôte ou un administrateur. Tous les paris placés ont été intégralement remboursés.";
    } else if (t.finished) {
      const champLabel = t.champion
        ? t.champion.isAi
          ? `**${t.champion.name}**`
          : `<@${t.champion.id}> (**${t.champion.name}**)`
        : "Aucun";
      const winners = Object.values(t.bets).filter((b) => b.pickId === t.champion?.id);
      const matchLines = t.matches.slice(-7).map((m) => {
        const prefix =
          m.round === Math.max(...t.matches.map((x) => x.round)) ? "FINALE" : `T${m.round}`;
        return `• **[${prefix}]** ${m.fighterA.name} vs ${m.fighterB.name} → **${m.summary}**`;
      });
      description = [
        `👑 **Vainqueur : ${champLabel}**${t.champion && !t.champion.isAi ? ` (+**${formatZeni(1_500, "fr")}** + XP !)` : ""}`,
        winners.length > 0
          ? `🎟️ Parieurs gagnants (×2) : ${winners.map((w) => `<@${w.bettorId}>`).join(", ")}`
          : betCount > 0
            ? "🎟️ Aucun parieur n'avait misé sur le champion cette fois !"
            : "",
        "",
        "**Résumé des combats :**",
        ...matchLines,
      ]
        .filter(Boolean)
        .join("\n");
    } else {
      description = [
        `Hôte : <@${t.hostId}> · Inscrits : **${t.participants.map((p) => p.name).join(" · ")}**`,
        `Paris spectateurs : **${betCount}** pari(s) placé(s) (${formatZeni(TOURNAMENT_BET_AMOUNT, "fr")} chacun, gain ×2).`,
        "Clique sur **Rejoindre**, complète avec des **combattants IA DBZ**, parie sur ton favori ou **Lance le Tournoi** dès 2+ inscrits !",
      ].join("\n");
    }

    const embed = new EmbedBuilder()
      .setColor(
        t.cancelled
          ? SHENRON_THEME.majinRed
          : t.finished
            ? SHENRON_THEME.gold
            : SHENRON_THEME.orange,
      )
      .setTitle(
        t.cancelled
          ? "🏟️ TENKAICHI BUDOKAI (ANNULÉ)"
          : `🏟️ TENKAICHI BUDOKAI (${t.participants.length}/${t.maxSlots})`,
      )
      .setDescription(description);

    if (file) embed.setImage(`attachment://budokai-${t.id}.png`);

    const closed = t.finished || t.started || t.cancelled;
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`tourn:join:${t.id}`)
        .setLabel(`Rejoindre (${t.participants.length}/${t.maxSlots})`)
        .setEmoji("🥊")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(closed || t.participants.length >= t.maxSlots),
      new ButtonBuilder()
        .setCustomId(`tourn:fill:${t.id}`)
        .setLabel("Compléter IA DBZ")
        .setEmoji("🤖")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(closed || t.participants.length >= t.maxSlots),
      new ButtonBuilder()
        .setCustomId(`tourn:start:${t.id}`)
        .setLabel("Lancer le Tournoi")
        .setEmoji("🔥")
        .setStyle(ButtonStyle.Success)
        .setDisabled(closed || t.participants.length < 2),
      new ButtonBuilder()
        .setCustomId(`tourn:cancel:${t.id}`)
        .setLabel("Annuler")
        .setEmoji("✖️")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(closed),
    );

    const components: Array<
      ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<StringSelectMenuBuilder>
    > = [row];
    if (!closed && t.participants.length >= 1) {
      const betMenu = new StringSelectMenuBuilder()
        .setCustomId(`tourn:betpick:${t.id}`)
        .setPlaceholder(`🎟️ Parier ${TOURNAMENT_BET_AMOUNT} Ƶ sur un combattant (gain ×2)...`)
        .addOptions(
          t.participants.slice(0, 25).map((p, i) => ({
            label: `#${i + 1} ${p.name.slice(0, 80)}`,
            description: `Miser ${TOURNAMENT_BET_AMOUNT} Ƶ sur sa victoire au Budokai (gain ${TOURNAMENT_BET_AMOUNT * 2} Ƶ)`,
            value: p.id,
          })),
        );
      components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(betMenu));
    }

    return { attachments: [], embeds: [embed], files: file ? [file] : [], components };
  }

  @SelectMenuComponent({ id: /^tourn:betpick:[a-z0-9-]+$/ })
  async onTournamentBetPick(interaction: StringSelectMenuInteraction) {
    const id = interaction.customId.slice("tourn:betpick:".length);
    const t = this.findTournamentById(id);
    if (!t || t.finished || t.started || t.cancelled) {
      await interaction.reply({
        content: "Les paris sont fermés pour ce tournoi.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (t.bets[interaction.user.id]) {
      await interaction.reply({
        content: "Tu as déjà placé un pari sur ce tournoi !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const pickId = interaction.values[0];
    const pick = t.participants.find((p) => p.id === pickId);
    if (!pick) {
      await interaction.reply({
        content: "Combattant introuvable.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const paid = await this.eco
      .removeZeni(interaction.user.id, TOURNAMENT_BET_AMOUNT)
      .catch(() => false);
    if (!paid) {
      await interaction.editReply({
        content: `Il te faut au moins **${formatZeni(TOURNAMENT_BET_AMOUNT, "fr")}** pour parier.`,
      });
      return;
    }
    t.bets[interaction.user.id] = {
      bettorId: interaction.user.id,
      pickId: pick.id,
      amount: TOURNAMENT_BET_AMOUNT,
    };
    await interaction.editReply({
      content: `🎟️ Pari de **${formatZeni(TOURNAMENT_BET_AMOUNT, "fr")}** verrouillé sur **${pick.name}** ! (Gain **${formatZeni(TOURNAMENT_BET_AMOUNT * 2, "fr")}** s'il remporte le Tenkaichi Budokai !)`,
    });
    // Refresh the public tournament card so the live bet count updates.
    if (interaction.message?.editable) {
      const refreshed = await this.buildTournamentPayload(t).catch(() => null);
      if (refreshed) await interaction.message.edit(refreshed).catch(() => {});
    }
  }

  @ButtonComponent({ id: /^tourn:(join|fill|bet|start|cancel):[a-z0-9-]+$/ })
  async onTournamentAction(interaction: ButtonInteraction) {
    const [, act, id] = interaction.customId.split(":");
    const t = id ? this.findTournamentById(id) : undefined;
    if (!t || t.finished || t.cancelled) {
      await interaction.reply({
        content: "Ce tournoi est terminé.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (t.started) {
      await interaction.reply({
        content: "Ce tournoi est déjà en cours de résolution !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (act === "join") {
      if (t.participants.some((p) => p.id === interaction.user.id)) {
        await interaction.reply({
          content: "Tu es déjà inscrit sur le tatami !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (t.participants.length >= t.maxSlots) {
        await interaction.reply({
          content: "Le tournoi est complet !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.deferUpdate();
      const u = await this.levels.getUser(interaction.user.id).catch(() => undefined);
      t.participants.push({
        id: interaction.user.id,
        name: interaction.user.displayName ?? interaction.user.username,
        race: (u?.race as RaceId | null) ?? null,
      });
      await interaction.editReply(await this.buildTournamentPayload(t));
      return;
    }

    if (act === "fill") {
      if (!isHostOrAdmin(interaction, t.hostId)) {
        await interaction.reply({
          content:
            "Seul l'hôte du tournoi ou un administrateur peut compléter le tableau avec l'IA.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (t.participants.length >= t.maxSlots) {
        await interaction.reply({
          content: "Le tournoi est déjà complet !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.deferUpdate();
      const existingIds = new Set(t.participants.map((p) => p.id));
      for (const ai of AI_ROSTER) {
        if (t.participants.length >= t.maxSlots) break;
        if (!existingIds.has(ai.id)) {
          t.participants.push({ ...ai });
          existingIds.add(ai.id);
        }
      }
      await interaction.editReply(await this.buildTournamentPayload(t));
      return;
    }

    if (act === "cancel") {
      if (!isHostOrAdmin(interaction, t.hostId)) {
        await interaction.reply({
          content: "Seul l'hôte du tournoi ou un administrateur peut annuler ce tournoi.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.deferUpdate();
      t.cancelled = true;
      await Promise.all(
        Object.values(t.bets).map((bet) =>
          this.eco
            .creditZeni(bet.bettorId, bet.amount, {
              kind: "stake",
              source: "game",
              propagateFusion: false,
            })
            .catch(() => {}),
        ),
      );
      await interaction.editReply(await this.buildTournamentPayload(t));
      return;
    }

    if (act === "bet") {
      if (t.bets[interaction.user.id]) {
        await interaction.reply({
          content: "Tu as déjà parié sur ce tournoi !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const paid = await this.eco
        .removeZeni(interaction.user.id, TOURNAMENT_BET_AMOUNT)
        .catch(() => false);
      if (!paid) {
        await interaction.editReply({
          content: `Il te faut au moins **${formatZeni(TOURNAMENT_BET_AMOUNT, "fr")}** pour parier.`,
        });
        return;
      }
      const pick = t.participants[randomInt(0, t.participants.length - 1)]!;
      t.bets[interaction.user.id] = {
        bettorId: interaction.user.id,
        pickId: pick.id,
        amount: TOURNAMENT_BET_AMOUNT,
      };
      await interaction.editReply({
        content: `🎟️ Pari de **${formatZeni(TOURNAMENT_BET_AMOUNT, "fr")}** placé sur **${pick.name}** ! (Gain **×2** s'il remporte le Budokai !)`,
      });
      return;
    }

    if (act === "start") {
      if (t.participants.length < 2) {
        await interaction.reply({
          content:
            "Il faut au moins 2 combattants ! Clique sur **Compléter IA DBZ** si tu joues seul.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (t.participants.length < t.maxSlots && !isHostOrAdmin(interaction, t.hostId)) {
        await interaction.reply({
          content: "Seul l'hôte (ou un admin) peut lancer le tournoi avant qu'il ne soit complet.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      // Acknowledge immediately BEFORE simulating + settling DB/API rewards!
      t.started = true;
      await interaction.deferUpdate();

      let pool = [...t.participants];
      let round = 1;
      while (pool.length > 1) {
        const nextRound: typeof pool = [];
        for (let i = 0; i < pool.length; i += 2) {
          const a = pool[i]!;
          const b = pool[i + 1];
          if (!b) {
            nextRound.push(a);
            continue;
          }
          const fa = createBudokaiFighter({ id: a.id, name: a.name, race: a.race, isBot: a.isAi });
          const fb = createBudokaiFighter({ id: b.id, name: b.name, race: b.race, isBot: b.isAi });
          let winnerId: string | null = null;
          for (let turn = 0; turn < 15 && !winnerId; turn++) {
            const res = resolveBudokaiTurn(fa, chooseAiMove(fa), fb, chooseAiMove(fb));
            if (res.finished) winnerId = res.winnerId ?? (fa.hp >= fb.hp ? fa.id : fb.id);
          }
          if (!winnerId) winnerId = fa.hp >= fb.hp ? fa.id : fb.id;
          const finalWinner = winnerId === b.id ? b : a;
          nextRound.push(finalWinner);
          t.matches.push({
            round,
            fighterA: { id: a.id, name: a.name },
            fighterB: { id: b.id, name: b.name },
            winnerId: finalWinner.id,
            summary: `${finalWinner.name} l'emporte !`,
          });
        }
        pool = nextRound;
        round++;
      }

      t.champion = pool[0] ? { id: pool[0].id, name: pool[0].name, isAi: pool[0].isAi } : null;
      t.finished = true;

      if (t.champion) {
        const settlements: Promise<unknown>[] = [];
        if (!t.champion.isAi) {
          settlements.push(
            this.eco
              .creditZeni(t.champion.id, 1_500, {
                kind: "game",
                source: "game",
                propagateFusion: false,
              })
              .catch(() => {}),
            this.gameRewards
              .grantGameXp({
                userId: t.champion.id,
                outcome: "win",
                game: "budokai_tournament",
              })
              .catch(() => {}),
          );
        }
        // Grant participation XP to all human fighters
        for (const p of t.participants) {
          if (!p.isAi && p.id !== t.champion.id) {
            settlements.push(
              this.gameRewards
                .grantGameXp({ userId: p.id, outcome: "play", game: "budokai_tournament" })
                .catch(() => {}),
            );
          }
        }
        for (const bet of Object.values(t.bets)) {
          if (bet.pickId === t.champion.id) {
            settlements.push(
              this.eco
                .creditZeni(bet.bettorId, bet.amount * 2, {
                  kind: "stake",
                  source: "game",
                  propagateFusion: false,
                })
                .catch(() => {}),
            );
          }
        }
        await Promise.all(settlements);
      }

      await interaction.editReply(await this.buildTournamentPayload(t));
    }
  }
}
