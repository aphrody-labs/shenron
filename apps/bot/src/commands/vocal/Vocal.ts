import { injectable, inject, container } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  ModalComponent,
  SelectMenuComponent,
  Slash,
  SlashChoice,
  SlashOption,
} from "discordx";
import { userTransformer } from "~/lib/slash-user";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type CommandInteraction,
  type EmbedBuilder,
  type GuildMember,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
  type User,
  type UserSelectMenuInteraction,
  type VoiceChannel,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import {
  VocalTempoService,
  buildVocalControlPanel,
  extractChannelIndex,
  formatTempoChannelName,
  resolveTempoRaceRoleIds,
  resolveVocalTheme,
} from "~/services/VocalTempoService";
import { errorEmbed, successEmbed } from "~/lib/embeds";
import { logger } from "~/lib/logger";
import {
  dismissVoiceSanctuary,
  generateVoiceSanctuaryReply,
  getActiveVoiceSanctuary,
  setVoiceSanctuaryPersona,
  summonVoiceSanctuary,
  type VoiceSanctuaryPersona,
} from "~/lib/voice-sanctuary";
import { SettingsService } from "~/services/SettingsService";
import { VoiceAgentService } from "~/services/VoiceAgentService";

type VocAction =
  | "kick"
  | "ban"
  | "unban"
  | "panel"
  | "lock"
  | "unlock"
  | "hide"
  | "show"
  | "claim"
  | "transfer"
  | "invoke";

function isChannelLocked(channel: VoiceChannel): boolean {
  const ow = channel.permissionOverwrites?.cache?.get(channel.guild.id);
  return Boolean(ow?.deny?.has(PermissionFlagsBits.Connect));
}

function isChannelHidden(channel: VoiceChannel): boolean {
  const ow = channel.permissionOverwrites?.cache?.get(channel.guild.id);
  return Boolean(ow?.deny?.has(PermissionFlagsBits.ViewChannel));
}

const SANCTUARY_PERSONA_LABELS: Readonly<Record<VoiceSanctuaryPersona, string>> = {
  shenron: "Shenron",
  whis: "Whis",
  beerus: "Beerus",
  grandpretre: "Grand Prêtre",
  kaio: "Maître Kaïo",
};

function buildVoiceSanctuaryPanel(opts: {
  readonly channelMention: string;
  readonly channelId: string;
  readonly persona: VoiceSanctuaryPersona;
  readonly summonerId: string;
  readonly inVoice?: boolean;
  readonly wakeWord?: string;
  readonly wakeWordRequired?: boolean;
  readonly voiceSource?: string | null;
  readonly ttsError?: string | null;
}) {
  const personaLabel = SANCTUARY_PERSONA_LABELS[opts.persona];
  const wakeRequired = opts.wakeWordRequired ?? true;
  const customWake = opts.wakeWord?.trim();
  const wakeHint = customWake
    ? `**${personaLabel}** ou **${customWake}**`
    : `**${personaLabel}** (ou *Whis / Beerus / Grand Prêtre / Kaïo*)`;
  const voiceStatus = opts.inVoice
    ? `**${personaLabel}** a rejoint ${opts.channelMention} et **t'écoute au micro** (réservé aux administrateurs · invoqué par <@${opts.summonerId}>).`
    : `**${personaLabel}** est éveillé dans ${opts.channelMention} (réservé aux administrateurs · invoqué par <@${opts.summonerId}>).`;
  const embed = successEmbed(
    `Sanctuaire Vocal — ${personaLabel}`,
    [
      voiceStatus,
      "",
      opts.inVoice
        ? wakeRequired
          ? `Mot d'activation vocal : dis ${wakeHint} avant ta question (ex. *« ${personaLabel}, c'est qui Broly ? »*, *« Hey ${personaLabel} »*, *« ${personaLabel}, répète »*, *« ${personaLabel}, appelle Beerus »*, *« ${personaLabel}, stop »* ou *« ${personaLabel}, quitte le vocal »*).`
          : `Mode **Écoute libre** actif : parle directement sans mot d'activation (dis *« ${personaLabel}, mode mot-clé »* ou clique le bouton pour revenir au mot d'activation).`
        : "Parle-lui directement dans le chat de ce salon vocal ou clique sur **Parler par écrit** ci-dessous.",
    ].join("\n"),
  ).setFooter({ text: "Agent vocal vivant Shenron · Voix Dragon Sacré + ZeroClaw + RAG Canon" });

  if (opts.inVoice && opts.voiceSource) {
    embed.addFields(
      {
        name: "Voix & Synthèse",
        value: `Active (\`${opts.voiceSource}\` · ${personaLabel})`,
        inline: true,
      },
      {
        name: "Mode d'écoute",
        value: wakeRequired ? `Mot-clé (${personaLabel})` : "Écoute libre",
        inline: true,
      },
    );
  } else if (opts.inVoice && opts.ttsError) {
    embed.addFields({
      name: "Synthèse vocale",
      value: `Indisponible (${opts.ttsError.slice(0, 220)})`,
    });
  }

  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`voc:shenron_wish:${opts.channelId}`)
      .setLabel("Parler par écrit")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`voc:shenron_mode:${opts.channelId}`)
      .setLabel(wakeRequired ? "Mode : Mot-clé" : "Mode : Libre")
      .setStyle(wakeRequired ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`voc:shenron_stop:${opts.channelId}`)
      .setLabel("Interrompre")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`voc:shenron_dismiss:${opts.channelId}`)
      .setLabel(opts.inVoice ? "Quitter le vocal" : "Renvoyer")
      .setStyle(ButtonStyle.Danger),
  );

  const personas: VoiceSanctuaryPersona[] = ["shenron", "whis", "beerus", "grandpretre", "kaio"];
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    personas.map((id) =>
      new ButtonBuilder()
        .setCustomId(`voc:shenron_persona:${opts.channelId}:${id}`)
        .setLabel(SANCTUARY_PERSONA_LABELS[id])
        .setStyle(id === opts.persona ? ButtonStyle.Success : ButtonStyle.Secondary),
    ),
  );

  return { embeds: [embed], components: [row1, row2] };
}

function isVoiceChannelType(type: ChannelType | undefined): boolean {
  return type === ChannelType.GuildVoice || type === ChannelType.GuildStageVoice;
}

/** Voice agent invocation and controls are strictly reserved to server administrators. */
function isServerAdmin(
  interaction: CommandInteraction | ButtonInteraction | ModalSubmitInteraction,
): boolean {
  if (interaction.inCachedGuild()) {
    return interaction.member.permissions.has(PermissionFlagsBits.Administrator);
  }
  return Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.Administrator));
}

function adminOnlyEmbed(): EmbedBuilder {
  return errorEmbed(
    "Réservé aux administrateurs",
    "L'agent vocal Shenron est exclusivement réservé aux administrateurs du serveur.",
  );
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class VocalCommands {
  constructor(@inject(VocalTempoService) private vts: VocalTempoService) {}

  private async logVocalAction(
    client: import("discord.js").Client,
    title: string,
    color: number,
    fields: Array<{ name: string; value: string; inline?: boolean }>,
  ): Promise<void> {
    try {
      const { LogService } = await import("~/services/LogService");
      if (!container.isRegistered(LogService)) return;
      const logs = container.resolve(LogService);
      const emb = logs.makeEmbed(title, color).addFields(fields);
      await logs.send(client, "voice", emb);
    } catch {
      // Optional in minimal test containers.
    }
  }

  private async refuse(
    interaction:
      | CommandInteraction
      | ButtonInteraction
      | StringSelectMenuInteraction
      | UserSelectMenuInteraction
      | ModalSubmitInteraction,
    embed: EmbedBuilder,
  ) {
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }

  private async resolveOwnedTempo(
    interaction:
      | ButtonInteraction<"cached">
      | StringSelectMenuInteraction<"cached">
      | UserSelectMenuInteraction<"cached">
      | ModalSubmitInteraction<"cached">,
    opts: { allowClaim?: boolean } = {},
  ): Promise<{ channel: VoiceChannel; ownerId: string } | null> {
    const channel = interaction.member.voice?.channel;
    if (!channel || channel.type !== ChannelType.GuildVoice) {
      await this.refuse(
        interaction,
        errorEmbed("Pas en vocal", "Tu dois être connecté dans le salon vocal temporaire."),
      );
      return null;
    }
    const ownerId = await this.vts.ownerOf(channel.id);
    if (!ownerId) {
      await this.refuse(
        interaction,
        errorEmbed("Vocal permanent", "Ce salon n'est pas un vocal temporaire."),
      );
      return null;
    }
    if (!opts.allowClaim && ownerId !== interaction.user.id) {
      await this.refuse(
        interaction,
        errorEmbed("Accès refusé", `Seul <@${ownerId}> peut gérer ce vocal temporaire.`),
      );
      return null;
    }
    return { channel, ownerId };
  }

  private async refreshPanelMessage(
    message: { edit: (payload: Record<string, unknown>) => Promise<unknown> } | null | undefined,
    channel: VoiceChannel,
    ownerId: string,
  ): Promise<void> {
    if (!message || typeof message.edit !== "function") return;
    const prefs = await this.vts.getUserPrefs(ownerId);
    const panel = buildVocalControlPanel({
      channelName: channel.name,
      ownerId,
      locked: isChannelLocked(channel),
      hidden: isChannelHidden(channel),
      userLimit: channel.userLimit ?? 0,
      themeId: prefs.themeId,
    });
    await message.edit({ embeds: panel.embeds, components: panel.components }).catch(() => null);
  }

  private async setEveryoneVisibility(
    channel: VoiceChannel,
    patch: { Connect?: boolean | null; ViewChannel?: boolean | null },
  ): Promise<void> {
    // Always preserve de-facto AttachFiles & EmbedLinks on @everyone.
    await channel.permissionOverwrites.edit(channel.guild.id, {
      ...patch,
      AttachFiles: true,
      EmbedLinks: true,
    });

    // Keep all 6 race roles aligned with lock/hide state: when locked/hidden clear their role-level
    // allow so @everyone deny actually applies; when unlocked/shown restore their allow so every
    // race can join again while Jugé par Enma stays explicitly denied.
    const enmaRoleId = await this.vts.resolveEnmaRoleId();
    const racePatch: { Connect?: boolean | null; ViewChannel?: boolean | null } = {};
    if ("Connect" in patch) racePatch.Connect = patch.Connect === false ? null : true;
    if ("ViewChannel" in patch) racePatch.ViewChannel = patch.ViewChannel === false ? null : true;
    if (Object.keys(racePatch).length > 0) {
      for (const raceRoleId of resolveTempoRaceRoleIds(channel.guild, enmaRoleId)) {
        await channel.permissionOverwrites.edit(raceRoleId, racePatch).catch(() => null);
      }
    }
  }

  @Slash({ name: "voc", description: "Gérer ton salon vocal temporaire" })
  async voc(
    @SlashChoice({ name: "kick", value: "kick" })
    @SlashChoice({ name: "ban", value: "ban" })
    @SlashChoice({ name: "unban", value: "unban" })
    @SlashChoice({ name: "panel", value: "panel" })
    @SlashChoice({ name: "lock", value: "lock" })
    @SlashChoice({ name: "unlock", value: "unlock" })
    @SlashChoice({ name: "hide", value: "hide" })
    @SlashChoice({ name: "show", value: "show" })
    @SlashChoice({ name: "claim", value: "claim" })
    @SlashChoice({ name: "transfer", value: "transfer" })
    @SlashChoice({ name: "invoquer", value: "invoke" })
    @SlashOption({
      name: "action",
      description: "Action à effectuer sur ton vocal temporaire",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    action: VocAction,
    @SlashOption(
      {
        name: "membre",
        description: "Membre ciblé (requis pour kick/ban/unban/transfer)",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    target: User | undefined,
    interaction: CommandInteraction,
  ) {
    const guild =
      interaction.guild ??
      (interaction.guildId ? interaction.client.guilds.cache.get(interaction.guildId) : null);
    const voiceChannel =
      (interaction.inCachedGuild() ? interaction.member.voice?.channel : null) ??
      guild?.voiceStates?.cache?.get(interaction.user.id)?.channel ??
      null;

    if (action === "invoke") {
      if (!isServerAdmin(interaction)) {
        await this.refuse(interaction, adminOnlyEmbed());
        return;
      }
      if (!voiceChannel || !isVoiceChannelType(voiceChannel.type)) {
        await this.refuse(
          interaction,
          errorEmbed(
            "Pas en vocal",
            "Tu dois être connecté dans un salon vocal pour invoquer Shenron.",
          ),
        );
        return;
      }

      // Defer immediately so the Discord voice handshake never races the 3-second interaction cap.
      await interaction.deferReply();

      const summonerName = interaction.inCachedGuild()
        ? interaction.member.displayName
        : interaction.user.username;

      const session = summonVoiceSanctuary({
        channelId: voiceChannel.id,
        guildId: guild?.id ?? interaction.guildId ?? "",
        summonedBy: interaction.user.id,
      });

      let inVoice = false;
      let joinError: string | null = null;
      let voiceSource: string | null = null;
      let ttsError: string | null = null;
      let wakeWord = "";
      if (guild?.voiceAdapterCreator) {
        try {
          const voiceAgent = container.isRegistered(VoiceAgentService)
            ? container.resolve(VoiceAgentService)
            : new VoiceAgentService(
                container.isRegistered(SettingsService)
                  ? container.resolve(SettingsService)
                  : undefined,
              );
          const live = await voiceAgent.joinAndSummon({
            channel: voiceChannel,
            summoner: { id: interaction.user.id, name: summonerName },
            persona: session.persona,
          });
          inVoice = true;
          voiceSource = live.lastVoiceSource;
          ttsError = live.lastTtsError;
          wakeWord = await voiceAgent.resolveWakeWord();
        } catch (err) {
          joinError = err instanceof Error ? err.message : String(err);
          logger.warn(
            { err: joinError, userId: interaction.user.id, channelId: voiceChannel.id },
            "[voc] VoiceAgentService failed to join voice channel; keeping text sanctuary active",
          );
        }
      }

      const panel = buildVoiceSanctuaryPanel({
        channelMention: `${voiceChannel}`,
        channelId: voiceChannel.id,
        persona: session.persona,
        summonerId: session.summonedBy,
        inVoice,
        wakeWord,
        voiceSource,
        ttsError,
      });
      if (joinError && panel.embeds[0]) {
        const missingVoicePerms =
          voiceChannel.joinable === false ||
          ("speakable" in voiceChannel && voiceChannel.speakable === false);
        panel.embeds[0].addFields({
          name: "Connexion vocale",
          value: missingVoicePerms
            ? `Repli chat vocal actif : le bot ne dispose pas des droits Discord **Se connecter** / **Parler** dans ${voiceChannel}.`
            : `Repli chat vocal actif (${joinError.slice(0, 240)}).`,
        });
      }
      await interaction.editReply(panel);
      return;
    }

    if (!interaction.inCachedGuild()) {
      await this.refuse(
        interaction,
        errorEmbed("Serveur indisponible", "Réessaie dans un instant depuis le serveur."),
      );
      return;
    }
    const channel = interaction.member.voice?.channel;
    if (!channel || channel.type !== ChannelType.GuildVoice) {
      await this.refuse(
        interaction,
        errorEmbed("Pas en vocal", "Tu dois être connecté dans ton salon vocal temporaire."),
      );
      return;
    }

    const ownerId = await this.vts.ownerOf(channel.id);
    if (!ownerId) {
      await this.refuse(
        interaction,
        errorEmbed("Vocal permanent", "Ce salon n'est pas un vocal temporaire."),
      );
      return;
    }

    if (action === "claim") {
      if (ownerId === interaction.user.id) {
        await this.refuse(
          interaction,
          errorEmbed("Déjà propriétaire", "Tu es déjà propriétaire de ce salon vocal."),
        );
        return;
      }
      if (channel.members.has(ownerId)) {
        await this.refuse(
          interaction,
          errorEmbed(
            "Propriétaire présent",
            `<@${ownerId}> est encore dans le vocal. Tu ne peux le revendiquer qu'après son départ.`,
          ),
        );
        return;
      }
      await this.vts.transferOwner(channel, ownerId, interaction.user.id);
      await interaction.reply({
        embeds: [successEmbed("Vocal revendiqué", `Tu es désormais propriétaire de ${channel}.`)],
      });
      return;
    }

    if (ownerId !== interaction.user.id) {
      await this.refuse(
        interaction,
        errorEmbed("Pas ton vocal", `Seul <@${ownerId}> peut gérer ce vocal.`),
      );
      return;
    }

    if (action === "panel") {
      const prefs = await this.vts.getUserPrefs(ownerId);
      const panel = buildVocalControlPanel({
        channelName: channel.name,
        ownerId,
        locked: isChannelLocked(channel),
        hidden: isChannelHidden(channel),
        userLimit: channel.userLimit ?? 0,
        themeId: prefs.themeId,
      });
      await interaction.reply({ embeds: panel.embeds, components: panel.components });
      return;
    }

    if (action === "lock" || action === "unlock") {
      const locked = action === "lock";
      await this.setEveryoneVisibility(channel, { Connect: locked ? false : null });
      await interaction.reply({
        embeds: [
          successEmbed(
            locked ? "Vocal verrouillé" : "Vocal déverrouillé",
            locked
              ? `${channel} est maintenant verrouillé. Utilise le panneau pour autoriser des membres.`
              : `${channel} est de nouveau ouvert à tous les membres autorisés.`,
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (action === "hide" || action === "show") {
      const hidden = action === "hide";
      await this.setEveryoneVisibility(channel, { ViewChannel: hidden ? false : null });
      await interaction.reply({
        embeds: [
          successEmbed(
            hidden ? "Vocal masqué" : "Vocal visible",
            hidden
              ? `${channel} est désormais masqué pour les autres membres.`
              : `${channel} est de nouveau visible dans la catégorie.`,
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (!target) {
      await this.refuse(
        interaction,
        errorEmbed("Membre requis", `Précise un membre pour l'action \`${action}\`.`),
      );
      return;
    }

    // The owner keeps their own vocal; the bot must stay able to manage it.
    if (target.id === interaction.user.id || target.id === interaction.client.user.id) {
      await this.refuse(
        interaction,
        errorEmbed("Cible invalide", "Choisis un autre membre que toi ou le bot."),
      );
      return;
    }
    const targetMember = await interaction.guild.members.fetch(target.id).catch(() => null);

    if (action === "transfer") {
      if (targetMember?.voice.channelId !== channel.id || target.bot) {
        await this.refuse(
          interaction,
          errorEmbed(
            "Membre absent",
            `${target} doit être présent dans ton vocal (et ne pas être un bot).`,
          ),
        );
        return;
      }
      await this.vts.transferOwner(channel, ownerId, target.id);
      await interaction.reply({
        embeds: [
          successEmbed(
            "Propriété transférée",
            `${target} est maintenant propriétaire de ${channel}.`,
          ),
        ],
      });
      return;
    }

    if (action === "kick") {
      if (targetMember?.voice.channelId !== channel.id) {
        await this.refuse(
          interaction,
          errorEmbed("Absent du vocal", `${target} n'est pas dans ton vocal.`),
        );
        return;
      }
      const disconnected = await targetMember.voice
        .disconnect("kick voc tempo")
        .then(() => true)
        .catch((err) => {
          logger.warn(
            { err, channelId: channel.id, targetId: target.id },
            "voc kick disconnect failed",
          );
          return false;
        });
      if (!disconnected) {
        await this.refuse(
          interaction,
          errorEmbed("Expulsion impossible", `Impossible de déconnecter ${target} de ${channel}.`),
        );
        return;
      }
      await interaction.reply({
        embeds: [successEmbed("Expulsé du vocal", `${target} a été déconnecté de ${channel}.`)],
      });
      await this.logVocalAction(interaction.client, "🚫 Kick vocal temporaire", 0xef4444, [
        { name: "Propriétaire", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Membre expulsé", value: `<@${target.id}> (${target.id})`, inline: true },
        { name: "Salon", value: `${channel}`, inline: true },
      ]);
      return;
    }
    if (action === "ban") {
      await this.vts.banUser(interaction.user.id, target.id);
      await channel.permissionOverwrites.edit(target.id, { Connect: false }).catch((err) => {
        logger.warn(
          { err, channelId: channel.id, targetId: target.id },
          "voc ban overwrite failed",
        );
      });
      if (targetMember?.voice.channelId === channel.id) {
        await targetMember.voice.disconnect("voc tempo ban").catch((err) => {
          logger.warn(
            { err, channelId: channel.id, targetId: target.id },
            "voc ban disconnect failed",
          );
        });
      }
      await interaction.reply({
        embeds: [
          successEmbed(
            "Banni du vocal",
            `${target} ne peut plus rejoindre tes vocaux temporaires.`,
          ),
        ],
      });
      await this.logVocalAction(interaction.client, "🔨 Ban vocal temporaire", 0xef4444, [
        { name: "Propriétaire", value: `<@${interaction.user.id}>`, inline: true },
        { name: "Membre banni", value: `<@${target.id}> (${target.id})`, inline: true },
        { name: "Salon", value: `${channel}`, inline: true },
      ]);
      return;
    }
    await this.vts.unbanUser(interaction.user.id, target.id);
    await channel.permissionOverwrites.delete(target.id).catch((err) => {
      logger.warn(
        { err, channelId: channel.id, targetId: target.id },
        "voc unban overwrite failed",
      );
    });
    await interaction.reply({
      embeds: [successEmbed("Débanni du vocal", `${target} peut de nouveau rejoindre.`)],
    });
  }

  // ── Interactive Control Panel Handlers ─────────────────────────────────

  @ButtonComponent({ id: "voc:lock" })
  async onLockButton(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const nextLocked = !isChannelLocked(ctx.channel);
    await this.setEveryoneVisibility(ctx.channel, { Connect: nextLocked ? false : null });
    await this.refreshPanelMessage(interaction.message, ctx.channel, ctx.ownerId);
    await interaction.reply({
      embeds: [
        successEmbed(
          nextLocked ? "Salon verrouillé" : "Salon déverrouillé",
          nextLocked
            ? "Personne ne peut rejoindre sans ton autorisation."
            : "Le salon est de nouveau ouvert.",
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: "voc:hide" })
  async onHideButton(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const nextHidden = !isChannelHidden(ctx.channel);
    await this.setEveryoneVisibility(ctx.channel, { ViewChannel: nextHidden ? false : null });
    await this.refreshPanelMessage(interaction.message, ctx.channel, ctx.ownerId);
    await interaction.reply({
      embeds: [
        successEmbed(
          nextHidden ? "Salon masqué" : "Salon visible",
          nextHidden
            ? "Le salon n'apparaît plus dans la liste publique."
            : "Le salon est de nouveau visible.",
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: "voc:limit" })
  async onLimitButton(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const modal = new ModalBuilder()
      .setCustomId("voc:limit:modal")
      .setTitle("Limite de membres du vocal");
    const input = new TextInputBuilder()
      .setCustomId("limit")
      .setLabel("Nombre max de membres (0 = illimité, max 99)")
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setPlaceholder("Ex : 5 (ou 0 pour illimité)")
      .setValue(String(ctx.channel.userLimit ?? 0))
      .setMaxLength(2);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
    await interaction.showModal(modal);
  }

  @ModalComponent({ id: "voc:limit:modal" })
  async onLimitModal(interaction: ModalSubmitInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const raw = interaction.fields.getTextInputValue("limit").trim();
    const limit = Number.parseInt(raw, 10);
    if (!Number.isInteger(limit) || limit < 0 || limit > 99) {
      await this.refuse(
        interaction,
        errorEmbed("Valeur invalide", "Entre un nombre entier entre **0** (illimité) et **99**."),
      );
      return;
    }
    await ctx.channel.setUserLimit(limit, `voc tempo limit by ${interaction.user.id}`);
    await this.vts.saveUserPrefs(ctx.ownerId, { userLimit: limit });
    await this.refreshPanelMessage(interaction.message, ctx.channel, ctx.ownerId);
    await interaction.reply({
      embeds: [
        successEmbed(
          "Limite mise à jour",
          limit === 0 ? "Limite retirée (**illimitée**)." : `Limite fixée à **${limit}** membres.`,
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: "voc:claim" })
  async onClaimButton(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction, { allowClaim: true });
    if (!ctx) return;
    if (ctx.ownerId === interaction.user.id) {
      await this.refuse(
        interaction,
        errorEmbed("Déjà propriétaire", "Tu es déjà le propriétaire de ce vocal."),
      );
      return;
    }
    if (ctx.channel.members.has(ctx.ownerId)) {
      await this.refuse(
        interaction,
        errorEmbed(
          "Propriétaire présent",
          `<@${ctx.ownerId}> est encore connecté. Tu pourras revendiquer le salon s'il quitte.`,
        ),
      );
      return;
    }
    await this.vts.transferOwner(ctx.channel, ctx.ownerId, interaction.user.id);
    await this.refreshPanelMessage(interaction.message, ctx.channel, interaction.user.id);
    await this.logVocalAction(interaction.client, "✋ Vocal temporaire revendiqué", 0x38bdf8, [
      { name: "Nouveau propriétaire", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Ancien propriétaire", value: `<@${ctx.ownerId}>`, inline: true },
      { name: "Salon", value: `${ctx.channel}`, inline: true },
    ]);
    await interaction.reply({
      embeds: [
        successEmbed(
          "Propriété revendiquée",
          `<@${interaction.user.id}> gère désormais ${ctx.channel}.`,
        ),
      ],
    });
  }

  @SelectMenuComponent({ id: "voc:theme" })
  async onThemeSelect(interaction: StringSelectMenuInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const themeId = interaction.values[0];
    const theme = resolveVocalTheme(themeId);
    const index = extractChannelIndex(ctx.channel.name);
    const nextName = formatTempoChannelName(theme.id, index);
    await ctx.channel.setName(nextName, `voc tempo theme ${theme.id}`).catch(() => null);
    await this.vts.saveUserPrefs(ctx.ownerId, { themeId: theme.id });
    await this.refreshPanelMessage(interaction.message, ctx.channel, ctx.ownerId);
    await interaction.reply({
      embeds: [
        successEmbed(
          "Thème appliqué",
          `Ton salon s'appelle désormais **${nextName}** (mémorisé pour tes prochains vocaux).`,
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  @SelectMenuComponent({ id: "voc:allow" })
  async onAllowSelect(interaction: UserSelectMenuInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const targetId = interaction.values[0];
    if (!targetId || targetId === interaction.user.id) {
      await this.refuse(interaction, errorEmbed("Cible invalide", "Sélectionne un autre membre."));
      return;
    }
    const enmaRoleId = await this.vts.resolveEnmaRoleId();
    const targetMember: GuildMember | null = await interaction.guild.members
      .fetch(targetId)
      .catch(() => null);
    if (enmaRoleId && targetMember?.roles.cache.has(enmaRoleId)) {
      await this.refuse(
        interaction,
        errorEmbed(
          "Accès interdit par Enma",
          `<@${targetId}> porte le rôle **Jugé par Enma** et ne peut pas accéder aux vocaux temporaires.`,
        ),
      );
      return;
    }
    await this.vts.unbanUser(ctx.ownerId, targetId);
    await ctx.channel.permissionOverwrites.edit(targetId, {
      ViewChannel: true,
      Connect: true,
      AttachFiles: true,
      EmbedLinks: true,
    });
    await interaction.reply({
      embeds: [
        successEmbed(
          "Membre autorisé",
          `<@${targetId}> peut voir et rejoindre ${ctx.channel} (même verrouillé ou masqué).`,
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  @SelectMenuComponent({ id: "voc:ban" })
  async onBanSelect(interaction: UserSelectMenuInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const targetId = interaction.values[0];
    if (!targetId || targetId === interaction.user.id || targetId === interaction.client.user.id) {
      await this.refuse(interaction, errorEmbed("Cible invalide", "Choisis un autre membre."));
      return;
    }
    await this.vts.banUser(ctx.ownerId, targetId);
    await ctx.channel.permissionOverwrites.edit(targetId, { Connect: false }).catch(() => null);
    const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (targetMember?.voice.channelId === ctx.channel.id) {
      await targetMember.voice.disconnect("voc tempo panel ban").catch(() => null);
    }
    await interaction.reply({
      embeds: [
        successEmbed(
          "Membre expulsé & banni",
          `<@${targetId}> a été exclu et banni de tes vocaux temporaires.`,
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  @SelectMenuComponent({ id: "voc:transfer" })
  async onTransferSelect(interaction: UserSelectMenuInteraction) {
    if (!interaction.inCachedGuild()) return;
    const ctx = await this.resolveOwnedTempo(interaction);
    if (!ctx) return;
    const targetId = interaction.values[0];
    if (!targetId || targetId === interaction.user.id || targetId === interaction.client.user.id) {
      await this.refuse(interaction, errorEmbed("Cible invalide", "Choisis un autre membre."));
      return;
    }
    const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!targetMember || targetMember.user.bot || targetMember.voice.channelId !== ctx.channel.id) {
      await this.refuse(
        interaction,
        errorEmbed(
          "Membre absent",
          `<@${targetId}> doit être dans le salon vocal (et ne pas être un bot).`,
        ),
      );
      return;
    }
    await this.vts.transferOwner(ctx.channel, ctx.ownerId, targetId);
    await this.refreshPanelMessage(interaction.message, ctx.channel, targetId);
    await this.logVocalAction(interaction.client, "👑 Propriété vocale transférée", 0xfbbf24, [
      { name: "Ancien propriétaire", value: `<@${ctx.ownerId}>`, inline: true },
      { name: "Nouveau propriétaire", value: `<@${targetId}>`, inline: true },
      { name: "Salon", value: `${ctx.channel}`, inline: true },
    ]);
    await interaction.reply({
      embeds: [
        successEmbed("Propriété transférée", `<@${targetId}> gère désormais ${ctx.channel}.`),
      ],
    });
  }

  @ButtonComponent({ id: /^voc:shenron_wish(?::\d+)?$/ })
  async onShenronWishButton(interaction: ButtonInteraction) {
    if (!isServerAdmin(interaction)) {
      await this.refuse(interaction, adminOnlyEmbed());
      return;
    }
    const channelId = interaction.customId.split(":")[2] ?? interaction.channelId ?? "voice";
    const modal = new ModalBuilder()
      .setCustomId(`voc:shenron_wish_modal:${channelId}`)
      .setTitle("Parler à l'agent vocal");
    const wishInput = new TextInputBuilder()
      .setCustomId("wish")
      .setLabel("Ton souhait ou ta question")
      .setPlaceholder("Ex : Quelle est la limite du Kaioken face à Vegeta ?")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMinLength(2)
      .setMaxLength(800);
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(wishInput));
    await interaction.showModal(modal);
  }

  @ButtonComponent({ id: /^voc:shenron_mode(?::\d+)?$/ })
  async onShenronModeButton(interaction: ButtonInteraction) {
    if (!isServerAdmin(interaction)) {
      await this.refuse(interaction, adminOnlyEmbed());
      return;
    }
    const channelId = interaction.customId.split(":")[2] ?? interaction.channelId ?? "";
    const active = getActiveVoiceSanctuary(channelId);
    const persona: VoiceSanctuaryPersona = active?.persona ?? "shenron";
    let inVoice = false;
    let wakeWordRequired = true;
    let voiceSource: string | null = null;
    let wakeWord = "";
    if (interaction.guildId && container.isRegistered(VoiceAgentService)) {
      const voiceAgent = container.resolve(VoiceAgentService);
      const current = voiceAgent.getSession(interaction.guildId);
      if (current && !current.destroyed) {
        inVoice = current.channelId === channelId;
        const updated = voiceAgent.setWakeWordMode(interaction.guildId, !current.wakeWordRequired);
        wakeWordRequired = updated?.wakeWordRequired ?? true;
        voiceSource = updated?.lastVoiceSource ?? null;
        wakeWord = await voiceAgent.resolveWakeWord();
      }
    }
    await interaction.update(
      buildVoiceSanctuaryPanel({
        channelMention: `<#${channelId}>`,
        channelId,
        persona,
        summonerId: active?.summonedBy ?? interaction.user.id,
        inVoice,
        wakeWord,
        wakeWordRequired,
        voiceSource,
      }),
    );
  }

  @ButtonComponent({ id: /^voc:shenron_stop(?::\d+)?$/ })
  async onShenronStopButton(interaction: ButtonInteraction) {
    if (!isServerAdmin(interaction)) {
      await this.refuse(interaction, adminOnlyEmbed());
      return;
    }
    const guildId = interaction.guildId;
    if (guildId && container.isRegistered(VoiceAgentService)) {
      container.resolve(VoiceAgentService).interrupt(guildId);
    }
    await interaction.reply({
      embeds: [successEmbed("Parole interrompue", "L'agent s'est tu et reste à ton écoute.")],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: /^voc:shenron_persona:\d+:(shenron|whis|beerus|grandpretre|kaio)$/ })
  async onShenronPersonaButton(interaction: ButtonInteraction) {
    if (!isServerAdmin(interaction)) {
      await this.refuse(interaction, adminOnlyEmbed());
      return;
    }
    const [, , channelId, rawPersona] = interaction.customId.split(":");
    const persona = rawPersona as VoiceSanctuaryPersona;
    if (!channelId) return;
    const session =
      setVoiceSanctuaryPersona(channelId, persona) ??
      summonVoiceSanctuary({
        channelId,
        guildId: interaction.guildId ?? "",
        summonedBy: interaction.user.id,
        persona,
      });
    let inVoice = false;
    if (interaction.guildId && container.isRegistered(VoiceAgentService)) {
      const voiceAgent = container.resolve(VoiceAgentService);
      inVoice = voiceAgent.isActiveInChannel(interaction.guildId, channelId);
      if (inVoice) {
        const actorName = interaction.inCachedGuild()
          ? interaction.member.displayName
          : interaction.user.username;
        void voiceAgent.switchPersona(interaction.guildId, persona, actorName).catch(() => {});
      }
    }
    await interaction.update(
      buildVoiceSanctuaryPanel({
        channelMention: `<#${channelId}>`,
        channelId,
        persona: session.persona,
        summonerId: session.summonedBy,
        inVoice,
      }),
    );
  }

  @ButtonComponent({ id: /^voc:shenron_dismiss(?::\d+)?$/ })
  async onShenronDismissButton(interaction: ButtonInteraction) {
    if (!isServerAdmin(interaction)) {
      await this.refuse(interaction, adminOnlyEmbed());
      return;
    }
    const channelId = interaction.customId.split(":")[2] ?? interaction.channelId ?? "";
    if (interaction.guildId && container.isRegistered(VoiceAgentService)) {
      container.resolve(VoiceAgentService).leave(interaction.guildId);
    }
    if (channelId) dismissVoiceSanctuary(channelId);
    await interaction.update({
      embeds: [
        successEmbed(
          "Shenron a quitté le salon vocal",
          "Les sept Dragon Balls se dispersent. Relance `/voc action:invoquer` pour rappeler l'agent en vocal.",
        ),
      ],
      components: [],
    });
  }

  @ModalComponent({ id: /^voc:shenron_wish_modal(?::\d+)?$/ })
  async onShenronWishModal(interaction: ModalSubmitInteraction) {
    if (!isServerAdmin(interaction)) {
      await this.refuse(interaction, adminOnlyEmbed());
      return;
    }
    const wish = interaction.fields.getTextInputValue("wish").trim();
    if (!wish) {
      await this.refuse(interaction, errorEmbed("Souhait vide", "Formule une requête claire."));
      return;
    }
    await interaction.deferReply();
    try {
      const channelId =
        interaction.customId.split(":")[2] ??
        (interaction.inCachedGuild() ? interaction.member.voice?.channelId : null) ??
        interaction.channelId ??
        "voice";
      const active = getActiveVoiceSanctuary(channelId);
      const persona: VoiceSanctuaryPersona = active?.persona ?? "shenron";
      const speakerName = interaction.inCachedGuild()
        ? interaction.member.displayName
        : interaction.user.username;
      const { answer } = await generateVoiceSanctuaryReply({
        channelId,
        speakerName,
        text: wish,
        persona,
      });
      if (interaction.guildId && container.isRegistered(VoiceAgentService)) {
        void container
          .resolve(VoiceAgentService)
          .speak(interaction.guildId, answer)
          .catch(() => {});
      }
      await interaction.editReply({
        embeds: [
          successEmbed(
            `${SANCTUARY_PERSONA_LABELS[persona]} répond au salon vocal`,
            answer,
          ).setFooter({ text: `Invoqué par ${speakerName}` }),
        ],
      });
    } catch (err) {
      logger.error(err as Error, "[voc] Shenron voice wish failed");
      await interaction.editReply({
        embeds: [
          errorEmbed(
            "Ma puissance vacille",
            "Shenron n'a pas pu répondre pour le moment. Réessaie dans un instant.",
          ),
        ],
      });
    }
  }
}
