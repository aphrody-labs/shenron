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
  StringSelectMenuBuilder,
  type ButtonInteraction,
  type CommandInteraction,
  type StringSelectMenuInteraction,
  type User,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { userTransformer } from "~/lib/slash-user";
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

interface ActiveDuelSession {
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

interface ActiveTournament {
  id: string;
  hostId: string;
  maxSlots: number;
  participants: Array<{ id: string; name: string; race: RaceId | null }>;
  bets: Record<string, { bettorId: string; pickId: string; amount: number }>;
  started: boolean;
  finished: boolean;
  matches: BudokaiMatch[];
  champion: { id: string; name: string } | null;
}

const activeDuels = new Map<string, ActiveDuelSession>();
let activeTournament: ActiveTournament | null = null;
const MAX_DUEL_STAKE = 5_000;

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
    const buf = await renderRaceWarCard(state);
    const file = new AttachmentBuilder(buf, { name: `racewar-${state.weekKey}.png` });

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
      .setImage(`attachment://racewar-${state.weekKey}.png`)
      .setFooter({ text: "Choisis ta race via /race · dragonballfr.com" });

    await interaction.editReply({ embeds: [embed], files: [file] });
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
    )
    @SlashOption({
      name: "action",
      nameLocalizations: { fr: "action" },
      description: "Combattre ou voir le classement ELO",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    action: "fight" | "ranking" | undefined,
    interaction: CommandInteraction,
  ) {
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
    if (wager > 0 && opponent) {
      const [balA, balB] = await Promise.all([
        this.levels.getUser(interaction.user.id),
        this.levels.getUser(opponent.id),
      ]);
      if ((balA?.zeni ?? 0) < wager || (balB?.zeni ?? 0) < wager) {
        await interaction.editReply({
          content: `Les deux combattants doivent posséder au moins **${formatZeni(wager, "fr")}** pour miser cette somme.`,
        });
        return;
      }
    }

    const userA = await this.levels.getUser(interaction.user.id);
    const userB = opponent ? await this.levels.getUser(opponent.id) : null;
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
      this.levels.getUser(interaction.user.id),
      this.levels.getUser(opponent.id),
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

    const buf = await renderBudokaiDuelCard({
      mode: s.mode,
      turn: s.turn,
      stake: s.stake,
      fighterA: s.fighterA,
      fighterB: s.fighterB,
      lastLine: s.log.at(-1) ?? "Le combat commence !",
      finished: s.finished,
    });
    const file = new AttachmentBuilder(buf, { name: `duel-${s.id}-t${s.turn}.png` });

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
      .setImage(`attachment://${file.name}`)
      .setFooter({
        text: "Garde bloque Frappe · Vague brise Garde · Ultime à 100 % Ki",
      });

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
    return { embeds: [embed], files: [file], components: rows };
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

    if (move === "senzu") {
      const count = await this.rewardsProg.getSenzuCount(interaction.user.id);
      if (count <= 0) {
        await interaction.reply({
          content: "Tu n'as aucun Haricot Senzu en réserve (`/daily`) !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await this.rewardsProg.addSenzu(interaction.user.id, -1);
    }

    if (isA) s.moveA = move;
    else s.moveB = move;

    if (s.fighterB.isBot && s.moveA) {
      s.moveB = chooseAiMove(s.fighterB);
    }

    if (!s.moveA || !s.moveB) {
      await interaction.reply({
        content: "✅ Coup verrouillé ! En attente de l'adversaire…",
        flags: MessageFlags.Ephemeral,
      });
      return;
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

    await interaction.deferUpdate();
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
      const elo = await this.raceWar.recordDuelResult(
        { id: winUsers[0], name: winFighter.name },
        { id: loseUsers[0], name: loseFighter.name },
      );
      s.log.push(
        `🏆 **${winFighter.name}** remporte le duel ! (+**${elo.delta} ELO** → **${elo.winnerElo}**)`,
      );
    } else {
      s.log.push(`🏆 **${winFighter.name}** remporte la victoire !`);
    }

    for (const uid of winUsers) {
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
      const u = await this.levels.getUser(uid);
      await this.raceWar.addRacePoints(u?.race as RaceId | null, uid, 40).catch(() => {});
    }
    for (const uid of loseUsers) {
      await this.gameRewards
        .grantGameXp({ userId: uid, outcome: "play", game: "budokai_duel" })
        .catch(() => {});
    }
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

    if (
      !activeTournament ||
      activeTournament.finished ||
      action === "open4" ||
      action === "open8"
    ) {
      if (action === "view" && (!activeTournament || activeTournament.finished)) {
        await interaction.editReply({
          content:
            "Aucun Tenkaichi Budokai en cours ! Utilise `/tournoi action:open4` ou `open8` pour ouvrir les inscriptions.",
        });
        return;
      }
      const maxSlots = action === "open4" ? 4 : 8;
      const hostUser = await this.levels.getUser(interaction.user.id);
      activeTournament = {
        id: `tourn-${Date.now().toString(36)}`,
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
        matches: [],
        champion: null,
      };
    }

    await interaction.editReply(await this.buildTournamentPayload(activeTournament));
  }

  private async buildTournamentPayload(t: ActiveTournament) {
    const buf = await renderTournamentBracketCard({
      title: `Tenkaichi Budokai (${t.maxSlots} combattants)`,
      participants: t.participants,
      matches: t.matches,
      championName: t.champion?.name ?? null,
    });
    const file = new AttachmentBuilder(buf, { name: `budokai-${t.id}.png` });

    const embed = new EmbedBuilder()
      .setColor(t.finished ? SHENRON_THEME.gold : SHENRON_THEME.orange)
      .setTitle(`🏟️ TENKAICHI BUDOKAI (${t.participants.length}/${t.maxSlots})`)
      .setDescription(
        t.finished
          ? `👑 **Vainqueur : <@${t.champion?.id}>** (+**${formatZeni(1_500, "fr")}** + Gloire du Budokai !)\n` +
              `Les parieurs gagnants ont reçu **×2 leur mise** !`
          : [
              `Inscrits : **${t.participants.map((p) => p.name).join(" · ")}**`,
              `Paris spectateurs : **${Object.keys(t.bets).length}** pari(s) placé(s) (200 Ƶ chacun).`,
              "Clique sur **Rejoindre** pour entrer sur le tatami, **Parier** sur le favori, ou **Lancer** dès 2+ inscrits !",
            ].join("\n"),
      )
      .setImage(`attachment://budokai-${t.id}.png`);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`tourn:join:${t.id}`)
        .setLabel(`Rejoindre (${t.participants.length}/${t.maxSlots})`)
        .setEmoji("🥊")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(t.finished || t.started || t.participants.length >= t.maxSlots),
      new ButtonBuilder()
        .setCustomId(`tourn:start:${t.id}`)
        .setLabel("Lancer le Tournoi")
        .setEmoji("🔥")
        .setStyle(ButtonStyle.Success)
        .setDisabled(t.finished || t.started || t.participants.length < 2),
    );

    const components: Array<
      ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<StringSelectMenuBuilder>
    > = [row];
    if (!t.finished && !t.started && t.participants.length >= 1) {
      const betMenu = new StringSelectMenuBuilder()
        .setCustomId(`tourn:betpick:${t.id}`)
        .setPlaceholder("🎟️ Parier 250 Ƶ sur un combattant (gain ×2)...")
        .addOptions(
          t.participants.slice(0, 25).map((p, i) => ({
            label: `#${i + 1} ${p.name.slice(0, 80)}`,
            description: "Miser 250 Ƶ sur sa victoire au Budokai (gain 500 Ƶ)",
            value: p.id,
          })),
        );
      components.push(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(betMenu));
    }

    return { embeds: [embed], files: [file], components };
  }

  @SelectMenuComponent({ id: /^tourn:betpick:[a-z0-9-]+$/ })
  async onTournamentBetPick(interaction: StringSelectMenuInteraction) {
    const id = interaction.customId.slice("tourn:betpick:".length);
    if (
      !activeTournament ||
      activeTournament.id !== id ||
      activeTournament.finished ||
      activeTournament.started
    ) {
      await interaction.reply({
        content: "Les paris sont fermés pour ce tournoi.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (activeTournament.bets[interaction.user.id]) {
      await interaction.reply({
        content: "Tu as déjà placé un pari sur ce tournoi !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const pickId = interaction.values[0];
    const pick = activeTournament.participants.find((p) => p.id === pickId);
    if (!pick) {
      await interaction.reply({
        content: "Combattant introuvable.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const paid = await this.eco.removeZeni(interaction.user.id, 250);
    if (!paid) {
      await interaction.reply({
        content: "Il te faut au moins **250 Ƶ** pour parier.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    activeTournament.bets[interaction.user.id] = {
      bettorId: interaction.user.id,
      pickId: pick.id,
      amount: 250,
    };
    await interaction.reply({
      content: `🎟️ Pari de **250 Ƶ** verrouillé sur **${pick.name}** ! (Gain **500 Ƶ** s'il remporte le Tenkaichi Budokai !)`,
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: /^tourn:(join|bet|start):[a-z0-9-]+$/ })
  async onTournamentAction(interaction: ButtonInteraction) {
    const [, act, id] = interaction.customId.split(":");
    if (!activeTournament || activeTournament.id !== id || activeTournament.finished) {
      await interaction.reply({
        content: "Ce tournoi est terminé.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (act === "join") {
      if (activeTournament.participants.some((p) => p.id === interaction.user.id)) {
        await interaction.reply({
          content: "Tu es déjà inscrit sur le tatami !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      if (activeTournament.participants.length >= activeTournament.maxSlots) {
        await interaction.reply({
          content: "Le tournoi est complet !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      const u = await this.levels.getUser(interaction.user.id);
      activeTournament.participants.push({
        id: interaction.user.id,
        name: interaction.user.displayName ?? interaction.user.username,
        race: (u?.race as RaceId | null) ?? null,
      });
      await interaction.deferUpdate();
      await interaction.editReply(await this.buildTournamentPayload(activeTournament));
      return;
    }

    if (act === "bet") {
      if (activeTournament.bets[interaction.user.id]) {
        await interaction.reply({
          content: "Tu as déjà parié sur ce tournoi !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      const u = await this.levels.getUser(interaction.user.id);
      if ((u?.zeni ?? 0) < 200) {
        await interaction.reply({
          content: "Il te faut au moins **200 Ƶ** pour parier.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      const pick =
        activeTournament.participants[randomInt(0, activeTournament.participants.length - 1)]!;
      await this.eco.removeZeni(interaction.user.id, 200).catch(() => false);
      activeTournament.bets[interaction.user.id] = {
        bettorId: interaction.user.id,
        pickId: pick.id,
        amount: 200,
      };
      await interaction.reply({
        content: `🎟️ Pari de **200 Ƶ** placé sur **${pick.name}** ! (Gain **×2** s'il remporte le Budokai !)`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (act === "start") {
      if (activeTournament.participants.length < 2) {
        await interaction.reply({
          content: "Il faut au moins 2 combattants !",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      activeTournament.started = true;
      let pool = [...activeTournament.participants];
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
          const fa = createBudokaiFighter({ id: a.id, name: a.name, race: a.race });
          const fb = createBudokaiFighter({ id: b.id, name: b.name, race: b.race });
          let winnerId: string | null = null;
          for (let t = 0; t < 15 && !winnerId; t++) {
            const res = resolveBudokaiTurn(fa, chooseAiMove(fa), fb, chooseAiMove(fb));
            if (res.finished) winnerId = res.winnerId ?? (fa.hp >= fb.hp ? fa.id : fb.id);
          }
          const finalWinner = winnerId === b.id ? b : a;
          nextRound.push(finalWinner);
          activeTournament.matches.push({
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

      activeTournament.champion = pool[0] ? { id: pool[0].id, name: pool[0].name } : null;
      activeTournament.finished = true;

      if (activeTournament.champion) {
        await this.eco
          .creditZeni(activeTournament.champion.id, 1_500, {
            kind: "game",
            source: "game",
            propagateFusion: false,
          })
          .catch(() => {});
        await this.gameRewards
          .grantGameXp({
            userId: activeTournament.champion.id,
            outcome: "win",
            game: "budokai_tournament",
          })
          .catch(() => {});
        for (const bet of Object.values(activeTournament.bets)) {
          if (bet.pickId === activeTournament.champion.id) {
            await this.eco
              .creditZeni(bet.bettorId, bet.amount * 2, {
                kind: "stake",
                source: "game",
                propagateFusion: false,
              })
              .catch(() => {});
          }
        }
      }

      await interaction.deferUpdate();
      await interaction.editReply(await this.buildTournamentPayload(activeTournament));
    }
  }
}
