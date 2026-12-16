import { singleton, inject, container } from "tsyringe";
import {
  ChannelType,
  PermissionFlagsBits,
  type CategoryChannel,
  type Guild,
  type TextChannel,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
} from "discord.js";
import type { TicketRow as TicketDto } from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { env } from "~/lib/env";
import { SettingsService, TICKET_KIND_LABELS, type TicketKind } from "./SettingsService";
import { MessageTemplateService } from "./MessageTemplateService";
import { executeWebhook, parseWebhookUrl, type Embed as WebhookEmbed } from "~/lib/discord-webhook";
import { logger } from "~/lib/logger";
import { brandedEmbed } from "~/lib/embeds";

export type { TicketKind };

export interface TicketRow extends Omit<TicketDto, "id" | "createdAt" | "closedAt"> {
  createdAt: Date;
  closedAt?: Date | null;
}

function hydrateTicket(raw: Record<string, unknown> | null | undefined): TicketRow | undefined {
  if (!raw || typeof raw.channelId !== "string") return undefined;
  return {
    channelId: raw.channelId,
    ownerId: String(raw.ownerId ?? raw.userId ?? ""),
    kind: String(raw.kind ?? "report"),
    context:
      typeof raw.context === "string"
        ? raw.context
        : typeof raw.subject === "string"
          ? raw.subject
          : null,
    closed: Boolean(raw.closed ?? raw.status === "closed"),
    createdAt: raw.createdAt ? new Date(raw.createdAt as string | number | Date) : new Date(),
    closedAt: raw.closedAt ? new Date(raw.closedAt as string | number | Date) : null,
    closedBy: typeof raw.closedBy === "string" ? raw.closedBy : null,
  };
}

@singleton()
export class TicketService {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  async create(
    guild: Guild,
    ownerId: string,
    kind: TicketKind,
    context: string,
  ): Promise<TextChannel> {
    const categoryId = env.TICKET_CATEGORY_ID;
    const category = categoryId
      ? ((await guild.channels.fetch(categoryId).catch(() => null)) as CategoryChannel | null)
      : null;

    const owner = await guild.members.fetch(ownerId).catch(() => null);
    const username = owner?.user.username ?? "user";
    const name = `ticket-${kind}-${username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 90);

    const channel = (await guild.channels.create({
      name,
      type: ChannelType.GuildText,
      parent: category?.id,
      topic: `Ticket ${TICKET_KIND_LABELS[kind]} · <@${ownerId}>`,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: ownerId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
          ],
        },
      ],
    })) as TextChannel;

    try {
      await this.backend.tickets.create({
        channelId: channel.id,
        userId: ownerId,
        kind,
        subject: context,
      });
    } catch (err) {
      await channel.delete("ticket row insert failed").catch(() => {});
      throw err;
    }
    await this.applyAccessRoles(guild, channel.id, kind);

    const templates = container.resolve(MessageTemplateService);
    const ticketRender = await templates.render("ticket_opened", {
      ownerId,
      kind: TICKET_KIND_LABELS[kind].toLowerCase(),
      context: context || "Aucun contexte fourni.",
    });

    const embed = brandedEmbed({
      title: `🎫 Ticket — ${TICKET_KIND_LABELS[kind]}`,
      description: (ticketRender?.rendered ?? (context || "Aucun contexte fourni.")).slice(0, 4096),
      footer: "L'équipe te répond ici · 🔒 Fermer quand c'est réglé",
    }).addFields(
      { name: "Ouvert par", value: `<@${ownerId}>`, inline: true },
      { name: "Type", value: TICKET_KIND_LABELS[kind], inline: true },
    );

    const claimBtn = new ButtonBuilder()
      .setCustomId("ticket:claim")
      .setLabel("Prendre en charge")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("✋");
    const transcriptBtn = new ButtonBuilder()
      .setCustomId("ticket:transcript")
      .setLabel("Transcription")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("📄");
    const closeBtn = new ButtonBuilder()
      .setCustomId("ticket:close")
      .setLabel("Fermer")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🔒");
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      claimBtn,
      transcriptBtn,
      closeBtn,
    );

    if (ticketRender?.enabled !== false) {
      await channel
        .send({
          content: `<@${ownerId}>`,
          embeds: [embed],
          components: [row],
          allowedMentions: { users: [ownerId] },
        })
        .catch((err) => logger.warn({ err, channelId: channel.id }, "ticket header: send failed"));
    } else {
      await channel
        .send({
          content: `<@${ownerId}>`,
          components: [row],
          allowedMentions: { users: [ownerId] },
        })
        .catch((err) => logger.warn({ err, channelId: channel.id }, "ticket header: send failed"));
    }

    void this.notifyWebhook({
      title: `🎫 Ticket ouvert — ${TICKET_KIND_LABELS[kind]}`,
      description: context || "Aucun contexte fourni.",
      color: 0xff9800,
      fields: [
        { name: "Ouvert par", value: `<@${ownerId}>`, inline: true },
        { name: "Salon", value: `<#${channel.id}>`, inline: true },
        { name: "Type", value: TICKET_KIND_LABELS[kind], inline: true },
      ],
    });

    return channel;
  }

  private async notifyWebhook(embed: WebhookEmbed): Promise<void> {
    try {
      const settings = container.resolve(SettingsService);
      const url = await settings.getRaw("webhook.tickets");
      if (!url) return;
      const parsed = parseWebhookUrl(url);
      if (!parsed) {
        logger.warn({ url }, "webhook.tickets: URL invalide");
        return;
      }
      const username = (await settings.getRaw("webhook.tickets_username")) || "Shenron · Tickets";
      await executeWebhook(url, {
        username,
        embeds: [{ ...embed, timestamp: new Date().toISOString() }],
        allowed_mentions: { parse: [] },
      });
    } catch (err) {
      logger.warn({ err }, "webhook.tickets: send failed");
    }
  }

  async findByChannel(channelId: string): Promise<TicketRow | undefined> {
    const raw = await this.backend.tickets.getByChannel(channelId).catch(() => null);
    return hydrateTicket(raw as Record<string, unknown> | null);
  }

  async findOpenForOwner(
    guild: Guild,
    ownerId: string,
    kind: TicketKind,
  ): Promise<TicketRow | undefined> {
    const rawList = await this.backend.tickets.listOpen(ownerId).catch(() => []);
    for (const item of rawList) {
      const t = hydrateTicket(item as unknown as Record<string, unknown>);
      if (!t || t.kind !== kind || t.closed) continue;
      const ch = await guild.channels.fetch(t.channelId).catch(() => null);
      if (ch) return t;
      await this.markOrphanClosed(t.channelId);
    }
    return undefined;
  }

  async markOrphanClosed(channelId: string): Promise<void> {
    await this.backend.tickets.close(channelId, "orphan").catch(() => null);
  }

  async applyAccessRoles(guild: Guild, channelId: string, kind: TicketKind): Promise<void> {
    const roleIds = await this.settings.getTicketAccessRoles(kind);
    if (roleIds.length === 0) return;
    const ch = (await guild.channels.fetch(channelId).catch(() => null)) as TextChannel | null;
    if (!ch) return;
    for (const roleId of roleIds) {
      if (!guild.roles.cache.has(roleId)) continue;
      await ch.permissionOverwrites
        .edit(roleId, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
          AttachFiles: true,
          ManageMessages: true,
        })
        .catch((err) => logger.warn({ err, roleId, channelId }, "ticket access role: edit failed"));
    }
  }

  /** Builds a clean plain-text transcript of the last 100 messages in a ticket channel. */
  async buildTranscript(channel: TextChannel, ticket: TicketRow): Promise<Buffer> {
    const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
    const msgs = fetched
      ? [...fetched.values()].toSorted((a, b) => a.createdTimestamp - b.createdTimestamp)
      : [];
    const header = [
      `=== TRANSCRIPTION TICKET #${channel.name} ===`,
      `Type : ${TICKET_KIND_LABELS[ticket.kind as TicketKind] ?? ticket.kind}`,
      `Ouvert par : ${ticket.ownerId}`,
      `Date d'ouverture : ${ticket.createdAt.toISOString()}`,
      `Contexte : ${ticket.context ?? "Aucun"}`,
      `Messages enregistrés : ${msgs.length}`,
      "=".repeat(50),
      "",
    ];
    const body = msgs.map((m) => {
      const ts = new Date(m.createdTimestamp).toISOString().replace("T", " ").slice(0, 19);
      const author = `${m.author?.username ?? "inconnu"} (${m.author?.id ?? "?"})`;
      const att =
        m.attachments.size > 0
          ? ` [Pièces jointes: ${[...m.attachments.values()].map((a) => a.url).join(", ")}]`
          : "";
      const text = (m.content || "").replace(/\r?\n/g, " | ");
      return `[${ts} UTC] ${author}: ${text || "(embed/composant)"}${att}`;
    });
    return Buffer.from([...header, ...body].join("\n"), "utf8");
  }

  async close(channelId: string, closerId: string): Promise<boolean> {
    const t = await this.findByChannel(channelId);
    if (!t || t.closed) return false;
    await this.backend.tickets.close(channelId, closerId);
    void this.notifyWebhook({
      title: `🔒 Ticket fermé — ${TICKET_KIND_LABELS[t.kind as TicketKind] ?? t.kind}`,
      description: t.context ?? "Aucun contexte.",
      color: 0x6b7280,
      fields: [
        { name: "Ouvert par", value: `<@${t.ownerId}>`, inline: true },
        { name: "Fermé par", value: `<@${closerId}>`, inline: true },
        { name: "Durée", value: `<t:${Math.floor(t.createdAt.getTime() / 1000)}:R>`, inline: true },
      ],
    });
    return true;
  }

  async addUser(guild: Guild, channelId: string, userId: string): Promise<boolean> {
    if (userId === guild.id) return false;
    const ch = (await guild.channels.fetch(channelId).catch(() => null)) as TextChannel | null;
    if (!ch) return false;
    await ch.permissionOverwrites.edit(userId, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
    });
    return true;
  }

  async removeUser(guild: Guild, channelId: string, userId: string): Promise<boolean> {
    if (userId === guild.id) return false;
    const t = await this.findByChannel(channelId);
    if (t?.ownerId === userId) return false;
    const ch = (await guild.channels.fetch(channelId).catch(() => null)) as TextChannel | null;
    if (!ch) return false;
    await ch.permissionOverwrites.delete(userId).catch(() => {});
    return true;
  }
}
