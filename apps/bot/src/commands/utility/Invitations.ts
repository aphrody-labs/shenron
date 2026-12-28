// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashChoice, SlashOption } from "discordx";
import type { InviteEntry, InviteStatsResponse } from "@aphrody/shenron-api/bot-client";
import { ApplicationCommandOptionType, type CommandInteraction, type User } from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { BackendClient } from "~/lib/backend-client";
import { InviteTracker } from "~/services/InviteTracker";
import { SettingsService } from "~/services/SettingsService";
import { userTransformer } from "~/lib/slash-user";
import { brandedEmbed } from "~/lib/embeds";

const INVITE_LEAVES_KEY = "engage.invites.leaves";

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
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(InviteTracker) private tracker: InviteTracker,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  @Slash({
    name: "invitations",
    description: "Voir le compteur et les liens d'invitation d'un membre ou le classement Top 10",
  })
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
    @SlashChoice({ name: "profile", value: "profile" })
    @SlashChoice({ name: "top", value: "top" })
    @SlashOption({
      name: "mode",
      description: "Afficher un profil ou le classement Top 10 des recruteurs",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    mode: "profile" | "top" | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();

    if (interaction.guild) {
      await this.tracker.sync(interaction.guild).catch(() => null);
    }

    if (mode === "top") {
      const [dbRows, rawLeaves] = await Promise.all([
        this.backend.rpcOr<
          Array<{ inviterId: string; total: number; uniqueUsers: number; week: number }>
        >("invites.leaderboard", { limit: 30 }, []),
        this.settings.getRaw(INVITE_LEAVES_KEY).catch(() => undefined),
      ]);

      let leavesMap: Record<string, { leftUserIds?: string[] }> = {};
      if (rawLeaves) {
        try {
          leavesMap = JSON.parse(rawLeaves) as Record<string, { leftUserIds?: string[] }>;
        } catch {
          leavesMap = {};
        }
      }

      const liveByInviter = interaction.guild
        ? this.tracker.getAllInvitersLiveSummary(interaction.guild)
        : new Map<string, number>();

      const merged = new Map<
        string,
        { inviterId: string; total: number; left: number; active: number; week: number }
      >();

      for (const r of dbRows) {
        const left = leavesMap[r.inviterId]?.leftUserIds?.length ?? 0;
        const live = liveByInviter.get(r.inviterId) ?? 0;
        const total = Math.max(r.total, live);
        merged.set(r.inviterId, {
          inviterId: r.inviterId,
          total,
          left,
          active: Math.max(0, total - left),
          week: r.week,
        });
      }
      for (const [inviterId, liveTotal] of liveByInviter) {
        if (liveTotal <= 0 || merged.has(inviterId)) continue;
        const left = leavesMap[inviterId]?.leftUserIds?.length ?? 0;
        merged.set(inviterId, {
          inviterId,
          total: liveTotal,
          left,
          active: Math.max(0, liveTotal - left),
          week: 0,
        });
      }

      const top = [...merged.values()]
        .filter((e) => e.total > 0)
        .sort((a, b) => b.active - a.active || b.total - a.total)
        .slice(0, 10);

      if (top.length === 0) {
        await interaction.editReply({
          embeds: [
            brandedEmbed({
              title: "🏆 Classement des recruteurs",
              description: "Aucune invitation active enregistrée pour le moment.",
              kind: "muted",
            }),
          ],
        });
        return;
      }

      const medals = ["🥇", "🥈", "🥉"];
      const lines = top.map((e, i) => {
        const rank = medals[i] ?? `\`#${i + 1}\``;
        return `${rank} <@${e.inviterId}> — **${e.active}** actif(s) · ${e.total} total · ${e.left} parti(s)${e.week > 0 ? ` · *+${e.week} (7j)*` : ""}`;
      });

      await interaction.editReply({
        allowedMentions: { parse: [] },
        embeds: [
          brandedEmbed({
            title: "🏆 Top 10 des recruteurs",
            description: [
              ...lines,
              "",
              "*Paliers auto-récompensés : **5** (+1 500 Ƶ) · **15** (+5 000 Ƶ) · **30** (+12 000 Ƶ) invitations actives.*",
            ].join("\n"),
            kind: "info",
            footer: "Classement live Discord + historique DB · dragonballfr.com",
          }),
        ],
      });
      return;
    }

    const user = target ?? interaction.user;

    const [stats, rawLeaves] = await Promise.all([
      this.backend.rpcOr<InviteStatsResponse>(
        "invites.stats",
        { inviterId: user.id },
        { total: 0, week: 0, firstTs: null, recent: [] },
      ),
      this.settings.getRaw(INVITE_LEAVES_KEY).catch(() => undefined),
    ]);

    let leftCount = 0;
    if (rawLeaves) {
      try {
        const parsed = JSON.parse(rawLeaves) as Record<string, { leftUserIds?: string[] }>;
        leftCount = parsed[user.id]?.leftUserIds?.length ?? 0;
      } catch {
        leftCount = 0;
      }
    }

    const live = interaction.guild
      ? this.tracker.getInviterLiveSummary(interaction.guild, user.id)
      : { totalUses: 0, links: [] };
    const total = Math.max(stats.total, live.totalUses);
    const active = Math.max(0, total - leftCount);

    if (total === 0 && live.links.length === 0) {
      await interaction.editReply({
        embeds: [
          brandedEmbed({
            title: "📨 Invitations",
            description: `<@${user.id}> n'a encore invité personne (aucune utilisation enregistrée ni lien actif).`,
            kind: "muted",
          }),
        ],
      });
      return;
    }

    const recentLines = stats.recent
      .slice(0, 5)
      .map((r) => `• <@${r.userId}> · <t:${toEpochSec(r.joinedAt)}:R> · \`${r.code ?? "?"}\``)
      .join("\n");

    const linkLines = live.links
      .slice(0, 5)
      .map(
        (l) =>
          `• \`discord.gg/${l.code}\` — **${l.uses}** util.${l.channelId ? ` (<#${l.channelId}>)` : ""}`,
      )
      .join("\n");

    const embed = brandedEmbed({
      title: `📨 Invitations — ${user.displayName ?? user.username}`,
      kind: "info",
      footer: "Suivi en direct Discord + historique DB · dragonballfr.com",
    })
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "Total", value: `**${total}** invitation(s)`, inline: true },
        {
          name: "Actifs / Partis",
          value: `**${active}** actif(s) · **${leftCount}** parti(s)`,
          inline: true,
        },
        { name: "7 derniers jours", value: `**${stats.week}**`, inline: true },
      );

    if (linkLines) {
      embed.addFields({ name: "Liens Discord actifs", value: linkLines, inline: false });
    }
    if (recentLines) {
      embed.addFields({ name: "5 derniers arrivants suivis", value: recentLines, inline: false });
    }

    await interaction.editReply({ embeds: [embed] });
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
    await interaction.deferReply();
    const entry = await this.backend.rpcOr<InviteEntry | null>(
      "invites.inviterOf",
      { userId: target.id },
      null,
    );

    if (!entry) {
      await interaction.editReply({
        embeds: [
          brandedEmbed({
            title: `🔍 Inviteur de ${target.displayName ?? target.username}`,
            description: `Aucune donnée enregistrée pour <@${target.id}> (arrivé avant l'activation du suivi ou via le lien Vanity).`,
            kind: "muted",
          }),
        ],
      });
      return;
    }

    let inviterCountText = "";
    if (entry.inviterId) {
      const invStats = await this.backend
        .rpcOr<InviteStatsResponse>(
          "invites.stats",
          { inviterId: entry.inviterId },
          { total: 0, week: 0, firstTs: null, recent: [] },
        )
        .catch(() => null);
      const liveUses = interaction.guild
        ? this.tracker.getInviterLiveSummary(interaction.guild, entry.inviterId).totalUses
        : 0;
      const total = Math.max(invStats?.total ?? 0, liveUses, 1);
      inviterCountText = ` (**${total}** invitation(s) au total)`;
    }

    const embed = brandedEmbed({
      title: `🔍 Inviteur de ${target.displayName ?? target.username}`,
      kind: "success",
    })
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "Membre", value: `<@${target.id}>`, inline: true },
        {
          name: "Invité par",
          value: entry.inviterId
            ? `<@${entry.inviterId}>${inviterCountText}`
            : "Inconnu (vanity / non tracké)",
          inline: true,
        },
        {
          name: "Code",
          value: entry.code ? `\`discord.gg/${entry.code}\`` : "—",
          inline: true,
        },
        {
          name: "Rejoint",
          value: `<t:${toEpochSec(entry.joinedAt)}:F>`,
          inline: false,
        },
      );

    await interaction.editReply({ embeds: [embed] });
  }
}
