// SPDX-License-Identifier: Apache-2.0
/**
 * Server Utilities:
 *   - /poll (FR: sondage): interactive multi-choice button poll with live % bars
 *   - /remind (FR: rappel): personal persistent reminder delivered via DM / channel cron
 *   - /announce (FR: annonce): admin modal Dragon Ball FR announcement publisher
 *   - /role-panel (FR: panel-roles): admin self-assignable role selector panel
 */
import { injectable, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  ModalComponent,
  Once,
  SelectMenuComponent,
  Slash,
  SlashOption,
} from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type Client,
  type CommandInteraction,
  type GuildTextBasedChannel,
  type ModalSubmitInteraction,
  type Role,
  type StringSelectMenuInteraction,
} from "discord.js";
import { RACE_ROLE_IDS } from "@aphrody/shenron-config/races";
import { GuildOnly } from "~/guards/GuildOnly";
import { BackendClient } from "~/lib/backend-client";
import { CronRegistry } from "~/lib/cron-registry";
import { levelOfRoleId } from "~/lib/race-levels";
import {
  BRAND_FOOTER,
  BRAND_ICON_URL,
  brandedEmbed,
  errorEmbed,
  successEmbed,
  warningEmbed,
} from "~/lib/embeds";
import { discordTime, formatDuration, parseBoundedDuration } from "~/lib/sanction-helpers";
import { logger } from "~/lib/logger";

export interface PollState {
  id: string;
  question: string;
  options: string[];
  /** userId -> option index */
  votes: Record<string, number>;
  authorId: string;
  closed: boolean;
  createdAt: number;
}

export interface ReminderEntry {
  id: string;
  userId: string;
  channelId: string;
  message: string;
  dueAt: number;
  createdAt: number;
}

const POLL_KEY_PREFIX = "engage.poll.";
const REMINDERS_SETTING_KEY = "engage.reminders";
const MAX_REMIND_MS = 30 * 86_400_000;
const MIN_REMIND_MS = 60_000;
const POLL_EMOJIS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"] as const;

export function renderPollBar(ratio: number, width = 12): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

export function buildPollPayload(poll: PollState) {
  const counts = poll.options.map(() => 0);
  for (const idx of Object.values(poll.votes)) {
    if (idx >= 0 && idx < counts.length) counts[idx]!++;
  }
  const total = counts.reduce((a, b) => a + b, 0);

  const lines = poll.options.map((opt, idx) => {
    const count = counts[idx] ?? 0;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    const bar = renderPollBar(total > 0 ? count / total : 0);
    return `${POLL_EMOJIS[idx]} **${opt}**\n\`${bar}\` **${pct}%** (${count} vote${count > 1 ? "s" : ""})`;
  });

  const embed = new EmbedBuilder()
    .setColor(poll.closed ? 0x64748b : 0xf59e0b)
    .setAuthor({ name: "SHENRON · SONDAGE COMMUNAUTAIRE", iconURL: BRAND_ICON_URL })
    .setTitle(poll.closed ? `🔒 ${poll.question} (Terminé)` : `📊 ${poll.question}`)
    .setDescription(lines.join("\n\n"))
    .setFooter({
      text: `${total} participant${total > 1 ? "s" : ""} · Créé par sondage Shenron · ${BRAND_FOOTER}`,
    })
    .setTimestamp(new Date(poll.createdAt));

  const voteRow = new ActionRowBuilder<ButtonBuilder>();
  poll.options.forEach((opt, idx) => {
    voteRow.addComponents(
      new ButtonBuilder()
        .setCustomId(`poll:vote:${poll.id}:${idx}`)
        .setEmoji(POLL_EMOJIS[idx]!)
        .setLabel(opt.slice(0, 28))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(poll.closed),
    );
  });

  const ctrlRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`poll:close:${poll.id}`)
      .setLabel(poll.closed ? "Sondage clos" : "Clôturer le sondage")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(poll.closed),
  );

  return { embeds: [embed], components: [voteRow, ctrlRow] };
}

export async function loadReminders(backend: BackendClient): Promise<ReminderEntry[]> {
  const raw = await backend
    .rpcOr<string | null>("settings.get", { key: REMINDERS_SETTING_KEY }, null)
    .catch(() => null);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ReminderEntry[]) : [];
  } catch {
    return [];
  }
}

export async function saveReminders(
  backend: BackendClient,
  reminders: ReminderEntry[],
): Promise<void> {
  await backend
    .rpc("settings.set", {
      key: REMINDERS_SETTING_KEY,
      value: JSON.stringify(reminders.slice(-500)),
    })
    .catch(() => null);
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class ServerUtilityCommands {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(CronRegistry) private crons: CronRegistry,
  ) {}

  @Once({ event: "clientReady" })
  async init([client]: [Client]) {
    this.crons.register({
      name: "user-reminders-tick",
      intervalMs: 60_000,
      fn: async () => {
        await this.dispatchDueReminders(client);
      },
    });
    await this.dispatchDueReminders(client).catch(() => null);
  }

  async dispatchDueReminders(client: Client): Promise<number> {
    const all = await loadReminders(this.backend);
    if (all.length === 0) return 0;
    const now = Date.now();
    const due = all.filter((r) => r.dueAt <= now);
    if (due.length === 0) return 0;

    const remaining = all.filter((r) => r.dueAt > now);
    await saveReminders(this.backend, remaining);

    let delivered = 0;
    for (const item of due) {
      const emb = brandedEmbed({
        title: "⏰ Rappel Shenron",
        description: item.message,
        kind: "brand",
        footer: `Programmé ${new Date(item.createdAt).toLocaleDateString("fr-FR")} · ${BRAND_FOOTER}`,
      });
      const user = await client.users.fetch(item.userId).catch(() => null);
      const dmOk = user
        ? await user
            .send({ embeds: [emb] })
            .then(() => true)
            .catch(() => false)
        : false;
      if (!dmOk) {
        const ch = await client.channels.fetch(item.channelId).catch(() => null);
        if (ch && ch.isTextBased() && "send" in ch && typeof ch.send === "function") {
          await ch.send({ content: `<@${item.userId}>`, embeds: [emb] }).catch(() => null);
        }
      }
      delivered++;
    }
    return delivered;
  }

  // ────────────────────────────── /poll (FR: sondage)
  @Slash({
    name: "poll",
    nameLocalizations: { fr: "sondage" },
    description: "Créer un sondage interactif avec barres en direct (2 à 5 choix)",
  })
  async poll(
    @SlashOption({
      name: "question",
      description: "Question du sondage",
      type: ApplicationCommandOptionType.String,
      required: true,
      maxLength: 200,
    })
    question: string,
    @SlashOption({
      name: "option-a",
      nameLocalizations: { fr: "choix-1" },
      description: "Premier choix",
      type: ApplicationCommandOptionType.String,
      required: true,
      maxLength: 80,
    })
    optA: string,
    @SlashOption({
      name: "option-b",
      nameLocalizations: { fr: "choix-2" },
      description: "Deuxième choix",
      type: ApplicationCommandOptionType.String,
      required: true,
      maxLength: 80,
    })
    optB: string,
    @SlashOption({
      name: "option-c",
      nameLocalizations: { fr: "choix-3" },
      description: "Troisième choix (optionnel)",
      type: ApplicationCommandOptionType.String,
      required: false,
      maxLength: 80,
    })
    optC: string | undefined,
    @SlashOption({
      name: "option-d",
      nameLocalizations: { fr: "choix-4" },
      description: "Quatrième choix (optionnel)",
      type: ApplicationCommandOptionType.String,
      required: false,
      maxLength: 80,
    })
    optD: string | undefined,
    @SlashOption({
      name: "option-e",
      nameLocalizations: { fr: "choix-5" },
      description: "Cinquième choix (optionnel)",
      type: ApplicationCommandOptionType.String,
      required: false,
      maxLength: 80,
    })
    optE: string | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    const options = [optA, optB, optC, optD, optE]
      .map((s) => s?.trim())
      .filter((s): s is string => Boolean(s));

    const poll: PollState = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      question: question.trim(),
      options,
      votes: {},
      authorId: interaction.user.id,
      closed: false,
      createdAt: Date.now(),
    };
    await this.backend
      .rpc("settings.set", { key: `${POLL_KEY_PREFIX}${poll.id}`, value: JSON.stringify(poll) })
      .catch(() => null);
    await interaction.reply(buildPollPayload(poll));
  }

  private async loadPoll(pollId: string): Promise<PollState | null> {
    const raw = await this.backend
      .rpcOr<string | null>("settings.get", { key: `${POLL_KEY_PREFIX}${pollId}` }, null)
      .catch(() => null);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as PollState;
    } catch {
      return null;
    }
  }

  @ButtonComponent({ id: /^poll:vote:[a-z0-9]+:\d$/ })
  async onPollVote(interaction: ButtonInteraction) {
    const [, , pollId, idxStr] = interaction.customId.split(":");
    if (!pollId || idxStr === undefined) return;
    const idx = Number.parseInt(idxStr, 10);
    const poll = await this.loadPoll(pollId);
    if (!poll) {
      await interaction.reply({
        embeds: [errorEmbed("Sondage introuvable", "Ce sondage a expiré.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (poll.closed) {
      await interaction.reply({
        embeds: [warningEmbed("Sondage clos", "Les votes sont terminés.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    poll.votes[interaction.user.id] = idx;
    await this.backend
      .rpc("settings.set", { key: `${POLL_KEY_PREFIX}${poll.id}`, value: JSON.stringify(poll) })
      .catch(() => null);
    await interaction.update(buildPollPayload(poll));
  }

  @ButtonComponent({ id: /^poll:close:[a-z0-9]+$/ })
  async onPollClose(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const pollId = interaction.customId.split(":")[2];
    if (!pollId) return;
    const poll = await this.loadPoll(pollId);
    if (!poll) {
      await interaction.reply({
        embeds: [errorEmbed("Sondage introuvable")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const canClose =
      interaction.user.id === poll.authorId ||
      interaction.member.permissions.has(PermissionFlagsBits.ManageMessages) ||
      interaction.member.permissions.has(PermissionFlagsBits.Administrator);
    if (!canClose) {
      await interaction.reply({
        embeds: [errorEmbed("Refusé", "Seul le créateur du sondage ou un modérateur peut le clore.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    poll.closed = true;
    await this.backend
      .rpc("settings.set", { key: `${POLL_KEY_PREFIX}${poll.id}`, value: JSON.stringify(poll) })
      .catch(() => null);
    await interaction.update(buildPollPayload(poll));
  }

  // ────────────────────────────── /remind (FR: rappel)
  @Slash({
    name: "remind",
    nameLocalizations: { fr: "rappel" },
    description: "Programmer un rappel personnel envoyé en MP (ou dans le salon)",
  })
  async remind(
    @SlashOption({
      name: "duration",
      nameLocalizations: { fr: "duree" },
      description: "Délai avant le rappel (ex : 15m, 2h, 1d — max 30d)",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    duration: string,
    @SlashOption({
      name: "message",
      description: "Texte du rappel",
      type: ApplicationCommandOptionType.String,
      required: true,
      maxLength: 400,
    })
    message: string,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    const parsed = parseBoundedDuration(duration, {
      minMs: MIN_REMIND_MS,
      maxMs: MAX_REMIND_MS,
      required: true,
    });
    if (!parsed.ok) {
      await interaction.reply({
        embeds: [errorEmbed("Durée invalide", `${parsed.reason}\nBornes : **1m** à **30d**.`)],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const all = await loadReminders(this.backend);
    const mine = all.filter((r) => r.userId === interaction.user.id);
    if (mine.length >= 10) {
      await interaction.reply({
        embeds: [warningEmbed("Limite atteinte", "Tu as déjà **10 rappels** actifs en attente.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const entry: ReminderEntry = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      userId: interaction.user.id,
      channelId: interaction.channelId,
      message: message.trim(),
      dueAt: Date.now() + parsed.ms,
      createdAt: Date.now(),
    };
    all.push(entry);
    await saveReminders(this.backend, all);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`remind:cancel:${entry.id}`)
        .setLabel("Annuler ce rappel")
        .setEmoji("🗑️")
        .setStyle(ButtonStyle.Secondary),
    );
    await interaction.reply({
      embeds: [
        successEmbed(
          "⏰ Rappel programmé",
          `Je te rappellerai **${discordTime(new Date(entry.dueAt), "R")}** (${formatDuration(parsed.ms)}) :\n> ${entry.message}`,
        ),
      ],
      components: [row],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: /^remind:cancel:[a-z0-9]+$/ })
  async onCancelRemind(interaction: ButtonInteraction) {
    const id = interaction.customId.split(":")[2];
    const all = await loadReminders(this.backend);
    const found = all.find((r) => r.id === id && r.userId === interaction.user.id);
    if (!found) {
      await interaction.reply({
        embeds: [warningEmbed("Introuvable", "Ce rappel est déjà passé ou annulé.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await saveReminders(
      this.backend,
      all.filter((r) => r.id !== id),
    );
    await interaction.update({
      embeds: [successEmbed("Rappel annulé", "Ton rappel a bien été supprimé.")],
      components: [],
    });
  }

  // ────────────────────────────── /announce (FR: annonce)
  @Slash({
    name: "announce",
    nameLocalizations: { fr: "annonce" },
    description: "Publier une annonce officielle stylisée Shenron via fenêtre dédiée (staff)",
  })
  async announce(
    @SlashOption({
      name: "channel",
      nameLocalizations: { fr: "salon" },
      description: "Salon cible de l'annonce",
      type: ApplicationCommandOptionType.Channel,
      required: true,
    })
    channel: GuildTextBasedChannel,
    @SlashOption({
      name: "mention",
      description: "Rôle à mentionner (optionnel)",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    mentionRole: Role | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    if (
      !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
      !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) &&
      !interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)
    ) {
      await interaction.reply({
        embeds: [errorEmbed("Permission requise", "Commande réservée au staff.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement) {
      await interaction.reply({
        embeds: [errorEmbed("Salon invalide", "Sélectionne un salon textuel ou d'annonces.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId(`announce:modal:${channel.id}:${mentionRole?.id ?? "none"}`)
      .setTitle("Publier une annonce Dragon Ball FR");
    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("title")
          .setLabel("Titre de l'annonce")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(150),
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("body")
          .setLabel("Contenu (Markdown Discord accepté)")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(3500),
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId("image")
          .setLabel("URL d'image / bannière (optionnel)")
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setPlaceholder("https://cdn.dragonballfr.com/..."),
      ),
    );
    await interaction.showModal(modal);
  }

  @ModalComponent({ id: /^announce:modal:\d{17,20}:(?:none|\d{17,20})$/ })
  async onAnnounceModal(interaction: ModalSubmitInteraction) {
    if (!interaction.inCachedGuild()) return;
    const [, , channelId, roleId] = interaction.customId.split(":");
    const title = interaction.fields.getTextInputValue("title").trim();
    const body = interaction.fields.getTextInputValue("body").trim();
    const imageUrl = interaction.fields.getTextInputValue("image").trim();

    const ch = await interaction.guild.channels.fetch(channelId!).catch(() => null);
    if (!ch || !ch.isTextBased() || !("send" in ch)) {
      await interaction.reply({
        embeds: [errorEmbed("Salon introuvable")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setAuthor({ name: "SHENRON · ANNONCE OFFICIELLE", iconURL: BRAND_ICON_URL })
      .setTitle(title)
      .setDescription(body)
      .setFooter({ text: `Publié par ${interaction.user.username} · ${BRAND_FOOTER}` })
      .setTimestamp(new Date());
    if (/^https?:\/\/\S+$/i.test(imageUrl)) {
      embed.setImage(imageUrl);
    }

    const content =
      roleId && roleId !== "none"
        ? roleId === interaction.guild.id
          ? "@everyone"
          : `<@&${roleId}>`
        : undefined;

    await ch.send({ content, embeds: [embed] });
    await interaction.reply({
      embeds: [successEmbed("Annonce publiée", `Ton annonce a été envoyée dans <#${channelId}>.`)],
      flags: MessageFlags.Ephemeral,
    });
  }

  // ────────────────────────────── /role-panel (FR: panel-roles)
  @Slash({
    name: "role-panel",
    nameLocalizations: { fr: "panel-roles" },
    description: "Créer un menu de rôles auto-attribuables (notifs, événements, jeux — admin)",
  })
  async rolePanel(
    @SlashOption({
      name: "title",
      nameLocalizations: { fr: "titre" },
      description: "Titre du panneau de rôles",
      type: ApplicationCommandOptionType.String,
      required: true,
      maxLength: 100,
    })
    title: string,
    @SlashOption({
      name: "role-1",
      description: "Rôle 1",
      type: ApplicationCommandOptionType.Role,
      required: true,
    })
    r1: Role,
    @SlashOption({
      name: "role-2",
      description: "Rôle 2 (optionnel)",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    r2: Role | undefined,
    @SlashOption({
      name: "role-3",
      description: "Rôle 3 (optionnel)",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    r3: Role | undefined,
    @SlashOption({
      name: "role-4",
      description: "Rôle 4 (optionnel)",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    r4: Role | undefined,
    @SlashOption({
      name: "role-5",
      description: "Rôle 5 (optionnel)",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    r5: Role | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
      await interaction.reply({
        embeds: [errorEmbed("Réservé aux administrateurs", "Permission Administrateur requise.")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const botTop = interaction.guild.members.me?.roles.highest.position ?? 0;
    const rawRoles = [r1, r2, r3, r4, r5].filter((r): r is Role => Boolean(r));
    const safeRoles: Role[] = [];
    for (const r of rawRoles) {
      if (r.id === interaction.guild.id || r.managed || r.position >= botTop) continue;
      if (RACE_ROLE_IDS.includes(r.id) || levelOfRoleId(r.id) !== null) continue;
      if (
        r.permissions.has(PermissionFlagsBits.Administrator) ||
        r.permissions.has(PermissionFlagsBits.ManageGuild) ||
        r.permissions.has(PermissionFlagsBits.BanMembers) ||
        r.permissions.has(PermissionFlagsBits.KickMembers) ||
        r.permissions.has(PermissionFlagsBits.ModerateMembers)
      ) {
        continue;
      }
      if (!safeRoles.some((x) => x.id === r.id)) safeRoles.push(r);
    }

    if (safeRoles.length === 0) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "Aucun rôle éligible",
            "Les rôles staff, gérés, de race ou de palier de niveau ne peuvent pas être mis en libre-service.",
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setAuthor({ name: "SHENRON · RÔLES EN LIBRE-SERVICE", iconURL: BRAND_ICON_URL })
      .setTitle(`🎭 ${title.trim()}`)
      .setDescription(
        [
          "Sélectionne les rôles que tu souhaites ajouter ou retirer :",
          "",
          ...safeRoles.map((r) => `• ${r}`),
        ].join("\n"),
      )
      .setFooter({ text: BRAND_FOOTER });

    const menu = new StringSelectMenuBuilder()
      .setCustomId("rolepanel:toggle")
      .setPlaceholder("Choisis un ou plusieurs rôles à activer / désactiver...")
      .setMinValues(1)
      .setMaxValues(safeRoles.length)
      .addOptions(
        safeRoles.map((r) => ({
          label: r.name.slice(0, 100),
          value: r.id,
          description: `Ajouter ou retirer @${r.name}`.slice(0, 100),
        })),
      );

    await interaction.reply({
      embeds: [embed],
      components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)],
    });
  }

  @SelectMenuComponent({ id: "rolepanel:toggle" })
  async onRolePanelToggle(interaction: StringSelectMenuInteraction) {
    if (!interaction.inCachedGuild()) return;
    const botTop = interaction.guild.members.me?.roles.highest.position ?? 0;
    const added: string[] = [];
    const removed: string[] = [];

    for (const roleId of interaction.values) {
      const role = interaction.guild.roles.cache.get(roleId);
      if (!role || role.managed || role.position >= botTop) continue;
      if (RACE_ROLE_IDS.includes(role.id) || levelOfRoleId(role.id) !== null) continue;
      if (
        role.permissions.has(PermissionFlagsBits.Administrator) ||
        role.permissions.has(PermissionFlagsBits.ManageGuild) ||
        role.permissions.has(PermissionFlagsBits.ModerateMembers)
      ) {
        continue;
      }
      try {
        if (interaction.member.roles.cache.has(role.id)) {
          await interaction.member.roles.remove(role.id, "Role panel toggle");
          removed.push(`<@&${role.id}>`);
        } else {
          await interaction.member.roles.add(role.id, "Role panel toggle");
          added.push(`<@&${role.id}>`);
        }
      } catch (err) {
        logger.warn({ err, roleId }, "Role panel toggle failed");
      }
    }

    const lines: string[] = [];
    if (added.length > 0) lines.push(`✅ Ajouté(s) : ${added.join(", ")}`);
    if (removed.length > 0) lines.push(`➖ Retiré(s) : ${removed.join(", ")}`);
    if (lines.length === 0) lines.push("Aucun rôle modifié.");

    await interaction.reply({
      embeds: [successEmbed("Rôles mis à jour", lines.join("\n"))],
      flags: MessageFlags.Ephemeral,
    });
  }
}
