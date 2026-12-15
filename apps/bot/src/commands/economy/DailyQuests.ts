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
import { BackendClient } from "~/lib/backend-client";
import { EconomyService } from "~/services/EconomyService";
import { LevelService } from "~/services/LevelService";
import { SettingsService } from "~/services/SettingsService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { ZENI_DAILY_QUEST } from "~/lib/constants";
import { applyZeniRace } from "@aphrody/shenron-config/races";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { renderDailyCalendar, resolveDailyClaim } from "~/lib/daily-rewards";
import { renderProgressBar } from "~/lib/achievements-catalog";

function toMs(v: Date | string | number | null | undefined): number {
  if (!v) return 0;
  if (v instanceof Date) return v.getTime();
  if (typeof v === "number") return v;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : 0;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class DailyQuestsCommands {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(SettingsService) private settings: SettingsService,
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
    @inject(FusionSynergyService) private fusionSynergy: FusionSynergyService,
    @inject(MessageTemplateService) private msg: MessageTemplateService,
  ) {}

  private async buildDailyContainer(userId: string) {
    const user = await this.levels.getUser(userId);
    const now = Date.now();
    const today = new Date(now).setHours(0, 0, 0, 0);
    const lastQuest = toMs(user?.lastDailyQuestAt);
    const claimedToday = lastQuest >= today;
    const senzuCount = await this.rewards.getSenzuCount(userId);
    const baseDaily = await this.settings.getInt("zeni.daily_quest", ZENI_DAILY_QUEST);

    const preview = resolveDailyClaim({
      lastClaimMs: lastQuest,
      nowMs: now,
      previousStreak: user?.dailyStreak ?? 0,
      senzuAvailable: senzuCount,
      baseDailyZeni: baseDaily,
    });

    const shownStreak = claimedToday ? (user?.dailyStreak ?? 1) : preview.newStreak;
    const cycleDay = ((Math.max(1, shownStreak) - 1) % 7) + 1;
    const cal = renderDailyCalendar(cycleDay, claimedToday);
    const estZeni = applyZeniRace(user?.race, preview.totalBaseZeni);

    const lines = [
      `### 🎁 Récompense Quotidienne — Série : **${user?.dailyStreak ?? 0} jour(s)** 🔥`,
      cal,
      "",
      claimedToday
        ? `✅ **Déjà réclamée aujourd'hui !** Reviens demain pour continuer ta série (Jour **${(cycleDay % 7) + 1}**).`
        : `💰 Récompense prête : **${formatZeni(estZeni, "fr")}** (×${preview.cycleMultiplier})${preview.isGoldenCapsuleDay ? " · 🌟 **Capsule Dorée (+1 Senzu)**" : ""}${preview.senzuUsed ? "\n🌿 *1 Haricot Senzu va automatiquement sauver ta série !*" : ""}`,
      `🌿 Haricots Senzu en réserve : **${senzuCount}** *(sauvent automatiquement 1 jour d'absence)*`,
    ];

    const container = new ContainerBuilder()
      .setAccentColor(claimedToday ? 0x10b981 : 0xf59e0b)
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")))
      .addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addActionRowComponents(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`daily:claim:${userId}`)
            .setLabel(claimedToday ? "Déjà réclamée" : "Réclamer ma récompense")
            .setEmoji("🎁")
            .setStyle(claimedToday ? ButtonStyle.Secondary : ButtonStyle.Success)
            .setDisabled(claimedToday),
          new ButtonBuilder()
            .setLabel("Bonus Site (/community)")
            .setEmoji("🐉")
            .setStyle(ButtonStyle.Link)
            .setURL("https://dragonballfr.com/community"),
        ),
      );

    return { container, claimedToday, preview, user, senzuCount };
  }

  @Slash({ name: "daily", description: "Calendrier 7 jours, série quotidienne et Haricots Senzu" })
  async daily(interaction: CommandInteraction) {
    const { container } = await this.buildDailyContainer(interaction.user.id);
    await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
    });
  }

  @ButtonComponent({ id: /^daily:claim:\d+$/ })
  async onClaimDaily(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2]!;
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "Tape `/daily` pour ouvrir ton propre calendrier !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const user = await this.levels.getUser(ownerId);
    const now = Date.now();
    const today = new Date(now).setHours(0, 0, 0, 0);
    const lastQuest = toMs(user?.lastDailyQuestAt);
    if (lastQuest >= today) {
      await interaction.reply({
        content: "Tu as déjà réclamé ta récompense du jour !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const senzuCount = await this.rewards.getSenzuCount(ownerId);
    const baseDaily = await this.settings.getInt("zeni.daily_quest", ZENI_DAILY_QUEST);
    const prevStreak = user?.dailyStreak ?? 0;
    const dryRes = resolveDailyClaim({
      lastClaimMs: lastQuest,
      nowMs: now,
      previousStreak: prevStreak,
      senzuAvailable: senzuCount,
      baseDailyZeni: baseDaily,
    });
    let rescuedByPartner = false;
    let res = dryRes;
    if (senzuCount === 0 && prevStreak > 0 && dryRes.newStreak === 1 && lastQuest > 0) {
      const probe = resolveDailyClaim({
        lastClaimMs: lastQuest,
        nowMs: now,
        previousStreak: prevStreak,
        senzuAvailable: 1,
        baseDailyZeni: baseDaily,
      });
      if (probe.senzuUsed) {
        const rescue = await this.fusionSynergy
          .rescueDailyStreakWithPartnerSenzu(ownerId, interaction.client)
          .catch(() => ({ rescued: false as const }));
        if (rescue.rescued) {
          rescuedByPartner = true;
          res = probe;
        }
      }
    }

    const claimed = await this.backend.rpcOr<boolean>(
      "xp.claimWindow",
      {
        userId: ownerId,
        column: "lastDailyQuestAt",
        beforeMs: today,
        nowMs: now,
        extra: { dailyStreak: res.newStreak },
      },
      false,
    );
    if (!claimed) {
      await interaction.reply({
        content: "Tu as déjà réclamé ta récompense du jour !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (res.senzuUsed && !rescuedByPartner) await this.rewards.addSenzu(ownerId, -1);
    if (res.senzuAwarded > 0) await this.rewards.addSenzu(ownerId, res.senzuAwarded);

    const zeniAwarded = applyZeniRace(user?.race, res.totalBaseZeni);
    await this.eco.addZeni(ownerId, zeniAwarded, { source: "daily", applyRace: false });
    await this.backend.moderation
      .logAction({
        type: "ZENI_DAILY",
        userId: ownerId,
        details: { amount: zeniAwarded, streak: res.newStreak, cycleDay: res.cycleDay },
      })
      .catch(() => null);
    await this.rewards.incrementQuest(ownerId, "daily_claim", 1, now);
    await this.fusionSynergy
      .recordDailyClaimForDuo(ownerId, zeniAwarded, interaction.client)
      .catch(() => {});

    if (res.milestone) {
      await this.msg.publish(
        "streak_milestone",
        {
          user: `<@${ownerId}>`,
          userId: ownerId,
          avatarUrl: interaction.user.displayAvatarURL({ extension: "png", size: 128 }),
          streak: res.newStreak,
          label: res.milestone.label,
          zeni: formatZeni(res.milestone.bonusZeni, "fr"),
          senzu: res.milestone.senzuBonus,
        },
        interaction.client,
      );
    }

    const { container } = await this.buildDailyContainer(ownerId);
    await interaction.update({ flags: MessageFlags.IsComponentsV2, components: [container] });
  }

  private async buildQuestsContainer(userId: string) {
    const info = await this.rewards.getDailyQuests(userId);
    const lines = info.quests.map((q) => {
      const bar = renderProgressBar(q.progress, q.target, 10);
      const check = q.done ? "✅" : "▫️";
      return `${check} ${q.icon} **${q.title}** — \`${bar}\` **${q.progress}/${q.target}** *(+${formatZeni(q.rewardZeni, "fr")})*`;
    });

    const totalPool = info.bonusZeni + info.quests.reduce((a, q) => a + q.rewardZeni, 0);

    return new ContainerBuilder()
      .setAccentColor(info.allDone ? 0x10b981 : 0x3b82f6)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### 📜 Quêtes Journalières (${info.dateKey})\n${lines.join("\n")}\n\n🎁 **Bonus 3/3 complétées :** +${formatZeni(info.bonusZeni, "fr")} *(Total : **${formatZeni(totalPool, "fr")}**)*`,
        ),
      )
      .addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addActionRowComponents(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`quests:claim:${userId}`)
            .setLabel(
              info.bonusClaimed
                ? "Récompense 3/3 réclamée"
                : info.allDone
                  ? "Réclamer le bonus 3/3 !"
                  : "Complète les 3 quêtes",
            )
            .setEmoji("🎁")
            .setStyle(
              info.allDone && !info.bonusClaimed ? ButtonStyle.Success : ButtonStyle.Secondary,
            )
            .setDisabled(!info.allDone || info.bonusClaimed),
          new ButtonBuilder()
            .setLabel("Quêtes & Boules de Cristal")
            .setEmoji("🐉")
            .setStyle(ButtonStyle.Link)
            .setURL("https://dragonballfr.com/community"),
        ),
      );
  }

  @Slash({ name: "quetes", description: "Voir tes 3 quêtes journalières et réclamer le bonus 3/3" })
  async quetes(interaction: CommandInteraction) {
    const container = await this.buildQuestsContainer(interaction.user.id);
    await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
    });
  }

  @ButtonComponent({ id: /^quests:claim:\d+$/ })
  async onClaimQuests(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2]!;
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "Tape `/quetes` pour ouvrir tes propres quêtes !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const res = await this.rewards.claimDailyQuestBonus(ownerId);
    if (!res.ok) {
      await interaction.reply({
        content: res.reason ?? "Impossible de réclamer le bonus.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const container = await this.buildQuestsContainer(ownerId);
    await interaction.update({ flags: MessageFlags.IsComponentsV2, components: [container] });
  }
}
