import { injectable, inject } from "tsyringe";
import { NotBot } from "@aphrody/shenron-discord-kit";
import { Bot, Discord, Guard, On, type ArgsOf } from "discordx";
import { LevelService } from "~/services/LevelService";
import { EconomyService } from "~/services/EconomyService";
import { AchievementService } from "~/services/AchievementService";
import { BackendClient } from "~/lib/backend-client";
import { DISCORD_INVITE_REGEX, ZENI_DAILY_QUEST } from "~/lib/constants";
import { env } from "~/lib/env";
import { levelFromXp, randomInt } from "~/lib/xp";
import { DEFAULT_LEVEL_RACE, memberRaceId, tierEntitlement } from "~/lib/race-levels";
import { applyZeniRace, hasRegen, regenTuning } from "@aphrody/shenron-config/races";
import { resolveLevelChannel } from "~/lib/announce";
import { boosterXpMultiplier } from "~/lib/booster";
import {
  bestRoleMultiplier,
  loadMessageXpConfig,
  loadXpBoostConfig,
  messageBoost,
} from "~/lib/xp-boosts";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { ModerationService } from "~/services/ModerationService";
import { SettingsService } from "~/services/SettingsService";
import { RewardsProgressionService } from "~/services/RewardsProgressionService";
import { FusionSynergyService } from "~/services/FusionSynergyService";
import { CommunityEventsService } from "~/services/CommunityEventsService";
import { RaceWarService } from "~/services/RaceWarService";
import type { RaceId } from "@aphrody/shenron-config/races";
import { resolveDailyClaim } from "~/lib/daily-rewards";
import { buildBundledActivityV2, buildCapsuleDropV2 } from "~/lib/notifications-v2";
import { RARITY_META } from "~/lib/achievements-catalog";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { logger } from "~/lib/logger";
import { achievementName } from "~/lib/achievement-names";
import { tn } from "~/lib/i18n";

@Discord()
@Bot("shenron")
@injectable()
export class MessageXPEvent {
  constructor(
    @inject(LevelService) private levels: LevelService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(BackendClient) private backend: BackendClient,
    @inject(ModerationService) private mod: ModerationService,
    @inject(AchievementService) private achievements: AchievementService,
    @inject(MessageTemplateService) private msg: MessageTemplateService,
    @inject(SettingsService) private settings: SettingsService,
    @inject(RewardsProgressionService) private rewards: RewardsProgressionService,
    @inject(FusionSynergyService) private fusionSynergy: FusionSynergyService,
    @inject(CommunityEventsService) private communityEvents?: CommunityEventsService,
    @inject(RaceWarService) private raceWar?: RaceWarService,
  ) {}

  @On({ event: "messageCreate" })
  @Guard(NotBot)
  async onMessage([message]: ArgsOf<"messageCreate">) {
    // System messages (join, boost, pin...): their author wrote nothing.
    if (!message.inGuild() || message.system) return;
    if (message.guildId && message.guildId !== env.GUILD_ID) return;
    const userId = message.author.id;

    // Anti-lien Discord externe — configurable via anti_invite.* (enabled / action / whitelist_url).
    const match = message.content.match(DISCORD_INVITE_REGEX);
    if (match && (await this.settings.getBool("anti_invite.enabled", true))) {
      const url = match[0].toLowerCase();
      const ownTail =
        env.SERVER_INVITE_URL?.replace(/^https?:\/\//, "")
          .toLowerCase()
          .split("/")
          .pop() ?? "";
      // Whitelist additionnelle. Le placeholder "discord.gg/" (défaut historique)
      // matcherait toutes les invites → on ne l'applique que s'il porte un
      // segment de chemin spécifique (ex: discord.gg/dragonball).
      const wl = (await this.settings.getString("anti_invite.whitelist_url", ""))
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "");
      const wlSpecific = wl !== "" && wl !== "discord.gg/" && /\/[^/]+/.test(wl);
      const isOwn = (ownTail !== "" && url.includes(ownTail)) || (wlSpecific && url.includes(wl));
      if (!isOwn && message.member && !message.member.permissions.has("ModerateMembers")) {
        await message.delete().catch(() => {});
        const action = (await this.settings.getString("anti_invite.action", "jail")).toLowerCase();
        try {
          if (action === "warn") {
            await this.mod.addWarn(userId, message.client.user!.id, "Lien Discord externe détecté");
          } else if (action === "delete") {
            // message déjà supprimé — aucune sanction supplémentaire
          } else {
            // "jail" (défaut, comportement historique) — couvre aussi toute valeur inconnue
            await this.mod.jail(
              message.member,
              message.client.user!.id,
              "Lien Discord externe détecté",
              24 * 3600_000,
            );
            await this.msg.publish(
              "anti_link_jail",
              { user: `<@${userId}>`, url: match[0] },
              message.client,
            );
          }
        } catch (err) {
          logger.warn({ err, action }, "anti-link action failed");
        }
        return;
      }
    }

    // XP + daily quest. A write failure (missing column, locked database) is logged with its
    // context then rethrown: the 2026-10-12 incident left the `users` table empty for ten days
    // because nobody saw these failures.
    let user: Awaited<ReturnType<LevelService["getUser"]>>;
    try {
      user = await this.levels.getUser(userId);
    } catch (err) {
      logger.error({ err, userId, op: "message-xp:getUser" }, "message XP: user row unavailable");
      throw err;
    }
    if (!user) return;
    const now = Date.now();

    const toMs = (v: Date | string | number | null | undefined): number => {
      if (!v) return 0;
      if (v instanceof Date) return v.getTime();
      if (typeof v === "number") return v;
      const n = Date.parse(v);
      return Number.isFinite(n) ? n : 0;
    };

    const today = new Date(now).setHours(0, 0, 0, 0);
    const lastQuest = toMs(user.lastDailyQuestAt);
    const avatarUrl = message.author.displayAvatarURL({ extension: "png", size: 128 });
    const bundleEnabled = await this.settings.getBool("notif.bundle_same_message", true);
    const bundledSections: Array<{ heading: string; detail: string }> = [];
    const lang = await this.msg.lang();

    let activeStreak = user.dailyStreak ?? 0;
    if (lastQuest < today) {
      const ownSenzu = await this.rewards.getSenzuCount(userId);
      const baseDaily = await this.settings.getInt("zeni.daily_quest", ZENI_DAILY_QUEST);
      const dryRun = resolveDailyClaim({
        lastClaimMs: lastQuest,
        nowMs: now,
        previousStreak: activeStreak,
        senzuAvailable: ownSenzu,
        baseDailyZeni: baseDaily,
      });
      // If streak would reset and user has 0 Senzu, check if Fusion partner can rescue automatically
      let rescuedByPartner: string | null = null;
      let claimRes = dryRun;
      if (ownSenzu === 0 && activeStreak > 0 && dryRun.newStreak === 1 && lastQuest > 0) {
        const probeWithSenzu = resolveDailyClaim({
          lastClaimMs: lastQuest,
          nowMs: now,
          previousStreak: activeStreak,
          senzuAvailable: 1,
          baseDailyZeni: baseDaily,
        });
        if (probeWithSenzu.senzuUsed) {
          const rescue = await this.fusionSynergy
            .rescueDailyStreakWithPartnerSenzu(userId, message.client)
            .catch(() => ({ rescued: false as const }));
          if (rescue.rescued) {
            rescuedByPartner = rescue.partnerId ?? null;
            claimRes = probeWithSenzu;
          }
        }
      }

      if (
        await this.claim(userId, "lastDailyQuestAt", today, now, {
          dailyStreak: claimRes.newStreak,
        })
      ) {
        activeStreak = claimRes.newStreak;
        if (claimRes.senzuUsed && !rescuedByPartner) await this.rewards.addSenzu(userId, -1);
        if (claimRes.senzuAwarded > 0) await this.rewards.addSenzu(userId, claimRes.senzuAwarded);

        const dailyZeni = applyZeniRace(user.race, claimRes.totalBaseZeni);
        await this.eco.addZeni(userId, dailyZeni, { source: "daily", applyRace: false });
        await this.rewards.incrementQuest(userId, "daily_claim", 1, now).catch(() => {});
        await this.fusionSynergy
          .recordDailyClaimForDuo(userId, dailyZeni, message.client)
          .catch(() => {});
        await this.backend.moderation
          .logAction({
            type: "ZENI_DAILY",
            userId,
            details: { amount: dailyZeni, streak: claimRes.newStreak, cycleDay: claimRes.cycleDay },
          })
          .catch(() => null);

        const senzuNote = rescuedByPartner
          ? ` · 🌿 *Senzu de ton partenaire <@${rescuedByPartner}> utilisé (série sauvée !)*`
          : claimRes.senzuUsed
            ? " · 🌿 *Senzu utilisé (série sauvée !)*"
            : claimRes.senzuAwarded > 0
              ? ` · 🌿 **+${claimRes.senzuAwarded} Senzu**`
              : "";
        if (bundleEnabled) {
          bundledSections.push({
            heading: `🎁 Quotidien Jour ${claimRes.cycleDay}/7 (×${claimRes.cycleMultiplier})`,
            detail: `<@${userId}> gagne **${formatZeni(dailyZeni, "fr")}** · 🔥 Série : **${tn(lang, "plural.days", claimRes.newStreak)}**${senzuNote}`,
          });
        } else {
          await this.msg.publish(
            "daily_quest",
            {
              user: `<@${userId}>`,
              userId,
              avatarUrl,
              zeni: dailyZeni,
              streak: claimRes.newStreak,
              streakDays: tn(lang, "plural.days", claimRes.newStreak),
            },
            message.client,
          );
        }

        if (claimRes.milestone) {
          await this.msg.publish(
            "streak_milestone",
            {
              user: `<@${userId}>`,
              userId,
              avatarUrl,
              streak: claimRes.newStreak,
              label: claimRes.milestone.label,
              zeni: formatZeni(claimRes.milestone.bonusZeni, "fr"),
              senzu: claimRes.milestone.senzuBonus,
            },
            message.client,
          );
        }
      }
    }

    // Succès regex (secrets) + succès d'activité automatiques avec récompenses Zénis
    const grantedRegex = await this.achievements.checkMessage(userId, message.content);
    const nextMsgCount = (user.messageCount ?? 0) + 1;
    const activityGranted = await this.rewards
      .evaluateAndGrantActivity(userId, {
        messageCount: nextMsgCount,
        voiceMinutes: Math.round(
          ((user as { voiceSeconds?: number; voiceTime?: number }).voiceSeconds ??
            (user as { voiceTime?: number }).voiceTime ??
            0) / 60,
        ),
        level: levelFromXp(user.xp),
        dailyStreak: activeStreak,
        zeni: user.zeni ?? 0,
        booster: message.member?.premiumSince ? 1 : 0,
      })
      .catch(() => []);

    for (const unlock of activityGranted) {
      const r = RARITY_META[unlock.rarity];
      const name = unlock.def?.name ?? achievementName(lang, unlock.code);
      const rewardStr =
        unlock.zeniAwarded > 0 ? ` · **+${formatZeni(unlock.zeniAwarded, "fr")}**` : "";
      if (bundleEnabled) {
        bundledSections.push({
          heading: `🏆 Succès ${r.emoji} ${r.label} débloqué !`,
          detail: `**${name}**${rewardStr} · *Détenu par ${unlock.holderPercent} % des guerriers*`,
        });
      } else {
        await this.msg.publish(
          unlock.code === "FIRST_MESSAGE" ? "first_message" : "achievement_unlocked",
          {
            user: `<@${userId}>`,
            userId,
            avatarUrl,
            userName: message.author.username,
            code: unlock.code,
            name,
            description: `${unlock.def?.description ?? ""}${rewardStr}`,
          },
          message.client,
        );
      }
    }

    for (const code of grantedRegex) {
      const zeniBonus = await this.rewards.rewardForRarity("rare", RARITY_META.rare.defaultZeni);
      if (zeniBonus > 0) await this.eco.addZeni(userId, zeniBonus, { source: "other" });
      const name = achievementName(lang, code);
      if (bundleEnabled) {
        bundledSections.push({
          heading: `🕵️ Succès Secret débloqué !`,
          detail: `**${name}** · **+${formatZeni(zeniBonus, "fr")}**`,
        });
      } else {
        await this.msg.publish(
          "achievement_unlocked",
          {
            user: `<@${userId}>`,
            userId,
            avatarUrl,
            userName: message.author.username,
            code,
            name,
            description: this.achievements.descriptionOf(code) ?? "",
          },
          message.client,
        );
      }
    }

    // Flush bundled notifications as ONE clean V2 card (zero spam)
    if (bundleEnabled && bundledSections.length > 0) {
      const prefs = await this.rewards.getNotifPrefs(userId);
      const mode =
        prefs.achievements === "silent" && prefs.daily === "silent" ? "silent" : prefs.daily;
      if (mode !== "silent") {
        const card = buildBundledActivityV2({
          userId,
          userName: message.author.displayName ?? message.author.username,
          avatarUrl,
          sections: bundledSections,
        });
        if (mode === "dm") {
          await message.author.send(card).catch(() => {});
        } else {
          const target = await this.msg.resolveTarget("daily_quest", message.client);
          if (target?.enabled && target.channel) {
            await target.channel.send(card).catch(() => {});
          }
        }
      }
    }

    await this.rewards.incrementQuest(userId, "messages", 1, now).catch(() => {});
    await this.fusionSynergy
      .recordCoopProgress(userId, "messages", 1, message.client)
      .catch(() => {});
    await this.backend.rpc("xp.incrementMessageCount", { userId }).catch(() => null);

    if (!(await this.settings.getBool("features.message_xp", true))) return;

    const base = await loadMessageXpConfig(this.settings);
    if (!(await this.claim(userId, "lastMessageAt", now - base.cooldownMs + 1, now))) return;
    let gain = randomInt(base.min, base.max);
    let regenBonusXp = 0;

    const regen = regenTuning();
    if (
      hasRegen(user.race) &&
      (await this.claim(userId, "lastRaceRegenAt", now - regen.ms + 1, now))
    ) {
      await this.eco.addZeni(userId, regen.zeni, { source: "regen", applyRace: false });
      await this.backend.moderation
        .logAction({ type: "ZENI_REGEN", userId, details: { amount: regen.zeni } })
        .catch(() => null);
      // Applied AFTER role/race multipliers so daily Namek regen stays a flat +200 XP bonus
      // instead of scaling 200x a high-tier role multiplier (e.g. +800T XP in a single message).
      regenBonusXp = Math.max(0, regen.xp);
    }

    const dropChance = await this.settings.getFloat("zeni.message_chance", 0);
    if (dropChance > 0 && Math.random() < dropChance) {
      const dropMin = await this.settings.getInt("zeni.message_drop_min", 5);
      const dropMax = await this.settings.getInt("zeni.message_drop_max", 25);
      const capsulesEnabled = await this.settings.getBool("notif.capsules_enabled", true);
      if (capsulesEnabled && "send" in message.channel) {
        const poolAmount = Math.max(75, randomInt(dropMin, dropMax) * 3);
        const cap = this.rewards.createCapsule(poolAmount, 3);
        const card = buildCapsuleDropV2({
          dropId: cap.dropId,
          zeniAmount: cap.zeniAmount,
          maxClaimers: cap.maxClaimers,
          claimers: cap.claimers,
        });
        await message.channel.send(card).catch(() => {});
      } else {
        const drop = applyZeniRace(user.race, randomInt(dropMin, dropMax));
        if (drop > 0) {
          await this.eco.addZeni(userId, drop, { source: "drop", applyRace: false });
          await this.backend.moderation
            .logAction({ type: "ZENI_DROP", userId, details: { amount: drop } })
            .catch(() => null);
          await this.msg.publish(
            "zeni_drop",
            { user: `<@${userId}>`, userId, avatarUrl, zeni: drop },
            message.client,
          );
        }
      }
    }

    const member = message.member;
    const roleMultiplier = member
      ? bestRoleMultiplier(
          (roleId) => member.roles.cache.has(roleId),
          await this.settings.getXpBoostRoles(),
          await boosterXpMultiplier(member, this.settings),
          tierEntitlement(levelFromXp(user.xp), memberRaceId(member) ?? DEFAULT_LEVEL_RACE),
        )
      : 1;
    const boost = messageBoost(
      { roleMultiplier, race: user.race, raceBoostUntil: toMs(user.raceBoostUntil), now },
      await loadXpBoostConfig(this.settings),
    );
    const senzuFusion = await this.fusionSynergy
      .getActiveSenzuBoost(userId, now)
      .catch(() => ({ active: false, multiplier: 1, untilMs: null }));
    const serverBoost = this.communityEvents
      ? await this.communityEvents
          .getServerXpBoost(now)
          .catch(() => ({ active: false, multiplier: 1, untilMs: null, label: null }))
      : { active: false, multiplier: 1, untilMs: null, label: null };
    gain =
      Math.floor(gain * boost.total * senzuFusion.multiplier * serverBoost.multiplier) +
      regenBonusXp;

    const res = await this.levels.addXP(userId, gain, { propagateFusion: true, source: "message" });
    if (this.communityEvents) {
      void this.communityEvents.recordWeeklyProgress("messages", 1, userId, now).catch(() => {});
      void this.communityEvents.maybeSpawnDragonBallDrop(message.channel, now).catch(() => {});
    }
    if (this.raceWar && user.race) {
      void this.raceWar.addRacePoints(user.race as RaceId, userId, 2, now).catch(() => {});
    }
    if (res.levelUp) {
      const announce =
        (await resolveLevelChannel(message.client, message.guild ?? undefined)) ??
        ("send" in message.channel ? message.channel : undefined);
      // Fallback : si message.member est null (intent GuildMembers pas encore
      // hydraté, cache miss), fetch côté Discord avant de poser le rôle.
      const leveled =
        member ??
        (message.guild ? await message.guild.members.fetch(userId).catch(() => null) : null);
      if (leveled) {
        await this.levels.handleLevelUp(
          leveled,
          res.newLevel,
          announce,
          res.oldLevel,
          res.levelZeni,
        );
      } else {
        logger.warn(
          { userId, newLevel: res.newLevel },
          "levelUp détecté mais GuildMember introuvable — rôle level non posé",
        );
      }
    }
  }

  private async claim(
    userId: string,
    column: "lastDailyQuestAt" | "lastMessageAt" | "lastRaceRegenAt",
    before: number,
    now: number,
    extra: Record<string, unknown> = {},
  ): Promise<boolean> {
    return this.backend.rpcOr<boolean>(
      "xp.claimWindow",
      { userId, column, beforeMs: before, nowMs: now, extra },
      false,
    );
  }
}
