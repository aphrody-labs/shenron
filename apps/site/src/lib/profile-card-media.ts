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
export type CardBannerOverlayId =
  | "auto"
  | "none"
  | "noir"
  | "dark"
  | "cinema"
  | "theme"
  | "blue"
  | "crimson"
  | "gold"
  | "emerald";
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
  | "rank"
  | "knowledgeScore"
  | "knowledgeRank"
  | "race"
  | "raceRank"
  | "favCharacter"
  | "hatedCharacter";

export const MAX_PROFILE_CHARACTERS_PER_LIST = 5;

export interface ProfileCharacterPick {
  slug: string;
  name: string;
  image: string | null;
  race?: string | null;
}

export interface ProfileCharactersPrefs {
  /** Ordered Top 5 favorite characters (`#1` is index 0). */
  favorites: ProfileCharacterPick[];
  /** Ordered Top 5 hated characters (`#1` is index 0). */
  hatedList: ProfileCharacterPick[];
  /** Primary `#1` favorite character (alias of `favorites[0] ?? null`). */
  favorite: ProfileCharacterPick | null;
  /** Primary `#1` hated character (alias of `hatedList[0] ?? null`). */
  hated: ProfileCharacterPick | null;
}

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

export type CardArcThemeId = "default" | "namek" | "cell" | "beerus" | "top" | "planche";

export interface ProfileCardStyleConfig {
  layout: CardLayoutId;
  avatarFrame: AvatarFrameId;
  xpGauge: XpGaugeStyle;
  bannerOverlay: CardBannerOverlayId;
  stickers: CardStickerId[];
  stats: [CardStatKey, CardStatKey, CardStatKey, CardStatKey];
  quoteId: string | null;
  arcTheme?: CardArcThemeId | null;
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
  bannerOverlay: "auto",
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

export const BANNER_OVERLAY_OPTIONS: ReadonlyArray<{
  id: CardBannerOverlayId;
  label: string;
  swatch: string;
}> = [
  { id: "auto", label: "Auto", swatch: "linear-gradient(135deg,#27272A,#F59E0B)" },
  { id: "none", label: "Aucun voile", swatch: "linear-gradient(135deg,#18181B,#3F3F46)" },
  { id: "noir", label: "Noir & Blanc pur", swatch: "linear-gradient(135deg,#09090B,#F4F4F5)" },
  { id: "dark", label: "Fumée neutre", swatch: "linear-gradient(135deg,#09090B,#27272A)" },
  {
    id: "cinema",
    label: "Cinéma léger",
    swatch: "linear-gradient(180deg,rgba(255,255,255,0.18),#09090B)",
  },
  { id: "theme", label: "Aura du thème", swatch: "linear-gradient(135deg,#F97316,#FACC15)" },
  { id: "blue", label: "Voile Bleu Ki", swatch: "linear-gradient(135deg,#0284C7,#38BDF8)" },
  { id: "crimson", label: "Voile Pourpre", swatch: "linear-gradient(135deg,#991B1B,#EF4444)" },
  { id: "gold", label: "Voile Or SSJ", swatch: "linear-gradient(135deg,#B45309,#FACC15)" },
  { id: "emerald", label: "Voile Shenron", swatch: "linear-gradient(135deg,#047857,#10B981)" },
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
  { id: "knowledgeScore", label: "Note Examen DB" },
  { id: "knowledgeRank", label: "Rang Connaissance" },
  { id: "race", label: "Race / Clan" },
  { id: "raceRank", label: "Rang de Race" },
  { id: "favCharacter", label: "Perso préféré" },
  { id: "hatedCharacter", label: "Perso détesté" },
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
  {
    id: "bulma_radar",
    key: "quote_bulma_radar",
    text: "« Mon Dragon Radar ne se trompe jamais ! »",
    source: "Bulma · Tome 1",
    price: 850,
  },
  {
    id: "yamcha_wolf",
    key: "quote_yamcha_wolf",
    text: "« Goûte à la Morsure du Loup ! »",
    source: "Yamcha · Tome 1",
    price: 950,
  },
  {
    id: "krillin_destiny",
    key: "quote_krillin_destiny",
    text: "« Même sans être un Saiyan, je ne fuirai jamais le combat ! »",
    source: "Krillin · Tome 19",
    price: 1_500,
  },
  {
    id: "tenshinhan_kikoho",
    key: "quote_tenshinhan_kikoho",
    text: "« Shin Kikōhō !! Tu ne bougeras pas d'ici ! »",
    source: "Tenshinhan · Tome 31",
    price: 2_700,
  },
  {
    id: "piccolo_daimao",
    key: "quote_piccolo_daimao",
    text: "« Tremblez, mortels : le Roi Démon Piccolo est de retour ! »",
    source: "Piccolo Daimaō · Tome 12",
    price: 3_100,
  },
  {
    id: "goku_kid_fist",
    key: "quote_goku_kid_fist",
    text: "« J'y mets tout ce qui me reste dans ce dernier coup ! »",
    source: "Son Goku · Tome 14",
    price: 2_500,
  },
  {
    id: "mr_popo_sky",
    key: "quote_mr_popo_sky",
    text: "« Calme comme le ciel, rapide comme l'éclair. »",
    source: "M. Popo · Tome 14",
    price: 1_300,
  },
  {
    id: "raditz_scouter",
    key: "quote_raditz_scouter",
    text: "« Impossible… sa puissance ne cesse d'augmenter ! »",
    source: "Raditz · Tome 17",
    price: 1_450,
  },
  {
    id: "piccolo_sacrifice",
    key: "quote_piccolo_sacrifice",
    text: "« Ne meurs pas, Gohan… Tu as été le seul à me parler comme un ami. »",
    source: "Piccolo · Tome 19",
    price: 4_700,
  },
  {
    id: "nappa_earth",
    key: "quote_nappa_earth",
    text: "« Vegeta, que dit le détecteur sur sa force de combat ? »",
    source: "Nappa · Tome 19",
    price: 1_800,
  },
  {
    id: "ginyu_pose",
    key: "quote_ginyu_pose",
    text: "« En position ! Voici la pose parfaite du Commando Ginyu ! »",
    source: "Capitaine Ginyu · Tome 23",
    price: 1_650,
  },
  {
    id: "bardock_fate",
    key: "quote_bardock_fate",
    text: "« Je vais changer le destin de la planète Vegeta… et le mien ! »",
    source: "Bardock · Dragon Ball Minus / Spécial",
    price: 5_100,
  },
  {
    id: "porunga_namek",
    key: "quote_porunga_namek",
    text: "« Takkaraputo popporunga pupirittoparo !! »",
    source: "Dende · Tome 25",
    price: 2_300,
  },
  {
    id: "freezer_five_min",
    key: "quote_freezer_five_min",
    text: "« Dans cinq minutes, cette planète explosera ! »",
    source: "Freezer · Tome 27",
    price: 3_300,
  },
  {
    id: "goku_fool",
    key: "quote_goku_fool",
    text: "« Imbécile !! »",
    source: "Son Goku · Tome 28",
    price: 4_900,
  },
  {
    id: "vegeta_super_vegeta",
    key: "quote_vegeta_super_vegeta",
    text: "« Appelle-moi désormais Super Vegeta ! »",
    source: "Vegeta · Tome 32",
    price: 3_700,
  },
  {
    id: "android17_park",
    key: "quote_android17_park",
    text: "« Je protège mon île… et s'il le faut, tout l'univers. »",
    source: "C-17 · Dragon Ball Super",
    price: 3_500,
  },
  {
    id: "android18_zeni",
    key: "quote_android18_zeni",
    text: "« Un combat gratuit ? Hors de question, je veux mes Zénis. »",
    source: "C-18 · Tome 38",
    price: 2_100,
  },
  {
    id: "mr_satan_champ",
    key: "quote_mr_satan_champ",
    text: "« Tout ça n'est qu'un trucage ! Place au vrai champion du monde ! »",
    source: "M. Satan · Tome 33",
    price: 1_250,
  },
  {
    id: "gohan_ultimate",
    key: "quote_gohan_ultimate",
    text: "« Te battre ? Non… je viens te détruire. »",
    source: "Son Gohan Ultime · Tome 41",
    price: 6_100,
  },
  {
    id: "gotenks_ghost",
    key: "quote_gotenks_ghost",
    text: "« Super Ghost Kamikaze Attack !! »",
    source: "Gotenks · Tome 41",
    price: 2_450,
  },
  {
    id: "buu_chocolate",
    key: "quote_buu_chocolate",
    text: "« Je vais te transformer en chocolat ! »",
    source: "Majin Boo · Tome 39",
    price: 1_750,
  },
  {
    id: "gogeta_stardust",
    key: "quote_gogeta_stardust",
    text: "« Je ne suis ni Goku ni Vegeta : je suis celui qui va te vaincre ! »",
    source: "Gogeta · Fusion / Broly",
    price: 7_200,
  },
  {
    id: "black_rose",
    key: "quote_black_rose",
    text: "« Contemple la beauté sublime du Super Saiyan Rosé ! »",
    source: "Goku Black · Dragon Ball Super",
    price: 5_400,
  },
  {
    id: "zamasu_justice",
    key: "quote_zamasu_justice",
    text: "« Au nom de la justice divine, le plan Zéro Mortel s'accomplit. »",
    source: "Zamasu · Dragon Ball Super",
    price: 4_300,
  },
  {
    id: "hit_timeskip",
    key: "quote_hit_timeskip",
    text: "« Je continue de progresser… même au cœur de mon Saut Temporel. »",
    source: "Hit · Dragon Ball Super",
    price: 4_600,
  },
  {
    id: "jiren_strength",
    key: "quote_jiren_strength",
    text: "« La force est absolue. Tout le reste s'efface devant elle. »",
    source: "Jiren · Dragon Ball Super",
    price: 5_900,
  },
  {
    id: "vegeta_ultra_ego",
    key: "quote_vegeta_ultra_ego",
    text: "« Plus mon sang bout, plus mon Ultra Ego devient sans limite ! »",
    source: "Vegeta · Dragon Ball Super",
    price: 7_800,
  },
  {
    id: "gohan_beast_makanko",
    key: "quote_gohan_beast_makanko",
    text: "« À mon tour maintenant… Makankōsappō !! »",
    source: "Son Gohan Beast · Super Hero",
    price: 8_200,
  },
  {
    id: "goku_ssj4_daima",
    key: "quote_goku_ssj4_daima",
    text: "« Je gardais cette forme en réserve pour un adversaire comme toi ! »",
    source: "Son Goku · Dragon Ball Daima",
    price: 6_700,
  },
  {
    id: "zeno_squish",
    key: "quote_zeno_squish",
    text: "« C'était vraiment trop bien ! On recommence ? »",
    source: "Zen'ō · Dragon Ball Super",
    price: 9_000,
  },
];

export interface ShopColorVisual {
  hex: string;
  secondaryHex?: string;
  gradient?: string;
  isDark?: boolean;
}

const KNOWN_SHOP_COLORS: Record<string, ShopColorVisual> = {
  couleur_blanc: { hex: "#F8FAFC" },
  couleur_bleu: { hex: "#2563EB" },
  couleur_bleu_clair: { hex: "#38BDF8" },
  couleur_gris: { hex: "#94A3B8" },
  couleur_jaune: { hex: "#FACC15" },
  couleur_jaune_clair: { hex: "#FEF08A" },
  couleur_noir: { hex: "#111827", secondaryHex: "#334155", isDark: true },
  couleur_orange: { hex: "#F97316" },
  couleur_orange_clair: { hex: "#FDBA74" },
  couleur_rose: { hex: "#EC4899" },
  couleur_rose_clair: { hex: "#F9A8D4" },
  couleur_rouge: { hex: "#EF4444" },
  couleur_rouge_clair: { hex: "#FCA5A5" },
  couleur_vert: { hex: "#22C55E" },
  couleur_vert_clair: { hex: "#86EFAC" },
  couleur_violet: { hex: "#9333EA" },
  couleur_violet_clair: { hex: "#C4B5FD" },
  bleu_premium: {
    hex: "#0EA5E9",
    secondaryHex: "#6366F1",
    gradient: "linear-gradient(135deg, #38BDF8, #2563EB, #6366F1)",
  },
  jaune_premium: {
    hex: "#FACC15",
    secondaryHex: "#F59E0B",
    gradient: "linear-gradient(135deg, #FEF08A, #FACC15, #F59E0B)",
  },
  couleur_monochrome: {
    hex: "#E2E8F0",
    secondaryHex: "#334155",
    gradient: "linear-gradient(135deg, #F8FAFC, #94A3B8, #1E293B)",
  },
  orange_premium: {
    hex: "#FB923C",
    secondaryHex: "#EA580C",
    gradient: "linear-gradient(135deg, #FDE047, #F97316, #DC2626)",
  },
  rouge_premium: {
    hex: "#F43F5E",
    secondaryHex: "#B91C1C",
    gradient: "linear-gradient(135deg, #FB7185, #EF4444, #991B1B)",
  },
  vert_premium: {
    hex: "#10B981",
    secondaryHex: "#047857",
    gradient: "linear-gradient(135deg, #6EE7B7, #10B981, #047857)",
  },
  violet_premium: {
    hex: "#A855F7",
    secondaryHex: "#6D28D9",
    gradient: "linear-gradient(135deg, #E879F9, #A855F7, #5B21B6)",
  },
  couleur_feu: {
    hex: "#FF6B00",
    secondaryHex: "#EF4444",
    gradient: "linear-gradient(135deg, #FEF08A, #F97316, #DC2626)",
  },
  rose_premium: {
    hex: "#F472B6",
    secondaryHex: "#DB2777",
    gradient: "linear-gradient(135deg, #FBCFE8, #EC4899, #9D174D)",
  },
  couleur_galaxie: {
    hex: "#818CF8",
    secondaryHex: "#38BDF8",
    gradient: "linear-gradient(135deg, #38BDF8, #6366F1, #C026D3, #0F172A)",
  },
  couleur_premium: {
    hex: "#FACC15",
    secondaryHex: "#EC4899",
    gradient: "linear-gradient(135deg, #FDE047, #FB923C, #EC4899, #38BDF8)",
  },
};

/**
 * Resolves a vivid preview color & optional gradient for any color shop item,
 * using Discord's synced `roleColor` first while preserving special gradients
 * and readable swatches for dark/neutral colors when the public API omits hex.
 */
export function resolveShopColorVisual(
  key: string,
  name: string,
  roleColor?: string | null,
): ShopColorVisual {
  const normalizedKey = key.trim().toLowerCase();
  const known = KNOWN_SHOP_COLORS[normalizedKey];
  const validRole =
    typeof roleColor === "string" && /^#[0-9a-fA-F]{6}$/.test(roleColor.trim())
      ? roleColor.trim()
      : null;

  if (known) {
    return {
      ...known,
      hex: validRole && !known.gradient ? validRole : known.hex,
    };
  }
  if (validRole) {
    const r = parseInt(validRole.slice(1, 3), 16);
    const g = parseInt(validRole.slice(3, 5), 16);
    const b = parseInt(validRole.slice(5, 7), 16);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return { hex: validRole, isDark: luma < 45 };
  }

  const lower = `${normalizedKey} ${name.toLowerCase()}`;
  if (lower.includes("galax")) return KNOWN_SHOP_COLORS.couleur_galaxie!;
  if (lower.includes("feu") || lower.includes("fire")) return KNOWN_SHOP_COLORS.couleur_feu!;
  if (lower.includes("blanc") || lower.includes("white")) return KNOWN_SHOP_COLORS.couleur_blanc!;
  if (lower.includes("noir") || lower.includes("black")) return KNOWN_SHOP_COLORS.couleur_noir!;
  if (lower.includes("gris") || lower.includes("gray")) return KNOWN_SHOP_COLORS.couleur_gris!;
  if (lower.includes("bleu") || lower.includes("blue")) {
    return lower.includes("clair")
      ? KNOWN_SHOP_COLORS.couleur_bleu_clair!
      : KNOWN_SHOP_COLORS.couleur_bleu!;
  }
  if (lower.includes("jaune") || lower.includes("yellow") || lower.includes("or")) {
    return lower.includes("clair")
      ? KNOWN_SHOP_COLORS.couleur_jaune_clair!
      : KNOWN_SHOP_COLORS.couleur_jaune!;
  }
  if (lower.includes("orange")) {
    return lower.includes("clair")
      ? KNOWN_SHOP_COLORS.couleur_orange_clair!
      : KNOWN_SHOP_COLORS.couleur_orange!;
  }
  if (lower.includes("rose") || lower.includes("pink")) {
    return lower.includes("clair")
      ? KNOWN_SHOP_COLORS.couleur_rose_clair!
      : KNOWN_SHOP_COLORS.couleur_rose!;
  }
  if (lower.includes("rouge") || lower.includes("red")) {
    return lower.includes("clair")
      ? KNOWN_SHOP_COLORS.couleur_rouge_clair!
      : KNOWN_SHOP_COLORS.couleur_rouge!;
  }
  if (lower.includes("vert") || lower.includes("green")) {
    return lower.includes("clair")
      ? KNOWN_SHOP_COLORS.couleur_vert_clair!
      : KNOWN_SHOP_COLORS.couleur_vert!;
  }
  if (lower.includes("violet") || lower.includes("purple")) {
    return lower.includes("clair")
      ? KNOWN_SHOP_COLORS.couleur_violet_clair!
      : KNOWN_SHOP_COLORS.couleur_violet!;
  }
  return { hex: "#F59E0B" };
}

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
    badge:
      "bg-gradient-to-r from-amber-400/30 via-fuchsia-500/30 to-cyan-400/30 text-white border border-amber-200/60",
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
  {
    key: "title_mount_paozu",
    type: "title",
    name: "Enfant du Mont Paozu",
    description: "Élevé loin des villes au contact de la nature sauvage et du Nyoibō.",
    price: 750,
  },
  {
    key: "title_west_city_engineer",
    type: "title",
    name: "Ingénieur de West City",
    description: "Brillant inventeur des laboratoires Capsule Corporation.",
    price: 900,
  },
  {
    key: "title_ox_king_heir",
    type: "title",
    name: "Héritier de Gyūmaō",
    description: "Défenseur valeureux du Mont Frypan et de sa lignée royale.",
    price: 1_050,
  },
  {
    key: "title_muscle_tower",
    type: "title",
    name: "Vainqueur de la Tour du Muscle",
    description: "A franchi chaque étage piégé de la forteresse du Ruban Rouge.",
    price: 1_150,
  },
  {
    key: "title_baba_challenger",
    type: "title",
    name: "Vainqueur de Mamie Voyante",
    description: "A triomphé des cinq champions mystérieux du palais de Baba.",
    price: 1_350,
  },
  {
    key: "title_red_ribbon_bane",
    type: "title",
    name: "Tombeur du Ruban Rouge",
    description: "A démantelé à lui seul le quartier général de l'Armée du Ruban Rouge.",
    price: 1_600,
  },
  {
    key: "title_yajirobe_blade",
    type: "title",
    name: "Sabreur de la Tour Karin",
    description: "Capable de trancher la queue d'un Oozaru d'un seul coup de katana.",
    price: 1_650,
  },
  {
    key: "title_piccolo_mentor",
    type: "title",
    name: "Stratège de Namek",
    description: "Maître tacticien alliant sagesse, sang-froid et Makankōsappō.",
    price: 2_100,
  },
  {
    key: "title_solar_flare_ace",
    type: "title",
    name: "As du Taiyōken",
    description: "Éblouit même les adversaires les plus rapides au moment décisif.",
    price: 1_900,
  },
  {
    key: "title_kienzan_master",
    type: "title",
    name: "Maître du Kienzan",
    description: "Façonne un disque d'énergie capable de trancher n'importe quelle défense.",
    price: 2_150,
  },
  {
    key: "title_gravity_100g",
    type: "title",
    name: "Survivant de la Gravité 100G",
    description: "S'est entraîné sous une pesanteur cent fois supérieure à la Terre.",
    price: 2_450,
  },
  {
    key: "title_bardock_legacy",
    type: "title",
    name: "Héritier de Bardock",
    description: "Porte le bandeau rouge de la rébellion des Saiyans face à la tyrannie.",
    price: 3_300,
  },
  {
    key: "title_namek_dragon_clan",
    type: "title",
    name: "Sage du Clan du Dragon",
    description: "Détenteur des secrets ancestraux de guérison et de création des Dragon Balls.",
    price: 2_900,
  },
  {
    key: "title_ssj2_spark",
    type: "title",
    name: "Éclair Super Saiyan 2",
    description: "Son aura dorée crépite d'éclairs bleus d'une intensité foudroyante.",
    price: 3_600,
  },
  {
    key: "title_ssj3_roar",
    type: "title",
    name: "Tonnerre Super Saiyan 3",
    description: "Sa transformation fait trembler la planète entière jusque dans l'au-delà.",
    price: 4_200,
  },
  {
    key: "title_otherworld_champ",
    type: "title",
    name: "Champion de l'Au-Delà",
    description: "Vainqueur du tournoi des quatre galaxies sous le regard du Grand Kaiō.",
    price: 3_450,
  },
  {
    key: "title_kaioshin_realm",
    type: "title",
    name: "Protecteur du Kaiōshinkai",
    description: "A combattu au cœur de la planète sacrée des dieux de la création.",
    price: 4_000,
  },
  {
    key: "title_metamol_dancer",
    type: "title",
    name: "Maître de la Danse Métamol",
    description: "Synchronise parfaitement son Ki pour donner naissance à un guerrier fusionné.",
    price: 3_750,
  },
  {
    key: "title_genkidama_beacon",
    type: "title",
    name: "Porteur du Genki Dama",
    description: "Rassemble l'énergie de tous les êtres vivants dans une sphère de lumière.",
    price: 5_100,
  },
  {
    key: "title_ssg_ritual",
    type: "title",
    name: "Flamme du Super Saiyan God",
    description: "A percé le voile du Ki divin grâce au rituel des cinq Saiyans au cœur pur.",
    price: 4_900,
  },
  {
    key: "title_ssb_perfected",
    type: "title",
    name: "Maîtrise Super Saiyan Blue",
    description: "Allie la sérénité absolue du Ki divin à la puissance du Super Saiyan.",
    price: 5_300,
  },
  {
    key: "title_rose_scythe",
    type: "title",
    name: "Faux du Super Saiyan Rosé",
    description: "Détenteur d'une aura cramoisie capable de fendre la trame de l'espace-temps.",
    price: 5_600,
  },
  {
    key: "title_universe6_assassin",
    type: "title",
    name: "Maître du Saut Temporel",
    description: "Frappe dans une fraction de seconde figée entre deux battements de cœur.",
    price: 4_700,
  },
  {
    key: "title_pride_trooper",
    type: "title",
    name: "Élite des Pride Troopers",
    description: "Champion de la justice de l'Univers 11 prêt à défier les dieux.",
    price: 4_400,
  },
  {
    key: "title_ranger_17",
    type: "title",
    name: "Vainqueur du Tournoi du Pouvoir",
    description: "Dernier debout sur l'arène du Monde du Vide, il a sauvé tous les univers.",
    price: 6_200,
  },
  {
    key: "title_orange_namekian",
    type: "title",
    name: "Colosse Orange Piccolo",
    description: "Éveillé par le don de Shenron, rempart inébranlable de la Terre.",
    price: 5_900,
  },
  {
    key: "title_galactic_patrol",
    type: "title",
    name: "Agent de la Patrouille Galactique",
    description: "Protège l'ordre interstellaire aux côtés de Jaco et Merus.",
    price: 2_650,
  },
  {
    key: "title_cereal_sniper",
    type: "title",
    name: "Tireur d'Élite de Céréale",
    description: "Son œil gauche décèle le moindre point vital à travers le champ de bataille.",
    price: 5_700,
  },
  {
    key: "title_black_emperor",
    type: "title",
    name: "Ombre de Black Freezer",
    description: "Dix années d'entraînement dans une autre dimension pour surpasser les Saiyans.",
    price: 7_400,
  },
  {
    key: "title_daima_tamagami",
    type: "title",
    name: "Vainqueur des Tamagami",
    description: "A remporté les épreuves des gardiens des Dragon Balls du Royaume des Démons.",
    price: 6_400,
  },
  {
    key: "title_grand_priest_witness",
    type: "title",
    name: "Témoin du Grand Prêtre",
    description: "Classé parmi les plus hautes puissances reconnues du Palais de Zen'ō.",
    price: 8_800,
  },

  // ── Citations de profil canoniques (toutes payantes en boutique) ──────────
  ...CANON_CARD_QUOTES.map((quote): CuratedShopExtra => ({
    key: quote.key,
    type: "quote",
    name: quote.text,
    description: quote.source,
    price: quote.price,
    meta: { quoteId: quote.id, source: quote.source },
  })),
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
const VALID_BANNER_OVERLAYS = new Set<CardBannerOverlayId>([
  "auto",
  "none",
  "noir",
  "dark",
  "cinema",
  "theme",
  "blue",
  "crimson",
  "gold",
  "emerald",
]);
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
  "knowledgeScore",
  "knowledgeRank",
  "race",
  "raceRank",
  "favCharacter",
  "hatedCharacter",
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
  const bannerOverlay: CardBannerOverlayId =
    input.bannerOverlay && VALID_BANNER_OVERLAYS.has(input.bannerOverlay)
      ? input.bannerOverlay
      : DEFAULT_CARD_STYLE.bannerOverlay;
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
  const arcTheme: CardArcThemeId | null =
    input.arcTheme === "default" ||
    input.arcTheme === "namek" ||
    input.arcTheme === "cell" ||
    input.arcTheme === "beerus" ||
    input.arcTheme === "top" ||
    input.arcTheme === "planche"
      ? input.arcTheme
      : null;
  return {
    layout,
    avatarFrame,
    xpGauge,
    bannerOverlay,
    stickers,
    stats,
    quoteId,
    ...(arcTheme ? { arcTheme } : {}),
  };
}

function sanitizeCharacterPick(raw: unknown): ProfileCharacterPick | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const slug = typeof r.slug === "string" ? r.slug.trim() : "";
  const name = typeof r.name === "string" ? r.name.trim() : "";
  if (!slug || !name || slug.length > 120 || name.length > 120) return null;
  const image =
    typeof r.image === "string" && r.image.trim().length > 0 ? r.image.trim().slice(0, 500) : null;
  const race =
    typeof r.race === "string" && r.race.trim().length > 0 ? r.race.trim().slice(0, 80) : null;
  return { slug, name, image, race };
}

function sanitizeCharacterList(
  rawList: unknown,
  legacySingle: unknown,
  excludeSlugs?: Set<string>,
): ProfileCharacterPick[] {
  const out: ProfileCharacterPick[] = [];
  const seen = new Set<string>();
  const push = (candidate: unknown) => {
    if (out.length >= MAX_PROFILE_CHARACTERS_PER_LIST) return;
    const clean = sanitizeCharacterPick(candidate);
    if (!clean) return;
    if (seen.has(clean.slug)) return;
    if (excludeSlugs?.has(clean.slug)) return;
    seen.add(clean.slug);
    out.push(clean);
  };
  if (Array.isArray(rawList)) {
    for (const item of rawList) push(item);
  }
  if (out.length === 0 && legacySingle) {
    push(legacySingle);
  }
  return out;
}

export function sanitizeProfileCharacters(raw: unknown): ProfileCharactersPrefs {
  if (!raw || typeof raw !== "object") {
    return { favorites: [], hatedList: [], favorite: null, hated: null };
  }
  const r = raw as Record<string, unknown>;
  const favorites = sanitizeCharacterList(r.favorites, r.favorite);
  const favSlugs = new Set(favorites.map((c) => c.slug));
  const hatedList = sanitizeCharacterList(r.hatedList, r.hated, favSlugs);
  return {
    favorites,
    hatedList,
    favorite: favorites[0] ?? null,
    hated: hatedList[0] ?? null,
  };
}

export type ProfileCharacterSlot = "favorite" | "hated";
export type ProfileCharacterMutationAction =
  | "toggle"
  | "add"
  | "remove"
  | "move_up"
  | "move_down"
  | "clear";

export interface MutateProfileCharactersResult {
  ok: boolean;
  error?: "list_full";
  added?: boolean;
  removed?: boolean;
  state: ProfileCharactersPrefs;
}

/**
 * Pure mutation over a member's Top 5 favorites / Top 5 hated character lists.
 */
export function applyProfileCharactersMutation(
  current: ProfileCharactersPrefs,
  params: {
    slot: ProfileCharacterSlot;
    action: ProfileCharacterMutationAction;
    character?: ProfileCharacterPick | null;
    slug?: string | null;
    rank?: number | null;
  },
): MutateProfileCharactersResult {
  const favorites = [...current.favorites];
  const hatedList = [...current.hatedList];
  const targetList = params.slot === "favorite" ? favorites : hatedList;
  const otherList = params.slot === "favorite" ? hatedList : favorites;

  const buildState = (): ProfileCharactersPrefs => ({
    favorites,
    hatedList,
    favorite: favorites[0] ?? null,
    hated: hatedList[0] ?? null,
  });

  if (params.action === "clear") {
    targetList.length = 0;
    return { ok: true, removed: true, state: buildState() };
  }

  const targetSlug = params.character?.slug ?? params.slug?.trim().toLowerCase() ?? "";
  if (!targetSlug) {
    return { ok: true, state: buildState() };
  }

  const existingIdx = targetList.findIndex((c) => c.slug === targetSlug);

  if (params.action === "remove") {
    if (existingIdx >= 0) {
      targetList.splice(existingIdx, 1);
      return { ok: true, removed: true, state: buildState() };
    }
    return { ok: true, removed: false, state: buildState() };
  }

  if (params.action === "move_up") {
    if (existingIdx > 0) {
      const [item] = targetList.splice(existingIdx, 1);
      if (item) targetList.splice(existingIdx - 1, 0, item);
    }
    return { ok: true, state: buildState() };
  }

  if (params.action === "move_down") {
    if (existingIdx >= 0 && existingIdx < targetList.length - 1) {
      const [item] = targetList.splice(existingIdx, 1);
      if (item) targetList.splice(existingIdx + 1, 0, item);
    }
    return { ok: true, state: buildState() };
  }

  if (params.action === "toggle" && existingIdx >= 0) {
    targetList.splice(existingIdx, 1);
    return { ok: true, removed: true, state: buildState() };
  }

  if (!params.character) {
    return { ok: true, state: buildState() };
  }

  const otherIdx = otherList.findIndex((c) => c.slug === params.character!.slug);
  if (otherIdx >= 0) {
    otherList.splice(otherIdx, 1);
  }

  const hasExplicitRank =
    typeof params.rank === "number" &&
    Number.isInteger(params.rank) &&
    params.rank >= 0 &&
    params.rank < MAX_PROFILE_CHARACTERS_PER_LIST;

  if (existingIdx >= 0) {
    if (hasExplicitRank) {
      targetList.splice(existingIdx, 1);
      targetList.splice(Math.min(params.rank!, targetList.length), 0, params.character);
    } else {
      targetList[existingIdx] = params.character;
    }
    return { ok: true, added: true, state: buildState() };
  }

  if (hasExplicitRank && params.rank! < targetList.length) {
    targetList[params.rank!] = params.character;
    return { ok: true, added: true, state: buildState() };
  }

  if (targetList.length >= MAX_PROFILE_CHARACTERS_PER_LIST) {
    return { ok: false, error: "list_full", state: buildState() };
  }

  targetList.push(params.character);
  return { ok: true, added: true, state: buildState() };
}

export interface CharacterCompatibilityReport {
  comparable: boolean;
  scorePct: number;
  commonFavorites: string[];
  commonHated: string[];
  rivalries: string[];
}

/**
 * Computes Dragon Ball affinity compatibility between two warriors' Top 5 favorite & hated lists.
 */
export function computeCharacterCompatibility(
  a: ProfileCharactersPrefs,
  b: ProfileCharactersPrefs,
): CharacterCompatibilityReport {
  const totalA = a.favorites.length + a.hatedList.length;
  const totalB = b.favorites.length + b.hatedList.length;
  if (totalA === 0 || totalB === 0) {
    return { comparable: false, scorePct: 0, commonFavorites: [], commonHated: [], rivalries: [] };
  }

  const favA = new Map(a.favorites.map((c) => [c.slug, c.name]));
  const favB = new Map(b.favorites.map((c) => [c.slug, c.name]));
  const hateA = new Map(a.hatedList.map((c) => [c.slug, c.name]));
  const hateB = new Map(b.hatedList.map((c) => [c.slug, c.name]));

  const commonFavorites: string[] = [];
  for (const [slug, name] of favA) {
    if (favB.has(slug)) commonFavorites.push(name);
  }
  const commonHated: string[] = [];
  for (const [slug, name] of hateA) {
    if (hateB.has(slug)) commonHated.push(name);
  }
  const rivalries: string[] = [];
  for (const [slug, name] of favA) {
    if (hateB.has(slug)) rivalries.push(name);
  }
  for (const [slug, name] of favB) {
    if (hateA.has(slug) && !rivalries.includes(name)) rivalries.push(name);
  }

  // Weighted affinity: base 50% + positive boost per shared pick - rivalry penalty, clamped 5..100%.
  const raw =
    50 +
    commonFavorites.length * 16 +
    commonHated.length * 10 -
    rivalries.length * 14 +
    (a.favorite && b.favorite && a.favorite.slug === b.favorite.slug ? 12 : 0);
  const scorePct = Math.max(5, Math.min(100, raw));
  return { comparable: true, scorePct, commonFavorites, commonHated, rivalries };
}

export interface FormLadderEntry {
  level: number;
  roleId: string;
  roleName: string;
  roleColor: string | null;
}

export interface NextFormMilestone {
  currentForm: FormLadderEntry | null;
  nextForm: FormLadderEntry | null;
  targetXp: number | null;
  xpRemaining: number;
  progressPct: number;
  isMaxForm: boolean;
  /** Full sorted transformation ladder for the member's race/server (for timeline UI). */
  ladder: FormLadderEntry[];
}

export type FormAuraVariant = "none" | "ssj" | "blue" | "god" | "ui" | "kaioken" | "majin" | "gold";

/** Detects a visual CSS aura preset from the member's currently unlocked transformation role name. */
export function detectFormAuraVariant(roleName: string | null | undefined): FormAuraVariant {
  const clean = (roleName ?? "").trim().toLowerCase();
  if (!clean) return "none";
  if (clean.includes("ultra instinct") || clean.includes("mui") || clean.includes("pui")) {
    return "ui";
  }
  if (clean.includes("blue") || clean.includes("bleu")) return "blue";
  if (
    clean.includes("god") ||
    clean.includes("divin") ||
    clean.includes("rose") ||
    clean.includes("rosé")
  ) {
    return "god";
  }
  if (clean.includes("kaioken") || clean.includes("kaio-ken") || clean.includes("kaïoken")) {
    return "kaioken";
  }
  if (clean.includes("majin") || clean.includes("boo") || clean.includes("buu")) return "majin";
  if (clean.includes("golden") || clean.includes("gold")) return "gold";
  if (clean.includes("super saiyan") || clean.includes("ssj") || clean.includes("zenka")) {
    return "ssj";
  }
  return "none";
}

export interface ProfileLoadoutSelection {
  slug: string;
  name: string;
}

export interface ProfileLoadoutPrefs {
  favoriteSaga: ProfileLoadoutSelection | null;
  signatureTechnique: ProfileLoadoutSelection | null;
  pinnedAchievements: string[];
}

export const MAX_PINNED_ACHIEVEMENTS = 3;

export function sanitizeProfileLoadout(raw: unknown): ProfileLoadoutPrefs {
  if (!raw || typeof raw !== "object") {
    return { favoriteSaga: null, signatureTechnique: null, pinnedAchievements: [] };
  }
  const r = raw as Record<string, unknown>;
  const cleanPick = (val: unknown): ProfileLoadoutSelection | null => {
    if (!val || typeof val !== "object") return null;
    const o = val as Record<string, unknown>;
    const slug = typeof o.slug === "string" ? o.slug.trim() : "";
    const name = typeof o.name === "string" ? o.name.trim() : "";
    if (!slug || !name || slug.length > 120 || name.length > 120) return null;
    return { slug, name };
  };
  const pinnedAchievements = Array.isArray(r.pinnedAchievements)
    ? [
        ...new Set(
          r.pinnedAchievements
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim().slice(0, 80)),
        ),
      ].slice(0, MAX_PINNED_ACHIEVEMENTS)
    : [];
  return {
    favoriteSaga: cleanPick(r.favoriteSaga),
    signatureTechnique: cleanPick(r.signatureTechnique),
    pinnedAchievements,
  };
}

/**
 * Computes the member's current transformation form and exact XP needed
 * to unlock the next level role (form) on their race/server ladder.
 */
export function computeNextFormMilestone(opts: {
  xp: number;
  level: number;
  thresholds: ReadonlyArray<{ level: number; xp: number }>;
  forms: ReadonlyArray<FormLadderEntry>;
}): NextFormMilestone {
  const safeXp = Math.max(0, Number.isFinite(opts.xp) ? Math.trunc(opts.xp) : 0);
  const safeLevel = Math.max(0, Number.isFinite(opts.level) ? Math.trunc(opts.level) : 0);
  const thresholdByLevel = new Map<number, number>();
  for (const t of opts.thresholds) {
    if (Number.isFinite(t.level) && Number.isFinite(t.xp) && t.xp >= 0) {
      thresholdByLevel.set(Math.trunc(t.level), Math.trunc(t.xp));
    }
  }

  const sortedForms = [...opts.forms]
    .filter((f) => Number.isFinite(f.level) && f.level > 0 && f.roleName.trim().length > 0)
    .toSorted((a, b) => a.level - b.level);

  if (sortedForms.length === 0) {
    return {
      currentForm: null,
      nextForm: null,
      targetXp: null,
      xpRemaining: 0,
      progressPct: 0,
      isMaxForm: false,
      ladder: [],
    };
  }

  let currentForm: FormLadderEntry | null = null;
  let nextForm: FormLadderEntry | null = null;

  for (const form of sortedForms) {
    const reqXp = thresholdByLevel.get(form.level);
    const unlocked = reqXp !== undefined ? safeXp >= reqXp : safeLevel >= form.level;
    if (unlocked) {
      currentForm = form;
    } else if (!nextForm) {
      nextForm = form;
    }
  }

  if (!nextForm) {
    return {
      currentForm,
      nextForm: null,
      targetXp: currentForm ? (thresholdByLevel.get(currentForm.level) ?? null) : null,
      xpRemaining: 0,
      progressPct: 100,
      isMaxForm: Boolean(currentForm),
      ladder: sortedForms,
    };
  }

  const targetXp = thresholdByLevel.get(nextForm.level) ?? null;
  const floorXp = currentForm ? (thresholdByLevel.get(currentForm.level) ?? 0) : 0;
  const xpRemaining = targetXp !== null ? Math.max(0, targetXp - safeXp) : 0;
  const span = targetXp !== null ? Math.max(1, targetXp - floorXp) : 1;
  const progressPct =
    targetXp !== null
      ? Math.min(99, Math.max(2, Math.round(((safeXp - floorXp) / span) * 100)))
      : Math.min(99, Math.max(2, Math.round((safeLevel / Math.max(1, nextForm.level)) * 100)));

  return {
    currentForm,
    nextForm,
    targetXp,
    xpRemaining,
    progressPct,
    isMaxForm: false,
    ladder: sortedForms,
  };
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
