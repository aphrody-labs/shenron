import { injectable, inject } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashOption } from "discordx";
import {
  ApplicationCommandOptionType,
  MessageFlags,
  type CommandInteraction,
  type User,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { BackendClient } from "~/lib/backend-client";
import { userTransformer } from "~/lib/slash-user";
import { brandedEmbed } from "~/lib/embeds";

interface InviteEntry {
  userId: string;
  inviterId: string | null;
  code: string | null;
  joinedAt: string | number;
}

interface InviteStatsResponse {
  total: number;
  week: number;
  firstTs?: string | number | null;
  recent: InviteEntry[];
}

function toEpochSec(v: string | number | null | undefined): number {
  if (!v) return 0;
  const ms = typeof v === "number" ? v : Date.parse(v);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class InvitationsCommand {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  @Slash({ name: "invitations", description: "Voir qui un membre a invité" })
  async invitations(
    @SlashOption(
      {
        name: "membre",
        description: "Cible (défaut : toi)",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    target: User | undefined,
    interaction: CommandInteraction,
  ) {
    const user = target ?? interaction.user;
    const stats = await this.backend.rpcOr<InviteStatsResponse>(
      "invites.stats",
      { inviterId: user.id },
      { total: 0, week: 0, firstTs: null, recent: [] },
    );

    if (stats.total === 0) {
      await interaction.reply({
        embeds: [
          brandedEmbed({
            title: "📨 Invitations",
            description: `<@${user.id}> n'a encore invité personne (depuis l'activation du suivi).`,
            kind: "muted",
          }),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const recentLines = stats.recent
      .map(
        (r) =>
          `• <@${r.userId}> · <t:${toEpochSec(r.joinedAt)}:R> · code \`${r.code ?? "?"}\``,
      )
      .join("\n");

    const embed = brandedEmbed({
      title: `📨 Invitations — ${user.username}`,
      kind: "info",
      footer: "Suivi depuis l'activation · lien vanity non suivi",
    })
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "Total", value: `**${stats.total}** membre(s) invité(s)`, inline: true },
        { name: "7 derniers jours", value: `**${stats.week}**`, inline: true },
        {
          name: "Première invitation",
          value: stats.firstTs ? `<t:${toEpochSec(stats.firstTs)}:R>` : "—",
          inline: true,
        },
        { name: "5 plus récents", value: recentLines || "—" },
      );

    await interaction.reply({ embeds: [embed] });
  }

  @Slash({ name: "inviteur", description: "Voir qui a invité un membre" })
  async inviter(
    @SlashOption(
      {
        name: "membre",
        description: "Membre dont on cherche l'inviteur",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    target: User,
    interaction: CommandInteraction,
  ) {
    const entry = await this.backend.rpcOr<InviteEntry | null>(
      "invites.inviterOf",
      { userId: target.id },
      null,
    );

    if (!entry) {
      await interaction.reply({
        embeds: [
          brandedEmbed({
            title: `🔍 Inviteur de ${target.username}`,
            description: `Aucune donnée pour <@${target.id}> (arrivé avant l'activation du suivi, ou par le lien vanity).`,
            kind: "muted",
          }),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const embed = brandedEmbed({ title: `🔍 Inviteur de ${target.username}`, kind: "success" })
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "Membre", value: `<@${target.id}>`, inline: true },
        {
          name: "Invité par",
          value: entry.inviterId ? `<@${entry.inviterId}>` : "Inconnu (vanity / non tracké)",
          inline: true,
        },
        {
          name: "Code",
          value: entry.code ? `\`${entry.code}\`` : "—",
          inline: true,
        },
        {
          name: "Rejoint",
          value: `<t:${toEpochSec(entry.joinedAt)}:F>`,
          inline: false,
        },
      );

    await interaction.reply({ embeds: [embed] });
  }
}
