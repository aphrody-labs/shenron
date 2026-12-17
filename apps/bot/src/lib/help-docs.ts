// SPDX-License-Identifier: Apache-2.0
/**
 * Complete documentation library for the interactive `/help` center:
 *   - Thematic documentation guides covering every Shenron system (what's new, levels & formulas,
 *     races & Fusion/Senzu, RPG Webhook & DB combat, events & Gacha, Wiki/PWS/Canon, voice &
 *     tickets, and staff Mod Pro / AutoMod / separated logs).
 *   - Category primers shown at the top of each category view.
 *   - Detailed per-command documentation cards (usage, mechanics, examples, tips) for `/help command:<name>`.
 */
import type { BotLang } from "~/lib/i18n";
import type { Accent } from "~/ui";

export type HelpDocId =
  | "whats-new"
  | "levels"
  | "races-fusion"
  | "rpg-combat"
  | "events-gacha"
  | "wiki-pws"
  | "voice-tickets"
  | "staff-mod";

export interface HelpDocGuide {
  id: HelpDocId;
  icon: string;
  accent: Accent;
  modOnly?: boolean;
  title: Record<BotLang, string>;
  summary: Record<BotLang, string>;
  sections: Record<BotLang, readonly string[]>;
}

export interface CommandDocEntry {
  summary: string;
  mechanics: string;
  examples: readonly string[];
  tip?: string;
  guideId?: HelpDocId;
}

/**
 * 8 full documentation guides selectable directly in `/help` (second select menu)
 * or via `/help guide:<topic>`. Every guide stays well under Discord's 4,000-char V2 limit.
 */
export const HELP_DOC_GUIDES: readonly HelpDocGuide[] = [
  {
    id: "whats-new",
    icon: "✨",
    accent: "brand",
    title: {
      fr: "Nouveautés Shenron — Tour d'horizon",
      en: "What's new in Shenron — Overview",
      ja: "Shenron の新機能 — 概要",
    },
    summary: {
      fr: "Toutes les dernières fonctionnalités déployées sur le serveur",
      en: "All recently shipped features on the server",
      ja: "サーバーに導入された最新機能のまとめ",
    },
    sections: {
      fr: [
        "**⚔️ Chroniques RPG sur 1 seul Webhook (`/rpg`)**",
        "• Un hub Webhook persistant par salon avec carte Skia 2×, choix narratifs Dragon Ball, combats tactiques au tour par tour, Reliques, niveaux RPG et vrais gains d'XP & Zénis.",
        "",
        "**🏯 Jeux liés à ton vrai Niveau Discord & Arène (`/tower`, `/gravity`, `/arena`, `/budokai`)**",
        "• **Tour de Karin** (10 étages + bouton Étage suivant), **Salle de Gravité ×100** (risque progressif + rejouer), **Arène Blitz** (5 manches rapides directement dans Discord) et **Tenkaichi Budokai** (remplissage IA DBZ, paris 250 Ƶ et remboursement sur annulation).",
        "",
        "**🖱️ Menus Contextuels Clic Droit & Télémétrie**",
        "• Clic droit sur un message → **Vérifier le canon** ; clic droit sur un membre → **Profil Dragon Ball FR** ou **Scanner le Ki (Scouter)** ; et `/admin health` pour le diagnostic temps réel du bot.",
        "",
        "**📊 Classement PWS & Comparateur (`/pws`, `/vs`)**",
        "• Consulte le rang officiel PWS d'un combattant ou compare deux personnages en direct depuis `dragonballfr.com/pws`.",
        "",
        "**☄️ Suite d'engagement & Collection**",
        "• Boss Mondial `/raid`, chasse aux `/dragonballs`, `/race-war`, `/weekly-challenge`, `/budokai` (tournois + paris), Gacha `/capsule-pull` & `/capsule-box` (60 cartes + Pity), `/chamber` et `/debate`.",
        "",
        "**🎙️ Vocal Tempo v2, Tickets Beerus v2 & Utilitaires**",
        "• Panneau vocal complet (`/voc`), tickets cloisonnés par hiérarchie (5 catégories), sondages live (`/poll`), rappels (`/remind`), carte de bienvenue Skia 2×, Mod Pro (`/tempban`, `/lockdown`, `/dossier`), AutoMod Shield et logs séparés.",
      ],
      en: [
        "**⚔️ Single-Webhook Dragon Ball RPG (`/rpg`)**",
        "• Persistent channel Webhook hub with 2× Skia cards, branching Dragon Ball events, turn-based boss fights, Relics, and real server XP + Zeni.",
        "",
        "**🏯 Level-Scaled Games (`/tower`, `/gravity`)**",
        "• **Korin's Tower** (10 floors unlocked by your Discord level) and **Gravity Room ×100** push-your-luck training.",
        "",
        "**📊 Official PWS Rankings & Versus (`/pws`, `/vs`)**",
        "• Live power-scaling lookup and head-to-head comparison synced with `dragonballfr.com/pws`.",
        "",
        "**☄️ Community Engagement & Collection**",
        "• World Boss `/raid`, `/dragonballs` hunt, `/race-war`, `/weekly-challenge`, `/budokai` tournaments, `/capsule-pull` / `/capsule-box` (60 cards + Pity), `/chamber`, and `/debate`.",
        "",
        "**🎙️ Voice Tempo v2, Beerus Tickets v2 & Utilities**",
        "• Full temporary voice panel (`/voc`), tiered Beerus support tickets, live `/poll`, `/remind`, 2× Skia welcome cards, Mod Pro, AutoMod Shield, and separated server logs.",
      ],
      ja: [
        "**⚔️ シングルWebhook RPG (`/rpg`)**",
        "• チャンネル常設Webhookで分岐イベント・ターン制ボス戦・遺物・サーバーXP＆ゼニ獲得が完結。",
        "",
        "**🏯 レベル連動ゲーム (`/tower`, `/gravity`)**",
        "• Discordレベルで解放されるカリン塔（全10階）と重力室×100。",
        "",
        "**📊 公式PWSランキング＆比較 (`/pws`, `/vs`)**",
        "• `dragonballfr.com/pws` 連動の最新順位検索と2キャラ比較。",
        "",
        "**☄️ コミュニティ＆コレクション**",
        "• `/raid`、`/dragonballs`、`/race-war`、`/weekly-challenge`、`/budokai`、`/capsule-pull`（60種＋天井）、`/chamber`、`/debate`。",
        "",
        "**🎙️ ボイスv2・ビルスチケットv2・便利機能**",
        "• 一時ボイス管理 (`/voc`)、階層別チケット、`/poll`、`/remind`、Mod Pro・AutoMod・分類ログ。",
      ],
    },
  },
  {
    id: "levels",
    icon: "📈",
    accent: "level",
    title: {
      fr: "Guide — Niveaux, XP, Boosts & Formules",
      en: "Guide — Levels, XP, Boosts & Formulas",
      ja: "ガイド — レベル・XP・ブースト計算式",
    },
    summary: {
      fr: "Courbe Niv. 1→50, rôles de paliers, vocal, nuit, sleepcall et /profil",
      en: "Level 1→50 curve, tier roles, voice, night, sleepcall and /profil",
      ja: "レベル1〜50曲線・ロール倍率・ボイス・夜間・スリープコール",
    },
    sections: {
      fr: [
        "**💬 Activité Écrite & 🎙️ Activité Vocale**",
        "• Chaque message rapporte un gain d'XP de base (avec cooldown anti-spam) ; chaque minute en vocal rapporte de l'XP dès qu'il y a au moins 2 membres.",
        "• La courbe est **exponentielle (Niv. 1 → Niv. 50)** : chaque palier débloque un rôle de transformation de ta race et un multiplicateur d'XP plus élevé.",
        "",
        "**📐 Formules exactes**",
        "• **Écrit :** `base × min(plafond, max(rôle, booster) × race × Zenkai × nuit) × Éveil Senzu`",
        "• **Vocal :** `base × min(plafond, max(rôle, booster) × race × Zenkai × groupe × nuit/sleepcall) × micro × Éveil Senzu`",
        "",
        "**🚀 Règles importantes**",
        "• **Rôle vs Server Booster :** le bot applique **le plus élevé des deux** (non cumulés) ; seuls les rôles de ta race actuelle et de ton niveau comptent.",
        "• **Groupe & Nuit / Sleepcall :** chaque membre supplémentaire en vocal ajoute un bonus de groupe ; la nuit, le mode **Sleepcall** permet de gagner **100 %** même micro/casque coupé.",
        "• Tape **`/boosts`** pour voir ton multiplicateur personnel en direct et **`/profil`** pour ta carte 2× synchronisée avec le Studio sur `dragonballfr.com/shop`.",
      ],
      en: [
        "**💬 Text & 🎙️ Voice Activity**",
        "• Messages grant base XP (with anti-spam cooldown); voice channels grant XP every minute when at least 2 members are present.",
        "• Progression follows an **exponential curve (Lv. 1 → Lv. 50)**: each milestone grants your race transformation role and a higher XP multiplier.",
        "",
        "**📐 Exact Formulas**",
        "• **Text:** `base × min(cap, max(role, booster) × race × Zenkai × night) × Senzu Awakening`",
        "• **Voice:** `base × min(cap, max(role, booster) × race × Zenkai × group × night/sleepcall) × mic × Senzu Awakening`",
        "",
        "**🚀 Key Rules**",
        "• **Role vs Server Booster:** the highest of the two applies; only tier roles matching your current race and level count.",
        "• **Group & Sleepcall:** extra voice members stack a group bonus; during night **Sleepcall**, muted/deafened members still earn **100%**.",
        "• Run **`/boosts`** for your live multiplier breakdown and **`/profil`** for your 2× Studio card synced with `dragonballfr.com`.",
      ],
      ja: [
        "**💬 テキスト＆🎙️ ボイス活動**",
        "• メッセージ（スパム防止クールダウン付き）と2人以上のボイス通話で毎分XPを獲得。",
        "• **指数カーブ（Lv.1→50）** に沿って種族変身ロールと高倍率ブーストが自動解放されます。",
        "",
        "**📐 計算式**",
        "• **チャット:** `基礎 × min(上限, max(ロール, ブースター) × 種族 × 全開 × 夜間) × 仙豆覚醒`",
        "• **ボイス:** `基礎 × min(上限, max(ロール, ブースター) × 種族 × 全開 × グループ × 夜間/スリープコール) × マイク × 仙豆覚醒`",
        "",
        "**🚀 ポイント**",
        "• ロール倍率とサーバーブースターは高い方を適用。夜間スリープコール中はミュートでも100％獲得。",
        "• **`/boosts`** で現在倍率、**`/profil`** でサイト連動の2×カードを確認できます。",
      ],
    },
  },
  {
    id: "races-fusion",
    icon: "💫",
    accent: "economy",
    title: {
      fr: "Guide — 6 Races, Fusion & Haricots Senzu",
      en: "Guide — 6 Races, Fusion & Senzu Beans",
      ja: "ガイド — 6種族・フュージョン・仙豆",
    },
    summary: {
      fr: "Passifs des races, 5 rangs de Synergie, quêtes coop et 3 pouvoirs Senzu",
      en: "Race passives, 5 Synergy ranks, co-op quests and 3 Senzu powers",
      ja: "種族パッシブ・シナジーランク5段階・協力クエスト・仙豆の3効果",
    },
    sections: {
      fr: [
        "**🧬 Les 6 Races (`/race`)**",
        "• **Saiyan** : boost écrit + **Zenkai** temporaire après chaque passage de niveau.",
        "• **Namek** : régénération quotidienne fixe d'XP et de Zénis.",
        "• **Cyborg / Humain / Majin / Démon du Froid** : spécialisations XP vocal, écrit, Zénis globaux ou bonus sur les mini-jeux.",
        "",
        "**⚡ Union Sacrée — Fusion (`/fusion`, `/fusion-synergie`, `/top-fusions`)**",
        "• **5 Rangs de Synergie** (partage croissant d'XP et Zénis jusqu'à **25 %**).",
        "• **Combo `/daily` Duo** (+30 % Zénis + 1 Senzu chacun tous les 7 jours), minutes vocales ensemble, **quête coop hebdomadaire** et **anniversaires de Fusion**.",
        "",
        "**🌿 Les 3 pouvoirs des Haricots Senzu**",
        "• **1. Éveil Senzu** *(bouton dans `/fusion-synergie`)* : **×1,5 XP** écrit & vocal pendant **2 h** pour le duo (cumulable jusqu'à 6 h) + points de Synergie.",
        "• **2. Don de Senzu** : offre 1 Senzu à ton partenaire pour recharger sa réserve + points de Synergie.",
        "• **3. Bouclier & Sauvetage mutuel** : protège automatiquement ta série `/daily` en cas d'oubli (ton partenaire te sauve si ta réserve est vide !).",
      ],
      en: [
        "**🧬 The 6 Races (`/race`)**",
        "• **Saiyan:** chat XP boost + temporary **Zenkai** after every level-up.",
        "• **Namekian:** flat daily XP and Zeni regeneration.",
        "• **Android / Human / Majin / Frieza Clan:** tailored bonuses for voice XP, text XP, global Zeni, or mini-game Zeni.",
        "",
        "**⚡ Sacred Fusion (`/fusion`, `/fusion-synergie`, `/top-fusions`)**",
        "• **5 Synergy Ranks** (up to **25%** XP/Zeni sharing).",
        "• **Duo `/daily` Combo** (+30% Zeni + 1 Senzu each every 7 days), duo voice tracking, **weekly co-op quest**, and Fusion anniversaries.",
        "",
        "**🌿 The 3 Senzu Bean Powers**",
        "• **1. Senzu Awakening** *(in `/fusion-synergie`)*: **×1.5 XP** (text & voice) for **2 h** for both partners (stackable up to 6 h).",
        "• **2. Senzu Gift:** send 1 Senzu to your partner + instant Synergy points.",
        "• **3. Mutual Streak Shield:** automatically saves your `/daily` streak — even using your partner's Senzu if yours is empty.",
      ],
      ja: [
        "**🧬 6つの種族 (`/race`)**",
        "• サイヤ人（レベルアップ後全開ブースト）、ナメック星人（毎日固定XP＆ゼニ回復）、人造人間・地球人・魔人・フリーザ一族それぞれの固有ボーナス。",
        "",
        "**⚡ フュージョン＆シナジー (`/fusion`, `/fusion-synergie`, `/top-fusions`)**",
        "• **5段階シナジーランク**（最大25％XP/ゼニ共有）、デュオ`/daily`コンボ、週間協力クエスト、記念日報酬。",
        "",
        "**🌿 仙豆の3つの効果**",
        "• **1. 仙豆覚醒**：ペア両方に2時間 **×1.5 XP**（最大6時間延長）。",
        "• **2. 仙豆ギフト**：相方に仙豆を贈りシナジー獲得。",
        "• **3. 連続ログイン保護**：`/daily` 忘れを自動保護（相方の仙豆でも救済）。",
      ],
    },
  },
  {
    id: "rpg-combat",
    icon: "⚔️",
    accent: "games",
    title: {
      fr: "Guide — RPG Webhook, Tour, Gravité & Budokai",
      en: "Guide — Webhook RPG, Tower, Gravity & Budokai",
      ja: "ガイド — RPG・カリン塔・重力室・武道会",
    },
    summary: {
      fr: "Mode d'emploi du /rpg, Tour de Karin, Gravité ×100, Duels & Tournois",
      en: "How to play /rpg, Korin's Tower, Gravity ×100, Duels & Tournaments",
      ja: "/rpg・カリン塔・重力室・決闘・天下一武道会の遊び方",
    },
    sections: {
      fr: [
        "**🗺️ Chroniques RPG Dragon Ball (`/rpg`)**",
        "• Tout se joue sur **un seul Webhook persistant** par salon (`Shenron · Chroniques RPG`).",
        "• Clique sur les boutons du hub pour **Explorer** (événements narratifs à choix multiples), **Combattre** des ennemis et Boss de zone au tour par tour (Attaque, Ki Spécial, Garde, Senzu), équiper tes **Reliques** et changer de zone.",
        "• Chaque victoire fait monter ton **niveau RPG** et crédite de vrais **XP + Zénis** sur le serveur !",
        "",
        "**🏯 Tour de Karin (`/tower`) & 🪐 Salle de Gravité (`/gravity`)**",
        "• **`/tower`** : 10 étages progressifs débloqués et renforcés par ton **vrai Niveau Discord** (Zénis + Senzu).",
        "• **`/gravity`** : augmente la gravité pas à pas pour multiplier la récompense — encaisse avant la surcharge !",
        "",
        "**🥊 Combats PvP & Tournois (`/duel`, `/fusion-duel`, `/budokai`)**",
        "• **`/duel`** : combat tactique PvP ou IA avec carte Skia VS, Ki, Ultime de race, mise Zénis et classement ELO.",
        "• **`/fusion-duel`** : duel 2v2 entre deux Fusions (bonus Synergie + Senzu en combat).",
        "• **`/budokai`** : tournois automatisés avec arbre Canvas et paris en Zénis.",
      ],
      en: [
        "**🗺️ Dragon Ball Chronicles RPG (`/rpg`)**",
        "• Runs inside **one persistent channel Webhook** (`Shenron · Chroniques RPG`).",
        "• Use the hub buttons to **Explore** branching Dragon Ball events, fight turn-based **Boss battles** (Strike, Ki Special, Guard, Senzu), equip **Relics**, and unlock zones.",
        "• Every victory raises your RPG level and grants real server **XP + Zeni**.",
        "",
        "**🏯 Korin's Tower (`/tower`) & 🪐 Gravity Room (`/gravity`)**",
        "• **`/tower`**: 10 floors unlocked and scaled by your real **Discord level**.",
        "• **`/gravity`**: push gravity higher for bigger multipliers — cash out before overload!",
        "",
        "**🥊 PvP Combat & Tournaments (`/duel`, `/fusion-duel`, `/budokai`)**",
        "• **`/duel`**: tactical PvP/AI battle with 2× Skia VS card, Ki, race Ultimate, Zeni stakes & ELO.",
        "• **`/fusion-duel`**: 2v2 Fusion showdown with Synergy & Senzu support.",
        "• **`/budokai`**: automated Tenkaichi brackets with Canvas trees and Zeni betting.",
      ],
      ja: [
        "**🗺️ ドラゴンボールRPG (`/rpg`)**",
        "• チャンネル常設Webhookで探索イベント・ターン制ボス戦・遺物装備・ゾーン解放を楽しめます。勝利でサーバーXPとゼニを獲得！",
        "",
        "**🏯 カリン塔 (`/tower`) & 🪐 重力室 (`/gravity`)**",
        "• Discordレベル連動の全10階挑戦と、過負荷前に回収する重力トレーニング。",
        "",
        "**🥊 PvP・トーナメント (`/duel`, `/fusion-duel`, `/budokai`)**",
        "• Skia VSカード付き決闘（ELO・ゼニ賭け）、2v2フュージョン戦、天下一武道会トーナメント。",
      ],
    },
  },
  {
    id: "events-gacha",
    icon: "☄️",
    accent: "economy",
    title: {
      fr: "Guide — Raids, Dragon Balls, Guerre & Gacha",
      en: "Guide — Raids, Dragon Balls, Race War & Gacha",
      ja: "ガイド — レイド・ドラゴンボール・種族戦・ガチャ",
    },
    summary: {
      fr: "Boss Mondial, 7 Dragon Balls, Guerre des Races, 60 cartes & Salle du Temps",
      en: "World Boss, 7 Dragon Balls, Race War, 60-card Gacha & Time Chamber",
      ja: "ワールドボス・7つの玉・種族戦・60種ガチャ・精神と時の部屋",
    },
    sections: {
      fr: [
        "**👹 Boss Mondial (`/raid`) & 🐉 7 Dragon Balls (`/dragonballs`)**",
        "• **`/raid`** : frappe le Boss du serveur en équipe (Genki Dama, Spéciale de Race, Combo Fusion, Senzu) à travers plusieurs phases de PV.",
        "• **`/dragonballs`** : récupère les boules qui tombent sur le serveur ; à 7/7, invoque Shenron pour un **Vœu Collectif** (XP ×2, pluie de Zénis ou Senzu).",
        "",
        "**⚔️ Guerre des Races (`/race-war`) & 📜 Défi Hebdo (`/weekly-challenge`)**",
        "• Chaque activité fait marquer des points à ta faction (score normalisé) : la race gagnante obtient **+10 % Zénis** la semaine suivante.",
        "• Complète l'objectif communautaire hebdomadaire pour ouvrir le coffre collectif.",
        "",
        "**🎰 Gacha Capsule Corp (`/capsule-pull`, `/capsule-box`)**",
        "• **60 cartes** de N à **LR ULTRA**, 100 % en Zénis, avec **compteur Pity** garanti et échanges entre membres.",
        "",
        "**⏳ Salle de l'Esprit (`/chamber`) & 🗣️ Débat du Jour (`/debate`)**",
        "• Réclame des coffres après **1 h / 3 h / 6 h** de vocal continu et vote au débat quotidien (+50 Ƶ + fil dédié).",
      ],
      en: [
        "**👹 World Boss (`/raid`) & 🐉 7 Dragon Balls (`/dragonballs`)**",
        "• **`/raid`**: team up against multi-phase World Bosses using Spirit Bomb, Race Specials, Fusion Combos, and Senzu.",
        "• **`/dragonballs`**: catch random Dragon Ball drops; at 7/7, summon Shenron for a server-wide wish (2× XP, Zeni rain, or Senzu).",
        "",
        "**⚔️ Race War (`/race-war`) & 📜 Weekly Challenge (`/weekly-challenge`)**",
        "• Every action earns normalized faction points; the winning race claims **+10% Zeni** next week.",
        "• Hit the shared weekly target to unlock the community reward chest.",
        "",
        "**🎰 Capsule Corp Gacha (`/capsule-pull`, `/capsule-box`)**",
        "• **60 collectible cards** (N → LR ULTRA), 100% Zeni-based, with guaranteed **Pity** and player trades.",
        "",
        "**⏳ Time Chamber (`/chamber`) & 🗣️ Daily Debate (`/debate`)**",
        "• Claim chests at **1 h / 3 h / 6 h** continuous voice and vote in the daily debate (+50 Zeni).",
      ],
      ja: [
        "**👹 ワールドボス (`/raid`) & 🐉 ドラゴンボール (`/dragonballs`)**",
        "• 全員協力の多段階レイドと、7つ集めてサーバー全体バフを叶える神龍の願い。",
        "",
        "**⚔️ 種族戦 (`/race-war`) & 📜 週間チャレンジ (`/weekly-challenge`)**",
        "• 6種族対抗の週間ランキング（優勝種族は翌週ゼニ+10%）と全体目標宝箱。",
        "",
        "**🎰 カプセルガチャ (`/capsule-pull`, `/capsule-box`)**",
        "• ゼニ限定の全60種カード（天井システム・交換対応）。",
        "",
        "**⏳ 精神と時の部屋 (`/chamber`) & 🗣️ 今日の討論 (`/debate`)**",
        "• 連続ボイス1h/3h/6h報酬と毎日の投票イベント。",
      ],
    },
  },
  {
    id: "wiki-pws",
    icon: "📜",
    accent: "lore",
    title: {
      fr: "Guide — Encyclopédie, PWS, Canon & Site Web",
      en: "Guide — Encyclopedia, PWS, Canon & Website",
      ja: "ガイド — 百科事典・PWS・正史・公式サイト",
    },
    summary: {
      fr: "IA sourcée /ask, classement /pws & /vs, /canon, /databooks et Studio site",
      en: "Sourced AI /ask, /pws & /vs rankings, /canon, /databooks and web Studio",
      ja: "出典付きAI /ask・/pws・/vs・正史判定・データブック・サイト連携",
    },
    sections: {
      fr: [
        "**🐉 Savoir Dragon Ball sourcé (`/ask`, `/wiki`, `/races`, `/planete`, `/gallery`)**",
        "• **`/ask`** : pose n'importe quelle question — Shenron répond en s'appuyant sur le manga original, les databooks officiels et les déclarations d'Akira Toriyama.",
        "• **`/wiki`**, **`/races`**, **`/planete`** & **`/gallery`** : fiches complètes, filtres par race et recherche dans la médiathèque officielle.",
        "",
        "**📊 Classement PWS officiel (`/pws`, `/vs`)**",
        "• **`/pws <personnage>`** : rang exact, palier VSBW/DBFR, saga, Battle Power officiel et justification sourcée depuis `dragonballfr.com/pws`.",
        "• **`/vs <combattant1> <combattant2>`** : comparateur direct de deux personnages avec liens de preuve.",
        "",
        "**⚖️ Canon & Databooks (`/canon`, `/databooks`)**",
        "• **`/canon verifier|doctrine|sujets|citations|jour`** : vérifie la canonicité officielle d'une affirmation selon la hiérarchie Shenron.",
        "• **`/databooks fiche|recherche|planche|catalogue`** : parcours et recherche plein texte dans les planches traduites.",
        "",
        "**🌐 Boutique & Studio Carte sur `dragonballfr.com`**",
        "• Boutique cosmétique, inventaire, fonds rognés, cadres, jauges Kikoha et Top 5 personnages se règlent sur le site et se synchronisent en direct sur `/profil` et tes rôles Discord.",
      ],
      en: [
        "**🐉 Sourced Dragon Ball Lore (`/ask`, `/wiki`, `/races`, `/planete`, `/gallery`)**",
        "• **`/ask`**: ask any question — grounded in Toriyama's manga, official databooks, and interviews.",
        "• **`/wiki`**, **`/races`**, **`/planete`**, **`/gallery`**: full encyclopedia pages and media archive search.",
        "",
        "**📊 Official PWS Rankings (`/pws`, `/vs`)**",
        "• **`/pws <character>`**: exact rank, tier, saga, official Battle Power, and justification from `dragonballfr.com/pws`.",
        "• **`/vs <fighter1> <fighter2>`**: direct head-to-head ranking comparison.",
        "",
        "**⚖️ Canon & Databooks (`/canon`, `/databooks`)**",
        "• **`/canon`** (`verifier`, `doctrine`, `sujets`, `citations`, `jour`) and **`/databooks`** (`fiche`, `recherche`, `planche`, `catalogue`).",
        "",
        "**🌐 Shop & Profile Card Studio on `dragonballfr.com`**",
        "• Cosmetics, inventory, cropped banners, frames, and Top 5 characters sync live to `/profil` and Discord roles.",
      ],
      ja: [
        "**🐉 出典付き百科事典 (`/ask`, `/wiki`, `/races`, `/planete`, `/gallery`)**",
        "• 原作漫画・公式データブック・鳥山明氏発言に基づくAI回答と各種検索。",
        "",
        "**📊 公式PWSランキング (`/pws`, `/vs`)**",
        "• 順位・ティア・公式戦闘力の検索と2キャラ比較。",
        "",
        "**⚖️ 正史判定＆データブック (`/canon`, `/databooks`)**",
        "• 正史判定ルール・引用検索・データブック図版テキスト検索。",
        "",
        "**🌐 サイト連携 (`dragonballfr.com`)**",
        "• ショップとプロフィールカードStudioの設定が `/profil` とDiscordロールへ即時反映。",
      ],
    },
  },
  {
    id: "voice-tickets",
    icon: "🎫",
    accent: "brand",
    title: {
      fr: "Guide — Vocal Tempo v2, Tickets Beerus & Utilitaires",
      en: "Guide — Voice Tempo v2, Beerus Tickets & Utilities",
      ja: "ガイド — 一時ボイスv2・ビルスチケット・便利機能",
    },
    summary: {
      fr: "Salons vocaux éphémères, support cloisonné par hiérarchie, /poll et /remind",
      en: "Temp voice rooms, tiered support tickets, /poll, /remind and alerts",
      ja: "一時ボイス管理・階層別サポートチケット・投票・リマインダー",
    },
    sections: {
      fr: [
        "**🎙️ Vocal Tempo v2 (`/voc`)**",
        "• Rejoins le salon créateur pour obtenir ton propre salon vocal éphémère avec un **panneau de contrôle interactif**.",
        "• Actions `/voc` : `panel` (afficher le panneau), `lock` / `unlock`, `hide` / `show`, `rename`, `limit`, `theme`, `kick`, `ban` / `unban` (persistés !), `transfer` et `claim` (récupérer si le créateur part).",
        "",
        "**🎫 Centre de Support Tickets Beerus v2 (`/ticket`, `/close`)**",
        "• 5 catégories sécurisées et **cloisonnées par hiérarchie** : Signaler un membre, Support & Achats, Boutique & Site, Abus de Permission (Direction/Resp. Staff uniquement) et Candidature Staff.",
        "• Dans un ticket : `/ticket` (ajouter/retirer un membre ou rôle) et `/close` (clôture + archivage automatique de la transcription).",
        "",
        "**🛠️ Utilitaires & Communauté**",
        "• **`/poll`** : sondages interactifs 2 à 5 choix avec barres de votes en temps réel.",
        "• **`/remind`** : rappels programmés (`10m`, `2h`, `1d`…) livrés automatiquement.",
        "• **`/notifs`** & **`/notif-tiktok`** : gère tes préférences d'alertes Shenron et TikTok.",
        "• **`/invitations`**, **`/inviteur`** & **`/report`** : suivi des invitations et signalement de bug site/bot.",
      ],
      en: [
        "**🎙️ Voice Tempo v2 (`/voc`)**",
        "• Join the hub channel to spawn your private temporary voice room with an interactive control panel.",
        "• `/voc` actions: `panel`, `lock`/`unlock`, `hide`/`show`, `rename`, `limit`, `theme`, `kick`, persistent `ban`/`unban`, `transfer`, and `claim`.",
        "",
        "**🎫 Beerus Tickets v2 (`/ticket`, `/close`)**",
        "• 5 hierarchy-isolated categories (Reports, Support, Shop/Site, Staff Abuse, Staff Applications) with automatic transcript archiving on `/close`.",
        "",
        "**🛠️ Utilities & Community**",
        "• **`/poll`** (live 2–5 option polls), **`/remind`** (scheduled reminders), **`/notifs`**, **`/notif-tiktok`**, **`/invitations`**, **`/inviteur`**, and **`/report`**.",
      ],
      ja: [
        "**🎙️ 一時ボイス v2 (`/voc`)**",
        "• 専用チャンネル参加で自動生成。ロック・非表示・名前変更・人数制限・テーマ・永続BAN・権限移譲/引き継ぎ対応。",
        "",
        "**🎫 ビルスチケット v2 (`/ticket`, `/close`)**",
        "• 権限分離された5カテゴリのサポート窓口と自動ログ保存。",
        "",
        "**🛠️ 便利ツール**",
        "• `/poll`（リアルタイム投票）、`/remind`（リマインダー）、`/notifs`、`/notif-tiktok`、`/invitations`、`/report`。",
      ],
    },
  },
  {
    id: "staff-mod",
    icon: "🛡️",
    accent: "staff",
    modOnly: true,
    title: {
      fr: "Guide Staff — Mod Pro, AutoMod Shield & Logs Séparés",
      en: "Staff Guide — Mod Pro, AutoMod Shield & Separated Logs",
      ja: "スタッフガイド — Mod Pro・AutoMod・分類ログ",
    },
    summary: {
      fr: "Sanctions graduées, AutoMod temps réel, salons de logs dédiés et /config",
      en: "Graduated sanctions, live AutoMod, dedicated log channels and /config",
      ja: "処罰ツール・リアルタイムAutoMod・専用ログチャンネル・/config",
    },
    sections: {
      fr: [
        "**🛡️ Modération Pro & Sanctions**",
        "• Sanctions classiques : `/warn`, `/warns`, `/unwarn`, `/clearwarns`, `/mute`, `/unmute`, `/jail`, `/unjail`, `/kick`, `/ban`, `/unban`.",
        "• **Outils Pro :** `/tempban` (débannissement automatique), `/lockdown` (verrouillage global ou salon), `/dossier` (fiche complète sanctions + notes + infos), `/staff-note` / `/note`, `/purge`, `/slowmode`, `/lock` / `/unlock`, `/role`, `/nick`.",
        "",
        "**🤖 AutoMod Shield (Actif en temps réel)**",
        "• Anti-spam / flood & doublons (suppression + timeout progressif), bouclier mentions massives (≥ 5), bloqueur de liens scam/Nitro, détecteur de **ghost-pings** (< 12 s) et alerte **anti-raid** (≥ 8 arrivées en 20 s).",
        "",
        "**🗂️ Logs Séparés (Catégorie Logs)**",
        "• Événements routés automatiquement dans des salons dédiés : **Invitations** (inviteur + compteur total), **Vocal** (connexions, moves, mutes/kicks staff, créations/suppressions tempo), **Membres** (arrivées/départs, rôles, pseudos), **Structure** (salons, rôles, émojis), **Messages & Ghost-pings**, **Modération**.",
        "",
        "**⚙️ Administration (`/config`, `/admin`, `/niveau`, `/zeni`, `/announce`, `/role-panel`)**",
        "• `/config` centralise salons, level rewards, boosts XP par rôle et réglages runtime ; `/ticket-panel`, `/announce`, `/role-panel`, `/giveaway`, `/succes` et `/tiktok` pilotent le serveur.",
      ],
      en: [
        "**🛡️ Mod Pro & Sanctions**",
        "• Core tools: `/warn`, `/warns`, `/unwarn`, `/clearwarns`, `/mute`, `/unmute`, `/jail`, `/unjail`, `/kick`, `/ban`, `/unban`.",
        "• **Pro Suite:** `/tempban` (auto-unban cron), `/lockdown`, `/dossier` (full member case file), `/staff-note`, `/purge`, `/slowmode`, `/lock`/`/unlock`, `/role`, `/nick`.",
        "",
        "**🤖 Real-Time AutoMod Shield**",
        "• Anti-flood & duplicates, mass-mention shield (≥ 5), phishing/Nitro scam blocker, ghost-ping detector (< 12 s), and anti-raid join surge alerts.",
        "",
        "**🗂️ Separated Log Channels**",
        "• Dedicated routing for Invites (inviter + total count), Voice (joins/moves/staff actions/tempo), Members, Server Structure, Messages/Ghost-pings, and Moderation.",
        "",
        "**⚙️ Administration**",
        "• `/config` (11 subcommands), `/admin`, `/niveau`, `/zeni`, `/custom`, `/succes`, `/ticket-panel`, `/announce`, `/role-panel`, `/giveaway`, `/goal`, `/tiktok`.",
      ],
      ja: [
        "**🛡️ Mod Pro & 制裁**",
        "• 基本処罰に加え `/tempban`（自動解除）、`/lockdown`、`/dossier`、`/staff-note`、`/purge`、`/slowmode`。",
        "",
        "**🤖 AutoMod Shield**",
        "• スパム・大量メンション・フィッシングURL・ゴーストピング・レイド急増を自動検知。",
        "",
        "**🗂️ 用途別ログチャンネル**",
        "• 招待・ボイス・メンバー・サーバー構成・メッセージ/ゴーストピング・モデレーションを分離記録。",
        "",
        "**⚙️ サーバー管理**",
        "• `/config`・`/admin`・`/niveau`・`/zeni`・`/succes`・`/ticket-panel`・`/announce`・`/role-panel`・`/giveaway`。",
      ],
    },
  },
];

/** Concise French/EN/JA documentation primer displayed at the top of each category view. */
export const CATEGORY_PRIMERS: Record<string, Record<BotLang, string>> = {
  profil: {
    fr: "Progression exponentielle Niv. 1 → 50, carte Skia 2× reliée au Studio site, races et trophées.",
    en: "Exponential Lv. 1 → 50 progression, 2× Skia card synced with the web Studio, races and trophies.",
    ja: "Lv.1→50の指数成長、サイト連動2×カード、種族・実績・ランキング。",
  },
  eco: {
    fr: "Zénis, calendrier `/daily`, 3 quêtes journalières, Union Sacrée de Fusion (5 rangs) & Haricots Senzu.",
    en: "Zeni, 7-day `/daily`, daily quests, Sacred Fusion (5 Synergy ranks) & Senzu Beans.",
    ja: "ゼニ・7日間デイリー・日替わりクエスト・フュージョン（5段階）・仙豆。",
  },
  rpg: {
    fr: "Chroniques RPG sur Webhook unique (`/rpg`), défis liés à ton niveau (`/tower`, `/gravity`) et combats Budokai.",
    en: "Single-Webhook RPG (`/rpg`), level-scaled trials (`/tower`, `/gravity`) and Budokai PvP/tournaments.",
    ja: "常設Webhook RPG (`/rpg`)・レベル連動試練 (`/tower`, `/gravity`)・武道会PvP。",
  },
  events: {
    fr: "Boss Mondial coopératif, 7 Dragon Balls, Guerre des Races, Gacha 60 cartes, Salle du Temps et Débat du jour.",
    en: "Co-op World Boss, 7 Dragon Balls, Race War, 60-card Gacha, Time Chamber and Daily Debate.",
    ja: "協力ワールドボス・ドラゴンボール7個・種族戦・60種ガチャ・精神と時の部屋。",
  },
  fun: {
    fr: "Jeux quotidiens Dragon Ball (`dbdle`, frames HD, citations, canon), Shenron Arena vocal et mini-jeux classiques.",
    en: "Daily Dragon Ball games (`dbdle`, HD frames, quotes, canon), voice Shenron Arena and classic mini-games.",
    ja: "毎日DBクイズ・音声アリーナ・定番ミニゲーム・スカウター診断。",
  },
  wiki: {
    fr: "Encyclopédie sourcée (manga Toriyama & databooks), IA `/ask`, classement officiel `/pws` & `/vs` et arbitre `/canon`.",
    en: "Sourced encyclopedia, `/ask` AI, live `/pws` & `/vs` power rankings, `/canon` verdicts and databooks.",
    ja: "出典付き百科事典・AI `/ask`・公式 `/pws`＆`/vs`・正史判定・データブック。",
  },
  tickets: {
    fr: "Vocal Tempo v2 (`/voc`), Tickets Beerus v2 (`/ticket`, `/close`), sondages `/poll`, rappels `/remind` et alertes.",
    en: "Voice Tempo v2 (`/voc`), Beerus Tickets v2 (`/ticket`, `/close`), `/poll`, `/remind` and notification preferences.",
    ja: "一時ボイスv2・ビルスチケットv2・投票・リマインダー・通知設定。",
  },
  giveaway: {
    fr: "Tirages au sort automatisés du serveur et suivi complet des invitations (classement & inviteur).",
    en: "Automated server giveaways and full invitation tracking (counts & inviter lookup).",
    ja: "サーバー抽選イベントと招待トラッキング。",
  },
  mod: {
    fr: "Sanctions graduées, Mod Pro (`/tempban`, `/lockdown`, `/dossier`, `/staff-note`), nettoyage et gestion de salon.",
    en: "Graduated sanctions, Mod Pro (`/tempban`, `/lockdown`, `/dossier`, `/staff-note`) and channel control.",
    ja: "処罰管理・Mod Pro（一時BAN/ロックダウン/ケースファイル）・チャンネル制御。",
  },
  admin: {
    fr: "Configuration runtime (`/config`), gestion XP/Zénis/cosmétiques, panneaux interactifs, succès, TikTok et objectifs.",
    en: "Runtime config (`/config`), XP/Zeni/cosmetic grants, interactive panels, achievements, TikTok and goals.",
    ja: "サーバー設定 (`/config`)・報酬付与・パネル設置・実績・TikTok・目標管理。",
  },
  autres: {
    fr: "Commandes complémentaires détectées automatiquement sur le serveur.",
    en: "Additional commands detected automatically on this server.",
    ja: "サーバーで自動検出されたその他のコマンド。",
  },
};

/**
 * Detailed French-first command reference cards for `/help command:<name>`.
 * Any command not explicitly listed still gets a live card built from Discord metadata.
 */
export const COMMAND_DOCS: Record<string, CommandDocEntry> = {
  // ── Profil & Puissance ──
  profil: {
    summary: "Affiche ta carte de combattant Skia 2× officielle et tes statistiques complètes.",
    mechanics:
      "Affiche ton niveau, ta barre d'XP exponentielle, ta race, ta Fusion, tes Zénis et toutes les personnalisations du Studio sur `dragonballfr.com/shop` (fond rogné, voile, cadre, jauge Kikoha, stats et citation).",
    examples: ["/profil", "/profil membre:@SonGoku"],
    tip: "Modifie ta carte sur dragonballfr.com : les changements s'appliquent instantanément sur /profil.",
    guideId: "levels",
  },
  top: {
    summary: "Affiche le classement général de puissance et d'XP du serveur.",
    mechanics:
      "Présente les meilleurs combattants avec leur niveau, leur XP totale et ta position personnelle dans le classement.",
    examples: ["/top"],
    guideId: "levels",
  },
  boosts: {
    summary: "Détaille en direct tous tes multiplicateurs d'XP actifs (écrit et vocal).",
    mechanics:
      "Décompose exactement ton multiplicateur : meilleur rôle de palier ou Booster, bonus de Race, Zenkai actif, bonus de groupe vocal, Nuit/Sleepcall et Éveil Senzu.",
    examples: ["/boosts"],
    tip: "Indispensable pour vérifier pourquoi ton gain XP varie entre le jour, la nuit et le vocal.",
    guideId: "levels",
  },
  race: {
    summary: "Permet de choisir ou changer ta race Dragon Ball et activer son pouvoir passif.",
    mechanics:
      "6 races disponibles (Saiyan, Namek, Cyborg, Humain, Majin, Démon du Froid). Ta race détermine tes rôles de transformation automatiques et ton multiplicateur passif.",
    examples: ["/race"],
    guideId: "races-fusion",
  },
  trophees: {
    summary: "Consulte tous tes succès débloqués par paliers (Bronze → Divin) et leur progression.",
    mechanics:
      "Suivi automatique de tes accomplissements messages, vocal, Fusion, mini-jeux et secrets cachés, avec récompenses XP/Zénis.",
    examples: ["/trophees"],
    guideId: "levels",
  },
  scan: {
    summary: "Scanne la puissance de Ki d'un membre avec une carte détecteur Skia.",
    mechanics:
      "Affiche la puissance chiffrée (format compact + notation scientifique au-delà du trillion) directement sur un visuel scouter.",
    examples: ["/scan", "/scan membre:@Vegeta"],
    guideId: "levels",
  },
  stats: {
    summary:
      "Affiche les statistiques détaillées d'activité d'un membre (messages, vocal, économie).",
    mechanics:
      "Vue synthétique des compteurs personnels d'activité et de progression sur le serveur.",
    examples: ["/stats", "/stats membre:@Trunks"],
    guideId: "levels",
  },
  sstats: {
    summary: "Affiche les statistiques globales du serveur Dragon Ball FR.",
    mechanics: "Nombre de membres, activité globale, boosts serveur et indicateurs clés en direct.",
    examples: ["/sstats"],
  },

  // ── Économie, Quotidien & Fusion ──
  solde: {
    summary: "Consulte ta fortune de Zénis (ou celle d'un autre membre).",
    mechanics:
      "Les Zénis servent à la boutique cosmétique sur `dragonballfr.com/shop`, au Gacha `/capsule-pull`, aux mises de `/duel` et aux paris `/budokai`.",
    examples: ["/solde", "/solde membre:@Bulma"],
    guideId: "races-fusion",
  },
  daily: {
    summary: "Réclame ta récompense quotidienne sur le calendrier 7 jours + Haricots Senzu.",
    mechanics:
      "Enchaîne les jours pour augmenter ta série et obtenir la Capsule Dorée au Jour 7. En Fusion, le Combo Daily Duo rapporte +30 % Zénis et 1 Senzu chacun tous les 7 jours ; tes Senzu protègent ta série en cas d'oubli.",
    examples: ["/daily"],
    guideId: "races-fusion",
  },
  quetes: {
    summary: "Consulte tes 3 quêtes journalières et récupère le coffre bonus 3/3.",
    mechanics:
      "Chaque jour, 3 objectifs variés (messages, vocal, jeux…) donnent des Zénis et de l'XP, plus un gros coffre une fois les 3 validés.",
    examples: ["/quetes"],
    guideId: "races-fusion",
  },
  fusion: {
    summary: "Propose une Fusion sacrée à un autre membre du serveur.",
    mechanics:
      "Une fois acceptée, vous partagez un lien de Fusion avec 5 rangs de Synergie (jusqu'à 25 % de partage XP/Zénis), une quête coop hebdomadaire et les pouvoirs des Haricots Senzu.",
    examples: ["/fusion membre:@Gohan"],
    guideId: "races-fusion",
  },
  "fusion-synergie": {
    summary: "Ouvre ton tableau de bord de Fusion : rang (1 → 5), quête coop, Don & Éveil Senzu.",
    mechanics:
      "Depuis les boutons intégrés, déclenche l'Éveil Senzu (×1,5 XP 2h pour le duo, cumulable 6h) ou offre un Senzu à ton partenaire.",
    examples: ["/fusion-synergie"],
    guideId: "races-fusion",
  },
  "top-fusions": {
    summary: "Affiche le classement des meilleures Fusions du serveur par points de Synergie.",
    mechanics: "Compare les duos les plus actifs (rang, jours ensemble, points cumulés).",
    examples: ["/top-fusions"],
    guideId: "races-fusion",
  },
  defusion: {
    summary: "Dissout ta Fusion active (avec confirmation).",
    mechanics: "Met fin au lien de Fusion courant entre les deux partenaires.",
    examples: ["/defusion"],
    guideId: "races-fusion",
  },

  // ── RPG & Combats Dragon Ball ──
  rpg: {
    summary: "Lance ou gère les Chroniques RPG Dragon Ball sur un seul Webhook persistant.",
    mechanics:
      "Installe un hub Webhook dans le salon (`Shenron · Chroniques RPG`). Les joueurs cliquent directement sur les boutons pour explorer des événements à choix, combattre des ennemis/Boss au tour par tour, équiper des Reliques et gagner XP + Zénis.",
    examples: ["/rpg", "/rpg mode:hub", "/rpg mode:setup channel:#rpg"],
    tip: "Tout se joue sur le même Webhook sans spammer le salon : les réponses de combat sont personnelles et le hub se met à jour tout seul.",
    guideId: "rpg-combat",
  },
  tower: {
    summary: "Gravis les 10 étages de la Tour de Karin indexés sur ton vrai Niveau Discord.",
    mechanics:
      "Ton niveau Discord débloque les étages supérieurs et renforce ta puissance de combat. Récompenses en Zénis, XP et Haricots Senzu.",
    examples: ["/tower", "/tower mode:climb floor:5", "/tower mode:status"],
    guideId: "rpg-combat",
  },
  gravity: {
    summary: "Entraînement Salle de Gravité ×100 : pousse le multiplicateur avant surcharge !",
    mechanics:
      "Jeu de prise de risque calibré sur ton Niveau Discord : chaque palier augmente le gain potentiel mais aussi le risque d'échec. Encaisse au bon moment !",
    examples: ["/gravity", "/gravity mode:start"],
    guideId: "rpg-combat",
  },
  duel: {
    summary: "Combat Budokai PvP ou contre l'IA au tour par tour avec carte Skia VS.",
    mechanics:
      "Gère ton Ki, lance ton Ultime de race, défends-toi ou utilise des techniques. Mise en Zénis optionnelle et classement ELO intégré.",
    examples: ["/duel", "/duel opponent:@Vegeta stake:500", "/duel action:leaderboard"],
    guideId: "rpg-combat",
  },
  "fusion-duel": {
    summary: "Défie une autre Fusion dans un duel 2v2 avec bonus de Synergie et Senzu.",
    mechanics:
      "Les deux duos s'affrontent en tirant profit de leur rang de Synergie et de leurs Haricots Senzu.",
    examples: ["/fusion-duel opponent:@Gogeta"],
    guideId: "rpg-combat",
  },
  budokai: {
    summary: "Tenkaichi Budokai : tournois automatisés, arbre visuel Canvas et paris en Zénis.",
    mechanics:
      "Inscris-toi au tournoi en cours, suis l'arbre éliminatoire généré en image et parie des Zénis sur le vainqueur.",
    examples: ["/budokai", "/budokai action:join"],
    guideId: "rpg-combat",
  },

  // ── Événements & Collection ──
  raid: {
    summary:
      "Affronte le Boss Mondial en équipe (multi-phases, Genki Dama, Spéciale Race & Senzu).",
    mechanics:
      "Chaque joueur frappe le Boss commun avec ses boutons d'attaque ; les dégâts cumulés font passer les phases jusqu'au KO et distribuent les récompenses au Top dégâts et à tous les participants.",
    examples: ["/raid", "/raid action:view", "/raid action:spawn"],
    guideId: "events-gacha",
  },
  dragonballs: {
    summary: "Suis la chasse aux 7 Dragon Balls et invoque le Vœu Collectif de Shenron.",
    mechanics:
      "Des Dragon Balls apparaissent aléatoirement sur le serveur. Une fois les 7 réunies, un vote/vœu collectif accorde XP ×2, Zénis ou Senzu à la communauté.",
    examples: ["/dragonballs"],
    guideId: "events-gacha",
  },
  "race-war": {
    summary: "Affiche le classement hebdomadaire de la Guerre des Races (6 factions normalisées).",
    mechanics:
      "Tes messages, vocaux et victoires rapportent des points à ta race. La faction championne décroche +10 % Zénis toute la semaine suivante.",
    examples: ["/race-war"],
    guideId: "events-gacha",
  },
  "weekly-challenge": {
    summary: "Consulte l'avancement du Défi Communautaire de la semaine et ouvre le coffre.",
    mechanics:
      "Objectif partagé par tout le serveur (messages, raids, jeux…) récompensant chaque participant avec Zénis + Senzu.",
    examples: ["/weekly-challenge"],
    guideId: "events-gacha",
  },
  "capsule-pull": {
    summary: "Invoque des cartes Capsule Corp 100 % en Zénis (60 cartes N → LR ULTRA + Pity).",
    mechanics:
      "Tirage simple ou multi avec visuel carte Skia et compteur Pity garantissant une rareté élevée.",
    examples: ["/capsule-pull", "/capsule-pull mode:multi"],
    guideId: "events-gacha",
  },
  "capsule-box": {
    summary: "Explore ta collection de cartes Capsule Corp, filtre par rareté et échange.",
    mechanics:
      "Affiche tes cartes possédées, ta puissance de collection, le classement collectionneurs et permet de proposer un échange à un autre membre.",
    examples: [
      "/capsule-box",
      "/capsule-box rarity:LR",
      "/capsule-box target:@Trunks card:goku-mui",
    ],
    guideId: "events-gacha",
  },
  chamber: {
    summary: "Salle de l'Esprit et du Temps : coffres 1 h / 3 h / 6 h de vocal continu.",
    mechanics:
      "Suis ta session vocale continue et débloque des récompenses progressives en Zénis et XP à chaque palier.",
    examples: ["/chamber"],
    guideId: "events-gacha",
  },
  debate: {
    summary: "Participe au Débat Dragon Ball du jour (Camp A / Camp B + 50 Zénis).",
    mechanics:
      "Un sujet quotidien renouvelé automatiquement avec vote en un clic, prime de participation et fil de discussion dédié.",
    examples: ["/debate"],
    guideId: "events-gacha",
  },

  // ── Mini-jeux & Détecteur ──
  dbdle: {
    summary: "DragonBalldle quotidien : devine le personnage mystère en 6 essais (façon Wordle).",
    mechanics:
      "Compare race, saga, alignement, genre et première apparition pour converger vers le personnage du jour.",
    examples: ["/dbdle", "/dbdle character:Piccolo"],
  },
  "guess-episode": {
    summary: "Devine l'épisode ou la scène Dragon Ball à partir d'une vraie frame HD progressive.",
    mechanics: "Plus tu trouves vite avec peu d'indices, plus le gain d'XP et Zénis est élevé.",
    examples: ["/guess-episode"],
  },
  "guess-technique": {
    summary: "Identifie une technique Dragon Ball à partir de sa citation officielle de databook.",
    mechanics: "Basé sur le corpus sourcé de `dragonballfr.com`.",
    examples: ["/guess-technique"],
  },
  "canon-quiz": {
    summary: "Vrai ou Faux Canon : enchaîne les bonnes réponses sur le canon d'Akira Toriyama.",
    mechanics:
      "Teste ta maîtrise de la hiérarchie officielle (Manga > Super/Daima > Databooks > Dérivés).",
    examples: ["/canon-quiz"],
  },
  arena: {
    summary: "Ouvre l'activité Discord Shenron Arena (quiz Budokai temps réel) en vocal.",
    mechanics: "Lance l'activité interactive directement dans ton salon vocal actuel.",
    examples: ["/arena"],
  },
  pendu: {
    summary: "Pendu Dragon Ball en solo ou en duel avec mise optionnelle en Zénis.",
    mechanics: "Trouve le mot issu du lexique Dragon Ball avant de perdre toutes tes Dragon Balls.",
    examples: ["/pendu mode:solo", "/pendu mode:duel adversaire:@Krilin mise:200"],
  },
  morpion: {
    summary: "Partie de Morpion interactive contre le bot ou un autre membre.",
    mechanics: "Grille par boutons en temps réel avec mise en Zénis optionnelle.",
    examples: ["/morpion mode:bot", "/morpion mode:duel adversaire:@Yamcha mise:100"],
  },
  pfc: {
    summary: "Pierre-Feuille-Ciseaux contre Shenron ou un membre avec mise optionnelle.",
    mechanics: "Choix secrets par boutons et résolution immédiate.",
    examples: ["/pfc mode:bot", "/pfc mode:duel adversaire:@Goten"],
  },
  bingo: {
    summary: "Devine le nombre mystère en un minimum d'essais (solo ou duel).",
    mechanics: "Indices haut/bas à chaque tentative avec difficulté réglable.",
    examples: ["/bingo mode:solo difficulte:normal"],
  },
  saiyan: {
    summary: "Mesure le taux de sang Saiyan d'un membre avec le détecteur de Bulma.",
    mechanics: "Génère une carte jauge scouter personnalisée.",
    examples: ["/saiyan member:@Broly"],
  },
  villain: {
    summary: "Mesure le niveau de malveillance d'un membre façon Freezer.",
    mechanics: "Génère une carte jauge Freezer personnalisée.",
    examples: ["/villain member:@Cell"],
  },

  // ── Wiki, PWS & Canon ──
  ask: {
    summary: "Pose n'importe quelle question Dragon Ball à l'IA sourcée Shenron.",
    mechanics:
      "Interroge le corpus officiel (manga, databooks, interviews Toriyama, wiki) avec citations et distinction canon/non-canon.",
    examples: [
      "/ask question:Qui a créé le Genki Dama ?",
      "/ask question:Puissance de Raditz source:databooks",
    ],
    guideId: "wiki-pws",
  },
  wiki: {
    summary: "Consulte la fiche encyclopédique complète d'un personnage ou d'une transformation.",
    mechanics: "Relié en direct à l'encyclopédie `dragonballfr.com/wiki`.",
    examples: ["/wiki personnage:Son Goku", "/wiki personnage:Beerus"],
    guideId: "wiki-pws",
  },
  pws: {
    summary: "Consulte le rang PWS officiel d'un personnage sur dragonballfr.com/pws.",
    mechanics:
      "Affiche le rang exact, la forme, la saga, le palier VSBW/DBFR, le Battle Power officiel et la justification sourcée.",
    examples: ["/pws personnage:Kid Buu", "/pws personnage:Black Freezer"],
    guideId: "wiki-pws",
  },
  vs: {
    summary: "Compare directement deux combattants selon le classement PWS officiel.",
    mechanics:
      "Affiche les rangs, l'écart hiérarchique et les liens comparatifs sourcés entre les deux personnages.",
    examples: ["/vs combattant1:Kid Buu combattant2:Buuhan"],
    guideId: "wiki-pws",
  },
  canon: {
    summary: "Arbitre de canonicité officiel Shenron (5 sous-commandes).",
    mechanics:
      "`verifier` (verdict sur une affirmation), `doctrine` (hiérarchie des sources), `sujets` (liste par rang canon), `citations` (interviews & planches), `jour` (fait canon du jour).",
    examples: [
      "/canon verifier affirmation:Broly 1993 est canon",
      "/canon doctrine",
      "/canon citations terme:Zenkai",
    ],
    guideId: "wiki-pws",
  },
  databooks: {
    summary: "Parcours les databooks officiels et recherche dans les planches traduites.",
    mechanics:
      "4 sous-commandes : `catalogue` (parcourir les ouvrages), `fiche` (détails d'un tome), `recherche` (plein texte), `planche` (lire une page précise).",
    examples: [
      "/databooks catalogue",
      "/databooks recherche terme:Super Saiyan",
      "/databooks planche ouvrage:Daizenshuu 7 numero:42",
    ],
    guideId: "wiki-pws",
  },
  races: {
    summary: "Liste les personnages de l'encyclopédie appartenant à une race Dragon Ball.",
    mechanics: "Filtre les fiches officielles du wiki par race.",
    examples: ["/races race:Saiyan"],
    guideId: "wiki-pws",
  },
  planete: {
    summary: "Affiche la fiche encyclopédique d'une planète de l'univers Dragon Ball.",
    mechanics: "Origine, habitants notables, événements majeurs et sources officielles.",
    examples: ["/planete planete:Namek", "/planete planete:Vegeta"],
    guideId: "wiki-pws",
  },
  gallery: {
    summary: "Recherche dans la galerie officielle Dragon Ball (images, vidéos, SVG).",
    mechanics:
      "Filtre par mot-clé, type de média, série et tri depuis `tv.dragonballfr.com/gallery`.",
    examples: ["/gallery query:Goku kind:image"],
    guideId: "wiki-pws",
  },
  scanlate: {
    summary: "File de relecture et d'audit des planches/traductions (équipe éditoriale).",
    mechanics:
      "`queue` liste les candidats en attente et `voir` affiche source, traduction et planche.",
    examples: ["/scanlate queue", "/scanlate voir id:12"],
    guideId: "wiki-pws",
  },

  // ── Vocal, Tickets & Utilitaires ──
  voc: {
    summary: "Gère ton salon vocal temporaire (Vocal Tempo v2).",
    mechanics:
      "Actions complètes : `panel`, `lock`, `unlock`, `hide`, `show`, `rename`, `limit`, `theme`, `kick`, `ban`, `unban` (persistés en base), `transfer` et `claim`.",
    examples: ["/voc action:panel", "/voc action:lock", "/voc action:ban membre:@Troll"],
    guideId: "voice-tickets",
  },
  ticket: {
    summary: "Ajoute ou retire un membre ou un rôle dans le ticket Beerus courant.",
    mechanics: "Gère finement les permissions d'accès au salon privé du ticket en cours.",
    examples: ["/ticket action:add utilisateur:@Ami"],
    guideId: "voice-tickets",
  },
  close: {
    summary: "Ferme le ticket courant et archive automatiquement sa transcription.",
    mechanics:
      "Sauvegarde la transcription complète dans les logs tickets puis supprime le salon privé.",
    examples: ["/close"],
    guideId: "voice-tickets",
  },
  poll: {
    summary: "Crée un sondage interactif de 2 à 5 choix avec barres de votes en temps réel.",
    mechanics:
      "Chaque membre peut voter ou changer son vote en un clic ; les pourcentages se recalculent immédiatement.",
    examples: ["/poll question:Meilleur arc DBZ ? option-a:Namek option-b:Cell option-c:Buu"],
    guideId: "voice-tickets",
  },
  remind: {
    summary: "Programme un rappel personnel envoyé automatiquement après la durée choisie.",
    mechanics:
      "Accepte des durées naturelles (`10m`, `2h`, `1d`…) et notifie en MP ou dans le salon.",
    examples: ["/remind duration:30m message:Faire mon /daily et le raid"],
    guideId: "voice-tickets",
  },
  notifs: {
    summary: "Configure tes préférences de notifications Shenron.",
    mechanics: "Choisis quels événements (level-up, capsules, MP…) tu souhaites recevoir.",
    examples: ["/notifs"],
    guideId: "voice-tickets",
  },
  "notif-tiktok": {
    summary: "Active ou désactive ton rôle d'alertes live et vidéos TikTok.",
    mechanics: "Bascule en un clic ton abonnement aux annonces TikTok du serveur.",
    examples: ["/notif-tiktok"],
    guideId: "voice-tickets",
  },
  report: {
    summary: "Signale un bug, une erreur factuelle ou une amélioration sur le site ou le bot.",
    mechanics:
      "`creer` ouvre un rapport suivi par l'équipe ; `liste` et `resoudre` permettent le suivi staff.",
    examples: ["/report creer categorie:bot titre:Bug bouton description:Détail du problème"],
    guideId: "voice-tickets",
  },
  help: {
    summary: "Ouvre le centre d'aide interactif et la documentation complète de Shenron.",
    mechanics:
      "Utilise `/help` pour naviguer par catégories et guides, `/help commande:<nom>` pour la fiche détaillée d'une commande, ou `/help guide:<sujet>` pour ouvrir directement une documentation.",
    examples: ["/help", "/help commande:rpg", "/help guide:levels"],
    guideId: "whats-new",
  },

  // ── Communauté & Invitations ──
  giveaway: {
    summary: "Crée et gère un tirage au sort automatisé sur le serveur (staff).",
    mechanics:
      "Participation par bouton, tirage aléatoire équitable à l'échéance et annonce automatique des gagnants.",
    examples: ["/giveaway titre:Nitro duree:24h gagnants:1 recompense:1 mois Nitro"],
  },
  invitations: {
    summary: "Affiche le nombre d'invitations réalisées par toi ou par un membre.",
    mechanics:
      "Alimenté en temps réel par le tracker d'invitations et journalisé dans le salon logs invitations.",
    examples: ["/invitations", "/invitations membre:@Omar"],
  },
  inviteur: {
    summary: "Indique quel membre et quel code d'invitation ont fait venir un utilisateur.",
    mechanics: "Retrace l'inviteur enregistré à l'arrivée du membre sur le serveur.",
    examples: ["/inviteur membre:@Nouveau"],
  },

  // ── Modération & Staff ──
  warn: {
    summary: "Ajoute un avertissement officiel à un membre avec raison journalisée.",
    mechanics:
      "Enregistre la sanction dans l'historique modération et notifie le salon logs modération.",
    examples: ["/warn membre:@User raison:Spam"],
    guideId: "staff-mod",
  },
  warns: {
    summary: "Consulte la liste des avertissements actifs d'un membre.",
    mechanics: "Affiche date, modérateur et motif de chaque avertissement.",
    examples: ["/warns membre:@User"],
    guideId: "staff-mod",
  },
  unwarn: {
    summary: "Retire un avertissement d'un membre.",
    mechanics: "Met à jour l'historique et journalise le retrait.",
    examples: ["/unwarn membre:@User"],
    guideId: "staff-mod",
  },
  clearwarns: {
    summary: "Efface tous les avertissements d'un membre.",
    mechanics: "Remet à zéro le compteur d'avertissements avec motif consigné.",
    examples: ["/clearwarns membre:@User raison:Amnistie"],
    guideId: "staff-mod",
  },
  mute: {
    summary: "Exclut temporairement un membre (timeout Discord) pour une durée donnée.",
    mechanics: "Supporte `10m`, `1h`, `1d`, etc. et journalise la sanction.",
    examples: ["/mute membre:@User duree:30m raison:Flood"],
    guideId: "staff-mod",
  },
  unmute: {
    summary: "Lève immédiatement le timeout d'un membre.",
    mechanics: "Retire la restriction de parole et consigne l'action en logs.",
    examples: ["/unmute membre:@User"],
    guideId: "staff-mod",
  },
  jail: {
    summary: "Place un membre en prison (rôle Jail + accès restreint au salon Jail).",
    mechanics:
      "Sauvegarde les rôles d'origine et programme la libération automatique si une durée est précisée.",
    examples: ["/jail membre:@User duree:2h raison:Propos déplacés"],
    guideId: "staff-mod",
  },
  unjail: {
    summary: "Libère un membre de prison et restaure ses rôles.",
    mechanics: "Retire le rôle Jail et rétablit les rôles sauvegardés.",
    examples: ["/unjail membre:@User"],
    guideId: "staff-mod",
  },
  "jail-setup": {
    summary: "Configure automatiquement le rôle et le salon Jail sur le serveur.",
    mechanics: "Applique les permissions d'isolation sur les catégories du serveur.",
    examples: ["/jail-setup"],
    guideId: "staff-mod",
  },
  ban: {
    summary: "Bannit définitivement un membre (avec purge optionnelle des messages récents).",
    mechanics: "Vérifie la hiérarchie staff et consigne la sanction dans le dossier et les logs.",
    examples: ["/ban membre:@User raison:Raid purge-jours:1"],
    guideId: "staff-mod",
  },
  tempban: {
    summary: "Bannit un membre pour une durée limitée avec débannissement automatique.",
    mechanics:
      "Persisté en base et levé automatiquement par le cron AutoModShield toutes les 5 minutes.",
    examples: ["/tempban member:@User duration:7d reason:Récidive"],
    guideId: "staff-mod",
  },
  unban: {
    summary: "Débannit un utilisateur par son identifiant Discord.",
    mechanics: "Révoque le bannissement et consigne la raison dans les logs modération.",
    examples: ["/unban userid:123456789012345678 raison:Appel accepté"],
    guideId: "staff-mod",
  },
  kick: {
    summary: "Expulse un membre du serveur avec motif consigné.",
    mechanics: "Envoie une trace modération dans le dossier et les logs.",
    examples: ["/kick membre:@User raison:Avertissement final"],
    guideId: "staff-mod",
  },
  clear: {
    summary: "Supprime rapidement un nombre précis de messages dans le salon courant.",
    mechanics: "Peut cibler un membre spécifique et journalise le nombre de messages supprimés.",
    examples: ["/clear nombre:25", "/clear nombre:50 membre:@User"],
    guideId: "staff-mod",
  },
  purge: {
    summary: "Nettoyage avancé multi-salons / par catégorie avec option lockdown.",
    mechanics:
      "Permet de purger rapidement les messages d'un spammeur sur un salon, une catégorie ou tout le serveur.",
    examples: ["/purge membre:@Spammer global:true"],
    guideId: "staff-mod",
  },
  slowmode: {
    summary: "Définit le mode lent du salon courant (en secondes, `0` pour désactiver).",
    mechanics: "Utile pour calmer un salon agité ou un début de raid.",
    examples: ["/slowmode secondes:10", "/slowmode secondes:0"],
    guideId: "staff-mod",
  },
  lock: {
    summary: "Verrouille l'écriture dans le salon courant pour @everyone.",
    mechanics: "Bloque l'envoi de messages tout en gardant la lecture ouverte.",
    examples: ["/lock raison:Maintenance"],
    guideId: "staff-mod",
  },
  unlock: {
    summary: "Déverrouille le salon courant.",
    mechanics: "Rétablit l'autorisation d'écriture dans le salon.",
    examples: ["/unlock"],
    guideId: "staff-mod",
  },
  lockdown: {
    summary: "Active ou lève un verrouillage d'urgence (salon ou serveur entier).",
    mechanics: "Outil anti-raid rapide de Mod Pro pour geler l'activité en une commande.",
    examples: ["/lockdown mode:on reason:Raid en cours", "/lockdown mode:off"],
    guideId: "staff-mod",
  },
  role: {
    summary: "Ajoute ou retire un rôle à un membre (selon la hiérarchie autorisée).",
    mechanics: "Contrôle les droits d'accès et journalise le changement de rôle.",
    examples: ["/role action:add membre:@User role:@VIP"],
    guideId: "staff-mod",
  },
  nick: {
    summary: "Modifie ou réinitialise le pseudo d'un membre sur le serveur.",
    mechanics: "Laisse `pseudo` vide pour rétablir le nom Discord d'origine.",
    examples: ["/nick membre:@User pseudo:Guerrier"],
    guideId: "staff-mod",
  },
  note: {
    summary: "Ajoute une note modérateur interne sur le profil d'un membre.",
    mechanics: "Visible uniquement par le staff via `/dossier` ou `/staff-note`.",
    examples: ["/note membre:@User contenu:Déjà prévenu en vocal"],
    guideId: "staff-mod",
  },
  "staff-note": {
    summary: "Gère les notes staff internes persistantes d'un membre (`add`, `list`, `clear`).",
    mechanics: "Stockées durablement via SettingsService et affichées dans `/dossier`.",
    examples: [
      "/staff-note action:list member:@User",
      "/staff-note action:add member:@User text:Surveillance",
    ],
    guideId: "staff-mod",
  },
  dossier: {
    summary:
      "Ouvre le dossier complet d'un membre (sanctions, notes staff, compte, niveau, rôles).",
    mechanics: "Vue consolidée instantanée pour prendre une décision modération éclairée.",
    examples: ["/dossier member:@User"],
    guideId: "staff-mod",
  },

  // ── Administration ──
  config: {
    summary: "Centre de configuration runtime du bot (11 sous-commandes).",
    mechanics:
      "Permet de lister/modifier toute clé (`list`, `set`, `unset`), affecter les salons (`channel`), gérer les rôles de niveau (`level-reward-*`), les boosts XP (`xp-boost-*`) et synchroniser les rôles Fusion (`fusion-sync-roles`).",
    examples: [
      "/config list",
      "/config channel type:logs salon:#logs-mod",
      "/config xp-boost-list",
    ],
    guideId: "staff-mod",
  },
  admin: {
    summary: "Outils d'administration système (`reload`, `db-stats`, `reset-user`).",
    mechanics:
      "Recharge les caches, vérifie l'état de l'API Shenron ou réinitialise un profil membre.",
    examples: ["/admin db-stats", "/admin reload"],
    guideId: "staff-mod",
  },
  niveau: {
    summary: "Ajoute, retire ou fixe l'XP ou le niveau d'un membre, d'un rôle ou de tous.",
    mechanics: "Recalcule automatiquement les rôles de transformation de la race.",
    examples: ["/niveau action:give type:xp montant:5000 membre:@User"],
    guideId: "staff-mod",
  },
  zeni: {
    summary: "Crédite, retire ou fixe le solde de Zénis d'un membre, d'un rôle ou de tous.",
    mechanics: "Idéal pour distribuer les récompenses d'événements manuels.",
    examples: ["/zeni action:give montant:2000 membre:@User"],
    guideId: "staff-mod",
  },
  custom: {
    summary: "Attribue ou retire un cosmétique (carte, badge, titre, couleur, bannière).",
    mechanics:
      "Synchronisé directement avec l'inventaire du site et les rôles cosmétiques Discord.",
    examples: ["/custom action:give type:badge cle:saiyan-gold membre:@User"],
    guideId: "staff-mod",
  },
  "shop-item": {
    summary: "Crée, édite ou supprime un article dans la boutique cosmétique.",
    mechanics:
      "Relie optionnellement un article à un rôle Discord attribué automatiquement lors de l'équipement.",
    examples: ["/shop-item action:list cle:all"],
    guideId: "staff-mod",
  },
  "ticket-panel": {
    summary: "Déploie le panneau Tickets Beerus v2 dans le salon courant.",
    mechanics: "Publie l'embed illustré Beerus et les 5 boutons cloisonnés par hiérarchie.",
    examples: ["/ticket-panel"],
    guideId: "voice-tickets",
  },
  announce: {
    summary: "Publie une annonce officielle stylisée dans un salon cible via modal.",
    mechanics:
      "Ouvre un formulaire complet (titre, corps, image, mention optionnelle) sans risquer de faute de formatage.",
    examples: ["/announce channel:#annonces"],
    guideId: "staff-mod",
  },
  "role-panel": {
    summary: "Déploie un panneau d'auto-rôles interactif par boutons (jusqu'à 5 rôles).",
    mechanics:
      "Permet aux membres de s'attribuer ou retirer des rôles de notification/ping en un clic.",
    examples: ["/role-panel title:Rôles Notifications role-1:@Annonces role-2:@Events"],
    guideId: "staff-mod",
  },
  succes: {
    summary:
      "Gère les déclencheurs automatiques de succès/trophées (`set`, `list`, `remove`, `enable`, `disable`, `test`).",
    mechanics: "Crée des triggers regex sur les messages et teste-les en direct avant activation.",
    examples: ["/succes list", "/succes test code:KAMEHAMEHA texte:Kamehameha!"],
    guideId: "staff-mod",
  },
  tiktok: {
    summary:
      "Configure la veille TikTok automatique (`setup`, `disable`, `videos`, `proxy`, `test`, `status`).",
    mechanics: "Notifie automatiquement le serveur lors des nouveaux lives ou vidéos TikTok.",
    examples: ["/tiktok status", "/tiktok test"],
    guideId: "staff-mod",
  },
  goal: {
    summary: "Gère les objectifs internes de l'équipe (`fixer`, `liste`, `accompli`).",
    mechanics: "Suivi d'objectifs priorisés et assignés pour l'administration.",
    examples: ["/goal liste"],
    guideId: "staff-mod",
  },
  ids: {
    summary: "Exporte rapidement les identifiants Discord des rôles et salons du serveur.",
    mechanics: "Pratique pour renseigner `/config` ou les fichiers de configuration.",
    examples: ["/ids quoi:channels", "/ids quoi:roles"],
    guideId: "staff-mod",
  },
};

export function visibleDocGuides(canSeeMod: boolean): HelpDocGuide[] {
  return HELP_DOC_GUIDES.filter((g) => !g.modOnly || canSeeMod);
}

export function findDocGuide(id: string | undefined, canSeeMod: boolean): HelpDocGuide | undefined {
  if (!id) return undefined;
  return visibleDocGuides(canSeeMod).find((g) => g.id === id);
}
