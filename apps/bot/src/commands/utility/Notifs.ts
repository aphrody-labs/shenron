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
import {
  RewardsProgressionService,
  type NotifCategory,
  type NotifDeliveryMode,
  type UserNotifPrefs,
} from "~/services/RewardsProgressionService";
import { buildCapsuleDropV2 } from "~/lib/notifications-v2";
import { formatZeni } from "@aphrody/shenron-config/zeni";

const MODE_LABELS: Record<NotifDeliveryMode, string> = {
  public: "📢 Salon",
  dm: "📩 MP",
  silent: "🔕 Silencieux",
};

const CATEGORIES: ReadonlyArray<{ key: NotifCategory; label: string; emoji: string }> = [
  { key: "level_up", label: "Niveaux", emoji: "⚡" },
  { key: "achievements", label: "Succès", emoji: "🏆" },
  { key: "daily", label: "Daily & Séries", emoji: "🔥" },
  { key: "drops", label: "Capsules", emoji: "💊" },
  { key: "community", label: "Communauté", emoji: "🐉" },
];

function renderPrefsContainer(prefs: UserNotifPrefs): ContainerBuilder {
  const lines = CATEGORIES.map(
    (c) => `${c.emoji} **${c.label}** — ${MODE_LABELS[prefs[c.key]]}`,
  ).join("\n");

  return new ContainerBuilder()
    .setAccentColor(0xf59e0b)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `### 🔔 Tes préférences de notifications\nClique sur une catégorie pour basculer entre **Salon public**, **MP (DM)** et **Silencieux**.\n\n${lines}`,
      ),
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        CATEGORIES.map((c) =>
          new ButtonBuilder()
            .setCustomId(`notifs:toggle:${c.key}`)
            .setLabel(c.label)
            .setEmoji(c.emoji)
            .setStyle(
              prefs[c.key] === "silent"
                ? ButtonStyle.Danger
                : prefs[c.key] === "dm"
                  ? ButtonStyle.Primary
                  : ButtonStyle.Secondary,
            ),
        ),
      ),
    );
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class NotifsCommands {
  constructor(@inject(RewardsProgressionService) private rewards: RewardsProgressionService) {}

  @Slash({ name: "notifs", description: "Choisir comment recevoir tes notifications Shenron" })
  async notifs(interaction: CommandInteraction) {
    const prefs = await this.rewards.getNotifPrefs(interaction.user.id);
    await interaction.reply({
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      components: [renderPrefsContainer(prefs)],
    });
  }

  @ButtonComponent({ id: /^notifs:toggle:(level_up|achievements|daily|drops|community)$/ })
  async onTogglePref(interaction: ButtonInteraction) {
    const category = interaction.customId.split(":")[2] as NotifCategory;
    const prefs = await this.rewards.cycleNotifPref(interaction.user.id, category);
    await interaction.update({
      flags: MessageFlags.IsComponentsV2,
      components: [renderPrefsContainer(prefs)],
    });
  }

  @ButtonComponent({ id: /^notif:ki:\d+$/ })
  async onGiveKi(interaction: ButtonInteraction) {
    const targetId = interaction.customId.split(":")[2]!;
    const res = await this.rewards.tryGiveKi(interaction.message.id, interaction.user.id, targetId);
    if (!res.ok) {
      await interaction.reply({
        content: res.reason ?? "Action impossible.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const bonusText =
      res.zeniReward && res.zeniReward > 0
        ? ` et lui offre **${formatZeni(res.zeniReward, "fr")}**`
        : "";
    await interaction.reply({
      content: `⚡ Tu as envoyé ton Ki à <@${targetId}>${bonusText} !`,
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: /^capsule:claim:[a-z0-9_]+$/i })
  async onClaimCapsule(interaction: ButtonInteraction) {
    const dropId = interaction.customId.slice("capsule:claim:".length);
    const res = await this.rewards.claimCapsule(dropId, interaction.user.id);
    if (!res.ok || !res.capsule) {
      await interaction.reply({
        content: res.reason ?? "Capsule indisponible.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    // Update the Capsule Corp V2 card in place
    const updatedCard = buildCapsuleDropV2({
      dropId: res.capsule.dropId,
      zeniAmount: res.capsule.zeniAmount,
      maxClaimers: res.capsule.maxClaimers,
      claimers: res.capsule.claimers,
    });
    await interaction.message.edit({ components: updatedCard.components }).catch(() => {});

    const senzuLine = res.wonSenzu
      ? "\n🌿 **BONUS RARE : +1 Haricot Senzu** trouvé dans la capsule !"
      : "";
    await interaction.reply({
      content: `💊 Tu as attrapé la Capsule Corp et gagné **${formatZeni(res.zeniAwarded ?? 0, "fr")}** !${senzuLine}`,
      flags: MessageFlags.Ephemeral,
    });
  }
}
