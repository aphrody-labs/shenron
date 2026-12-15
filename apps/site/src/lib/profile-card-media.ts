// SPDX-License-Identifier: Apache-2.0
/**
 * Pure catalog, pricing, rarity, curated canon badges/titles, crop geometry,
 * card style options, and key-parsing helpers for the Shenron Profile Card
 * Studio and `/shop`.
 *
 * Client- & Workers-safe: no `server-only`, no database imports.
 */

export type CardMediaKind =
  | "episode_frame"
  | "episode_cover"
  | "databook_cover"
  | "manga_cover"
  | "theme_banner"
  | "shop_banner";

export type CardRarity = "common" | "rare" | "epic" | "legendary" | "mythic";
export type ShopItemType = "card" | "badge" | "color" | "title" | "banner" | "quote";

export type CardLayoutId = "classic" | "scouter" | "manga" | "carddass" | "cinema";
export type AvatarFrameId = "none" | "dragonball" | "ssj" | "ultra" | "scouter" | "majin" | "hakai";
export type CardBgFilter = "none" | "manga" | "retro" | "aura" | "blur";
export type XpGaugeStyle = "classic" | "kamehameha" | "finalflash" | "galick" | "kaioken";
export type CardStickerId =
  | "kame"
  | "go"
  | "kaio"
  | "majin"
  | "dragon4"
  | "capsule"
  | "shenron"
  | "god";
export type CardStatKey =
  | "level"
  | "zeni"
  | "messages"
  | "ki"
  | "achievements"
  | "inventory"
  | "rank";

export interface CardMediaItem {
  /** Stable inventory key, e.g. `ep:123:0`, `ep-cover:123`, `db:42`, `manga:12`, `theme:goku`. */
  key: string;
  kind: CardMediaKind;
  title: string;
  subtitle: string;
  imageUrl: string;
  price: number;
  rarity: CardRarity;
  owned: boolean;
  series?: string | null;
  category?: string | null;
  notable?: boolean;
}

export interface ProfileCardCropConfig {
  mediaKey: string;
  imageUrl: string;
  title?: string | null;
  /** Horizontal focal point in percent (0 = left, 50 = center, 100 = right). */
  cropX: number;
  /** Vertical focal point in percent (0 = top, 50 = center, 100 = bottom). */
  cropY: number;
  /** Zoom multiplier (1.0 to 3.0). */
  zoom: number;
  /** Background image opacity over the dark card base (0.2 to 0.85). */
  opacity: number;
  /** Mirror image horizontally (useful to place a character on the right side). */
  flipX?: boolean;
  /** Visual filter applied to the background artwork. */
  filter?: CardBgFilter;
}

export interface ProfileCardStyleConfig {
  layout: CardLayoutId;
  avatarFrame: AvatarFrameId;
  xpGauge: XpGaugeStyle;
  stickers: CardStickerId[];
  stats: [CardStatKey, CardStatKey, CardStatKey, CardStatKey];
  quoteId: string | null;
}

export interface ProfileCardPreset {
  slot: 1 | 2 | 3;
  name: string;
  updatedAt: number;
  equipped: {
    card: string | null;
    badge: string | null;
    color: string | null;
    title: string | null;
    banner: string | null;
  };
  customBg: ProfileCardCropConfig | null;
  style: ProfileCardStyleConfig;
}

export const DEFAULT_CARD_STYLE: ProfileCardStyleConfig = {
  layout: "classic",
  avatarFrame: "none",
  xpGauge: "classic",
  stickers: [],
  stats: ["level", "zeni", "messages", "ki"],
  quoteId: null,
};

export const CARD_LAYOUT_OPTIONS: ReadonlyArray<{
  id: CardLayoutId;
  label: string;
  description: string;
}> = [
  {
    id: "classic",
    label: "Classique DBFR",
    description: "Modèle officiel identique au bot Discord",
  },
  {
    id: "scouter",
    label: "Scouter HUD",
    description: "Détecteur tactique vert/or & grille de combat",
  },
  {
    id: "manga",
    label: "Planche Manga",
    description: "Cadre encré style Toriyama & trame screentone",
  },
  {
    id: "carddass",
    label: "Carddass Collector",
    description: "Bordure dorée collector & étoiles de prestige",
  },
  {
    id: "cinema",
    label: "Cinéma Minimal",
    description: "Met l'image d'épisode ou databook en plein écran",
  },
];

export const AVATAR_FRAME_OPTIONS: ReadonlyArray<{ id: AvatarFrameId; label: string }> = [
  { id: "none", label: "Standard" },
  { id: "dragonball", label: "Dragon Ball 4★" },
  { id: "ssj", label: "Éclairs SSJ" },
  { id: "ultra", label: "Ultra Instinct" },
  { id: "scouter", label: "Viseur Scouter" },
  { id: "majin", label: "Sceau Majin" },
  { id: "hakai", label: "Aura Hakai" },
];

export const BG_FILTER_OPTIONS: ReadonlyArray<{ id: CardBgFilter; label: string }> = [
  { id: "none", label: "Normal" },
  { id: "manga", label: "Manga N&B" },
  { id: "retro", label: "Rétro DBZ 90s" },
  { id: "aura", label: "Teinte Aura" },
  { id: "blur", label: "Flou Bokeh" },
];

export const XP_GAUGE_OPTIONS: ReadonlyArray<{ id: XpGaugeStyle; label: string; color: string }> = [
  { id: "classic", label: "Thème", color: "#F59E0B" },
  { id: "kamehameha", label: "Kamehameha", color: "#38BDF8" },
  { id: "finalflash", label: "Final Flash", color: "#FACC15" },
  { id: "galick", label: "Galick Gun", color: "#C084FC" },
  { id: "kaioken", label: "Kaio-ken", color: "#F43F5E" },
];

export const CARD_STICKER_OPTIONS: ReadonlyArray<{
  id: CardStickerId;
  glyph: string;
  label: string;
  color: string;
}> = [
  { id: "kame", glyph: "亀", label: "Tortue", color: "#F97316" },
  { id: "go", glyph: "悟", label: "Goku", color: "#FB923C" },
  { id: "kaio", glyph: "界", label: "Kaiō", color: "#EF4444" },
  { id: "majin", glyph: "魔", label: "Majin", color: "#EC4899" },
  { id: "dragon4", glyph: "★★★★", label: "4 Étoiles", color: "#FACC15" },
  { id: "capsule", glyph: "CC", label: "Capsule Corp", color: "#38BDF8" },
  { id: "shenron", glyph: "龍", label: "Shenron", color: "#22C55E" },
  { id: "god", glyph: "神", label: "Divin", color: "#A855F7" },
];

export const CARD_STAT_OPTIONS: ReadonlyArray<{ id: CardStatKey; label: string }> = [
  { id: "level", label: "Niveau" },
  { id: "zeni", label: "Zéni" },
  { id: "messages", label: "Messages" },
  { id: "ki", label: "Niveau de Ki" },
  { id: "achievements", label: "Succès" },
  { id: "inventory", label: "Collection" },
  { id: "rank", label: "Rang Serveur" },
];

export interface CanonCardQuote {
  id: string;
  key: string;
  text: string;
  source: string;
  price: number;
}

export const CANON_CARD_QUOTES: ReadonlyArray<CanonCardQuote> = [
  {
    id: "kamehameha",
    key: "quote_kamehameha",
    text: "« Ka… Mé… Ha… Mé… HAAA !! »",
    source: "Son Goku · Tome 2",
    price: 1_200,
  },
  {
    id: "shenron",
    key: "quote_shenron",
    text: "« Énonce ton vœu. Je l'exaucerai. »",
    source: "Shenron · Tome 2",
    price: 4_800,
  },
  {
    id: "turtle",
    key: "quote_turtle",
    text: "« Bien travailler, bien étudier, bien jouer ! »",
    source: "Tortue Géniale · Tome 3",
    price: 900,
  },
  {
    id: "first_victory",
    key: "quote_first_victory",
    text: "« Le monde est immense, il existe toujours plus fort que toi. »",
    source: "Jackie Chun · Tome 5",
    price: 1_100,
  },
  {
    id: "karin",
    key: "quote_karin",
    text: "« La véritable force ne vient pas d'une eau magique, mais de ton entraînement. »",
    source: "Maître Karin · Tome 8",
    price: 1_400,
  },
  {
    id: "piccolo_honor",
    key: "quote_piccolo_honor",
    text: "« Un guerrier ne recule jamais devant son destin. »",
    source: "Piccolo · Tome 18",
    price: 1_600,
  },
  {
    id: "over8000",
    key: "quote_over8000",
    text: "« Plus de 8 000… C'est impossible ! »",
    source: "Vegeta · Tome 19",
    price: 2_800,
  },
  {
    id: "low_class_effort",
    key: "quote_low_class_effort",
    text: "« Même un guerrier de classe basse peut surpasser l'élite avec assez d'efforts. »",
    source: "Son Goku · Tome 19",
    price: 2_200,
  },
  {
    id: "kaioken_x4",
    key: "quote_kaioken_x4",
    text: "« Tant pis pour mon corps… Kaio-ken fois quatre !! »",
    source: "Son Goku · Tome 20",
    price: 2_400,
  },
  {
    id: "freezer_530000",
    key: "quote_freezer_530000",
    text: "« Ma force de combat s'élève à 530 000. »",
    source: "Freezer · Tome 24",
    price: 3_600,
  },
  {
    id: "ssj",
    key: "quote_ssj",
    text: "« Je suis le Super Saiyan, Son Goku ! »",
    source: "Son Goku · Tome 27",
    price: 5_200,
  },
  {
    id: "trunks_hope",
    key: "quote_trunks_hope",
    text: "« Je viens du futur pour changer notre destin. »",
    source: "Trunks du Futur · Tome 28",
    price: 2_600,
  },
  {
    id: "prince",
    key: "quote_prince",
    text: "« Je suis le prince de tous les Saiyans ! »",
    source: "Vegeta · Tome 29",
    price: 3_800,
  },
  {
    id: "final_flash",
    key: "quote_final_flash",
    text: "« Encaisse donc mon Final Flash si tu l'oses ! »",
    source: "Vegeta · Tome 32",
    price: 3_400,
  },
  {
    id: "cell_perfect",
    key: "quote_cell_perfect",
    text: "« Voici le corps parfait que j'attendais tant. »",
    source: "Cell · Tome 32",
    price: 3_000,
  },
  {
    id: "gohan",
    key: "quote_gohan",
    text: "« Libère toute ta colère, Gohan ! »",
    source: "C-16 · Tome 34",
    price: 4_200,
  },
  {
    id: "gohan_ssj2",
    key: "quote_gohan_ssj2",
    text: "« Ça suffit maintenant… Je ne te pardonnerai jamais. »",
    source: "Son Gohan · Tome 34",
    price: 4_600,
  },
  {
    id: "father_son",
    key: "quote_father_son",
    text: "« Ne doute jamais de ta force, Gohan. Vas-y à fond ! »",
    source: "Son Goku · Tome 35",
    price: 5_000,
  },
  {
    id: "majin_pride",
    key: "quote_majin_pride",
    text: "« Un Saiyan garde toujours sa fierté ! »",
    source: "Vegeta · Tome 38",
    price: 3_500,
  },
  {
    id: "majin",
    key: "quote_majin",
    text: "« Adieu Bulma, Trunks… et toi aussi Kakarot. »",
    source: "Vegeta · Tome 39",
    price: 5_800,
  },
  {
    id: "ssj3_beyond",
    key: "quote_ssj3_beyond",
    text: "« Et voici comment on va encore plus loin… Super Saiyan 3 ! »",
    source: "Son Goku · Tome 40",
    price: 4_500,
  },
  {
    id: "fusion",
    key: "quote_fusion",
    text: "« Fu… sion… HA !! »",
    source: "Goten & Trunks · Tome 40",
    price: 2_000,
  },
  {
    id: "vegito_yosh",
    key: "quote_vegito_yosh",
    text: "« YOSHAA !! Place à Vegetto ! »",
    source: "Vegetto · Tome 42",
    price: 6_200,
  },
  {
    id: "vegeta_number_one",
    key: "quote_vegeta_number_one",
    text: "« Vas-y Kakarot… Tu es le numéro un ! »",
    source: "Vegeta · Tome 42",
    price: 6_800,
  },
  {
    id: "genkidama",
    key: "quote_genkidama",
    text: "« Partagez votre énergie avec moi ! »",
    source: "Son Goku · Tome 42",
    price: 5_500,
  },
  {
    id: "buu_reincarnation",
    key: "quote_buu_reincarnation",
    text: "« Reviens en quelqu'un de bien… J'espère qu'on se battra à nouveau ! »",
    source: "Son Goku · Tome 42",
    price: 3_200,
  },
  {
    id: "beerus_hakai",
    key: "quote_beerus_hakai",
    text: "« Avant la création vient la destruction. Hakai. »",
    source: "Beerus · Dragon Ball Super",
    price: 6_600,
  },
  {
    id: "whis_instinct",
    key: "quote_whis_instinct",
    text: "« Laisse chaque partie de ton corps penser par elle-même. »",
    source: "Whis · Dragon Ball Super",
    price: 4_000,
  },
  {
    id: "ultra_instinct_silence",
    key: "quote_ultra_instinct_silence",
    text: "« Le cœur calme, le corps libre : voici l'Ultra Instinct. »",
    source: "Son Goku · Dragon Ball Super",
    price: 7_500,
  },
  {
    id: "broly_roar",
    key: "quote_broly_roar",
    text: "« Sa puissance augmente encore… Il apprend en plein combat ! »",
    source: "Vegeta · Dragon Ball Super: Broly",
    price: 4_400,
  },
  {
    id: "piccolo_orange",
    key: "quote_piccolo_orange",
    text: "« Shenron m'a offert un petit bonus. »",
    source: "Piccolo · Super Hero",
    price: 3_900,
  },
  {
    id: "daima_adventure",
    key: "quote_daima_adventure",
    text: "« Cap sur le Royaume des Démons, une nouvelle aventure commence ! »",
    source: "Son Goku · Dragon Ball Daima",
    price: 2_900,
  },
];

/** Minimum floor price so EVERY item in the shop costs Zeni (zero freebies). */
export const MIN_PAID_SHOP_PRICE = 500;

/** Guarantees every shop item carries a strict positive Zeni price. */
export function enforcePaidShopPrice(price: number, type: ShopItemType): number {
  if (Number.isFinite(price) && price >= MIN_PAID_SHOP_PRICE) return Math.round(price);
  switch (type) {
    case "banner":
    case "card":
      return 1_500;
    case "title":
    case "quote":
      return 1_000;
    case "badge":
      return 1_200;
    case "color":
      return 800;
  }
}

/** Economy-balanced Zeni prices aligned with `shop_items` banners (1 500 – 5 000 Ƶ). */
export const CARD_MEDIA_PRICES = {
  episodeFrameStandard: 1_200,
  episodeFrameNotable: 1_800,
  episodeCover: 1_500,
  mangaCover: 2_000,
  databookStandard: 2_500,
  databookPremium: 3_500,
} as const;

export function rarityForPrice(price: number): CardRarity {
  if (price >= 6_500) return "mythic";
  if (price >= 4_500) return "legendary";
  if (price >= 2_500) return "epic";
  if (price >= 1_500) return "rare";
  return "common";
}

export const RARITY_META: Record<
  CardRarity,
  { label: string; border: string; badge: string; text: string; glow: string }
> = {
  common: {
    label: "Commun",
    border: "border-emerald-400/40",
    badge: "bg-emerald-500/20 text-emerald-200 border border-emerald-400/35",
    text: "text-emerald-300",
    glow: "shadow-[0_0_24px_rgba(16,185,129,0.12)]",
  },
  rare: {
    label: "Rare",
    border: "border-sky-400/55",
    badge: "bg-sky-500/25 text-sky-200 border border-sky-400/45",
    text: "text-sky-300",
    glow: "shadow-[0_0_28px_rgba(56,189,248,0.18)]",
  },
  epic: {
    label: "Épique",
    border: "border-fuchsia-400/60",
    badge: "bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/45",
    text: "text-fuchsia-300",
    glow: "shadow-[0_0_32px_rgba(217,70,239,0.22)]",
  },
  legendary: {
    label: "Légendaire",
    border: "border-amber-400/75",
    badge: "bg-amber-500/25 text-amber-200 border border-amber-300/55",
    text: "text-amber-300",
    glow: "shadow-[0_0_38px_rgba(251,191,36,0.26)]",
  },
  mythic: {
    label: "Divin",
    border: "border-rose-400/80",
    badge: "bg-gradient-to-r from-amber-400/30 via-fuchsia-500/30 to-cyan-400/30 text-white border border-amber-200/60",
    text: "text-amber-200",
    glow: "shadow-[0_0_44px_rgba(244,63,94,0.28)]",
  },
};

export interface CuratedShopExtra {
  key: string;
  type: "badge" | "title" | "quote";
  name: string;
  description: string;
  price: number;
  meta?: Record<string, unknown>;
}

/**
 * Rich canon Dragon Ball badges & titles merged seamlessly with `bot.shop_items`
 * so `/shop` and the Profile Card Studio always offer a complete collection.
 */
export const CURATED_SHOP_EXTRAS: readonly CuratedShopExtra[] = [
  // ── Badges d'emblème (14) ─────────────────────────────────────────────────
  {
    key: "badge_kame",
    type: "badge",
    name: "亀 École de la Tortue",
    description: "L'emblème historique des disciples de Kamé Sennin (Tortue Géniale).",
    price: 1_200,
  },
  {
    key: "badge_go",
    type: "badge",
    name: "悟 Sceau de Son Goku",
    description: "Le kanji 悟 porté par Goku sur sa tunique lors du voyage vers Namek.",
    price: 1_800,
  },
  {
    key: "badge_kaio",
    type: "badge",
    name: "界 Emblème de Maître Kaiō",
    description: "Insigne du Maître de la Galaxie du Nord, inventeur du Kaio-ken.",
    price: 2_000,
  },
  {
    key: "badge_dragon_4",
    type: "badge",
    name: "★ Dragon Ball 4 Étoiles",
    description: "La boule de cristal léguée par Grand-Père Son Gohan.",
    price: 2_200,
  },
  {
    key: "badge_capsule",
    type: "badge",
    name: "◎ Capsule Corporation",
    description: "Le logo officiel du groupe technologique de la famille Brief.",
    price: 1_500,
  },
  {
    key: "badge_red_ribbon",
    type: "badge",
    name: "❖ Armée du Ruban Rouge",
    description: "L'insigne de l'organisation militaire redoutée sur Terre.",
    price: 1_800,
  },
  {
    key: "badge_majin",
    type: "badge",
    name: "魔 Sceau Majin",
    description: "La marque de l'éveil obscur gravée par le sorcier Babidi.",
    price: 2_800,
  },
  {
    key: "badge_z_team",
    type: "badge",
    name: "⚡ Emblème Z-Fighter",
    description: "Symbole des défenseurs de la Terre face aux menaces galactiques.",
    price: 2_500,
  },
  {
    key: "badge_namek",
    type: "badge",
    name: "龍 Sceau de Porunga",
    description: "Marque des gardiens des Dragon Balls originelles de Namek.",
    price: 3_000,
  },
  {
    key: "badge_potara",
    type: "badge",
    name: "✦ Boucles Potara",
    description: "Les boucles d'oreilles sacrées des Kaiōshin permettant la fusion ultime.",
    price: 3_800,
  },
  {
    key: "badge_time_ring",
    type: "badge",
    name: "◈ Anneau du Temps",
    description: "Relique réservée aux Kaiōshin pour voyager à travers les époques.",
    price: 4_200,
  },
  {
    key: "badge_hakai",
    type: "badge",
    name: "破 Sceau de la Destruction",
    description: "Le kanji de l'énergie Hakai maîtrisée par les Dieux de la Destruction.",
    price: 5_000,
  },
  {
    key: "badge_god",
    type: "badge",
    name: "神 Aura Divine",
    description: "L'emblème réservé à ceux qui ont franchi le seuil du Ki divin.",
    price: 5_500,
  },
  {
    key: "badge_shenron",
    type: "badge",
    name: "龍 Dragon Sacré Shenron",
    description: "Insigne suprême de dragonballfr.com réservé aux collectionneurs d'élite.",
    price: 6_500,
  },

  // ── Titres honorifiques (38) ──────────────────────────────────────────────
  {
    key: "title_low_class",
    type: "title",
    name: "Guerrier de Classe Basse",
    description: "Même un guerrier de classe basse peut surpasser l'élite par l'effort.",
    price: 1_000,
  },
  {
    key: "title_turtle_disciple",
    type: "title",
    name: "Disciple de Tortue Géniale",
    description: "Formé sur l'île de Kamé House à coups de livraisons de lait.",
    price: 1_200,
  },
  {
    key: "title_karin_climber",
    type: "title",
    name: "Grimpeur de la Tour Karin",
    description: "A escaladé la tour sacrée à mains nues pour décrocher l'eau divine.",
    price: 1_300,
  },
  {
    key: "title_capsule_pilot",
    type: "title",
    name: "Pilote de Capsule Corp",
    description: "Équipé des dernières capsules Hoi-Poi conçues par Bulma Brief.",
    price: 1_400,
  },
  {
    key: "title_db_hunter",
    type: "title",
    name: "Chasseur de Dragon Balls",
    description: "Parcourt le monde avec le Dragon Radar à la recherche des 7 sphères.",
    price: 1_500,
  },
  {
    key: "title_crane_rival",
    type: "title",
    name: "Maître du Kikōhō",
    description: "Adepte redouté des techniques secrètes de l'école de la Grue.",
    price: 1_700,
  },
  {
    key: "title_kintoun_rider",
    type: "title",
    name: "Cavalier du Nuage Supersonique",
    description: "Possède un cœur assez pur pour fendre les cieux sur Kinto-Un.",
    price: 1_800,
  },
  {
    key: "title_budokai_champ",
    type: "title",
    name: "Champion du Tenkaichi Budōkai",
    description: "Vainqueur du grand tournoi mondial des arts martiaux.",
    price: 2_000,
  },
  {
    key: "title_kaioken_master",
    type: "title",
    name: "Maître du Kaio-ken",
    description: "Capable de multiplier son Ki au péril de son propre corps.",
    price: 2_200,
  },
  {
    key: "title_snake_way",
    type: "title",
    name: "Coureur du Chemin du Serpent",
    description: "A traversé le million de kilomètres de l'au-delà jusqu'à Maître Kaiō.",
    price: 2_300,
  },
  {
    key: "title_namek_hero",
    type: "title",
    name: "Héros de Namek",
    description: "A tenu tête à l'empire de Freezer sous le ciel vert de Namek.",
    price: 2_500,
  },
  {
    key: "title_ginyu_elite",
    type: "title",
    name: "Élite du Commando Ginyu",
    description: "Maître absolu des poses de combat les plus flamboyantes de la galaxie.",
    price: 2_600,
  },
  {
    key: "title_yardrat_sage",
    type: "title",
    name: "Initié de Yardrat",
    description: "Maîtrise le déplacement instantané et le contrôle absolu de l'esprit.",
    price: 2_700,
  },
  {
    key: "title_sanctuary_guard",
    type: "title",
    name: "Gardien du Sanctuaire",
    description: "Veille sur la Terre depuis le Palais de Dieu au-dessus de la Tour Karin.",
    price: 2_800,
  },
  {
    key: "title_ssj_legend",
    type: "title",
    name: "Légende Super Saiyan",
    description: "Le guerrier doré né d'une colère pure, redouté dans tout l'univers.",
    price: 3_000,
  },
  {
    key: "title_android_hunter",
    type: "title",
    name: "Fléau des Cyborgs",
    description: "Survivant indomptable des affrontements contre les créations du Dr Gero.",
    price: 3_100,
  },
  {
    key: "title_saiyan_prince",
    type: "title",
    name: "Prince des Saiyans",
    description: "Fierté inébranlable de la lignée royale de la planète Vegeta.",
    price: 3_200,
  },
  {
    key: "title_future_warrior",
    type: "title",
    name: "Guerrier du Futur",
    description: "Voyageur temporel prêt à tout pour sauver sa chronologie.",
    price: 3_200,
  },
  {
    key: "title_time_chamber",
    type: "title",
    name: "Vétéran de la Salle du Temps",
    description: "Une année d'entraînement extrême condensée en une seule journée.",
    price: 3_400,
  },
  {
    key: "title_cell_victor",
    type: "title",
    name: "Vainqueur du Cell Game",
    description: "A triomphé de l'être parfait sur l'arène du Cell Game.",
    price: 3_500,
  },
  {
    key: "title_great_saiyaman",
    type: "title",
    name: "Justicier de Satan City",
    description: "Défend les innocents avec un sens aigu de la justice et des poses.",
    price: 2_400,
  },
  {
    key: "title_z_pride",
    type: "title",
    name: "Fierté de la Z-Team",
    description: "Pilier incontournable de la communauté Dragon Ball France.",
    price: 3_800,
  },
  {
    key: "title_majin_awakened",
    type: "title",
    name: "Éveillé du Sceau Majin",
    description: "A sacrifié sa retenue pour réveiller une puissance destructrice.",
    price: 4_100,
  },
  {
    key: "title_kaioshin_sword",
    type: "title",
    name: "Porteur de la Z-Sword",
    description: "A arraché l'épée légendaire du socle sacré du monde des Kaiōshin.",
    price: 4_300,
  },
  {
    key: "title_potara_fusion",
    type: "title",
    name: "Guerrier de la Fusion Ultime",
    description: "Né de l'union parfaite de deux rivaux légendaires.",
    price: 4_600,
  },
  {
    key: "title_universe7",
    type: "title",
    name: "Sauveur de l'Univers 7",
    description: "Dernier survivant du Tournoi du Pouvoir dans le Monde du Vide.",
    price: 4_800,
  },
  {
    key: "title_galactic_emperor",
    type: "title",
    name: "Empereur Galactique",
    description: "Règne sur la galaxie d'une main de fer et d'un éclat doré implacable.",
    price: 5_000,
  },
  {
    key: "title_broly_wrath",
    type: "title",
    name: "Colère du Saiyan Légendaire",
    description: "Une puissance brute incontrôlable qui brise les dimensions.",
    price: 5_200,
  },
  {
    key: "title_hakaishin",
    type: "title",
    name: "Hakai-shin",
    description: "Porteur de l'équilibre cosmique et de l'énergie de destruction.",
    price: 5_500,
  },
  {
    key: "title_angel_attendant",
    type: "title",
    name: "Guide des Anges",
    description: "Maîtrise le retour temporel et l'art martial au-delà des dieux.",
    price: 5_800,
  },
  {
    key: "title_porunga_chosen",
    type: "title",
    name: "Élu de Porunga",
    description: "Maîtrise la langue namek et peut formuler trois vœux sacrés.",
    price: 6_000,
  },
  {
    key: "title_ultra_ego",
    type: "title",
    name: "Maître de l'Ultra Ego",
    description: "Transforme chaque coup reçu en une flamme de combat sans limite.",
    price: 6_600,
  },
  {
    key: "title_ultra_instinct",
    type: "title",
    name: "Éveillé de l'Ultra Instinct",
    description: "Le corps réagit de lui-même au-delà de toute pensée consciente.",
    price: 6_800,
  },
  {
    key: "title_beast_awakening",
    type: "title",
    name: "Éveil Beast",
    description: "Le potentiel enfoui de Son Gohan libéré dans sa forme ultime.",
    price: 6_900,
  },
  {
    key: "title_demon_realm_king",
    type: "title",
    name: "Conquérant du Royaume des Démons",
    description: "A traversé les trois mondes démoniaques de Dragon Ball Daima.",
    price: 5_400,
  },
  {
    key: "title_super_dragon_guardian",
    type: "title",
    name: "Gardien des Super Dragon Balls",
    description: "Veille sur les sept sphères planétaires forgées par Zalama.",
    price: 7_800,
  },
  {
    key: "title_shenron_summoner",
    type: "title",
    name: "Invocateur de Shenron",
    description: "A réuni les sept Dragon Balls et fait obscurcir le ciel.",
    price: 8_000,
  },
  {
    key: "title_zeno_friend",
    type: "title",
    name: "Ami du Roi de Tout",
    description: "Possède le bouton divin capable de convoquer le souverain des 12 univers.",
    price: 9_500,
  },

  // ── Citations de profil canoniques (toutes payantes en boutique) ──────────
  ...CANON_CARD_QUOTES.map(
    (quote): CuratedShopExtra => ({
      key: quote.key,
      type: "quote",
      name: quote.text,
      description: quote.source,
      price: quote.price,
      meta: { quoteId: quote.id, source: quote.source },
    }),
  ),
];

const PREMIUM_DATABOOK_RE =
  /daizenshuu|ch[oō]zensh[uū]|super exciting|landmark|forever|art\s*book|illustration|compendium|encyclop/i;

export function priceForEpisodeFrame(isNotable: boolean): number {
  return isNotable ? CARD_MEDIA_PRICES.episodeFrameNotable : CARD_MEDIA_PRICES.episodeFrameStandard;
}

export function priceForEpisodeCover(): number {
  return CARD_MEDIA_PRICES.episodeCover;
}

export function priceForMangaCover(): number {
  return CARD_MEDIA_PRICES.mangaCover;
}

export function priceForDatabookCover(
  category: string | null | undefined,
  title: string | null | undefined,
): number {
  const cat = (category ?? "").trim().toLowerCase();
  if (cat === "databook" || cat === "art book" || cat === "artbook") {
    return CARD_MEDIA_PRICES.databookPremium;
  }
  if (title && PREMIUM_DATABOOK_RE.test(title)) {
    return CARD_MEDIA_PRICES.databookPremium;
  }
  return CARD_MEDIA_PRICES.databookStandard;
}

export type ParsedCardMediaKey =
  | { kind: "episode_frame"; episodeId: number; frameIndex: number }
  | { kind: "episode_cover"; episodeId: number }
  | { kind: "databook_cover"; databookId: number }
  | { kind: "manga_cover"; volumeId: number }
  | { kind: "theme_banner"; themeId: string }
  | { kind: "shop_banner"; bannerKey: string };

const EP_FRAME_RE = /^ep:(\d{1,7}):(\d{1,4})$/;
const EP_COVER_RE = /^ep-cover:(\d{1,7})$/;
const DB_COVER_RE = /^db:(\d{1,7})$/;
const MANGA_COVER_RE = /^manga:(\d{1,7})$/;
const THEME_BANNER_RE = /^theme:([a-z0-9_-]{1,32})$/i;
const SHOP_BANNER_RE = /^banner:([a-z0-9_-]{1,64})$/i;

export function parseCardMediaKey(key: string | null | undefined): ParsedCardMediaKey | null {
  if (!key) return null;
  const trimmed = key.trim();
  const epFrame = EP_FRAME_RE.exec(trimmed);
  if (epFrame) {
    return {
      kind: "episode_frame",
      episodeId: Number(epFrame[1]),
      frameIndex: Number(epFrame[2]),
    };
  }
  const epCover = EP_COVER_RE.exec(trimmed);
  if (epCover) {
    return { kind: "episode_cover", episodeId: Number(epCover[1]) };
  }
  const dbCover = DB_COVER_RE.exec(trimmed);
  if (dbCover) {
    return { kind: "databook_cover", databookId: Number(dbCover[1]) };
  }
  const mangaCover = MANGA_COVER_RE.exec(trimmed);
  if (mangaCover) {
    return { kind: "manga_cover", volumeId: Number(mangaCover[1]) };
  }
  const themeBanner = THEME_BANNER_RE.exec(trimmed);
  if (themeBanner) {
    return { kind: "theme_banner", themeId: themeBanner[1]!.toLowerCase().replace(/^card_/, "") };
  }
  const shopBanner = SHOP_BANNER_RE.exec(trimmed);
  if (shopBanner) {
    return { kind: "shop_banner", bannerKey: shopBanner[1]! };
  }
  return null;
}

const VALID_FILTERS = new Set<CardBgFilter>(["none", "manga", "retro", "aura", "blur"]);
const VALID_LAYOUTS = new Set<CardLayoutId>(["classic", "scouter", "manga", "carddass", "cinema"]);
const VALID_FRAMES = new Set<AvatarFrameId>([
  "none",
  "dragonball",
  "ssj",
  "ultra",
  "scouter",
  "majin",
  "hakai",
]);
const VALID_GAUGES = new Set<XpGaugeStyle>([
  "classic",
  "kamehameha",
  "finalflash",
  "galick",
  "kaioken",
]);
const VALID_STICKERS = new Set<CardStickerId>([
  "kame",
  "go",
  "kaio",
  "majin",
  "dragon4",
  "capsule",
  "shenron",
  "god",
]);
const VALID_STATS = new Set<CardStatKey>([
  "level",
  "zeni",
  "messages",
  "ki",
  "achievements",
  "inventory",
  "rank",
]);

export function clampCropConfig(input: Partial<ProfileCardCropConfig>): {
  cropX: number;
  cropY: number;
  zoom: number;
  opacity: number;
  flipX: boolean;
  filter: CardBgFilter;
} {
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? v
      : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : fallback;

  const cropX = Math.min(100, Math.max(0, Math.round(num(input.cropX, 50))));
  const cropY = Math.min(100, Math.max(0, Math.round(num(input.cropY, 50))));
  const zoom = Math.min(3, Math.max(1, Math.round(num(input.zoom, 1.15) * 100) / 100));
  const opacity = Math.min(0.85, Math.max(0.2, Math.round(num(input.opacity, 0.55) * 100) / 100));
  const flipX = Boolean(input.flipX);
  const filter: CardBgFilter =
    input.filter && VALID_FILTERS.has(input.filter) ? input.filter : "none";
  return { cropX, cropY, zoom, opacity, flipX, filter };
}

export function sanitizeCardStyle(
  input: Partial<ProfileCardStyleConfig> | null | undefined,
): ProfileCardStyleConfig {
  if (!input || typeof input !== "object") return { ...DEFAULT_CARD_STYLE };
  const layout =
    input.layout && VALID_LAYOUTS.has(input.layout) ? input.layout : DEFAULT_CARD_STYLE.layout;
  const avatarFrame =
    input.avatarFrame && VALID_FRAMES.has(input.avatarFrame)
      ? input.avatarFrame
      : DEFAULT_CARD_STYLE.avatarFrame;
  const xpGauge =
    input.xpGauge && VALID_GAUGES.has(input.xpGauge) ? input.xpGauge : DEFAULT_CARD_STYLE.xpGauge;
  const stickers = Array.isArray(input.stickers)
    ? [...new Set(input.stickers.filter((s): s is CardStickerId => VALID_STICKERS.has(s)))].slice(
        0,
        2,
      )
    : [];
  const rawStats = Array.isArray(input.stats)
    ? input.stats.filter((s): s is CardStatKey => VALID_STATS.has(s))
    : [];
  const stats: [CardStatKey, CardStatKey, CardStatKey, CardStatKey] = [
    rawStats[0] ?? "level",
    rawStats[1] ?? "zeni",
    rawStats[2] ?? "messages",
    rawStats[3] ?? "ki",
  ];
  const quoteId =
    typeof input.quoteId === "string" && CANON_CARD_QUOTES.some((q) => q.id === input.quoteId)
      ? input.quoteId
      : null;
  return { layout, avatarFrame, xpGauge, stickers, stats, quoteId };
}

/**
 * Computes the SVG `<image>` x, y, width, height inside a 1000x360 viewport
 * for a given crop focal point (0..100%) and zoom factor (1..3).
 */
export function computeCardImageViewport(
  cropX: number,
  cropY: number,
  zoom: number,
  cardWidth = 1000,
  cardHeight = 360,
): { x: number; y: number; width: number; height: number } {
  const safe = clampCropConfig({ cropX, cropY, zoom });
  const width = Math.round(cardWidth * safe.zoom);
  const height = Math.round(cardHeight * safe.zoom);
  const overflowX = width - cardWidth;
  const overflowY = height - cardHeight;
  const x = -Math.round((overflowX * safe.cropX) / 100);
  const y = -Math.round((overflowY * safe.cropY) / 100);
  return { x, y, width, height };
}

/** Convert a Discord integer role color (`0xRRGGBB`) to `#rrggbb`, or null when 0. */
export function discordColorIntToHex(color: number | string | null | undefined): string | null {
  if (color === null || color === undefined) return null;
  const n = typeof color === "number" ? color : Number(color);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `#${Math.trunc(n).toString(16).padStart(6, "0").slice(-6)}`;
}
