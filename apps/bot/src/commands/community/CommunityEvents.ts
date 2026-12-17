// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash, SlashChoice, SlashOption } from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  type ButtonInteraction,
  type CommandInteraction,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { CommunityEventsService } from "~/services/CommunityEventsService";
import {
  SHENRON_WISHES,
  WORLD_BOSSES,
  missingDragonBallStars,
  weeklyChallengePct,
  type ShenronWishId,
} from "~/lib/community-events";
import { SHENRON_THEME, renderProgressBar } from "~/lib/embeds";

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class CommunityEventsCommands {
  constructor(@inject(CommunityEventsService) private events: CommunityEventsService) {}

  @Slash({
    name: "raid",
    nameLocalizations: { fr: "raid" },
    description: "Combattre le Boss Mondial en cours (ou en lancer un pour le staff)",
  })
  async raid(
    @SlashChoice(
      { name: "Afficher le raid en cours", value: "view" },
      { name: "Staff : invoquer un nouveau Boss", value: "spawn" },
    )
    @SlashOption({
      name: "action",
      nameLocalizations: { fr: "action" },
      description: "Afficher le raid ou en lancer un (admin)",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    action: "view" | "spawn" | undefined,
    @SlashChoice(...WORLD_BOSSES.map((b) => ({ name: `${b.name} (${b.saga})`, value: b.id })))
    @SlashOption({
      name: "boss",
      nameLocalizations: { fr: "boss" },
      description: "Boss spécifique à invoquer (admin uniquement)",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    bossId: string | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();

    if (action === "spawn") {
      const isAdmin =
        interaction.inCachedGuild() &&
        interaction.member.permissions.has(PermissionFlagsBits.Administrator);
      if (!isAdmin) {
        await interaction.editReply({
          content: "Seuls les administrateurs peuvent invoquer un Boss Mondial manuellement.",
        });
        return;
      }
      const raid = await this.events.spawnRaid(interaction.channelId, bossId);
      const payload = await this.events.buildRaidPayload(raid);
      await interaction.editReply(payload);
      return;
    }

    let raid = await this.events.getActiveRaid();
    if (!raid || raid.finished) {
      raid = await this.events.spawnRaid(interaction.channelId, bossId);
    }
    const payload = await this.events.buildRaidPayload(raid);
    await interaction.editReply(payload);
  }

  @ButtonComponent({ id: /^raid:atk:(kikoha|special|genki|senzu):[a-z0-9-]+$/ })
  async onRaidAttack(interaction: ButtonInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const parts = interaction.customId.split(":");
    const kind = parts[2] as "kikoha" | "special" | "genki" | "senzu";
    const raidId = parts[3] ?? "";
    const result = await this.events.attackRaid(
      raidId,
      kind,
      interaction.user.id,
      interaction.user.displayName ?? interaction.user.username,
      interaction.client,
    );

    if (!result.ok) {
      await interaction.editReply({ content: result.reply });
      return;
    }

    await interaction.editReply({ content: result.reply });
    if (result.raid) {
      const payload = await this.events.buildRaidPayload(result.raid);
      await interaction.message.edit({ attachments: [], ...payload }).catch(() => {});
    }
  }

  @Slash({
    name: "dragonballs",
    nameLocalizations: { fr: "dragon-balls" },
    description: "Voir les 7 Dragon Balls réunies par le serveur et voter pour le Vœu de Shenron",
  })
  async dragonballs(interaction: CommandInteraction) {
    await interaction.deferReply();
    const state = await this.events.getDragonBalls();
    const missing = missingDragonBallStars(state);
    const boost = await this.events.getServerXpBoost();

    const lines: string[] = [];
    for (let s = 1; s <= 7; s++) {
      const holder = state.found[String(s)];
      lines.push(
        holder
          ? `🟠 **${s}★** — Trouvée par <@${holder.userId}> (<t:${Math.floor(holder.foundAt / 1000)}:R>)`
          : `⚫ **${s}★** — *Encore cachée sur le serveur…*`,
      );
    }

    const embed = new EmbedBuilder()
      .setColor(state.wishOpen ? SHENRON_THEME.gold : SHENRON_THEME.orange)
      .setTitle(
        state.wishOpen
          ? "🐉 SHENRON EST INVOQUÉ — VOTEZ POUR LE VŒU COLLECTIF !"
          : `🟠 CHASSE AUX 7 DRAGON BALLS (${7 - missing.length}/7)`,
      )
      .setDescription(
        [
          lines.join("\n"),
          "",
          state.wishOpen
            ? `✨ **Les 7 boules sont réunies !** Cliquez ci-dessous pour voter (exaucement à **5 votes** — actuellement **${Object.keys(state.wishVotes).length}/5**).`
            : "*Des Dragon Balls apparaissent aléatoirement dans les salons actifs : soyez le premier à cliquer pour les capturer !*",
          boost.active && boost.untilMs
            ? `\n⚡ **Boost Serveur actif :** **${boost.label}** (fin <t:${Math.floor(boost.untilMs / 1000)}:R>)`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
      )
      .setFooter({
        text: `Invocations accomplies : ${state.totalSummons} · dragonballfr.com`,
      });

    const components: ActionRowBuilder<ButtonBuilder>[] = [];
    if (state.wishOpen) {
      components.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          (["xp", "zeni", "senzu"] as ShenronWishId[]).map((w) =>
            new ButtonBuilder()
              .setCustomId(`dball:wish:${w}`)
              .setLabel(SHENRON_WISHES[w].label)
              .setEmoji(SHENRON_WISHES[w].emoji)
              .setStyle(ButtonStyle.Primary),
          ),
        ),
      );
    }

    await interaction.editReply({ embeds: [embed], components });
  }

  @ButtonComponent({ id: /^dball:catch:[a-z0-9-]+$/ })
  async onCatchDragonBall(interaction: ButtonInteraction) {
    await interaction.deferUpdate();
    const dropId = interaction.customId.slice("dball:catch:".length);
    const res = await this.events.catchDragonBall(
      dropId,
      interaction.user.id,
      interaction.user.displayName ?? interaction.user.username,
    );
    if (!res.ok) {
      await interaction.followUp({ content: res.reply, flags: MessageFlags.Ephemeral });
      return;
    }

    const components: ActionRowBuilder<ButtonBuilder>[] = res.allSeven
      ? [
          new ActionRowBuilder<ButtonBuilder>().addComponents(
            (["xp", "zeni", "senzu"] as ShenronWishId[]).map((w) =>
              new ButtonBuilder()
                .setCustomId(`dball:wish:${w}`)
                .setLabel(SHENRON_WISHES[w].label)
                .setEmoji(SHENRON_WISHES[w].emoji)
                .setStyle(ButtonStyle.Success),
            ),
          ),
        ]
      : [];

    await interaction.editReply({
      content: res.reply,
      embeds: [],
      components,
    });
  }

  @ButtonComponent({ id: /^dball:wish:(xp|zeni|senzu)$/ })
  async onVoteWish(interaction: ButtonInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const wish = interaction.customId.split(":")[2] as ShenronWishId;
    const res = await this.events.voteShenronWish(interaction.user.id, wish);
    if (!res.ok) {
      await interaction.editReply({ content: res.reply });
      return;
    }
    if (res.executed) {
      await interaction.editReply({ content: res.reply });
      if (interaction.channel?.isSendable()) {
        await interaction.channel.send({ content: res.reply }).catch(() => {});
      }
      await interaction.message.edit({ components: [] }).catch(() => {});
    } else {
      await interaction.editReply({ content: res.reply });
    }
  }

  @Slash({
    name: "weekly-challenge",
    nameLocalizations: { fr: "defi-semaine" },
    description: "Progression du Défi Communautaire hebdomadaire et coffre collectif",
  })
  async weeklyChallenge(interaction: CommandInteraction) {
    await interaction.deferReply();
    const state = await this.events.getWeeklyChallenge();
    const pct = weeklyChallengePct(state);

    const line = (icon: string, label: string, cur: number, goal: number) => {
      const done = cur >= goal;
      return `${done ? "✅" : icon} **${label}** : \`${Math.min(cur, goal).toLocaleString("fr-FR")} / ${goal.toLocaleString("fr-FR")}\`\n> \`${renderProgressBar(Math.min(cur, goal), goal, 12)}\``;
    };

    const embed = new EmbedBuilder()
      .setColor(state.completedAt ? SHENRON_THEME.gold : SHENRON_THEME.saiyanBlue)
      .setTitle(`🌍 DÉFI COMMUNAUTAIRE · SEMAINE ${state.weekKey}`)
      .setDescription(
        [
          `Progression globale : **${pct} %** · **${state.contributors.length}** contributeur(s)`,
          "",
          line("💬", "Messages sur le serveur", state.progress.messages, state.goals.messages),
          line(
            "🎙️",
            "Minutes de vocal cumulées",
            state.progress.voiceMinutes,
            state.goals.voiceMinutes,
          ),
          line(
            "🎮",
            "Victoires aux mini-jeux & quiz",
            state.progress.gamesWon,
            state.goals.gamesWon,
          ),
          line(
            "☄️",
            "Boss Mondiaux vaincus",
            state.progress.raidsCleared,
            state.goals.raidsCleared,
          ),
          "",
          state.completedAt
            ? "🏆 **DÉFI ACCOMPLI !** Boost **×1,5 XP Serveur (6 h)** déclenché — cliquez ci-dessous pour récupérer votre coffre (**+1 500 Ƶ + 1 Senzu 🌿**) !"
            : "🎁 **Récompense à 100 % :** **×1,5 XP Serveur (6 h)** + **1 500 Ƶ & 1 Haricot Senzu** pour chaque participant !",
        ].join("\n"),
      )
      .setFooter({ text: "Réinitialisation chaque lundi à 00 h UTC · dragonballfr.com" });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("weekly:claim")
        .setLabel(
          state.completedAt
            ? "Réclamer mon coffre (+1 500 Ƶ + 1 Senzu)"
            : "Coffre verrouillé (100 % requis)",
        )
        .setEmoji("🎁")
        .setStyle(state.completedAt ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(!state.completedAt),
    );

    await interaction.editReply({ embeds: [embed], components: [row] });
  }

  @ButtonComponent({ id: "weekly:claim" })
  async onClaimWeekly(interaction: ButtonInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const res = await this.events.claimWeeklyChallengeReward(interaction.user.id);
    await interaction.editReply({ content: res.reply });
  }
}
