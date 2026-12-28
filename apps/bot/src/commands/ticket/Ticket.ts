import { DEFAULT_PUBLIC_ORIGINS } from "@aphrody/shenron-config/public-urls";
import { container, injectable, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  ModalComponent,
  Once,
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
  ChannelType,
  ContainerBuilder,
  MessageFlags,
  ModalBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
  type ButtonInteraction,
  type Client,
  type CommandInteraction,
  type ModalSubmitInteraction,
  type Role,
  type TextChannel,
  type User,
} from "discord.js";
import { env } from "~/lib/env";
import { CronRegistry } from "~/lib/cron-registry";
import { GuildOnly } from "~/guards/GuildOnly";
import { AdminOnly } from "~/guards/AdminOnly";
import { FeatureEnabled } from "~/guards/FeatureEnabled";
import { TicketService } from "~/services/TicketService";
import {
  SettingsService,
  TICKET_KIND_LABELS,
  TICKET_KINDS,
  type TicketKind,
} from "~/services/SettingsService";
import { LogService } from "~/services/LogService";
import { brandedEmbed, errorEmbed, successEmbed, warningEmbed } from "~/lib/embeds";
import { logger } from "~/lib/logger";

/** Question de la modal d'ouverture : une candidature staff demande une présentation. */
const CONTEXT_PROMPT: Record<TicketKind, string> = {
  report: "Que voulez-vous signaler ?",
  achat: "Contexte (décrivez votre demande)",
  shop: "Contexte (décrivez votre demande)",
  abus: "Que s'est-il passé ?",
  staff: "Présentation, motivations, disponibilités",
};

const isTicketKind = (value: string): value is TicketKind =>
  (TICKET_KINDS as readonly string[]).includes(value);

import {
  actions,
  button,
  card,
  link,
  replyPayload,
  section,
  separator,
  type ButtonStyleName,
} from "~/ui";

export const TICKET_BANNER_URL = `${DEFAULT_PUBLIC_ORIGINS.cdn}/assets/gallery/public/ticket-beerus.png`;

export function buildTicketPanelMessage() {
  const categories: Array<{
    id: TicketKind;
    title: string;
    desc: string;
    access: string;
    label: string;
    emoji: string;
    style: ButtonStyleName;
  }> = [
    {
      id: "report",
      title: "🚨 Signaler un membre",
      desc: "Comportement, spam, harcèlement ou infraction",
      access: "Helpeurs → Direction",
      label: "Signaler",
      emoji: "🚨",
      style: "danger",
    },
    {
      id: "achat",
      title: "🛒 Support & Achats",
      desc: "Question générale, aide serveur ou achat",
      access: "Helpeurs → Direction",
      label: "Support & Achats",
      emoji: "🛒",
      style: "primary",
    },
    {
      id: "shop",
      title: "🏪 Boutique & Site",
      desc: "Problème dragonballfr.com, profil ou rôle",
      access: "Modérateurs → Direction",
      label: "Boutique & Site",
      emoji: "🏪",
      style: "secondary",
    },
    {
      id: "abus",
      title: "⚠️ Abus de Permission",
      desc: "Signalement confidentiel visant un membre du staff",
      access: "Resp. Staff & Direction",
      label: "Abus Staff",
      emoji: "⚠️",
      style: "danger",
    },
    {
      id: "staff",
      title: "📝 Candidature Staff",
      desc: "Postuler pour rejoindre l'équipe Dragon Ball FR",
      access: "Resp. Staff & Direction",
      label: "Candidature",
      emoji: "📝",
      style: "success",
    },
  ];

  return replyPayload({
    public: true,
    components: [
      card({
        accent: "brand",
        title: "🎫 CENTRE DE SUPPORT & TICKETS — DRAGON BALL FR",
        lines: [
          "Besoin d'aide, d'un signalement ou envie de rejoindre l'équipe ? Sélectionne la catégorie adaptée pour ouvrir un **salon privé sécurisé** avec le staff habilité.",
        ],
        media: { url: TICKET_BANNER_URL, description: "Centre de support Dragon Ball FR" },
        blocks: [
          separator({ spacing: "small", divider: true }),
          ...categories.map((cat) =>
            section({
              lines: [`**${cat.title}**`, `${cat.desc}\n-# Accès : ${cat.access}`],
              button: button({
                id: `ticket:open:${cat.id}`,
                label: cat.label,
                emoji: cat.emoji,
                style: cat.style,
              }),
            }),
          ),
        ],
        footer:
          "🔒 Accès cloisonné par hiérarchie · Un ticket ouvert par catégorie · Transcription archivée automatiquement",
        actions: actions(
          link({ label: "dragonballfr.com", url: "https://dragonballfr.com", emoji: "🐉" }),
        ),
      }),
    ],
  });
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, FeatureEnabled("features.tickets", "Le système de tickets"))
@injectable()
export class TicketCommands {
  constructor(
    @inject(TicketService) private tickets: TicketService,
    @inject(LogService) private logs: LogService,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  @Once({ event: "clientReady" })
  async initTicketSla([client]: [Client]) {
    if (!container.isRegistered(CronRegistry)) return;
    container.resolve(CronRegistry).register({
      name: "ticket-sla-reminder",
      description: "Rappel dans logs-alertes si un ticket reste sans prise en charge > 24h",
      intervalMs: 2 * 60 * 60_000,
      fn: async () => {
        await this.checkStaleTickets(client);
      },
    });
  }

  async checkStaleTickets(client: Client): Promise<number> {
    const guild = client.guilds.cache.get(env.GUILD_ID);
    if (!guild) return 0;
    const now = Date.now();
    const SLA_MS = 24 * 60 * 60_000;
    let alerted = 0;
    for (const ch of guild.channels.cache.values()) {
      if (ch.type !== ChannelType.GuildText || !ch.name.startsWith("ticket-")) continue;
      if (now - ch.createdTimestamp < SLA_MS) continue;
      const ticket = await this.tickets.findByChannel(ch.id).catch(() => null);
      if (!ticket || ticket.closed) continue;
      const claimed = await this.settings
        .getRaw(`engage.ticket.claimed.${ch.id}`)
        .catch(() => null);
      if (claimed) continue;
      const alreadyReminded = await this.settings
        .getRaw(`engage.ticket.sla_reminded.${ch.id}`)
        .catch(() => null);
      if (alreadyReminded === "1") continue;

      const embed = this.logs.makeEmbed("⏰ Ticket en attente depuis > 24 h", 0xf59e0b).addFields(
        { name: "Salon", value: `<#${ch.id}>`, inline: true },
        { name: "Ouvert par", value: `<@${ticket.ownerId}>`, inline: true },
        {
          name: "Ouvert",
          value: `<t:${Math.floor(ch.createdTimestamp / 1000)}:R>`,
          inline: true,
        },
        {
          name: "Statut",
          value: "Aucun membre du staff n'a encore cliqué sur **Prendre en charge**.",
        },
      );
      await this.logs.send(client, "modNotify", embed).catch(() => null);
      await this.settings.set(`engage.ticket.sla_reminded.${ch.id}`, "1").catch(() => null);
      alerted++;
    }
    return alerted;
  }

  @ButtonComponent({ id: /^ticket:rate:\d{17,20}:[1-5]$/ })
  async onRateTicket(interaction: ButtonInteraction) {
    const [, , channelId, starsRaw] = interaction.customId.split(":");
    const stars = Number.parseInt(starsRaw ?? "5", 10);
    const already = await this.settings
      .getRaw(`engage.ticket.rated.${channelId}`)
      .catch(() => null);
    if (already) {
      await interaction.reply({
        content: "Tu as déjà évalué ce ticket, merci !",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await this.settings.set(`engage.ticket.rated.${channelId}`, String(stars)).catch(() => null);
    const starsBar = "★".repeat(stars) + "☆".repeat(Math.max(0, 5 - stars));

    const thanksCard = new ContainerBuilder()
      .setAccentColor(stars >= 4 ? 0x22c55e : stars >= 3 ? 0xf59e0b : 0xef4444)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          [
            "-# 🎫 SUPPORT DRAGON BALL FR",
            `### Merci pour ton avis ! (${starsBar} · ${stars}/5)`,
            "Ton retour a été transmis à l'équipe pour améliorer la qualité du support.",
          ].join("\n"),
        ),
      );
    await interaction.update({
      flags: MessageFlags.IsComponentsV2,
      components: [thanksCard],
    });

    const claimedBy = await this.settings
      .getRaw(`engage.ticket.claimed.${channelId}`)
      .catch(() => null);
    const rateEmbed = this.logs
      .makeEmbed(
        `⭐ Avis support · ${stars}/5 (${starsBar})`,
        stars >= 4 ? 0x22c55e : stars >= 3 ? 0xf59e0b : 0xef4444,
      )
      .setThumbnail(interaction.user.displayAvatarURL())
      .addFields(
        {
          name: "Membre",
          value: `<@${interaction.user.id}> (\`${interaction.user.id}\`)`,
          inline: true,
        },
        { name: "Note", value: `**${stars}/5** (${starsBar})`, inline: true },
        ...(claimedBy ? [{ name: "Staff en charge", value: `<@${claimedBy}>`, inline: true }] : []),
      )
      .setFooter({ text: `Ticket channel ID : ${channelId}` });
    await this.logs.send(interaction.client, "ticket", rateEmbed).catch(() => null);
  }

  // Admin : publier le panel
  @Slash({
    name: "ticket-panel",
    description: "Publier le panel de tickets",
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  @Guard(AdminOnly)
  async publishPanel(interaction: CommandInteraction) {
    await interaction.reply(buildTicketPanelMessage());
  }

  // Bouton Ouvrir → affiche la modal de contexte
  @ButtonComponent({ id: /^ticket:open:[a-z]+$/ })
  async openModal(interaction: ButtonInteraction) {
    const kind = interaction.customId.split(":")[2] ?? "";
    if (!isTicketKind(kind)) return;
    const modal = new ModalBuilder()
      .setCustomId(`ticket:submit:${kind}`)
      .setTitle(`Ticket — ${TICKET_KIND_LABELS[kind]}`);
    const input = new TextInputBuilder()
      .setCustomId("context")
      .setLabel(CONTEXT_PROMPT[kind])
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(1500);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
    await interaction.showModal(modal);
  }

  // Soumission modal → création du ticket
  @ModalComponent({ id: /^ticket:submit:[a-z]+$/ })
  async submitModal(interaction: ModalSubmitInteraction) {
    if (!interaction.guild) return;
    const kind = interaction.customId.split(":")[2] ?? "";
    if (!isTicketKind(kind)) return;
    const context = interaction.fields.getTextInputValue("context");
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // One open ticket per member and type: a double click on the panel used
    // to create two channels.
    const existing = await this.tickets.findOpenForOwner(
      interaction.guild,
      interaction.user.id,
      kind,
    );
    if (existing) {
      await interaction.editReply({
        embeds: [
          warningEmbed(
            "Ticket déjà ouvert",
            `Tu as déjà un ticket **${TICKET_KIND_LABELS[kind]}** en cours : <#${existing.channelId}>.`,
          ),
        ],
      });
      return;
    }

    let channel: TextChannel;
    try {
      channel = await this.tickets.create(interaction.guild, interaction.user.id, kind, context);
    } catch (err) {
      logger.warn({ err, kind }, "ticket: create failed");
      await interaction
        .editReply({
          embeds: [
            errorEmbed(
              "Ticket non créé",
              "Le salon n'a pas pu être créé (catégorie pleine ou permissions du bot). Préviens l'équipe.",
            ),
          ],
        })
        .catch(() => {});
      return;
    }
    await interaction.editReply({
      embeds: [successEmbed("Ticket créé", `Rendez-vous dans ${channel}.`)],
    });

    // Notif mod
    const embed = this.logs
      .makeEmbed(`Nouveau ticket — ${TICKET_KIND_LABELS[kind]}`, 0xff9800)
      .addFields(
        { name: "Ouvert par", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Salon", value: `${channel}`, inline: true },
        { name: "Contexte", value: context.slice(0, 1024) },
      );
    await this.logs.send(interaction.client, "modNotify", embed);
    await this.logs.send(interaction.client, "ticket", embed);
  }

  // Bouton Prendre en charge (Claim) dans le ticket
  @ButtonComponent({ id: "ticket:claim" })
  async claimButton(interaction: ButtonInteraction) {
    if (!interaction.channel || !interaction.guild) return;
    const channel = interaction.channel as TextChannel;
    const ticket = await this.tickets.findByChannel(channel.id);
    if (!ticket || ticket.closed) {
      await interaction.reply({
        embeds: [warningEmbed("Ticket indisponible", "Ce ticket est déjà fermé ou introuvable.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (interaction.user.id === ticket.ownerId) {
      await interaction.reply({
        embeds: [
          warningEmbed(
            "Réservé au staff",
            "Seul un membre de l'équipe peut prendre en charge ce ticket.",
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await this.settings
      .set(`engage.ticket.claimed.${channel.id}`, interaction.user.id)
      .catch(() => {});
    await channel
      .setTopic(
        `Ticket ${ticket.kind} · <@${ticket.ownerId}> · Pris en charge par ${interaction.user.username}`,
      )
      .catch(() => {});
    await interaction.reply({
      embeds: [
        successEmbed(
          "Ticket pris en charge",
          `✋ <@${interaction.user.id}> s'occupe désormais de ce ticket.`,
        ),
      ],
    });
  }

  // Bouton Transcription manuelle dans le ticket
  @ButtonComponent({ id: "ticket:transcript" })
  async transcriptButton(interaction: ButtonInteraction) {
    if (!interaction.channel || !interaction.guild) return;
    const channel = interaction.channel as TextChannel;
    const ticket = await this.tickets.findByChannel(channel.id);
    if (!ticket) {
      await interaction.reply({
        embeds: [errorEmbed("Pas un ticket", "Ce salon n'est pas un ticket.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const buf = await this.tickets.buildTranscript(channel, ticket);
    const file = new AttachmentBuilder(buf, { name: `transcript-${channel.name}.txt` });
    await interaction.editReply({
      content: "📄 Voici la transcription complète de ce ticket :",
      files: [file],
    });
  }

  // Bouton Fermer dans le ticket
  @ButtonComponent({ id: "ticket:close" })
  async closeButton(interaction: ButtonInteraction) {
    await this.closeTicket(interaction);
  }

  private async closeTicket(interaction: ButtonInteraction | CommandInteraction) {
    if (!interaction.channel || !interaction.guild) return;
    const channel = interaction.channel as TextChannel;
    const ticket = await this.tickets.findByChannel(channel.id);
    if (!ticket) {
      await interaction.reply({
        embeds: [errorEmbed("Pas un ticket", "Ce salon n'est pas un ticket.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (ticket.closed) {
      // Closed but still there: the delayed deletion was lost (bot restart).
      await interaction.reply({
        embeds: [warningEmbed("Ticket déjà fermé", "Suppression du salon restant…")],
        flags: MessageFlags.Ephemeral,
      });
      await channel.delete("ticket already closed").catch(() => {});
      return;
    }
    const ok = await this.tickets.close(channel.id, interaction.user.id);
    if (!ok) {
      await interaction.reply({
        embeds: [warningEmbed("Ticket déjà fermé", "Un autre membre vient de le fermer.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const transcriptBuf = await this.tickets.buildTranscript(channel, ticket).catch(() => null);
    const closeDelayMs = await this.settings
      .getInt("game.ticket.close_delay_ms", 10_000)
      .catch(() => 10_000);
    const closeSec = Math.round(closeDelayMs / 1000);
    await interaction.reply({
      embeds: [
        brandedEmbed({
          title: "🔒 Ticket fermé",
          description: `Fermé par <@${interaction.user.id}>. Transcription archivée — suppression du salon dans **${closeSec} s**.`,
          kind: "muted",
        }),
      ],
    });
    setTimeout(() => {
      void channel.delete(`ticket closed by ${interaction.user.username}`).catch(() => {});
    }, closeDelayMs);

    const claimedBy = await this.settings
      .getRaw(`engage.ticket.claimed.${channel.id}`)
      .catch(() => null);
    const embed = this.logs.makeEmbed("Ticket fermé · Archive", 0x6b7280).addFields(
      { name: "Fermé par", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Ouvert par", value: `<@${ticket.ownerId}>`, inline: true },
      {
        name: "Type",
        value: isTicketKind(ticket.kind) ? TICKET_KIND_LABELS[ticket.kind] : ticket.kind,
        inline: true,
      },
      ...(claimedBy
        ? [{ name: "Pris en charge par", value: `<@${claimedBy}>`, inline: true }]
        : []),
      { name: "Salon", value: `#${channel.name}` },
    );
    const files = transcriptBuf
      ? [new AttachmentBuilder(transcriptBuf, { name: `transcript-${channel.name}.txt` })]
      : undefined;
    await this.logs.send(interaction.client, "ticket", embed, files);

    // Send a clean Components V2 satisfaction rating card to the ticket opener via DM (best-effort).
    try {
      const owner = await interaction.client.users.fetch(ticket.ownerId).catch(() => null);
      if (owner && !owner.bot) {
        const ratingCard = new ContainerBuilder()
          .setAccentColor(0x0ea5e9)
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              [
                "-# 🎫 SUPPORT DRAGON BALL FR",
                `### Ton ticket (#${channel.name}) a été fermé`,
                "Comment évalues-tu la qualité de la réponse de notre équipe ?",
              ].join("\n"),
            ),
          )
          .addSeparatorComponents(
            new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
          )
          .addActionRowComponents(
            new ActionRowBuilder<ButtonBuilder>().addComponents(
              [1, 2, 3, 4, 5].map((n) =>
                new ButtonBuilder()
                  .setCustomId(`ticket:rate:${channel.id}:${n}`)
                  .setLabel(`${n}★`)
                  .setStyle(
                    n >= 4
                      ? ButtonStyle.Success
                      : n === 3
                        ? ButtonStyle.Primary
                        : ButtonStyle.Secondary,
                  ),
              ),
            ),
          );
        await owner
          .send({
            flags: MessageFlags.IsComponentsV2,
            components: [ratingCard],
          })
          .catch(() => null);
      }
    } catch {
      // Closed DMs — ignore silently.
    }
  }

  // /close
  @Slash({ name: "close", description: "Fermer le ticket courant" })
  async close(interaction: CommandInteraction) {
    if (!interaction.channel) return;
    await this.closeTicket(interaction);
  }

  // /ticket add / remove
  @Slash({ name: "ticket", description: "Ajouter/retirer quelqu'un du ticket courant" })
  async manage(
    @SlashChoice({ name: "add", value: "add" })
    @SlashChoice({ name: "remove", value: "remove" })
    @SlashOption({
      name: "action",
      description: "add/remove",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    action: "add" | "remove",
    @SlashOption(
      {
        name: "utilisateur",
        description: "Utilisateur",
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
    interaction: CommandInteraction,
  ) {
    if (!interaction.guild || !interaction.channel) return;
    const t = await this.tickets.findByChannel(interaction.channel.id);
    if (!t) {
      await interaction.reply({
        content: "Utilisable uniquement dans un ticket.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = user?.id ?? role?.id;
    if (!targetId) {
      await interaction.reply({
        content: "Spécifiez un utilisateur ou un rôle.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const mention = user ? `<@${targetId}>` : `<@&${targetId}>`;
    let done: boolean;
    try {
      done =
        action === "add"
          ? await this.tickets.addUser(interaction.guild, interaction.channel.id, targetId)
          : await this.tickets.removeUser(interaction.guild, interaction.channel.id, targetId);
    } catch (err) {
      logger.warn({ err, action, targetId }, "ticket: permission overwrite failed");
      done = false;
    }
    if (!done) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "Action refusée",
            action === "remove" && targetId === t.ownerId
              ? "Impossible de retirer l'auteur du ticket."
              : `Impossible de modifier l'accès de ${mention} à ce ticket.`,
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.reply({
      embeds: [
        successEmbed(
          action === "add" ? "Accès ajouté" : "Accès retiré",
          `${mention} ${action === "add" ? "peut maintenant voir" : "ne voit plus"} ce ticket.`,
        ),
      ],
      allowedMentions: { parse: [] },
    });
  }
}
