// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash } from "discordx";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  type ButtonInteraction,
  type CommandInteraction,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { LeaderboardService, type LeaderboardEntry } from "~/services/LeaderboardService";
import { discordEmbedAvatar } from "@aphrody/shenron-config/public-urls";
import {
  SENZU_FUSION_BOOST_MULTIPLIER,
  SENZU_FUSION_BOOST_SYNERGY_PTS,
  SENZU_FUSION_GIFT_SYNERGY_PTS,
  formatSenzuBoostRemaining,
  fusionPairKey,
  isSenzuFusionBoostActive,
  isoWeekKey,
  resolveFusionRank,
  weeklyFusionQuestForWeek,
} from "~/lib/fusion-synergy";
import { renderProgressBar } from "~/lib/achievements-catalog";
import { formatZeni } from "@aphrody/shenron-config/zeni";

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class FusionSynergyCommands {
  constructor(
    @inject(FusionSynergyService) private synergy: FusionSynergyService,
    @inject(LeaderboardService) private leaderboard: LeaderboardService,
  ) {}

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

    const [state, mySenzu, partnerSenzu] = await Promise.all([
      this.synergy.getState(duo.pairKey),
      this.synergy.getSenzuCount(userId),
      this.synergy.getSenzuCount(duo.partnerId),
    ]);
    const { current, next } = resolveFusionRank(state.points);
    const weekKey = isoWeekKey();
    const quest = weeklyFusionQuestForWeek(weekKey);
    const questDone = state.weeklyQuest.progress >= quest.target;
    const now = Date.now();
    const boostActive = isSenzuFusionBoostActive(state.senzuBoostUntilMs, now);
    const boostStatus = boostActive
      ? `🔥 **Éveil Senzu ACTIF : ×${String(SENZU_FUSION_BOOST_MULTIPLIER).replace(".", ",")} XP Duo** *(encore ${formatSenzuBoostRemaining(state.senzuBoostUntilMs!, now)})*`
      : `🌿 **Haricots Senzu :** toi **${mySenzu}** · partenaire **${partnerSenzu}** *(croque 1 Senzu pour **×${String(SENZU_FUSION_BOOST_MULTIPLIER).replace(".", ",")} XP Duo · 2 h** + **+${SENZU_FUSION_BOOST_SYNERGY_PTS} pts** !)*`;

    const rankBar = next
      ? `\`${renderProgressBar(state.points - current.minPoints, next.minPoints - current.minPoints, 12)}\` **${state.points.toLocaleString("fr-FR")} / ${next.minPoints.toLocaleString("fr-FR")} pts**`
      : `\`${renderProgressBar(1, 1, 12)}\` **${state.points.toLocaleString("fr-FR")} pts (MAX)**`;

    const questBar = renderProgressBar(state.weeklyQuest.progress, quest.target, 10);

    return new ContainerBuilder()
      .setAccentColor(boostActive ? 0xf59e0b : 0xec4899)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          [
            `### ⚡ Synergie de Fusion — <@${userId}> & <@${duo.partnerId}>`,
            `${current.emoji} **Rang ${current.rank} · ${current.name}** *(Partage **${Math.round(current.shareRatio * 100)} %** XP/Zénis)*`,
            rankBar,
            "",
            `📅 Ensemble depuis **${duo.daysTogether} jour(s)** · 🔥 Combo Daily Duo : **${state.comboDays} j** · 🎙️ Vocal duo : **${Math.floor(state.voiceDuoMinutes / 60)}h${String(state.voiceDuoMinutes % 60).padStart(2, "0")}**`,
            boostStatus,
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
            .setCustomId(`fusionsyn:boost:${userId}`)
            .setLabel(`Éveil Senzu (×1,5 XP · 2h)`)
            .setEmoji("🔥")
            .setStyle(ButtonStyle.Success)
            .setDisabled(mySenzu < 1),
          new ButtonBuilder()
            .setCustomId(`fusionsyn:senzu:${userId}`)
            .setLabel(`Offrir 1 Senzu (+${SENZU_FUSION_GIFT_SYNERGY_PTS} pts)`)
            .setEmoji("🌿")
            .setStyle(ButtonStyle.Primary)
            .setDisabled(mySenzu < 1),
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
      allowedMentions: { parse: [] },
    });
  }

  @Slash({
    name: "top-fusions",
    description: "Classement des meilleures Fusions du serveur (Synergie & longévité)",
  })
  async topFusions(interaction: CommandInteraction) {
    await interaction.deferReply();
    const rows = await this.synergy.topFusions(10);
    if (rows.length === 0) {
      const emptyContainer = new ContainerBuilder()
        .setAccentColor(0xf59e0b)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            "### 👑 Classement des Meilleures Fusions\n*Aucune fusion active pour le moment. Tape `/fusion` pour former le premier duo !*",
          ),
        );
      await interaction.editReply({
        flags: MessageFlags.IsComponentsV2,
        components: [emptyContainer],
        allowedMentions: { parse: [] },
      });
      return;
    }

    const resolveMemberInfo = async (userId: string): Promise<{ name: string; avatar: string }> => {
      const cachedMember = interaction.guild?.members?.cache?.get(userId);
      if (cachedMember) {
        return {
          name: cachedMember.displayName || cachedMember.user.username,
          avatar: cachedMember.user.displayAvatarURL({
            extension: "png",
            size: 256,
            forceStatic: true,
          }),
        };
      }
      try {
        const user = await interaction.client.users.fetch(userId);
        return {
          name: user.displayName ?? user.username,
          avatar: user.displayAvatarURL({ extension: "png", size: 256, forceStatic: true }),
        };
      } catch {
        return { name: `Saiyan #${userId.slice(-4)}`, avatar: discordEmbedAvatar(0) };
      }
    };

    const entries: LeaderboardEntry[] = await Promise.all(
      rows.map(async (r) => {
        const [u1, u2] = await Promise.all([
          resolveMemberInfo(r.user1Id),
          resolveMemberInfo(r.user2Id),
        ]);
        return {
          id: fusionPairKey(r.user1Id, r.user2Id),
          username: `${u1.name} & ${u2.name}`,
          avatarURL: u1.avatar,
          xp: r.points,
          zeni: 0,
          caption: `Rang ${r.rank.rank} · ${r.rank.name} · ${r.daysTogether} j`,
        };
      }),
    );

    const requesterDuo = await this.synergy.getActivePartner(interaction.user.id).catch(() => null);
    let file: AttachmentBuilder | null = null;
    try {
      const buffer = await this.leaderboard.render(entries, {
        title: "TOP FUSIONS",
        subtitle: interaction.guild?.name ?? "Dragon Ball FR",
        page: 1,
        totalPages: 1,
        total: rows.length,
        metric: "xp",
        requesterId: requesterDuo?.pairKey,
        text: {
          unit: "PTS",
          total: (count) => `${count} fusion${count > 1 ? "s" : ""} active${count > 1 ? "s" : ""}`,
        },
      });
      file = new AttachmentBuilder(buffer, { name: "top-fusions.png" });
    } catch {
      file = null;
    }

    const medals = ["🥇", "🥈", "🥉"];
    const summaryLines = rows
      .map((r, i) => {
        const badge = medals[i] ?? `**#${i + 1}**`;
        return `${badge} **${entries[i]!.username}** — ${r.rank.emoji} **${r.rank.name}** · **${r.points.toLocaleString("fr-FR")} pts** · ${r.daysTogether} j`;
      })
      .join("\n");

    const container = new ContainerBuilder()
      .setAccentColor(0xf59e0b)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### 👑 Classement des Meilleures Fusions\n${summaryLines}`,
        ),
      );

    if (file) {
      container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL("attachment://top-fusions.png"),
        ),
      );
    }

    container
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

    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { parse: [] },
      ...(file ? { files: [file] } : {}),
    });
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
    await interaction.update({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { parse: [] },
    });
  }

  @ButtonComponent({ id: /^fusionsyn:boost:\d+$/ })
  async onActivateSenzuBoost(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2]!;
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "Tape `/fusion-synergie` pour activer l'Éveil Senzu de ta propre fusion !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const res = await this.synergy.activateSenzuFusionBoost(ownerId, interaction.client);
    if (!res.ok) {
      await interaction.reply({
        content: res.reason ?? "Impossible d'activer l'Éveil Senzu.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const container = await this.buildSynergyContainer(ownerId);
    await interaction.update({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { parse: [] },
    });
    const rem = res.boostUntilMs ? formatSenzuBoostRemaining(res.boostUntilMs) : "2h00";
    await interaction.followUp({
      content: `🔥 **Éveil Senzu de Fusion activé** pour toi et <@${res.partnerId}> ! **×1,5 XP** (écrit & vocal) pendant **${rem}** + **+${res.synergyPoints ?? SENZU_FUSION_BOOST_SYNERGY_PTS} pts de Synergie** !`,
      flags: MessageFlags.Ephemeral,
    });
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
    const res = await this.synergy.lendSenzuToPartner(ownerId, interaction.client);
    if (!res.ok) {
      await interaction.reply({
        content: res.reason ?? "Impossible d'offrir un Senzu.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const container = await this.buildSynergyContainer(ownerId);
    await interaction.update({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      allowedMentions: { parse: [] },
    });
    await interaction.followUp({
      content: `🌿 Tu as lancé **1 Haricot Senzu** à ton partenaire <@${res.partnerId}> (+${res.synergyPoints ?? SENZU_FUSION_GIFT_SYNERGY_PTS} pts de Synergie) !`,
      flags: MessageFlags.Ephemeral,
    });
  }
}
