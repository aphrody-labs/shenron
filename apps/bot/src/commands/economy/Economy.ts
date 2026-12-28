import { injectable, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  ModalComponent,
  Slash,
  SlashChoice,
  SlashOption,
} from "discordx";
import { userTransformer } from "~/lib/slash-user";
import {
  ApplicationCommandOptionType,
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type CommandInteraction,
  type ModalSubmitInteraction,
  type Role,
  type User,
} from "discord.js";
import { DEFAULT_PUBLIC_ORIGINS, resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { AdminOnly } from "~/guards/AdminOnly";
import { FeatureEnabled } from "~/guards/FeatureEnabled";
import { EconomyService, type CosmeticType } from "~/services/EconomyService";
import { FusionService } from "~/services/FusionService";
import { FusionRoleService } from "~/services/FusionRoleService";
import { LogService, parisDateKey } from "~/services/LogService";
import { SettingsService } from "~/services/SettingsService";
import { fusionBonusLabel, fusionName } from "~/lib/fusion-names";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { COLORS, SHENRON_THEME, SHENRON_SEPARATORS } from "~/lib/embeds";
import { renderCardOnPool } from "~/render";
import { actions, button, canvasFile, card, edit, link, reply, text } from "~/ui";

const BRAND_ICON = "https://dragonballfr.com/favicon.ico";

function publicSiteBase(): string {
  const raw = resolveSiteUrl(process.env).replace(/\/+$/, "");
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i.test(raw)
    ? DEFAULT_PUBLIC_ORIGINS.site
    : raw;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class EconomyCommands {
  constructor(
    @inject(EconomyService) private eco: EconomyService,
    @inject(FusionService) private fusionCanvas: FusionService,
    @inject(FusionRoleService) private fusionRoles: FusionRoleService,
    @inject(LogService) private logs: LogService,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  // /fusion (gardé par features.fusion ; /defusion reste libre pour défusionner même feature off)
  @Slash({ name: "fusion", description: "Proposer une fusion sacrée à un partenaire" })
  @Guard(FeatureEnabled("features.fusion", "La fusion"))
  async fusion(
    @SlashOption(
      {
        name: "membre",
        description: "Partenaire de fusion",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    target: User,
    interaction: CommandInteraction,
  ) {
    if (target.id === interaction.user.id) {
      await interaction.reply({
        content: "Impossible de fusionner avec soi-même.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (target.bot) {
      await interaction.reply({
        content: "Les dieux et les androïdes ne fusionnent pas avec les mortels.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const existing = await this.eco.getFusion(interaction.user.id);
    if (existing) {
      await interaction.reply({
        content: "Tu es déjà uni(e) par une fusion active. Effectue `/defusion` au préalable.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (await this.eco.getFusion(target.id)) {
      await interaction.reply({
        content: `${target} est déjà uni(e) par une fusion active.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferReply();
    const ratios = await this.eco.fusionRatios();
    const buf = await this.fusionCanvas.render({
      a: interaction.user,
      b: target,
      state: "propose",
    });

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.orange)
      .setAuthor({
        name: "RITUEL DE LA DANSE FUSION · 融合の儀式",
        iconURL: interaction.user.displayAvatarURL({ size: 128 }),
      })
      .setTitle("⚡ Demande de Fusion Sacrée")
      .setDescription(
        [
          `${target}, le guerrier ${interaction.user} souhaite harmoniser son Ki avec le tien !`,
          "",
          `${SHENRON_SEPARATORS.solid}`,
          `**Avantages de l'Union :**`,
          `> • **${fusionBonusLabel(ratios)}** sur chaque message et session vocale.`,
          `> • Rôle exclusif **Fusion** sur le sanctuaire.`,
          `> • Nom guerrier combiné canonique ou fusionné.`,
          `${SHENRON_SEPARATORS.solid}`,
          `*Seule la cible peut accepter ou décliner l'invitation.*`,
        ].join("\n"),
      )
      .setImage("attachment://fusion-propose.png")
      .setFooter({
        text: "La fusion peut être rompue à tout moment via /defusion",
        iconURL: BRAND_ICON,
      });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`fusion:accept:${interaction.user.id}:${target.id}`)
        .setLabel("Accepter l'Union")
        .setEmoji("💍")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`fusion:refuse:${interaction.user.id}:${target.id}`)
        .setLabel("Décliner")
        .setEmoji("❌")
        .setStyle(ButtonStyle.Danger),
    );

    await interaction.editReply({
      embeds: [embed],
      files: [new AttachmentBuilder(buf, { name: "fusion-propose.png" })],
      components: [row],
    });
  }

  @ButtonComponent({ id: /^fusion:(accept|refuse):\d+:\d+$/ })
  async fusionResponse(interaction: ButtonInteraction) {
    const [, action, proposerId, targetId] = interaction.customId.split(":");
    if (interaction.user.id !== targetId) {
      await interaction.reply({
        content: "Seule la cible de la proposition peut répondre.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (action === "refuse") {
      const refuseEmb = new EmbedBuilder()
        .setColor(SHENRON_THEME.majinRed)
        .setTitle("❌ Fusion Déclinée")
        .setDescription(
          `<@${targetId}> a préféré décliner l'invitation à la fusion de <@${proposerId}>.`,
        )
        .setFooter({ text: "Danse de la fusion annulée" });

      await interaction.update({
        embeds: [refuseEmb],
        files: [],
        components: [],
      });
      return;
    }
    // Acquitte tout de suite : rendu canvas et rôles dépassaient souvent les 3 s.
    await interaction.deferUpdate();
    // Refusée si l'un des deux s'est uni à quelqu'un d'autre depuis la proposition.
    if (!(await this.eco.createFusion(proposerId!, targetId!))) {
      await interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(COLORS.muted)
            .setTitle("ℹ️ Fusion impossible")
            .setDescription(
              `<@${proposerId}> ou <@${targetId}> est déjà uni(e) par une autre fusion.`,
            ),
        ],
        files: [],
        components: [],
      });
      return;
    }
    const ratios = await this.eco.fusionRatios();

    if (interaction.guild) {
      await this.fusionRoles.applyToPair(interaction.guild, proposerId!, targetId!);
    }

    const proposer = await interaction.client.users.fetch(proposerId!).catch(() => null);
    const target = await interaction.client.users.fetch(targetId!).catch(() => null);
    const a = proposer?.displayName || proposer?.username || "A";
    const b = target?.displayName || target?.username || "B";
    const fused = fusionName(a, b);

    if (proposer && target) {
      const buf = await this.fusionCanvas.render({
        a: proposer,
        b: target,
        state: "success",
        fusedName: fused,
      });

      const successEmb = new EmbedBuilder()
        .setColor(SHENRON_THEME.gold)
        .setAuthor({
          name: "RÉUSSITE PARFAITE DE LA FUSION · 誕生",
          iconURL: BRAND_ICON,
        })
        .setTitle(`✨ NAISSANCE D'UN ÊTRE SUPRÊME : ${fused.toUpperCase()}`)
        .setDescription(
          [
            `Les esprits et forces de <@${proposerId}> et <@${targetId}> ne font désormais plus qu'un !`,
            "",
            `${SHENRON_SEPARATORS.solid}`,
            `> **Multiplicateur Actif :** **${fusionBonusLabel(ratios)}** sur toute activité.`,
            `> **Identité Guerrière :** **${fused}**`,
            `${SHENRON_SEPARATORS.solid}`,
          ].join("\n"),
        )
        .setImage("attachment://fusion-success.png")
        .setFooter({
          text: "Union scellée dans les registres du sanctuaire · dragonballfr.com",
          iconURL: BRAND_ICON,
        });

      await interaction.editReply({
        embeds: [successEmb],
        files: [new AttachmentBuilder(buf, { name: "fusion-success.png" })],
        components: [],
      });
    } else {
      const fallbackEmb = new EmbedBuilder()
        .setColor(SHENRON_THEME.gold)
        .setTitle(`✨ FUSION RÉUSSIE : ${fused.toUpperCase()}`)
        .setDescription(
          `<@${proposerId}> et <@${targetId}> sont désormais unis sous l'identité **${fused}** !`,
        );

      await interaction.editReply({
        embeds: [fallbackEmb],
        files: [],
        components: [],
      });
    }
  }

  @Slash({ name: "defusion", description: "Annuler votre fusion active" })
  async defusion(interaction: CommandInteraction) {
    const partner = await this.eco.partnerOf(interaction.user.id);
    if (!partner) {
      await reply(
        interaction,
        card({
          accent: "staff",
          title: "ℹ️ Aucune Fusion",
          lines: ["Tu ne possèdes aucune fusion active."],
        }),
      );
      return;
    }

    const ratios = await this.eco.fusionRatios();
    await reply(
      interaction,
      card({
        accent: "error",
        title: "💔 Confirmer la rupture de fusion ?",
        lines: [
          `Tu es actuellement uni(e) avec <@${partner}> *(bonus actif : **${fusionBonusLabel(ratios)}**)*.`,
          "Cette action mettra immédiatement fin à votre fusion et retirera votre rôle partagé.",
        ],
        actions: actions(
          button({
            id: `defusion:confirm:${interaction.user.id}`,
            label: "Rompre la fusion",
            emoji: "💔",
            style: "danger",
          }),
          button({
            id: `defusion:cancel:${interaction.user.id}`,
            label: "Garder la fusion",
            style: "secondary",
          }),
        ),
      }),
    );
  }

  @ButtonComponent({ id: /^defusion:(confirm|cancel):\d+$/ })
  async handleDefusionDecision(interaction: ButtonInteraction) {
    const [, action, ownerId] = interaction.customId.split(":");
    if (interaction.user.id !== ownerId) {
      await reply(
        interaction,
        card({ accent: "staff", lines: ["Seul l'auteur de `/defusion` peut confirmer."] }),
      );
      return;
    }
    await interaction.deferUpdate();
    if (action === "cancel") {
      await edit(
        interaction,
        card({
          accent: "brand",
          title: "✨ Fusion maintenue",
          lines: ["Votre union reste intacte."],
        }),
      );
      return;
    }

    const partner = await this.eco.partnerOf(interaction.user.id);
    const ok = await this.eco.breakFusion(interaction.user.id);
    const ratios = await this.eco.fusionRatios();
    if (ok && partner && interaction.guild) {
      await this.fusionRoles.removeFromPair(interaction.guild, interaction.user.id, partner);
    }
    await edit(
      interaction,
      card({
        accent: ok ? "error" : "staff",
        title: ok ? "💔 Rupture de Fusion" : "ℹ️ Aucune Fusion",
        lines: [
          ok
            ? `La fusion a été rompue. Toi et <@${partner}> avez repris vos identités distinctes et le bonus (${fusionBonusLabel(ratios)}) a été retiré.`
            : "Tu ne possèdes aucune fusion active.",
        ],
      }),
    );
  }

  // /solde — carte Canvas 2x Toriyama + Components V2
  @Slash({ name: "solde", description: "Consulter votre fortune de zénis et statut financier" })
  async solde(
    @SlashOption(
      {
        name: "membre",
        description: "Membre dont vous souhaitez voir le solde",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    target: User | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();
    const user = target ?? interaction.user;
    const bal = await this.eco.getBalance(user.id);
    const fusion = await this.eco.getFusion(user.id);
    const ratios = await this.eco.fusionRatios();
    const inv = await this.eco.listInventory(user.id);
    const partnerId = fusion?.userA === user.id ? fusion.userB : fusion?.userA;

    const siteBase = publicSiteBase();
    const isSelf = user.id === interaction.user.id;
    const navRow = actions(
      ...(isSelf
        ? [
            button({
              id: `eco:transfer:${user.id}`,
              label: "Envoyer des Zénis",
              emoji: "💸",
              style: "primary",
            }),
          ]
        : []),
      link({ label: "Boutique Capsule Corp", url: `${siteBase}/shop`, emoji: "🏪" }),
      link({ label: "Studio & Inventaire", url: `${siteBase}/profile/${user.id}`, emoji: "🎨" }),
    );

    const cardImg = await renderCardOnPool(
      "balance",
      {
        name: user.displayName ?? user.username,
        avatarUrl: user.displayAvatarURL({ extension: "png", size: 256 }),
        zeni: bal,
        stats: [
          {
            label: "Inventaire",
            value: String(inv.length),
            tone: "neutral",
          },
          {
            label: "Fusion",
            value: partnerId ? "Active" : "Solo",
            tone: partnerId ? "good" : "info",
          },
        ],
        labels: {
          zeni: "Zénis",
        },
      },
      { locale: "fr" },
    ).catch(() => null);

    const details = [
      `🎒 **Inventaire :** **${inv.length}** objet${inv.length > 1 ? "s" : ""}`,
      partnerId
        ? `💫 **Union active :** <@${partnerId}> *(${fusionBonusLabel(ratios)})*`
        : "💫 **Union :** *Aucune fusion active*",
    ].join("  ·  ");

    if (cardImg) {
      const img = canvasFile(
        cardImg.buffer,
        `solde-${user.id}.png`,
        `Solde de ${user.displayName ?? user.username}`,
      );
      await edit(interaction, {
        components: [
          card({
            accent: "economy",
            media: { url: img.url, description: `Solde de ${user.displayName ?? user.username}` },
            blocks: [text(details)],
            footer: "Économie Shenron · dragonballfr.com",
            actions: navRow,
          }),
        ],
        files: [img.file],
      });
      return;
    }

    await edit(
      interaction,
      card({
        accent: "economy",
        title: `💰 Trésor de Zénis · ${user.displayName ?? user.username}`,
        lines: [`> **Solde disponible :** **${formatZeni(bal, "fr")}**`],
        blocks: [text(details)],
        footer: "Économie Shenron · dragonballfr.com",
        actions: navRow,
      }),
    );
  }

  // Transfert de Zénis entre membres depuis /solde (sans consommer de commande slash)
  @ButtonComponent({ id: /^eco:transfer:\d{17,20}$/ })
  async onTransferButton(interaction: ButtonInteraction) {
    const ownerId = interaction.customId.split(":")[2];
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: "Utilise ton propre `/solde` pour envoyer des Zénis.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const modal = new ModalBuilder()
      .setCustomId(`eco:transfer_submit:${ownerId}`)
      .setTitle("Envoyer des Zénis à un membre");
    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("recipient")
          .setLabel("Destinataire (ID Discord ou @mention)")
          .setPlaceholder("Ex: 1177739856307298485 ou <@1177739856307298485>")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(40),
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("amount")
          .setLabel("Montant en Zénis (min 100)")
          .setPlaceholder("Ex: 2500")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(12),
      ),
    );
    await interaction.showModal(modal);
  }

  @ModalComponent({ id: /^eco:transfer_submit:\d{17,20}$/ })
  async onTransferSubmit(interaction: ModalSubmitInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const senderId = interaction.user.id;
    const rawRecipient = interaction.fields.getTextInputValue("recipient").trim();
    const rawAmount = interaction.fields.getTextInputValue("amount").replace(/[\s,_]/g, "");
    const recipientId = /\d{17,20}/.exec(rawRecipient)?.[0];
    const amount = Number.parseInt(rawAmount, 10);

    if (!recipientId) {
      await interaction.editReply({
        content: "❌ Destinataire invalide : colle son ID Discord ou sa mention `<@ID>`.",
      });
      return;
    }
    if (recipientId === senderId) {
      await interaction.editReply({ content: "❌ Tu ne peux pas t'envoyer de Zénis à toi-même." });
      return;
    }
    if (!Number.isFinite(amount) || amount < 100) {
      await interaction.editReply({ content: "❌ Montant invalide (minimum **100 Ƶ**)." });
      return;
    }

    const recipientMember = await interaction.guild.members.fetch(recipientId).catch(() => null);
    if (!recipientMember || recipientMember.user.bot) {
      await interaction.editReply({
        content: "❌ Ce destinataire est introuvable sur le serveur ou est un bot.",
      });
      return;
    }

    const dailyCap = await this.settings
      .getInt("economy.transfer_daily_cap", 50_000)
      .catch(() => 50_000);
    const dayKey = `engage.eco.transfers.${parisDateKey()}.${senderId}`;
    const alreadySent =
      Number.parseInt((await this.settings.getRaw(dayKey).catch(() => "0")) ?? "0", 10) || 0;
    if (alreadySent + amount > dailyCap) {
      const remaining = Math.max(0, dailyCap - alreadySent);
      await interaction.editReply({
        content: `❌ Plafond quotidien de transfert dépassé (**${formatZeni(dailyCap, "fr")}/jour** · restant aujourd'hui : **${formatZeni(remaining, "fr")}**).`,
      });
      return;
    }

    const senderRow = await this.eco.getUser(senderId);
    if (senderRow?.zeniFrozen) {
      await interaction.editReply({
        content: "❌ Ton compte est actuellement gelé par l'anti-cheat : transferts suspendus.",
      });
      return;
    }

    const debited = await this.eco.removeZeni(senderId, amount);
    if (!debited) {
      await interaction.editReply({
        content: "❌ Solde insuffisant pour effectuer ce transfert.",
      });
      return;
    }

    const credited = await this.eco
      .creditZeni(recipientId, amount, {
        source: "other",
        propagateFusion: false,
        applyRace: false,
      })
      .catch(() => ({ credited: 0 }));
    if (credited.credited <= 0) {
      // Refund sender if recipient could not be credited (e.g., recipient frozen or backend error).
      await this.eco
        .creditZeni(senderId, amount, {
          source: "admin",
          propagateFusion: false,
          applyRace: false,
        })
        .catch(() => null);
      await interaction.editReply({
        content:
          "❌ Le destinataire ne peut pas recevoir de Zénis pour le moment. Tes Zénis ont été remboursés.",
      });
      return;
    }

    await this.settings.set(dayKey, String(alreadySent + amount)).catch(() => null);
    const [senderAfter, recipientAfter] = await Promise.all([
      this.eco.getBalance(senderId).catch(() => 0),
      this.eco.getBalance(recipientId).catch(() => 0),
    ]);

    const transferEmbed = this.logs
      .makeEmbed("💸 Transfert de Zénis entre membres", 0x38bdf8)
      .setThumbnail(interaction.user.displayAvatarURL())
      .addFields(
        { name: "Membre", value: `<@${senderId}> (\`${senderId}\`)`, inline: true },
        { name: "Bénéficiaire", value: `<@${recipientId}> (\`${recipientId}\`)`, inline: true },
        { name: "Montant", value: `**${formatZeni(amount, "fr")}**`, inline: true },
        {
          name: "Soldes après",
          value: `Expéditeur : **${formatZeni(senderAfter, "fr")}** · Destinataire : **${formatZeni(recipientAfter, "fr")}**`,
          inline: false,
        },
      );
    await this.logs.send(interaction.client, "economy", transferEmbed).catch(() => null);

    await interaction.editReply({
      content: `✅ **${formatZeni(amount, "fr")}** envoyés à <@${recipientId}> ! Nouveau solde : **${formatZeni(senderAfter, "fr")}**.`,
    });
  }

  // Admin: /zeni give|remove
  @Slash({
    name: "zeni",
    description: "Admin: donner/retirer des zéni",
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  @Guard(AdminOnly)
  async zeniAdmin(
    @SlashChoice({ name: "give", value: "give" })
    @SlashChoice({ name: "remove", value: "remove" })
    @SlashOption({
      name: "action",
      description: "give/remove",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    action: "give" | "remove",
    @SlashOption({
      name: "montant",
      description: "Montant",
      type: ApplicationCommandOptionType.Integer,
      required: true,
      minValue: 1,
    })
    amount: number,
    @SlashOption(
      {
        name: "membre",
        description: "Membre",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    user: User | undefined,
    @SlashOption({
      name: "role",
      description: "Rôle (tous les membres avec ce rôle)",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    role: Role | undefined,
    @SlashOption({
      name: "all",
      description: "Appliquer à tous les membres inscrits",
      type: ApplicationCommandOptionType.Boolean,
      required: false,
    })
    all: boolean | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    // Un retrait était silencieusement ignoré dès que le solde était inférieur
    // au montant, tout en affichant un succès : il est désormais plafonné au
    // solde et le montant réellement retiré est rapporté.
    const apply = async (id: string): Promise<number> => {
      if (action === "give") {
        await this.eco.addZeni(id, amount, { propagateFusion: false, source: "admin" });
        return amount;
      }
      return this.eco.removeZeniUpTo(id, amount);
    };
    const summary = (count: number, moved: number, scope: string) =>
      `✅ ${action === "give" ? "Crédité" : "Retiré"} : **${formatZeni(moved, "fr")}** au total sur ${count} ${scope}.`;

    if (user) {
      const moved = await apply(user.id);
      const delta =
        action === "give" ? `+${formatZeni(moved, "fr")}` : `−${formatZeni(moved, "fr")}`;
      const partial = action === "remove" && moved < amount ? " *(plafonné au solde)*" : "";
      const newBal = await this.eco.getBalance(user.id).catch(() => null);
      const ecoEmbed = this.logs
        .makeEmbed(
          action === "give" ? "💰 Attribution admin de Zénis" : "💸 Retrait admin de Zénis",
          action === "give" ? 0x22c55e : 0xf97316,
        )
        .setThumbnail(user.displayAvatarURL())
        .addFields(
          { name: "Membre", value: `<@${user.id}> (\`${user.id}\`)`, inline: true },
          { name: "Par", value: `<@${interaction.user.id}>`, inline: true },
          { name: "Montant", value: `**${delta}**${partial}`, inline: true },
          ...(newBal !== null
            ? [{ name: "Solde après", value: `**${formatZeni(newBal, "fr")}**`, inline: true }]
            : []),
        );
      await this.logs.send(interaction.client, "economy", ecoEmbed).catch(() => null);
      await interaction.editReply({ content: `✅ ${user} : ${delta}${partial}` });
      return;
    }
    let targets: string[] | null = null;
    let scope = "";
    if (role) {
      const members = await interaction.guild.members.fetch();
      targets = [...members.values()].filter((m) => m.roles.cache.has(role.id)).map((m) => m.id);
      scope = `membre(s) avec ${role}`;
    } else if (all) {
      targets = await this.eco.listRegisteredIds();
      scope = "membre(s) inscrit(s)";
    }
    if (!targets) {
      await interaction.editReply({ content: "Spécifiez un membre, un rôle, ou all:true." });
      return;
    }
    let moved = 0;
    for (const id of targets) moved += await apply(id);
    const bulkEcoEmbed = this.logs
      .makeEmbed(
        action === "give" ? "💰 Distribution groupée de Zénis" : "💸 Retrait groupé de Zénis",
        action === "give" ? 0x22c55e : 0xf97316,
      )
      .addFields(
        { name: "Par", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Portée", value: `${targets.length} ${scope}`, inline: true },
        {
          name: "Montant total",
          value: `**${action === "give" ? "+" : "−"}${formatZeni(moved, "fr")}** (${formatZeni(amount, "fr")}/membre)`,
          inline: false,
        },
      );
    await this.logs.send(interaction.client, "economy", bulkEcoEmbed).catch(() => null);
    await interaction.editReply({ content: summary(targets.length, moved, scope) });
  }

  // Admin: /custom give|remove type key @cible
  @Slash({
    name: "custom",
    description: "Admin: donner/retirer un objet custom",
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  @Guard(AdminOnly)
  async customAdmin(
    @SlashChoice({ name: "give", value: "give" })
    @SlashChoice({ name: "remove", value: "remove" })
    @SlashOption({
      name: "action",
      description: "give/remove",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    action: "give" | "remove",
    @SlashChoice({ name: "card", value: "card" })
    @SlashChoice({ name: "badge", value: "badge" })
    @SlashChoice({ name: "color", value: "color" })
    @SlashChoice({ name: "title", value: "title" })
    @SlashChoice({ name: "banner", value: "banner" })
    @SlashChoice({ name: "succes", value: "succes" })
    @SlashOption({
      name: "type",
      description: "Type d'objet",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    type: CosmeticType | "succes",
    @SlashOption({
      name: "cle",
      description: "Clé",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    key: string,
    @SlashOption(
      {
        name: "membre",
        description: "Membre",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    user: User | undefined,
    @SlashOption({
      name: "role",
      description: "Rôle",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    role: Role | undefined,
    @SlashOption({
      name: "all",
      description: "Appliquer à tous les inscrits",
      type: ApplicationCommandOptionType.Boolean,
      required: false,
    })
    all: boolean | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const targets: string[] = [];
    if (user) targets.push(user.id);
    else if (role) {
      const members = await interaction.guild.members.fetch();
      for (const m of members.values()) if (m.roles.cache.has(role.id)) targets.push(m.id);
    } else if (all) {
      const ids = await this.eco.listRegisteredIds();
      targets.push(...ids);
    } else {
      await interaction.editReply({ content: "Spécifiez un membre, un rôle, ou all:true." });
      return;
    }

    for (const uid of targets) {
      if (type === "succes") {
        if (action === "give") await this.eco.grantAchievement(uid, key);
        else await this.eco.revokeAchievement(uid, key);
      } else {
        if (action === "give") await this.eco.grantItem(uid, type, key);
        else await this.eco.removeItem(uid, type, key);
      }
    }
    const customEcoEmbed = this.logs
      .makeEmbed(
        action === "give"
          ? "🎁 Attribution admin d'objet custom"
          : "🗑️ Retrait admin d'objet custom",
        action === "give" ? 0xa855f7 : 0xf97316,
      )
      .addFields(
        { name: "Par", value: `<@${interaction.user.id}>`, inline: true },
        {
          name: user ? "Membre" : "Cibles",
          value: user ? `<@${user.id}> (\`${user.id}\`)` : `${targets.length} membre(s)`,
          inline: true,
        },
        { name: "Objet", value: `\`${type}\` · **${key}**`, inline: true },
      );
    await this.logs.send(interaction.client, "economy", customEcoEmbed).catch(() => null);
    await interaction.editReply({
      content: `✅ ${type}:${key} ${action === "give" ? "donné" : "retiré"} à ${targets.length} membre(s).`,
    });
  }
}
