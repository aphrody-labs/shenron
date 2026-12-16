// SPDX-License-Identifier: Apache-2.0
/**
 * Pure builder for the auto-updating Shenron Notice Webhook in `#information`
 * (modeled after the server's Whis multi-banner showcase, 100% French, richly
 * explaining levels, boosts, formulas, races, Fusion Senzu powers, web Studio
 * & categorized public bot commands).
 */
import { createHash } from "node:crypto";
import type { APIEmbed } from "discord.js";
import { RACES, RACE_IDS, type RaceId } from "@aphrody/shenron-config/races";
import { formatXP, type LevelThreshold } from "@aphrody/shenron-config/xp";
import {
  FUSION_ANNIVERSARIES,
  FUSION_RANKS,
  SENZU_FUSION_BOOST_MULTIPLIER,
  SENZU_FUSION_BOOST_SYNERGY_PTS,
  SENZU_FUSION_GIFT_SYNERGY_PTS,
} from "~/lib/fusion-synergy";
import { formatMultiplier, type XpBoostConfig } from "~/lib/xp-boosts";

export const GUIDE_NOTICE_DEFAULT_CHANNEL_ID = "1134259551500255354";
export const GUIDE_NOTICE_WEBHOOK_NAME = "Shenron";

const COLOR_GOLD = 0xf59e0b;
const COLOR_ORANGE = 0xf97316;
const COLOR_KI_BLUE = 0x38bdf8;
const COLOR_EMERALD = 0x22c55e;
const COLOR_FUSION = 0xec4899;

const BANNER_SHENRON = "https://dragonballfr.com/banners/banner-17.jpg";
const BANNER_BOOSTS = "https://dragonballfr.com/banners/banner-08.jpg";
const BANNER_FUSION = "https://dragonballfr.com/banners/banner-15.jpg";
const BANNER_COMMANDS = "https://dragonballfr.com/banners/banner-02.jpg";

export interface GuideCommandEntry {
  name: string;
  description: string;
  subcommands?: string[];
  adminOnly?: boolean;
}

export interface GuideRoleBoostStats {
  count: number;
  minMultiplier: number | null;
  maxMultiplier: number | null;
}

export interface GuideNoticeInput {
  messageXp: { min: number; max: number; cooldownMs: number };
  voicePerMinute: number;
  boosts: XpBoostConfig;
  boosterMultiplier: number;
  regen: { xp: number; zeni: number };
  thresholds: readonly LevelThreshold[];
  xpBoostRolesCount: number;
  roleBoostStats?: GuideRoleBoostStats;
  commands: readonly GuideCommandEntry[];
  siteUrl?: string;
  updatedAtIso?: string;
}

export interface GuideNoticeMessagePayload {
  embeds: APIEmbed[];
}

export interface BuiltGuideNotice {
  messages: GuideNoticeMessagePayload[];
  /** Stable SHA-256 hash excluding volatile timestamps (prevents no-op Discord edits). */
  hash: string;
  publicCommandCount: number;
}

/** Staff, moderation, internal or web-migrated commands excluded from the public bot notice. */
const EXCLUDED_COMMANDS = new Set([
  "admin",
  "announce",
  "ban",
  "buy",
  "clear",
  "clearwarns",
  "config",
  "custom",
  "dossier",
  "eprofil",
  "giveaway",
  "goal",
  "ids",
  "inventaire",
  "jail",
  "jail-setup",
  "kick",
  "lock",
  "lockdown",
  "mute",
  "nick",
  "niveau",
  "note",
  "purge",
  "role",
  "role-panel",
  "scanlate",
  "shop",
  "shop-item",
  "shop-panel",
  "slowmode",
  "staff-note",
  "stats",
  "succes",
  "tempban",
  "ticket-panel",
  "tiktok",
  "unban",
  "unjail",
  "unlock",
  "unmute",
  "unwarn",
  "warn",
  "warns",
  "zeni",
]);

interface CommandCategorySpec {
  id: string;
  title: string;
  commands: readonly string[];
  /** Curated 100% French descriptions (guarantees zero English leakage in the notice). */
  frDescriptions: Record<string, string>;
}

const PUBLIC_COMMAND_CATEGORIES: readonly CommandCategorySpec[] = [
  {
    id: "progression",
    title: "📈 Progression, Niveaux & Profil",
    commands: ["profil", "top", "boosts", "race", "trophees", "invitations", "inviteur", "sstats"],
    frDescriptions: {
      profil: "Ta carte officielle 2× (Studio site synchronisé) & stats complètes",
      top: "Classement général de puissance & d'XP du serveur",
      boosts: "Détail en direct de tous tes multiplicateurs d'XP actifs",
      race: "Choisir ta race (bonus XP écrit, vocal, Zéni ou mini-jeux)",
      trophees: "Tes succès par paliers (Bronze → Divin) & récompenses",
      invitations: "Voir tes invitations sur le serveur",
      inviteur: "Voir qui a invité un membre sur le serveur",
      sstats: "Statistiques globales du serveur Dragon Ball FR",
    },
  },
  {
    id: "economy",
    title: "💰 Quotidien, Quêtes & Fortune",
    commands: ["daily", "quetes", "solde"],
    frDescriptions: {
      daily: "Calendrier 7 jours progressif, série quotidienne & Haricots Senzu",
      quetes: "Tes 3 quêtes journalières + coffre bonus 3/3",
      solde: "Consulter ta fortune de Zénis (boutique & inventaire sur le site)",
    },
  },
  {
    id: "fusion",
    title: "💫 Union Sacrée — Fusion, Synergie & Senzu",
    commands: ["fusion", "fusion-synergie", "top-fusions", "defusion"],
    frDescriptions: {
      fusion: "Proposer une Fusion sacrée à un partenaire",
      "fusion-synergie": "Rang de Synergie (1 → 5), quête coop, Don & Éveil Senzu (×1,5 XP)",
      "top-fusions": "Classement des meilleures Fusions du serveur",
      defusion: "Dissoudre ta Fusion active",
    },
  },
  {
    id: "events",
    title: "☄️ Événements Collectifs, Guerre des Races & Collection",
    commands: [
      "raid",
      "dragonballs",
      "race-war",
      "weekly-challenge",
      "capsule-pull",
      "capsule-box",
      "chamber",
      "debate",
    ],
    frDescriptions: {
      raid: "Combattre le Boss Mondial en équipe (Genki Dama, Spéciale Race, Combo Fusion & Senzu)",
      dragonballs: "Chasse aux 7 Dragon Balls & Vœu Collectif de Shenron (XP ×2, Zénis ou Senzu)",
      "race-war":
        "Guerre des Races hebdomadaire (6 factions normalisées, +10 % Zénis pour les champions)",
      "weekly-challenge":
        "Défi Communautaire de la semaine & coffre collectif (+1 500 Ƶ + 1 Senzu)",
      "capsule-pull": "Invocation Capsule Corp 100 % Zénis (cartes N → LR ULTRA)",
      "capsule-box": "Ta collection de cartes Capsule Corp & échanges entre membres",
      chamber: "Salle de l'Esprit et du Temps : coffres 1 h / 3 h / 6 h de vocal continu",
      debate: "Débat Dragon Ball du jour (vote Camp A / Camp B + 50 Ƶ & fil dédié)",
    },
  },
  {
    id: "dbgames",
    title: "🥊 Combats Budokai & Jeux Dragon Ball Exclusifs",
    commands: [
      "rpg",
      "tower",
      "gravity",
      "duel",
      "fusion-duel",
      "budokai",
      "dbdle",
      "guess-episode",
      "guess-technique",
      "canon-quiz",
    ],
    frDescriptions: {
      rpg: "Chroniques RPG Dragon Ball sur un seul Webhook : choix, combats de Boss, Reliques, XP & Zénis",
      tower:
        "Tour de Karin (10 étages débloqués & boostés par ton vrai Niveau Discord, Zénis + Senzu)",
      gravity:
        "Salle de Gravité ×100 : repousse tes limites selon ton Niveau Discord avant surcharge !",
      duel: "Combat Budokai PvP / IA au tour par tour (Ki, Ultime de race, mise Zéni & ELO)",
      "fusion-duel": "Duel 2v2 entre deux Fusions avec rang de Synergie & Haricot Senzu en combat",
      budokai: "Tenkaichi Budokai : tournois automatisés, arbre Canvas & paris Zénis",
      dbdle: "DragonBalldle quotidien (façon Wordle) : devine le personnage mystère en 6 essais",
      "guess-episode": "Devine l'épisode / la scène depuis une vraie frame HD progressive",
      "guess-technique": "Identifier une technique Dragon Ball d'après sa citation de databook",
      "canon-quiz": "Vrai ou Faux Canon : enchaîne les bonnes réponses sur le vrai canon Toriyama",
    },
  },
  {
    id: "games",
    title: "🎮 Mini-jeux Classiques & Détecteur",
    commands: ["arena", "pendu", "morpion", "pfc", "bingo", "scan", "saiyan", "villain"],
    frDescriptions: {
      arena: "Lancer Shenron Arena (quiz Budokai) dans ton salon vocal",
      pendu: "Pendu Dragon Ball : trouve le mot avant la fin des Dragon Balls",
      morpion: "Défier un membre ou le bot au Morpion",
      pfc: "Pierre-Feuille-Ciseaux contre un membre ou le bot",
      bingo: "Deviner le nombre mystère en un minimum d'essais",
      scan: "Scanner le niveau de Ki d'un membre au détecteur",
      saiyan: "Mesurer le sang Saiyan d'un membre au détecteur de Bulma",
      villain: "Mesurer le niveau de malveillance d'un membre façon Freezer",
    },
  },
  {
    id: "wiki",
    title: "🐉 Encyclopédie Dragon Ball, Canon & Archives",
    commands: ["ask", "wiki", "canon", "databooks", "races", "planete", "gallery"],
    frDescriptions: {
      ask: "Poser une question sur Dragon Ball (IA sourcée Shenron)",
      wiki: "Consulter la fiche d'un personnage ou d'une transformation",
      canon: "Arbitre de canonicité sourcé (Toriyama, manga, databooks)",
      databooks: "Catalogue, fiches et recherche dans les databooks officiels",
      races: "Explorer les personnages Dragon Ball par race",
      planete: "Fiche encyclopédique d'une planète de l'univers Dragon Ball",
      gallery: "Rechercher dans la galerie Dragon Ball (images, vidéos, SVG)",
    },
  },
  {
    id: "utility",
    title: "🛠️ Utilitaires, Vocal & Communauté",
    commands: [
      "help",
      "notifs",
      "poll",
      "remind",
      "voc",
      "ticket",
      "close",
      "notif-tiktok",
      "report",
    ],
    frDescriptions: {
      help: "Ouvrir le centre d'aide interactif Shenron",
      notifs: "Choisir comment recevoir tes notifications Shenron",
      poll: "Créer un sondage interactif avec barres en direct (2 à 5 choix)",
      remind: "Programmer un rappel personnel envoyé en MP ou dans le salon",
      voc: "Gérer ton salon vocal temporaire (panneau, verrouillage, thèmes, transfert…)",
      ticket: "Ajouter ou retirer un membre dans ton ticket",
      close: "Fermer le ticket courant",
      "notif-tiktok": "S'abonner / se désabonner aux alertes live & vidéos TikTok",
      report: "Signaler un bug, une erreur ou un manque sur le site ou le bot",
    },
  },
];

function clampField(value: string, max = 1020): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}

function pct(n: number): number {
  return Math.round(n * 100);
}

function formatCompactMult(n: number): string {
  if (!Number.isFinite(n)) return "×1";
  if (n >= 1e6) {
    return `×${n.toExponential(1).replace("+", "").replace(".", ",")}`;
  }
  return formatMultiplier(n);
}

function formatCommandLine(cmd: GuideCommandEntry, curatedFr?: string): string {
  const rawDesc = (curatedFr || cmd.description || "").trim();
  const cleanDesc = rawDesc.length > 92 ? `${rawDesc.slice(0, 91).trimEnd()}…` : rawDesc;
  const subs =
    cmd.subcommands && cmd.subcommands.length > 0
      ? ` *(${cmd.subcommands.slice(0, 4).join(" · ")}${cmd.subcommands.length > 4 ? "…" : ""})*`
      : "";
  return `▸ \`/${cmd.name}\`${subs} — ${cleanDesc}`;
}

function formatRaceLine(
  id: RaceId,
  cfg: XpBoostConfig,
  regen: { xp: number; zeni: number },
): string {
  const def = RACES[id];
  const mult = cfg.race[id];
  const parts: string[] = [];
  if (mult.message !== 1 && mult.message === mult.voice) {
    parts.push(`**${formatMultiplier(mult.message)} XP** écrit & vocal`);
  } else {
    if (mult.message !== 1) parts.push(`**${formatMultiplier(mult.message)} XP** écrit`);
    if (mult.voice !== 1) parts.push(`**${formatMultiplier(mult.voice)} XP** vocal`);
  }
  if (def.zenkai) {
    parts.push(
      `Zenkai **${formatMultiplier(cfg.zenkai.multiplier)}** (${cfg.zenkai.minutes} min après chaque palier)`,
    );
  }
  if (def.regen) {
    parts.push(`Régén **+${formatXP(regen.xp, "fr")} XP** & **+${regen.zeni} Ƶ**/jour`);
  }
  if (def.zeni > 1) {
    parts.push(`**+${pct(def.zeni - 1)} % Zéni** sur tous les gains`);
  }
  if (def.gameZeni > 1) {
    parts.push(`**+${pct(def.gameZeni - 1)} % Zéni** sur tous les mini-jeux`);
  }
  return `${def.emoji} **${def.name}** — ${parts.join(" · ") || def.perk}`;
}

function summarizeKeyMilestones(thresholds: readonly LevelThreshold[]): string {
  const sorted = [...thresholds].toSorted((a, b) => a.level - b.level);
  if (sorted.length === 0) return "Niv. 1 → Niv. 50";
  const picks = [1, 10, 20, 30, 40, 50];
  const rows: string[] = [];
  for (const lvl of picks) {
    const found = sorted.find((t) => t.level === lvl);
    if (found) {
      rows.push(`**Niv. ${found.level}** : \`${formatXP(found.xp, "fr")} XP\``);
    }
  }
  if (rows.length === 0) {
    const first = sorted[0]!;
    const last = sorted.at(-1)!;
    return `**Niv. ${first.level}** (\`${formatXP(first.xp, "fr")} XP\`) → **Niv. ${last.level}** (\`${formatXP(last.xp, "fr")} XP\`)`;
  }
  return rows.join("  ·  ");
}

/** Builds the 3-message polished Shenron Notice Webhook with deterministic SHA-256 hash. */
export function buildGuideNoticeMessages(input: GuideNoticeInput): BuiltGuideNotice {
  const siteUrl = (input.siteUrl ?? "https://dragonballfr.com").replace(/\/+$/, "");
  const { boosts, messageXp, voicePerMinute, boosterMultiplier, regen, thresholds } = input;
  const sortedThresholds = [...thresholds].toSorted((a, b) => a.level - b.level);
  const firstLvl = sortedThresholds[0]?.level ?? 1;
  const maxLvl = sortedThresholds.at(-1)?.level ?? 50;
  const cooldownSec = Math.max(1, Math.round(messageXp.cooldownMs / 1000));

  // Filter public commands cleanly (exclude staff/admin & retired shop/inventory commands)
  const publicMap = new Map<string, GuideCommandEntry>();
  for (const cmd of input.commands) {
    const key = cmd.name.trim().toLowerCase();
    if (!key || cmd.adminOnly || EXCLUDED_COMMANDS.has(key)) continue;
    if (!publicMap.has(key)) {
      publicMap.set(key, {
        name: key,
        description: cmd.description.trim(),
        subcommands: cmd.subcommands ? [...cmd.subcommands].toSorted() : undefined,
      });
    }
  }

  const categorizedNames = new Set<string>();
  const categoryLines = new Map<string, string[]>();
  for (const cat of PUBLIC_COMMAND_CATEGORIES) {
    const lines: string[] = [];
    for (const cmdName of cat.commands) {
      categorizedNames.add(cmdName);
      const live = publicMap.get(cmdName);
      if (live) {
        lines.push(formatCommandLine(live, cat.frDescriptions[cmdName]));
      } else if (cat.frDescriptions[cmdName]) {
        lines.push(formatCommandLine({ name: cmdName, description: cat.frDescriptions[cmdName]! }));
      }
    }
    categoryLines.set(cat.id, lines);
  }

  const extraPublicCommands = [...publicMap.values()]
    .filter((c) => !categorizedNames.has(c.name))
    .toSorted((a, b) => a.name.localeCompare(b.name));

  const totalPublicCount = Math.max(
    publicMap.size,
    [...categoryLines.values()].reduce((acc, l) => acc + l.length, 0) + extraPublicCommands.length,
  );

  // Live worked examples from current server config
  const exMsgBase = messageXp.max;
  const exMsgRace = boosts.race.saiyan.message;
  const exMsgNight = boosts.night.enabled ? boosts.night.messageMultiplier : 1;
  const exMsgMult = Math.min(boosts.maxMultiplier, boosterMultiplier * exMsgRace * exMsgNight);
  const exMsgGain = Math.floor(exMsgBase * exMsgMult);

  const groupFor = (members: number) =>
    Math.min(
      boosts.group.maxMultiplier,
      1 + Math.max(0, members - 1) * boosts.group.bonusPerMember,
    );
  const exVoiceGroup4 = groupFor(4);
  const exVoiceNight = boosts.night.enabled ? boosts.night.voiceMultiplier : 1;
  const exVoiceRace = boosts.race.cyborg.voice;
  const exVoiceMult = Math.min(
    boosts.maxMultiplier,
    boosterMultiplier * exVoiceRace * exVoiceGroup4 * exVoiceNight,
  );
  const exVoiceGain = Math.floor(voicePerMinute * exVoiceMult);

  const roleRangeStr =
    input.roleBoostStats?.minMultiplier && input.roleBoostStats?.maxMultiplier
      ? ` (de **${formatCompactMult(input.roleBoostStats.minMultiplier)}** jusqu'à **${formatCompactMult(input.roleBoostStats.maxMultiplier)}**)`
      : "";

  const senzuMultStr = String(SENZU_FUSION_BOOST_MULTIPLIER).replace(".", ",");

  // ═══════════════════════════════════════════════════════════════════════════
  // MESSAGE 1 — PRÉSENTATION, SYSTÈME DE NIVEAUX & FORMULES EXACTES
  // ═══════════════════════════════════════════════════════════════════════════
  const msg1Embeds: APIEmbed[] = [
    {
      color: COLOR_GOLD,
      title: "🐉 NOTICE OFFICIELLE — LE BOT SHENRON",
      description: [
        "Bienvenue dans le guide officiel du **bot Shenron**, relié en temps réel à **[dragonballfr.com](" +
          siteUrl +
          ")**.",
        "",
        "Retrouve ci-dessous tout le fonctionnement du **système de niveaux exponentiel**, le détail complet de **chaque boost** (rôles, races, vocal, nuit, sleepcall, Fusion & Haricots Senzu), ainsi que toutes les **commandes classées par catégorie**.",
      ].join("\n"),
      image: { url: BANNER_SHENRON },
      footer: {
        text: "Notice officielle Shenron • Mise à jour automatique à chaque évolution du serveur",
      },
    },
    {
      color: COLOR_GOLD,
      title: "📈 SYSTÈME DE NIVEAUX & GAINS DE BASE",
      fields: [
        {
          name: "💬 Activité à l'écrit",
          value: clampField(
            [
              `▸ Base : **${formatXP(messageXp.min, "fr")} à ${formatXP(messageXp.max, "fr")} XP** / message`,
              `▸ Cooldown anti-spam : **1 gain / ${cooldownSec} s**`,
              `▸ Courbe : **Niv. ${firstLvl} → Niv. ${maxLvl}**`,
            ].join("\n"),
          ),
          inline: true,
        },
        {
          name: "🎙️ Activité en vocal",
          value: clampField(
            [
              `▸ Base : **${formatXP(voicePerMinute, "fr")} XP / min**`,
              `▸ Actif dès **${boosts.voice.minMembers}** membre(s) en vocal`,
              `▸ Micro coupé : **${pct(boosts.voice.mutedRatio)} %** · Casque coupé : **${pct(boosts.voice.deafenedRatio)} %**`,
            ].join("\n"),
          ),
          inline: true,
        },
        {
          name: "🪜 Courbe Exponentielle & Rôles de Transformation",
          value: clampField(
            [
              "La courbe est **exponentielle** : chaque palier franchi t'octroie automatiquement le **rôle de transformation de ta race** ainsi qu'un **multiplicateur d'XP supérieur** afin de garder un rythme de montée équilibré jusqu'au niveau maximum.",
              "",
              summarizeKeyMilestones(thresholds),
            ].join("\n"),
          ),
          inline: false,
        },
      ],
    },
    {
      color: COLOR_GOLD,
      title: "🧮 FORMULES DE CALCUL & EXEMPLES CONCRETS",
      fields: [
        {
          name: "📐 Formules exactes appliquées par le bot",
          value: clampField(
            [
              "**1. Gain Écrit :**",
              "`XP = base × min(plafond, max(rôle, booster) × race × Zenkai × nuit) × Éveil Senzu`",
              "",
              "**2. Gain Vocal (chaque minute) :**",
              "`XP = base × min(plafond, max(rôle, booster) × race × Zenkai × groupe × nuit/sleepcall) × statut micro × Éveil Senzu`",
            ].join("\n"),
          ),
          inline: false,
        },
        {
          name: "💡 Exemples chiffrés (réglages actuels)",
          value: clampField(
            [
              `▸ **Écrit** *(Saiyan + Booster${boosts.night.enabled ? " + Nuit" : ""})* : \`${exMsgBase} × ${formatMultiplier(exMsgMult)}\` = **${formatXP(exMsgGain, "fr")} XP / message** *(et **${formatXP(Math.floor(exMsgGain * SENZU_FUSION_BOOST_MULTIPLIER), "fr")} XP** sous Éveil Senzu ×${senzuMultStr})*.`,
              `▸ **Vocal** *(Cyborg + Booster + 4 membres en vocal${boosts.night.enabled ? " + Nuit" : ""})* : \`${voicePerMinute} × ${formatMultiplier(exVoiceMult)}\` = **${formatXP(exVoiceGain, "fr")} XP / min** *(soit **${formatXP(exVoiceGain * 60, "fr")} XP / heure**)*.`,
            ].join("\n"),
          ),
          inline: false,
        },
      ],
      footer: {
        text: "Tape /boosts dans le salon commandes pour voir ton multiplicateur personnel exact en temps réel !",
      },
    },
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // MESSAGE 2 — TOUS LES BOOSTS EN DÉTAIL : RÔLES, VOCAL/NUIT/SLEEPCALL, RACES, FUSION & SENZU
  // ═══════════════════════════════════════════════════════════════════════════
  const msg2Embeds: APIEmbed[] = [
    {
      color: COLOR_ORANGE,
      title: "👑 BOOSTS DE RÔLES DE PALIERS & SERVER BOOSTER",
      description:
        "Tes rôles sont le moteur principal de ta progression : ils évoluent automatiquement à chaque palier débloqué.",
      image: { url: BANNER_BOOSTS },
      fields: [
        {
          name: `🎖️ Rôles de paliers (${input.xpBoostRolesCount} rôles actifs)`,
          value: clampField(
            [
              `▸ Chaque palier de niveau débloque un rôle avec un multiplicateur croissant${roleRangeStr}.`,
              "▸ **Règle d'éligibilité stricte :** un rôle de palier ne compte que si tu as **atteint son niveau** et qu'il appartient à **ta race actuelle**.",
              `▸ **Plafond cumulé actif :** \`${formatCompactMult(boosts.maxMultiplier)}\`.`,
            ].join("\n"),
          ),
          inline: false,
        },
        {
          name: "🚀 Server Booster Discord",
          value: clampField(
            [
              `▸ Booster le serveur t'accorde automatiquement **${formatMultiplier(boosterMultiplier)} XP** (écrit & vocal).`,
              "▸ **Non-cumul rôle / booster :** le bot compare ton meilleur rôle de palier éligible et ton bonus Booster, puis applique **le plus élevé des deux**.",
            ].join("\n"),
          ),
          inline: false,
        },
      ],
    },
    {
      color: COLOR_KI_BLUE,
      title: "🎙️ BOOSTS VOCAUX, BONUS DE NUIT & MODE SLEEPCALL",
      fields: [
        {
          name: "👥 Bonus Vocal en Groupe",
          value: clampField(
            [
              `▸ Chaque membre actif supplémentaire dans ton salon vocal ajoute **+${pct(boosts.group.bonusPerMember)} %** d'XP, jusqu'à **${formatMultiplier(boosts.group.maxMultiplier)}**.`,
              `▸ *Paliers :* **2 membres** = \`${formatMultiplier(groupFor(2))}\` · **4 membres** = \`${formatMultiplier(groupFor(4))}\` · **6 membres** = \`${formatMultiplier(groupFor(6))}\`.`,
            ].join("\n"),
          ),
          inline: false,
        },
        {
          name: "🌙 Boost de Nuit",
          value: clampField(
            boosts.night.enabled
              ? [
                  `▸ Plage horaire : **${boosts.night.startHour} h → ${boosts.night.endHour} h** (\`${boosts.night.timezone}\`).`,
                  `▸ Multiplicateurs : **${formatMultiplier(boosts.night.messageMultiplier)} à l'écrit** · **${formatMultiplier(boosts.night.voiceMultiplier)} en vocal**.`,
                  "▸ Se cumule avec ton rôle/booster, ta race, le Zenkai et le bonus de groupe !",
                ].join("\n")
              : "▸ Actuellement désactivé sur le serveur.",
          ),
          inline: true,
        },
        {
          name: "😴 Mode Sleepcall",
          value: clampField(
            boosts.sleepcall.enabled && boosts.night.enabled
              ? [
                  `▸ Activé la nuit dès **${boosts.sleepcall.minMembers} membres** dans le même vocal.`,
                  `▸ Multiplicateur : **${formatMultiplier(boosts.sleepcall.multiplier)}** *(remplace le boost de nuit)*.`,
                  "▸ **Avantage clé :** micro coupé et casque coupé rapportent **100 %** pendant tout le sleepcall !",
                ].join("\n")
              : "▸ Actuellement désactivé sur le serveur.",
          ),
          inline: true,
        },
      ],
    },
    {
      color: COLOR_EMERALD,
      title: "🧬 LES 6 RACES & LEURS POUVOIRS PASSIFS",
      description: clampField(
        [
          "Choisis ta race via **`/race`** : elle débloque tes **rôles de transformation exclusifs** et un **pouvoir passif permanent** qui se multiplie avec tes autres boosts :",
          "",
          ...RACE_IDS.map((id) => formatRaceLine(id, boosts, regen)),
        ].join("\n"),
        3900,
      ),
    },
    {
      color: COLOR_FUSION,
      title: "💫 FUSION, SYNERGIE (RANGS 1 → 5) & POUVOIRS DES SENZU",
      image: { url: BANNER_FUSION },
      fields: [
        {
          name: "⚡ Progression de Fusion (`/fusion` · `/fusion-synergie`)",
          value: clampField(
            [
              `▸ **${FUSION_RANKS.length} Rangs de Synergie :** ${FUSION_RANKS.map((r) => `${r.emoji} ${r.name} (**${pct(r.shareRatio)} %**)`).join(" → ")}.`,
              "▸ Chaque message, minute vocale en duo, `/daily` en duo (**Combo +30 % Zénis** + **1 Senzu chacun tous les 7 j**) et **quête coop hebdomadaire** fait monter votre Synergie.",
              `▸ **Anniversaires de Fusion :** récompenses Zénis + Senzu + titres exclusifs à **${FUSION_ANNIVERSARIES.map((a) => `${a.days} j`).join(" · ")}**.`,
            ].join("\n"),
          ),
          inline: false,
        },
        {
          name: "🌿 À quoi servent les Haricots Senzu en Fusion ?",
          value: clampField(
            [
              "Gagnés via `/daily` (Capsule Dorée Jour 7 & paliers), les quêtes coop de Fusion et les Capsules Corp, les **Haricots Senzu** offrent **3 pouvoirs décisifs** :",
              `1️⃣ **🔥 Éveil Senzu de Fusion** *(bouton dans \`/fusion-synergie\`)* : consomme 1 Senzu pour activer **×${senzuMultStr} XP (écrit & vocal) pendant 2 h** pour **les deux partenaires** *(cumulable jusqu'à 6 h)* + **+${SENZU_FUSION_BOOST_SYNERGY_PTS} pts de Synergie** immédiats !`,
              `2️⃣ **🌿 Don de Senzu au partenaire** *(bouton dans \`/fusion-synergie\`)* : lance 1 Senzu à ton duo pour recharger sa réserve et gagner **+${SENZU_FUSION_GIFT_SYNERGY_PTS} pts de Synergie**.`,
              "3️⃣ **🛡️ Bouclier de série & Sauvetage mutuel** : sauve automatiquement ta série `/daily` en cas d'oubli — et si tu n'as plus de Senzu, **1 Senzu de ton partenaire de Fusion te sauve automatiquement** pour ne jamais casser votre Combo Daily Duo !",
            ].join("\n"),
          ),
          inline: false,
        },
      ],
    },
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // MESSAGE 3 — ESPACE SITE WEB & TOUTES LES COMMANDES CATÉGORISÉES (100 % FR)
  // ═══════════════════════════════════════════════════════════════════════════
  const embedCmdsA: APIEmbed = {
    color: COLOR_GOLD,
    title: "📚 COMMANDES DU BOT — PROGRESSION, QUOTIDIEN, FUSION & JEUX",
    description: [
      `🌐 **Boutique, Inventaire & Studio Carte de Profil :** tout se passe directement sur **[dragonballfr.com/shop](${siteUrl}/shop)** et sur ta page profil **[dragonballfr.com](${siteUrl})** *(fonds rognés, 10 voiles de bannière, 5 layouts, 7 cadres, 5 jauges Kikoha, 13 stats, 62 citations & Top 5 personnages — synchronisés en temps réel sur \`/profil\` et tes rôles Discord !)*`,
    ].join("\n"),
    image: { url: BANNER_COMMANDS },
    fields: ["progression", "economy", "fusion", "dbgames"].map((catId) => {
      const spec = PUBLIC_COMMAND_CATEGORIES.find((c) => c.id === catId)!;
      const lines = categoryLines.get(catId) ?? [];
      return {
        name: spec.title,
        value: clampField(lines.join("\n") || "*Aucune commande active.*"),
        inline: false,
      };
    }),
  };

  const embedCmdsBFields: NonNullable<APIEmbed["fields"]> = [
    "events",
    "games",
    "wiki",
    "utility",
  ].map((catId) => {
    const spec = PUBLIC_COMMAND_CATEGORIES.find((c) => c.id === catId)!;
    const lines = categoryLines.get(catId) ?? [];
    return {
      name: spec.title,
      value: clampField(lines.join("\n") || "*Aucune commande active.*"),
      inline: false,
    };
  });

  if (extraPublicCommands.length > 0) {
    embedCmdsBFields.push({
      name: "✨ Nouvelles commandes (détection automatique)",
      value: clampField(extraPublicCommands.map((c) => formatCommandLine(c)).join("\n")),
      inline: false,
    });
  }

  const embedCmdsB: APIEmbed = {
    color: COLOR_GOLD,
    title: "🐉 COMMANDES DU BOT — ENCYCLOPÉDIE, UTILITAIRES & NOUVEAUTÉS",
    fields: embedCmdsBFields,
    footer: {
      text: `Notice auto-synchronisée • ${totalPublicCount} commandes publiques • Boutique & Profil sur dragonballfr.com`,
    },
  };

  const messagesWithoutTimestamp: GuideNoticeMessagePayload[] = [
    { embeds: msg1Embeds },
    { embeds: msg2Embeds },
    { embeds: [embedCmdsA, embedCmdsB] },
  ];

  const hash = createHash("sha256").update(JSON.stringify(messagesWithoutTimestamp)).digest("hex");

  const finalMessages: GuideNoticeMessagePayload[] = [
    { embeds: msg1Embeds },
    { embeds: msg2Embeds },
    {
      embeds: [
        embedCmdsA,
        {
          ...embedCmdsB,
          timestamp: input.updatedAtIso ?? new Date().toISOString(),
        },
      ],
    },
  ];

  return {
    messages: finalMessages,
    hash,
    publicCommandCount: totalPublicCount,
  };
}
