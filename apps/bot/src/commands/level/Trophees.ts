// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash } from "discordx";
import { type ButtonInteraction, type CommandInteraction } from "discord.js";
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
import {
  actions,
  button,
  card,
  edit,
  link,
  reply,
  separator,
  text,
  type ContainerChild,
  type UiMessage,
} from "~/ui";

type FilterKey = "all" | AchievementCategory;
const PAGE_SIZE = 10;

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class TropheesCommands {
  constructor(
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
    @inject(AchievementService) private achService: AchievementService,
  ) {}

  private async buildTropheesCard(userId: string, filter: FilterKey, page = 1): Promise<UiMessage> {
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

    const allLines: string[] = [];

    if (filter === "secret") {
      if (triggers.length === 0) {
        allLines.push("*Aucun succès secret configuré pour le moment.*");
      } else {
        for (const t of triggers) {
          const done = unlockedCodes.has(t.code);
          allLines.push(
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

      for (const item of items) {
        const done = unlockedCodes.has(item.code);
        const r = RARITY_META[item.rarity];
        const cur = item.metric ? (metrics[item.metric] ?? 0) : 0;
        const prog =
          !done && item.target
            ? ` · \`${renderProgressBar(cur, item.target, 6)}\` ${cur.toLocaleString("fr-FR")}/${item.target.toLocaleString("fr-FR")}`
            : "";
        const titleTag = item.titleReward ? ` · 🏷️ *${item.titleReward}*` : "";
        allLines.push(
          `${done ? "✅" : "⬜"} ${r.emoji} ${item.icon} **${item.name}** *(+${formatZeni(item.zeniReward, "fr")}${titleTag})*${prog}`,
        );
      }
    }

    const totalPages = Math.max(1, Math.ceil(allLines.length / PAGE_SIZE));
    const currentPage = Math.max(1, Math.min(page, totalPages));
    const start = (currentPage - 1) * PAGE_SIZE;
    const pageLines = allLines.slice(start, start + PAGE_SIZE);

    const filterRow1 = actions(
      ...(["all", "chat", "voice", "progression", "streak"] as const).map((k) =>
        button({
          id: `trophees:cat:${userId}:${k}:1`,
          label: k === "all" ? "Tous" : CATEGORY_LABELS[k].label,
          emoji: k === "all" ? "🏆" : CATEGORY_LABELS[k].emoji,
          style: filter === k ? "primary" : "secondary",
        }),
      ),
    );
    const filterRow2 = actions(
      ...(["economy", "community", "secret"] as const).map((k) =>
        button({
          id: `trophees:cat:${userId}:${k}:1`,
          label: CATEGORY_LABELS[k].label,
          emoji: CATEGORY_LABELS[k].emoji,
          style: filter === k ? "primary" : "secondary",
        }),
      ),
      link({
        label: "Profil Web",
        url: `https://dragonballfr.com/profile/${userId}?member=1`,
        emoji: "🐉",
      }),
    );

    const actionRows = [filterRow1, filterRow2];
    if (totalPages > 1) {
      actionRows.push(
        actions(
          button({
            id: `trophees:cat:${userId}:${filter}:${Math.max(1, currentPage - 1)}`,
            label: "Précédent",
            emoji: "◀️",
            style: "secondary",
            disabled: currentPage <= 1,
          }),
          button({
            id: "trophees:page:info",
            label: `Page ${currentPage} / ${totalPages}`,
            style: "secondary",
            disabled: true,
          }),
          button({
            id: `trophees:cat:${userId}:${filter}:${Math.min(totalPages, currentPage + 1)}`,
            label: "Suivant",
            emoji: "▶️",
            style: "secondary",
            disabled: currentPage >= totalPages,
          }),
        ),
      );
    }

    return {
      public: true,
      components: [
        card({
          accent: 0xa855f7,
          title: "🏆 Vitrine des Trophées & Succès",
          lines: [
            `\`${globalBar}\` **${unlockedAll} / ${totalAll}** débloqués *(dont ${secretUnlockedCount} secrets)*`,
          ],
          blocks: [
            separator({ spacing: "small", divider: true }),
            text(pageLines.join("\n") || "*Aucun trophée dans cette catégorie.*"),
          ],
          actions: actionRows,
        }),
      ],
    };
  }

  @Slash({ name: "trophees", description: "Voir tes succès, raretés, récompenses et progression" })
  async trophees(interaction: CommandInteraction) {
    const msg = await this.buildTropheesCard(interaction.user.id, "all", 1);
    await reply(interaction, msg);
  }

  @ButtonComponent({
    id: /^trophees:cat:\d+:(all|chat|voice|progression|streak|economy|community|secret)(?::\d+)?$/,
  })
  async onFilter(interaction: ButtonInteraction) {
    const parts = interaction.customId.split(":");
    const ownerId = parts[2]!;
    const cat = parts[3] as FilterKey;
    const page = parts[4] ? Number.parseInt(parts[4], 10) || 1 : 1;
    if (interaction.user.id !== ownerId) {
      await reply(
        interaction,
        card({
          accent: "staff",
          lines: ["Tape `/trophees` pour consulter ta propre vitrine !"],
        }),
      );
      return;
    }
    await interaction.deferUpdate();
    const msg = await this.buildTropheesCard(ownerId, cat, page);
    await edit(interaction, msg);
  }
}
