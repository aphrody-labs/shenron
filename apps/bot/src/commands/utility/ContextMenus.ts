// SPDX-License-Identifier: Apache-2.0
/**
 * Native Discord Context Menus (right-click on messages and members):
 *   - Message -> "Vérifier le canon": instant canon check via CanonService
 *   - User    -> "Profil Dragon Ball FR": quick Dragon Ball FR profile card
 *   - User    -> "Scanner le Ki (Scouter)": instant Scouter Canvas scan
 *
 * Context menus have their own Discord slots (5 Message + 5 User) and consume 0 slash command slots.
 */
import { container, inject, injectable } from "tsyringe";
import { Bot, ContextMenu, Discord, Guard, ModalComponent } from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  ThumbnailBuilder,
  type MessageContextMenuCommandInteraction,
  type ModalSubmitInteraction,
  type UserContextMenuCommandInteraction,
} from "discord.js";
import { RACES, type RaceId } from "@aphrody/shenron-config/races";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { GuildOnly } from "~/guards/GuildOnly";
import { SHENRON_THEME, brandedEmbed, errorEmbed, renderProgressBar } from "~/lib/embeds";
import { logger } from "~/lib/logger";
import { SITE_URL, clip, wikiAuthor, wikiFooter } from "~/lib/wiki-embeds";
import { levelFromXp } from "~/lib/xp";
import { BackendClient } from "~/lib/backend-client";
import { CanonService, EMOJI_RANG, couleurHex } from "~/services/CanonService";
import { LevelService } from "~/services/LevelService";
import { LogService, buildLogModActionRow } from "~/services/LogService";
import { ModerationService } from "~/services/ModerationService";
import { NameHistoryService, formatWrittenIdentity } from "~/services/NameHistoryService";
import { formatScouterKi, renderScouter } from "~/commands/fun/Scan";

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class ContextMenuCommands {
  constructor(
    @inject(CanonService) private canon: CanonService,
    @inject(LevelService) private levels: LevelService,
  ) {}

  @ContextMenu({
    name: "Check canon",
    nameLocalizations: { fr: "Vérifier le canon", ja: "正史チェック" },
    type: ApplicationCommandType.Message,
  })
  async verifyMessageCanon(interaction: MessageContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const raw = interaction.targetMessage.content.trim();
    if (raw.length < 3) {
      await interaction.editReply({
        embeds: [
          errorEmbed(
            "Message vide",
            "Sélectionne un message contenant une affirmation ou une question sur Dragon Ball.",
          ),
        ],
      });
      return;
    }

    const query = raw.slice(0, 260);
    const verdict = await this.canon.verifier(query).catch(() => null);
    if (!verdict) {
      await interaction.editReply({
        embeds: [
          errorEmbed(
            "Arbitre indisponible",
            `L'arbitre canonique ne répond pas pour l'instant. Consulte ${SITE_URL}/wiki/canon.`,
          ),
        ],
      });
      return;
    }

    const r = verdict.verdict;
    const isFallback = r.origin === "fallback" || r.nature === "troll";
    const color = isFallback ? 0x9ca3af : couleurHex(r.color, r.tier);
    const refs = (verdict.references ?? [])
      .slice(0, 3)
      .map((ref) => `• **${ref.source}** — *${clip(ref.textFr ?? ref.text, 120)}*`);

    const embed = new EmbedBuilder()
      .setColor(color)
      .setAuthor(wikiAuthor("ARBITRE DE CANONICITÉ · CLIC DROIT"))
      .setTitle(
        `${isFallback ? "⚪" : EMOJI_RANG[r.tier]} 【${r.tierLabel.toUpperCase()}】 ${clip(query, 180)}`,
      )
      .setURL(`${SITE_URL}/wiki/canon?q=${encodeURIComponent(query)}`)
      .setDescription(
        [
          isFallback
            ? ""
            : `> **Autorité canonique :** \`${renderProgressBar(r.score, 100, 10)} (${r.score}/100)\``,
          `**Verdict :** ${clip(r.verdict, 600)}`,
          r.explanation ? `\n${clip(r.explanation, 500)}` : "",
          refs.length > 0 ? `\n**Sources :**\n${refs.join("\n")}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      )
      .setFooter(wikiFooter("dragonballfr.com/wiki/canon · Vérification canonique"));

    await interaction.editReply({ embeds: [embed] });
  }

  @ContextMenu({
    name: "Dragon Ball FR profile",
    nameLocalizations: { fr: "Profil Dragon Ball FR", ja: "ドラゴンボールFRプロフィール" },
    type: ApplicationCommandType.User,
  })
  async viewUserProfile(interaction: UserContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.targetUser;
    if (target.bot) {
      await interaction.editReply({
        embeds: [errorEmbed("Profil indisponible", "Les bots ne possèdent pas de fiche guerrier.")],
      });
      return;
    }

    const [userRow, rank] = await Promise.all([
      this.levels.getUser(target.id).catch(() => undefined),
      this.levels.rankOf(target.id).catch(() => null),
    ]);
    const xp = userRow?.xp ?? 0;
    const level = levelFromXp(xp);
    const zeni = userRow?.zeni ?? 0;
    const raceId = (userRow?.race as RaceId | null) ?? null;
    const raceName = raceId && RACES[raceId] ? RACES[raceId].name : "Non choisie";
    const voiceHours = Math.round(((userRow?.totalVoiceMs ?? 0) / 3_600_000) * 10) / 10;

    const embed = brandedEmbed({
      title: `Fiche Guerrier — ${target.displayName ?? target.username}`,
      description: [
        `**Niveau :** ${level} · **Rang serveur :** ${rank ? `#${rank}` : "Non classé"}`,
        `**Race :** ${raceName} · **Zénis :** ${formatZeni(zeni, "fr")}`,
        `**XP totale :** ${xp.toLocaleString("fr-FR")} · **Messages :** ${(userRow?.messageCount ?? 0).toLocaleString("fr-FR")} · **Vocal :** ${voiceHours} h`,
        "",
        `[Voir la fiche complète sur dragonballfr.com](${SITE_URL}/profile/${target.id})`,
      ].join("\n"),
      kind: "brand",
      footer: "Utilise /profil pour afficher la carte Canvas complète dans le salon",
    }).setThumbnail(target.displayAvatarURL({ size: 256 }));

    await interaction.editReply({ embeds: [embed] });
  }

  @ContextMenu({
    name: "Scan Ki (Scouter)",
    nameLocalizations: { fr: "Scanner le Ki (Scouter)", ja: "戦闘力スキャン" },
    type: ApplicationCommandType.User,
  })
  async scanUserKi(interaction: UserContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.targetUser;
    const userRow = await this.levels.getUser(target.id).catch(() => undefined);
    const xp = userRow?.xp ?? 0;
    const ki = formatScouterKi(xp);
    const accent = ki.overflow ? "#ef4444" : xp >= 25_000 ? "#facc15" : "#22c55e";

    try {
      const png = await renderScouter(target, xp, accent);
      const file = new AttachmentBuilder(png, { name: `scouter-${target.id}.png` });
      const embed = new EmbedBuilder()
        .setColor(ki.overflow ? SHENRON_THEME.majinRed : SHENRON_THEME.kiGreen)
        .setTitle(`Scouter — ${target.displayName ?? target.username}`)
        .setDescription(
          `Puissance détectée : **${ki.main}**${ki.sub ? ` *(${ki.sub})*` : ""}${ki.overflow ? " — **SURCHARGE DU SCOUTER !**" : ""}`,
        )
        .setImage(`attachment://scouter-${target.id}.png`);
      await interaction.editReply({ embeds: [embed], files: [file] });
    } catch (err) {
      logger.warn({ err, targetId: target.id }, "context-menu scan: canvas fallback to embed");
      await interaction.editReply({
        embeds: [
          brandedEmbed({
            title: `Scouter — ${target.displayName ?? target.username}`,
            description: `Puissance détectée : **${ki.main}**${ki.sub ? ` *(${ki.sub})*` : ""}`,
            kind: ki.overflow ? "error" : "success",
          }),
        ],
      });
    }
  }

  @ContextMenu({
    name: "Staff Dossier & Pseudos",
    nameLocalizations: { fr: "Dossier Staff & Pseudos" },
    type: ApplicationCommandType.User,
  })
  async staffQuickDossier(interaction: UserContextMenuCommandInteraction): Promise<void> {
    if (!interaction.inCachedGuild()) return;
    const perms = interaction.member.permissions;
    const isStaff =
      perms.has(PermissionFlagsBits.ModerateMembers) ||
      perms.has(PermissionFlagsBits.KickMembers) ||
      perms.has(PermissionFlagsBits.BanMembers) ||
      perms.has(PermissionFlagsBits.Administrator);
    if (!isStaff) {
      await interaction.reply({
        embeds: [
          errorEmbed("Accès staff requis", "Cette action est réservée à l'équipe de modération."),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.targetUser;
    const mod = container.resolve(ModerationService);
    const nameHistory = container.resolve(NameHistoryService);
    const [member, warns, jail, ban, pastNames] = await Promise.all([
      interaction.guild.members.fetch(target.id).catch(() => null),
      mod.listActiveWarns(target.id).catch(() => []),
      mod.getActiveJail(target.id).catch(() => null),
      mod.getActiveBan(target.id).catch(() => null),
      nameHistory.getHistory(target.id).catch(() => []),
    ]);

    const risk = warns.length * 15 + (jail ? 35 : 0) + (ban ? 50 : 0);
    const accent = risk >= 50 ? 0xef4444 : risk >= 15 ? 0xf59e0b : 0x22c55e;
    const card = new ContainerBuilder().setAccentColor(accent);

    const headerLines = [
      "-# 🛡️ DOSSIER RAPIDE · CLIC DROIT STAFF",
      `### ${member?.displayName ?? target.globalName ?? target.username}`,
      formatWrittenIdentity({
        id: target.id,
        username: target.username,
        globalName: target.globalName,
        displayName: member?.displayName ?? target.globalName,
      }),
      `Créé <t:${Math.floor(target.createdTimestamp / 1000)}:R>` +
        (member?.joinedTimestamp
          ? ` · Rejoint <t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
          : " · **Hors du serveur**"),
    ];
    card.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerLines.join("\n")))
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(target.displayAvatarURL({ size: 256 }))
            .setDescription(target.username),
        ),
    );
    card.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );

    const namesText =
      pastNames.length === 0
        ? "*Aucun changement de pseudo enregistré.*"
        : pastNames
            .slice(-5)
            .toReversed()
            .map((e) =>
              e.kind === "initial"
                ? `• <t:${Math.floor(e.at / 1000)}:d> Arrivée : \`${e.after ?? "?"}\``
                : `• <t:${Math.floor(e.at / 1000)}:d> \`${e.before ?? "—"}\` → \`${e.after ?? "(reset)"}\``,
            )
            .join("\n");

    card.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          `**Sanctions** : **${warns.length}** warn(s) · Cachot : **${jail ? "Oui" : "Non"}** · Ban : **${ban ? "Oui" : "Non"}** · Risque : **${risk}/100**`,
          "",
          `**Derniers pseudos (${pastNames.length})**`,
          namesText,
        ].join("\n"),
      ),
    );
    card.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    card.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`logact:dossier:${target.id}`)
          .setLabel("Ouvrir dossier complet")
          .setEmoji("🔍")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`modpro:names:${target.id}`)
          .setLabel("Tous les pseudos")
          .setEmoji("🏷️")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel("Voir profil DBFR")
          .setEmoji("🐉")
          .setURL(`${SITE_URL}/profile/${target.id}?member=1`),
      ),
    );

    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [card],
    });
  }

  @ContextMenu({
    name: "Card Warriors Profile",
    nameLocalizations: { fr: "Profil Card Warriors" },
    type: ApplicationCommandType.User,
  })
  async viewCardWarriorsProfile(interaction: UserContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.targetUser;
    if (target.bot) {
      await interaction.editReply({
        embeds: [errorEmbed("Profil indisponible", "Les bots ne jouent pas à Card Warriors.")],
      });
      return;
    }

    const backend = container.resolve(BackendClient);
    const data = await backend
      .requestSite<{
        found?: boolean;
        profile?: {
          username?: string;
          elo?: number;
          pvpWins?: number;
          pvpLosses?: number;
          wins?: number;
          losses?: number;
          uniqueCards?: number;
          totalCards?: number;
          aiLevelCleared?: number;
          dojo?: string | null;
        };
      }>(`/api/card-warriors/player/${encodeURIComponent(target.id)}`)
      .catch(() => null);

    const p = data?.profile;
    const card = new ContainerBuilder().setAccentColor(0xf59e0b);
    const lines = p
      ? [
          "-# 🃏 CARD WARRIORS · DRAGON BALL FR",
          `### ${target.displayName ?? target.username}`,
          `**Elo PvP** : **${p.elo ?? 1000}** · **PvP** : **${p.pvpWins ?? 0}V / ${p.pvpLosses ?? 0}D**`,
          `**Collection** : **${p.uniqueCards ?? 0}** cartes uniques (${p.totalCards ?? 0} au total)`,
          `**Campagne IA** : Niveau **${p.aiLevelCleared ?? 0} / 100**` +
            (p.dojo ? ` · **Dojo** : ${p.dojo}` : ""),
        ]
      : [
          "-# 🃏 CARD WARRIORS · DRAGON BALL FR",
          `### ${target.displayName ?? target.username}`,
          "Ce guerrier n'a pas encore ouvert son premier booster Card Warriors sur **dragonballfr.com**.",
        ];

    card.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")))
        .setThumbnailAccessory(
          new ThumbnailBuilder()
            .setURL(target.displayAvatarURL({ size: 256 }))
            .setDescription(target.username),
        ),
    );
    card.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    card.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel("Défier en PvP")
          .setEmoji("⚔️")
          .setURL(`${SITE_URL}/card-warriors?tab=pvp`),
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel("Ouvrir Card Warriors")
          .setEmoji("🃏")
          .setURL(`${SITE_URL}/card-warriors`),
      ),
    );

    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [card],
    });
  }

  @ContextMenu({
    name: "Report to Staff",
    nameLocalizations: { fr: "Signaler au Staff" },
    type: ApplicationCommandType.Message,
  })
  async reportMessageModal(interaction: MessageContextMenuCommandInteraction): Promise<void> {
    if (!interaction.inCachedGuild()) return;
    const msg = interaction.targetMessage;
    const modal = new ModalBuilder()
      .setCustomId(`ctx:report:${msg.channelId}:${msg.id}`)
      .setTitle("Signaler ce message au Staff");
    const reasonInput = new TextInputBuilder()
      .setCustomId("reason")
      .setLabel("Pourquoi signales-tu ce message ?")
      .setPlaceholder("Insulte, spam, spoiler non caché, arnaque, hors-sujet…")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMinLength(4)
      .setMaxLength(500);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput));
    await interaction.showModal(modal);
  }

  @ModalComponent({ id: /^ctx:report:\d{17,20}:\d{17,20}$/ })
  async submitMessageReport(interaction: ModalSubmitInteraction): Promise<void> {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const [, , channelId, messageId] = interaction.customId.split(":");
    const reason = interaction.fields.getTextInputValue("reason").trim();
    const ch =
      interaction.guild.channels.cache.get(channelId!) ??
      (await interaction.guild.channels.fetch(channelId!).catch(() => null));
    const msg =
      ch && ch.isTextBased() && "messages" in ch
        ? await ch.messages.fetch(messageId!).catch(() => null)
        : null;

    const logs = container.resolve(LogService);
    const author = msg?.author ?? null;
    const embed = logs
      .makeEmbed("🚩 Signalement de message (clic droit)", 0xef4444)
      .addFields(
        {
          name: "Signalé par",
          value: formatWrittenIdentity({
            id: interaction.user.id,
            username: interaction.user.username,
            globalName: interaction.user.globalName,
            displayName: interaction.member.displayName,
          }),
          inline: true,
        },
        {
          name: "Auteur du message",
          value: author
            ? formatWrittenIdentity({
                id: author.id,
                username: author.username,
                globalName: author.globalName,
                displayName: msg?.member?.displayName ?? author.globalName,
              })
            : "Inconnu / supprimé",
          inline: true,
        },
        {
          name: "Salon",
          value: msg ? `<#${channelId}> · [Aller au message](${msg.url})` : `<#${channelId}>`,
          inline: true,
        },
        { name: "Motif", value: reason, inline: false },
        ...(msg?.content
          ? [{ name: "Contenu", value: msg.content.slice(0, 1024), inline: false }]
          : []),
      )
      .setFooter({ text: `Message ID : ${messageId}` });

    if (author) embed.setThumbnail(author.displayAvatarURL());

    const staffRow = author && !author.bot ? [buildLogModActionRow(author.id)] : undefined;
    await logs.send(interaction.client, "modNotify", embed, undefined, staffRow);

    await interaction.editReply({
      embeds: [
        brandedEmbed({
          title: "✅ Signalement transmis au Staff",
          description:
            "Merci ! L'équipe de modération vient de recevoir le message cité et ton motif dans le salon d'alertes.",
          kind: "success",
        }),
      ],
    });
  }

  @ContextMenu({
    name: "Search DBFR Wiki",
    nameLocalizations: { fr: "Chercher sur le Wiki DB" },
    type: ApplicationCommandType.Message,
  })
  async searchMessageWiki(interaction: MessageContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const raw = interaction.targetMessage.content
      .trim()
      .replace(/<[@#]&?!?\d+>/g, "")
      .trim();
    if (raw.length < 2) {
      await interaction.editReply({
        embeds: [errorEmbed("Message vide", "Aucun texte exploitable à rechercher sur le Wiki.")],
      });
      return;
    }

    const query = raw.slice(0, 80);
    const backend = container.resolve(BackendClient);
    const res = await backend
      .requestSite<{
        results?: Array<{ title: string; type: string; url: string; snippet?: string }>;
      }>(`/api/v1/search?q=${encodeURIComponent(query)}&limit=5`)
      .catch(() => null);
    const hits = res?.results ?? [];

    const card = new ContainerBuilder().setAccentColor(0x38bdf8);
    const header = [
      "-# 📚 ENCYCLOPÉDIE DRAGON BALL FR · CLIC DROIT",
      `### Résultats pour « ${clip(query, 60)} »`,
    ];
    if (hits.length === 0) {
      header.push("Aucune fiche exacte trouvée pour ce texte. Essaie une recherche sur le site.");
    } else {
      header.push(
        ...hits.slice(0, 5).map((h) => {
          const url = h.url.startsWith("http")
            ? h.url
            : `${SITE_URL}${h.url.startsWith("/") ? "" : "/"}${h.url}`;
          return `• **[${h.title}](${url})** \`[${h.type}]\`${h.snippet ? ` — ${clip(h.snippet, 110)}` : ""}`;
        }),
      );
    }

    card.addTextDisplayComponents(new TextDisplayBuilder().setContent(header.join("\n")));
    card.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
    );
    card.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel("Ouvrir la recherche Wiki")
          .setEmoji("🔎")
          .setURL(`${SITE_URL}/wiki?q=${encodeURIComponent(query)}`),
      ),
    );

    await interaction.editReply({
      flags: MessageFlags.IsComponentsV2,
      components: [card],
    });
  }
}
