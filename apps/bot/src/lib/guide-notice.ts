// SPDX-License-Identifier: Apache-2.0
/**
 * Pure builder for the auto-updating Shenron Notice Webhook in `#information`
 * (modeled after the server's Whis info webhook, categorized & live-driven from
 * runtime XP/boost/race/fusion settings and the bot's registered slash commands).
 */
import { createHash } from "node:crypto";
import type { APIEmbed } from "discord.js";
import { RACES, RACE_IDS, type RaceId } from "@aphrody/shenron-config/races";
import { formatXP, type LevelThreshold } from "@aphrody/shenron-config/xp";
import { FUSION_ANNIVERSARIES, FUSION_RANKS } from "~/lib/fusion-synergy";
import { formatMultiplier, type XpBoostConfig } from "~/lib/xp-boosts";

export const GUIDE_NOTICE_DEFAULT_CHANNEL_ID = "1134259551500255354";
export const GUIDE_NOTICE_WEBHOOK_NAME = "Shenron";
export const GUIDE_NOTICE_COLOR = 0xf59e0b; // Or Shenron
export const GUIDE_NOTICE_BANNER_URL = "https://dragonballfr.com/banners/banner-17.jpg";

export interface GuideCommandEntry {
  name: string;
  description: string;
  subcommands?: string[];
  adminOnly?: boolean;
}

export interface GuideNoticeInput {
  messageXp: { min: number; max: number; cooldownMs: number };
  voicePerMinute: number;
  boosts: XpBoostConfig;
  boosterMultiplier: number;
  regen: { xp: number; zeni: number };
  thresholds: readonly LevelThreshold[];
  xpBoostRolesCount: number;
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

/** Commands reserved for staff/moderation/internal tooling — excluded from the public notice. */
const STAFF_OR_INTERNAL_COMMANDS = new Set([
  "admin",
  "ban",
  "clear",
  "clearwarns",
  "config",
  "custom",
  "giveaway",
  "goal",
  "ids",
  "jail",
  "jail-setup",
  "kick",
  "lock",
  "mute",
  "nick",
  "niveau",
  "note",
  "purge",
  "role",
  "scanlate",
  "shop-item",
  "shop-panel",
  "slowmode",
  "stats",
  "succes",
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
  fallbacks?: Record<string, string>;
}

const PUBLIC_COMMAND_CATEGORIES: readonly CommandCategorySpec[] = [
  {
    id: "progression",
    title: "📈 Progression, Niveaux & Profil",
    commands: ["profil", "top", "boosts", "race", "trophees", "invitations", "inviteur", "sstats"],
    fallbacks: {
      profil: "Carte officielle 2× (Studio site synchronisé) & stats complètes",
      top: "Classement général de puissance du serveur",
      boosts: "Détail en direct de tes multiplicateurs d'XP actifs",
      race: "Choisir ta race (bonus XP écrit, vocal, Zéni ou jeux)",
      trophees: "Tes succès par paliers (Bronze → Divin) & progression",
      invitations: "Voir tes invitations sur le serveur",
      inviteur: "Voir qui a invité un membre",
      sstats: "Statistiques globales du serveur",
    },
  },
  {
    id: "economy",
    title: "💰 Économie, Quotidien & Boutique",
    commands: ["daily", "quetes", "shop", "buy", "solde", "inventaire", "eprofil"],
    fallbacks: {
      daily: "Calendrier 7 jours, série quotidienne & Haricots Senzu",
      quetes: "Tes 3 quêtes journalières & coffre bonus 3/3",
      shop: "Boutique du sanctuaire (thèmes, bannières, badges, titres, couleurs)",
      buy: "Acheter un objet de la boutique par clé",
      solde: "Consulter ta fortune de Zénis & statut financier",
      inventaire: "Lister, équiper ou retirer tes objets cosmétiques",
      eprofil: "Personnaliser ta carte, bannière, badge, couleur et titre",
    },
  },
  {
    id: "fusion",
    title: "💫 Union Sacrée — Fusion & Synergie",
    commands: ["fusion", "fusion-synergie", "top-fusions", "defusion"],
    fallbacks: {
      fusion: "Proposer une Fusion sacrée à un partenaire",
      "fusion-synergie": "Rang de Synergie (1 → 5), Combo Daily & quête coop",
      "top-fusions": "Classement des meilleures Fusions du serveur",
      defusion: "Dissoudre ta Fusion active",
    },
  },
  {
    id: "games",
    title: "🎮 Mini-jeux & Divertissement",
    commands: ["arena", "pendu", "morpion", "pfc", "bingo", "scan", "saiyan", "villain"],
    fallbacks: {
      arena: "Lancer Shenron Arena (quiz Budokai en salon vocal)",
      pendu: "Pendu Dragon Ball : trouve le mot avant la fin des Dragon Balls",
      morpion: "Défier un membre au Morpion",
      pfc: "Pierre-Feuille-Ciseaux contre un membre ou le bot",
      bingo: "Deviner le nombre mystère",
      scan: "Scanner le niveau de Ki d'un membre au scouter",
      saiyan: "Mesurer le sang Saiyan d'un membre",
      villain: "Mesurer le niveau de malveillance façon Freezer",
    },
  },
  {
    id: "wiki",
    title: "🐉 Encyclopédie Dragon Ball, Canon & Archives",
    commands: ["ask", "wiki", "canon", "databooks", "races", "planete", "gallery"],
    fallbacks: {
      ask: "Poser une question sur Dragon Ball (IA sourcée Shenron)",
      wiki: "Consulter la fiche d'un personnage ou d'une transformation",
      canon: "Arbitre de canonicité sourcé (Toriyama, manga, databooks)",
      databooks: "Catalogue, fiches et recherche dans les databooks officiels",
      races: "Explorer les personnages par race",
      planete: "Fiche encyclopédique d'une planète",
      gallery: "Rechercher des visuels, vidéos et SVG dans la galerie TV",
    },
  },
  {
    id: "utility",
    title: "🛠️ Utilitaires, Vocal & Communauté",
    commands: ["help", "notifs", "voc", "ticket", "close", "notif-tiktok", "report"],
    fallbacks: {
      help: "Ouvrir le centre d'aide interactif Shenron",
      notifs: "Choisir comment recevoir tes notifications Shenron",
      voc: "Gérer ton salon vocal temporaire",
      ticket: "Ajouter ou retirer un membre dans ton ticket",
      close: "Fermer le ticket courant",
      "notif-tiktok": "S'abonner / se désabonner aux alertes TikTok",
      report: "Signaler un bug, une erreur ou un manque sur le site/bot",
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

function formatCommandLine(cmd: GuideCommandEntry, fallbackDesc?: string): string {
  const rawDesc = (cmd.description || fallbackDesc || "").trim();
  const cleanDesc = rawDesc.length > 88 ? `${rawDesc.slice(0, 87).trimEnd()}…` : rawDesc;
  const subs =
    cmd.subcommands && cmd.subcommands.length > 0
      ? ` *(${cmd.subcommands.slice(0, 4).join(" · ")}${cmd.subcommands.length > 4 ? "…" : ""})*`
      : "";
  return `• \`/${cmd.name}\`${subs} — ${cleanDesc}`;
}

function formatRaceLine(id: RaceId, cfg: XpBoostConfig, regen: { xp: number; zeni: number }): string {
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
      `Zenkai **${formatMultiplier(cfg.zenkai.multiplier)}** (${cfg.zenkai.minutes} min après palier)`,
    );
  }
  if (def.regen) {
    parts.push(`Régén **+${formatXP(regen.xp, "fr")} XP** & **+${regen.zeni} Ƶ**/jour`);
  }
  if (def.zeni > 1) {
    parts.push(`**+${pct(def.zeni - 1)} % Zéni** sur tous les gains`);
  }
  if (def.gameZeni > 1) {
    parts.push(`**+${pct(def.gameZeni - 1)} % Zéni** aux mini-jeux`);
  }
  return `${def.emoji} **${def.name}** — ${parts.join(" · ") || def.perk}`;
}

/** Builds all categorized embeds for the Shenron Notice Webhook and computes a stable content hash. */
export function buildGuideNoticeMessages(input: GuideNoticeInput): BuiltGuideNotice {
  const siteUrl = (input.siteUrl ?? "https://dragonballfr.com").replace(/\/+$/, "");
  const { boosts, messageXp, voicePerMinute, boosterMultiplier, regen, thresholds } = input;
  const sortedThresholds = [...thresholds].toSorted((a, b) => a.level - b.level);
  const firstLvl = sortedThresholds[0]?.level ?? 1;
  const maxLvl = sortedThresholds.at(-1)?.level ?? 50;
  const cooldownSec = Math.max(1, Math.round(messageXp.cooldownMs / 1000));

  // Filter public commands cleanly and deduplicate by name
  const publicMap = new Map<string, GuideCommandEntry>();
  for (const cmd of input.commands) {
    const key = cmd.name.trim().toLowerCase();
    if (!key || cmd.adminOnly || STAFF_OR_INTERNAL_COMMANDS.has(key)) continue;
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
        lines.push(formatCommandLine(live, cat.fallbacks?.[cmdName]));
      } else if (cat.fallbacks?.[cmdName]) {
        lines.push(formatCommandLine({ name: cmdName, description: cat.fallbacks[cmdName]! }));
      }
    }
    categoryLines.set(cat.id, lines);
  }

  // Auto-discover any newly added public command not yet listed in a category above
  const extraPublicCommands = [...publicMap.values()]
    .filter((c) => !categorizedNames.has(c.name))
    .toSorted((a, b) => a.name.localeCompare(b.name));

  const totalPublicCount = Math.max(
    publicMap.size,
    [...categoryLines.values()].reduce((acc, l) => acc + l.length, 0) + extraPublicCommands.length,
  );

  // ── Concrete formula example (uses real live base values) ──
  const exBase = messageXp.max;
  const exRace = boosts.race.saiyan.message;
  const exNight = boosts.night.enabled ? boosts.night.messageMultiplier : 1;
  const exMult = Math.min(boosts.maxMultiplier, boosterMultiplier * exRace * exNight);
  const exGain = Math.floor(exBase * exMult);

  const nightLine = boosts.night.enabled
    ? `• **Boost de Nuit** (${boosts.night.startHour} h → ${boosts.night.endHour} h · \`${boosts.night.timezone}\`) : écrit **${formatMultiplier(boosts.night.messageMultiplier)}**, vocal **${formatMultiplier(boosts.night.voiceMultiplier)}**`
    : "• **Boost de Nuit** : actuellement désactivé";

  const sleepLine =
    boosts.sleepcall.enabled && boosts.night.enabled
      ? `• **Sleepcall** (la nuit dès **${boosts.sleepcall.minMembers}** membres) : **${formatMultiplier(boosts.sleepcall.multiplier)}** pour tous — *micro et casque coupés inclus* !`
      : "• **Sleepcall** : actuellement désactivé";

  const groupLine = `• **Vocal en groupe** : **+${pct(boosts.group.bonusPerMember)} %** par membre supplémentaire, jusqu'à **${formatMultiplier(boosts.group.maxMultiplier)}**`;
  const boosterLine = `• **Booster Discord & Rôles de palier** : Booster **${formatMultiplier(boosterMultiplier)}** · **${input.xpBoostRolesCount}** rôles de paliers actifs (chaque palier débloqué augmente ton multiplicateur pour suivre la courbe exponentielle)`;

  // ── MESSAGE 1 : Présentation + Niveaux & Calculs + Races + Fusion & Récompenses ──
  const msg1Embeds: APIEmbed[] = [
    {
      color: GUIDE_NOTICE_COLOR,
      title: "🐉 NOTICE OFFICIELLE — LE BOT SHENRON",
      description: [
        "Bienvenue dans le guide complet du **bot Shenron** et de son écosystème relié en temps réel à **[dragonballfr.com](" +
          siteUrl +
          ")**.",
        "",
        "Cette notice détaille le **système d'XP et de niveaux**, tous les **boosts et formules de calcul**, les **races**, la **Fusion**, les **cartes de profil** ainsi que l'ensemble des **commandes par catégorie**.",
      ].join("\n"),
      image: { url: GUIDE_NOTICE_BANNER_URL },
      footer: {
        text: "Notice officielle Shenron • Mise à jour automatique à chaque ajout ou réglage du serveur",
      },
    },
    {
      color: GUIDE_NOTICE_COLOR,
      title: "📈 SYSTÈME DE NIVEAUX, BOOSTS & FORMULES DE CALCUL",
      fields: [
        {
          name: "💬 Gains à l'écrit",
          value: clampField(
            [
              `• Base : **${formatXP(messageXp.min, "fr")} à ${formatXP(messageXp.max, "fr")} XP** / message`,
              `• Cooldown : **1 gain / ${cooldownSec} s**`,
              `• Courbe : **Niv. ${firstLvl} → Niv. ${maxLvl}** (exponentielle)`,
            ].join("\n"),
          ),
          inline: true,
        },
        {
          name: "🎙️ Gains en vocal",
          value: clampField(
            [
              `• Base : **${formatXP(voicePerMinute, "fr")} XP / min**`,
              `• Seuil actif : dès **${boosts.voice.minMembers}** membre(s)`,
              `• Micro coupé : **${pct(boosts.voice.mutedRatio)} %** · Casque : **${pct(boosts.voice.deafenedRatio)} %**`,
            ].join("\n"),
          ),
          inline: true,
        },
        {
          name: "🧮 Formule exacte & règles d'or",
          value: clampField(
            [
              "**Écrit :** `base × min(plafond, max(rôle, booster) × race × Zenkai × nuit)`",
              "**Vocal :** `base × min(plafond, max(rôle, booster) × race × Zenkai × groupe × nuit/sleepcall) × statut micro`",
              "",
              `• **Rôle & Booster ne se cumulent pas** : le bot prend automatiquement le **meilleur** des deux.`,
              `• **Éligibilité stricte** : un rôle de palier compte uniquement si tu as atteint son niveau et qu'il correspond à **ta race**.`,
              `• **Plafond cumulé :** \`${formatCompactMult(boosts.maxMultiplier)}\` · *Exemple (Saiyan + Booster${boosts.night.enabled ? " + Nuit" : ""}) : ${exBase} × ${formatMultiplier(exMult)} = **${formatXP(exGain, "fr")} XP**/msg.*`,
            ].join("\n"),
          ),
          inline: false,
        },
        {
          name: "⚡ Boosts actifs sur le serveur",
          value: clampField([groupLine, nightLine, sleepLine, boosterLine].join("\n")),
          inline: false,
        },
      ],
      footer: {
        text: "Astuce : tape /boosts à tout moment pour consulter ton multiplicateur personnel en direct !",
      },
    },
    {
      color: GUIDE_NOTICE_COLOR,
      title: "🧬 LES 6 RACES & LEURS BONUS PASSIFS",
      description: clampField(
        [
          "Choisis ta race avec **`/race`** : elle détermine tes **rôles de transformation** à chaque palier et t'octroie un bonus permanent adapté à ta façon de jouer.",
          "",
          ...RACE_IDS.map((id) => formatRaceLine(id, boosts, regen)),
        ].join("\n"),
        3900,
      ),
    },
    {
      color: GUIDE_NOTICE_COLOR,
      title: "💫 FUSION, RÉCOMPENSES & CARTE DE PROFIL",
      fields: [
        {
          name: "💫 Union Sacrée (Fusion · Rangs 1 → 5)",
          value: clampField(
            [
              `• Fusionne avec un partenaire via \`/fusion\` et progresse sur **${FUSION_RANKS.length} rangs de Synergie** (*${FUSION_RANKS[0]!.name}* **${pct(FUSION_RANKS[0]!.shareRatio)} %** → *${FUSION_RANKS.at(-1)!.name}* **${pct(FUSION_RANKS.at(-1)!.shareRatio)} %** d'XP & Zéni partagés).`,
              `• **Combo Daily en duo**, **quête coopérative hebdomadaire**, partage de **Haricots Senzu** et anniversaires (**${FUSION_ANNIVERSARIES.map((a) => `${a.days} j`).join(" · ")}**).`,
            ].join("\n"),
          ),
          inline: false,
        },
        {
          name: "🎁 Quotidien, Quêtes & Trophées",
          value: clampField(
            [
              "• **`/daily`** : calendrier 7 jours progressif + **Haricots Senzu** pour sauver ta série.",
              "• **`/quetes`** : 3 quêtes journalières + coffre bonus 3/3.",
              "• **`/trophees`** : succès à paliers (Bronze → Divin) & récompenses Zéni/XP.",
              "• **`/notifs`** : choisis tes alertes (salon, MP, digest ou silence).",
            ].join("\n"),
          ),
          inline: true,
        },
        {
          name: "🖼️ Carte & Studio Web Temps Réel",
          value: clampField(
            [
              `• Personnalise ta carte sur **[dragonballfr.com](${siteUrl})** ou via \`/eprofil\` & \`/shop\`.`,
              "• Fonds rognés (épisodes, mangas, databooks), **10 voiles de bannière**, **5 layouts**, **7 cadres**, **5 jauges Kikoha**, **13 stats**, **62 citations** & **Top 5 personnages** synchronisés en direct sur **`/profil`** !",
            ].join("\n"),
          ),
          inline: true,
        },
      ],
    },
  ];

  // ── MESSAGE 2 : Toutes les commandes catégorisées (auto-découverte incluse) ──
  const embedCmdsA: APIEmbed = {
    color: GUIDE_NOTICE_COLOR,
    title: "📚 COMMANDES DU BOT — PROGRESSION, ÉCONOMIE, FUSION & JEUX",
    fields: ["progression", "economy", "fusion", "games"].map((catId) => {
      const spec = PUBLIC_COMMAND_CATEGORIES.find((c) => c.id === catId)!;
      const lines = categoryLines.get(catId) ?? [];
      return {
        name: spec.title,
        value: clampField(lines.join("\n") || "*Aucune commande active.*"),
        inline: false,
      };
    }),
  };

  const embedCmdsBFields: NonNullable<APIEmbed["fields"]> = ["wiki", "utility"].map((catId) => {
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
    color: GUIDE_NOTICE_COLOR,
    title: "🐉 COMMANDES DU BOT — ENCYCLOPÉDIE, UTILITAIRES & NOUVEAUTÉS",
    fields: embedCmdsBFields,
    footer: {
      text: `Notice auto-synchronisée • ${totalPublicCount} commandes publiques • dragonballfr.com`,
    },
  };

  const messagesWithoutTimestamp: GuideNoticeMessagePayload[] = [
    { embeds: msg1Embeds },
    { embeds: [embedCmdsA, embedCmdsB] },
  ];

  const hash = createHash("sha256")
    .update(JSON.stringify(messagesWithoutTimestamp))
    .digest("hex");

  // Attach live timestamp only AFTER hashing so unchanged sync checks never trigger spurious edits
  const finalMessages: GuideNoticeMessagePayload[] = [
    { embeds: msg1Embeds },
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
