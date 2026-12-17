// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash, SlashOption } from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type AutocompleteInteraction,
  type ButtonInteraction,
  type CommandInteraction,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { BackendClient } from "~/lib/backend-client";
import { EconomyService } from "~/services/EconomyService";
import { GameRewardService } from "~/services/GameRewardService";
import { SettingsService } from "~/services/SettingsService";
import { CommunityEventsService } from "~/services/CommunityEventsService";
import { LevelService } from "~/services/LevelService";
import { RaceWarService } from "~/services/RaceWarService";
import type { RaceId } from "@aphrody/shenron-config/races";
import {
  CANON_QUIZ_BANK,
  DBDLE_ROSTER,
  FALLBACK_EPISODE_FRAMES,
  TECHNIQUE_QUIZ_BANK,
  dailyCharacterForDate,
  evaluateDbdleGuess,
  findDbdleCharacter,
  renderMysteryFrameCard,
  type EpisodeFrameClue,
} from "~/lib/db-corpus-games";
import { todayDateKey } from "~/lib/daily-rewards";
import { SHENRON_THEME } from "~/lib/embeds";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { randomInt } from "~/lib/xp";

interface DbdleUserState {
  dateKey: string;
  guesses: string[];
  won: boolean;
  finished: boolean;
  streak: number;
  bestStreak: number;
}

interface ActiveTechSession {
  id: string;
  userId: string;
  correctIndex: number;
  correctName: string;
  userLabel: string;
  source: string;
  streak: number;
  answered: boolean;
}

interface ActiveEpisodeSession {
  id: string;
  userId: string;
  clue: EpisodeFrameClue;
  stage: 1 | 2 | 3;
  correctIndex: number;
  answered: boolean;
}

interface ActiveCanonSession {
  id: string;
  userId: string;
  statementIndex: number;
  streak: number;
  answered: boolean;
}

const techSessions = new Map<string, ActiveTechSession>();
const episodeSessions = new Map<string, ActiveEpisodeSession>();
const canonSessions = new Map<string, ActiveCanonSession>();

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class DragonBallCorpusGames {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(EconomyService) private eco: EconomyService,
    @inject(GameRewardService) private gameRewards: GameRewardService,
    @inject(SettingsService) private settings: SettingsService,
    @inject(CommunityEventsService) private events: CommunityEventsService,
    @inject(LevelService) private levels: LevelService,
    @inject(RaceWarService) private raceWar: RaceWarService,
  ) {}

  private async awardRacePts(userId: string, points: number) {
    const u = await this.levels.getUser(userId).catch(() => null);
    if (u?.race) {
      await this.raceWar.addRacePoints(u.race as RaceId, userId, points).catch(() => {});
    }
  }

  private async recordLeaderboardBest(
    key: "engage.dbdle.leaderboard" | "engage.canon_quiz.leaderboard",
    userId: string,
    score: number,
  ) {
    const raw = await this.settings.getRaw(key);
    const lb: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    if (score > (lb[userId] ?? 0)) {
      lb[userId] = score;
      await this.settings.set(key, JSON.stringify(lb));
    }
  }

  // ─── 1. /dbdle (FR: /devine-perso) — DragonBalldle Quotidien ─────────────

  @Slash({
    name: "dbdle",
    nameLocalizations: { fr: "devine-perso" },
    description: "DragonBalldle quotidien : devine le personnage mystère du jour en 6 essais",
  })
  async dbdle(
    @SlashOption({
      name: "character",
      nameLocalizations: { fr: "personnage" },
      description: "Nom d'un personnage Dragon Ball à tenter",
      type: ApplicationCommandOptionType.String,
      required: false,
      autocomplete: (interaction: AutocompleteInteraction) => {
        const focused = interaction.options.getFocused().toLowerCase().trim();
        const matches = DBDLE_ROSTER.filter(
          (c) =>
            c.name.toLowerCase().includes(focused) ||
            (c.aliases ?? []).some((a) => a.toLowerCase().includes(focused)),
        )
          .slice(0, 25)
          .map((c) => ({ name: `${c.name} (${c.race} · ${c.firstSaga})`, value: c.name }));
        void interaction.respond(matches).catch(() => {});
      },
    })
    guessInput: string | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();
    const dateKey = todayDateKey();
    const target = dailyCharacterForDate(dateKey);
    const kvKey = `engage.dbdle.${interaction.user.id}`;
    const raw = await this.settings.getRaw(kvKey);
    let state: DbdleUserState = {
      dateKey,
      guesses: [],
      won: false,
      finished: false,
      streak: 0,
      bestStreak: 0,
    };
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DbdleUserState;
        if (parsed.dateKey === dateKey) {
          state = parsed;
        } else {
          state.streak = parsed.won ? parsed.streak : 0;
          state.bestStreak = parsed.bestStreak ?? 0;
        }
      } catch {}
    }

    let notice = "";
    if (guessInput && !state.finished) {
      const char = findDbdleCharacter(guessInput);
      if (!char) {
        notice = `⚠️ Personnage **« ${guessInput} »** introuvable dans le roster DragonBalldle. Utilise l'autocomplétion !`;
      } else if (state.guesses.includes(char.id)) {
        notice = `⚠️ Tu as déjà tenté **${char.name}** aujourd'hui !`;
      } else {
        state.guesses.push(char.id);
        if (char.id === target.id) {
          state.won = true;
          state.finished = true;
          state.streak += 1;
          state.bestStreak = Math.max(state.bestStreak, state.streak);
          const rewardZeni = Math.max(250, 750 - (state.guesses.length - 1) * 80);
          await this.eco
            .creditZeni(interaction.user.id, rewardZeni, {
              kind: "game",
              source: "game",
              propagateFusion: false,
            })
            .catch(() => {});
          await this.gameRewards
            .grantGameXp({ userId: interaction.user.id, outcome: "win", game: "dbdle" })
            .catch(() => {});
          await this.events
            .recordWeeklyProgress("gamesWon", 1, interaction.user.id)
            .catch(() => {});
          await this.awardRacePts(interaction.user.id, 30);
          await this.recordLeaderboardBest(
            "engage.dbdle.leaderboard",
            interaction.user.id,
            state.bestStreak,
          );
          notice = `🎉 **BRAVO !** C'était bien **${target.name}** en **${state.guesses.length}/6** essais ! (+**${formatZeni(rewardZeni, "fr")}** + XP · Série : **${state.streak} j**)`;
        } else if (state.guesses.length >= 6) {
          state.finished = true;
          state.streak = 0;
          await this.gameRewards
            .grantGameXp({ userId: interaction.user.id, outcome: "play", game: "dbdle" })
            .catch(() => {});
          notice = `💀 **Épuisé (6/6) !** Le personnage mystère du jour était **${target.name}** (${target.race} · ${target.firstSaga}). Reviens demain !`;
        }
        await this.settings.set(kvKey, JSON.stringify(state));
      }
    }

    const rows = state.guesses
      .map((id) => DBDLE_ROSTER.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .map((c) => evaluateDbdleGuess(c, target));

    const board =
      rows.length === 0
        ? "*Aucune tentative aujourd'hui — lance `/devine-perso personnage:<nom>` pour commencer !*\nIndices évalués : **Race · Saga · Alignement · Planète · Transfo · Canon**"
        : rows
            .map(
              (r, i) =>
                `**${i + 1}. ${r.guess.name}**\n` +
                `${r.cells.race} ${r.guess.race} · ${r.cells.saga} ${r.guess.firstSaga} · ${r.cells.alignment} ${r.guess.alignment} · ${r.cells.planet} ${r.guess.planet} · ${r.cells.transforms} Transfo · ${r.cells.canon} ${r.guess.canon}`,
            )
            .join("\n");

    const shareGrid =
      state.finished && rows.length > 0
        ? "\n\n**Grille partageable :**\n" +
          rows
            .map(
              (r) =>
                `${r.cells.race}${r.cells.saga}${r.cells.alignment}${r.cells.planet}${r.cells.transforms}${r.cells.canon}`,
            )
            .join("\n")
        : "";

    const embed = new EmbedBuilder()
      .setColor(state.won ? SHENRON_THEME.gold : SHENRON_THEME.orange)
      .setTitle(`🐉 DRAGONBALLDLE · ${dateKey} (${state.guesses.length}/6)`)
      .setDescription(`${notice ? `${notice}\n\n` : ""}${board}${shareGrid}`)
      .setFooter({
        text: `🟩 Exact · 🟨 Proche · ⬆️ Saga plus récente · ⬇️ Saga plus ancienne · Série : ${state.streak} (record ${state.bestStreak})`,
      });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`dbdle:hint:${dateKey}:${interaction.user.id}`)
        .setLabel(
          state.guesses.length >= 3
            ? "Indice du jour (débloqué !)"
            : `Indice (après 3 essais · ${state.guesses.length}/3)`,
        )
        .setEmoji("💡")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(state.finished || state.guesses.length < 3),
      new ButtonBuilder()
        .setCustomId("dbdle:top")
        .setLabel("Top DragonBalldle")
        .setEmoji("🏆")
        .setStyle(ButtonStyle.Primary),
    );

    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  @ButtonComponent({ id: /^dbdle:hint:\d{4}-\d{2}-\d{2}:\d+$/ })
  async onDbdleHint(interaction: ButtonInteraction) {
    const [, , dateKey, ownerId] = interaction.customId.split(":");
    if (ownerId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/devine-perso` pour jouer ta propre grille !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const target = dailyCharacterForDate(dateKey ?? todayDateKey());
    await interaction.reply({
      content: `💡 **Indice du jour :** Le nom commence par **« ${target.name[0]?.toUpperCase()} »** (${target.name.length} caractères), alignement **${target.alignment}**, apparu dans **${target.firstSaga}** !`,
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: "dbdle:top" })
  async onDbdleTop(interaction: ButtonInteraction) {
    const raw = await this.settings.getRaw("engage.dbdle.leaderboard");
    const lb: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const top = Object.entries(lb)
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, 10);
    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.gold)
      .setTitle("🏆 TOP DRAGONBALLDLE (MEILLEURES SÉRIES)")
      .setDescription(
        top.length === 0
          ? "*Personne n'a encore résolu le DragonBalldle du jour !*"
          : top
              .map(([uid, s], i) => `**#${i + 1}** <@${uid}> — **${s} jour(s) consécutif(s)**`)
              .join("\n"),
      );
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }

  // ─── 2. /guess-episode (FR: /devine-episode) — Frame HD R2 progressive ───

  @Slash({
    name: "guess-episode",
    nameLocalizations: { fr: "devine-episode" },
    description: "Deviner l'épisode ou la scène Dragon Ball à partir d'une vraie frame HD",
  })
  async guessEpisode(interaction: CommandInteraction) {
    await interaction.deferReply();

    let clue: EpisodeFrameClue =
      FALLBACK_EPISODE_FRAMES[randomInt(0, FALLBACK_EPISODE_FRAMES.length - 1)]!;

    try {
      const res = await this.backend.gallery.search({ kind: "image", limit: 24 });
      const usable = res.items.filter(
        (it) =>
          it.thumbnailUrl &&
          /^https?:\/\//i.test(it.thumbnailUrl) &&
          !/\.svg(\?|$)/i.test(it.thumbnailUrl) &&
          it.title.trim().length > 2,
      );
      if (usable.length >= 4) {
        const picked = shuffle(usable).slice(0, 4);
        const answerItem = picked[0]!;
        const formatChoice = (it: (typeof picked)[number]) =>
          `${it.series ? `${it.series} — ` : ""}${it.title}`.slice(0, 75);
        clue = {
          id: answerItem.entityId || `ep-${Date.now()}`,
          imageUrl: answerItem.thumbnailUrl!,
          answer: formatChoice(answerItem),
          series: answerItem.series || "Dragon Ball",
          choices: shuffle(picked.map(formatChoice)),
        };
      }
    } catch {}

    const choices = shuffle(clue.choices);
    const correctIndex = Math.max(0, choices.indexOf(clue.answer));
    const session: ActiveEpisodeSession = {
      id: `ep-${Date.now().toString(36)}-${randomInt(10, 99)}`,
      userId: interaction.user.id,
      clue: { ...clue, choices },
      stage: 1,
      correctIndex,
      answered: false,
    };
    episodeSessions.set(session.id, session);
    setTimeout(() => episodeSessions.delete(session.id), 180_000);

    const payload = await this.renderEpisodePayload(session);
    await interaction.editReply(payload);
  }

  private async renderEpisodePayload(session: ActiveEpisodeSession) {
    const buf = await renderMysteryFrameCard(
      session.clue.imageUrl,
      session.stage,
      session.stage >= 2 ? session.clue.series : undefined,
    );
    const file = new AttachmentBuilder(buf, { name: `mystery-${session.id}.png` });
    const labels = ["A", "B", "C", "D"];
    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.orange)
      .setTitle("🎬 DEVINE L'ÉPISODE / LA SCÈNE !")
      .setDescription(
        [
          `Observe cette capture HD et identifie la bonne scène *(Indice ${session.stage}/3 — plus vite tu trouves, plus le gain en Zénis est élevé !)* :`,
          "",
          ...session.clue.choices.map((c, i) => `**${labels[i]}.** ${c}`),
        ].join("\n"),
      )
      .setImage(`attachment://mystery-${session.id}.png`)
      .setFooter({
        text: `Gain potentiel : ${session.stage === 1 ? "450 Ƶ" : session.stage === 2 ? "300 Ƶ" : "180 Ƶ"} + XP`,
      });

    const rowAnswers = new ActionRowBuilder<ButtonBuilder>().addComponents(
      session.clue.choices.map((_, i) =>
        new ButtonBuilder()
          .setCustomId(`epquiz:ans:${session.id}:${i}`)
          .setLabel(`Réponse ${labels[i]}`)
          .setStyle(ButtonStyle.Primary)
          .setDisabled(session.answered),
      ),
    );
    const rowHint = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`epquiz:hint:${session.id}`)
        .setLabel(
          session.stage < 3
            ? `Élargir l'image (Indice ${session.stage + 1}/3)`
            : "Image complète affichée",
        )
        .setEmoji("🔎")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(session.answered || session.stage >= 3),
    );

    return { attachments: [], embeds: [embed], files: [file], components: [rowAnswers, rowHint] };
  }

  @ButtonComponent({ id: /^epquiz:hint:[a-z0-9-]+$/ })
  async onEpisodeHint(interaction: ButtonInteraction) {
    const id = interaction.customId.slice("epquiz:hint:".length);
    const session = episodeSessions.get(id);
    if (!session || session.answered) {
      await interaction.reply({
        content: "Cette manche est terminée.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (session.userId !== interaction.user.id) {
      await interaction.reply({
        content: "Seul le joueur ayant lancé la partie peut révéler l'indice suivant !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (session.stage < 3) session.stage = (session.stage + 1) as 1 | 2 | 3;
    await interaction.deferUpdate();
    const payload = await this.renderEpisodePayload(session);
    await interaction.editReply(payload);
  }

  @ButtonComponent({ id: /^epquiz:ans:[a-z0-9-]+:[0-3]$/ })
  async onEpisodeAnswer(interaction: ButtonInteraction) {
    const [, , id, idxRaw] = interaction.customId.split(":");
    const session = episodeSessions.get(id ?? "");
    if (!session || session.answered) {
      await interaction.reply({
        content: "Manche expirée ou déjà répondue.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (session.userId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/devine-episode` pour jouer ta propre manche !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    session.answered = true;
    await interaction.deferUpdate();
    const chosen = Number.parseInt(idxRaw ?? "0", 10);
    const won = chosen === session.correctIndex;
    const rewardZeni = won ? (session.stage === 1 ? 450 : session.stage === 2 ? 300 : 180) : 0;

    if (won) {
      await Promise.all([
        this.eco
          .creditZeni(interaction.user.id, rewardZeni, {
            kind: "game",
            source: "game",
            propagateFusion: false,
          })
          .catch(() => {}),
        this.gameRewards
          .grantGameXp({ userId: interaction.user.id, outcome: "win", game: "guess_episode" })
          .catch(() => {}),
        this.events.recordWeeklyProgress("gamesWon", 1, interaction.user.id).catch(() => {}),
        this.awardRacePts(interaction.user.id, 25),
      ]);
    } else {
      await this.gameRewards
        .grantGameXp({ userId: interaction.user.id, outcome: "play", game: "guess_episode" })
        .catch(() => {});
    }

    session.stage = 3;
    const buf = await renderMysteryFrameCard(session.clue.imageUrl, 3, session.clue.series);
    const file = new AttachmentBuilder(buf, { name: `reveal-${session.id}.png` });
    const embed = new EmbedBuilder()
      .setColor(won ? SHENRON_THEME.kiGreen : SHENRON_THEME.majinRed)
      .setTitle(won ? "✅ BONNE RÉPONSE !" : "❌ RATÉ !")
      .setDescription(
        [
          `Réponse exacte : **${session.clue.answer}**`,
          won
            ? `🎁 Gain : +**${formatZeni(rewardZeni, "fr")}** + XP équilibrée !`
            : "Retente ta chance avec `/devine-episode` !",
        ].join("\n"),
      )
      .setImage(`attachment://reveal-${session.id}.png`);
    const nextRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`epquiz:next:${interaction.user.id}`)
        .setLabel("Frame suivante")
        .setEmoji("🎬")
        .setStyle(ButtonStyle.Primary),
    );
    await interaction.editReply({
      attachments: [],
      embeds: [embed],
      files: [file],
      components: [nextRow],
    });
  }

  @ButtonComponent({ id: /^epquiz:next:\d+$/ })
  async onEpisodeNext(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2];
    if (ownerId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/devine-episode` pour ta propre manche !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferUpdate();
    const clue = FALLBACK_EPISODE_FRAMES[randomInt(0, FALLBACK_EPISODE_FRAMES.length - 1)]!;
    let chosenClue: EpisodeFrameClue = clue;
    try {
      const res = await this.backend.gallery.search({ kind: "image", limit: 24 });
      const usable = res.items.filter(
        (it) =>
          it.thumbnailUrl &&
          /^https?:\/\//i.test(it.thumbnailUrl) &&
          !/\.svg(\?|$)/i.test(it.thumbnailUrl) &&
          it.title.trim().length > 2,
      );
      if (usable.length >= 4) {
        const picked = shuffle(usable).slice(0, 4);
        const answerItem = picked[0]!;
        const formatChoice = (it: (typeof picked)[number]) =>
          `${it.series ? `${it.series} — ` : ""}${it.title}`.slice(0, 75);
        chosenClue = {
          id: answerItem.entityId || `ep-${Date.now()}`,
          imageUrl: answerItem.thumbnailUrl!,
          answer: formatChoice(answerItem),
          series: answerItem.series || "Dragon Ball",
          choices: shuffle(picked.map(formatChoice)),
        };
      }
    } catch {}
    const choices = shuffle(chosenClue.choices);
    const session: ActiveEpisodeSession = {
      id: `ep-${Date.now().toString(36)}-${randomInt(10, 99)}`,
      userId: interaction.user.id,
      clue: { ...chosenClue, choices },
      stage: 1,
      correctIndex: Math.max(0, choices.indexOf(chosenClue.answer)),
      answered: false,
    };
    episodeSessions.set(session.id, session);
    setTimeout(() => episodeSessions.delete(session.id), 180_000);
    await interaction.editReply(await this.renderEpisodePayload(session));
  }

  // ─── 3. /guess-technique (FR: /devine-technique) ─────────────────────────

  @Slash({
    name: "guess-technique",
    nameLocalizations: { fr: "devine-technique" },
    description: "Deviner une technique Dragon Ball d'après sa description officielle de databook",
  })
  async guessTechnique(interaction: CommandInteraction) {
    await interaction.deferReply();
    const payload = this.createTechniqueRound(interaction.user.id, 0);
    await interaction.editReply(payload);
  }

  private createTechniqueRound(userId: string, streak: number) {
    const picked = shuffle(TECHNIQUE_QUIZ_BANK).slice(0, 4);
    const target = picked[0]!;
    const choices = shuffle(picked);
    const correctIndex = choices.findIndex((c) => c.id === target.id);
    const id = `tech-${Date.now().toString(36)}-${randomInt(10, 99)}`;
    techSessions.set(id, {
      id,
      userId,
      correctIndex,
      correctName: target.name,
      userLabel: target.user,
      source: target.source,
      streak,
      answered: false,
    });
    setTimeout(() => techSessions.delete(id), 120_000);

    const rewardPreview = Math.min(500, 250 + streak * 40);
    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.saiyanBlue)
      .setTitle(`⚡ QUELLE EST CETTE TECHNIQUE ? · Série : ${streak}`)
      .setDescription(
        [
          `> *« ${target.clue} »*`,
          `— *Source : ${target.source}*`,
          "",
          "Choisis la technique correspondante ci-dessous :",
        ].join("\n"),
      )
      .setFooter({
        text: `Récompense : +${rewardPreview} Ƶ + XP équilibrée · Corpus Databooks Shenron`,
      });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      choices.map((c, i) =>
        new ButtonBuilder()
          .setCustomId(`techquiz:${id}:${i}`)
          .setLabel(c.name.slice(0, 70))
          .setStyle(ButtonStyle.Primary),
      ),
    );
    return { embeds: [embed], components: [row] };
  }

  @ButtonComponent({ id: /^techquiz:[a-z0-9-]+:[0-3]$/ })
  async onTechAnswer(interaction: ButtonInteraction) {
    const [, id, idxRaw] = interaction.customId.split(":");
    const session = techSessions.get(id ?? "");
    if (!session || session.answered) {
      await interaction.reply({
        content: "Manche terminée ou expirée.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (session.userId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/devine-technique` pour ta propre question !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    session.answered = true;
    await interaction.deferUpdate();
    const won = Number.parseInt(idxRaw ?? "-1", 10) === session.correctIndex;
    const nextStreak = won ? session.streak + 1 : 0;
    const reward = Math.min(500, 250 + session.streak * 40);
    if (won) {
      await Promise.all([
        this.eco
          .creditZeni(interaction.user.id, reward, {
            kind: "game",
            source: "game",
            propagateFusion: false,
          })
          .catch(() => {}),
        this.gameRewards
          .grantGameXp({ userId: interaction.user.id, outcome: "win", game: "guess_technique" })
          .catch(() => {}),
        this.events.recordWeeklyProgress("gamesWon", 1, interaction.user.id).catch(() => {}),
        this.awardRacePts(interaction.user.id, 15),
      ]);
    }

    const embed = new EmbedBuilder()
      .setColor(won ? SHENRON_THEME.kiGreen : SHENRON_THEME.majinRed)
      .setTitle(won ? "✅ TECHNIQUE IDENTIFIÉE !" : "❌ MAUVAISE TECHNIQUE !")
      .setDescription(
        [
          `**${session.correctName}** — *${session.userLabel}*`,
          `📚 *${session.source}*`,
          won
            ? `\n🎁 **+${formatZeni(reward, "fr")}** + XP · Série : **${nextStreak}** !`
            : `\n💔 Série terminée à **${session.streak}**.`,
        ].join("\n"),
      );
    const nextRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`techquiz:next:${interaction.user.id}:${nextStreak}`)
        .setLabel(won ? `Continuer la série (${nextStreak + 1})` : "Technique suivante")
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Success),
    );
    await interaction.editReply({ embeds: [embed], components: [nextRow] });
  }

  @ButtonComponent({ id: /^techquiz:next:\d+:\d+$/ })
  async onTechNext(interaction: ButtonInteraction) {
    const [, , ownerId, streakRaw] = interaction.customId.split(":");
    if (ownerId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/devine-technique` pour démarrer ta partie !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const streak = Number.parseInt(streakRaw ?? "0", 10) || 0;
    await interaction.update(this.createTechniqueRound(interaction.user.id, streak));
  }

  // ─── 4. /canon-quiz (FR: /vrai-ou-faux-canon) — Streak Canon vs Filler ───

  @Slash({
    name: "canon-quiz",
    nameLocalizations: { fr: "vrai-ou-faux-canon" },
    description: "Vrai ou Faux Canon : enchaîne les bonnes réponses sur le vrai canon Dragon Ball",
  })
  async canonQuiz(interaction: CommandInteraction) {
    await interaction.deferReply();
    const payload = this.createCanonRound(interaction.user.id, 0);
    await interaction.editReply(payload);
  }

  private createCanonRound(userId: string, streak: number) {
    const statementIndex = randomInt(0, CANON_QUIZ_BANK.length - 1);
    const item = CANON_QUIZ_BANK[statementIndex]!;
    const id = `cq-${Date.now().toString(36)}-${randomInt(10, 99)}`;
    canonSessions.set(id, { id, userId, statementIndex, streak, answered: false });
    setTimeout(() => canonSessions.delete(id), 120_000);

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.gold)
      .setTitle(`📜 VRAI OU FAUX CANON · Série : ${streak}`)
      .setDescription(
        `> **« ${item.statement} »**\n\nCette affirmation est-elle **VRAIE** ou **FAUSSE** selon la doctrine canonique ?`,
      )
      .setFooter({ text: "Enchaîne les bonnes réponses pour booster ta série et tes Zénis !" });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`canonq:${id}:true`)
        .setLabel("VRAI (Canon)")
        .setEmoji("✅")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`canonq:${id}:false`)
        .setLabel("FAUX (Filler / Erreur)")
        .setEmoji("❌")
        .setStyle(ButtonStyle.Danger),
    );
    return { embeds: [embed], components: [row] };
  }

  @ButtonComponent({ id: /^canonq:[a-z0-9-]+:(true|false)$/ })
  async onCanonAnswer(interaction: ButtonInteraction) {
    const [, id, ansStr] = interaction.customId.split(":");
    const session = canonSessions.get(id ?? "");
    if (!session || session.answered) {
      await interaction.reply({ content: "Question expirée.", flags: MessageFlags.Ephemeral });
      return;
    }
    if (session.userId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/vrai-ou-faux-canon` pour jouer ta propre série !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    session.answered = true;
    await interaction.deferUpdate();
    const item = CANON_QUIZ_BANK[session.statementIndex]!;
    const guessTrue = ansStr === "true";
    const won = guessTrue === item.isTrue;
    const nextStreak = won ? session.streak + 1 : 0;

    const bestKey = `engage.canon_quiz.best.${interaction.user.id}`;
    const prevBest = Number.parseInt((await this.settings.getRaw(bestKey)) ?? "0", 10) || 0;
    const best = Math.max(prevBest, nextStreak);
    if (best > prevBest) {
      await this.settings.set(bestKey, String(best)).catch(() => null);
      await this.recordLeaderboardBest(
        "engage.canon_quiz.leaderboard",
        interaction.user.id,
        best,
      ).catch(() => null);
    }

    let rewardText = "";
    if (won) {
      const zeni = Math.min(400, 120 + nextStreak * 30);
      await Promise.all([
        this.eco
          .creditZeni(interaction.user.id, zeni, {
            kind: "game",
            source: "game",
            propagateFusion: false,
          })
          .catch(() => {}),
        this.gameRewards
          .grantGameXp({ userId: interaction.user.id, outcome: "win", game: "canon_quiz" })
          .catch(() => {}),
        this.events.recordWeeklyProgress("gamesWon", 1, interaction.user.id).catch(() => {}),
        this.awardRacePts(interaction.user.id, 15),
      ]);
      rewardText = `\n🎁 +**${formatZeni(zeni, "fr")}** + XP · Série active : **${nextStreak}** (record : **${best}**)`;
    } else {
      rewardText = `\n💔 Série terminée à **${session.streak}** (record personnel : **${best}**)`;
    }

    const embed = new EmbedBuilder()
      .setColor(won ? SHENRON_THEME.kiGreen : SHENRON_THEME.majinRed)
      .setTitle(won ? "✅ VERDICT CONFIRMÉ !" : "❌ PIÈGE CANONIQUE !")
      .setDescription(
        [
          `Réponse : **${item.isTrue ? "VRAI" : "FAUX"}**`,
          item.explanation,
          `📚 *Source : ${item.source}*`,
          rewardText,
        ].join("\n"),
      );

    const nextRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`canonq:next:${interaction.user.id}:${nextStreak}`)
        .setLabel(won ? `Continuer la série (${nextStreak + 1})` : "Rejouer une série")
        .setEmoji("📜")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("canonq:top")
        .setLabel("Top Canon")
        .setEmoji("🏆")
        .setStyle(ButtonStyle.Secondary),
    );
    await interaction.editReply({ embeds: [embed], components: [nextRow] });
  }

  @ButtonComponent({ id: "canonq:top" })
  async onCanonTop(interaction: ButtonInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const raw = await this.settings.getRaw("engage.canon_quiz.leaderboard");
    const lb: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const top = Object.entries(lb)
      .toSorted((a, b) => b[1] - a[1])
      .slice(0, 10);
    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.gold)
      .setTitle("🏆 TOP SÉRIES — VRAI OU FAUX CANON")
      .setDescription(
        top.length === 0
          ? "*Aucun record encore établi — lance `/vrai-ou-faux-canon` !*"
          : top
              .map(
                ([uid, s], i) => `**#${i + 1}** <@${uid}> — **${s} bonne(s) réponse(s) d'affilée**`,
              )
              .join("\n"),
      );
    await interaction.editReply({ embeds: [embed] });
  }

  @ButtonComponent({ id: /^canonq:next:\d+:\d+$/ })
  async onCanonNext(interaction: ButtonInteraction) {
    const [, , ownerId, streakRaw] = interaction.customId.split(":");
    if (ownerId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/vrai-ou-faux-canon` pour ta propre série !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const streak = Number.parseInt(streakRaw ?? "0", 10) || 0;
    await interaction.update(this.createCanonRound(interaction.user.id, streak));
  }
}
