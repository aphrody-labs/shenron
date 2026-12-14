// SPDX-License-Identifier: Apache-2.0
/**
 * Discord Components V2 builders for Shenron notifications,
 * bundled activity cards, interactive Capsule Corp drops, and member actions.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
  type MessageCreateOptions,
} from "discord.js";
import { formatZeni } from "@aphrody/shenron-config/zeni";

const SITE_BASE = "https://dragonballfr.com";

export const NOTIF_ACCENT_COLORS: Record<string, number> = {
  level_up: 0xf59e0b,
  achievement_unlocked: 0xa855f7,
  first_message: 0x22c55e,
  daily_quest: 0x10b981,
  streak_milestone: 0xf97316,
  zeni_drop: 0x3b82f6,
  capsule_drop: 0x0ea5e9,
  zeni_game_win: 0xeab308,
  server_boost: 0xec4899,
  welcome: 0x22c55e,
  farewell: 0x64748b,
  sleepcall_start: 0x6366f1,
  sleepcall_end: 0x818cf8,
  weekly_recap: 0xf59e0b,
  fusion_rank_up: 0xec4899,
  fusion_combo_daily: 0xf43f5e,
  fusion_anniversary: 0xd946ef,
};

export interface V2NotificationOptions {
  event: string;
  title: string;
  body: string;
  footer?: string;
  accentColor?: number;
  avatarUrl?: string | null;
  userId?: string | null;
  showKiButton?: boolean;
  showProfileButton?: boolean;
  extraButtons?: ButtonBuilder[];
}

/** Builds a clean Components V2 Container payload with optional thumbnail & action buttons. */
export function buildV2Notification(opts: V2NotificationOptions): MessageCreateOptions {
  const color = opts.accentColor ?? NOTIF_ACCENT_COLORS[opts.event] ?? 0xf59e0b;
  const container = new ContainerBuilder().setAccentColor(color);

  const headerText = new TextDisplayBuilder().setContent(`### ${opts.title}\n${opts.body}`);

  if (opts.avatarUrl && /^https?:\/\//.test(opts.avatarUrl)) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(headerText)
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(opts.avatarUrl).setDescription("Avatar"),
        ),
    );
  } else {
    container.addTextDisplayComponents(headerText);
  }

  const buttons: ButtonBuilder[] = [];
  if (opts.showKiButton && opts.userId) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`notif:ki:${opts.userId}`)
        .setLabel("Féliciter (+Ki)")
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Secondary),
    );
  }
  if (opts.showProfileButton && opts.userId) {
    buttons.push(
      new ButtonBuilder()
        .setLabel("Voir le profil")
        .setEmoji("🐉")
        .setStyle(ButtonStyle.Link)
        .setURL(`${SITE_BASE}/profile/${opts.userId}?member=1`),
    );
  }
  if (opts.extraButtons?.length) {
    buttons.push(...opts.extraButtons.slice(0, Math.max(0, 5 - buttons.length)));
  }

  if (buttons.length > 0) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(buttons));
  }

  if (opts.footer) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${opts.footer}`));
  }

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [container],
  };
}

/**
 * Bundles multiple simultaneous notifications triggered by a single message
 * (e.g. daily reward + streak milestone + achievement unlock) into ONE clean V2 card
 * instead of spamming 3 separate embeds.
 */
export function buildBundledActivityV2(opts: {
  userId: string;
  userName: string;
  avatarUrl?: string | null;
  sections: Array<{ heading: string; detail: string }>;
}): MessageCreateOptions {
  const container = new ContainerBuilder().setAccentColor(0xf59e0b);

  const header = new TextDisplayBuilder().setContent(
    `### 🐉 Exploits de ${opts.userName}\n` +
      opts.sections.map((s) => `**${s.heading}**\n${s.detail}`).join("\n\n"),
  );

  if (opts.avatarUrl && /^https?:\/\//.test(opts.avatarUrl)) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(header)
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(opts.avatarUrl).setDescription(opts.userName),
        ),
    );
  } else {
    container.addTextDisplayComponents(header);
  }

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );
  container.addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`notif:ki:${opts.userId}`)
        .setLabel("Féliciter (+Ki)")
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setLabel("Profil & Succès")
        .setEmoji("🏆")
        .setStyle(ButtonStyle.Link)
        .setURL(`${SITE_BASE}/profile/${opts.userId}?member=1`),
    ),
  );

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [container],
  };
}

/** Builds an interactive Capsule Corp drop card where up to `maxClaimers` warriors can grab loot. */
export function buildCapsuleDropV2(opts: {
  dropId: string;
  zeniAmount: number;
  maxClaimers: number;
  claimers: string[];
  closed?: boolean;
}): MessageCreateOptions {
  const remaining = Math.max(0, opts.maxClaimers - opts.claimers.length);
  const isClosed = Boolean(opts.closed || remaining === 0);
  const container = new ContainerBuilder().setAccentColor(isClosed ? 0x64748b : 0x0ea5e9);

  const lines = [
    `### 💊 Capsule Corp larguée !`,
    isClosed
      ? `La capsule a été vidée !`
      : `Une capsule contenant **${formatZeni(opts.zeniAmount, "fr")}** vient d'atterrir ! Les **${opts.maxClaimers} premiers guerriers** se partagent le butin (+ chance de **Haricot Senzu** !).`,
  ];
  if (opts.claimers.length > 0) {
    lines.push(
      `\n**Récupérée par (${opts.claimers.length}/${opts.maxClaimers}) :** ${opts.claimers.map((id) => `<@${id}>`).join(", ")}`,
    );
  }

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")));

  if (!isClosed) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`capsule:claim:${opts.dropId}`)
          .setLabel(`Attraper la Capsule (${remaining} restante${remaining > 1 ? "s" : ""})`)
          .setEmoji("💊")
          .setStyle(ButtonStyle.Primary),
      ),
    );
  }

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [container],
  };
}
