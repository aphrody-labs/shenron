// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { AttachmentBuilder, AuditLogEvent } from "discord.js";
import { NotBot } from "@aphrody/shenron-discord-kit";
import { Bot, Discord, Guard, On, type ArgsOf } from "discordx";
import { LogService } from "~/services/LogService";
import { formatWrittenIdentity } from "~/services/NameHistoryService";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";

// Limite de ré-upload Discord (serveur non boosté = 10 Mio). On garde une marge.
const REUPLOAD_MAX_BYTES = 8 * 1024 * 1024;

export interface BulkTranscriptEntry {
  id: string;
  createdTimestamp?: number | null;
  author?: { id?: string; username?: string } | null;
  content?: string | null;
  attachments?:
    | Iterable<{ name?: string | null; url: string }>
    | { values(): Iterable<{ name?: string | null; url: string }> };
}

/** Builds a chronological UTF-8 text transcript for `messageDeleteBulk` evidence preservation. */
export function buildBulkDeleteTranscript(
  messages: Iterable<BulkTranscriptEntry>,
  channelLabel: string,
): string {
  const sorted = [...messages].sort(
    (a, b) => (a.createdTimestamp ?? 0) - (b.createdTimestamp ?? 0),
  );
  const header = [
    `# Purge Transcript — #${channelLabel}`,
    `# Exported: ${new Date().toISOString()}`,
    `# Messages: ${sorted.length}`,
    "",
  ];
  const body = sorted.map((m) => {
    const ts = m.createdTimestamp ? new Date(m.createdTimestamp).toISOString() : "unknown-time";
    const who = m.author?.username ? `${m.author.username} (${m.author.id ?? "?"})` : "Unknown";
    const text = (m.content ?? "").trim() || "(vide ou non caché)";
    const rawAtts = m.attachments
      ? "values" in m.attachments
        ? [...m.attachments.values()]
        : [...m.attachments]
      : [];
    const attSuffix =
      rawAtts.length > 0
        ? ` [attachments: ${rawAtts.map((a) => `${a.name ?? "file"}=${a.url}`).join(", ")}]`
        : "";
    return `[${ts}] ${who} [${m.id}]: ${text}${attSuffix}`;
  });
  return [...header, ...body].join("\n");
}

@Discord()
@Bot("shenron")
@injectable()
export class MessageLogEvent {
  constructor(@inject(LogService) private logs: LogService) {}

  // Un message supprimé partiel n'a plus d'auteur : NotBot le laisse passer, comme avant.
  @On({ event: "messageDelete" })
  @Guard(NotBot)
  async onDelete([message]: ArgsOf<"messageDelete">) {
    if (!message.guild || message.guild.id !== env.GUILD_ID) return;
    if (
      await this.logs.isIgnored?.({
        channelId: message.channelId,
        roleIds: message.member?.roles?.cache?.keys(),
      })
    ) {
      return;
    }

    // Look up moderator executor in Audit Logs when someone else deleted the message.
    let deletedBy: string | null = null;
    if (message.author && typeof message.guild.fetchAuditLogs === "function") {
      try {
        const audit = await message.guild.fetchAuditLogs({
          type: AuditLogEvent.MessageDelete,
          limit: 5,
        });
        const entry = audit.entries.find(
          (e) =>
            e.targetId === message.author?.id &&
            e.extra &&
            "channel" in e.extra &&
            e.extra.channel?.id === message.channelId &&
            Date.now() - e.createdTimestamp < 6_000,
        );
        if (entry?.executor && entry.executor.id !== message.author.id) {
          deletedBy = `<@${entry.executor.id}>`;
        }
      } catch {
        // Missing ViewAuditLog permission
      }
    }

    const embed = this.logs
      .makeEmbed("🗑️ Message supprimé", 0xef4444)
      .addFields(
        {
          name: "Auteur",
          value: message.author
            ? formatWrittenIdentity({
                id: message.author.id,
                username: message.author.username,
                globalName: message.author.globalName,
                displayName: message.member?.displayName ?? message.author.globalName,
              })
            : "Inconnu",
          inline: true,
        },
        { name: "Salon", value: `<#${message.channelId}>`, inline: true },
        ...(deletedBy ? [{ name: "Supprimé par", value: deletedBy, inline: true }] : []),
        {
          name: "Contenu",
          value: message.content ? message.content.slice(0, 1024) : "*(vide ou non caché)*",
        },
      )
      .setFooter({ text: `Message ID : ${message.id}` });

    if (message.author) {
      embed.setThumbnail(message.author.displayAvatarURL());
    }

    // L'URL CDN d'un message supprimé expire vite → on rapatrie les bytes et on
    // les ré-uploade dans le salon de logs pour que l'image/vidéo persiste.
    const files: AttachmentBuilder[] = [];
    const tooLarge: string[] = [];
    for (const att of message.attachments.values()) {
      if (att.size > REUPLOAD_MAX_BYTES) {
        tooLarge.push(
          `[${att.name ?? "fichier"}](${att.url}) (${(att.size / 1024 / 1024).toFixed(1)} Mo)`,
        );
        continue;
      }
      try {
        const res = await fetch(att.url);
        if (res.status === 404 || res.status === 410) {
          logger.debug(
            { status: res.status, url: att.url },
            "Deleted attachment already expired on Discord CDN",
          );
          tooLarge.push(`[${att.name ?? "fichier"}](${att.url}) (expiré sur le CDN)`);
          continue;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        files.push(new AttachmentBuilder(buf, { name: att.name ?? "attachment" }));
      } catch (err) {
        logger.warn({ err, url: att.url }, "Failed to re-upload deleted attachment");
        tooLarge.push(`[${att.name ?? "fichier"}](${att.url}) (récupération échouée)`);
      }
    }
    if (tooLarge.length) {
      embed.addFields({
        name: "Pièces jointes non rapatriées",
        value: tooLarge.join("\n").slice(0, 1024),
      });
    }

    await this.logs.send(message.client, "message", embed, files);
  }

  @On({ event: "messageDeleteBulk" })
  async onDeleteBulk([messages, channel]: ArgsOf<"messageDeleteBulk">) {
    if (!("guild" in channel) || !channel.guild || channel.guild.id !== env.GUILD_ID) return;
    if (await this.logs.isIgnored?.({ channelId: channel.id })) return;

    let deletedBy = "Inconnu / commande purge";
    if (typeof channel.guild.fetchAuditLogs === "function") {
      try {
        const audit = await channel.guild.fetchAuditLogs({
          type: AuditLogEvent.MessageBulkDelete,
          limit: 3,
        });
        const entry = audit.entries.find(
          (e) => e.targetId === channel.id && Date.now() - e.createdTimestamp < 10_000,
        );
        if (entry?.executor) deletedBy = `<@${entry.executor.id}>`;
      } catch {
        // Missing ViewAuditLog permission
      }
    }

    const previewLines = [...messages.values()]
      .reverse()
      .filter((m) => m.content?.trim())
      .slice(-10)
      .map(
        (m) => `**${m.author?.username ?? "?"}:** ${m.content!.replace(/\s+/g, " ").slice(0, 90)}`,
      );

    const embed = this.logs
      .makeEmbed(`🧹 Suppression en masse (${messages.size} messages)`, 0xf97316)
      .addFields(
        { name: "Salon", value: `<#${channel.id}>`, inline: true },
        { name: "Quantité", value: String(messages.size), inline: true },
        { name: "Par", value: deletedBy, inline: true },
        ...(previewLines.length > 0
          ? [
              {
                name: "Aperçu des derniers messages",
                value: previewLines.join("\n").slice(0, 1024),
              },
            ]
          : []),
      );

    const channelLabel =
      "name" in channel && typeof channel.name === "string" ? channel.name : channel.id;
    const transcript = buildBulkDeleteTranscript(messages.values(), channelLabel);
    const transcriptFile = new AttachmentBuilder(Buffer.from(transcript, "utf8"), {
      name: `purge-transcript-${channel.id}-${Date.now()}.txt`,
    });

    await this.logs.recordDailyMetric?.("bulkPurge");
    await this.logs.send(channel.client, "message", embed, [transcriptFile]);
  }

  @On({ event: "messageUpdate" })
  async onUpdate([oldM, newM]: ArgsOf<"messageUpdate">) {
    if (
      !newM.guild ||
      newM.guild.id !== env.GUILD_ID ||
      newM.author?.bot ||
      oldM.content === newM.content
    )
      return;
    if (
      await this.logs.isIgnored?.({
        channelId: newM.channelId,
        roleIds: newM.member?.roles?.cache?.keys(),
      })
    ) {
      return;
    }
    // Embed unfurl of an uncached message: no text change to report.
    if (oldM.partial && !newM.content) return;
    const embed = this.logs
      .makeEmbed("✏️ Message modifié", 0xfbbf24)
      .addFields(
        {
          name: "Auteur",
          value: newM.author
            ? formatWrittenIdentity({
                id: newM.author.id,
                username: newM.author.username,
                globalName: newM.author.globalName,
                displayName: newM.member?.displayName ?? newM.author.globalName,
              })
            : "Inconnu",
          inline: true,
        },
        {
          name: "Salon",
          value: `<#${newM.channelId}> · [Aller au message](${newM.url})`,
          inline: true,
        },
        {
          name: "Avant",
          value: oldM.partial ? "*(non caché)*" : (oldM.content || "*(vide)*").slice(0, 1024),
        },
        { name: "Après", value: (newM.content || "*(vide)*").slice(0, 1024) },
      )
      .setFooter({ text: `Message ID : ${newM.id}` });

    if (newM.author) {
      embed.setThumbnail(newM.author.displayAvatarURL());
    }
    await this.logs.send(newM.client, "message", embed);
  }
}
