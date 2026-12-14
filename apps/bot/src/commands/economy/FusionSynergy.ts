// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash } from "discordx";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  type ButtonInteraction,
  type CommandInteraction,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { isoWeekKey, resolveFusionRank, weeklyFusionQuestForWeek } from "~/lib/fusion-synergy";
import { renderProgressBar } from "~/lib/achievements-catalog";
import { formatZeni } from "@aphrody/shenron-config/zeni";

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class FusionSynergyCommands {
  constructor(@inject(FusionSynergyService) private synergy: FusionSynergyService) {}

  private async buildSynergyContainer(userId: string) {
    const duo = await this.synergy.getActivePartner(userId);
    if (!duo) {
      return new ContainerBuilder()
        .setAccentColor(0x64748b)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `### 🤝 Synergie de Fusion\nTu n'es pas encore fusionné ! Utilise \`/fusion\` avec un autre guerrier pour débloquer :\n• **5 Rangs de Synergie** (partage XP/Zénis jusqu'à **25 %**)\n• **Combo /daily de Duo (+30 % Zénis)** & **Senzu partagé**\n• **Quête coopérative hebdomadaire** & **5 trophées exclusifs**`,
          ),
        );
    }

    const state = await this.synergy.getState(duo.pairKey);
    const { current, next } = resolveFusionRank(state.points);
    const weekKey = isoWeekKey();
    const quest = weeklyFusionQuestForWeek(weekKey);
    const questDone = state.weeklyQuest.progress >= quest.target;

    const rankBar = next
      ? `\`${renderProgressBar(state.points - current.minPoints, next.minPoints - current.minPoints, 12)}\` **${state.points.toLocaleString("fr-FR")} / ${next.minPoints.toLocaleString("fr-FR")} pts**`
      : `\`${renderProgressBar(1, 1, 12)}\` **${state.points.toLocaleString("fr-FR")} pts (MAX)**`;

    const questBar = renderProgressBar(state.weeklyQuest.progress, quest.target, 10);

    return new ContainerBuilder()
      .setAccentColor(0xec4899)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          [
            `### ⚡ Synergie de Fusion — <@${userId}> & <@${duo.partnerId}>`,
            `${current.emoji} **Rang ${current.rank} · ${current.name}** *(Partage **${Math.round(current.shareRatio * 100)} %** XP/Zénis)*`,
            rankBar,
            "",
            `📅 Ensemble depuis **${duo.daysTogether} jour(s)** · 🔥 Combo Daily Duo : **${state.comboDays} j** · 🎙️ Vocal duo : **${Math.floor(state.voiceDuoMinutes / 60)}h${String(state.voiceDuoMinutes % 60).padStart(2, "0")}**`,
            "",
            `**📜 Quête Coopérative (${weekKey}) :**`,
            `${questDone ? "✅" : "▫️"} ${quest.icon} **${quest.title}** — \`${questBar}\` **${state.weeklyQuest.progress}/${quest.target}** *(+${formatZeni(quest.rewardZeniEach, "fr")} + 1 Senzu chacun)*`,
          ].join("\n"),
        ),
      )
      .addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addActionRowComponents(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`fusionsyn:coop:${userId}`)
            .setLabel(
              state.weeklyQuest.claimed
                ? "Quête coop réclamée"
                : questDone
                  ? "Réclamer la récompense coop !"
                  : "Quête en cours",
            )
            .setEmoji("🎁")
            .setStyle(
              questDone && !state.weeklyQuest.claimed ? ButtonStyle.Success : ButtonStyle.Secondary,
            )
            .setDisabled(!questDone || state.weeklyQuest.claimed),
          new ButtonBuilder()
            .setCustomId(`fusionsyn:senzu:${userId}`)
            .setLabel("Prêter 1 Senzu")
            .setEmoji("🌿")
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setLabel("Mur des Fusions")
            .setEmoji("🐉")
            .setStyle(ButtonStyle.Link)
            .setURL("https://dragonballfr.com/community"),
        ),
      );
  }

  @Slash({
    name: "fusion-synergie",
    description: "Voir le rang de Synergie, le Combo Daily et la quête coopérative de ta Fusion",
  })
  async fusionSynergie(interaction: CommandInteraction) {
    const container = await this.buildSynergyContainer(interaction.user.id);
    await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
    });
  }

  @Slash({
    name: "top-fusions",
    description: "Classement des meilleures Fusions du serveur (Synergie & longévité)",
  })
  async topFusions(interaction: CommandInteraction) {
    const rows = await this.synergy.topFusions(10);
    const medals = ["🥇", "🥈", "🥉"];
    const body =
      rows.length === 0
        ? "*Aucune fusion active pour le moment. Tape `/fusion` pour former le premier duo !*"
        : rows
            .map((r, i) => {
              const badge = medals[i] ?? `**#${i + 1}**`;
              return `${badge} <@${r.user1Id}> & <@${r.user2Id}> — ${r.rank.emoji} **${r.rank.name}** · **${r.points.toLocaleString("fr-FR")} pts** · ${r.daysTogether} j`;
            })
            .join("\n");

    const container = new ContainerBuilder()
      .setAccentColor(0xf59e0b)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`### 👑 Classement des Meilleures Fusions\n${body}`),
      )
      .addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addActionRowComponents(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setLabel("Voir le Mur des Fusions")
            .setEmoji("🐉")
            .setStyle(ButtonStyle.Link)
            .setURL("https://dragonballfr.com/community"),
        ),
      );

    await interaction.reply({ flags: MessageFlags.IsComponentsV2, components: [container] });
  }

  @ButtonComponent({ id: /^fusionsyn:coop:\d+$/ })
  async onClaimCoop(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2]!;
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "Tape `/fusion-synergie` pour ouvrir ton propre tableau de duo !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const res = await this.synergy.claimWeeklyCoopQuest(ownerId, interaction.client);
    if (!res.ok) {
      await interaction.reply({
        content: res.reason ?? "Action impossible.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const container = await this.buildSynergyContainer(ownerId);
    await interaction.update({ flags: MessageFlags.IsComponentsV2, components: [container] });
  }

  @ButtonComponent({ id: /^fusionsyn:senzu:\d+$/ })
  async onLendSenzu(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2]!;
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "Tape `/fusion-synergie` pour gérer ta propre fusion !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const res = await this.synergy.lendSenzuToPartner(ownerId);
    if (!res.ok) {
      await interaction.reply({
        content: res.reason ?? "Impossible de prêter un Senzu.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.reply({
      content: `🌿 Tu as lancé **1 Haricot Senzu** à ton partenaire <@${res.partnerId}> (+50 pts de Synergie) !`,
      flags: MessageFlags.Ephemeral,
    });
  }
}
