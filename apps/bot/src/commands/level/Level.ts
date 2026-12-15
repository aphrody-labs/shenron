import {
  DEFAULT_PUBLIC_ORIGINS,
  discordEmbedAvatar,
  resolveSiteUrl,
} from "@aphrody/shenron-config/public-urls";
import { injectable, inject } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashOption } from "discordx";
import { userTransformer } from "~/lib/slash-user";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type APIEmbed,
  type CommandInteraction,
  type User,
} from "discord.js";
import { Pagination, PaginationResolver } from "@discordx/pagination";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { LevelService } from "~/services/LevelService";
import { EconomyService } from "~/services/EconomyService";
import { CardService } from "~/services/CardService";
import { LeaderboardService, type LeaderboardEntry } from "~/services/LeaderboardService";
import { logger } from "~/lib/logger";
import { levelForXP, xpProgress } from "~/lib/xp";
import { formatXP } from "@aphrody/shenron-config/xp";
import { DEFAULT_LEVEL_RACE, memberRaceId, tierEntitlement } from "~/lib/race-levels";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { fusionBonusLabel } from "~/lib/fusion-names";
import { SHENRON_THEME, SHENRON_SEPARATORS, renderProgressBar } from "~/lib/embeds";
import { SettingsService } from "~/services/SettingsService";
import { boosterXpMultiplier } from "~/lib/booster";
import { env } from "~/lib/env";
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
  type XpBoost,
} from "~/lib/xp-boosts";
import { BackendClient } from "~/lib/backend-client";
import { SiteProfileSyncService } from "~/services/SiteProfileSyncService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { formatSenzuBoostRemaining } from "~/lib/fusion-synergy";

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class LevelCommands {
  constructor(
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(CardService) private cards: CardService,
    @inject(LeaderboardService) private leaderboard: LeaderboardService,
    @inject(SettingsService) private settings: SettingsService,
    @inject(BackendClient) private backend: BackendClient,
    @inject(SiteProfileSyncService) private siteSync: SiteProfileSyncService,
    @inject(FusionSynergyService) private fusionSynergy: FusionSynergyService,
  ) {}

  /**
   * Détail des multiplicateurs d'XP du membre à cet instant. Répond aux
   * « pourquoi je ne monte pas ? » : chaque facteur est nommé, et une absence
   * de gain en vocal est expliquée.
   */
  @Slash({
    name: "boosts",
    description: "Tes multiplicateurs d'XP actifs : rôle, race, nuit, vocal à plusieurs, sleepcall",
  })
  async boosts(interaction: CommandInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const now = Date.now();
    const cfg = await loadXpBoostConfig(this.settings);
    const member = interaction.member;
    const user = await this.levels.getUser(interaction.user.id);
    const roleMultiplier = member?.roles
      ? bestRoleMultiplier(
          (roleId) => member.roles.cache.has(roleId),
          await this.settings.getXpBoostRoles(),
          await boosterXpMultiplier(member, this.settings),
          // Same eligibility as the real gains: a tier above the level does not count.
          tierEntitlement(levelForXP(user?.xp ?? 0), memberRaceId(member) ?? DEFAULT_LEVEL_RACE),
        )
      : 1;
    const base = {
      roleMultiplier,
      race: user?.race,
      raceBoostUntil:
        user?.raceBoostUntil instanceof Date
          ? user.raceBoostUntil.getTime()
          : typeof user?.raceBoostUntil === "number"
            ? user.raceBoostUntil
            : typeof user?.raceBoostUntil === "string"
              ? Date.parse(user.raceBoostUntil) || 0
              : 0,
      now,
    };
    // Mêmes lectures que les gains réels (MessageXP, VoiceXP).
    const { min: xpMin, max: xpMax, cooldownMs } = await loadMessageXpConfig(this.settings);
    const { perMinute } = await loadVoiceBaseGain(this.settings);

    const detail = (boost: XpBoost) =>
      boost.parts.length === 0
        ? "aucun bonus"
        : boost.parts.map((p) => `${p.label} ${formatMultiplier(p.value)}`).join(" · ") +
          (boost.capped ? ` · plafonné à ${formatMultiplier(cfg.maxMultiplier)}` : "");
    const percent = (n: number) => Math.round(n * 100);

    const message = messageBoost(base, cfg);
    const lines = [
      `**Écrit** : ${formatXP(xpMin, "fr")} à ${formatXP(xpMax, "fr")} XP par message, un gain toutes les ${Math.round(cooldownMs / 1000)} s`,
      `> ${formatMultiplier(message.total)} — ${detail(message)}`,
      "",
      `**Vocal** : ${formatXP(perMinute, "fr")} XP par minute avant bonus`,
    ];

    const channelId = member?.voice?.channelId;
    if (!channelId) {
      lines.push("> Tu n'es pas en vocal.");
    } else {
      const hubId =
        (await this.settings.getRaw("channel.vocal_tempo_hub"))?.trim() || env.VOCAL_TEMPO_HUB_ID;
      const presences = voicePresencesByChannel(interaction.guild, hubId).get(channelId) ?? [];
      const ctx = voiceChannelContext(presences, cfg, now);
      const me = ctx.earners.find((p) => p.userId === interaction.user.id);
      if (me) {
        const voice = voiceBoost({ ...base, status: me.status, channel: ctx }, cfg);
        lines.push(
          `> Dans <#${channelId}>${ctx.sleepcall ? " en **sleepcall**" : ""} : ${formatMultiplier(voice.total)}, soit **${formatXP(Math.floor(perMinute * voice.total), "fr")} XP/min** — ${detail(voice)}`,
        );
      } else {
        const present = presences.find((p) => p.userId === interaction.user.id);
        const reason = !present
          ? "salon exclu ou micro coupé par un modérateur"
          : statusRatio(present.status, cfg) === 0
            ? "micro ou casque coupé ne rapporte rien en ce moment"
            : `il faut au moins ${cfg.voice.minMembers} membres qui gagnent dans le salon`;
        lines.push(`> Dans <#${channelId}> : aucun gain pour l'instant (${reason}).`);
      }
    }

    const senzuBoost = await this.fusionSynergy
      .getActiveSenzuBoost(interaction.user.id, now)
      .catch(() => ({ active: false, multiplier: 1, untilMs: null }));
    if (senzuBoost.active && senzuBoost.untilMs) {
      lines.push(
        "",
        `🔥 **Éveil Senzu de Fusion actif :** **${formatMultiplier(senzuBoost.multiplier)} XP** supplémentaire (écrit & vocal · encore **${formatSenzuBoostRemaining(senzuBoost.untilMs, now)}**)`,
      );
    }

    const nightWindow = `${cfg.night.startHour} h à ${cfg.night.endHour} h`;
    lines.push(
      "",
      "**Bonus du serveur**",
      cfg.night.enabled
        ? `• Nuit, de ${nightWindow} : écrit ${formatMultiplier(cfg.night.messageMultiplier)}, vocal ${formatMultiplier(cfg.night.voiceMultiplier)}${isNight(now, cfg) ? " — **en cours**" : ""}`
        : "• Boost de nuit désactivé",
      cfg.sleepcall.enabled && cfg.night.enabled
        ? `• Sleepcall : la nuit, dès ${cfg.sleepcall.minMembers} en vocal, ${formatMultiplier(cfg.sleepcall.multiplier)} pour tous, micro et casque coupés compris`
        : "• Sleepcall désactivé",
      `• Vocal à plusieurs : +${percent(cfg.group.bonusPerMember)} % par membre en plus, jusqu'à ${formatMultiplier(cfg.group.maxMultiplier)}`,
      `• Micro coupé : ${percent(cfg.voice.mutedRatio)} % du gain · casque coupé : ${percent(cfg.voice.deafenedRatio)} %`,
    );

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.gold)
      .setTitle("⚡ Multiplicateurs d'XP")
      .setDescription(lines.join("\n"))
      .setFooter({
        text: `Rôle et booster ne se cumulent pas · plafond cumulé ${formatMultiplier(cfg.maxMultiplier)} · ${cfg.night.timezone}`,
      });
    await interaction.editReply({ embeds: [embed] });
  }

  @Slash({
    name: "profil",
    description: "Voir le profil d'un membre (carte image et statistiques détaillées)",
  })
  async profil(
    @SlashOption(
      {
        name: "membre",
        description: "Membre (défaut: vous)",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    target: User | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();
    try {
      const user = target ?? interaction.user;
      const data = await this.levels.getUser(user.id);
      const fusion = await this.eco.getFusion(user.id);
      const rank = await this.levels.rankOf(user.id);

      const xp = data?.xp ?? 0;
      const zeni = data?.zeni ?? 0;
      const messageCount = data?.messageCount ?? 0;

      // Même calcul que la carte et l'API : avant le premier palier, la barre
      // restait vide (le palier « 0 » n'existe pas et valait l'infini).
      const progress = xpProgress(xp);
      const currentLevel = progress.level;
      const nextThresh = progress.next;
      const nextXp = nextThresh ? nextThresh.xp : xp;

      const pbar = nextThresh
        ? renderProgressBar(progress.into, Math.max(1, progress.span), 12)
        : "▰▰▰▰▰▰▰▰▰▰▰▰ MAX";
      const ratios = await this.eco.fusionRatios();

      const partnerId = fusion?.userA === user.id ? fusion.userB : fusion?.userA;

      // Résolution exhaustive des parures équipées (titre, badge, couleur, bannière, préférences Studio site)
      const [titleItem, badgeItem, colorItem, bannerItem, cardPrefs] = await Promise.all([
        data?.equippedTitle ? this.eco.getShopItem(data.equippedTitle) : Promise.resolve(null),
        data?.equippedBadge ? this.eco.getShopItem(data.equippedBadge) : Promise.resolve(null),
        data?.equippedColor ? this.eco.getShopItem(data.equippedColor) : Promise.resolve(null),
        data?.equippedBanner ? this.eco.getShopItem(data.equippedBanner) : Promise.resolve(null),
        this.backend.rpcOr<{
          customBg?: {
            imageUrl: string;
            cropX?: number;
            cropY?: number;
            zoom?: number;
            opacity?: number;
            flipX?: boolean;
            filter?: string | null;
          } | null;
          style?: {
            layout?: string | null;
            avatarFrame?: string | null;
            xpGauge?: string | null;
            bannerOverlay?: string | null;
            stickers?: string[] | null;
            stats?: string[] | null;
            quoteId?: string | null;
            quoteText?: string | null;
          } | null;
          extraStats?: {
            knowledgeScore?: number | null;
            knowledgeRank?: number | null;
            raceLabel?: string | null;
            raceRank?: number | null;
            raceWarRank?: number | null;
            favoriteCharacter?: string | null;
            hatedCharacter?: string | null;
          } | null;
          favorites?: string[] | null;
          hatedList?: string[] | null;
          displayTitle?: string | null;
          displayBadge?: string | null;
          achievementsCount?: number;
          inventoryCount?: number;
        } | null>("profileSync.getCardPrefs", { userId: user.id }, null),
      ]);

      // Réconciliation opportuniste des rôles cosmétiques Discord si le profil a été modifié sur le site
      if (interaction.guild && data) {
        const guildMember =
          interaction.guild.members.cache.get(user.id) ??
          (await interaction.guild.members.fetch(user.id).catch(() => null));
        if (guildMember) {
          void this.siteSync
            .reconcileMemberRoles(guildMember, {
              color: data.equippedColor ?? null,
              title: data.equippedTitle ?? null,
              badge: data.equippedBadge ?? null,
            })
            .catch(() => {});
        }
      }
      let titleText = titleItem?.name ?? data?.equippedTitle ?? null;
      let badgeText = badgeItem
        ? (badgeItem.name.match(/[\u3400-\u9FFF]/)?.[0] ?? badgeItem.name)
        : (data?.equippedBadge ?? null);

      // Résolution de la couleur : priorité rôle Discord > meta.colorHex > hex direct > null (fallback thème)
      let colorHex: string | null = null;
      if (colorItem?.roleId && interaction.guild) {
        const role = interaction.guild.roles.cache.get(colorItem.roleId);
        if (role?.color) {
          colorHex = `#${role.color.toString(16).padStart(6, "0")}`;
        }
      }
      if (!colorHex && colorItem?.meta) {
        try {
          const parsed = JSON.parse(colorItem.meta);
          if (parsed.colorHex) colorHex = parsed.colorHex;
        } catch {}
      }
      if (
        !colorHex &&
        data?.equippedColor &&
        /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(data.equippedColor.trim())
      ) {
        colorHex = data.equippedColor.trim();
      }

      // Résolution du visuel de bannière équipé + fond personnalisé rogné sur le Studio du site
      const rawSiteBase = resolveSiteUrl(process.env).replace(/\/+$/, "");
      const isLoopback = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i.test(
        rawSiteBase,
      );
      const siteBase = isLoopback ? DEFAULT_PUBLIC_ORIGINS.site : rawSiteBase;

      // Repli automatique sur l'API JSON publique du site si la RPC locale ne renvoie pas
      // les préférences Studio (ex. transport HTTP vers le backend Rust ou prefs vides).
      let effectiveCardPrefs = cardPrefs;
      const needsSiteFallback =
        !effectiveCardPrefs ||
        (!effectiveCardPrefs.customBg && !effectiveCardPrefs.style) ||
        !effectiveCardPrefs.extraStats;
      if (needsSiteFallback) {
        try {
          const prefRes = await fetch(
            `${siteBase}/api/profile-card/${encodeURIComponent(user.id)}?format=json&ts=${Date.now()}`,
            {
              headers: {
                accept: "application/json",
                "user-agent": "ShenronBot/1.0 (+https://dragonballfr.com)",
              },
              signal: AbortSignal.timeout(3_500),
            },
          );
          if (prefRes.ok) {
            const json = (await prefRes.json()) as {
              customBg?: NonNullable<typeof cardPrefs>["customBg"];
              style?: NonNullable<typeof cardPrefs>["style"];
              extraStats?: NonNullable<typeof cardPrefs>["extraStats"];
              favorites?: string[] | null;
              hatedList?: string[] | null;
              quoteText?: string | null;
              displayTitle?: string | null;
              displayBadge?: string | null;
              colorHex?: string | null;
              achievementsCount?: number;
              inventoryCount?: number;
            };
            const mergedStyle =
              json.style || effectiveCardPrefs?.style
                ? {
                    ...effectiveCardPrefs?.style,
                    ...json.style,
                    ...(json.quoteText ? { quoteText: json.quoteText } : {}),
                  }
                : null;
            effectiveCardPrefs = {
              customBg: json.customBg ?? effectiveCardPrefs?.customBg ?? null,
              style: mergedStyle,
              extraStats: json.extraStats ?? effectiveCardPrefs?.extraStats ?? null,
              favorites: json.favorites ?? effectiveCardPrefs?.favorites ?? null,
              hatedList: json.hatedList ?? effectiveCardPrefs?.hatedList ?? null,
              displayTitle: json.displayTitle ?? effectiveCardPrefs?.displayTitle ?? null,
              displayBadge: json.displayBadge ?? effectiveCardPrefs?.displayBadge ?? null,
              achievementsCount:
                json.achievementsCount ?? effectiveCardPrefs?.achievementsCount ?? 0,
              inventoryCount: json.inventoryCount ?? effectiveCardPrefs?.inventoryCount ?? 0,
            };
            if (!colorHex && json.colorHex) {
              colorHex = json.colorHex;
            }
          }
        } catch (err) {
          logger.warn({ err, userId: user.id }, "[profil] site Studio JSON fallback failed");
        }
      }
      if (!titleItem && effectiveCardPrefs?.displayTitle) {
        titleText = effectiveCardPrefs.displayTitle;
      }
      if (!badgeItem && effectiveCardPrefs?.displayBadge) {
        badgeText =
          effectiveCardPrefs.displayBadge.match(/[\u3400-\u9FFF]/)?.[0] ??
          effectiveCardPrefs.displayBadge;
      }

      const resolveMediaRef = (rawUrl: string): string => {
        const trimmed = rawUrl.trim();
        if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) return trimmed;
        if (trimmed.startsWith("/banners/")) return `assets${trimmed}`;
        if (trimmed.startsWith("/assets/banners/")) return trimmed.slice(1);
        if (trimmed.startsWith("/api/wiki-assets/")) {
          return `https://cdn.dragonballfr.com/assets/wiki/${trimmed.slice("/api/wiki-assets/".length)}`;
        }
        if (trimmed.startsWith("/")) return `${siteBase}${trimmed}`;
        return trimmed;
      };

      const customBg = effectiveCardPrefs?.customBg?.imageUrl
        ? {
            ...effectiveCardPrefs.customBg,
            imageUrl: resolveMediaRef(effectiveCardPrefs.customBg.imageUrl),
          }
        : null;

      let bannerPath: string | null = null;
      if (bannerItem?.meta) {
        try {
          const parsed = JSON.parse(bannerItem.meta);
          const rawBan = parsed.bannerPath || parsed.preview || null;
          if (typeof rawBan === "string" && rawBan.trim()) {
            bannerPath = resolveMediaRef(rawBan);
          }
        } catch {}
      }

      const cardTheme = await this.cards.resolveTheme(data?.equippedCard);

      // Résolution du nom du partenaire de fusion pour parité avec le badge du site
      let fusedLabel: string | undefined;
      if (fusion && partnerId) {
        const partnerMember = interaction.guild?.members.cache.get(partnerId);
        const partnerUser =
          partnerMember?.displayName ??
          (await interaction.client.users
            .fetch(partnerId)
            .then((u) => u.displayName || u.username)
            .catch(() => null));
        if (partnerUser) {
          const shortName = partnerUser.length > 16 ? `${partnerUser.slice(0, 15)}…` : partnerUser;
          fusedLabel = `Fusion · ${shortName}`;
        }
      }

      // Rendu natif 2x (2000x720) dans le moteur Skia du bot avec parité complète Studio v4
      // (fond rogné + zoom/miroir/filtre, voiles de bannière, 5 layouts, 7 cadres avatar,
      // 5 jauges Kikoha, 13 stats personnalisables, stickers, 62 citations canoniques et logo dragonballfr.com).
      const buffer = await this.cards.render({
        discordUser: user,
        xp,
        zeni,
        messageCount,
        cardKey: data?.equippedCard ?? null,
        bannerPath,
        bannerKey: data?.equippedBanner ?? null,
        customBg,
        style: effectiveCardPrefs?.style ?? null,
        extraStats: effectiveCardPrefs?.extraStats ?? null,
        achievementsCount: effectiveCardPrefs?.achievementsCount ?? 0,
        inventoryCount: effectiveCardPrefs?.inventoryCount ?? 0,
        badge: badgeText,
        title: titleText,
        color: colorHex,
        fused: !!fusion,
        rank,
        episodeFrame: false,
        ...(fusedLabel ? { labels: { fused: fusedLabel } } : {}),
      });
      const file = new AttachmentBuilder(buffer, { name: `profil-${user.id}.png` });

      const embed = new EmbedBuilder()
        .setColor(colorHex ? parseInt(colorHex.replace("#", ""), 16) : SHENRON_THEME.saiyanBlue)
        .setAuthor({
          name: `Carte de Combattant · ${user.displayName ?? user.username}`,
          iconURL: user.displayAvatarURL({ size: 128 }),
        })
        .setTitle(`⚡ ${titleText ? `« ${titleText} »` : "Combattant du Sanctuaire"}`)
        .setImage(`attachment://profil-${user.id}.png`)
        .setDescription(
          [
            `**Progression Martiale · Niveau ${currentLevel}**`,
            `> \`${pbar}\``,
            `> **${formatXP(xp, "fr")}** / **${nextThresh ? formatXP(nextXp, "fr") : "MAX"} XP** ${nextThresh ? `*(encore ${formatXP(nextXp - xp, "fr")} XP)*` : ""}`,
            "",
            `${SHENRON_SEPARATORS.solid}`,
          ].join("\n"),
        )
        .addFields(
          {
            name: "🏆 Rang Serveur",
            value: rank ? `**#${rank}**` : "*Non classé*",
            inline: true,
          },
          {
            name: "💰 Fortune",
            value: `**${formatZeni(zeni, "fr")}**`,
            inline: true,
          },
          {
            name: "💬 Activité",
            value: `**${formatXP(messageCount, "fr")}** messages`,
            inline: true,
          },
          {
            name: "🎒 Équipement Actif",
            value: [
              `• 🖼️ Carte : **${cardTheme.name}**`,
              `• 🌌 Bannière : **${bannerItem?.name ?? data?.equippedBanner ?? "Défaut"}**`,
              `• 🎖️ Badge : **${badgeItem?.name ?? data?.equippedBadge ?? "Aucun"}**`,
              `• 🎨 Couleur : **${colorItem?.name ?? (data?.equippedColor ? "Équipée" : "Défaut")}**`,
            ].join("\n"),
            inline: true,
          },
          {
            name: "💫 Union Sacrée (Fusion)",
            value: partnerId
              ? `Fusionné(e) avec <@${partnerId}>\n*${fusionBonusLabel(ratios)}*`
              : "*Célibataire (aucune fusion)*",
            inline: true,
          },
          ...((effectiveCardPrefs?.favorites?.length || effectiveCardPrefs?.hatedList?.length)
            ? [
                {
                  name: "⭐ Affinités Personnages",
                  value: [
                    effectiveCardPrefs?.favorites?.length
                      ? `❤️ **Top Favoris :** ${effectiveCardPrefs.favorites.slice(0, 5).join(", ")}`
                      : null,
                    effectiveCardPrefs?.hatedList?.length
                      ? `💔 **Détestés :** ${effectiveCardPrefs.hatedList.slice(0, 5).join(", ")}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join("\n"),
                  inline: false,
                },
              ]
            : []),
        )
        .setFooter({
          text: "Shenron Profil System · dragonballfr.com",
          iconURL: "https://dragonballfr.com/favicon.ico",
        })
        .setTimestamp();

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel("Personnaliser sur le Site")
          .setEmoji("🎨")
          .setStyle(ButtonStyle.Link)
          .setURL(`${siteBase}/profile/${user.id}`),
        new ButtonBuilder()
          .setLabel("Boutique Capsule Corp")
          .setEmoji("🏪")
          .setStyle(ButtonStyle.Link)
          .setURL(`${siteBase}/shop`),
      );

      await interaction.editReply({ embeds: [embed], files: [file], components: [row] });
    } catch (err) {
      logger.error({ err }, "Échec de rendu /profil");
      await interaction.editReply({
        content:
          "⚠️ Une erreur temporaire est survenue lors de la génération de votre profil. Veuillez réessayer dans quelques instants.",
      });
    }
  }

  @Slash({ name: "top", description: "Classement des membres par XP et puissance" })
  async top(interaction: CommandInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply();

    const total = await this.levels.totalUsers();
    if (total === 0) {
      await interaction.editReply({ content: "Aucun membre enregistré." });
      return;
    }
    const pageSize = 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const guildName = interaction.guild.name;

    // Résout un user Discord → entry leaderboard (avatar + username)
    const toEntry = async (row: {
      id: string;
      xp: number;
      zeni: number;
    }): Promise<LeaderboardEntry> => {
      let username = `Saiyan #${row.id.slice(-4)}`;
      let avatarURL = discordEmbedAvatar(0);
      try {
        const user = await interaction.client.users.fetch(row.id);
        username = user.displayName ?? user.username;
        avatarURL = user.displayAvatarURL({ extension: "png", size: 256, forceStatic: true });
      } catch {
        /* user left Discord ou fetch failed — garde les placeholders */
      }
      return { id: row.id, username, avatarURL, xp: row.xp, zeni: row.zeni };
    };

    const podiumMedals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];

    // Rend un buffer PNG et l'embed pour la page demandée
    const renderPageData = async (
      i: number,
    ): Promise<{ file: AttachmentBuilder; embed: EmbedBuilder }> => {
      const rows = await this.levels.top(pageSize, i * pageSize);
      const entries = await Promise.all(rows.map(toEntry));
      const buffer = await this.leaderboard.render(entries, {
        title: "CLASSEMENT",
        subtitle: guildName,
        page: i + 1,
        totalPages,
        total,
      });
      const file = new AttachmentBuilder(buffer, { name: `top-p${i + 1}.png` });

      const lines = entries.map((e, idx) => {
        const pos = i * pageSize + idx + 1;
        const medal = podiumMedals[idx] ?? `**#${pos}**`;
        const lvl = levelForXP(e.xp);
        return `${medal} **${e.username}** · Niv. **${lvl}** (${formatXP(e.xp, "fr")} XP) — ${formatZeni(e.zeni, "fr")}`;
      });

      const embed = new EmbedBuilder()
        .setColor(SHENRON_THEME.gold)
        .setAuthor({
          name: `Panthéon des Guerriers · ${guildName}`,
          iconURL:
            interaction.guild.iconURL({ size: 128 }) ?? "https://dragonballfr.com/favicon.ico",
        })
        .setTitle("🏆 CLASSEMENT DE PUISSANCE SHENRON · 頂上決戦")
        .setDescription(
          [
            `*Les combattants les plus puissants du sanctuaire réunis.*`,
            "",
            `${SHENRON_SEPARATORS.solid}`,
            lines.join("\n"),
            `${SHENRON_SEPARATORS.solid}`,
          ].join("\n"),
        )
        .setImage(`attachment://top-p${i + 1}.png`)
        .setFooter({
          text: `Page ${i + 1}/${totalPages} · ${total} combattants répertoriés · dragonballfr.com`,
          iconURL: "https://dragonballfr.com/favicon.ico",
        });

      return { file, embed };
    };

    // 1 page → envoi direct, pas de pagination
    if (totalPages === 1) {
      const { file, embed } = await renderPageData(0);
      await interaction.editReply({ embeds: [embed], files: [file] });
      return;
    }

    // Cache LRU mémoire pour éviter les re-renders inutiles
    const cache = new Map<number, { file: AttachmentBuilder; embed: EmbedBuilder }>();
    const resolver = new PaginationResolver(async (page) => {
      let data = cache.get(page);
      if (!data) {
        data = await renderPageData(page);
        cache.set(page, data);
      }
      return {
        embeds: [data.embed.toJSON() as APIEmbed],
        files: [data.file],
      };
    }, totalPages);

    const pagination = new Pagination(interaction, resolver, {
      time: 120_000,
      buttons: {
        previous: { label: "Précédent" },
        next: { label: "Suivant" },
        exit: { label: "Fermer" },
      },
      selectMenu: { disabled: true },
    });
    await pagination.send();
  }
}
