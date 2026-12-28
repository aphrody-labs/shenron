import { injectable, inject, container } from "tsyringe";
import { Bot, Discord, On, Once, type ArgsOf } from "discordx";
import type { Client, Guild, GuildMember, VoiceBasedChannel } from "discord.js";
import { LevelService } from "~/services/LevelService";
import { VocalTempoService, buildVocalControlPanel } from "~/services/VocalTempoService";
import { VoiceAgentService } from "~/services/VoiceAgentService";
import { dismissVoiceSanctuary } from "~/lib/voice-sanctuary";
import { SettingsService } from "~/services/SettingsService";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { CommunityEventsService } from "~/services/CommunityEventsService";
import { RaceWarService } from "~/services/RaceWarService";
import { EconomyService } from "~/services/EconomyService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { CHAMBER_MILESTONES } from "~/lib/capsule-collection";
import { todayDateKey } from "~/lib/daily-rewards";
import type { RaceId } from "@aphrody/shenron-config/races";
import { BackendClient } from "~/lib/backend-client";
import { XP_VOICE_TICK_MS, VOCAL_TEMPO_EMPTY_DELAY_MS } from "~/lib/constants";
import { env } from "~/lib/env";
import { resolveLevelChannel } from "~/lib/announce";
import { boosterXpMultiplier } from "~/lib/booster";
import { formatElapsed } from "~/lib/duration";
import { formatNumber, tn } from "~/lib/i18n";
import {
  bestRoleMultiplier,
  formatMultiplier,
  isNight,
  loadVoiceBaseGain,
  loadXpBoostConfig,
  voiceBoost,
  voiceChannelContext,
  voicePresencesByChannel,
  voiceStatusOf,
  type VoiceChannelContext,
  type VoiceStatus,
  type XpBoostConfig,
} from "~/lib/xp-boosts";
import { logger } from "~/lib/logger";
import { levelFromXp } from "~/lib/xp";
import { DEFAULT_LEVEL_RACE, memberRaceId, tierEntitlement } from "~/lib/race-levels";
import { ChannelType } from "discord.js";
import { CronRegistry } from "~/lib/cron-registry";

interface VoiceSession {
  channelId: string;
  status: VoiceStatus;
  joinedAt: number;
  lastTickAt: number;
}

interface Sleepcall {
  channelId: string;
  startedAt: number;
  lastSeenAt: number;
  participants: Set<string>;
  xp: number;
}

@Discord()
@Bot("shenron")
@injectable()
export class VoiceXPEvent {
  private sessions = new Map<string, VoiceSession>(); // userId -> session
  /** Contexte de chaque salon qui rapporte, recalculé à chaque tick. */
  private channels = new Map<string, VoiceChannelContext>();
  private sleepcalls = new Map<string, Sleepcall>(); // channelId -> sleepcall
  /** Faux au premier passage : les sleepcalls en cours au démarrage sont repris sans annonce. */
  private adopted = false;
  private emptyTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private creatingTempo = new Set<string>();

  constructor(
    @inject(LevelService) private levels: LevelService,
    @inject(VocalTempoService) private vts: VocalTempoService,
    @inject(CronRegistry) private cron: CronRegistry,
    @inject(SettingsService) private settings: SettingsService,
    @inject(MessageTemplateService) private msg: MessageTemplateService,
    @inject(BackendClient) private backend: BackendClient,
    @inject(FusionSynergyService) private fusionSynergy?: FusionSynergyService,
    @inject(CommunityEventsService) private communityEvents?: CommunityEventsService,
    @inject(RaceWarService) private raceWar?: RaceWarService,
    @inject(EconomyService) private eco?: EconomyService,
    @inject(RewardsProgressionService) private rewardsProg?: RewardsProgressionService,
  ) {}

  @Once({ event: "clientReady" })
  async startTicker([client]: [Client]) {
    this.cron.register({
      name: "voice-xp-tick",
      description: `Distribution d'XP pour les membres en vocal (toutes les ${XP_VOICE_TICK_MS / 1000}s)`,
      intervalMs: XP_VOICE_TICK_MS,
      fn: () => this.tickXP(client),
    });
    const guild = client.guilds.cache.get(env.GUILD_ID);
    if (guild) {
      await this.sweepTempoChannels(guild, { adoptHubMembers: true }).catch((err) =>
        logger.warn({ err }, "Initial vocal tempo sweep failed"),
      );
    }
  }

  private async tickXP(client: Client) {
    // Toggle features.voice_xp — fallback true (DB vide = activé par défaut).
    if (!(await this.settings.getBool("features.voice_xp", true))) return;
    const guild = client.guilds.cache.get(env.GUILD_ID);
    if (!guild) return;
    const now = Date.now();
    // Snapshot des boosts une fois par tick (cache 30s côté SettingsService)
    const boosts = await this.settings.getXpBoostRoles();
    const cfg = await loadXpBoostConfig(this.settings);

    // Vérité = état vocal réel de Discord, pas la mémoire d'events passés.
    await this.syncSessions(guild, cfg, now);

    // Setting xp.voice.per_minute → conversion en per-tick (XP_VOICE_TICK_MS).
    const { perTick: baseGain } = await loadVoiceBaseGain(this.settings);

    let failed = 0;
    for (const [userId, sess] of this.sessions) {
      // Marge de 5s : `setInterval` peut tirer quelques ms trop tôt et faire
      // sauter un tick entier (XP vocal divisé par 2 sans raison visible).
      if (now - sess.lastTickAt < XP_VOICE_TICK_MS - 5_000) continue;
      const channel = this.channels.get(sess.channelId);
      if (!channel) continue;
      sess.lastTickAt = now;

      // A failure on one member (locked database, missing column) does not cut the tick of the
      // others: it is logged with its context, counted, then rethrown at the end so the task
      // registry shows the error.
      try {
        await this.tickMember(client, guild, userId, sess, channel, boosts, cfg, baseGain, now);
      } catch (err) {
        failed++;
        logger.error(
          { err, userId, channelId: sess.channelId, op: "voice-xp" },
          "voice XP tick failed",
        );
      }
    }

    await this.closeSleepcalls(client, cfg, now);
    await this.sweepTempoChannels(guild).catch((err) =>
      logger.warn({ err }, "Periodic vocal tempo sweep failed"),
    );
    if (failed > 0) throw new Error(`voice XP tick: ${failed} member write(s) failed`);
  }

  private async tickMember(
    client: Client,
    guild: Guild,
    userId: string,
    sess: VoiceSession,
    channel: VoiceChannelContext,
    boosts: Awaited<ReturnType<SettingsService["getXpBoostRoles"]>>,
    cfg: XpBoostConfig,
    baseGain: number,
    now: number,
  ) {
    const member =
      guild.members.cache.get(userId) ?? (await guild.members.fetch(userId).catch(() => null));
    const u = await this.levels.getUser(userId);
    // A tier role only multiplies from the level at which the ladder grants it.
    const roleMultiplier = member
      ? bestRoleMultiplier(
          (roleId) => member.roles.cache.has(roleId),
          boosts,
          await boosterXpMultiplier(member, this.settings),
          tierEntitlement(levelFromXp(u?.xp ?? 0), memberRaceId(member) ?? DEFAULT_LEVEL_RACE),
        )
      : 1;
    const boost = voiceBoost(
      {
        roleMultiplier,
        race: u?.race,
        raceBoostUntil:
          u?.raceBoostUntil instanceof Date
            ? u.raceBoostUntil.getTime()
            : typeof u?.raceBoostUntil === "number"
              ? u.raceBoostUntil
              : typeof u?.raceBoostUntil === "string"
                ? Date.parse(u.raceBoostUntil) || 0
                : 0,
        now,
        status: sess.status,
        channel,
      },
      cfg,
    );
    const senzuFusion = this.fusionSynergy
      ? await this.fusionSynergy
          .getActiveSenzuBoost(userId, now)
          .catch(() => ({ active: false, multiplier: 1, untilMs: null }))
      : { active: false, multiplier: 1, untilMs: null };
    const serverBoost = this.communityEvents
      ? await this.communityEvents
          .getServerXpBoost(now)
          .catch(() => ({ active: false, multiplier: 1, untilMs: null, label: null }))
      : { active: false, multiplier: 1, untilMs: null, label: null };
    const gain = Math.floor(
      baseGain * boost.total * senzuFusion.multiplier * serverBoost.multiplier,
    );

    // Temps de présence vocal (classement « vocal » + stats de profil).
    await this.levels.addVoiceTime(userId, XP_VOICE_TICK_MS, new Date(sess.joinedAt));
    if (this.communityEvents) {
      void this.communityEvents
        .recordWeeklyProgress("voiceMinutes", 1, userId, now)
        .catch(() => {});
    }
    if (this.raceWar && u?.race) {
      void this.raceWar.addRacePoints(u.race as RaceId, userId, 3, now).catch(() => {});
    }
    void this.advanceChamberTraining(userId, now).catch(() => {});
    if (gain <= 0) return;

    const res = await this.levels.addXP(userId, gain, { propagateFusion: true, source: "voice" });
    if (channel.sleepcall) {
      const sleepcall = this.sleepcalls.get(sess.channelId);
      if (sleepcall) sleepcall.xp += res.granted;
    }
    if (res.levelUp && member) {
      const announce = await resolveLevelChannel(client, guild);
      await this.levels.handleLevelUp(
        member,
        res.newLevel,
        announce ?? undefined,
        res.oldLevel,
        res.levelZeni,
      );
    }
  }

  /** Salle de l'Esprit et du Temps : crédite les coffres 1 h / 3 h / 6 h de vocal actif du jour. */
  private async advanceChamberTraining(userId: string, now: number): Promise<void> {
    if (!this.eco || !this.rewardsProg) return;
    const dateKey = todayDateKey(now);
    const kvKey = `engage.chamber.${userId}`;
    const raw = await this.settings.getRaw(kvKey);
    let minutes = 0;
    let claimed: number[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as {
          dateKey?: string;
          minutes?: number;
          claimed?: number[];
        };
        if (parsed.dateKey === dateKey) {
          minutes = parsed.minutes ?? 0;
          claimed = Array.isArray(parsed.claimed) ? parsed.claimed : [];
        }
      } catch {}
    }
    minutes += 1;
    for (const m of CHAMBER_MILESTONES) {
      if (minutes >= m.minutes && !claimed.includes(m.minutes)) {
        claimed.push(m.minutes);
        await this.eco
          .creditZeni(userId, m.zeni, { source: "other", propagateFusion: false })
          .catch(() => {});
        if (m.senzu > 0) {
          await this.rewardsProg.addSenzu(userId, m.senzu).catch(() => {});
        }
      }
    }
    await this.settings.set(kvKey, JSON.stringify({ dateKey, minutes, claimed }));
  }

  /**
   * Réconcilie `sessions` avec l'état vocal réel de la guilde.
   *
   * `sessions` n'était alimentée que par `voiceStateUpdate` : après un restart
   * du bot (ou un event manqué / une reconnexion gateway), tous les membres
   * déjà connectés en vocal restaient invisibles → **zéro XP vocal** tant
   * qu'ils ne changeaient pas de salon ou ne re-toggle pas leur micro. Comme
   * le service redémarre à chaque déploiement, la map restait vide en pratique
   * (tick à 0 ms, aucun gain, classement figé).
   *
   * Qui gagne dans un salon (seuil de membres, micro ou casque coupé, sleepcall)
   * est tranché par `voiceChannelContext` selon les réglages `xp.*`.
   */
  private async resolveHubId(): Promise<string | undefined> {
    const raw = (await this.settings.getRaw("channel.vocal_tempo_hub"))?.trim();
    return raw || env.VOCAL_TEMPO_HUB_ID;
  }

  private hasHumanMembers(channel: VoiceBasedChannel): boolean {
    for (const member of channel.members.values()) {
      if (!member.user?.bot) return true;
    }
    return false;
  }

  private cancelEmptyTimer(channelId: string) {
    const prev = this.emptyTimers.get(channelId);
    if (prev) {
      clearTimeout(prev);
      this.emptyTimers.delete(channelId);
    }
  }

  private async syncSessions(guild: Guild, cfg: XpBoostConfig, now: number) {
    const hubId = await this.resolveHubId();

    this.channels.clear();
    const eligible = new Set<string>();
    for (const [channelId, presences] of voicePresencesByChannel(guild, hubId)) {
      const ctx = voiceChannelContext(presences, cfg, now);
      if (ctx.earners.length === 0) continue;
      this.channels.set(channelId, ctx);
      if (ctx.sleepcall) await this.trackSleepcall(guild.client, channelId, ctx, cfg, now);
      for (const { userId, status } of ctx.earners) {
        eligible.add(userId);
        const sess = this.sessions.get(userId);
        if (sess) {
          sess.channelId = channelId;
          sess.status = status;
        } else {
          // Déjà en vocal avant qu'on le sache → éligible dès ce tick.
          this.sessions.set(userId, {
            channelId,
            status,
            joinedAt: now,
            lastTickAt: now - XP_VOICE_TICK_MS,
          });
        }
      }
    }

    const stale: string[] = [];
    for (const userId of this.sessions.keys()) {
      if (!eligible.has(userId)) stale.push(userId);
    }
    for (const userId of stale) this.sessions.delete(userId);
    this.adopted = true;
  }

  private async trackSleepcall(
    client: Client,
    channelId: string,
    ctx: VoiceChannelContext,
    cfg: XpBoostConfig,
    now: number,
  ) {
    let sleepcall = this.sleepcalls.get(channelId);
    if (!sleepcall) {
      sleepcall = { channelId, startedAt: now, lastSeenAt: now, participants: new Set(), xp: 0 };
      this.sleepcalls.set(channelId, sleepcall);
      if (this.adopted && cfg.sleepcall.announce) {
        const lang = await this.msg.lang();
        await this.msg.publish(
          "sleepcall_start",
          {
            channelId,
            members: ctx.earners.length,
            membersLabel: tn(lang, "plural.members", ctx.earners.length),
            multiplier: formatMultiplier(cfg.sleepcall.multiplier),
            endHour: cfg.night.endHour,
          },
          client,
        );
      }
    }
    sleepcall.lastSeenAt = now;
    for (const { userId } of ctx.earners) sleepcall.participants.add(userId);
  }

  /**
   * Clôt les sleepcalls qui ne remplissent plus les conditions. Un creux de
   * quelques minutes (quelqu'un se reconnecte) ne coupe rien ; la fin de la
   * nuit clôt tout de suite. Les sleepcalls assez longs sont résumés et
   * journalisés pour chaque participant.
   */
  private async closeSleepcalls(client: Client, cfg: XpBoostConfig, now: number) {
    const night = isNight(now, cfg);
    for (const sleepcall of this.sleepcalls.values()) {
      if (sleepcall.lastSeenAt === now) continue;
      if (night && now - sleepcall.lastSeenAt < cfg.sleepcall.graceMinutes * 60_000) continue;
      this.sleepcalls.delete(sleepcall.channelId);

      const durationMs = sleepcall.lastSeenAt - sleepcall.startedAt;
      if (durationMs < cfg.sleepcall.summaryMinMinutes * 60_000) continue;
      const meta = JSON.stringify({
        channelId: sleepcall.channelId,
        startedAt: sleepcall.startedAt,
        durationMs,
        participants: sleepcall.participants.size,
        xp: sleepcall.xp,
      });
      try {
        for (const userId of sleepcall.participants) {
          await this.backend.moderation.logAction({
            type: "SLEEPCALL",
            userId,
            details: meta,
          });
        }
      } catch (err) {
        logger.warn({ err, channelId: sleepcall.channelId }, "sleepcall log failed");
      }
      if (cfg.sleepcall.announce) {
        // A summary that reports no XP is noise (and wrong when gains were refused or failed):
        // it is not published, the reason is logged for the operators.
        if (sleepcall.xp <= 0) {
          logger.warn(
            {
              channelId: sleepcall.channelId,
              participants: sleepcall.participants.size,
              durationMs,
            },
            "sleepcall summary skipped: no XP was granted during the call",
          );
          continue;
        }
        const lang = await this.msg.lang();
        await this.msg.publish(
          "sleepcall_end",
          {
            channelId: sleepcall.channelId,
            duration: formatElapsed(durationMs, lang),
            participants: sleepcall.participants.size,
            participantsLabel: tn(lang, "plural.participants", sleepcall.participants.size),
            xp: formatNumber(lang, sleepcall.xp),
          },
          client,
        );
      }
    }
  }

  @On({ event: "channelDelete" })
  async onChannelDelete([channel]: ArgsOf<"channelDelete">) {
    if (!("guild" in channel) || !channel.guild || channel.guild.id !== env.GUILD_ID) return;
    this.cancelEmptyTimer(channel.id);
    dismissVoiceSanctuary(channel.id);
    if (container.isRegistered(VoiceAgentService)) {
      const voiceAgent = container.resolve(VoiceAgentService);
      if (voiceAgent.isActiveInChannel(channel.guild.id, channel.id)) {
        voiceAgent.leave(channel.guild.id);
      }
    }
    if (await this.vts.isTempo(channel.id)) {
      await this.vts.remove(channel.id);
    }
  }

  @On({ event: "voiceStateUpdate" })
  async onVoice([oldState, newState]: ArgsOf<"voiceStateUpdate">) {
    const guildId = newState.guild?.id ?? oldState.guild?.id;
    if (guildId && guildId !== env.GUILD_ID) return;
    const userId = newState.id;
    const oldCh = oldState.channel;
    const newCh = newState.channel;

    // LEAVE
    if (oldCh && (!newCh || oldCh.id !== newCh.id)) {
      this.sessions.delete(userId);
      await this.handleMaybeEmpty(oldCh);
      if (container.isRegistered(VoiceAgentService)) {
        container.resolve(VoiceAgentService).checkChannelOccupancy(oldCh.guild);
      }
    }

    // JOIN / MOVE
    if (newCh && (!oldCh || oldCh.id !== newCh.id)) {
      const member = newState.member ?? (await newCh.guild.members.fetch(userId).catch(() => null));

      // Defense-in-depth: "Jugé par Enma" is strictly barred from creating or entering temp vocals
      // even if they still carry a race role alongside the Enma role.
      if (member && !member.user?.bot && member.roles?.cache) {
        const enmaRoleId = await this.vts.resolveEnmaRoleId().catch(() => null);
        if (enmaRoleId && member.roles.cache.has(enmaRoleId)) {
          const hubIdCheck = await this.resolveHubId();
          const isHubOrTempo =
            (Boolean(hubIdCheck) && newCh.id === hubIdCheck) || (await this.vts.isTempo(newCh.id));
          if (isHubOrTempo) {
            await member.voice
              .disconnect("Jugé par Enma interdit en vocal temporaire")
              .catch(() => null);
            return;
          }
        }
      }

      if (!member?.user?.bot) {
        this.cancelEmptyTimer(newCh.id);
      }

      // Vocal tempo HUB — priorité au setting runtime (`channel.vocal_tempo_hub`)
      // qui peut être set à chaud sans redémarrer, fallback env legacy.
      const hubId = await this.resolveHubId();
      if (hubId && newCh.id === hubId && member && !member.user?.bot) {
        await this.createTempo(member, newCh);
        return;
      }
      // Premier gain après une minute pleine : entrer et ressortir ne rapporte
      // rien. Micro, casque et seuil de membres sont évalués au tick.
      this.sessions.set(userId, {
        channelId: newCh.id,
        status: voiceStatusOf(newState) ?? "open",
        joinedAt: Date.now(),
        lastTickAt: Date.now(),
      });
    }
  }

  async sweepTempoChannels(guild: Guild, options: { adoptHubMembers?: boolean } = {}) {
    const tracked = await this.vts.listAll();
    for (const { channelId } of tracked) {
      const ch =
        guild.channels.cache.get(channelId) ??
        (await guild.channels.fetch(channelId).catch(() => null));
      if (!ch) {
        this.cancelEmptyTimer(channelId);
        await this.vts.remove(channelId);
        continue;
      }
      if (
        ch.type === ChannelType.GuildVoice &&
        !this.hasHumanMembers(ch) &&
        !this.emptyTimers.has(channelId)
      ) {
        await this.handleMaybeEmpty(ch);
      }
    }

    if (options.adoptHubMembers) {
      const hubId = await this.resolveHubId();
      if (!hubId) return;
      const hub =
        guild.channels.cache.get(hubId) ?? (await guild.channels.fetch(hubId).catch(() => null));
      if (hub && hub.type === ChannelType.GuildVoice) {
        for (const member of hub.members.values()) {
          if (!member.user?.bot) await this.createTempo(member, hub);
        }
      }
    }
  }

  private async createTempo(member: GuildMember, hub: VoiceBasedChannel) {
    if (this.creatingTempo.has(member.id)) return;
    this.creatingTempo.add(member.id);
    try {
      const parentId = hub.parentId ?? undefined;
      const tempo = await this.vts.createFor(member.guild, member, parentId);
      const stillInHub = member.voice.channelId === hub.id;
      const moved = stillInHub
        ? await member.voice
            .setChannel(tempo)
            .then(() => true)
            .catch(() => false)
        : false;
      if (!moved) {
        // Creator left the hub before or during channel creation: delete immediately so no empty
        // orphan channel is left behind.
        await tempo.delete("Vocal tempo creator left").catch(() => {});
        await this.vts.remove(tempo.id);
        return;
      }
      if (typeof tempo.send === "function") {
        const prefs = await this.vts.getUserPrefs(member.id);
        await tempo
          .send(
            buildVocalControlPanel({
              channelName: tempo.name,
              ownerId: member.id,
              locked: false,
              hidden: false,
              userLimit: tempo.userLimit ?? prefs.userLimit,
              themeId: prefs.themeId,
            }),
          )
          .catch((err) => {
            logger.warn({ err, channelId: tempo.id }, "Failed to post vocal tempo control panel");
          });
      }
      await this.msg.publish(
        "vocal_tempo_created",
        { user: `<@${member.id}>`, channelId: tempo.id },
        member.client,
      );
      try {
        const { LogService } = await import("~/services/LogService");
        if (container.isRegistered(LogService)) {
          const logs = container.resolve(LogService);
          const emb = logs
            .makeEmbed("➕ Vocal temporaire créé", 0x22c55e)
            .addFields(
              { name: "Créateur", value: `${member} (${member.id})`, inline: true },
              { name: "Salon", value: `${tempo} (${tempo.name})`, inline: true },
              { name: "Hub", value: `<#${hub.id}>`, inline: true },
            );
          await logs.send(member.client, "voice", emb);
        }
      } catch {
        // Optional in minimal test containers.
      }
    } catch (err) {
      logger.warn({ err, userId: member.id }, "Failed to create vocal tempo");
    } finally {
      this.creatingTempo.delete(member.id);
    }
  }

  private async handleMaybeEmpty(channel: VoiceBasedChannel) {
    if (channel.type !== ChannelType.GuildVoice) return;
    const isTempo = await this.vts.isTempo(channel.id);
    if (!isTempo) return;
    if (this.hasHumanMembers(channel)) {
      this.cancelEmptyTimer(channel.id);
      return;
    }

    this.cancelEmptyTimer(channel.id);
    const delayMs = Math.max(
      0,
      await this.settings.getInt("vocal.tempo_empty_delay_ms", VOCAL_TEMPO_EMPTY_DELAY_MS),
    );
    const timer = setTimeout(async () => {
      // Libéré d'emblée : un salon re-rempli gardait sinon son minuteur échu en mémoire.
      this.emptyTimers.delete(channel.id);
      const refetched = await channel.fetch().catch(() => null);
      if (!refetched) {
        // Channel was already deleted on Discord: drop the stale tracking row.
        await this.vts.remove(channel.id);
        return;
      }
      if (refetched.type !== ChannelType.GuildVoice || this.hasHumanMembers(refetched)) return;
      try {
        await refetched.delete("Vocal tempo empty");
      } catch (err) {
        const code = (err as { code?: number } | null)?.code;
        if (code === 10003) {
          await this.vts.remove(channel.id);
          return;
        }
        logger.warn({ err, channelId: channel.id }, "Failed to delete empty vocal tempo");
        return;
      }
      await this.vts.remove(channel.id);
      await this.msg.publish("vocal_tempo_destroyed", { channelId: channel.id }, channel.client);
      try {
        const { LogService } = await import("~/services/LogService");
        if (container.isRegistered(LogService)) {
          const logs = container.resolve(LogService);
          const emb = logs.makeEmbed("🗑️ Vocal temporaire supprimé (vide)", 0x64748b).addFields({
            name: "Salon",
            value: `\`${refetched.name}\` (${channel.id})`,
            inline: true,
          });
          await logs.send(channel.client, "voice", emb);
        }
      } catch {
        // Optional in minimal test containers.
      }
    }, delayMs);
    this.emptyTimers.set(channel.id, timer);
  }
}
