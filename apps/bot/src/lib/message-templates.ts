/**
 * Catalogue centralisé des événements pour lesquels le bot envoie un message.
 *
 * Chaque entrée déclare :
 *   - `event`        — clé unique (PK de `message_templates`)
 *   - `description`  — affiché dans le dashboard
 *   - `defaultTemplate` — texte FR par défaut, avec placeholders `{var}`
 *   - `defaultChannelKey` — clé `guild_settings` du salon par défaut
 *   - `variables`    — liste des placeholders supportés (pour la doc UI)
 *   - `embed`        — true si le message doit être rendu dans un EmbedBuilder
 *
 * Le `MessageTemplateService` charge la table `message_templates` (cache 30s),
 * fusionne avec les défauts ci-dessous et expose `render(event, vars)`.
 *
 * Les défauts de texte vivent dans les dictionnaires du bot (`locales/*.json`, section
 * `templates`) : `defaultTemplate` en est la version française (référence du dashboard),
 * `defaultTemplateFor` la version dans la langue des annonces.
 */
import { tryT, t, type BotLang } from "~/lib/i18n";

export interface EventDef {
  event: string;
  description: string;
  defaultTemplate: string;
  /**
   * Clé du canal cible. Trois clés "virtuelles" indiquent que le canal n'est
   * PAS résolu via guild_settings : le caller fournit son propre canal.
   *   - `channel.dm`         → DM envoyé au membre concerné
   *   - `channel.invocation` → canal où la commande a été lancée
   *   - `channel.ticket`     → canal du ticket nouvellement créé
   */
  defaultChannelKey:
    | "channel.announce"
    | "channel.achievement"
    | "channel.level"
    | "channel.welcome"
    | "channel.farewell"
    | "channel.giveaway"
    | "channel.zeni"
    | "channel.mod_notify"
    | "channel.log_sanction"
    | "channel.dm"
    | "channel.invocation"
    | "channel.ticket";
  variables: { name: string; description: string }[];
  embed: boolean;
}

/**
 * Clés "virtuelles" : pas de résolution via guild_settings, le caller fournit
 * son propre canal (DM, canal d'invocation, canal du ticket). Le service ne
 * tente PAS de fallback env.
 */
export const VIRTUAL_CHANNEL_KEYS = new Set(["channel.dm", "channel.invocation", "channel.ticket"]);

export const EVENTS: readonly EventDef[] = [
  {
    event: "welcome",
    description: "Message d'accueil pour un nouveau membre",
    defaultTemplate:
      "Bienvenue {user} sur **{guildName}** ! Tu es notre {memberCount}ème guerrier.",
    defaultChannelKey: "channel.welcome",
    variables: [
      { name: "user", description: "Mention du membre (<@id>)" },
      { name: "userName", description: "Pseudo affiché" },
      { name: "userId", description: "ID Discord du membre" },
      { name: "guildName", description: "Nom du serveur" },
      { name: "memberCount", description: "Nombre total de membres" },
      { name: "inviter", description: "Mention de l'invitant si tracké" },
    ],
    embed: true,
  },
  {
    event: "farewell",
    description: "Message de départ quand un membre quitte le serveur",
    defaultTemplate: "{userName} a quitté le serveur. Adieu, guerrier.",
    defaultChannelKey: "channel.farewell",
    variables: [
      { name: "userName", description: "Pseudo du membre parti" },
      { name: "userId", description: "ID Discord" },
      { name: "memberCount", description: "Nombre restant" },
    ],
    embed: true,
  },
  {
    event: "level_up",
    description: "Annonce de passage de palier (niveau XP)",
    defaultTemplate: "{user} a atteint **{xp} XP** — palier {level} débloqué !",
    defaultChannelKey: "channel.level",
    variables: [
      { name: "user", description: "Mention du membre" },
      { name: "userName", description: "Pseudo" },
      { name: "level", description: "Nouveau niveau atteint (1-10)" },
      { name: "xp", description: "XP totale du membre" },
      { name: "roleId", description: "ID du rôle attribué" },
      { name: "zeniBonus", description: "Bonus zénis offert" },
    ],
    embed: true,
  },
  {
    event: "achievement_unlocked",
    description: "Débloquage d'un succès",
    defaultTemplate: t("fr", "templates.achievement_unlocked"),
    defaultChannelKey: "channel.achievement",
    variables: [
      { name: "user", description: "Mention du membre" },
      { name: "userName", description: "Pseudo" },
      { name: "name", description: "Nom lisible du succès, dans la langue des annonces" },
      { name: "code", description: "Code technique du succès (ex: KAMEHAMEHA)" },
      {
        name: "description",
        description: "Description du succès si configurée",
      },
    ],
    embed: true,
  },
  {
    event: "first_message",
    description: "Premier message d'un membre (auto-attribué)",
    defaultTemplate: t("fr", "templates.first_message"),
    defaultChannelKey: "channel.achievement",
    variables: [
      { name: "user", description: "Mention du membre" },
      { name: "userName", description: "Pseudo" },
      { name: "name", description: "Nom lisible du succès, dans la langue des annonces" },
    ],
    embed: true,
  },
  {
    event: "daily_quest",
    description: "Récompense de la quête quotidienne (premier message du jour)",
    defaultTemplate: t("fr", "templates.daily_quest"),
    defaultChannelKey: "channel.zeni",
    variables: [
      { name: "user", description: "Mention" },
      { name: "zeni", description: "Zénis gagnés" },
      { name: "streak", description: "Jours consécutifs (nombre)" },
      { name: "streakDays", description: "Jours consécutifs accordés (« 1 jour », « 5 jours »)" },
    ],
    embed: true,
  },
  {
    event: "zeni_drop",
    description: "Drop aléatoire de zenis sur message (probabilité zeni.message_chance)",
    defaultTemplate: "💰 {user} ramasse **{zeni} Ƶ** !",
    defaultChannelKey: "channel.zeni",
    variables: [
      { name: "user", description: "Mention du chanceux" },
      { name: "zeni", description: "Montant droppé" },
    ],
    embed: true,
  },
  {
    event: "zeni_game_win",
    description: "Victoire à un jeu (Bingo/Morpion/Pendu/Pfc) — annonce centralisée",
    defaultTemplate: "🏆 {user} gagne **{zeni} Ƶ** au {game} !",
    defaultChannelKey: "channel.zeni",
    variables: [
      { name: "user", description: "Mention du gagnant" },
      { name: "zeni", description: "Gain" },
      { name: "game", description: "Nom du jeu (bingo/morpion/pendu/pfc)" },
    ],
    embed: true,
  },
  {
    event: "anti_link_jail",
    description: "Auto-jail quand un lien Discord externe est posté",
    defaultTemplate: "{user} a été jailé automatiquement (lien Discord externe détecté).",
    defaultChannelKey: "channel.log_sanction",
    variables: [
      { name: "user", description: "Mention" },
      { name: "url", description: "URL détectée" },
    ],
    embed: true,
  },
  {
    event: "jail_expired",
    description: "Auto-déjail à l'expiration de la peine",
    defaultTemplate: "{user} a été libéré du jail (peine expirée).",
    defaultChannelKey: "channel.log_sanction",
    variables: [
      { name: "user", description: "Mention" },
      { name: "userName", description: "Pseudo" },
      { name: "duration", description: "Durée de la peine" },
    ],
    embed: true,
  },
  {
    event: "giveaway_winner",
    description: "Annonce du gagnant d'un tirage",
    defaultTemplate: "Tirage terminé ! {winners} remporte(nt) **{prize}** ! Bravo guerriers.",
    defaultChannelKey: "channel.giveaway",
    variables: [
      { name: "winners", description: "Liste des mentions gagnantes" },
      { name: "prize", description: "Lot mis en jeu" },
      { name: "title", description: "Titre du tirage" },
    ],
    embed: true,
  },
  {
    event: "vocal_tempo_created",
    description: "Création d'un vocal éphémère",
    defaultTemplate: "Vocal éphémère créé pour {user}.",
    defaultChannelKey: "channel.announce",
    variables: [
      { name: "user", description: "Mention du créateur" },
      { name: "channelId", description: "ID du salon vocal" },
    ],
    embed: true,
  },
  {
    event: "vocal_tempo_destroyed",
    description: "Suppression d'un vocal éphémère vide",
    defaultTemplate: "Vocal éphémère supprimé (inactivité 60s).",
    defaultChannelKey: "channel.announce",
    variables: [{ name: "channelId", description: "ID du salon supprimé" }],
    embed: true,
  },
  {
    event: "sleepcall_start",
    description: "Début d'un sleepcall (vocal à plusieurs pendant la nuit, boost d'XP)",
    defaultTemplate: t("fr", "templates.sleepcall_start"),
    defaultChannelKey: "channel.level",
    variables: [
      { name: "channelId", description: "ID du salon vocal" },
      { name: "members", description: "Membres présents au lancement (nombre)" },
      { name: "membersLabel", description: "Membres présents accordés (« 2 membres »)" },
      { name: "multiplier", description: "Multiplicateur du sleepcall (ex: ×2,5)" },
      { name: "endHour", description: "Heure de fin de la nuit" },
    ],
    embed: true,
  },
  {
    event: "sleepcall_end",
    description: "Fin d'un sleepcall d'au moins 15 minutes, avec son bilan",
    defaultTemplate: t("fr", "templates.sleepcall_end"),
    defaultChannelKey: "channel.level",
    variables: [
      { name: "channelId", description: "ID du salon vocal" },
      { name: "duration", description: "Durée du sleepcall (« 3 h 25 min »)" },
      { name: "participants", description: "Nombre de participants (nombre)" },
      { name: "participantsLabel", description: "Participants accordés (« 11 participants »)" },
      { name: "xp", description: "XP gagnée par l'ensemble des participants" },
    ],
    embed: true,
  },
  {
    event: "mod_sanction_dm",
    description: "DM envoyé au membre sanctionné (warn/jail/timeout/ban/kick)",
    defaultTemplate:
      "Tu viens de recevoir un **{kind}** sur **{guildName}**.\n**Raison :** {reason}",
    defaultChannelKey: "channel.dm",
    variables: [
      {
        name: "kind",
        description: "Type de sanction (warn/jail/ban/kick/timeout)",
      },
      { name: "reason", description: "Raison fournie par le modérateur" },
      { name: "duration", description: "Durée si applicable (jail/timeout)" },
      { name: "moderator", description: "Pseudo du modérateur" },
      { name: "guildName", description: "Nom du serveur" },
    ],
    embed: true,
  },
  {
    event: "mod_purge_announce",
    description: "Annonce publique d'une purge dans le salon d'invocation",
    defaultTemplate: "<@{moderator}> a purgé **{deleted}** message(s){targetClause}.",
    defaultChannelKey: "channel.invocation",
    variables: [
      {
        name: "moderator",
        description: "ID du modérateur ayant lancé la purge",
      },
      { name: "deleted", description: "Nombre de messages supprimés" },
      {
        name: "target",
        description: "ID de la cible si spécifiée, sinon vide",
      },
      {
        name: "targetClause",
        description: "Suffixe FR ' de <@id>' si cible, sinon vide",
      },
      { name: "scope", description: "'#salon' ou 'global'" },
    ],
    embed: true,
  },
  {
    event: "ticket_opened",
    description: "Message d'accueil dans le canal d'un ticket fraîchement créé",
    defaultTemplate:
      "<@{ownerId}> bienvenue dans votre ticket **{kind}**.\n**Contexte :** {context}",
    defaultChannelKey: "channel.ticket",
    variables: [
      { name: "ownerId", description: "ID du créateur du ticket" },
      { name: "kind", description: "Catégorie du ticket" },
      { name: "context", description: "Contexte fourni à l'ouverture" },
    ],
    embed: true,
  },
  {
    event: "streak_milestone",
    description: "Palier de série quotidienne atteint (7j, 14j, 30j, 60j, 100j, 365j)",
    defaultTemplate:
      "🔥 {user} atteint le palier **{label}** (**{streak} jours** consécutifs) et remporte **{zeni} Ƶ** + **{senzu} Haricot(s) Senzu** !",
    defaultChannelKey: "channel.zeni",
    variables: [
      { name: "user", description: "Mention du membre" },
      { name: "streak", description: "Nombre de jours consécutifs" },
      { name: "label", description: "Nom du palier atteint" },
      { name: "zeni", description: "Bonus Zénis offert" },
      { name: "senzu", description: "Haricots Senzu offerts" },
    ],
    embed: true,
  },
  {
    event: "server_boost",
    description: "Remerciement automatique lors d'un Boost Discord du serveur",
    defaultTemplate:
      "🚀 Merci {user} pour ton **Boost serveur** ! Tu reçois **{zeni} Ƶ** et le trophée **Héros du Peuple**.",
    defaultChannelKey: "channel.announce",
    variables: [
      { name: "user", description: "Mention du booster" },
      { name: "zeni", description: "Bonus Zénis offert" },
    ],
    embed: true,
  },
  {
    event: "capsule_drop",
    description: "Largage interactif d'une Capsule Corp dans le salon",
    defaultTemplate:
      "💊 Une **Capsule Corp** contenant **{zeni} Ƶ** vient d'atterrir ! Cliquez vite pour la récupérer.",
    defaultChannelKey: "channel.zeni",
    variables: [{ name: "zeni", description: "Montant total de la capsule" }],
    embed: true,
  },
  {
    event: "weekly_recap",
    description: "Récapitulatif hebdomadaire du serveur (Top guerriers & Guerre des Races)",
    defaultTemplate: "📊 **Bilan hebdomadaire du Sanctuaire** — {summary}",
    defaultChannelKey: "channel.announce",
    variables: [{ name: "summary", description: "Résumé du top de la semaine" }],
    embed: true,
  },
  {
    event: "fusion_rank_up",
    description: "Passage au rang supérieur de Synergie de Fusion (Rang 2 à 5)",
    defaultTemplate:
      "⚡ **SYNERGIE DE FUSION !** {duo} atteint le **Rang {rank} — {rankName}** (partage **{sharePct} %** XP/Zénis) !",
    defaultChannelKey: "channel.announce",
    variables: [
      { name: "duo", description: "Mentions des deux partenaires" },
      { name: "rank", description: "Nouveau rang (2-5)" },
      { name: "rankName", description: "Nom du rang" },
      { name: "sharePct", description: "Nouveau pourcentage de partage" },
    ],
    embed: true,
  },
  {
    event: "fusion_combo_daily",
    description: "Combo /daily de Duo réussi (les deux partenaires réclament le même jour)",
    defaultTemplate:
      "💞 **Combo Duo Parfait !** {duo} ont tous deux fait leur `/daily` (**{comboDays} j** d'affilée) et gagnent **+{zeni} Ƶ** chacun !",
    defaultChannelKey: "channel.zeni",
    variables: [
      { name: "duo", description: "Mentions des deux partenaires" },
      { name: "comboDays", description: "Jours consécutifs en duo" },
      { name: "zeni", description: "Bonus Zénis offert à chacun" },
    ],
    embed: true,
  },
  {
    event: "fusion_anniversary",
    description: "Anniversaire de Fusion (7j, 30j, 100j, 365j)",
    defaultTemplate:
      "🎉 **Anniversaire de Fusion !** {duo} fête **{label}** et reçoit **{zeni} Ƶ** + **{senzu} Senzu** chacun !",
    defaultChannelKey: "channel.announce",
    variables: [
      { name: "duo", description: "Mentions des deux partenaires" },
      { name: "label", description: "Intitulé de l'anniversaire" },
      { name: "zeni", description: "Bonus Zénis offert" },
      { name: "senzu", description: "Haricots Senzu offerts" },
    ],
    embed: true,
  },
] as const;

export function findEvent(event: string): EventDef | undefined {
  return EVENTS.find((e) => e.event === event);
}

/**
 * Default text of an event in `lang`: the `templates.<event>` dictionary entry when the bot
 * has one, else the catalogue default. An admin override (`message_templates`) always wins over it.
 */
export function defaultTemplateFor(def: EventDef, lang: BotLang): string {
  return tryT(lang, `templates.${def.event}`) ?? def.defaultTemplate;
}

/**
 * Substitution `{var}` → valeur. Variables manquantes laissées telles quelles
 * pour faciliter le debug. Échappe rien — les templates sont admin-only donc
 * pas d'XSS, et le contenu va dans Discord (pas du HTML).
 */
export function renderTemplate(template: string, vars: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (m, key) => {
    const v = vars[key];
    if (v === undefined || v === null) return m;
    return String(v);
  });
}
