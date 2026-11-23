import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Once, Slash, SlashOption } from "discordx";
import {
  ApplicationCommandOptionType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  type ButtonInteraction,
  type Client,
  type CommandInteraction,
  type TextChannel,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { ModOnly } from "~/guards/ModOnly";
import { FeatureEnabled } from "~/guards/FeatureEnabled";
import { BackendClient } from "~/lib/backend-client";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { CronRegistry } from "~/lib/cron-registry";
import { COLORS } from "~/lib/embeds";
import { logger } from "~/lib/logger";

const MAX_DURATION_MS = 365 * 86_400_000;

function parseDuration(input: string): number | undefined {
  const m = input.trim().match(/^(\d+)\s*([smhdw])$/i);
  if (!m) return undefined;
  const n = parseInt(m[1]!, 10);
  const mult =
    { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 }[m[2]!.toLowerCase()] ?? 0;
  const ms = n * mult;
  return ms > 0 && ms <= MAX_DURATION_MS ? ms : undefined;
}

interface GiveawayView {
  id: number;
  title: string;
  reward: string;
  description: string | null;
  winners: number;
  endsAt: Date;
  ended: boolean;
  channelId: string;
  messageId: string;
  hostId: string;
}

function hydrateGiveaway(raw: Record<string, unknown>): GiveawayView {
  return {
    id: Number(raw.id ?? 0),
    title: String(raw.title ?? raw.prize ?? "Giveaway"),
    reward: String(raw.reward ?? raw.prize ?? ""),
    description: typeof raw.description === "string" ? raw.description : null,
    winners: Number(raw.winners ?? raw.winnersCount ?? 1),
    endsAt: new Date((raw.endsAt as string | number | Date) ?? Date.now()),
    ended: Boolean(raw.ended),
    channelId: String(raw.channelId ?? ""),
    messageId: String(raw.messageId ?? ""),
    hostId: String(raw.hostId ?? ""),
  };
}

function giveawayEmbed(
  gw: Pick<GiveawayView, "title" | "reward" | "description" | "winners" | "endsAt">,
  state: { entrants: number; winnerIds?: string[] | null },
): EmbedBuilder {
  const ended = state.winnerIds !== undefined && state.winnerIds !== null;
  const end = `<t:${Math.floor(gw.endsAt.getTime() / 1000)}:${ended ? "f" : "R"}>`;
  const lines = [
    gw.description ?? "",
    "",
    `**Récompense** : ${gw.reward}`,
    `**Gagnants** : ${gw.winners}`,
    `**Participants** : ${state.entrants}`,
    `**${ended ? "Terminé" : "Fin"}** : ${end}`,
  ];
  if (ended) {
    lines.push(
      "",
      state.winnerIds!.length
        ? `🏆 ${state.winnerIds!.map((id) => `<@${id}>`).join(", ")}`
        : "*Aucun participant.*",
    );
  } else {
    lines.push("", "Clique sur le bouton pour participer.");
  }
  return new EmbedBuilder()
    .setTitle(`🎁 ${gw.title}`)
    .setDescription(lines.join("\n").trim())
    .setColor(ended ? COLORS.muted : COLORS.brand)
    .setTimestamp(gw.endsAt);
}

function enterRow(disabled: boolean) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("giveaway:enter")
      .setLabel(disabled ? "Terminé" : "Participer")
      .setEmoji("🎉")
      .setStyle(disabled ? ButtonStyle.Secondary : ButtonStyle.Success)
      .setDisabled(disabled),
  );
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, FeatureEnabled("features.giveaway", "Le système de giveaway"))
@injectable()
export class GiveawayCommands {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  @Slash({
    name: "giveaway",
    description: "Créer un giveaway",
    defaultMemberPermissions: PermissionFlagsBits.ManageEvents,
  })
  @Guard(ModOnly)
  async create(
    @SlashOption({
      name: "titre",
      description: "Titre",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    title: string,
    @SlashOption({
      name: "recompense",
      description: "Récompense",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    reward: string,
    @SlashOption({
      name: "gagnants",
      description: "Nombre de gagnants",
      type: ApplicationCommandOptionType.Integer,
      required: true,
      minValue: 1,
      maxValue: 20,
    })
    winners: number,
    @SlashOption({
      name: "duree",
      description: "Durée (ex: 1h, 1d)",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    duration: string,
    @SlashOption({
      name: "salon",
      description: "Salon de publication",
      type: ApplicationCommandOptionType.Channel,
      channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
      required: false,
    })
    channel: TextChannel | undefined,
    @SlashOption({
      name: "description",
      description: "Description",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    description: string | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    const ms = parseDuration(duration);
    if (!ms) {
      await interaction.reply({
        content: "Durée invalide (ex: 30m, 1h, 2d ; un an au plus).",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const ch = channel ?? (interaction.channel as TextChannel | null);
    if (!ch || typeof ch.send !== "function") {
      await interaction.reply({
        content: "Ce salon ne peut pas recevoir de giveaway.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const endsAt = new Date(Date.now() + ms);
    const draft = { title, reward, description: description ?? null, winners, endsAt };

    const msg = await ch
      .send({ embeds: [giveawayEmbed(draft, { entrants: 0 })], components: [enterRow(false)] })
      .catch((err) => {
        logger.warn({ err, channelId: ch.id }, "giveaway publish failed");
        return null;
      });
    if (!msg) {
      await interaction.editReply({ content: `❌ Impossible de publier dans ${ch}.` });
      return;
    }
    await this.backend.giveaways.create({
      channelId: ch.id,
      messageId: msg.id,
      prize: reward,
      winnersCount: winners,
      hostId: interaction.user.id,
      endsAt: endsAt.getTime(),
      ...(title ? ({ title } as Record<string, unknown>) : {}),
      ...(description ? ({ description } as Record<string, unknown>) : {}),
    });
    await interaction.editReply({ content: `✅ Giveaway publié dans ${ch}.` });
  }

  @ButtonComponent({ id: "giveaway:enter" })
  async enter(interaction: ButtonInteraction) {
    if (!interaction.message) return;
    const raw = await this.backend.giveaways.getByMessage(interaction.message.id).catch(() => null);
    const gw = raw ? hydrateGiveaway(raw as unknown as Record<string, unknown>) : null;
    if (!gw || gw.ended || gw.endsAt.getTime() <= Date.now()) {
      await interaction.reply({ content: "Giveaway terminé.", flags: MessageFlags.Ephemeral });
      return;
    }
    const res = await this.backend.giveaways.toggleEntry(gw.id, interaction.user.id);
    await interaction.reply({
      content: res.entered
        ? `🎉 Participation enregistrée ! (${res.count} participant${res.count > 1 ? "s" : ""})`
        : "Tu participes déjà.",
      flags: MessageFlags.Ephemeral,
    });
    if (res.entered) {
      await interaction.message
        .edit({ embeds: [giveawayEmbed(gw, { entrants: res.count })] })
        .catch(() => {});
    }
  }
}

@Discord()
@Bot("shenron")
@injectable()
export class GiveawayTicker {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(MessageTemplateService) private msg: MessageTemplateService,
    @inject(CronRegistry) private cron: CronRegistry,
  ) {}

  @Once({ event: "clientReady" })
  async start([client]: [Client]) {
    this.cron.register({
      name: "giveaway-ticker",
      description: "Tirage au sort automatique des giveaways expirés",
      owner: "giveaways",
      category: "periodic",
      idempotent: true,
      duplicateBehavior: "skip",
      intervalMs: 60_000,
      fn: () => this.tick(client),
    });
  }

  async tick(client: Client) {
    const due = await this.backend.giveaways.listDue(Date.now()).catch(() => []);
    for (const raw of due) {
      const gw = hydrateGiveaway(raw as unknown as Record<string, unknown>);
      const pool = await this.backend.giveaways.listEntries(gw.id).catch(() => []);
      const picked: string[] = [];
      const copy = [...pool];
      const n = Math.min(gw.winners, copy.length);
      for (let i = 0; i < n; i++) {
        const idx = Math.floor(Math.random() * copy.length);
        picked.push(copy.splice(idx, 1)[0]!);
      }
      await this.backend.giveaways.finish(gw.id, picked).catch(() => null);

      const channel = (await client.channels
        .fetch(gw.channelId)
        .catch(() => null)) as TextChannel | null;
      const original = gw.messageId
        ? await channel?.messages.fetch(gw.messageId).catch(() => null)
        : null;
      await original
        ?.edit({
          embeds: [giveawayEmbed(gw, { entrants: pool.length, winnerIds: picked })],
          components: [enterRow(true)],
        })
        .catch(() => {});

      if (picked.length) {
        const target = await this.msg.resolveTarget("giveaway_winner", client);
        if (target?.enabled !== false) {
          const published = await this.msg.publish(
            "giveaway_winner",
            {
              winners: picked.map((id) => `<@${id}>`).join(" "),
              prize: gw.reward,
              title: gw.title,
            },
            client,
          );
          if (!published) {
            await channel
              ?.send({
                content: `🎉 Résultat du giveaway **${gw.title}**\nGagnant${picked.length > 1 ? "s" : ""} : ${picked.map((id) => `<@${id}>`).join(", ")}\nRécompense : ${gw.reward}`,
              })
              .catch(() => {});
          }
        }
      } else {
        await channel
          ?.send({ content: `😔 Giveaway **${gw.title}** terminé sans participants.` })
          .catch(() => {});
      }
    }
  }
}
