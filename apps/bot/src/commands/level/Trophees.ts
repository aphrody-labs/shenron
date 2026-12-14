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
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { AchievementService } from "~/services/AchievementService";
import {
  ACHIEVEMENT_CATALOG,
  CATEGORY_LABELS,
  RARITY_META,
  renderProgressBar,
  type AchievementCategory,
} from "~/lib/achievements-catalog";
import { formatZeni } from "@aphrody/shenron-config/zeni";

type FilterKey = "all" | AchievementCategory;

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class TropheesCommands {
  constructor(
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
    @inject(AchievementService) private achService: AchievementService,
  ) {}

  private async buildTropheesContainer(userId: string, filter: FilterKey) {
    const [{ unlockedCodes, metrics, totalCatalog }, triggers] = await Promise.all([
      this.rewards.getUserAchievementSummary(userId),
      this.achService.list(),
    ]);

    const unlockedCatalogCount = ACHIEVEMENT_CATALOG.filter((a) =>
      unlockedCodes.has(a.code),
    ).length;
    const secretUnlockedCount = triggers.filter((t) => unlockedCodes.has(t.code)).length;
    const totalAll = totalCatalog + triggers.length;
    const unlockedAll = unlockedCatalogCount + secretUnlockedCount;
    const globalBar = renderProgressBar(unlockedAll, totalAll, 14);

    const lines: string[] = [];

    if (filter === "secret") {
      if (triggers.length === 0) {
        lines.push("*Aucun succès secret configuré pour le moment.*");
      } else {
        for (const t of triggers.slice(0, 12)) {
          const done = unlockedCodes.has(t.code);
          lines.push(
            done
              ? `✅ 🕵️ **${t.code}** — ${t.description ?? "Succès secret débloqué !"}`
              : `🔒 🕵️ **??? (Succès secret)** — *Indice caché jusqu'au déblocage*`,
          );
        }
      }
    } else {
      const items =
        filter === "all"
          ? ACHIEVEMENT_CATALOG
          : ACHIEVEMENT_CATALOG.filter((a) => a.category === filter);

      for (const item of items.slice(0, 12)) {
        const done = unlockedCodes.has(item.code);
        const r = RARITY_META[item.rarity];
        const cur = item.metric ? (metrics[item.metric] ?? 0) : 0;
        const prog =
          !done && item.target
            ? ` · \`${renderProgressBar(cur, item.target, 6)}\` ${cur.toLocaleString("fr-FR")}/${item.target.toLocaleString("fr-FR")}`
            : "";
        const titleTag = item.titleReward ? ` · 🏷️ *${item.titleReward}*` : "";
        lines.push(
          `${done ? "✅" : "⬜"} ${r.emoji} ${item.icon} **${item.name}** *(+${formatZeni(item.zeniReward, "fr")}${titleTag})*${prog}`,
        );
      }
    }

    const filterRow1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
      (["all", "chat", "voice", "progression", "streak"] as const).map((k) =>
        new ButtonBuilder()
          .setCustomId(`trophees:cat:${userId}:${k}`)
          .setLabel(k === "all" ? "Tous" : CATEGORY_LABELS[k].label)
          .setEmoji(k === "all" ? "🏆" : CATEGORY_LABELS[k].emoji)
          .setStyle(filter === k ? ButtonStyle.Primary : ButtonStyle.Secondary),
      ),
    );
    const filterRow2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
      ...(["economy", "community", "secret"] as const).map((k) =>
        new ButtonBuilder()
          .setCustomId(`trophees:cat:${userId}:${k}`)
          .setLabel(CATEGORY_LABELS[k].label)
          .setEmoji(CATEGORY_LABELS[k].emoji)
          .setStyle(filter === k ? ButtonStyle.Primary : ButtonStyle.Secondary),
      ),
      new ButtonBuilder()
        .setLabel("Profil Web")
        .setEmoji("🐉")
        .setStyle(ButtonStyle.Link)
        .setURL(`https://dragonballfr.com/profile/${userId}?member=1`),
    );

    return new ContainerBuilder()
      .setAccentColor(0xa855f7)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `### 🏆 Vitrine des Trophées & Succès\n\`${globalBar}\` **${unlockedAll} / ${totalAll}** débloqués *(dont ${secretUnlockedCount} secrets)*\n\n${lines.join("\n")}`,
        ),
      )
      .addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
      )
      .addActionRowComponents(filterRow1, filterRow2);
  }

  @Slash({ name: "trophees", description: "Voir tes succès, raretés, récompenses et progression" })
  async trophees(interaction: CommandInteraction) {
    const container = await this.buildTropheesContainer(interaction.user.id, "all");
    await interaction.reply({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
    });
  }

  @ButtonComponent({
    id: /^trophees:cat:\d+:(all|chat|voice|progression|streak|economy|community|secret)$/,
  })
  async onFilter(interaction: ButtonInteraction) {
    const [, , ownerId, cat] = interaction.customId.split(":");
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "Tape `/trophees` pour consulter ta propre vitrine !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const container = await this.buildTropheesContainer(ownerId, cat as FilterKey);
    await interaction.update({ flags: MessageFlags.IsComponentsV2, components: [container] });
  }
}
