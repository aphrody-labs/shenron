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
    if (lastQuest < today) {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayDelta = today - yesterday.setHours(0, 0, 0, 0);
      const streak = lastQuest >= today - yesterdayDelta ? (user.dailyStreak ?? 0) + 1 : 1;
      if (await this.claim(userId, "lastDailyQuestAt", today, now, { dailyStreak: streak })) {
        const dailyZeni = applyZeniRace(
          user.race,
          await this.settings.getInt("zeni.daily_quest", ZENI_DAILY_QUEST),
        );
        await this.eco.addZeni(userId, dailyZeni, { source: "daily", applyRace: false });
        await this.backend.moderation
          .logAction({ type: "ZENI_DAILY", userId, details: { amount: dailyZeni } })
          .catch(() => null);
        const lang = await this.msg.lang();
        await this.msg.publish(
          "daily_quest",
          {
            user: `<@${userId}>`,
            zeni: dailyZeni,
            streak,
            streakDays: tn(lang, "plural.days", streak),
          },
          message.client,
        );
      }
    }

    // Succès — résolution lazy via le template service (gère canal + texte).
    // Le premier message n'est annoncé qu'à l'attribution effective du succès :
    // deux messages simultanés ne l'annoncent plus deux fois.
    const granted = await this.achievements.checkMessage(userId, message.content);
    // Members read the localized name of an achievement, never its technical code.
    const lang = await this.msg.lang();
    if (user.messageCount === 0 && (await this.eco.grantAchievement(userId, "FIRST_MESSAGE"))) {
      await this.msg.publish(
        "first_message",
        {
          user: `<@${userId}>`,
          userName: message.author.username,
          name: achievementName(lang, "FIRST_MESSAGE"),
        },
        message.client,
      );
    }
    for (const code of granted) {
      await this.msg.publish(
        "achievement_unlocked",
        {
          user: `<@${userId}>`,
          userName: message.author.username,
          code,
          name: achievementName(lang, code),
          description: this.achievements.descriptionOf(code) ?? "",
        },
        message.client,
      );
    }
    await this.backend.rpc("xp.incrementMessageCount", { userId }).catch(() => null);

    if (!(await this.settings.getBool("features.message_xp", true))) return;

    const base = await loadMessageXpConfig(this.settings);
    if (!(await this.claim(userId, "lastMessageAt", now - base.cooldownMs + 1, now))) return;
    let gain = randomInt(base.min, base.max);

    const regen = regenTuning();
    if (
      hasRegen(user.race) &&
      (await this.claim(userId, "lastRaceRegenAt", now - regen.ms + 1, now))
    ) {
      await this.eco.addZeni(userId, regen.zeni, { source: "regen", applyRace: false });
      await this.backend.moderation
        .logAction({ type: "ZENI_REGEN", userId, details: { amount: regen.zeni } })
        .catch(() => null);
      gain += regen.xp;
    }

    const dropChance = await this.settings.getFloat("zeni.message_chance", 0);
    if (dropChance > 0 && Math.random() < dropChance) {
      const dropMin = await this.settings.getInt("zeni.message_drop_min", 5);
      const dropMax = await this.settings.getInt("zeni.message_drop_max", 25);
      const drop = applyZeniRace(user.race, randomInt(dropMin, dropMax));
      if (drop > 0) {
        await this.eco.addZeni(userId, drop, { source: "drop", applyRace: false });
        await this.backend.moderation
          .logAction({ type: "ZENI_DROP", userId, details: { amount: drop } })
          .catch(() => null);
        await this.msg.publish("zeni_drop", { user: `<@${userId}>`, zeni: drop }, message.client);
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
    gain = Math.floor(gain * boost.total);

    const res = await this.levels.addXP(userId, gain, { propagateFusion: true, source: "message" });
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
