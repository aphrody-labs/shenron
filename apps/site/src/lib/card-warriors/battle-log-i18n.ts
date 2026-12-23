// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID } from "./catalog";
import { translateCardName } from "./translate-fr";
import type { ArenaHazardId, BattleEvent, BattleState } from "./types";

export const SEEN_MILESTONES = [
  { count: 50, zeni: 5_000, shards: 150 },
  { count: 100, zeni: 12_000, shards: 350 },
  { count: 250, zeni: 30_000, shards: 900 },
  { count: 400, zeni: 60_000, shards: 1_800 },
  { count: 500, zeni: 120_000, shards: 3_500 },
] as const;

export const ARENA_HAZARDS: readonly {
  id: ArenaHazardId;
  accent: string;
}[] = [
  { id: "none", accent: "#94a3b8" },
  { id: "time_chamber", accent: "#38bdf8" },
  { id: "namek_eruption", accent: "#fb7185" },
  { id: "gravity_100x", accent: "#f59e0b" },
  { id: "sacred_regen", accent: "#4ade80" },
];

export function pickCampaignArenaHazard(level: number): ArenaHazardId {
  if (level <= 12) return "none";
  if (level >= 85) return level % 2 === 0 ? "namek_eruption" : "time_chamber";
  if (level >= 55) return level % 3 === 0 ? "gravity_100x" : "sacred_regen";
  if (level >= 30 && level % 4 === 0) return "namek_eruption";
  if (level >= 20 && level % 3 === 0) return "time_chamber";
  return "none";
}

export const BATTLE_EMOTES = [
  { id: "energy", color: "#38bdf8" },
  { id: "power", color: "#facc15" },
  { id: "respect", color: "#4ade80" },
  { id: "surprise", color: "#fb923c" },
  { id: "gg", color: "#c084fc" },
  { id: "focus", color: "#fb7185" },
] as const;

export type BattleEmoteId = (typeof BATTLE_EMOTES)[number]["id"];
const EMOTE_PREFIX = "cw_emote:";
const VALID_EMOTES = new Set<string>(BATTLE_EMOTES.map((e) => e.id));

export function encodeBattleEmote(id: BattleEmoteId): string {
  return `${EMOTE_PREFIX}${id}`;
}

export function parseBattleEmote(body: string): BattleEmoteId | null {
  if (!body.startsWith(EMOTE_PREFIX)) return null;
  const id = body.slice(EMOTE_PREFIX.length).trim();
  return VALID_EMOTES.has(id) ? (id as BattleEmoteId) : null;
}

function cardNameFor(id: number | undefined, locale: string, fallback = "Unité"): string {
  if (!id) return fallback;
  const card = CARD_BY_ID.get(id);
  if (!card) return fallback;
  return translateCardName(card.name, locale);
}

function translateReason(reason: string, locale: string): string {
  const isJa = locale === "ja";
  const isEn = locale === "en";
  switch (reason) {
    case "hp_zero":
      return isJa ? "HP0" : isEn ? "HP 0" : "PV à 0";
    case "deck_out":
      return isJa ? "デッキ切れ" : isEn ? "Deck out" : "Deck épuisé";
    case "forfeit":
      return isJa ? "降参" : isEn ? "Forfeit" : "Abandon";
    case "timeout":
      return isJa ? "時間切れ" : isEn ? "Timeout" : "Temps écoulé";
    case "ragequit":
      return isJa ? "切断" : isEn ? "Disconnect" : "Déconnexion";
    default:
      return reason;
  }
}

function translateAbilityName(ab: string, locale: string): string {
  if (locale === "en") return ab;
  if (locale === "ja") {
    switch (ab) {
      case "Guard":
        return "ガード";
      case "Swift":
        return "速攻";
      case "Piercing Strike":
        return "貫通";
      case "Natural Recovery":
        return "自然回復";
      case "Negate Damage":
        return "ダメージ無効";
      case "Rush":
        return "連撃";
      case "Overpower":
        return "圧倒";
      case "Surge":
        return "覚醒";
      default:
        return ab;
    }
  }
  switch (ab) {
    case "Guard":
      return "Garde";
    case "Swift":
      return "Éclair";
    case "Piercing Strike":
      return "Percée";
    case "Natural Recovery":
      return "Régénération";
    case "Negate Damage":
      return "Bouclier";
    case "Rush":
      return "Assaut x2";
    case "Overpower":
      return "Domination";
    case "Surge":
      return "Déferlement";
    default:
      return ab;
  }
}

/**
 * Localizes any raw English battle event summary written by `engine.ts` into crisp French,
 * English, or Japanese without altering stored event records or engine test contracts.
 */
export function localizeBattleEventSummary(
  ev: BattleEvent,
  battle: Pick<BattleState, "players" | "turn"> | null,
  locale: string,
): string {
  const isEn = locale === "en";
  const isJa = locale === "ja";
  const raw = ev.summary || "";
  if (isEn) return raw;

  const actorName = battle?.players[ev.actor]?.username ?? (isJa ? "プレイヤー" : "Joueur");
  const cName = cardNameFor(ev.cardId, locale, isJa ? "ユニット" : "Unité");

  // Preserve admin marker clearly in French/Japanese
  if (raw.startsWith("[ADMIN TEST]")) {
    return raw.replace("[ADMIN TEST]", isJa ? "[管理者テスト]" : "[TEST ADMIN]");
  }

  // Turn start: "Turn 1 — Goku (2/2 Energy)"
  const turnMatch = raw.match(/^Turn (\d+) — (.+) \((\d+)\/(\d+) Energy\)$/);
  if (turnMatch) {
    const [, turn, who, e, maxE] = turnMatch;
    return isJa
      ? `ターン ${turn} — ${who}（エネルギー ${e}/${maxE}）`
      : `Tour ${turn} — ${who} (${e}/${maxE} Énergie)`;
  }

  // Arena hazard announcements
  const hazardMatch = raw.match(/^Hazard \(([^)]+)\): (.+)$/);
  if (hazardMatch) {
    const [, hId, detail] = hazardMatch;
    if (hId === "time_chamber") {
      return isJa
        ? "精神と時の部屋：最大エネルギー +1"
        : "Salle de l'Esprit et du Temps : +1 Énergie max";
    }
    if (hId === "namek_eruption") {
      return isJa
        ? "ナメック星噴火：両リーダーに 500 ダメージ"
        : "Éruption de Namek : -500 PV aux deux leaders";
    }
    if (hId === "gravity_100x") {
      return isJa ? "重力100倍：銀行エネルギー +1" : "Gravité x100 : +1 Énergie en banque";
    }
    if (hId === "sacred_regen") {
      return isJa ? "界王神界：両リーダー HP +600" : "Terre Sacrée : +600 PV aux deux leaders";
    }
    return isJa ? `フィールド効果：${detail}` : `Terrain : ${detail}`;
  }

  // Play / SP / Event / Bank release
  if (ev.kind === "play_card") {
    return isJa ? `${actorName} が ${cName} を場に出した` : `${actorName} déploie ${cName}`;
  }
  if (ev.kind === "event_cast") {
    return isJa
      ? `${actorName} がイベント ${cName} を発動`
      : `${actorName} lance l'Événement ${cName}`;
  }
  if (ev.kind === "summon_sp") {
    return isJa ? `${actorName} が ${cName} をSP召喚！` : `${actorName} invoque en SP ${cName} !`;
  }
  if (ev.kind === "bank_release") {
    const amt = ev.amount ?? 0;
    return isJa
      ? `${actorName} がエネルギー銀行を解放（+${amt}）`
      : `${actorName} libère la Banque (+${amt} Énergie)`;
  }

  // Victory
  const winMatch = raw.match(/^(.+) wins \(([^)]+)\)$/);
  if (winMatch) {
    const [, who, reason] = winMatch;
    const rLabel = translateReason(reason!, locale);
    return isJa ? `${who} の勝利（${rLabel}）` : `${who} remporte le duel (${rLabel})`;
  }

  // Direct leader strike / unit attack
  const strikeMatch = raw.match(/^(.+) strikes (.+) for (\d+)$/);
  if (strikeMatch) {
    const [, atkRaw, victim, dmg] = strikeMatch;
    const atkName = ev.cardId ? cName : translateCardName(atkRaw!, locale);
    return isJa
      ? `${atkName} が ${victim} に ${dmg} ダメージの直接攻撃！`
      : `${atkName} frappe directement ${victim} (${dmg} dégâts)`;
  }
  const atkMatch = raw.match(/^(.+) attacks (.+)$/);
  if (atkMatch) {
    const [, atkRaw, defRaw] = atkMatch;
    const atkName = ev.cardId ? cName : translateCardName(atkRaw!, locale);
    const defName = translateCardName(defRaw!, locale);
    return isJa ? `${atkName} が ${defName} を攻撃` : `${atkName} attaque ${defName}`;
  }

  // Common combat/effect phrases
  const pierceMatch = raw.match(/^Piercing Strike deals (\d+) overflow damage$/);
  if (pierceMatch) {
    return isJa
      ? `貫通ダメージ：${pierceMatch[1]}`
      : `Percée : ${pierceMatch[1]} dégâts excédentaires`;
  }
  const natRecMatch = raw.match(/^Natural Recovery \+(\d+) HP$/);
  if (natRecMatch) {
    return isJa
      ? `自然回復 +${natRecMatch[1]} HP`
      : `Régénération naturelle : +${natRecMatch[1]} PV`;
  }
  const levelBonusMatch = raw.match(/^Profile Level Bonus: \+(\d+) Leader HP$/);
  if (levelBonusMatch) {
    return isJa
      ? `プロフィールレベルボーナス：リーダーHP +${levelBonusMatch[1]}`
      : `Bonus niveau de profil : +${levelBonusMatch[1]} PV leader`;
  }
  if (raw.startsWith("Perk: ")) {
    return isJa ? `特典発動：${raw.slice(6)}` : `Avantage actif : ${raw.slice(6)}`;
  }
  if (raw === "Negate Damage blocked the hit") {
    return isJa ? "ダメージ無効で攻撃を防いだ" : "Bouclier : dégâts annulés";
  }
  if (raw === "Vegito protects your leader!") {
    return isJa ? "ベジットがリーダーを守った！" : "Vegito protège votre leader !";
  }
  if (raw === "Energy Bank Restored") {
    return isJa ? "エネルギー銀行が再使用可能に" : "Banque d'énergie restaurée";
  }
  const leaderDmgMatch = raw.match(/^(.+) takes (\d+) damage$/);
  if (leaderDmgMatch) {
    return isJa
      ? `${leaderDmgMatch[1]} が ${leaderDmgMatch[2]} ダメージ`
      : `${leaderDmgMatch[1]} subit ${leaderDmgMatch[2]} dégâts`;
  }
  const defeatedMatch = raw.match(/^(.+) defeated$/);
  if (defeatedMatch) {
    const unitName = translateCardName(defeatedMatch[1]!, locale);
    return isJa ? `${unitName} 撃破` : `${unitName} est K.O.`;
  }
  const drawMatch = raw.match(/^(.+): \+(\d+) card\(s\)(?: \((.+)\))?$/);
  if (drawMatch) {
    const src = translateCardName(drawMatch[1]!, locale);
    const n = drawMatch[2]!;
    return isJa ? `${src}：${n}枚ドロー` : `${src} : pioche ${n} carte(s)`;
  }
  const spSumMatch = raw.match(/^SP Summon: (.+)$/);
  if (spSumMatch) {
    const n = translateCardName(spSumMatch[1]!, locale);
    return isJa ? `SP召喚：${n}` : `Invocation SP : ${n}`;
  }
  const cardColonMatch = raw.match(/^([^:]+): (.+)$/);
  if (cardColonMatch) {
    const src = translateCardName(cardColonMatch[1]!.trim(), locale);
    const rest = cardColonMatch[2]!
      .replace("Energy Bank unlocked", isJa ? "銀行解放" : "Banque déverrouillée")
      .replace("Negate Damage granted", isJa ? "ダメージ無効付与" : "Bouclier accordé")
      .replace("Full HP restored", isJa ? "HP全回復" : "PV restaurés au maximum")
      .replace("Lock All Leaders", isJa ? "全リーダー攻撃不可" : "Tous les leaders gelés")
      .replace("Lock Leader", isJa ? "リーダー攻撃不可" : "Leader gelé")
      .replace("Lock", isJa ? "行動不可" : "Gelé")
      .replace("Remove Effects", isJa ? "効果解除" : "Effets retirés")
      .replace("Bounce", isJa ? "手札に戻す" : "Renvoi en main")
      .replace("returned ally", isJa ? "味方を戻した" : "Allié renvoyé")
      .replace("opponent discards", isJa ? "相手は捨てる：" : "L'adversaire défausse")
      .replace("recovered 1 card", isJa ? "1枚回収" : "1 carte récupérée")
      .replace("from graveyard", isJa ? "墓地から回収" : "du cimetière")
      .replace("SP recovered", isJa ? "SP回収" : "SP récupérée")
      .replace("stole control", isJa ? "コントロール奪取" : "contrôle volé")
      .replace("Leader HP", isJa ? "リーダーHP" : "PV leader")
      .replace("Max Energy", isJa ? "最大エネルギー" : "Énergie max")
      .replace("Bank Energy", isJa ? "銀行エネルギー" : "Énergie banque")
      .replace("Energy", isJa ? "エネルギー" : "Énergie")
      .replace("card(s) to deck", isJa ? "枚をデッキへ" : "carte(s) au deck")
      .replace("summoned", isJa ? "召喚" : "invoque")
      .replace("from deck", isJa ? "デッキから" : "du deck")
      .replace("from hand", isJa ? "手札から" : "de la main")
      .replace("pulled", isJa ? "サーチ" : "ajoute")
      .replace(/\bATK\b/g, isJa ? "ATK" : "ATQ")
      .replace(/\bHP\b/g, isJa ? "HP" : "PV")
      .replace(
        /\+(Guard|Swift|Piercing Strike|Natural Recovery|Negate Damage|Rush|Overpower|Surge)\b/g,
        (_m, ab: string) => `+${translateAbilityName(ab, locale)}`,
      );
    return isJa ? `${src}：${rest}` : `${src} : ${rest}`;
  }

  // Short numeric floating deltas
  return raw
    .replace(/\bATK\b/g, isJa ? "ATK" : "ATQ")
    .replace(/\bHP\b/g, isJa ? "HP" : "PV")
    .replace(/\bLife Points\b/g, isJa ? "ライフ" : "PV leader")
    .replace(/\bBank Energy\b/g, isJa ? "銀行エネルギー" : "Énergie banque")
    .replace(/\bMax Energy\b/g, isJa ? "最大エネルギー" : "Énergie max");
}

/** Localizes engine-generated mandatory target prompt summaries. */
export function localizePendingTargetSummary(summary: string, locale: string): string {
  if (locale === "en") return summary;
  const isJa = locale === "ja";
  return summary
    .replace("Select ally to buff", isJa ? "強化する味方を選択" : "Choisir un allié à renforcer")
    .replace("Select ally to heal", isJa ? "回復する味方を選択" : "Choisir un allié à soigner")
    .replace("Select enemy unit", isJa ? "敵ユニットを選択" : "Choisir une unité ennemie")
    .replace("Select target", isJa ? "対象を選択" : "Choisir une cible")
    .replace(/\bATK\b/g, isJa ? "ATK" : "ATQ")
    .replace(/\bHP\b/g, isJa ? "HP" : "PV");
}
