import { singleton, inject } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { env } from "~/lib/env";
import { BOT_REDIS_KEYS, redisDel } from "~/lib/redis";
import {
  XP_MESSAGE_COOLDOWN_MS,
  XP_PER_MESSAGE_MAX,
  XP_PER_MESSAGE_MIN,
  XP_PER_VOICE_TICK,
} from "~/lib/constants";
import {
  RACE_IDS,
  RACES,
  REGEN_XP,
  REGEN_ZENI,
  setRaceTuning,
} from "@aphrody/shenron-config/races";
import { DEFAULT_XP_BOOST_CONFIG as XP_BOOST } from "~/lib/xp-boosts";
import { botLang, type BotLang } from "~/lib/i18n";

/**
 * Settings runtime — table key/value persistée en SQLite.
 *
 * - Source de vérité dynamique : si une key existe → override l'env / les
 *   constantes hardcodées.
 * - Cache mémoire (TTL 30s) pour éviter de hammerer la DB depuis les events
 *   chauds (MessageXP, VoiceXP).
 *
 * **Mono-guild assumed** — le bot est verrouillé sur `env.GUILD_ID` (cf.
 * `lib/env.ts`). La table `guild_settings` n'a pas de colonne `guild_id` à
 * dessein. Si un jour on veut multi-guild, ajouter `guild_id text NOT NULL`
 * + PK composite et filtrer toutes les queries — voir `Pendu.ts` et
 * `Morpion.ts` Maps qui sont déjà global aussi.
 *
 * Toujours documenter une nouvelle key dans `SETTINGS_KEYS` ci-dessous : ça
 * sert de schéma + autocomplete pour /config.
 */

export interface SettingDef {
  key: string;
  type: "int" | "float" | "snowflake" | "string" | "bool";
  description: string;
  default?: number | string | boolean;
  min?: number;
  max?: number;
  /**
   * Catégorie d'organisation pour le dashboard. Utilisée pour grouper les
   * settings dans l'UI. Sans impact runtime.
   */
  category?:
    | "xp"
    | "economy"
    | "channels"
    | "roles"
    | "moderation"
    | "features"
    | "anti_invite"
    | "tickets"
    | "gifs"
    | "advanced";
  /** Si true, le rendu se fera comme un input vocal channel (type=2) au lieu de text. */
  channelType?: "text" | "voice" | "category" | "any";
  /**
   * Si true, `key` est un préfixe et toutes les sous-clés (`<prefix><suffix>`)
   * sont valides — utile pour des collections dynamiques où l'on ne connaît
   * pas les ids à l'avance (ex: `xp.boost.role.<roleId>`).
   */
  prefix?: boolean;
}

export const XP_BOOST_ROLE_PREFIX = "xp.boost.role.";

/** Periodic SQLite -> PostgreSQL replica of the runtime state (`ReplicaSyncService`). */
export const REPLICA_SYNC_ENABLED = "replica.sync.enabled";
export const REPLICA_SYNC_INTERVAL_MINUTES = "replica.sync.interval_minutes";
export const REPLICA_SYNC_JOURNALS = "replica.sync.journals";
export const REPLICA_SYNC_SOURCE_ID = "replica.sync.source_id";
export const REPLICA_SYNC_DEFAULT_INTERVAL_MINUTES = 15;
/** Identity of the database the journals were copied under on 2026-10-23: keeps their PostgreSQL ids. */
export const REPLICA_SYNC_DEFAULT_SOURCE_ID = "dbfr-bot-20261023";
export const REPLICA_SYNC_SOURCE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{5,80}$/;

/** Types de ticket — cf. `TicketService`/`Ticket.ts` (garder synchro avec l'enum `db/schema.ts#tickets.kind`). */
export const TICKET_KINDS = ["report", "achat", "shop", "abus", "staff"] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];
/** Libellés affichés (panel, salon, notifications) : jamais la valeur brute du type. */
export const TICKET_KIND_LABELS: Record<TicketKind, string> = {
  report: "Signalement",
  achat: "Achat",
  shop: "Shop",
  abus: "Abus de perm",
  staff: "Candidature staff",
};
/** Préfixe des rôles ayant accès à un type de ticket : `tickets.access.<kind>.<roleId>` = "1". */
export const TICKET_ACCESS_PREFIX = "tickets.access.";

export const SETTINGS_KEYS: SettingDef[] = [
  // ── XP / niveaux ───────────────────────────────────────────────
  {
    key: "xp.message.min",
    type: "int",
    category: "xp",
    description: "XP min par message",
    default: XP_PER_MESSAGE_MIN,
    min: 0,
    // Relevé le 2026-09-12 : l'économie d'XP du serveur a été recalibrée le
    // 07/09 (courbe de niveaux jusqu'à 6 × 10¹⁷) ; 1 000 rendait invalides les
    // valeurs choisies par l'admin.
    max: 20_000,
  },
  {
    key: "xp.message.max",
    type: "int",
    category: "xp",
    description: "XP max par message",
    default: XP_PER_MESSAGE_MAX,
    min: 0,
    max: 20_000,
  },
  {
    key: "xp.message.cooldown_ms",
    type: "int",
    category: "xp",
    description: "Délai minimal entre deux gains d'XP par message (ms)",
    default: XP_MESSAGE_COOLDOWN_MS,
    min: 0,
  },
  {
    key: "xp.voice.per_minute",
    type: "int",
    category: "xp",
    description: "XP gagnée par minute en vocal, avant multiplicateurs",
    default: XP_PER_VOICE_TICK,
    min: 0,
    max: 10_000,
  },
  {
    key: "xp.voice.min_members",
    type: "int",
    category: "xp",
    description:
      "Membres qui gagnent requis dans un salon pour que le vocal rapporte. 1 = on gagne seul, 2 = pas de gain seul.",
    default: XP_BOOST.voice.minMembers,
    min: 1,
    max: 10,
  },
  {
    key: "xp.voice.muted_ratio",
    type: "float",
    category: "xp",
    description: "Part du gain vocal micro coupé (1 = gain entier, 0 = rien).",
    default: XP_BOOST.voice.mutedRatio,
    min: 0,
    max: 1,
  },
  {
    key: "xp.voice.deafened_ratio",
    type: "float",
    category: "xp",
    description:
      "Part du gain vocal casque coupé (1 = gain entier, 0 = rien). Ignorée en sleepcall.",
    default: XP_BOOST.voice.deafenedRatio,
    min: 0,
    max: 1,
  },
  {
    key: "xp.voice.group.bonus_per_member",
    type: "float",
    category: "xp",
    description:
      "Vocal à plusieurs : bonus par membre au-delà du premier (0,1 = +10 % par membre).",
    default: XP_BOOST.group.bonusPerMember,
    min: 0,
    max: 1,
  },
  {
    key: "xp.voice.group.max_multiplier",
    type: "float",
    category: "xp",
    description: "Vocal à plusieurs : multiplicateur maximal du bonus de groupe.",
    default: XP_BOOST.group.maxMultiplier,
    min: 1,
    max: 10,
  },
  {
    key: "xp.night.enabled",
    type: "bool",
    category: "xp",
    description: "Boost d'XP de nuit (écrit et vocal) pendant la plage horaire définie.",
    default: XP_BOOST.night.enabled,
  },
  {
    key: "xp.night.start_hour",
    type: "int",
    category: "xp",
    description: "Heure locale de début de la nuit (0 = minuit).",
    default: XP_BOOST.night.startHour,
    min: 0,
    max: 23,
  },
  {
    key: "xp.night.end_hour",
    type: "int",
    category: "xp",
    description: "Heure locale de fin de la nuit (exclue). La plage peut passer minuit (22 → 7).",
    default: XP_BOOST.night.endHour,
    min: 0,
    max: 23,
  },
  {
    key: "xp.night.timezone",
    type: "string",
    category: "xp",
    description: "Fuseau horaire IANA des heures de nuit.",
    default: XP_BOOST.night.timezone,
  },
  {
    key: "xp.night.voice_multiplier",
    type: "float",
    category: "xp",
    description: "Multiplicateur d'XP vocale la nuit, hors sleepcall.",
    default: XP_BOOST.night.voiceMultiplier,
    min: 0,
    max: 10,
  },
  {
    key: "xp.night.message_multiplier",
    type: "float",
    category: "xp",
    description: "Multiplicateur d'XP par message la nuit.",
    default: XP_BOOST.night.messageMultiplier,
    min: 0,
    max: 10,
  },
  {
    key: "xp.sleepcall.enabled",
    type: "bool",
    category: "xp",
    description:
      "Sleepcall : la nuit, un vocal à plusieurs gagne un boost, micro et casque coupés compris.",
    default: XP_BOOST.sleepcall.enabled,
  },
  {
    key: "xp.sleepcall.min_members",
    type: "int",
    category: "xp",
    description: "Membres présents requis pour qu'un vocal de nuit devienne un sleepcall.",
    default: XP_BOOST.sleepcall.minMembers,
    min: 2,
    max: 10,
  },
  {
    key: "xp.sleepcall.multiplier",
    type: "float",
    category: "xp",
    description: "Multiplicateur d'XP vocale en sleepcall (remplace le boost de nuit).",
    default: XP_BOOST.sleepcall.multiplier,
    min: 0,
    max: 10,
  },
  {
    key: "xp.sleepcall.announce",
    type: "bool",
    category: "xp",
    description:
      "Annoncer le début et le bilan des sleepcalls (templates sleepcall_start et sleepcall_end).",
    default: XP_BOOST.sleepcall.announce,
  },
  {
    key: "xp.zenkai.multiplier",
    type: "float",
    category: "xp",
    description: "Multiplicateur Zenkai des Saiyans après un palier.",
    default: XP_BOOST.zenkai.multiplier,
    min: 1,
    max: 10,
  },
  {
    key: "xp.zenkai.minutes",
    type: "int",
    category: "xp",
    description: "Durée du Zenkai après un palier (minutes).",
    default: XP_BOOST.zenkai.minutes,
    min: 0,
    max: 1440,
  },
  ...RACE_IDS.flatMap((id): SettingDef[] => [
    {
      key: `xp.race.${id}.message`,
      type: "float",
      category: "xp",
      description: `Multiplicateur d'XP par message de la race ${RACES[id].name}.`,
      default: XP_BOOST.race[id].message,
      min: 0,
      max: 10,
    },
    {
      key: `xp.race.${id}.voice`,
      type: "float",
      category: "xp",
      description: `Multiplicateur d'XP vocale de la race ${RACES[id].name}.`,
      default: XP_BOOST.race[id].voice,
      min: 0,
      max: 10,
    },
  ]),
  {
    key: "xp.multiplier.max",
    type: "float",
    category: "xp",
    description: "Plafond du multiplicateur cumulé (rôle × race × groupe × nuit ou sleepcall).",
    default: XP_BOOST.maxMultiplier,
    min: 1,
  },
  {
    key: "xp.sleepcall.grace_minutes",
    type: "int",
    category: "xp",
    description:
      "Creux toléré (minutes) avant de clore un sleepcall qui ne remplit plus les conditions pendant la nuit.",
    default: XP_BOOST.sleepcall.graceMinutes,
    min: 0,
    max: 120,
  },
  {
    key: "xp.sleepcall.summary_min_minutes",
    type: "int",
    category: "xp",
    description:
      "Durée minimale (minutes) d'un sleepcall pour publier son bilan et le journaliser.",
    default: XP_BOOST.sleepcall.summaryMinMinutes,
    min: 0,
    max: 720,
  },

  // ── Races : zénis et régén ─────────────────────────────────────
  ...RACE_IDS.flatMap((id): SettingDef[] => [
    {
      key: `race.${id}.zeni`,
      type: "float",
      category: "economy",
      description: `Multiplicateur de tous les gains de zénis de la race ${RACES[id].name}.`,
      default: RACES[id].zeni,
      min: 0,
      max: 10,
    },
    {
      key: `race.${id}.game_zeni`,
      type: "float",
      category: "economy",
      description: `Multiplicateur supplémentaire des zénis de mini-jeux de la race ${RACES[id].name}.`,
      default: RACES[id].gameZeni,
      min: 0,
      max: 10,
    },
  ]),
  {
    key: "race.regen.xp",
    type: "int",
    category: "economy",
    description: "Régén passive (Namek) : XP offerte à la première activité de la période.",
    default: REGEN_XP,
    min: 0,
    max: 1_000_000,
  },
  {
    key: "race.regen.zeni",
    type: "int",
    category: "economy",
    description: "Régén passive (Namek) : zénis offerts à la première activité de la période.",
    default: REGEN_ZENI,
    min: 0,
    max: 1_000_000,
  },
  {
    key: "race.regen.hours",
    type: "float",
    category: "economy",
    description: "Régén passive (Namek) : intervalle en heures entre deux régénérations.",
    default: 24,
    min: 1,
    max: 168,
  },

  // ── Anti-triche zénis ──────────────────────────────────────────
  {
    key: "anticheat.zeni.max_single",
    type: "int",
    category: "economy",
    description:
      "Anti-triche : gain unitaire de zénis (hors admin) qui lève un signalement SPIKE et gèle.",
    default: 25_000,
    min: 1,
  },
  {
    key: "anticheat.zeni.max_hourly",
    type: "int",
    category: "economy",
    description:
      "Anti-triche : somme des gains de zénis sur 1 h au-delà de laquelle un signalement est levé.",
    default: 80_000,
    min: 1,
  },
  {
    key: "anticheat.zeni.max_daily",
    type: "int",
    category: "economy",
    description:
      "Anti-triche : somme des gains de zénis sur 24 h au-delà de laquelle un signalement est levé.",
    default: 250_000,
    min: 1,
  },
  {
    key: "anticheat.zeni.max_events_hour",
    type: "int",
    category: "economy",
    description: "Anti-triche : nombre de gains de zénis en 1 h qui lève un signalement VELOCITY.",
    default: 40,
    min: 1,
  },
  {
    key: "anticheat.zeni.max_game_hour",
    type: "int",
    category: "economy",
    description: "Anti-triche : gains de mini-jeux en 1 h qui lèvent un signalement GAME_BURST.",
    default: 25,
    min: 1,
  },
  {
    key: "anticheat.zeni.level_ratio",
    type: "int",
    category: "economy",
    description:
      "Anti-triche : solde plausible par niveau ((niveau + 1) × ratio) avant signalement RATIO.",
    default: 75_000,
    min: 1,
  },
  {
    key: "anticheat.zeni.auto_freeze_high",
    type: "bool",
    category: "economy",
    description: "Anti-triche : geler automatiquement les gains sur un signalement grave.",
    default: true,
  },
  {
    key: "features.level_role_sync",
    type: "bool",
    category: "features",
    description: "Réconciliation périodique des rôles de palier par race sur toute la guilde.",
    default: true,
  },
  {
    key: "level_role_sync.strip",
    type: "bool",
    category: "features",
    description:
      "Autorise la réconciliation à RETIRER les rôles de palier en trop (au-dessus du niveau ou d'une autre race). Désactivé : elle les constate seulement.",
    default: false,
  },
  {
    key: "game.pfc.duel_timeout_ms",
    type: "int",
    category: "features",
    description: "Pierre-feuille-ciseaux : délai (ms) avant expiration d'un duel sans réponse.",
    default: 10 * 60_000,
    min: 10_000,
    max: 24 * 60 * 60_000,
  },
  {
    key: "anticheat.xp.max_single",
    type: "int",
    category: "xp",
    description:
      "Ancien plafond d'XP unitaire : ne fait plus que resserrer le plafond dérivé de la configuration (0 = dérivé).",
    default: 0,
    min: 0,
  },
  {
    key: "xp.gain.max_single",
    type: "int",
    category: "xp",
    description:
      "Plafond d'un gain d'XP unitaire (hors admin). Au-delà : gain écrêté et XP_SPIKE (gel si > 10 ×). 0 = dérivé de la configuration (message, vocal, plafond de multiplicateur) ; ne peut que resserrer.",
    default: 0,
    min: 0,
  },
  {
    key: "xp.gain.max_per_minute",
    type: "int",
    category: "xp",
    description:
      "Plafond d'XP reçue par un membre sur 60 s (hors admin). Au-delà : surplus refusé et XP_RATE. 0 = dérivé de la configuration ; ne peut que resserrer.",
    default: 0,
    min: 0,
  },
  {
    key: "xp.fusion.bonus_ratio",
    type: "float",
    category: "xp",
    description: "Ratio XP fusion (partenaire reçoit X% du gain)",
    default: 0.25,
    min: 0,
    max: 1,
  },

  // ── Économie ───────────────────────────────────────────────────
  {
    key: "zeni.daily_quest",
    type: "int",
    category: "economy",
    description: "Récompense quête quotidienne (zeni)",
    default: 50,
    min: 0,
  },
  {
    key: "zeni.per_level",
    type: "int",
    category: "economy",
    description: "Bonus zenis par level-up",
    default: 1000,
    min: 0,
  },
  {
    key: "zeni.message_chance",
    type: "float",
    category: "economy",
    description: "Probabilité de drop zeni par message (0-1)",
    default: 0,
    min: 0,
    max: 1,
  },
  {
    key: "zeni.message_drop_min",
    type: "int",
    category: "economy",
    description: "Drop zeni min sur message",
    default: 5,
    min: 0,
  },
  {
    key: "zeni.message_drop_max",
    type: "int",
    category: "economy",
    description: "Drop zeni max sur message",
    default: 25,
    min: 0,
  },
  {
    key: "zeni.game.win",
    type: "int",
    category: "economy",
    description: "Gain zeni par victoire (Bingo/Morpion/Pendu/Pfc)",
    default: 100,
    min: 0,
  },
  {
    key: "zeni.game.loss_penalty",
    type: "int",
    category: "economy",
    description: "Pénalité zeni par défaite (0 = pas de pénalité)",
    default: 0,
    min: 0,
  },
  {
    key: "zeni.fusion.bonus_ratio",
    type: "float",
    category: "economy",
    description: "Ratio zeni fusion (partenaire reçoit X% du gain)",
    default: 0.1,
    min: 0,
    max: 1,
  },

  // ── Salons (toutes les surfaces) ───────────────────────────────
  {
    key: "channel.announce",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon des annonces",
  },
  {
    key: "chat.blacklist_channels",
    type: "string",
    category: "features",
    default: "",
    description:
      "Salons où les personas ne répondent JAMAIS (chat autonome désactivé). IDs séparés par des virgules. Les salons de type Annonces sont déjà exclus automatiquement.",
  },
  {
    key: "chat.autonomous_enabled",
    type: "bool",
    category: "features",
    default: false,
    description:
      "Réponses IA autonomes des bots sur le serveur (mention / nom / proactif). Désactivé : les personas n'engagent plus de conversation IA (l'indexation et les analytics restent actives). Réactiver ici pour rétablir le chat IA.",
  },
  {
    key: "channel.achievement",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon des accomplissements",
  },
  {
    key: "channel.level",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon des messages de niveau",
  },
  {
    key: "channel.commands",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon où /commandes sont autorisées",
  },
  {
    key: "channel.welcome",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon bienvenue (joinLeave)",
  },
  {
    key: "channel.farewell",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon au revoir",
  },
  {
    key: "channel.giveaway",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon tirages au sort",
  },
  {
    key: "channel.zeni",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon des récompenses zeni (drops, daily quest, gains de jeux)",
  },
  {
    key: "channel.mod_notify",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon notifications modération",
  },
  {
    key: "channel.log_sanction",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs sanctions (warn/mute/ban)",
  },
  {
    key: "channel.log_message",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs messages (edit/delete)",
  },
  {
    key: "channel.log_economy",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs économie (zeni transactions)",
  },
  {
    key: "channel.log_join_leave",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs entrées/sorties",
  },
  {
    key: "channel.log_invites",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description:
      "Logs invitations (qui a invité qui, compteur d'invitations, liens créés/supprimés)",
  },
  {
    key: "channel.log_voice",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description:
      "Logs vocal (connexions, durées, vocaux temporaires, kicks/déplacements/mutes serveur)",
  },
  {
    key: "channel.log_members",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs membres (rôles ajoutés/retirés, pseudos, timeouts, boosts Nitro)",
  },
  {
    key: "channel.log_structure",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs structure serveur (salons, rôles, permissions, émojis, stickers, webhooks)",
  },
  {
    key: "channel.log_level_role",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs attributions rôles level-up",
  },
  {
    key: "channel.log_ticket",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs ouverture/fermeture tickets",
  },
  {
    key: "channel.log_audit",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Logs audit serveur (bans manuels, rôles, salons, etc.)",
  },
  {
    key: "channel.log_games",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon casino : journal des gains, mises et plafonds des mini-jeux",
  },
  {
    key: "channel.log_commands",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon bot : journal des commandes et des entrées utilisateur suspectes",
  },
  {
    key: "logs.commands.all",
    type: "bool",
    category: "channels",
    description:
      "Journaliser TOUTES les commandes dans le salon bot (sinon seulement les entrées suspectes)",
    default: false,
  },
  {
    key: "logs.commands.alert_score",
    type: "int",
    category: "channels",
    description: "Score d'analyse des entrées à partir duquel une commande est signalée",
    default: 4,
    min: 1,
    max: 50,
  },
  {
    key: "economy.inflation.enabled",
    type: "bool",
    category: "economy",
    description: "Indexer les prix de la boutique sur la masse monétaire (inflation)",
    default: false,
  },
  {
    key: "economy.inflation.elasticity",
    type: "float",
    category: "economy",
    description: "Élasticité prix / masse monétaire (0,5 = prix ×1,41 quand la masse double)",
    default: 0.5,
    min: 0,
    max: 1,
  },
  {
    key: "economy.inflation.max_daily_change",
    type: "float",
    category: "economy",
    description: "Variation maximale de l'indice par jour (0,02 = 2 %)",
    default: 0.02,
    min: 0,
    max: 0.2,
  },
  {
    key: "economy.inflation.ceiling",
    type: "float",
    category: "economy",
    description: "Plafond de l'indice. Défaut : inflation canon du Budokai (×2,96)",
    default: 2.96,
    min: 1,
    max: 10,
  },
  {
    key: "economy.inflation.reference_supply",
    type: "int",
    category: "economy",
    description: "Masse monétaire de référence (fixée automatiquement à l'activation)",
    default: 0,
    min: 0,
  },
  {
    key: "economy.ursaf.mode",
    type: "string",
    category: "economy",
    description: "URSAF : off | notice (avis sans prélèvement) | collect (prélèvement)",
    default: "off",
  },
  {
    key: "economy.ursaf.rate_medium",
    type: "float",
    category: "economy",
    description: "URSAF : taux d'imposition des signalements de sévérité moyenne",
    default: 0.25,
    min: 0,
    max: 1,
  },
  {
    key: "economy.ursaf.rate_high",
    type: "float",
    category: "economy",
    description: "URSAF : taux d'imposition des signalements de sévérité haute",
    default: 0.5,
    min: 0,
    max: 1,
  },
  {
    key: "economy.ursaf.rate_critical",
    type: "float",
    category: "economy",
    description: "URSAF : taux d'imposition des signalements critiques",
    default: 0.9,
    min: 0,
    max: 1,
  },
  {
    key: "channel.vocal_tempo_hub",
    type: "snowflake",
    category: "channels",
    channelType: "voice",
    description: "Salon vocal hub (auto-create vocaux temporaires)",
  },

  // ── Rôles ──────────────────────────────────────────────────────
  {
    key: "role.fusion",
    type: "snowflake",
    category: "roles",
    description: "Rôle attribué aux membres fusionnés",
  },
  {
    key: "role.auto_join",
    type: "snowflake",
    category: "roles",
    description: "Rôle auto-attribué à l'arrivée d'un nouveau membre (override AUTO_ROLE_ID)",
  },
  {
    key: "role.booster",
    type: "snowflake",
    category: "roles",
    description: "Rôle 'Héros du peuple' (booster serveur — boost XP auto via xp.boost.boosters)",
  },

  // ── Langue des annonces ────────────────────────────────────────
  {
    key: "bot.language",
    type: "string",
    category: "advanced",
    description:
      "Langue des annonces publiques du bot (niveaux, succès, quêtes, sleepcalls) : fr, en ou ja.",
    default: "fr",
  },

  // ── Vocal éphémère ─────────────────────────────────────────────
  {
    key: "vocal.tempo_empty_delay_ms",
    type: "int",
    category: "advanced",
    description: "Délai (ms) avant suppression d'un vocal éphémère vide",
    default: 60_000,
    min: 5_000,
  },
  {
    key: "vocal.enma_role_id",
    type: "snowflake",
    category: "roles",
    description: "Rôle Jugé par Enma masqué des salons vocaux temporaires",
    default: "1405635615827034194",
  },

  // ── Modération Pro & AutoMod ───────────────────────────────────
  {
    key: "mod.warn_auto_mute_at",
    type: "int",
    category: "moderation",
    description: "Nombre de warns déclenchant un mute automatique (0 = désactivé)",
    default: 3,
    min: 0,
    max: 10,
  },
  {
    key: "logs.ignore_channels",
    type: "string",
    category: "moderation",
    description: "IDs de salons ignorés par les logs messages et vocaux (séparés par des virgules)",
    default: "",
  },
  {
    key: "logs.ignore_roles",
    type: "string",
    category: "moderation",
    description: "IDs de rôles ignorés par les logs messages et vocaux (séparés par des virgules)",
    default: "",
  },
  {
    key: "automod.enabled",
    type: "bool",
    category: "moderation",
    description: "Activer le bouclier AutoMod temps réel (phishing, flood, mentions de masse)",
    default: true,
  },
  {
    key: "automod.antispam_enabled",
    type: "bool",
    category: "moderation",
    description: "Activer la protection anti-flood / messages dupliqués",
    default: true,
  },
  {
    key: "automod.ghostping_enabled",
    type: "bool",
    category: "moderation",
    description: "Activer la détection de ghost-ping sur suppression rapide",
    default: true,
  },
  {
    key: "automod.antiraid_enabled",
    type: "bool",
    category: "moderation",
    description: "Activer les alertes anti-raid sur vague d'arrivées",
    default: true,
  },
  {
    key: "automod.mass_mention_max",
    type: "int",
    category: "moderation",
    description: "Nombre max de mentions dans un seul message avant sanction AutoMod",
    default: 5,
    min: 3,
    max: 25,
  },
  {
    key: "automod.raid_join_threshold",
    type: "int",
    category: "moderation",
    description: "Nombre d'arrivées en 20s déclenchant une alerte anti-raid",
    default: 8,
    min: 4,
    max: 50,
  },
  {
    key: "welcome.card_enabled",
    type: "bool",
    category: "features",
    description: "Envoyer une carte graphique Skia 2× de bienvenue dans le salon welcome",
    default: true,
  },

  // ── Tuning jeux ────────────────────────────────────────────────
  {
    key: "game.bingo.limit_ms",
    type: "int",
    category: "advanced",
    description: "Durée max d'un bingo (ms)",
    default: 60_000,
    min: 10_000,
  },
  {
    key: "game.morpion.ttl_ms",
    type: "int",
    category: "advanced",
    description: "TTL d'une partie de morpion inactive (ms)",
    default: 300_000,
    min: 30_000,
  },
  {
    key: "game.pendu.max_errors",
    type: "int",
    category: "advanced",
    description: "Nb d'erreurs max avant défaite au pendu",
    default: 6,
    min: 3,
    max: 12,
  },
  {
    key: "game.max_stake",
    type: "int",
    category: "advanced",
    description: "Mise max autorisée tous jeux confondus",
    default: 1_000_000,
    min: 1,
    max: 100_000_000,
  },
  {
    key: "game.challenge_timeout_ms",
    type: "int",
    category: "advanced",
    description: "Timeout challenge multijoueur (Pendu/Bingo/PFC duel)",
    default: 300_000,
    min: 60_000,
    max: 1_800_000,
  },
  {
    key: "game.pfc.stake_cleanup_ms",
    type: "int",
    category: "advanced",
    description: "Cleanup auto stake PFC vs-bot inutilisé (ms)",
    default: 300_000,
    min: 60_000,
    max: 600_000,
  },
  {
    key: "game.ticket.close_delay_ms",
    type: "int",
    category: "advanced",
    description: "Délai avant fermeture effective d'un ticket (ms)",
    default: 10_000,
    min: 1_000,
    max: 60_000,
  },
  {
    key: "games.daily_reward_cap",
    type: "int",
    category: "economy",
    description:
      "Victoires récompensées par joueur sur 24 h glissantes (Bingo/Morpion/Pendu). Au-delà, la partie reste jouable sans gain",
    default: 20,
    min: 0,
    max: 1000,
  },
  // Arène Shenron (Activité Discord) : règlement des manches par `api/activity.ts`.
  {
    key: "features.games.arena",
    type: "bool",
    category: "features",
    description:
      "Gains de l'Activité Arène Shenron (interrupteur) : désactivé, les manches sont réglées sans rien verser",
    default: true,
  },
  {
    key: "activity.enabled",
    type: "bool",
    category: "features",
    description:
      "Lancement de l'Activité par /arena. Désactivé tant que l'application n'est pas vérifiée par Discord (réponse « bientôt »)",
    default: false,
  },
  {
    key: "activity.daily_budget",
    type: "int",
    category: "economy",
    description:
      "Zénis de jeux versables par membre sur 24 h glissantes, tous jeux confondus (budget commun, plafond dur 5 000)",
    default: 600,
    min: 0,
    max: 5000,
  },
  {
    key: "activity.min_account_days",
    type: "int",
    category: "economy",
    description: "Âge minimal du compte Discord (jours) pour recevoir les gains de l'Activité",
    default: 7,
    min: 0,
    max: 365,
  },
  {
    key: "activity.min_level",
    type: "int",
    category: "economy",
    description: "Niveau minimal pour recevoir des zénis de l'Activité (l'XP de jeu reste ouverte)",
    default: 2,
    min: 0,
    max: 100,
  },
  {
    key: "games.pair_reward_cap",
    type: "int",
    category: "economy",
    description:
      "Victoires récompensées sur 24 h pour une même paire de joueurs en duel (anti-collusion)",
    default: 3,
    min: 0,
    max: 100,
  },
  {
    key: "games.xp.enabled",
    type: "bool",
    category: "economy",
    description:
      "Les mini-jeux donnent de l'XP (victoire, égalité, podium, participation). Jamais multipliée par les rôles, la race, la nuit ou le Zenkai",
    default: true,
  },
  {
    key: "games.xp.win_ratio",
    type: "float",
    category: "economy",
    description:
      "XP d'une victoire en mini-jeu : part de l'écart entre le palier atteint et le suivant (0,02 = 2 %)",
    default: 0.02,
    min: 0,
    max: 1,
  },
  {
    key: "games.xp.draw_ratio",
    type: "float",
    category: "economy",
    description:
      "XP d'une égalité ou d'un podium en mini-jeu : part de l'écart entre le palier atteint et le suivant",
    default: 0.01,
    min: 0,
    max: 1,
  },
  {
    key: "games.xp.play_ratio",
    type: "float",
    category: "economy",
    description:
      "XP de participation en mini-jeu (défaite, victoire non payée) : part de l'écart entre le palier atteint et le suivant",
    default: 0.004,
    min: 0,
    max: 1,
  },
  {
    key: "games.xp.min",
    type: "int",
    category: "economy",
    description: "XP minimale d'un résultat de mini-jeu, quel que soit l'écart du palier",
    default: 25,
    min: 0,
    max: 1_000_000,
  },
  {
    key: "games.xp.daily_ratio",
    type: "float",
    category: "economy",
    description:
      "Plafond de l'XP de mini-jeux sur 24 h glissantes, en part de l'écart du palier courant (0,1 = 10 %)",
    default: 0.1,
    min: 0,
    max: 1,
  },

  // ── API session ────────────────────────────────────────────────
  {
    key: "api.session_ttl_days",
    type: "int",
    category: "advanced",
    description: "TTL session API admin (jours)",
    default: 7,
    min: 1,
    max: 90,
  },

  // ── Anti-invite / liens ────────────────────────────────────────
  {
    key: "anti_invite.enabled",
    type: "bool",
    category: "anti_invite",
    description: "Activer la détection d'invitations Discord",
    default: true,
  },
  {
    key: "anti_invite.whitelist_url",
    type: "string",
    category: "anti_invite",
    description:
      "Invitation supplémentaire autorisée — doit porter un chemin spécifique (ex: discord.gg/dragonball). L'invite du serveur (SERVER_INVITE_URL) reste toujours autorisée. Vide = pas de whitelist additionnelle.",
    default: "",
  },
  {
    key: "anti_invite.action",
    type: "string",
    category: "anti_invite",
    description: "Action sur invitation détectée (delete | warn | jail)",
    default: "jail",
  },

  // ── Modération ─────────────────────────────────────────────────
  {
    key: "moderation.hierarchy",
    type: "string",
    category: "moderation",
    description:
      'Hiérarchie staff (JSON, niveaux décroissants). Ex: [["adminId"],["modId1","modId2"]]. Un staff ne peut sanctionner qu\'un membre dont les rôles sont **strictement plus bas** dans la hiérarchie. Membres sans rôle staff = niveau 0 (sanctionnables par tous).',
    default: "[]",
  },

  // ── Tickets / Webhook ──────────────────────────────────────────
  {
    key: "webhook.tickets",
    type: "string",
    category: "tickets",
    description: "URL Webhook Discord pour notifier ouverture/fermeture des tickets (transcript)",
  },
  {
    key: "webhook.tickets_username",
    type: "string",
    category: "tickets",
    description: "Nom affiché pour le webhook tickets",
    default: "Shenron · Tickets",
  },
  {
    key: TICKET_ACCESS_PREFIX,
    type: "bool",
    category: "tickets",
    description:
      "Préfixe — accès rôle par type de ticket (ex: tickets.access.report.<roleId> = 1). Donne à ce rôle la visibilité + écriture sur les nouveaux tickets de ce type dès leur création. N'affecte pas les tickets déjà ouverts (bouton dédié dans /tickets).",
    prefix: true,
  },

  // ── GIFs sanctions (URL .gif/.mp4 — embed.image) ───────────────
  { key: "gif.warn", type: "string", category: "gifs", description: "GIF avertissement (warn)" },
  { key: "gif.mute", type: "string", category: "gifs", description: "GIF mute" },
  { key: "gif.unmute", type: "string", category: "gifs", description: "GIF unmute" },
  { key: "gif.kick", type: "string", category: "gifs", description: "GIF kick (ki blast)" },
  { key: "gif.ban", type: "string", category: "gifs", description: "GIF ban (épique)" },
  { key: "gif.unban", type: "string", category: "gifs", description: "GIF unban" },
  { key: "gif.jail", type: "string", category: "gifs", description: "GIF jail (Mafuba)" },
  { key: "gif.unjail", type: "string", category: "gifs", description: "GIF unjail (libération)" },
  {
    key: "gif.purge",
    type: "string",
    category: "gifs",
    description: "GIF purge (Vegeta sacrifice / Final Explosion)",
  },
  { key: "gif.unwarn", type: "string", category: "gifs", description: "GIF unwarn (pardon)" },

  // ── Toggles features ───────────────────────────────────────────
  {
    key: "features.message_xp",
    type: "bool",
    category: "features",
    description: "Gagner XP en envoyant des messages",
    default: true,
  },
  {
    key: "features.voice_xp",
    type: "bool",
    category: "features",
    description: "Gagner XP en vocal",
    default: true,
  },
  {
    key: "features.giveaway",
    type: "bool",
    category: "features",
    description: "Système de tirages au sort",
    default: true,
  },
  {
    key: "features.tickets",
    type: "bool",
    category: "features",
    description: "Système de tickets",
    default: true,
  },
  {
    key: "features.bio_role",
    type: "bool",
    category: "features",
    description: "Auto-rôle sur bio contenant un lien",
    default: true,
  },
  {
    key: "features.fusion",
    type: "bool",
    category: "features",
    description: "Système de fusion DBZ",
    default: true,
  },
  {
    key: "features.wiki",
    type: "bool",
    category: "features",
    description: "Commande /wiki",
    default: true,
  },

  // ── Préfixe : multiplier XP par rôle ────────────────────────────
  {
    key: XP_BOOST_ROLE_PREFIX,
    type: "float",
    category: "xp",
    description:
      "Préfixe — multiplier XP par rôle (ex: xp.boost.role.<roleId> = 1.5). On prend le max parmi les rôles du membre.",
    prefix: true,
  },

  // ── Boost XP boosters serveur (Héros du peuple) ─────────────────
  {
    key: "xp.boost.boosters",
    type: "float",
    category: "xp",
    description:
      "Multiplier XP appliqué automatiquement aux boosters Discord (premiumSince) ou aux porteurs du rôle role.booster. 1 = désactivé.",
    default: 2.0,
    min: 1,
    max: 5,
  },

  // ── Notifications V2, Daily progressif, Quêtes & Succès ──────────
  {
    key: "notif.style",
    type: "string",
    category: "features",
    description: "Style de rendu des notifications du bot : v2 (Components V2) ou embed.",
    default: "v2",
  },
  {
    key: "notif.bundle_same_message",
    type: "bool",
    category: "features",
    description: "Regrouper les notifications déclenchées par un même message en une seule carte.",
    default: true,
  },
  {
    key: "notif.capsules_enabled",
    type: "bool",
    category: "features",
    description: "Transformer les drops de Zénis en Capsules Corp interactives (bouton à cliquer).",
    default: true,
  },
  {
    key: "notif.ki_button_zeni",
    type: "int",
    category: "economy",
    description: "Zénis offerts au destinataire quand un membre clique sur Féliciter (+Ki).",
    default: 25,
    min: 0,
    max: 5_000,
  },
  {
    key: "daily.senzu_monthly_free",
    type: "int",
    category: "economy",
    description: "Haricots Senzu (bouclier de série) offerts chaque mois à chaque membre.",
    default: 1,
    min: 0,
    max: 10,
  },
  {
    key: "quests.daily_bonus_zeni",
    type: "int",
    category: "economy",
    description: "Bonus de Zénis supplémentaire lorsque les 3 quêtes du jour sont complétées.",
    default: 1_500,
    min: 0,
    max: 100_000,
  },
  {
    key: "ach.reward.common",
    type: "int",
    category: "economy",
    description: "Récompense en Zénis pour un succès Commun.",
    default: 250,
    min: 0,
    max: 500_000,
  },
  {
    key: "ach.reward.rare",
    type: "int",
    category: "economy",
    description: "Récompense en Zénis pour un succès Rare.",
    default: 750,
    min: 0,
    max: 500_000,
  },
  {
    key: "ach.reward.epic",
    type: "int",
    category: "economy",
    description: "Récompense en Zénis pour un succès Épique.",
    default: 2_000,
    min: 0,
    max: 500_000,
  },
  {
    key: "ach.reward.legendary",
    type: "int",
    category: "economy",
    description: "Récompense en Zénis pour un succès Légendaire.",
    default: 6_000,
    min: 0,
    max: 500_000,
  },
  {
    key: "ach.reward.divine",
    type: "int",
    category: "economy",
    description: "Récompense en Zénis pour un succès Divin.",
    default: 15_000,
    min: 0,
    max: 1_000_000,
  },
  {
    key: "notif.prefs.",
    type: "string",
    category: "advanced",
    description: "Préfixe — préférences de notifications par membre (JSON).",
    prefix: true,
  },
  {
    key: "senzu.count.",
    type: "int",
    category: "advanced",
    description: "Préfixe — stock de Haricots Senzu par membre.",
    prefix: true,
    min: 0,
  },
  {
    key: "senzu.monthly.",
    type: "string",
    category: "advanced",
    description: "Préfixe — dernier mois de dotation Senzu gratuite par membre.",
    prefix: true,
  },
  {
    key: "quests.state.",
    type: "string",
    category: "advanced",
    description: "Préfixe — progression journalière des quêtes par membre (JSON).",
    prefix: true,
  },
  {
    key: "stats.",
    type: "int",
    category: "advanced",
    description: "Préfixe — compteurs communautaires (capsules, +Ki, quêtes).",
    prefix: true,
    min: 0,
  },
  {
    key: "fusion.synergy.",
    type: "string",
    category: "advanced",
    description: "Préfixe — état de Synergie, Combo Daily et quête coop hebdo par duo de fusion.",
    prefix: true,
  },
  {
    key: "fusion.duo_voice_multiplier",
    type: "float",
    category: "xp",
    description:
      "Multiplicateur XP supplémentaire quand les deux partenaires de fusion sont dans le même vocal.",
    default: 1.25,
    min: 1,
    max: 5,
  },
  {
    key: "fusion.daily_combo_bonus_pct",
    type: "int",
    category: "economy",
    description:
      "Bonus Zénis (%) offert aux deux partenaires lorsqu'ils font leur /daily le même jour.",
    default: 30,
    min: 0,
    max: 300,
  },
  {
    key: "fusion.coop_bonus_zeni",
    type: "int",
    category: "economy",
    description:
      "Récompense Zénis (chacun) pour la quête coopérative hebdomadaire de fusion (0 = défaut par quête).",
    default: 2_500,
    min: 0,
    max: 500_000,
  },
  {
    key: "fusion.senzu_share_enabled",
    type: "bool",
    category: "features",
    description: "Autoriser les partenaires de fusion à se prêter des Haricots Senzu.",
    default: true,
  },
  {
    key: "engage.",
    type: "string",
    category: "advanced",
    description:
      "Préfixe — état persistant des activités communautaires (raids, Dragon Balls, Guerre des Races, Budokai, collection, débats, défis).",
    prefix: true,
  },
  {
    key: "engage.raid.enabled",
    type: "bool",
    category: "features",
    description: "Activer l'apparition automatique des Boss Mondiaux (raids collectifs).",
    default: true,
  },
  {
    key: "engage.raid.channel_id",
    type: "snowflake",
    category: "channels",
    description:
      "Salon d'apparition des Boss Mondiaux et chasses Dragon Balls (défaut: salon annonces/commandes).",
    default: "",
  },
  {
    key: "engage.dragonball.drop_chance",
    type: "float",
    category: "features",
    description:
      "Probabilité qu'une Dragon Ball apparaisse dans un salon actif sur un message (0 à 0.1).",
    default: 0.008,
    min: 0,
    max: 0.25,
  },
  {
    key: "engage.debate.enabled",
    type: "bool",
    category: "features",
    description: "Activer la publication automatique du Débat Dragon Ball du Jour à 19 h Paris.",
    default: true,
  },
  {
    key: "engage.debate.channel_id",
    type: "snowflake",
    category: "channels",
    description: "Salon du Débat Dragon Ball du Jour (défaut: salon annonces/général).",
    default: "",
  },
  {
    key: "engage.debate.hour_paris",
    type: "int",
    category: "features",
    description: "Heure (Europe/Paris, 0..23) de publication du Débat Dragon Ball du Jour.",
    default: 19,
    min: 0,
    max: 23,
  },

  // ── Réplica PostgreSQL de l'état du bot ──────────────────────────
  {
    key: REPLICA_SYNC_ENABLED,
    type: "bool",
    category: "advanced",
    description:
      "Synchronise périodiquement l'état du bot (SQLite) vers le réplica PostgreSQL. Sans effet tant que DATABASE_URL est absente.",
    default: true,
  },
  {
    key: REPLICA_SYNC_INTERVAL_MINUTES,
    type: "int",
    category: "advanced",
    description: "Réplica PostgreSQL : minutes entre deux passes de synchronisation.",
    default: REPLICA_SYNC_DEFAULT_INTERVAL_MINUTES,
    min: 1,
    max: 1440,
  },
  {
    key: REPLICA_SYNC_JOURNALS,
    type: "bool",
    category: "advanced",
    description:
      "Réplica PostgreSQL : recopie aussi les journaux en ajout seul (action_logs, rag_eval_history) après un curseur persistant.",
    default: true,
  },
  {
    key: REPLICA_SYNC_SOURCE_ID,
    type: "string",
    category: "advanced",
    description:
      "Réplica PostgreSQL : identité stable de la base SQLite dont dérivent les identifiants des journaux. À changer seulement après un remplacement de base, jamais autrement (les journaux seraient recopiés).",
    default: REPLICA_SYNC_DEFAULT_SOURCE_ID,
  },

  // ── Présence publique (widget "connectés" de la home du site) ──
  {
    key: "presence.public",
    type: "bool",
    category: "features",
    description:
      "Exposer publiquement l'échantillon nominatif des membres en ligne (avatars + pseudos) via /api/public/presence. Le compteur reste public même si off.",
    default: true,
  },

  // ── Notifications TikTok (live + nouvelles vidéos) ──────────────
  {
    key: "tiktok.enabled",
    type: "bool",
    category: "features",
    description: "Active la surveillance TikTok (notif live + vidéos). Off par défaut.",
    default: false,
  },
  {
    key: "tiktok.username",
    type: "string",
    category: "features",
    description: "Pseudo TikTok à surveiller (sans @). Ex: goku_dbfr.",
    default: "goku_dbfr",
  },
  {
    key: "tiktok.channel",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon où poster les notifications TikTok (live + vidéos).",
  },
  {
    key: "tiktok.role",
    type: "snowflake",
    category: "roles",
    description: "Rôle opt-in mentionné lors d'une notif TikTok (ex: 'notif tiktok').",
  },
  {
    key: "tiktok.videos",
    type: "bool",
    category: "features",
    description:
      "Notifier aussi les nouvelles vidéos (best-effort : dépend du SSR TikTok, sinon proxy requis). Le live reste toujours détecté.",
    default: true,
  },
  {
    key: "tiktok.proxy",
    type: "string",
    category: "advanced",
    description:
      "Proxy HTTP(S) optionnel pour les requêtes TikTok (utile si l'IP du VPS est filtrée). Vide = direct.",
    default: "",
  },
  // État interne de dédup (écrit par TikTokService, pas un réglage à éditer).
  {
    key: "tiktok.live_active",
    type: "bool",
    category: "advanced",
    description: "État interne : le créateur était-il en live au dernier tick.",
    default: false,
  },
  {
    key: "tiktok.last_video_id",
    type: "string",
    category: "advanced",
    description: "État interne : id de la dernière vidéo TikTok annoncée.",
    default: "",
  },
  {
    key: "tiktok.last_video_time",
    type: "int",
    category: "advanced",
    description: "État interne : createTime (epoch s) de la dernière vidéo TikTok annoncée.",
    default: 0,
  },

  // ── Canon du jour (doctrine de canonicité du site) ─────────────
  {
    key: "canon.daily_enabled",
    type: "bool",
    category: "features",
    description:
      "Publie chaque jour un sujet tranché de la doctrine de canonicité (/wiki/canon). Off par défaut.",
    default: false,
  },
  {
    key: "canon.channel",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    description: "Salon du « canon du jour » (sinon rien n'est publié).",
  },
  {
    key: "canon.daily_hour",
    type: "int",
    category: "features",
    description: "Heure UTC (0-23) à partir de laquelle le canon du jour est publié.",
    default: 18,
    min: 0,
    max: 23,
  },
  {
    key: "canon.rotation_index",
    type: "int",
    category: "advanced",
    description: "État interne : index du prochain sujet tranché à publier.",
    default: 0,
  },
  {
    key: "canon.last_posted_day",
    type: "string",
    category: "advanced",
    default: "",
    description:
      "État interne : jour UTC (AAAA-MM-JJ) de la dernière publication du canon du jour.",
  },
  // ── Notice webhook auto-synchronisée (niveaux, boosts, commandes) ──
  {
    key: "guide.notice.enabled",
    type: "bool",
    category: "features",
    default: true,
    description:
      "Met à jour automatiquement le webhook notice du bot (niveaux, boosts, commandes) dans le salon d'information.",
  },
  {
    key: "guide.notice.channel",
    type: "snowflake",
    category: "channels",
    channelType: "text",
    default: "1134259551500255354",
    description: "Salon Discord où publier et maintenir la notice webhook Shenron.",
  },
  {
    key: "guide.notice.webhook_id",
    type: "string",
    category: "advanced",
    default: "",
    description: "État interne : identifiant du webhook Shenron utilisé pour la notice.",
  },
  {
    key: "guide.notice.message_ids",
    type: "string",
    category: "advanced",
    default: "",
    description: "État interne : liste JSON des IDs de messages de la notice webhook.",
  },
  {
    key: "guide.notice.content_hash",
    type: "string",
    category: "advanced",
    default: "",
    description: "État interne : empreinte SHA-256 du dernier contenu publié par la notice.",
  },
  {
    key: "voice.bridge_url",
    type: "string",
    category: "advanced",
    default: "http://voice.aphrody.wg:11438",
    description:
      "URL du pont vocal Shenron (STT + TTS + ZeroClaw) utilisé par l'agent vocal en salon Discord.",
  },
  {
    key: "voice.wake_word",
    type: "string",
    category: "advanced",
    default: "",
    description:
      "Mot(s) d'activation vocal personnalisé(s) séparés par virgule (en plus du nom de l'entité : Shenron, Whis, Beerus...).",
  },
];

/**
 * Definition of `key`: exact match first, else the prefix collection it belongs to
 * (`xp.boost.role.<roleId>` → `xp.boost.role.`). `undefined` for an unknown key.
 */
export function findSettingDef(key: string): SettingDef | undefined {
  return (
    SETTINGS_KEYS.find((s) => s.key === key && !s.prefix) ??
    SETTINGS_KEYS.find((s) => s.prefix && key.startsWith(s.key) && key.length > s.key.length)
  );
}

@singleton()
export class SettingsService {
  private cache = new Map<string, string>();
  private cacheTs = 0;
  private TTL = 30_000;

  constructor(@inject(BackendClient) private backend: BackendClient) {}

  private async refresh() {
    try {
      const res = await this.backend.settings.list(env.GUILD_ID);
      this.cache.clear();
      if (res.settings && typeof res.settings === "object") {
        for (const [k, v] of Object.entries(res.settings)) {
          this.cache.set(k, String(v));
        }
      } else if (Array.isArray(res.entries)) {
        for (const r of res.entries) this.cache.set(r.key, r.value);
      }
      this.cacheTs = Date.now();
      setRaceTuning(this.cache);
    } catch {
      this.cacheTs = Date.now();
    }
  }

  /** Force le rechargement du cache au prochain accès (appelé par /admin reload). */
  invalidate(): void {
    this.cacheTs = 0;
    void redisDel(BOT_REDIS_KEYS.guildSettings(env.GUILD_ID));
  }

  private async ensureFresh() {
    if (Date.now() - this.cacheTs > this.TTL) await this.refresh();
  }

  async getRaw(key: string): Promise<string | undefined> {
    await this.ensureFresh();
    return this.cache.get(key);
  }

  async getInt(key: string, fallback: number): Promise<number> {
    const v = await this.getRaw(key);
    if (!v) return fallback;
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) ? n : fallback;
  }

  async getFloat(key: string, fallback: number): Promise<number> {
    const v = await this.getRaw(key);
    if (!v) return fallback;
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : fallback;
  }

  async getBool(key: string, fallback: boolean): Promise<boolean> {
    const v = await this.getRaw(key);
    if (v === undefined) return fallback;
    return /^(true|1)$/i.test(v);
  }

  async getString(key: string, fallback: string): Promise<string> {
    return (await this.getRaw(key)) ?? fallback;
  }

  /** Language of the public announcements (`bot.language`); French unless set to en or ja. */
  async getLanguage(): Promise<BotLang> {
    return botLang(await this.getRaw("bot.language"));
  }

  async getSnowflake(key: string): Promise<string | undefined> {
    const v = await this.getRaw(key);
    return v && /^\d{17,20}$/.test(v) ? v : undefined;
  }

  async set(key: string, rawValue: string): Promise<void> {
    const value = String(rawValue).trim();
    // Match exact d'abord, sinon match par préfixe (ex: xp.boost.role.<id>)
    let def = SETTINGS_KEYS.find((s) => s.key === key && !s.prefix);
    if (!def) {
      const prefixDef = findSettingDef(key);
      if (prefixDef?.prefix) {
        // Validation contextuelle pour les préfixes connus
        if (prefixDef.key === XP_BOOST_ROLE_PREFIX) {
          const roleId = key.slice(prefixDef.key.length);
          if (!/^\d{17,20}$/.test(roleId))
            throw new Error(`${key} : suffixe doit être un snowflake.`);
          const n = Number.parseFloat(value);
          if (!Number.isFinite(n) || n <= 0)
            throw new Error(`${key} attend un multiplier décimal > 0.`);
        }
        if (prefixDef.key === TICKET_ACCESS_PREFIX) {
          const suffix = key.slice(prefixDef.key.length);
          const dot = suffix.indexOf(".");
          const kind = dot === -1 ? suffix : suffix.slice(0, dot);
          const roleId = dot === -1 ? "" : suffix.slice(dot + 1);
          if (!(TICKET_KINDS as readonly string[]).includes(kind))
            throw new Error(`${key} : type de ticket inconnu (${TICKET_KINDS.join("/")}).`);
          if (!/^\d{17,20}$/.test(roleId))
            throw new Error(`${key} : suffixe doit être <kind>.<roleId> (snowflake).`);
          if (!/^(true|1)$/i.test(value))
            throw new Error(`${key} attend 1/true (présence = accès accordé).`);
        }
        def = prefixDef;
      }
    }
    if (!def) throw new Error(`Setting inconnue : ${key}`);
    if (key === "economy.ursaf.mode" && !/^(off|notice|collect)$/.test(value)) {
      throw new Error(`${key} attend off, notice ou collect.`);
    }
    if (key === REPLICA_SYNC_SOURCE_ID && !REPLICA_SYNC_SOURCE_ID_PATTERN.test(value)) {
      throw new Error(`${key} attend 6 à 81 caractères : minuscules, chiffres et tirets.`);
    }
    if (key === "bot.language" && !/^(fr|en|ja)$/.test(value)) {
      throw new Error(`${key} attend fr, en ou ja.`);
    }
    if (key === "voice.bridge_url" && value !== "" && !/^https?:\/\/\S+$/i.test(value)) {
      throw new Error(`${key} attend une URL http:// ou https:// valide.`);
    }
    if (key === "xp.night.timezone") {
      try {
        Intl.DateTimeFormat("fr-FR", { timeZone: value });
      } catch {
        throw new Error(`${key} attend un fuseau horaire IANA (ex: Europe/Paris).`);
      }
    }
    // Validation des types non-prefix
    if (!def.prefix) {
      if (def.type === "int") {
        // Whole string: parseInt("12abc") would accept and store garbage.
        const n = /^[-+]?\d+$/.test(value) ? Number(value) : Number.NaN;
        if (!Number.isSafeInteger(n)) throw new Error(`${key} attend un entier.`);
        if (def.min !== undefined && n < def.min) throw new Error(`${key} ≥ ${def.min}.`);
        if (def.max !== undefined && n > def.max) throw new Error(`${key} ≤ ${def.max}.`);
      } else if (def.type === "float") {
        const n = value === "" ? Number.NaN : Number(value);
        if (!Number.isFinite(n)) throw new Error(`${key} attend un nombre.`);
        if (def.min !== undefined && n < def.min) throw new Error(`${key} ≥ ${def.min}.`);
        if (def.max !== undefined && n > def.max) throw new Error(`${key} ≤ ${def.max}.`);
      } else if (def.type === "snowflake") {
        if (!/^\d{17,20}$/.test(value)) throw new Error(`${key} attend un snowflake Discord.`);
      } else if (def.type === "bool") {
        if (!/^(true|false|0|1)$/i.test(value)) throw new Error(`${key} attend true/false.`);
      }
    }
    await this.backend.settings.set(env.GUILD_ID, key, value);
    this.cache.set(key, value);
    this.cacheTs = Date.now();
    setRaceTuning(this.cache);
  }

  async unset(key: string): Promise<void> {
    await this.backend.settings.remove(env.GUILD_ID, key);
    this.cache.delete(key);
    setRaceTuning(this.cache);
  }

  async list(): Promise<Array<{ key: string; value: string; def?: SettingDef }>> {
    await this.refresh();
    return [...this.cache.entries()].map(([key, value]) => ({
      key,
      value,
      def: findSettingDef(key),
    }));
  }

  /**
   * Scanne le cache pour toutes les keys préfixées `xp.boost.role.<roleId>`
   * et retourne les couples `{roleId, multiplier}`. Les valeurs invalides
   * (multiplier ≤ 0, NaN) sont silencieusement filtrées.
   *
   * Utilisé par `MessageXP` et `VoiceXP` pour appliquer le **plus grand**
   * multiplier parmi les rôles du membre (ne stack pas — comportement
   * standard sur les serveurs Discord).
   */
  async getXpBoostRoles(): Promise<Array<{ roleId: string; multiplier: number }>> {
    await this.ensureFresh();
    const out: Array<{ roleId: string; multiplier: number }> = [];
    for (const [key, value] of this.cache) {
      if (!key.startsWith(XP_BOOST_ROLE_PREFIX)) continue;
      const roleId = key.slice(XP_BOOST_ROLE_PREFIX.length);
      if (!/^\d{17,20}$/.test(roleId)) continue;
      const m = Number.parseFloat(value);
      if (!Number.isFinite(m) || m <= 0) continue;
      out.push({ roleId, multiplier: m });
    }
    return out;
  }

  /**
   * Rôles ayant accès à un type de ticket donné (`tickets.access.<kind>.<roleId>` = 1).
   * Utilisé par `TicketService` pour poser les permission overwrites à la création
   * du salon (et lors d'un resync manuel des tickets déjà ouverts).
   */
  async getTicketAccessRoles(kind: TicketKind): Promise<string[]> {
    await this.ensureFresh();
    const prefix = `${TICKET_ACCESS_PREFIX}${kind}.`;
    const out: string[] = [];
    for (const [key, value] of this.cache) {
      if (!key.startsWith(prefix)) continue;
      if (!/^(true|1)$/i.test(value)) continue;
      const roleId = key.slice(prefix.length);
      if (!/^\d{17,20}$/.test(roleId)) continue;
      out.push(roleId);
    }
    return out;
  }
}
