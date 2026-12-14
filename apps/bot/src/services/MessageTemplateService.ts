import { singleton, inject, container } from "tsyringe";
import { PermissionFlagsBits, type Client, type SendableChannels } from "discord.js";
import { Client as DiscordxClient } from "discordx";
import type { MessageTemplate } from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { SettingsService } from "./SettingsService";

export type { MessageTemplate };
import {
  EVENTS,
  defaultTemplateFor,
  findEvent,
  renderTemplate,
  VIRTUAL_CHANNEL_KEYS,
  type EventDef,
} from "~/lib/message-templates";
import { brandedEmbed, EMBED_LIMITS, truncate } from "~/lib/embeds";
import { buildV2Notification } from "~/lib/notifications-v2";
import { logger } from "~/lib/logger";
import { env } from "~/lib/env";
import { tryT, type BotLang } from "~/lib/i18n";

/**
 * Couche centrale pour publier les messages "événementiels" du bot. Tous les
 * call sites (events `MessageXP`, `JoinLeave`, `LevelService.handleLevelUp`,
 * `JailExpiry`, etc.) doivent passer par `publish(event, vars)` au lieu de
 * formater + envoyer eux-mêmes.
 *
 * Lit `message_templates` (cache 30s) + `guild_settings` pour résoudre :
 *   1. Le canal cible (override DB > clé du catalogue > `ANNOUNCE_CHANNEL_ID` env)
 *   2. Le texte rendu (template DB > défaut catalogue)
 *   3. Le flag `enabled` — false → skip silencieux
 *
 * Renvoie le message Discord envoyé, ou null si désactivé / canal introuvable.
 */
@singleton()
export class MessageTemplateService {
  private templateCache = new Map<string, MessageTemplate | null>();
  private cacheTs = 0;
  private TTL = 30_000;

  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  private async refresh(): Promise<void> {
    const templates = await this.backend.rpcOr<MessageTemplate[]>("messageTemplates.list", {}, []);
    this.templateCache.clear();
    for (const t of templates) this.templateCache.set(t.event, t);
    this.cacheTs = Date.now();
  }

  private async ensureFresh(): Promise<void> {
    if (Date.now() - this.cacheTs > this.TTL) await this.refresh();
  }

  /** Language of the public announcements (`bot.language` setting, French by default). */
  async lang(): Promise<BotLang> {
    return this.settings.getLanguage();
  }

  /** Force le reload du cache (appelé par l'API après un upsert). */
  async invalidate(): Promise<void> {
    this.cacheTs = 0;
  }

  async resolveChannel(channelKey: string, client: Client): Promise<SendableChannels | null> {
    // Clés virtuelles (DM, canal d'invocation, canal du ticket) → le caller
    // fournit son propre canal, on ne tente AUCUNE résolution settings/env.
    if (VIRTUAL_CHANNEL_KEYS.has(channelKey)) return null;
    const id = (await this.settings.getRaw(channelKey)) ?? this.envFallback(channelKey);
    if (!id) return null;
    const guild = client.guilds.cache.get(env.GUILD_ID);
    const hasSendPerms = (ch: unknown): ch is SendableChannels => {
      if (!ch || typeof ch !== "object" || !("send" in ch)) return false;
      if (
        "guild" in ch &&
        ch.guild &&
        "permissionsFor" in ch &&
        typeof ch.permissionsFor === "function"
      ) {
        const me = (ch.guild as { members?: { me?: unknown } }).members?.me;
        if (me) {
          const perms = (
            ch.permissionsFor as (m: unknown) => { has: (p: bigint) => boolean } | null
          )(me);
          if (
            perms &&
            (!perms.has(PermissionFlagsBits.ViewChannel) ||
              !perms.has(PermissionFlagsBits.SendMessages))
          ) {
            return false;
          }
        }
      }
      return true;
    };
    const cached = guild?.channels.cache.get(id);
    if (hasSendPerms(cached)) return cached;
    if (!guild && client.guilds.cache.size > 0) return null;
    const fetched = await client.channels.fetch(id).catch(() => null);
    if (hasSendPerms(fetched)) return fetched;
    return null;
  }

  /**
   * Rend un template sans envoi. Utilisé par les call-sites qui composent leur
   * propre embed riche / canal contextuel (DM, canal d'invocation, ticket).
   *
   * Retourne `enabled=false` → le caller DOIT skip l'envoi.
   * Retourne null si l'événement n'existe pas.
   */
  async render(
    event: string,
    vars: Record<string, unknown>,
  ): Promise<{ enabled: boolean; rendered: string; def: EventDef } | null> {
    const def = findEvent(event);
    if (!def) {
      logger.warn({ event }, "render: événement inconnu");
      return null;
    }
    await this.ensureFresh();
    const tmpl = this.templateCache.get(event);
    const enabled = tmpl?.enabled ?? true;
    const lang = await this.lang();
    const rendered = renderTemplate(tmpl?.template ?? defaultTemplateFor(def, lang), vars);
    return { enabled, rendered, def };
  }

  /**
   * Résout l'état d'un événement (canal cible + enabled) pour les callers qui
   * ont besoin d'envoyer un payload custom (embed riche, components, etc.) tout
   * en respectant le toggle `enabled` + l'override `channelKey` du dashboard.
   *
   * Retourne `enabled=false` → le caller DOIT skip l'envoi (pas de fallback).
   * Retourne `channel=null` quand le canal configuré est introuvable.
   */
  async resolveTarget(
    event: string,
    client: Client,
  ): Promise<{ enabled: boolean; channel: SendableChannels | null; def: EventDef } | null> {
    const def = findEvent(event);
    if (!def) {
      logger.warn({ event }, "resolveTarget: événement inconnu");
      return null;
    }
    await this.ensureFresh();
    const tmpl = this.templateCache.get(event);
    const enabled = tmpl?.enabled ?? true;
    if (!enabled) return { enabled: false, channel: null, def };
    const channelKey = tmpl?.channelKey ?? def.defaultChannelKey;
    const channel = await this.resolveChannel(channelKey, client);
    return { enabled: true, channel, def };
  }

  /**
   * Publie un message évenementiel. Retourne null si désactivé ou canal absent.
   *
   * @param event  clé du catalogue (ex: "level_up")
   * @param vars   variables à substituer dans le template
   * @param client client Discord (peut être omis → resolve via DI)
   */
  async publish(
    event: string,
    vars: Record<string, unknown>,
    client?: Client,
  ): Promise<unknown | null> {
    const def = findEvent(event);
    if (!def) {
      logger.warn({ event }, "publish: événement inconnu");
      return null;
    }
    await this.ensureFresh();
    const tmpl = this.templateCache.get(event);
    if (tmpl?.enabled === false) return null;
    const cli = client ?? container.resolve(DiscordxClient);
    const channelKey = tmpl?.channelKey ?? def.defaultChannelKey;
    const channel = await this.resolveChannel(channelKey, cli);
    if (!channel) {
      logger.debug({ event, channelKey }, "publish: canal introuvable, skip");
      return null;
    }
    const lang = await this.lang();
    const content = renderTemplate(tmpl?.template ?? defaultTemplateFor(def, lang), vars);
    try {
      if (def.embed) {
        const style = (await this.settings.getString("notif.style", "v2")).toLowerCase();
        if (style === "v2") {
          const userId =
            typeof vars.userId === "string"
              ? vars.userId
              : typeof vars.user === "string"
                ? (vars.user.match(/^<@!?(\d+)>$/)?.[1] ?? null)
                : null;
          const avatarUrl = typeof vars.avatarUrl === "string" ? vars.avatarUrl : null;
          const showKi =
            Boolean(userId) &&
            (event === "level_up" ||
              event === "achievement_unlocked" ||
              event === "first_message" ||
              event === "streak_milestone" ||
              event === "server_boost");
          const payload = buildV2Notification({
            event,
            title: this.guessTitle(def, lang),
            body: truncate(content, 3_500),
            avatarUrl,
            userId,
            showKiButton: showKi,
            showProfileButton: Boolean(userId),
            footer: "Sanctuaire Shenron · dragonballfr.com · /notifs pour tes préférences",
          });
          return await channel.send(payload);
        }
        // Fallback classic Embed when admin explicitly selects `notif.style = embed`.
        const userMention = typeof vars.user === "string" ? vars.user : undefined;
        return await channel.send({
          content: userMention,
          embeds: [
            brandedEmbed({
              title: this.guessTitle(def, lang),
              description: content,
              kind: "brand",
            }),
          ],
        });
      }
      return await channel.send({ content: truncate(content, EMBED_LIMITS.content) });
    } catch (err) {
      logger.warn({ err, event, channelId: channel.id }, "publish: send failed");
      return null;
    }
  }

  /** Render preview pour l'API (sans envoi Discord). */
  async preview(
    event: string,
    vars: Record<string, unknown>,
  ): Promise<{
    event: string;
    template: string;
    rendered: string;
    channelKey: string;
    enabled: boolean;
    isOverridden: { template: boolean; channel: boolean };
  }> {
    const def = findEvent(event);
    if (!def) throw new Error(`Événement inconnu : ${event}`);
    await this.ensureFresh();
    const tmpl = this.templateCache.get(event);
    const defaultTemplate = defaultTemplateFor(def, await this.lang());
    const template = tmpl?.template ?? defaultTemplate;
    const channelKey = tmpl?.channelKey ?? def.defaultChannelKey;
    return {
      event,
      template,
      rendered: renderTemplate(template, vars),
      channelKey,
      enabled: tmpl?.enabled ?? true,
      isOverridden: {
        template: tmpl?.template != null && tmpl.template !== defaultTemplate,
        channel: tmpl?.channelKey != null && tmpl.channelKey !== def.defaultChannelKey,
      },
    };
  }

  async list(): Promise<
    Array<
      EventDef & {
        template: string;
        channelKey: string;
        enabled: boolean;
        isCustom: boolean;
      }
    >
  > {
    await this.ensureFresh();
    const lang = await this.lang();
    return EVENTS.map((def) => {
      const tmpl = this.templateCache.get(def.event);
      return Object.assign({}, def, {
        template: tmpl?.template ?? defaultTemplateFor(def, lang),
        channelKey: tmpl?.channelKey ?? def.defaultChannelKey,
        enabled: tmpl?.enabled ?? true,
        isCustom: !!tmpl,
      });
    });
  }

  async upsert(input: {
    event: string;
    template?: string | null;
    channelKey?: string | null;
    enabled?: boolean;
  }): Promise<void> {
    const def = findEvent(input.event);
    if (!def) throw new Error(`Événement inconnu : ${input.event}`);
    const values = {
      event: input.event,
      template: input.template ?? null,
      channelKey: input.channelKey ?? null,
      enabled: input.enabled ?? true,
      updatedAt: new Date(),
    };
    await this.backend.rpc("messageTemplates.upsert", values);
    await this.invalidate();
  }

  async reset(event: string): Promise<void> {
    await this.backend.rpc("messageTemplates.reset", { event });
    await this.invalidate();
  }

  private envFallback(channelKey: string): string | undefined {
    // Mapping des clés `channel.*` vers les env vars existantes pour rétro-compat.
    const map: Record<string, string | undefined> = {
      "channel.announce": env.ANNOUNCE_CHANNEL_ID,
      "channel.achievement": env.ACHIEVEMENT_CHANNEL_ID ?? env.ANNOUNCE_CHANNEL_ID,
      "channel.level": env.LEVEL_CHANNEL_ID ?? env.ANNOUNCE_CHANNEL_ID,
      "channel.welcome": env.LOG_JOIN_LEAVE_CHANNEL_ID,
      "channel.farewell": env.LOG_JOIN_LEAVE_CHANNEL_ID,
      "channel.giveaway": env.ANNOUNCE_CHANNEL_ID,
      "channel.zeni": env.LOG_ECONOMY_CHANNEL_ID ?? env.ANNOUNCE_CHANNEL_ID,
      "channel.mod_notify": env.MOD_NOTIFY_CHANNEL_ID,
      "channel.log_sanction": env.LOG_SANCTION_CHANNEL_ID,
    };
    return map[channelKey];
  }

  /** Embed title of an event in `lang` (`titles.<event>`), else the catalogue description. */
  private guessTitle(def: EventDef, lang: BotLang): string {
    return tryT(lang, `titles.${def.event}`) ?? def.description;
  }
}
