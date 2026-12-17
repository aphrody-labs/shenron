// SPDX-License-Identifier: Apache-2.0
/**
 * `/arena` (FR: `/arene`): opens the Arène Shenron Activity (the multiplayer Budokai quiz) in the
 * member's voice channel, AND always provides an immediately playable in-Discord **Arène Blitz**
 * (5-round rapid-fire Dragon Ball quiz with combo rewards) plus a link to dragonballfr.com/games
 * when the native Discord Activity is not yet active or the member is not in voice.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type ButtonInteraction,
  type CommandInteraction,
  type PrimaryEntryPointCommandInteraction,
} from "discord.js";
import { Bot, ButtonComponent, Discord, Guard, On, Slash, type ArgsOf } from "discordx";
import { container, inject, injectable } from "tsyringe";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { GuildOnly } from "~/guards/GuildOnly";
import { CANON_QUIZ_BANK, TECHNIQUE_QUIZ_BANK } from "~/lib/db-corpus-games";
import { SHENRON_THEME } from "~/lib/embeds";
import { discordLocalizations, interactionLang, t, type BotLang } from "~/lib/i18n";
import { logger } from "~/lib/logger";
import { randomInt } from "~/lib/xp";
import { EconomyService } from "~/services/EconomyService";
import { GameRewardService } from "~/services/GameRewardService";
import { SettingsService } from "~/services/SettingsService";
import { actions, button, card, link, reply } from "~/ui";

/** Setting that opens the launch (`false` until the owner has verified the application). */
export const ARENA_LAUNCH_SETTING = "activity.enabled";
const ARENA_GAMES_URL = "https://dragonballfr.com/games";
const ARENA_BLITZ_ROUNDS = 5;

export type ArenaLaunchOutcome = "launched" | "soon" | "voice_required";

export interface ArenaLaunchDeps {
  settings: Pick<SettingsService, "getBool">;
}

type ArenaInteraction = CommandInteraction | PrimaryEntryPointCommandInteraction;

interface ArenaQuestion {
  kind: "canon" | "technique";
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: string;
}

export interface ArenaBlitzSession {
  id: string;
  userId: string;
  questions: ArenaQuestion[];
  index: number;
  score: number;
  streak: number;
  bestStreak: number;
  finished: boolean;
}

export const activeArenaBlitz = new Map<string, ArenaBlitzSession>();

export function getArenaStats() {
  return { activeArenaBlitz: activeArenaBlitz.size };
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export function buildArenaBlitzQuestions(count = ARENA_BLITZ_ROUNDS): ArenaQuestion[] {
  const pool: ArenaQuestion[] = [];
  for (const c of shuffle(CANON_QUIZ_BANK).slice(0, Math.ceil(count / 2) + 1)) {
    pool.push({
      kind: "canon",
      prompt: `**Vrai ou Faux Canon :** « ${c.statement} »`,
      options: ["VRAI (Canon)", "FAUX (Filler / Erreur)"],
      correctIndex: c.isTrue ? 0 : 1,
      explanation: c.explanation,
      source: c.source,
    });
  }
  for (const tech of shuffle(TECHNIQUE_QUIZ_BANK).slice(0, Math.ceil(count / 2) + 1)) {
    const distractors = shuffle(
      TECHNIQUE_QUIZ_BANK.filter((x) => x.name !== tech.name).map((x) => x.name),
    ).slice(0, 3);
    const options = shuffle([tech.name, ...distractors]);
    pool.push({
      kind: "technique",
      prompt: `**Technique Mystère :** ${tech.clue}\n*Utilisateur : ${tech.user}*`,
      options,
      correctIndex: Math.max(0, options.indexOf(tech.name)),
      explanation: `**${tech.name}** — *${tech.user}*`,
      source: tech.source,
    });
  }
  return shuffle(pool).slice(0, count);
}

/** Voice channel the member is in (`null` when none, or when the voice state is not cached). */
function voiceChannelId(interaction: ArenaInteraction): string | null {
  return interaction.guild?.voiceStates.cache.get(interaction.user.id)?.channelId ?? null;
}

function arenaFallbackActions(lang: BotLang) {
  return actions(
    button({
      id: "arena:quickplay",
      label: t(lang, "arena.actions.quickplay"),
      emoji: "⚔️",
      style: "success",
    }),
    link({
      url: ARENA_GAMES_URL,
      label: t(lang, "arena.actions.web"),
      emoji: "🌐",
    }),
  );
}

/** The ephemeral fallback answer: keeps the Activity notice AND offers immediate Arena Blitz play. */
function comingSoon(interaction: ArenaInteraction) {
  const lang = interactionLang(interaction);
  return reply(
    interaction,
    card({
      accent: "games",
      title: t(lang, "arena.soon.title"),
      lines: [t(lang, "arena.soon.body")],
      actions: arenaFallbackActions(lang),
    }),
  );
}

/**
 * Launches the Activity for the member who ran the command. Answers (ephemeral) when the launch is
 * closed, when the member is in a guild but in no voice channel, or when Discord refuses it; on
 * success Discord opens the Activity and the bot sends nothing more.
 */
export async function launchArena(
  interaction: ArenaInteraction,
  deps: ArenaLaunchDeps,
): Promise<ArenaLaunchOutcome> {
  const lang = interactionLang(interaction);
  if (!(await deps.settings.getBool(ARENA_LAUNCH_SETTING, false))) {
    await comingSoon(interaction);
    return "soon";
  }
  // The Arena is played together, in voice. In a DM (entry point only) there is no channel to check.
  if (interaction.guildId && voiceChannelId(interaction) === null) {
    await reply(
      interaction,
      card({
        accent: "info",
        lines: [t(lang, "arena.voice.required")],
        actions: arenaFallbackActions(lang),
      }),
    );
    return "voice_required";
  }
  try {
    await interaction.launchActivity();
    return "launched";
  } catch (err) {
    // No Activity configured for the application, or not verified yet: the REST call is refused.
    logger.warn({ err, userId: interaction.user.id }, "arena: Discord refused the Activity launch");
    await comingSoon(interaction);
    return "soon";
  }
}

function renderBlitzRound(session: ArenaBlitzSession, lastFeedback?: string) {
  const q = session.questions[session.index]!;
  const embed = new EmbedBuilder()
    .setColor(SHENRON_THEME.orange)
    .setTitle(`🏟️ ARÈNE SHENRON BLITZ · Manche ${session.index + 1}/${session.questions.length}`)
    .setDescription(
      [
        lastFeedback ? `> ${lastFeedback}\n` : "",
        q.prompt,
        "",
        `Score : **${session.score}/${session.index}** · Série : **${session.streak}**`,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .setFooter({ text: "Arène Shenron · dragonballfr.com/games" });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    q.options.map((opt, idx) =>
      new ButtonBuilder()
        .setCustomId(`arena:ans:${session.id}:${idx}`)
        .setLabel(opt.slice(0, 80))
        .setStyle(idx % 2 === 0 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    ),
  );
  return { embeds: [embed], components: [row] };
}

@Discord()
@Bot("shenron")
@injectable()
export class ArenaCommand {
  constructor(
    @inject(SettingsService) private settings: SettingsService,
    private eco?: EconomyService,
    private gameRewards?: GameRewardService,
  ) {}

  private resolveEco(): EconomyService | null {
    if (this.eco) return this.eco;
    try {
      return container.resolve(EconomyService);
    } catch {
      return null;
    }
  }

  private resolveGameRewards(): GameRewardService | null {
    if (this.gameRewards) return this.gameRewards;
    try {
      return container.resolve(GameRewardService);
    } catch {
      return null;
    }
  }

  @Slash({
    name: "arena",
    nameLocalizations: discordLocalizations("arena.command.name"),
    description: t("en", "arena.command.description"),
    descriptionLocalizations: discordLocalizations("arena.command.description"),
  })
  @Guard(GuildOnly)
  async arena(interaction: CommandInteraction) {
    await launchArena(interaction, { settings: this.settings });
  }

  /** Primary Entry Point with the `APP_HANDLER` handler (phase 2); dormant with the default one. */
  @On({ event: "interactionCreate" })
  async onEntryPoint([interaction]: ArgsOf<"interactionCreate">) {
    if (!interaction.isPrimaryEntryPointCommand()) return;
    await launchArena(interaction, { settings: this.settings }).catch((err) => {
      logger.error({ err }, "arena: entry point handler failed");
    });
  }

  @ButtonComponent({ id: "arena:quickplay" })
  async onQuickplay(interaction: ButtonInteraction) {
    const id = `ab-${Date.now().toString(36)}-${randomInt(10, 99)}`;
    const session: ArenaBlitzSession = {
      id,
      userId: interaction.user.id,
      questions: buildArenaBlitzQuestions(ARENA_BLITZ_ROUNDS),
      index: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      finished: false,
    };
    activeArenaBlitz.set(id, session);
    setTimeout(() => activeArenaBlitz.delete(id), 10 * 60_000);
    await interaction.reply(renderBlitzRound(session));
  }

  @ButtonComponent({ id: /^arena:ans:[a-z0-9-]+:[0-3]$/ })
  async onBlitzAnswer(interaction: ButtonInteraction) {
    const [, , id, idxRaw] = interaction.customId.split(":");
    const session = id ? activeArenaBlitz.get(id) : undefined;
    if (!session || session.finished) {
      await interaction.reply({
        content: "Cette manche d'Arène est terminée. Relance `/arene` pour rejouer !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (session.userId !== interaction.user.id) {
      await interaction.reply({
        content: "Lance `/arene` pour ouvrir ta propre session d'Arène Blitz !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const q = session.questions[session.index]!;
    const chosen = Number.parseInt(idxRaw ?? "-1", 10);
    const won = chosen === q.correctIndex;
    if (won) {
      session.score += 1;
      session.streak += 1;
      session.bestStreak = Math.max(session.bestStreak, session.streak);
    } else {
      session.streak = 0;
    }
    const feedback = won
      ? `✅ Bonne réponse ! ${q.explanation} *(${q.source})*`
      : `❌ Raté ! Réponse : ${q.explanation} *(${q.source})*`;

    session.index += 1;
    if (session.index < session.questions.length) {
      await interaction.update(renderBlitzRound(session, feedback));
      return;
    }

    session.finished = true;
    activeArenaBlitz.delete(session.id);
    await interaction.deferUpdate();

    const zeniReward = session.score * 90 + session.bestStreak * 30;
    const eco = this.resolveEco();
    const gameRewards = this.resolveGameRewards();
    let xpGained = 0;
    if (zeniReward > 0 && eco) {
      await eco
        .creditZeni(session.userId, zeniReward, {
          kind: "game",
          source: "game",
          propagateFusion: false,
        })
        .catch(() => {});
    }
    if (gameRewards) {
      const xp = await gameRewards
        .grantGameXp({
          userId: session.userId,
          outcome: session.score >= 3 ? "win" : "play",
          game: "arena_blitz",
        })
        .catch(() => null);
      xpGained = xp?.xp ?? 0;
    }

    const embed = new EmbedBuilder()
      .setColor(session.score >= 3 ? SHENRON_THEME.gold : SHENRON_THEME.orange)
      .setTitle("🏆 ARÈNE SHENRON BLITZ — RÉSULTAT FINAL")
      .setDescription(
        [
          `> ${feedback}`,
          "",
          `Score final : **${session.score} / ${session.questions.length}** · Meilleure série : **${session.bestStreak}**`,
          zeniReward > 0
            ? `🎁 Récompense : **+${formatZeni(zeniReward, "fr")}**${xpGained > 0 ? ` + **${xpGained} XP**` : ""}`
            : "Entraîne-toi et reviens défier l'Arène !",
        ].join("\n"),
      )
      .setFooter({ text: "Arène Shenron · dragonballfr.com/games" });

    const replayRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("arena:quickplay")
        .setLabel("Rejouer une manche Blitz")
        .setEmoji("⚔️")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setLabel("Jeux dragonballfr.com")
        .setEmoji("🌐")
        .setStyle(ButtonStyle.Link)
        .setURL(ARENA_GAMES_URL),
    );
    await interaction.editReply({ embeds: [embed], components: [replayRow] });
  }
}
