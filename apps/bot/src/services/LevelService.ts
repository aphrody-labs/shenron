import { container, singleton, inject } from "tsyringe";
import type { Guild, GuildMember, TextBasedChannel } from "discord.js";
import type { LevelRewardRow } from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { ZENI_PER_LEVEL, FUSION_XP_BONUS_RATIO } from "~/lib/constants";
import { XP_MAX, levelFromXp, sanitizeXp } from "~/lib/xp";
import { hasZenkai, type RaceId } from "@aphrody/shenron-config/races";
import {
  DEFAULT_XP_BOOST_CONFIG,
  XpRateWindow,
  loadXpGainLimits,
  singleGainCeiling,
} from "~/lib/xp-boosts";
import {
  DEFAULT_LEVEL_RACE,
  hasRaceLadder,
  memberRaceId,
  planTierRoles,
  raceLevelRoleAt,
  raceLevelRoleIds,
  type TierPlan,
} from "~/lib/race-levels";
import { levelUpMessage } from "~/lib/dbz-flavor";
import { levelUpEmbed } from "~/lib/embeds";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { getRace } from "@aphrody/shenron-config/races";
import { pickFrameBackdrop, renderCardOnPool } from "~/render";
import { canvasFile, card, sendPayload, text } from "~/ui";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { SettingsService } from "~/services/SettingsService";
import { AntiCheatService } from "~/services/AntiCheatService";
import { EconomyService, type BotUserRow } from "~/services/EconomyService";

export function unrankedUserIds(): string[] {
  return env.BOT_DEV_ID ? [env.BOT_DEV_ID] : [];
}

const MAX_STRIP_SHARE = 0.5;
const MAX_LEVELS_PAID = 50;

export type TierRemoval = "none" | "foreign" | "all";

export interface TierSyncResult {
  skipped?: "no-user" | "no-ladder";
  level: number;
  race: RaceId;
  plan: TierPlan;
  added: string[];
  removed: string[];
  suspect: boolean;
}

export interface TierReconcileStats {
  scanned: number;
  synced: number;
  failed: number;
  excessMembers: number;
  excessRoles: number;
  removedRoles: number;
  mode: "apply" | "report";
  aborted?: "share";
  sample: Array<{ userId: string; above: string[]; foreign: string[] }>;
}

export type { LevelRewardRow };

export interface AddXpOptions {
  propagateFusion?: boolean;
  source?: "message" | "voice" | "game" | "regen" | "fusion" | "admin" | "other";
  incrementMessages?: boolean;
}

export interface AddXpResult {
  xp: number;
  granted: number;
  oldLevel: number;
  newLevel: number;
  levelUp: boolean;
  levelZeni: number;
  fusionBonus?: number;
  blocked: "frozen" | null;
}

@singleton()
export class LevelService {
  private readonly gains = new XpRateWindow();

  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(MessageTemplateService) private templates: MessageTemplateService,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  async ensureUser(userId: string): Promise<void> {
    await this.backend.economy.ensureUser(userId);
  }

  async getUser(userId: string): Promise<BotUserRow | undefined> {
    await this.ensureUser(userId);
    return this.findUser(userId);
  }

  async findUser(userId: string): Promise<BotUserRow | undefined> {
    const u = await this.backend.rpcOr<BotUserRow | null>("xp.findUser", { userId }, null);
    return u ?? undefined;
  }

  async addVoiceTime(userId: string, ms: number, sessionStartedAt?: Date): Promise<void> {
    if (ms <= 0) return;
    await this.backend
      .rpc("xp.addVoiceTime", {
        userId,
        ms: Math.trunc(ms),
        sessionStartedAt: sessionStartedAt?.toISOString() ?? null,
      })
      .catch((err) => logger.warn({ err, userId }, "addVoiceTime backend call failed"));
  }

  async addXP(
    userId: string,
    rawAmount: number,
    options: AddXpOptions = { propagateFusion: true },
  ): Promise<AddXpResult> {
    const source = options.source ?? "other";
    const amount = Math.max(0, Math.trunc(Number.isFinite(rawAmount) ? rawAmount : 0));
    const current = await this.findUser(userId);
    const before = sanitizeXp(current?.xp ?? 0);
    const oldLevel = levelFromXp(before);

    if (source !== "admin" && current?.zeniFrozen) {
      return {
        xp: before,
        granted: 0,
        oldLevel,
        newLevel: oldLevel,
        levelUp: false,
        levelZeni: 0,
        blocked: "frozen",
      };
    }

    let grant = amount;
    if (source !== "admin" && grant > 0) {
      const limits = await loadXpGainLimits(this.settings);
      const gainSource =
        source === "message" || source === "voice" || source === "game" || source === "fusion"
          ? source
          : "message";
      const ceiling = singleGainCeiling(limits, gainSource);
      if (grant > ceiling) {
        const anticheat = container.resolve(AntiCheatService);
        // Clipping to `ceiling` already neutralises any spike; never auto-freeze the account
        // on XP spikes (legitimate high-multiplier boosts previously locked normal members out of XP).
        await anticheat.flag(userId, {
          code: "XP_SPIKE",
          severity: "medium",
          reason: `Gain XP ${grant} > plafond ${ceiling} (${source})`,
          meta: { grant, ceiling, source },
          freeze: false,
        });
        grant = ceiling;
      }
      const perMin = limits.perMinute;
      if (perMin > 0) {
        const allowed = this.gains.take(userId, grant, perMin);
        if (allowed < grant) {
          const anticheat = container.resolve(AntiCheatService);
          await anticheat.flag(userId, {
            code: "XP_RATE",
            severity: "medium",
            reason: `Débit XP plafonné à ${perMin}/min`,
            meta: { requested: grant, allowed, perMin, source },
          });
          grant = allowed;
        }
      }
    }

    const res = await this.backend.rpcOr<{
      xp: number;
      granted: number;
      race?: string | null;
    }>(
      "xp.add",
      {
        userId,
        amount: grant,
        source,
        incrementMessages: Boolean(options.incrementMessages),
      },
      { xp: Math.min(XP_MAX, before + grant), granted: grant, race: current?.race ?? null },
    );

    const after = sanitizeXp(res.xp);
    const newLevel = levelFromXp(after);
    const levelUp = newLevel > oldLevel;

    let levelZeni = 0;
    if (levelUp && source !== "admin") {
      const crossed = Math.min(MAX_LEVELS_PAID, newLevel - oldLevel);
      const perLevel = await this.settings.getInt("zeni.per_level", ZENI_PER_LEVEL);
      if (perLevel > 0 && crossed > 0) {
        const eco = container.resolve(EconomyService);
        const credit = await eco.creditZeni(userId, perLevel * crossed, {
          source: "level",
          propagateFusion: false,
        });
        levelZeni = credit.credited;
      }
      if (res.race && hasZenkai(res.race as RaceId)) {
        const zenkaiMin = await this.settings.getInt(
          "xp.zenkai.minutes",
          DEFAULT_XP_BOOST_CONFIG.zenkai.minutes,
        );
        if (zenkaiMin > 0) {
          await this.backend
            .rpc("xp.setZenkaiUntil", { userId, untilMs: Date.now() + zenkaiMin * 60_000 })
            .catch(() => null);
        }
      }
    }

    let fusionBonus: number | undefined;
    if (options.propagateFusion !== false && res.granted > 0 && source !== "fusion") {
      const partnerId = await this.partnerOf(userId);
      if (partnerId) {
        const ratio = await this.settings.getFloat("xp.fusion.bonus_ratio", FUSION_XP_BONUS_RATIO);
        const share = Math.floor(res.granted * ratio);
        if (share > 0) {
          const partnerRes = await this.addXP(partnerId, share, {
            source: "fusion",
            propagateFusion: false,
          });
          fusionBonus = partnerRes.granted;
        }
      }
    }

    return {
      xp: after,
      granted: res.granted,
      oldLevel,
      newLevel,
      levelUp,
      levelZeni,
      fusionBonus,
      blocked: null,
    };
  }

  async partnerOf(userId: string): Promise<string | null> {
    return container.resolve(EconomyService).partnerOf(userId);
  }

  async setXP(
    userId: string,
    rawXp: number,
  ): Promise<{
    oldXp: number;
    newXp: number;
    oldLevel: number;
    newLevel: number;
    levelUp: boolean;
  }> {
    const current = await this.findUser(userId);
    const oldXp = sanitizeXp(current?.xp ?? 0);
    const newXp = sanitizeXp(rawXp);
    await this.backend.xp.setXp(userId, newXp);
    const oldLevel = levelFromXp(oldXp);
    const newLevel = levelFromXp(newXp);
    return {
      oldXp,
      newXp,
      oldLevel,
      newLevel,
      levelUp: newLevel > oldLevel,
    };
  }

  async top(limit = 10, offset = 0): Promise<BotUserRow[]> {
    return this.backend.rpcOr<BotUserRow[]>("xp.top", { limit, offset }, []);
  }

  async rankOf(userId: string): Promise<number | null> {
    return this.backend.rpcOr<number | null>("xp.rankOf", { userId }, null);
  }

  async totalUsers(): Promise<number> {
    return this.backend.rpcOr<number>("xp.totalUsers", {}, 0);
  }

  async listRewards(): Promise<LevelRewardRow[]> {
    return this.backend.rpcOr<LevelRewardRow[]>("xp.getLevelRewards", {}, []);
  }

  async handleLevelUp(
    member: GuildMember,
    newLevel: number,
    fallbackChannel?: TextBasedChannel,
    fromLevel: number = newLevel - 1,
    levelZeni = 0,
  ) {
    const allRewards = (await this.listRewards()).filter((r) => r.level <= newLevel);
    const crossedRewards = allRewards.filter((r) => r.level > fromLevel);

    const race = memberRaceId(member) ?? DEFAULT_LEVEL_RACE;
    const me = member.guild.members.me;
    const grantedRoleIds: string[] = [];
    for (const roleId of raceLevelRoleIds(race, newLevel)) {
      if (member.roles.cache.has(roleId)) continue;
      const role =
        member.guild.roles.cache.get(roleId) ??
        (await member.guild.roles.fetch(roleId).catch(() => null));
      if (!role) continue;
      if (me && role.position >= me.roles.highest.position) {
        logger.warn({ roleId, race }, "level reward role above bot — skipped");
        continue;
      }
      try {
        await member.roles.add(roleId, `Palier niveau ${newLevel} (${race})`);
        grantedRoleIds.push(roleId);
      } catch (err) {
        logger.warn({ err, roleId }, "Failed to add level role");
      }
    }

    const economy = container.resolve(EconomyService);
    let rewardZeni = 0;
    for (const reward of crossedRewards) {
      if ((reward.zeniBonus ?? 0) <= 0) continue;
      try {
        const res = await economy.creditZeni(member.id, reward.zeniBonus, {
          source: "level",
          applyRace: false,
        });
        rewardZeni += res.credited;
      } catch (err) {
        logger.error({ err, userId: member.id, level: reward.level }, "level reward zeni failed");
      }
    }
    const bonusZeni = Math.max(0, levelZeni) + rewardZeni;

    await this.backend.moderation
      .logAction({
        type: "LEVEL_UP",
        userId: member.id,
        details: {
          level: newLevel,
          fromLevel,
          bonusZeni,
          race,
          rewards: [raceLevelRoleAt(race, newLevel)].filter(Boolean),
        },
      })
      .catch((err) => logger.error({ err, userId: member.id }, "LEVEL_UP ledger write failed"));

    // Mirror level-ups & transformation role unlocks to the dedicated `levelRole` log channel.
    try {
      const { LogService } = await import("~/services/LogService");
      if (container.isRegistered(LogService)) {
        const logs = container.resolve(LogService);
        const tierRoleId = raceLevelRoleAt(race, newLevel);
        const tierRole = tierRoleId ? member.guild.roles.cache.get(tierRoleId) : null;
        const raceInfo = getRace(race);
        const logColor = tierRole?.color || raceInfo?.color || 0xa855f7;
        const levelEmbed = logs
          .makeEmbed(`⚡ Montée de niveau · Niv. ${newLevel}`, logColor)
          .setThumbnail(member.user.displayAvatarURL())
          .addFields(
            { name: "Membre", value: `${member} (\`${member.id}\`)`, inline: true },
            {
              name: "Progression",
              value: `Niv. **${fromLevel}** → Niv. **${newLevel}**`,
              inline: true,
            },
            { name: "Race", value: raceInfo?.name ?? race, inline: true },
            ...(bonusZeni > 0
              ? [{ name: "Bonus Zénis", value: `+${formatZeni(bonusZeni, "fr")}`, inline: true }]
              : []),
            ...(grantedRoleIds.length > 0
              ? [
                  {
                    name: "Rôle(s) de palier débloqué(s)",
                    value: grantedRoleIds.map((id) => `<@&${id}>`).join(" "),
                    inline: false,
                  },
                ]
              : tierRoleId
                ? [{ name: "Palier actif", value: `<@&${tierRoleId}>`, inline: true }]
                : []),
          );
        await logs.send(member.client, "levelRole", levelEmbed);
      }
    } catch (err) {
      logger.debug({ err, userId: member.id }, "levelRole log send failed");
    }

    const target = await this.templates.resolveTarget("level_up", member.client);
    if (target && !target.enabled) return;
    const channel =
      target?.channel ?? (fallbackChannel && "send" in fallbackChannel ? fallbackChannel : null);
    if (!channel) return;

    const u = await this.getUser(member.id);
    const lang = await this.settings.getLanguage();
    const roleId = raceLevelRoleAt(race, newLevel);
    const discordRole = roleId ? member.guild.roles.cache.get(roleId) : null;
    const raceMeta = getRace(race);
    const accentColor = discordRole?.color || raceMeta?.color || undefined;
    const accentHex = accentColor ? `#${accentColor.toString(16).padStart(6, "0")}` : undefined;

    const labels =
      lang === "en"
        ? { title: "Tier reached", level: "Level", newRole: "New transformation" }
        : lang === "ja"
          ? { title: "ランク到達", level: "レベル", newRole: "新たな変身" }
          : { title: "Palier atteint", level: "Niveau", newRole: "Nouvelle transformation" };

    const flavor = levelUpMessage(member.id, newLevel, lang);
    const tierCard = await renderCardOnPool(
      "tier",
      {
        name: member.displayName ?? member.user.username,
        avatarUrl: member.displayAvatarURL({ extension: "png", size: 256 }),
        fromLevel,
        toLevel: newLevel,
        role: discordRole ? { label: discordRole.name, accent: accentHex } : null,
        accent: accentHex,
        frame: pickFrameBackdrop({ purpose: "tier", seed: `${member.id}:${newLevel}` }),
        labels,
      },
      { locale: lang },
    ).catch((err) => {
      logger.warn(
        { err, userId: member.id, newLevel },
        "tier card render failed; using embed fallback",
      );
      return null;
    });

    if (tierCard) {
      const img = canvasFile(
        tierCard.buffer,
        `tier-${member.id}-${newLevel}.png`,
        `${member.displayName} — ${labels.level} ${newLevel}`,
      );
      const summaryParts = [
        `<@${member.id}> · **${labels.level} ${fromLevel} → ${newLevel}**`,
        ...(discordRole ? [`⚡ **${discordRole.name}**`] : []),
        ...(bonusZeni > 0 ? [`💰 **+${formatZeni(bonusZeni, lang)}**`] : []),
      ];
      const payload = sendPayload({
        components: [
          card({
            accent: accentColor ?? "level",
            title: flavor,
            media: {
              url: img.url,
              description: `${member.displayName} — ${labels.level} ${newLevel}`,
            },
            blocks: [text(summaryParts.join("  ·  "))],
          }),
        ],
        files: [img.file],
        allowedMentions: { users: [member.id] },
      });
      await channel.send(payload as Parameters<typeof channel.send>[0]).catch(() => {});
      return;
    }

    const embed = levelUpEmbed({
      member,
      lang,
      fromLevel,
      level: newLevel,
      xp: u?.xp ?? 0,
      zeniBonus: bonusZeni,
      message: flavor,
    });
    await channel.send({ content: `<@${member.id}>`, embeds: [embed] }).catch(() => {});
  }

  private async tierState(member: GuildMember, raceOverride?: RaceId) {
    const u = await this.findUser(member.id);
    if (!u) return undefined;
    const level = levelFromXp(u.xp);
    const race = raceOverride ?? memberRaceId(member) ?? DEFAULT_LEVEL_RACE;
    const plan = planTierRoles({ race, level, has: (id) => member.roles.cache.has(id) });
    return { u, level, race, plan };
  }

  async syncRaceLevelRoles(
    member: GuildMember,
    raceOverride?: RaceId,
    options: { removal?: TierRemoval } = {},
  ): Promise<TierSyncResult | undefined> {
    const state = await this.tierState(member, raceOverride);
    if (!state) return undefined;
    const { u, level, race, plan } = state;
    const removal = options.removal ?? "foreign";
    const result: TierSyncResult = { level, race, plan, added: [], removed: [], suspect: false };

    if (!hasRaceLadder(race)) return { ...result, skipped: "no-ladder" };

    result.suspect = removal === "all" && u.xp <= 0;
    const toRemove =
      removal === "none" || result.suspect
        ? []
        : removal === "all"
          ? [...plan.foreign, ...plan.above]
          : plan.foreign;
    if (toRemove.length) {
      await member.roles
        .remove(toRemove, "Alignement des paliers — retrait des paliers non dus")
        .then(() => result.removed.push(...toRemove))
        .catch((err) => logger.warn({ err, race }, "race level role removal failed"));
    }

    const me = member.guild.members.me;
    for (const roleId of plan.add) {
      const role =
        member.guild.roles.cache.get(roleId) ??
        (await member.guild.roles.fetch(roleId).catch(() => null));
      if (!role) continue;
      if (me && role.position >= me.roles.highest.position) continue;
      await member.roles
        .add(roleId, `Paliers ${race}`)
        .then(() => result.added.push(roleId))
        .catch((err) => logger.warn({ err, roleId }, "race level role add failed"));
    }

    await this.backend
      .rpc("xp.updateLevelRoleState", {
        userId: member.id,
        lastLevelReached: level,
        currentLevelRoleId: plan.entitled.at(-1) ?? null,
      })
      .catch(() => null);
    return result;
  }

  async reconcileAllRaceLevelRoles(
    guild: Guild,
    options: { strip?: boolean } = {},
  ): Promise<TierReconcileStats> {
    const members = [...guild.members.cache.values()].filter((m) => !m.user.bot);
    const stats: TierReconcileStats = {
      scanned: 0,
      synced: 0,
      failed: 0,
      excessMembers: 0,
      excessRoles: 0,
      removedRoles: 0,
      mode: "report",
      sample: [],
    };

    let withRow = 0;
    for (const member of members) {
      try {
        const state = await this.tierState(member);
        if (!state) continue;
        withRow++;
        const { above, foreign } = state.plan;
        if (above.length + foreign.length === 0) continue;
        stats.excessMembers++;
        stats.excessRoles += above.length + foreign.length;
        if (stats.sample.length < 10) stats.sample.push({ userId: member.id, above, foreign });
      } catch (err) {
        logger.warn({ err, memberId: member.id }, "race level role audit failed");
      }
    }

    if (options.strip) {
      if (stats.excessMembers > MAX_STRIP_SHARE * Math.max(1, withRow)) stats.aborted = "share";
      else stats.mode = "apply";
    }

    for (const member of members) {
      stats.scanned++;
      try {
        const res = await this.syncRaceLevelRoles(member, undefined, {
          removal: stats.mode === "apply" ? "all" : "none",
        });
        stats.synced++;
        stats.removedRoles += res?.removed.length ?? 0;
      } catch (err) {
        stats.failed++;
        logger.warn({ err, memberId: member.id }, "race level role reconcile failed");
      }
    }

    return stats;
  }
}
