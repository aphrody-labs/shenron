// SPDX-License-Identifier: Apache-2.0
/**
 * Dragon Ball Chroniques RPG — Single-Webhook Interactive RPG:
 *   - One persistent bot-owned Webhook ("Shenron · Chroniques RPG") per channel displays the live
 *     2x Skia Chronicles Hub + action buttons and auto-updates on every victory / major event.
 *   - Players click directly on the Webhook buttons to experience branching Dragon Ball events,
 *     tactical turn-based battles, relics, RPG leveling, and real server XP + Zéni rewards.
 */
import { singleton, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  SelectMenuComponent,
  Slash,
  SlashChoice,
  SlashOption,
} from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  WebhookClient,
  type ButtonInteraction,
  type CommandInteraction,
  type GuildMember,
  type GuildTextBasedChannel,
  type StringSelectMenuInteraction,
  type TextChannel,
} from "discord.js";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { GuildOnly } from "~/guards/GuildOnly";
import { EconomyService } from "~/services/EconomyService";
import { LevelService } from "~/services/LevelService";
import { GameRewardService } from "~/services/GameRewardService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { SettingsService } from "~/services/SettingsService";
import { memberRaceId } from "~/lib/race-levels";
import { levelFromXp } from "~/lib/xp";
import {
  BRAND_FOOTER,
  BRAND_ICON_URL,
  brandedEmbed,
  errorEmbed,
  successEmbed,
  warningEmbed,
} from "~/lib/embeds";
import { logger } from "~/lib/logger";
import {
  RPG_MAX_ENERGY,
  RPG_RELICS,
  RPG_ZONES,
  computeRefreshedEnergy,
  computeRpgCombatStats,
  emptyRpgGlobalState,
  getUnlockedZones,
  grantRpgXp,
  pickEnemyForZone,
  pickEventForZone,
  pickZoneForPlayer,
  renderRpgBattleCard,
  renderRpgHubCard,
  rpgXpForNextLevel,
  type ActiveRpgSession,
  type RpgGlobalState,
  type RpgPlayerProfile,
} from "~/lib/rpg-engine";

const RPG_STATE_KEY = "engage.rpg.state";
const RPG_WEBHOOK_NAME = "Shenron · Chroniques RPG";

// Module-level session map so every button/menu interaction shares active adventures.
export const activeRpgSessions = new Map<string, ActiveRpgSession>();
const selectedPlayerZones = new Map<string, string>();

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@singleton()
export class DragonBallRpgCommands {
  constructor(
    @inject(SettingsService) private settings: SettingsService,
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(GameRewardService) private gameRewards: GameRewardService,
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
  ) {}

  private async loadState(): Promise<RpgGlobalState> {
    const raw = await this.settings.getRaw(RPG_STATE_KEY).catch(() => undefined);
    if (!raw) return emptyRpgGlobalState();
    try {
      const parsed = JSON.parse(raw) as Partial<RpgGlobalState>;
      return {
        profiles: parsed.profiles ?? {},
        chronicles: Array.isArray(parsed.chronicles) ? parsed.chronicles : [],
        totalQuests: typeof parsed.totalQuests === "number" ? parsed.totalQuests : 0,
        webhooks: parsed.webhooks ?? {},
      };
    } catch {
      return emptyRpgGlobalState();
    }
  }

  private async saveState(state: RpgGlobalState): Promise<void> {
    state.chronicles = state.chronicles.slice(-20);
    await this.settings.set(RPG_STATE_KEY, JSON.stringify(state)).catch(() => null);
  }

  private ensureProfile(
    state: RpgGlobalState,
    userId: string,
    username: string,
    now = Date.now(),
  ): RpgPlayerProfile {
    let p = state.profiles[userId];
    if (!p) {
      p = {
        userId,
        username,
        rpgLevel: 1,
        rpgXp: 0,
        wins: 0,
        eventsCompleted: 0,
        relics: [],
        energy: RPG_MAX_ENERGY,
        lastEnergyAt: now,
        totalZeniEarned: 0,
        updatedAt: now,
      };
      state.profiles[userId] = p;
    }
    p.username = username;
    const refreshed = computeRefreshedEnergy(p, now);
    p.energy = refreshed.energy;
    p.lastEnergyAt = refreshed.lastEnergyAt;
    return p;
  }

  private async buildWebhookHubPayload(state: RpgGlobalState) {
    const png = await renderRpgHubCard(state);
    const file = new AttachmentBuilder(png, { name: `rpg-hub-${state.totalQuests}.png` });

    const top3 = Object.values(state.profiles)
      .toSorted((a, b) => b.rpgLevel - a.rpgLevel || b.wins - a.wins)
      .slice(0, 3)
      .map(
        (p, idx) =>
          `${idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉"} **${p.username}** — Niv. RPG **${p.rpgLevel}** (${p.wins} victoires)`,
      )
      .join("\n");

    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setAuthor({ name: "SHENRON · CHRONIQUES RPG", iconURL: BRAND_ICON_URL })
      .setTitle("🐉 Chroniques de Shenron — Aventure RPG")
      .setDescription(
        [
          "Explore **6 arcs Dragon Ball**, fais des choix décisifs, affronte des Boss emblématiques et gagne **XP serveur**, **Zénis**, **Reliques** et **Haricots Senzu** !",
          "",
          top3
            ? `**🏆 Podium des Aventuriers**\n${top3}`
            : "*Lance la première quête pour entrer dans la légende !*",
        ].join("\n"),
      )
      .setImage(`attachment://rpg-hub-${state.totalQuests}.png`)
      .setFooter({
        text: `Un seul Webhook live · ${state.totalQuests} quêtes accomplies · ${BRAND_FOOTER}`,
      })
      .setTimestamp(new Date());

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("rpg:hub:quest")
        .setLabel("Partir en Quête")
        .setEmoji("⚔️")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("rpg:hub:zone")
        .setLabel("Choisir ma Zone")
        .setEmoji("🗺️")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("rpg:hub:profile")
        .setLabel("Ma Fiche & Reliques")
        .setEmoji("🎒")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("rpg:hub:top")
        .setLabel("Classement")
        .setEmoji("🏆")
        .setStyle(ButtonStyle.Success),
    );

    return { embeds: [embed], files: [file], components: [row] };
  }

  /** Creates or updates the single bot-owned RPG Webhook message in `channel`. */
  private async upsertChannelWebhookHub(
    channel: TextChannel,
    state: RpgGlobalState,
  ): Promise<{ webhookId: string; messageId: string } | null> {
    try {
      const existing = state.webhooks[channel.id];
      const payload = await this.buildWebhookHubPayload(state);

      if (existing) {
        const wc = new WebhookClient({ id: existing.webhookId, token: existing.webhookToken });
        const edited = await wc
          .editMessage(existing.messageId, {
            embeds: payload.embeds,
            files: payload.files,
            components: payload.components,
            attachments: [],
          })
          .then(() => true)
          .catch(() => false);
        if (edited) {
          return { webhookId: existing.webhookId, messageId: existing.messageId };
        }
      }

      // Reuse an existing bot-owned RPG webhook in this channel if present, otherwise create one.
      const hooks = await channel.fetchWebhooks().catch(() => null);
      const botId = channel.client.user?.id;
      let webhook = hooks?.find((w) => w.owner?.id === botId && w.name === RPG_WEBHOOK_NAME);
      if (!webhook) {
        webhook = await channel.createWebhook({
          name: RPG_WEBHOOK_NAME,
          avatar: channel.client.user?.displayAvatarURL({ extension: "png", size: 256 }),
          reason: "Shenron Chroniques RPG single webhook",
        });
      }
      if (!webhook.token) return null;

      const sent = await webhook.send({
        embeds: payload.embeds,
        files: payload.files,
        components: payload.components,
      });
      state.webhooks[channel.id] = {
        webhookId: webhook.id,
        webhookToken: webhook.token,
        messageId: sent.id,
      };
      await this.saveState(state);
      return { webhookId: webhook.id, messageId: sent.id };
    } catch (err) {
      logger.warn({ err, channelId: channel.id }, "Failed to upsert RPG webhook hub");
      return null;
    }
  }

  /** Refreshes the single Webhook message live after a player finishes an event or battle. */
  private async refreshWebhookHubIfPresent(
    channelId: string,
    state: RpgGlobalState,
  ): Promise<void> {
    const entry = state.webhooks[channelId];
    if (!entry) return;
    try {
      const payload = await this.buildWebhookHubPayload(state);
      const wc = new WebhookClient({ id: entry.webhookId, token: entry.webhookToken });
      await wc.editMessage(entry.messageId, {
        embeds: payload.embeds,
        files: payload.files,
        components: payload.components,
        attachments: [],
      });
    } catch (err) {
      logger.debug({ err, channelId }, "RPG webhook live refresh skipped");
    }
  }

  private buildEventPayload(session: ActiveRpgSession, profile: RpgPlayerProfile) {
    const ev = session.event!;
    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setAuthor({
        name: `SHENRON RPG · ${session.zone.name.toUpperCase()}`,
        iconURL: BRAND_ICON_URL,
      })
      .setTitle(`📜 ${ev.title}`)
      .setDescription(
        [
          ev.narrative,
          "",
          `⚡ Énergie : **${profile.energy}/${RPG_MAX_ENERGY}** · Niv. RPG **${profile.rpgLevel}** · ATQ **${session.stats.atk}** · DÉF **${session.stats.def}**`,
          "",
          "**Choisis ton action :**",
          `🔥 **A.** ${ev.choices[0].label}`,
          `🧠 **B.** ${ev.choices[1].label}`,
          `🛡️ **C.** ${ev.choices[2].label}`,
        ].join("\n"),
      )
      .setFooter({ text: `Zone : ${session.zone.name} · ${BRAND_FOOTER}` });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`rpg:choice:${session.id}:a`)
        .setLabel("A · Audacieux")
        .setEmoji("🔥")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`rpg:choice:${session.id}:b`)
        .setLabel("B · Tactique")
        .setEmoji("🧠")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`rpg:choice:${session.id}:c`)
        .setLabel("C · Prudent")
        .setEmoji("🛡️")
        .setStyle(ButtonStyle.Secondary),
    );
    return {
      embeds: [embed],
      components: [row],
      files: [] as AttachmentBuilder[],
      attachments: [] as [],
    };
  }

  private async buildBattlePayload(session: ActiveRpgSession) {
    const png = await renderRpgBattleCard(session);
    const filename = `rpg-battle-${session.id}-t${session.turn}.png`;
    const file = new AttachmentBuilder(png, { name: filename });
    const disabled = session.phase !== "battle";

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`rpg:act:${session.id}:strike`)
        .setLabel("Frappe (+25 Ki)")
        .setEmoji("🥊")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`rpg:act:${session.id}:ult`)
        .setLabel(`${session.stats.ultimateName} (60 Ki)`.slice(0, 40))
        .setEmoji("⚡")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled || session.playerKi < 60),
      new ButtonBuilder()
        .setCustomId(`rpg:act:${session.id}:guard`)
        .setLabel("Garde (+45 Ki)")
        .setEmoji("🛡️")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`rpg:act:${session.id}:senzu`)
        .setLabel("Senzu")
        .setEmoji("🌿")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled || session.senzuUsed),
      new ButtonBuilder()
        .setCustomId(`rpg:act:${session.id}:flee`)
        .setLabel("Fuir")
        .setEmoji("🏃")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled),
    );

    const components: ActionRowBuilder<ButtonBuilder>[] = [row];
    if (session.phase === "done") {
      components.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId("rpg:hub:quest")
            .setLabel("Nouvelle Quête")
            .setEmoji("⚔️")
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId("rpg:hub:profile")
            .setLabel("Ma Fiche RPG")
            .setEmoji("🎒")
            .setStyle(ButtonStyle.Secondary),
        ),
      );
    }

    return {
      embeds: [] as EmbedBuilder[],
      attachments: [] as [],
      files: [file],
      components,
    };
  }

  private async startQuestForMember(
    member: GuildMember,
    channelId: string,
  ): Promise<
    | { ok: true; session: ActiveRpgSession; profile: RpgPlayerProfile }
    | { ok: false; embed: EmbedBuilder }
  > {
    const state = await this.loadState();
    const profile = this.ensureProfile(state, member.id, member.displayName);
    if (profile.energy < 1) {
      const refreshed = computeRefreshedEnergy(profile);
      const mins = Math.max(1, Math.ceil(refreshed.nextInMs / 60_000));
      return {
        ok: false,
        embed: warningEmbed(
          "Énergie épuisée (0/8)",
          `Tu régénères **+1 Énergie** dans **${mins} min**.\nTu peux aussi restaurer **+4 Énergie** avec un **Haricot Senzu** depuis *Ma Fiche & Reliques* !`,
        ),
      };
    }

    profile.energy = Math.max(0, profile.energy - 1);
    if (profile.energy === RPG_MAX_ENERGY - 1) profile.lastEnergyAt = Date.now();
    await this.saveState(state);

    const userRow = await this.levels.getUser(member.id).catch(() => undefined);
    const discordLevel = levelFromXp(userRow?.xp ?? 0);
    const race = memberRaceId(member);
    const zone = pickZoneForPlayer(
      profile.rpgLevel,
      discordLevel,
      selectedPlayerZones.get(member.id),
    );
    const event = pickEventForZone(zone.id);
    const stats = computeRpgCombatStats(profile, discordLevel, race);

    const session: ActiveRpgSession = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      userId: member.id,
      username: member.displayName,
      channelId,
      discordLevel,
      race,
      zone,
      phase: "event",
      event,
      stats,
      playerHp: stats.maxHp,
      playerMaxHp: stats.maxHp,
      playerKi: 30,
      enemyHp: 0,
      enemyMaxHp: 0,
      turn: 1,
      senzuUsed: false,
      heroicBonus: false,
      lastLog: "",
    };
    activeRpgSessions.set(session.id, session);
    setTimeout(() => activeRpgSessions.delete(session.id), 15 * 60_000);
    return { ok: true, session, profile };
  }

  // ────────────────────────────── /rpg (FR: aventure)
  @Slash({
    name: "rpg",
    nameLocalizations: { fr: "aventure" },
    description:
      "Chroniques RPG Dragon Ball sur un même Webhook : choix, combats, Reliques, XP & Zénis",
  })
  async rpg(
    @SlashChoice({ name: "panel", value: "panel" })
    @SlashChoice({ name: "play", value: "play" })
    @SlashChoice({ name: "profile", value: "profile" })
    @SlashChoice({ name: "top", value: "top" })
    @SlashOption({
      name: "mode",
      description: "Déployer le Webhook RPG dans le salon, jouer, voir sa fiche ou le classement",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    mode: "panel" | "play" | "profile" | "top" | undefined,
    @SlashOption({
      name: "channel",
      nameLocalizations: { fr: "salon" },
      description: "Salon où installer la borne Webhook RPG (mode panel)",
      type: ApplicationCommandOptionType.Channel,
      required: false,
    })
    targetChannel: GuildTextBasedChannel | undefined,
    interaction: CommandInteraction,
  ) {
    if (!interaction.inCachedGuild()) return;
    const selected = mode ?? "play";

    if (selected === "panel") {
      const canInstall =
        interaction.member.permissions.has(PermissionFlagsBits.ManageWebhooks) ||
        interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) ||
        interaction.member.permissions.has(PermissionFlagsBits.Administrator);
      if (!canInstall) {
        await interaction.reply({
          embeds: [
            errorEmbed(
              "Permission requise",
              "Seul le staff peut installer le Webhook RPG permanent dans un salon.",
            ),
          ],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      const ch = targetChannel ?? interaction.channel;
      if (!ch || ch.type !== ChannelType.GuildText) {
        await interaction.reply({
          embeds: [errorEmbed("Salon invalide", "Choisis un salon textuel standard.")],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const state = await this.loadState();
      const res = await this.upsertChannelWebhookHub(ch, state);
      if (!res) {
        await interaction.editReply({
          embeds: [
            errorEmbed(
              "Webhook impossible",
              "Vérifie que Shenron possède la permission `Gérer les Webhooks` dans ce salon.",
            ),
          ],
        });
        return;
      }
      await interaction.editReply({
        embeds: [
          successEmbed(
            "Webhook RPG installé !",
            `La borne **Chroniques de Shenron** est en place dans <#${ch.id}> (un seul et même Webhook mis à jour en direct).`,
          ),
        ],
      });
      return;
    }

    if (selected === "top") {
      await interaction.deferReply();
      const state = await this.loadState();
      await interaction.editReply({ embeds: [this.buildLeaderboardEmbed(state)] });
      return;
    }

    if (selected === "profile") {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const payload = await this.buildProfilePayload(interaction.member);
      await interaction.editReply(payload);
      return;
    }

    // Default mode: "play" — ensure the channel's single RPG Webhook exists (if allowed), then start quest!
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const state = await this.loadState();
    if (
      interaction.channel?.type === ChannelType.GuildText &&
      !state.webhooks[interaction.channelId]
    ) {
      await this.upsertChannelWebhookHub(interaction.channel, state).catch(() => null);
    }
    const started = await this.startQuestForMember(interaction.member, interaction.channelId);
    if (!started.ok) {
      await interaction.editReply({ embeds: [started.embed] });
      return;
    }
    await interaction.editReply(this.buildEventPayload(started.session, started.profile));
  }

  // ── Webhook Hub Button Handlers ─────────────────────────────────────────

  @ButtonComponent({ id: "rpg:hub:quest" })
  async onHubQuest(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const started = await this.startQuestForMember(interaction.member, interaction.channelId);
    if (!started.ok) {
      await interaction.editReply({ embeds: [started.embed] });
      return;
    }
    await interaction.editReply(this.buildEventPayload(started.session, started.profile));
  }

  @ButtonComponent({ id: "rpg:hub:zone" })
  async onHubZone(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const state = await this.loadState();
    const profile = this.ensureProfile(state, interaction.user.id, interaction.member.displayName);
    const userRow = await this.levels.getUser(interaction.user.id).catch(() => undefined);
    const discordLevel = levelFromXp(userRow?.xp ?? 0);
    const unlocked = getUnlockedZones(profile.rpgLevel, discordLevel);
    const current = pickZoneForPlayer(
      profile.rpgLevel,
      discordLevel,
      selectedPlayerZones.get(interaction.user.id),
    );

    const menu = new StringSelectMenuBuilder()
      .setCustomId("rpg:select:zone")
      .setPlaceholder("Choisis ta zone d'aventure Dragon Ball...")
      .addOptions(
        RPG_ZONES.map((z) => {
          const isOpen = unlocked.some((u) => u.id === z.id);
          return {
            label: isOpen ? z.name : `🔒 ${z.name} (Niv. ${z.minLevel}+)`,
            value: z.id,
            description: isOpen
              ? `Multiplicateur récompenses ×${z.rewardMult}`
              : `Monte ton Niv. RPG ou Discord pour débloquer`,
            default: z.id === current.id,
          };
        }),
      );

    await interaction.editReply({
      embeds: [
        brandedEmbed({
          title: "🗺️ Carte des Arcs Dragon Ball",
          description: `Zone active : **${current.name}**\nZones débloquées : **${unlocked.length}/${RPG_ZONES.length}** *(basées sur ton Niv. RPG ${profile.rpgLevel} & Niv. Discord ${discordLevel})*`,
          kind: "brand",
        }),
      ],
      components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)],
    });
  }

  @SelectMenuComponent({ id: "rpg:select:zone" })
  async onZoneSelected(interaction: StringSelectMenuInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferUpdate();
    const zoneId = interaction.values[0];
    const state = await this.loadState();
    const profile = this.ensureProfile(state, interaction.user.id, interaction.member.displayName);
    const userRow = await this.levels.getUser(interaction.user.id).catch(() => undefined);
    const discordLevel = levelFromXp(userRow?.xp ?? 0);
    const unlocked = getUnlockedZones(profile.rpgLevel, discordLevel);
    const chosen = unlocked.find((z) => z.id === zoneId);
    if (!chosen) {
      await interaction.followUp({
        embeds: [
          warningEmbed(
            "Zone verrouillée",
            "Cette zone n'est pas encore débloquée pour ton niveau.",
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    selectedPlayerZones.set(interaction.user.id, chosen.id);
    await interaction.editReply({
      embeds: [
        successEmbed(
          "Zone sélectionnée",
          `Tes prochaines quêtes se dérouleront dans **${chosen.name}** (récompenses ×${chosen.rewardMult}).`,
        ),
      ],
      components: [],
    });
  }

  @ButtonComponent({ id: "rpg:hub:profile" })
  async onHubProfile(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const payload = await this.buildProfilePayload(interaction.member);
    await interaction.editReply(payload);
  }

  @ButtonComponent({ id: "rpg:hub:senzu-energy" })
  async onSenzuEnergy(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const state = await this.loadState();
    const profile = this.ensureProfile(state, interaction.user.id, interaction.member.displayName);
    if (profile.energy >= RPG_MAX_ENERGY) {
      await interaction.editReply({
        embeds: [
          warningEmbed(
            "Énergie déjà pleine",
            `Tu as déjà **${RPG_MAX_ENERGY}/${RPG_MAX_ENERGY}** d'énergie.`,
          ),
        ],
      });
      return;
    }
    const senzuCount = await this.rewards.getSenzuCount(interaction.user.id).catch(() => 0);
    if (senzuCount < 1) {
      await interaction.editReply({
        embeds: [
          warningEmbed(
            "Aucun Senzu",
            "Tu n'as aucun Haricot Senzu en stock (gagne-en via `/daily` ou les Boss).",
          ),
        ],
      });
      return;
    }
    await this.rewards.addSenzu(interaction.user.id, -1).catch(() => null);
    profile.energy = Math.min(RPG_MAX_ENERGY, profile.energy + 4);
    await this.saveState(state);
    await interaction.editReply({
      embeds: [
        successEmbed(
          "🌿 Haricot Senzu consommé !",
          `Ton énergie RPG remonte à **${profile.energy}/${RPG_MAX_ENERGY}** !`,
        ),
      ],
    });
  }

  @ButtonComponent({ id: "rpg:hub:top" })
  async onHubTop(interaction: ButtonInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const state = await this.loadState();
    await interaction.editReply({
      embeds: [this.buildLeaderboardEmbed(state)],
    });
  }

  // ── Event Choice Handler ────────────────────────────────────────────────

  @ButtonComponent({ id: /^rpg:choice:[a-z0-9]+:[abc]$/ })
  async onEventChoice(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const [, , sessionId, choiceId] = interaction.customId.split(":");
    const session = sessionId ? activeRpgSessions.get(sessionId) : undefined;
    if (!session || session.phase !== "event" || !session.event) {
      await interaction.reply({
        embeds: [
          warningEmbed(
            "Quête expirée",
            "Clique sur **⚔️ Partir en Quête** sur le Webhook pour repartir !",
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (session.userId !== interaction.user.id) {
      await interaction.reply({
        embeds: [errorEmbed("Pas ta quête", "Lance ta propre aventure depuis le Webhook !")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const choice = session.event.choices.find((c) => c.id === choiceId);
    if (!choice) return;
    await interaction.deferUpdate();

    // Heroic combat choice or ambush roll
    const levelBonus = Math.min(0.18, session.discordLevel * 0.008);
    const effectiveChance = Math.min(0.96, choice.successChance + levelBonus);
    const succeeded = choice.heroicBattle ? false : Math.random() < effectiveChance;

    if (choice.heroicBattle || (!succeeded && choice.failTriggersCombat)) {
      const enemy = pickEnemyForZone(session.zone, Boolean(choice.heroicBattle));
      session.phase = "battle";
      session.enemy = enemy;
      session.enemyHp = enemy.hp;
      session.enemyMaxHp = enemy.hp;
      session.heroicBonus = Boolean(choice.heroicBattle);
      session.relicDropId = choice.relicDropId;
      session.lastLog = choice.heroicBattle
        ? `DEFI HEROIQUE ! ${enemy.name} entre dans l'arene !`
        : `EMBUSCADE ! ${enemy.name} te barre la route !`;
      await interaction.editReply(await this.buildBattlePayload(session));
      return;
    }

    // Narrative resolution (win or safe partial outcome)
    session.phase = "done";
    activeRpgSessions.delete(session.id);

    const state = await this.loadState();
    const profile = this.ensureProfile(state, session.userId, session.username);
    const zeniGain = Math.round(
      (succeeded ? choice.successZeni : (choice.failZeni ?? 60)) * session.zone.rewardMult,
    );
    const rpgXpGain = Math.round(
      (succeeded ? choice.successRpgXp : (choice.failRpgXp ?? 40)) * session.zone.rewardMult,
    );

    profile.eventsCompleted++;
    profile.totalZeniEarned += zeniGain;
    const { leveledUp } = grantRpgXp(profile, rpgXpGain);

    let relicUnlockedName: string | null = null;
    if (succeeded && choice.relicDropId && !profile.relics.includes(choice.relicDropId)) {
      if (Math.random() < 0.35) {
        profile.relics.push(choice.relicDropId);
        relicUnlockedName = RPG_RELICS.find((r) => r.id === choice.relicDropId)?.name ?? null;
      }
    }

    if (zeniGain > 0) {
      await this.eco.addZeni(session.userId, zeniGain, { source: "game", kind: "game" });
    }
    const xpGrant = await this.gameRewards
      .grantGameXp({
        userId: session.userId,
        outcome: succeeded ? "win" : "play",
        game: `rpg-${session.zone.id}`,
        member: interaction.member,
      })
      .catch(() => ({ xp: 0, capped: false, levelUp: false, oldLevel: 0, newLevel: 0 }));

    state.totalQuests++;
    state.chronicles.push({
      at: Date.now(),
      text: `${session.username} (${session.zone.name}) : +${zeniGain} Z${relicUnlockedName ? ` + Relique ${relicUnlockedName}` : ""}`,
    });
    await this.saveState(state);
    void this.refreshWebhookHubIfPresent(session.channelId, state);

    const resultEmbed = brandedEmbed({
      title: succeeded ? `✨ ${session.event.title} — Réussite !` : `⚡ ${session.event.title}`,
      description: [
        succeeded ? choice.successText : choice.failText,
        "",
        `💰 **+${formatZeni(zeniGain, "fr-FR")}** · 🌟 **+${rpgXpGain} XP RPG**${xpGrant.xp > 0 ? ` · ⚡ **+${xpGrant.xp} XP serveur**` : ""}`,
        leveledUp ? `🎉 **LEVEL UP RPG !** Tu atteins le **Niveau RPG ${profile.rpgLevel}** !` : "",
        relicUnlockedName ? `🏺 **NOUVELLE RELIQUE OBTENUE :** **${relicUnlockedName}** !` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      kind: succeeded ? "success" : "warning",
      footer: `Énergie restante : ${profile.energy}/${RPG_MAX_ENERGY} · ${BRAND_FOOTER}`,
    });

    const nextRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("rpg:hub:quest")
        .setLabel("Nouvelle Quête")
        .setEmoji("⚔️")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("rpg:hub:profile")
        .setLabel("Ma Fiche RPG")
        .setEmoji("🎒")
        .setStyle(ButtonStyle.Secondary),
    );

    await interaction.editReply({
      embeds: [resultEmbed],
      components: [nextRow],
      files: [],
      attachments: [],
    });
  }

  // ── Turn-Based Battle Action Handler ────────────────────────────────────

  @ButtonComponent({ id: /^rpg:act:[a-z0-9]+:(?:strike|ult|guard|senzu|flee)$/ })
  async onBattleAction(interaction: ButtonInteraction) {
    if (!interaction.inCachedGuild()) return;
    const [, , sessionId, act] = interaction.customId.split(":");
    const session = sessionId ? activeRpgSessions.get(sessionId) : undefined;
    if (!session || session.phase !== "battle" || !session.enemy) {
      await interaction.reply({
        embeds: [
          warningEmbed("Combat terminé", "Clique sur **⚔️ Partir en Quête** sur le Webhook !"),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (session.userId !== interaction.user.id) {
      await interaction.reply({
        embeds: [errorEmbed("Pas ton combat", "Lance ta propre aventure depuis le Webhook !")],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferUpdate();

    if (act === "flee") {
      session.phase = "done";
      activeRpgSessions.delete(session.id);
      session.lastLog = "Repli tactique reussi ! Tu quittes le champ de bataille sain et sauf.";
      await interaction.editReply(await this.buildBattlePayload(session));
      return;
    }

    let guardActive = false;
    let actionMsg = "";

    if (act === "senzu") {
      const count = await this.rewards.getSenzuCount(session.userId).catch(() => 0);
      if (count < 1) {
        await interaction.followUp({
          embeds: [warningEmbed("Aucun Senzu", "Tu n'as aucun Haricot Senzu en stock.")],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      await this.rewards.addSenzu(session.userId, -1).catch(() => null);
      session.senzuUsed = true;
      session.playerHp = session.playerMaxHp;
      session.playerKi = Math.min(100, session.playerKi + 40);
      actionMsg = "[SENZU] PV 100% + 40 Ki";
    } else if (act === "guard") {
      guardActive = true;
      session.playerKi = Math.min(100, session.playerKi + 45);
      const heal = Math.round(session.playerMaxHp * 0.08);
      session.playerHp = Math.min(session.playerMaxHp, session.playerHp + heal);
      actionMsg = `[GARDE] +45 Ki, +${heal} PV`;
    } else if (act === "ult" && session.playerKi >= 60) {
      session.playerKi -= 60;
      const crit = Math.random() < session.stats.critChance + 0.1;
      const raw = session.stats.atk * (crit ? 2.75 : 2.05) * (0.92 + Math.random() * 0.16);
      const dmg = Math.max(25, Math.round(raw - session.enemy.def * 0.35));
      session.enemyHp = Math.max(0, session.enemyHp - dmg);
      actionMsg = `[${session.stats.ultimateName.toUpperCase()}] -${dmg} PV${crit ? " CRIT!" : ""}`;
    } else {
      session.playerKi = Math.min(100, session.playerKi + 25);
      const crit = Math.random() < session.stats.critChance;
      const raw = session.stats.atk * (crit ? 1.55 : 1.0) * (0.9 + Math.random() * 0.2);
      const dmg = Math.max(15, Math.round(raw - session.enemy.def * 0.35));
      session.enemyHp = Math.max(0, session.enemyHp - dmg);
      actionMsg = `[FRAPPE] -${dmg} PV${crit ? " CRIT!" : ""}`;
    }

    if (session.enemyHp <= 0) {
      session.phase = "done";
      session.turn++;
      activeRpgSessions.delete(session.id);

      const state = await this.loadState();
      const profile = this.ensureProfile(state, session.userId, session.username);
      const mult = session.heroicBonus ? 1.5 : 1.0;
      const zeniGain = Math.round(session.enemy.zeni * mult);
      const rpgXpGain = Math.round(session.enemy.rpgXp * mult);

      profile.wins++;
      profile.totalZeniEarned += zeniGain;
      const { leveledUp } = grantRpgXp(profile, rpgXpGain);

      let senzuDropped = false;
      if (session.enemy.senzuDropChance && Math.random() < session.enemy.senzuDropChance) {
        await this.rewards.addSenzu(session.userId, 1).catch(() => null);
        senzuDropped = true;
      }

      let relicName: string | null = null;
      if (
        session.relicDropId &&
        !profile.relics.includes(session.relicDropId) &&
        Math.random() < 0.5
      ) {
        profile.relics.push(session.relicDropId);
        relicName = RPG_RELICS.find((r) => r.id === session.relicDropId)?.name ?? null;
      }

      await this.eco.addZeni(session.userId, zeniGain, { source: "game", kind: "game" });
      const xpGrant = await this.gameRewards
        .grantGameXp({
          userId: session.userId,
          outcome: "win",
          game: `rpg-battle-${session.enemy.id}`,
          member: interaction.member,
        })
        .catch(() => ({ xp: 0, capped: false, levelUp: false, oldLevel: 0, newLevel: 0 }));

      state.totalQuests++;
      state.chronicles.push({
        at: Date.now(),
        text: `${session.username} a vaincu ${session.enemy.name} ! (+${zeniGain} Z${senzuDropped ? ", +1 Senzu" : ""}${relicName ? `, ${relicName}` : ""})`,
      });
      await this.saveState(state);
      void this.refreshWebhookHubIfPresent(session.channelId, state);

      session.lastLog = `VICTOIRE ! +${formatZeni(zeniGain, "fr-FR")} · +${rpgXpGain} XP RPG${xpGrant.xp > 0 ? ` · +${xpGrant.xp} XP` : ""}${senzuDropped ? " · +1 SENZU" : ""}${leveledUp ? ` · NIV RPG ${profile.rpgLevel}!` : ""}`;
    } else {
      const rawEnemy = session.enemy.atk * (0.88 + Math.random() * 0.24);
      const dmg = Math.max(
        10,
        Math.round((rawEnemy - session.stats.def * 0.45) * (guardActive ? 0.45 : 1)),
      );
      session.playerHp = Math.max(0, session.playerHp - dmg);
      session.turn++;
      if (session.playerHp <= 0) {
        session.phase = "done";
        activeRpgSessions.delete(session.id);
        await this.gameRewards
          .grantGameXp({
            userId: session.userId,
            outcome: "play",
            game: `rpg-battle-${session.enemy.id}`,
            member: interaction.member,
          })
          .catch(() => null);
        session.lastLog = `DEFAITE face a ${session.enemy.name} -- Ameliore tes Reliques ou utilise un Senzu !`;
      } else {
        session.lastLog = `${actionMsg} | ${session.enemy.name} riposte (-${dmg} PV)`;
      }
    }

    await interaction.editReply(await this.buildBattlePayload(session));
  }

  // ── Profile & Leaderboard Helpers ───────────────────────────────────────

  private async buildProfilePayload(member: GuildMember) {
    const state = await this.loadState();
    const profile = this.ensureProfile(state, member.id, member.displayName);
    const [userRow, senzuCount] = await Promise.all([
      this.levels.getUser(member.id).catch(() => undefined),
      this.rewards.getSenzuCount(member.id).catch(() => 0),
    ]);
    const discordLevel = levelFromXp(userRow?.xp ?? 0);
    const race = memberRaceId(member);
    const stats = computeRpgCombatStats(profile, discordLevel, race);
    const nextXp = rpgXpForNextLevel(profile.rpgLevel);
    const unlocked = getUnlockedZones(profile.rpgLevel, discordLevel);
    const relicList =
      profile.relics.length === 0
        ? "*Aucune relique obtenue pour le moment.*"
        : profile.relics
            .map((rid) => {
              const r = RPG_RELICS.find((x) => x.id === rid);
              return r ? `🏺 **${r.name}** (${r.description})` : "";
            })
            .filter(Boolean)
            .join("\n");

    const embed = brandedEmbed({
      title: `🎒 Fiche RPG — ${member.displayName}`,
      description: [
        `🌟 **Niveau RPG ${profile.rpgLevel}** (${profile.rpgXp}/${nextXp} XP RPG) · Niv. Discord **${discordLevel}**`,
        `⚡ **Énergie :** ${profile.energy}/${RPG_MAX_ENERGY} *(+1 / 30 min)* · 🌿 **Senzu :** ${senzuCount}`,
        `⚔️ **Stats :** ${stats.maxHp} PV · ${stats.atk} ATQ · ${stats.def} DÉF · ${Math.round(stats.critChance * 100)}% CRIT`,
        `🏆 **Exploits :** ${profile.wins} combats gagnés · ${profile.eventsCompleted} événements · ${formatZeni(profile.totalZeniEarned, "fr-FR")} gagnés`,
        `🗺️ **Zones débloquées :** ${unlocked.map((z) => z.name).join(" · ")}`,
        "",
        `**Reliques équipées (${profile.relics.length}/${RPG_RELICS.length})**`,
        relicList,
      ].join("\n"),
      kind: "brand",
      footer: BRAND_FOOTER,
    }).setThumbnail(member.user.displayAvatarURL());

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("rpg:hub:quest")
        .setLabel("Partir en Quête")
        .setEmoji("⚔️")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("rpg:hub:senzu-energy")
        .setLabel("1 Senzu (+4 Énergie)")
        .setEmoji("🌿")
        .setStyle(ButtonStyle.Success)
        .setDisabled(profile.energy >= RPG_MAX_ENERGY || senzuCount < 1),
    );
    return { embeds: [embed], components: [row] };
  }

  private buildLeaderboardEmbed(state: RpgGlobalState): EmbedBuilder {
    const ranked = Object.values(state.profiles)
      .toSorted(
        (a, b) =>
          b.rpgLevel - a.rpgLevel || b.wins - a.wins || b.totalZeniEarned - a.totalZeniEarned,
      )
      .slice(0, 10);
    const desc =
      ranked.length === 0
        ? "Aucun aventurier enregistré. Lance `/aventure` ou clique sur le Webhook RPG !"
        : ranked
            .map(
              (p, i) =>
                `**${i + 1}.** <@${p.userId}> — Niv. RPG **${p.rpgLevel}** · **${p.wins}** victoires · ${p.relics.length}/${RPG_RELICS.length} reliques`,
            )
            .join("\n");
    return brandedEmbed({
      title: "🏆 Classement — Chroniques RPG de Shenron",
      description: desc,
      kind: "brand",
      footer: `${state.totalQuests} quêtes accomplies au total · ${BRAND_FOOTER}`,
    });
  }
}
