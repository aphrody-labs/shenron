// SPDX-License-Identifier: Apache-2.0
/**
 * Interactive Warrior Hub (`/hub`): single Components V2 message allowing a member
 * to switch smoothly between Profile 2x, Balance 2x, active XP Boosts, Trophies,
 * and Race status in one tap, also wired from `/profil` quick-navigation buttons.
 */
import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash } from "discordx";
import {
  type ButtonInteraction,
  type CommandInteraction,
  type GuildMember,
  type User,
} from "discord.js";
import { DEFAULT_PUBLIC_ORIGINS, resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import { RACES, getRace } from "@aphrody/shenron-config/races";
import { formatXP } from "@aphrody/shenron-config/xp";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { LevelService } from "~/services/LevelService";
import { EconomyService } from "~/services/EconomyService";
import { CardService } from "~/services/CardService";
import { SettingsService } from "~/services/SettingsService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { AchievementService } from "~/services/AchievementService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { BackendClient } from "~/lib/backend-client";
import { discordLocalizations, interactionLang, t } from "~/lib/i18n";
import { levelForXP } from "~/lib/xp";
import {
  DEFAULT_LEVEL_RACE,
  memberRaceId,
  raceLevelRoleAt,
  tierEntitlement,
} from "~/lib/race-levels";
import { boosterXpMultiplier } from "~/lib/booster";
import {
  bestRoleMultiplier,
  formatMultiplier,
  isNight,
  loadMessageXpConfig,
  loadVoiceBaseGain,
  loadXpBoostConfig,
  messageBoost,
  statusRatio,
  voiceBoost,
  voiceChannelContext,
  voicePresencesByChannel,
} from "~/lib/xp-boosts";
import { formatSenzuBoostRemaining } from "~/lib/fusion-synergy";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";
import { ACHIEVEMENT_CATALOG, RARITY_META, renderProgressBar } from "~/lib/achievements-catalog";
import { renderCardOnPool } from "~/render";
import {
  actions,
  button,
  canvasFile,
  card,
  edit,
  link,
  reply,
  separator,
  text,
  type ContainerChild,
  type UiMessage,
} from "~/ui";

export type HubTab = "profile" | "balance" | "boosts" | "trophies" | "race" | "cards";

function publicSiteBase(): string {
  const raw = resolveSiteUrl(process.env).replace(/\/+$/, "");
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i.test(raw)
    ? DEFAULT_PUBLIC_ORIGINS.site
    : raw;
}

export function buildHubNavRow(userId: string, active: HubTab) {
  return actions(
    button({
      id: `hub:tab:${userId}:profile`,
      label: "Profil",
      emoji: "🪪",
      style: active === "profile" ? "primary" : "secondary",
      disabled: active === "profile",
    }),
    button({
      id: `hub:tab:${userId}:balance`,
      label: "Solde",
      emoji: "💰",
      style: active === "balance" ? "primary" : "secondary",
      disabled: active === "balance",
    }),
    button({
      id: `hub:tab:${userId}:boosts`,
      label: "Boosts",
      emoji: "⚡",
      style: active === "boosts" ? "primary" : "secondary",
      disabled: active === "boosts",
    }),
    button({
      id: `hub:tab:${userId}:trophies`,
      label: "Trophées",
      emoji: "🏆",
      style: active === "trophies" ? "primary" : "secondary",
      disabled: active === "trophies",
    }),
    button({
      id: `hub:tab:${userId}:race`,
      label: "Race",
      emoji: "🐉",
      style: active === "race" ? "primary" : "secondary",
      disabled: active === "race",
    }),
  );
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class HubCommands {
  constructor(
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(CardService) private cards: CardService,
    @inject(SettingsService) private settings: SettingsService,
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
    @inject(AchievementService) private achService: AchievementService,
    @inject(FusionSynergyService) private fusionSynergy: FusionSynergyService,
    @inject(BackendClient) private backend: BackendClient,
  ) {}

  @Slash({
    name: "hub",
    nameLocalizations: discordLocalizations("commands.hub.name"),
    description: "Ouvrir le Hub Guerrier interactif (profil, solde, boosts, trophées, race)",
    descriptionLocalizations: discordLocalizations("commands.hub.description"),
  })
  async hub(interaction: CommandInteraction): Promise<void> {
    await interaction.deferReply();
    try {
      const msg = await this.renderTab(
        interaction.user,
        interaction.inCachedGuild() ? interaction.member : null,
        interaction,
        "profile",
      );
      await edit(interaction, msg);
    } catch (err) {
      logger.error({ err }, "Failed to render /hub");
      await edit(
        interaction,
        card({
          accent: "error",
          lines: ["Impossible d'ouvrir le Hub Guerrier pour le moment. Réessaie dans un instant."],
        }),
      );
    }
  }

  @ButtonComponent({ id: /^hub:tab:\d+:(profile|balance|boosts|trophies|race|cards)$/ })
  async onTab(interaction: ButtonInteraction): Promise<void> {
    const parts = interaction.customId.split(":");
    const ownerId = parts[2] ?? "";
    const tab = (parts[3] ?? "profile") as HubTab;

    if (interaction.user.id !== ownerId) {
      const lang = interactionLang(interaction);
      await reply(interaction, card({ accent: "staff", lines: [t(lang, "ui.notYours")] }));
      return;
    }

    await interaction.deferUpdate();
    try {
      const msg = await this.renderTab(
        interaction.user,
        interaction.inCachedGuild() ? interaction.member : null,
        interaction,
        tab,
      );
      await edit(interaction, msg);
    } catch (err) {
      logger.error({ err, tab }, "Failed to switch /hub tab");
    }
  }

  async renderTab(
    user: User,
    member: GuildMember | null,
    interaction: CommandInteraction | ButtonInteraction,
    tab: HubTab,
  ): Promise<UiMessage> {
    const siteBase = publicSiteBase();
    const navRow = buildHubNavRow(user.id, tab);
    const webRow = actions(
      button({
        id: `hub:tab:${user.id}:cards`,
        label: "Card Warriors",
        emoji: "🃏",
        style: tab === "cards" ? "primary" : "secondary",
        disabled: tab === "cards",
      }),
      link({ label: "Studio Profil", url: `${siteBase}/profile/${user.id}`, emoji: "🎨" }),
      link({ label: "Boutique", url: `${siteBase}/shop`, emoji: "🏪" }),
      link({ label: "Classement", url: `${siteBase}/leaderboard`, emoji: "🏆" }),
    );

    if (tab === "cards") {
      const cw = await this.backend
        .requestSite<{
          found?: boolean;
          profile?: {
            elo?: number;
            pvpWins?: number;
            pvpLosses?: number;
            uniqueCards?: number;
            totalCards?: number;
            aiLevelCleared?: number;
            dojo?: string | null;
            boosterTickets?: number;
          };
        }>(`/api/card-warriors/player/${encodeURIComponent(user.id)}`)
        .catch(() => null);
      const p = cw?.profile;
      const lines = p
        ? [
            `⚔️ **Elo PvP :** **${p.elo ?? 1000}** · **${p.pvpWins ?? 0}V / ${p.pvpLosses ?? 0}D**`,
            `🃏 **Collection :** **${p.uniqueCards ?? 0}** cartes uniques (${p.totalCards ?? 0} au total)`,
            `🗺️ **Campagne IA :** Niveau **${p.aiLevelCleared ?? 0} / 100**` +
              (p.dojo ? ` · **Dojo :** ${p.dojo}` : ""),
            ...(typeof p.boosterTickets === "number"
              ? [`🎟️ **Tickets Booster :** **${p.boosterTickets}**`]
              : []),
          ]
        : [
            "Tu n'as pas encore commencé ton aventure **Dragon Ball Card Warriors** !",
            "Ouvre ton deck de départ gratuit et affronte l'IA ou les membres du serveur sur **dragonballfr.com/card-warriors**.",
          ];
      const cwLinks = actions(
        link({ label: "Arène PvP", url: `${siteBase}/card-warriors?tab=pvp`, emoji: "⚔️" }),
        link({ label: "Ouvrir Boosters", url: `${siteBase}/card-warriors?tab=shop`, emoji: "🎁" }),
        link({ label: "Collection", url: `${siteBase}/card-warriors?tab=collection`, emoji: "🃏" }),
      );
      return {
        components: [
          card({
            accent: 0xf59e0b,
            title: `🃏 Card Warriors · ${user.displayName ?? user.username}`,
            lines,
            blocks: [separator({ spacing: "small", divider: true }), navRow],
            footer: "Hub Guerrier DBFR · Card Warriors",
            actions: cwLinks,
          }),
        ],
        files: [],
      };
    }

    if (tab === "profile") {
      const [data, fusion, rank, cardPrefs] = await Promise.all([
        this.levels.getUser(user.id),
        this.eco.getFusion(user.id),
        this.levels.rankOf(user.id),
        this.backend.rpcOr<{
          style?: {
            layout?: string | null;
            avatarFrame?: string | null;
            xpGauge?: string | null;
            bannerOverlay?: string | null;
            stickers?: string[] | null;
            stats?: string[] | null;
            quoteId?: string | null;
            quoteText?: string | null;
            arcTheme?: string | null;
          } | null;
          displayTitle?: string | null;
          displayBadge?: string | null;
          achievementsCount?: number;
          inventoryCount?: number;
        } | null>("profileSync.getCardPrefs", { userId: user.id }, null),
      ]);

      const xp = data?.xp ?? 0;
      const zeni = data?.zeni ?? 0;
      const messageCount = data?.messageCount ?? 0;
      const raceDef = getRace(data?.race);
      const userLevel = levelForXP(xp);
      const effectiveRaceId = raceDef?.id ?? (member ? memberRaceId(member) : null);
      const tierRoleId = effectiveRaceId ? raceLevelRoleAt(effectiveRaceId, userLevel) : null;
      const tierDiscordRole = tierRoleId ? interaction.guild?.roles?.cache?.get(tierRoleId) : null;

      const buffer = await this.cards.render({
        discordUser: user,
        xp,
        zeni,
        messageCount,
        cardKey: data?.equippedCard ?? null,
        bannerKey: data?.equippedBanner ?? null,
        style: cardPrefs?.style ?? null,
        achievementsCount: cardPrefs?.achievementsCount ?? 0,
        inventoryCount: cardPrefs?.inventoryCount ?? 0,
        badge: cardPrefs?.displayBadge ?? data?.equippedBadge ?? null,
        title: cardPrefs?.displayTitle ?? data?.equippedTitle ?? null,
        race: raceDef
          ? {
              id: raceDef.id,
              label: raceDef.name,
              emoji: raceDef.emoji,
              accent: `#${raceDef.color.toString(16).padStart(6, "0")}`,
            }
          : null,
        tier: tierDiscordRole ? { label: tierDiscordRole.name } : null,
        fused: Boolean(fusion),
        rank,
        locale: "fr",
        episodeFrame: false,
      });

      const img = canvasFile(
        buffer,
        `hub-profil-${user.id}.png`,
        `Carte de profil de ${user.displayName ?? user.username}`,
      );

      return {
        components: [
          card({
            accent: "level",
            title: `🐉 Hub Guerrier · ${user.displayName ?? user.username}`,
            media: {
              url: img.url,
              description: `Carte de profil de ${user.displayName ?? user.username}`,
            },
            blocks: [navRow],
            footer: "Hub Guerrier DBFR · bascule d'un clic entre tes modules",
            actions: webRow,
          }),
        ],
        files: [img.file],
      };
    }

    if (tab === "balance") {
      const [bal, fusion, ratios, inv, rank] = await Promise.all([
        this.eco.getBalance(user.id),
        this.eco.getFusion(user.id),
        this.eco.fusionRatios(),
        this.eco.listInventory(user.id),
        this.levels.rankOf(user.id),
      ]);
      const partnerId = fusion?.userA === user.id ? fusion.userB : fusion?.userA;

      const rendered = await renderCardOnPool("balance", {
        name: user.displayName ?? user.username,
        avatarUrl: user.displayAvatarURL({ extension: "png", size: 256, forceStatic: true }),
        zeni: bal,
        stats: [
          { label: "Inventaire", value: String(inv.length), tone: "neutral" },
          { label: "Rang", value: rank ? `#${rank}` : "—", tone: "warn" },
          {
            label: "Fusion",
            value: partnerId ? "Active" : "Solo",
            tone: partnerId ? "good" : "info",
          },
        ],
        labels: { zeni: "Zéni" },
      }).catch(() => null);

      const img = rendered
        ? canvasFile(
            rendered.buffer,
            `hub-solde-${user.id}.png`,
            `Solde de ${user.displayName ?? user.username}`,
          )
        : null;

      const lines = [
        `**Solde actuel :** ${formatZeni(bal, "fr")}  ·  **Objets possédés :** ${inv.length}`,
        partnerId
          ? `💫 **Union Fusion :** <@${partnerId}> (bonus Zéni ×${ratios.zeni.toFixed(2)})`
          : "Astuce : utilise `/daily` chaque jour et `/shop` pour équiper de nouvelles parures.",
      ];

      return {
        components: [
          card({
            accent: "economy",
            title: `💰 Porte-Zéni · ${user.displayName ?? user.username}`,
            lines,
            media: img
              ? { url: img.url, description: `Solde de ${user.displayName ?? user.username}` }
              : undefined,
            blocks: [navRow],
            footer: "Hub Guerrier DBFR · économie Capsule Corp",
            actions: webRow,
          }),
        ],
        files: img ? [img.file] : [],
      };
    }

    if (tab === "boosts") {
      const now = Date.now();
      const [cfg, userRow, xpMsgCfg, voiceBase, senzu] = await Promise.all([
        loadXpBoostConfig(this.settings),
        this.levels.getUser(user.id),
        loadMessageXpConfig(this.settings),
        loadVoiceBaseGain(this.settings),
        this.fusionSynergy
          .getActiveSenzuBoost(user.id, now)
          .catch(() => ({ active: false, multiplier: 1, untilMs: null })),
      ]);

      const roleMultiplier = member?.roles
        ? bestRoleMultiplier(
            (roleId) => member.roles.cache.has(roleId),
            await this.settings.getXpBoostRoles(),
            await boosterXpMultiplier(member, this.settings),
            tierEntitlement(
              levelForXP(userRow?.xp ?? 0),
              memberRaceId(member) ?? DEFAULT_LEVEL_RACE,
            ),
          )
        : 1;

      const base = {
        roleMultiplier,
        race: userRow?.race,
        raceBoostUntil:
          userRow?.raceBoostUntil instanceof Date
            ? userRow.raceBoostUntil.getTime()
            : typeof userRow?.raceBoostUntil === "number"
              ? userRow.raceBoostUntil
              : 0,
        now,
      };
      const msgBoost = messageBoost(base, cfg);
      const lines = [
        `**Écrit :** **${formatMultiplier(msgBoost.total)}** (${formatXP(xpMsgCfg.min, "fr")}–${formatXP(xpMsgCfg.max, "fr")} XP / msg)`,
      ];

      const channelId = member?.voice?.channelId;
      if (channelId && interaction.guild) {
        const hubId =
          (await this.settings.getRaw("channel.vocal_tempo_hub"))?.trim() || env.VOCAL_TEMPO_HUB_ID;
        const presences = voicePresencesByChannel(interaction.guild, hubId).get(channelId) ?? [];
        const ctx = voiceChannelContext(presences, cfg, now);
        const me = ctx.earners.find((p) => p.userId === user.id);
        if (me) {
          const vb = voiceBoost({ ...base, status: me.status, channel: ctx }, cfg);
          lines.push(
            `**Vocal (<#${channelId}>) :** **${formatMultiplier(vb.total)}** · **${formatXP(Math.floor(voiceBase.perMinute * vb.total), "fr")} XP/min**`,
          );
        } else {
          const present = presences.find((p) => p.userId === user.id);
          const muted = present && statusRatio(present.status, cfg) === 0;
          lines.push(
            muted
              ? `**Vocal (<#${channelId}>) :** micro/casque coupé (aucun gain en cours)`
              : `**Vocal (<#${channelId}>) :** en attente de ${cfg.voice.minMembers} membres actifs`,
          );
        }
      } else {
        lines.push("**Vocal :** rejoins un salon vocal pour activer le gain d'XP par minute.");
      }

      if (senzu.active && senzu.untilMs) {
        lines.push(
          `🔥 **Éveil Senzu actif :** **${formatMultiplier(senzu.multiplier)} XP** (encore ${formatSenzuBoostRemaining(senzu.untilMs, now)})`,
        );
      }
      if (cfg.night.enabled) {
        lines.push(
          `🌙 **Nuit (${cfg.night.startHour}h–${cfg.night.endHour}h) :** écrit ${formatMultiplier(cfg.night.messageMultiplier)} · vocal ${formatMultiplier(cfg.night.voiceMultiplier)}${isNight(now, cfg) ? " (**en cours**)" : ""}`,
        );
      }

      return {
        components: [
          card({
            accent: "level",
            title: `⚡ Boosts d'XP actifs · ${user.displayName ?? user.username}`,
            lines,
            blocks: [separator({ spacing: "small", divider: true }), navRow],
            footer: `Plafond cumulé ${formatMultiplier(cfg.maxMultiplier)} · /boosts pour le détail complet`,
            actions: webRow,
          }),
        ],
        files: [],
      };
    }

    if (tab === "trophies") {
      const [{ unlockedCodes, metrics, totalCatalog }, triggers] = await Promise.all([
        this.rewards.getUserAchievementSummary(user.id),
        this.achService.list(),
      ]);
      const unlockedCatalog = ACHIEVEMENT_CATALOG.filter((a) => unlockedCodes.has(a.code));
      const secretUnlocked = triggers.filter((tr) => unlockedCodes.has(tr.code)).length;
      const totalAll = totalCatalog + triggers.length;
      const unlockedAll = unlockedCatalog.length + secretUnlocked;
      const bar = renderProgressBar(unlockedAll, totalAll, 14);

      const preview = ACHIEVEMENT_CATALOG.slice(0, 6).map((item) => {
        const done = unlockedCodes.has(item.code);
        const r = RARITY_META[item.rarity];
        const cur = item.metric ? (metrics[item.metric] ?? 0) : 0;
        const prog =
          !done && item.target
            ? ` · ${cur.toLocaleString("fr-FR")}/${item.target.toLocaleString("fr-FR")}`
            : "";
        return `${done ? "✅" : "⬜"} ${r.emoji} ${item.icon} **${item.name}** *(+${formatZeni(item.zeniReward, "fr")})*${prog}`;
      });

      const blocks: ContainerChild[] = [
        separator({ spacing: "small", divider: true }),
        text(preview.join("\n")),
        navRow,
      ];

      return {
        components: [
          card({
            accent: 0xfbbf24,
            title: `🏆 Trophées · ${unlockedAll}/${totalAll}`,
            lines: [
              `\`${bar}\` **${Math.round((unlockedAll / Math.max(1, totalAll)) * 100)} %** débloqués`,
              "Lance `/trophees` pour parcourir toutes les catégories et filtres.",
            ],
            blocks,
            footer: "Hub Guerrier DBFR · Hall des Accomplissements",
            actions: webRow,
          }),
        ],
        files: [],
      };
    }

    // tab === "race"
    const data = await this.levels.getUser(user.id);
    const xp = data?.xp ?? 0;
    const level = levelForXP(xp);
    const raceDef = getRace(data?.race);
    const effectiveRaceId = raceDef?.id ?? (member ? memberRaceId(member) : null);
    const tierRoleId = effectiveRaceId ? raceLevelRoleAt(effectiveRaceId, level) : null;
    const tierRole = tierRoleId ? interaction.guild?.roles?.cache?.get(tierRoleId) : null;

    const raceLines = raceDef
      ? [
          `${raceDef.emoji} **Race actuelle :** **${raceDef.name}**`,
          tierRole
            ? `✨ **Transformation débloquée :** **${tierRole.name}** (niveau ${level})`
            : `📈 **Niveau actuel :** ${level} (${formatXP(xp, "fr")} XP)`,
          "",
          "**Races jouables sur DBFR :**",
          Object.values(RACES)
            .map((r) => `${r.emoji} ${r.name}`)
            .join(" · "),
        ]
      : [
          "Tu n'as pas encore choisi de race Dragon Ball !",
          "",
          "**Races disponibles :**",
          Object.values(RACES)
            .map((r) => `${r.emoji} **${r.name}**`)
            .join(" · "),
          "",
          "Lance `/race` pour prêter allégeance à ta lignée et débloquer tes transformations.",
        ];

    return {
      components: [
        card({
          accent: raceDef ? raceDef.color : "brand",
          title: `🐉 Lignée & Transformations · ${user.displayName ?? user.username}`,
          lines: raceLines,
          blocks: [separator({ spacing: "small", divider: true }), navRow],
          footer: "Utilise /race pour changer de lignée ou consulter les paliers",
          actions: webRow,
        }),
      ],
      files: [],
    };
  }
}
