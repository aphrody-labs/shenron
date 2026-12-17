import { singleton, inject, container } from "tsyringe";
import type { User } from "discord.js";
import type { CardThemeRow } from "@aphrody/shenron-api/bot-client";
import { BackgroundCacheService } from "./BackgroundCacheService";
import { logger } from "~/lib/logger";
import { xpProgress } from "~/lib/xp";
import { BackendClient } from "~/lib/backend-client";
import { SettingsService } from "./SettingsService";
import {
  RENDER_WORKERS_KEY,
  imageSourceFrom,
  pickFrameBackdrop,
  renderCardOnPool,
  syncRenderWorkers,
  warmRenderPool,
  withExtensions,
  type ProfileCardInput,
  type ProfileCardLabels,
  type RenderedCard,
} from "~/render";

interface CardTheme {
  name: string;
  accent: string; // couleur principale (ring, highlights)
  aura: string; // couleur de l'aura avatar + barre XP
  bgGrad: readonly [string, string, string]; // dégradé de fond si pas d'image
  bgFile?: string; // chemin relatif (assets/banners|backgrounds/...) — overlay obscurci en top
  textShadow: string;
  overlayOpacity?: number; // assombrissement de l'image de fond (0-1), défaut 0.78
  tintStrength?: number; // teinte aura par-dessus le fond (0-1), défaut 0.08
  gradientAngle?: number; // angle du dégradé sans image (deg), défaut 135
}

// Palettes calquées sur les couleurs officielles de l'anime/manga DBZ.
// Sources : brandpalettes.com pour le logo, schemecolor.com pour Goku/Vegeta.
const CARDS: Record<string, CardTheme> = {
  default: {
    name: "DB Classic",
    accent: "#F3E603",
    aura: "#D67711",
    bgGrad: ["#550000", "#D67711", "#1a0a00"],
    bgFile: "assets/banners/banner-17.jpg", // Goku enfant + Shenron
    textShadow: "rgba(0,0,0,0.8)",
  },
  goku: {
    name: "Goku",
    accent: "#F85B1A",
    aura: "#FA5A1E",
    bgGrad: ["#3b0d00", "#F85B1A", "#072083"],
    bgFile: "assets/banners/banner-08.jpg", // Goku SSJ Kamehameha
    textShadow: "rgba(7,32,131,0.8)",
  },
  vegeta: {
    name: "Vegeta",
    accent: "#2955DC",
    aura: "#4169E1",
    bgGrad: ["#0a0f3d", "#2955DC", "#181463"],
    bgFile: "assets/banners/banner-03.png", // Z Warriors (Vegeta)
    textShadow: "rgba(24,20,99,0.9)",
  },
  kaio: {
    name: "Kaio-ken",
    accent: "#FA0011",
    aura: "#FF3030",
    bgGrad: ["#4a0000", "#FA0011", "#1a0000"],
    bgFile: "assets/banners/banner-10.jpg", // Goku SSG (rouge) vs Beerus
    textShadow: "rgba(74,0,0,0.9)",
  },
  ssj: {
    name: "Super Saiyan",
    accent: "#F9EE54",
    aura: "#FFD700",
    bgGrad: ["#422006", "#F3A903", "#0f0800"],
    bgFile: "assets/banners/banner-04.jpg", // 5 SSJ ère Cell
    textShadow: "rgba(66,32,6,0.9)",
  },
  blue: {
    name: "Super Saiyan Blue",
    accent: "#00E5FF",
    aura: "#00B8FF",
    bgGrad: ["#001a3d", "#0369a1", "#00091f"],
    bgFile: "assets/banners/banner-15.jpg", // Vegito SSB
    textShadow: "rgba(0,26,61,0.9)",
  },
  rose: {
    name: "Super Saiyan Rosé",
    accent: "#FF4FB0",
    aura: "#FF1493",
    bgGrad: ["#3a0420", "#9d174d", "#0a0208"],
    bgFile: "assets/banners/banner-16.png", // Goku Black Rosé (miroir brisé)
    textShadow: "rgba(58,4,32,0.9)",
  },
  ultra: {
    name: "Ultra Instinct",
    accent: "#E5E9F0",
    aura: "#B4C4DD",
    bgGrad: ["#000814", "#475569", "#000000"],
    bgFile: "assets/banners/banner-02.jpg", // Goku silhouette UI arc-en-ciel
    textShadow: "rgba(0,8,20,0.95)",
  },
};

export interface StudioRawStyleInput {
  layout?: string | null;
  avatarFrame?: string | null;
  xpGauge?: string | null;
  bannerOverlay?: string | null;
  stickers?: ReadonlyArray<string> | null;
  stats?: ReadonlyArray<string> | null;
  quoteId?: string | null;
  quoteText?: string | null;
  arcTheme?: string | null;
}

const ARC_THEME_CARD_PALETTE: Record<string, { accent: string; aura: string }> = {
  namek: { accent: "#2DD4BF", aura: "#10B981" },
  cell: { accent: "#FACC15", aura: "#F59E0B" },
  beerus: { accent: "#C084FC", aura: "#A855F7" },
  top: { accent: "#CBD5E1", aura: "#60A5FA" },
  planche: { accent: "#E78220", aura: "#F5EFE2" },
};

export interface ProfileCardExtraStats {
  knowledgeScore?: number | null;
  knowledgeRank?: number | null;
  raceLabel?: string | null;
  raceRank?: number | null;
  raceWarRank?: number | null;
  favoriteCharacter?: string | null;
  hatedCharacter?: string | null;
}

const STUDIO_CANON_QUOTES: Record<string, string> = {
  kamehameha: "« Ka… Mé… Ha… Mé… HAAA !! »",
  shenron: "« Énonce ton vœu. Je l'exaucerai. »",
  turtle: "« Bien travailler, bien étudier, bien jouer ! »",
  first_victory: "« Le monde est immense, il existe toujours plus fort que toi. »",
  karin: "« La véritable force ne vient pas d'une eau magique, mais de ton entraînement. »",
  piccolo_honor: "« Un guerrier ne recule jamais devant son destin. »",
  over8000: "« Plus de 8 000… C'est impossible ! »",
  low_class_effort:
    "« Même un guerrier de classe basse peut surpasser l'élite avec assez d'efforts. »",
  kaioken_x4: "« Tant pis pour mon corps… Kaio-ken fois quatre !! »",
  freezer_530000: "« Ma force de combat s'élève à 530 000. »",
  ssj: "« Je suis le Super Saiyan, Son Goku ! »",
  trunks_hope: "« Je viens du futur pour changer notre destin. »",
  prince: "« Je suis le prince de tous les Saiyans ! »",
  final_flash: "« Encaisse donc mon Final Flash si tu l'oses ! »",
  cell_perfect: "« Voici le corps parfait que j'attendais tant. »",
  gohan: "« Libère toute ta colère, Gohan ! »",
  gohan_ssj2: "« Ça suffit maintenant… Je ne te pardonnerai jamais. »",
  father_son: "« Ne doute jamais de ta force, Gohan. Vas-y à fond ! »",
  majin_pride: "« Un Saiyan garde toujours sa fierté ! »",
  majin: "« Adieu Bulma, Trunks… et toi aussi Kakarot. »",
  ssj3_beyond: "« Et voici comment on va encore plus loin… Super Saiyan 3 ! »",
  fusion: "« Fu… sion… HA !! »",
  vegito_yosh: "« YOSHAA !! Place à Vegetto ! »",
  vegeta_number_one: "« Vas-y Kakarot… Tu es le numéro un ! »",
  genkidama: "« Partagez votre énergie avec moi ! »",
  buu_reincarnation: "« Reviens en quelqu'un de bien… J'espère qu'on se battra à nouveau ! »",
  beerus_hakai: "« Avant la création vient la destruction. Hakai. »",
  whis_instinct: "« Laisse chaque partie de ton corps penser par elle-même. »",
  ultra_instinct_silence: "« Le cœur calme, le corps libre : voici l'Ultra Instinct. »",
  broly_roar: "« Sa puissance augmente encore… Il apprend en plein combat ! »",
  piccolo_orange: "« Shenron m'a offert un petit bonus. »",
  daima_adventure: "« Cap sur le Royaume des Démons, une nouvelle aventure commence ! »",
  bulma_radar: "« Mon Dragon Radar ne se trompe jamais ! »",
  yamcha_wolf: "« Goûte à la Morsure du Loup ! »",
  krillin_destiny: "« Même sans être un Saiyan, je ne fuirai jamais le combat ! »",
  tenshinhan_kikoho: "« Shin Kikōhō !! Tu ne bougeras pas d'ici ! »",
  piccolo_daimao: "« Tremblez, mortels : le Roi Démon Piccolo est de retour ! »",
  goku_kid_fist: "« J'y mets tout ce qui me reste dans ce dernier coup ! »",
  mr_popo_sky: "« Calme comme le ciel, rapide comme l'éclair. »",
  raditz_scouter: "« Impossible… sa puissance ne cesse d'augmenter ! »",
  piccolo_sacrifice: "« Ne meurs pas, Gohan… Tu as été le seul à me parler comme un ami. »",
  nappa_earth: "« Vegeta, que dit le détecteur sur sa force de combat ? »",
  ginyu_pose: "« En position ! Voici la pose parfaite du Commando Ginyu ! »",
  bardock_fate: "« Je vais changer le destin de la planète Vegeta… et le mien ! »",
  porunga_namek: "« Takkaraputo popporunga pupirittoparo !! »",
  freezer_five_min: "« Dans cinq minutes, cette planète explosera ! »",
  goku_fool: "« Imbécile !! »",
  vegeta_super_vegeta: "« Appelle-moi désormais Super Vegeta ! »",
  android17_park: "« Je protège mon île… et s'il le faut, tout l'univers. »",
  android18_zeni: "« Un combat gratuit ? Hors de question, je veux mes Zénis. »",
  mr_satan_champ: "« Tout ça n'est qu'un trucage ! Place au vrai champion du monde ! »",
  gohan_ultimate: "« Te battre ? Non… je viens te détruire. »",
  gotenks_ghost: "« Super Ghost Kamikaze Attack !! »",
  buu_chocolate: "« Je vais te transformer en chocolat ! »",
  gogeta_stardust: "« Je ne suis ni Goku ni Vegeta : je suis celui qui va te vaincre ! »",
  black_rose: "« Contemple la beauté sublime du Super Saiyan Rosé ! »",
  zamasu_justice: "« Au nom de la justice divine, le plan Zéro Mortel s'accomplit. »",
  hit_timeskip: "« Je continue de progresser… même au cœur de mon Saut Temporel. »",
  jiren_strength: "« La force est absolue. Tout le reste s'efface devant elle. »",
  vegeta_ultra_ego: "« Plus mon sang bout, plus mon Ultra Ego devient sans limite ! »",
  gohan_beast_makanko: "« À mon tour maintenant… Makankōsappō !! »",
  goku_ssj4_daima: "« Je gardais cette forme en réserve pour un adversaire comme toi ! »",
  zeno_squish: "« C'était vraiment trop bien ! On recommence ? »",
};

function truncateStat(value: string, maxLen: number): string {
  const s = value.trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function resolveQuoteText(raw: StudioRawStyleInput): string | null {
  if (typeof raw.quoteText === "string" && raw.quoteText.trim()) {
    return raw.quoteText.trim();
  }
  if (typeof raw.quoteId !== "string" || !raw.quoteId.trim()) return null;
  const normalized = raw.quoteId.trim().replace(/^quote_/, "");
  return STUDIO_CANON_QUOTES[normalized] ?? null;
}

const STUDIO_STICKER_CHIPS: Record<string, { label: string; color: string }> = {
  kame: { label: "TORTUE", color: "#F97316" },
  go: { label: "GOKU", color: "#FB923C" },
  kaio: { label: "KAIO", color: "#EF4444" },
  majin: { label: "MAJIN", color: "#EC4899" },
  dragon4: { label: "4★", color: "#FACC15" },
  capsule: { label: "CAPSULE", color: "#38BDF8" },
  shenron: { label: "SHENRON", color: "#22C55E" },
  god: { label: "DIVIN", color: "#A855F7" },
};

function formatCompactFr(n: number, locale = "fr"): string {
  return new Intl.NumberFormat(locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "fr-FR", {
    notation: Math.abs(n) >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n);
}

function formatIntFr(n: number, locale = "fr"): string {
  return new Intl.NumberFormat(
    locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "fr-FR",
  ).format(Math.round(n));
}

function resolveStudioStyle(
  raw: StudioRawStyleInput | null | undefined,
  ctx: {
    level: number;
    zeni: number;
    messages: number;
    xp: number;
    rank?: number | null;
    achievementsCount?: number | null;
    inventoryCount?: number | null;
    extraStats?: ProfileCardExtraStats | null;
    bgFilter?: string | null;
    labels: ProfileCardLabels;
    locale?: string;
  },
): ProfileCardInput["style"] {
  if (!raw) return null;
  const locale = ctx.locale ?? "fr";
  const layout = raw.layout ?? "classic";
  const bannerOverlay = raw.bannerOverlay ?? "auto";
  const isPureNoir =
    bannerOverlay === "noir" ||
    (bannerOverlay === "auto" && (layout === "manga" || ctx.bgFilter === "manga"));
  const layoutHeader =
    layout === "scouter"
      ? "SCOUTER MK-IV // LOCKED"
      : layout === "carddass"
        ? "★ DRAGON BALL FR COLLECTOR ★"
        : null;
  const stickerChips = Array.isArray(raw.stickers)
    ? raw.stickers
        .map((id) => STUDIO_STICKER_CHIPS[id])
        .filter((x): x is { label: string; color: string } => Boolean(x))
        .slice(0, 2)
    : [];
  const quoteText = resolveQuoteText(raw);
  const extra = ctx.extraStats ?? null;

  const statCells =
    Array.isArray(raw.stats) && raw.stats.length === 4
      ? raw.stats.map((key) => {
          switch (key) {
            case "level":
              return {
                label: ctx.labels.level,
                value: formatIntFr(ctx.level, locale),
                color: isPureNoir ? "#FFFFFF" : "#FACC15",
              };
            case "zeni":
              return {
                label: ctx.labels.zeni,
                value: formatCompactFr(ctx.zeni, locale),
                color: isPureNoir ? "#E4E4E7" : "#F59E0B",
                coin: true,
              };
            case "messages":
              return {
                label: ctx.labels.messages,
                value: formatCompactFr(ctx.messages, locale),
                color: "#F5F2EB",
              };
            case "ki":
              return {
                label: ctx.labels.power,
                value: formatCompactFr(ctx.xp, locale),
                color: isPureNoir ? "#D4D4D8" : "#38BDF8",
              };
            case "achievements":
              return {
                label: "Succès",
                value: formatIntFr(ctx.achievementsCount ?? 0, locale),
                color: isPureNoir ? "#E4E4E7" : "#F472B6",
              };
            case "inventory":
              return {
                label: "Collection",
                value: formatIntFr(ctx.inventoryCount ?? 0, locale),
                color: isPureNoir ? "#D4D4D8" : "#A78BFA",
              };
            case "rank":
              return {
                label: ctx.labels.rank,
                value:
                  typeof ctx.rank === "number" && ctx.rank > 0
                    ? `#${formatIntFr(ctx.rank, locale)}`
                    : "—",
                color: isPureNoir ? "#FFFFFF" : "#FACC15",
              };
            case "knowledgeScore":
              return {
                label: "Examen DB",
                value:
                  typeof extra?.knowledgeScore === "number" && extra.knowledgeScore > 0
                    ? `${extra.knowledgeScore.toFixed(1)}/10`
                    : "—",
                color: isPureNoir ? "#FFFFFF" : "#F59E0B",
              };
            case "knowledgeRank":
              return {
                label: "Rang Savoir",
                value:
                  typeof extra?.knowledgeRank === "number" && extra.knowledgeRank > 0
                    ? `#${formatIntFr(extra.knowledgeRank, locale)}`
                    : "—",
                color: isPureNoir ? "#E4E4E7" : "#34D399",
              };
            case "race":
              return {
                label: "Race",
                value: extra?.raceLabel ? truncateStat(extra.raceLabel, 15) : "—",
                color: isPureNoir ? "#FFFFFF" : "#FB923C",
              };
            case "raceRank": {
              const rankVal =
                typeof extra?.raceRank === "number" && extra.raceRank > 0
                  ? extra.raceLabel
                    ? `#${formatIntFr(extra.raceRank, locale)} ${truncateStat(extra.raceLabel, 9)}`
                    : `#${formatIntFr(extra.raceRank, locale)}`
                  : typeof extra?.raceWarRank === "number" && extra.raceWarRank > 0
                    ? `#${formatIntFr(extra.raceWarRank, locale)} Clan`
                    : "—";
              return {
                label: "Rang Race",
                value: truncateStat(rankVal, 15),
                color: isPureNoir ? "#E4E4E7" : "#C084FC",
              };
            }
            case "favCharacter":
              return {
                label: "Perso préféré",
                value: extra?.favoriteCharacter ? truncateStat(extra.favoriteCharacter, 15) : "—",
                color: isPureNoir ? "#FFFFFF" : "#FACC15",
              };
            case "hatedCharacter":
              return {
                label: "Perso détesté",
                value: extra?.hatedCharacter ? truncateStat(extra.hatedCharacter, 15) : "—",
                color: isPureNoir ? "#D4D4D8" : "#F87171",
              };
            default:
              return {
                label: ctx.labels.level,
                value: formatIntFr(ctx.level, locale),
                color: isPureNoir ? "#FFFFFF" : "#FACC15",
              };
          }
        })
      : null;

  return {
    layout,
    layoutHeader,
    avatarFrame: raw.avatarFrame ?? "none",
    xpGauge: raw.xpGauge ?? "classic",
    bannerOverlay,
    stickerChips,
    statCells,
    quoteText,
  };
}

export interface CardInput {
  discordUser: User;
  xp: number;
  zeni: number;
  messageCount: number;
  cardKey?: string | null;
  bannerKey?: string | null;
  bannerPath?: string | null;
  customBg?: ProfileCardInput["customBg"];
  style?: StudioRawStyleInput | null;
  extraStats?: ProfileCardExtraStats | null;
  achievementsCount?: number | null;
  inventoryCount?: number | null;
  badge?: string | null;
  title?: string | null;
  color?: string | null;
  fused?: boolean;
  rank?: number | null;
  /** Race and current transformation role, localized by the caller. */
  race?: ProfileCardInput["race"];
  tier?: ProfileCardInput["tier"];
  /** "1 200 XP to level 13", localized by the caller; `undefined` uses the French fallback. */
  progressLabel?: string | null;
  /** Card texts; the French ones below stand in until the callers pass the dictionaries. */
  labels?: Partial<ProfileCardLabels>;
  /** Locale of the figures (`fr`, `en`, `ja`). */
  locale?: string;
  /**
   * Episode frame behind a default card (no equipped banner, no purchased theme): chosen from
   * the race, the tier or the day of the member. `false` keeps the theme banner.
   */
  episodeFrame?: boolean;
}

/** French card texts used while the callers do not pass `labels` (to remove with lot L2). */
const LEGACY_PROFILE_LABELS: ProfileCardLabels = {
  level: "Niveau",
  rank: "Rang",
  zeni: "Zéni",
  messages: "Messages",
  experience: "Expérience",
  power: "Niveau de ki",
  max: "MAX",
  fused: "Fusionné",
};

/**
 * French "XP left before the next level" line, from the same `xpProgress` as the gauge and
 * the level of the card, so the three always agree. `null` at the top level. Stands in until
 * the callers pass a localized `progressLabel` (to remove with lot L2).
 */
export function legacyProgressLabel(xp: number): string | null {
  const { next, remaining } = xpProgress(xp);
  if (!next) return null;
  return `${new Intl.NumberFormat("fr-FR").format(Math.ceil(remaining))} XP avant le niveau ${next.level}`;
}

@singleton()
export class CardService {
  // Cache thèmes DB — refresh 60s. Fallback CARDS hardcoded si DB inaccessible.
  private themesCache: Map<string, CardTheme> | null = null;
  private themesCacheAt = 0;
  /** Theme id → background path referenced by the catalog but absent from disk. */
  private readonly missing = new Map<string, string>();

  constructor(@inject(BackgroundCacheService) private bgs: BackgroundCacheService) {
    // the first worker is up before the first card
    warmRenderPool();
  }

  /** Applies the `render.workers` setting to the card pool (once a minute at most). */
  private syncPool(): Promise<void> {
    return syncRenderWorkers(() => container.resolve(SettingsService).getRaw(RENDER_WORKERS_KEY));
  }

  /**
   * Retourne la map active des thèmes (DB > fallback CARDS hardcoded).
   * Cache TTL 60s — admin peut éditer via dashboard et voir le résultat
   * en max 1 minute (ou via /reload).
   */
  private async getThemes(): Promise<Map<string, CardTheme>> {
    const now = Date.now();
    if (this.themesCache && now - this.themesCacheAt < 60_000) {
      return this.themesCache;
    }
    const out = new Map<string, CardTheme>(Object.entries(CARDS));
    try {
      const backend = container.resolve(BackendClient);
      const rows = await backend.rpcOr<CardThemeRow[]>("cardThemes.list", {}, []);
      for (const r of rows) {
        if (!r.enabled) continue;
        out.set(r.id, {
          name: r.name,
          accent: r.accent,
          aura: r.aura,
          bgGrad: [r.bgGrad1, r.bgGrad2, r.bgGrad3] as const,
          bgFile: r.bgFile ?? undefined,
          textShadow: r.textShadow,
          overlayOpacity: r.overlayOpacity,
          tintStrength: r.tintStrength,
          gradientAngle: r.gradientAngle,
        });
      }
    } catch (err) {
      logger.warn({ err }, "CardService.getThemes — fallback CARDS hardcoded");
    }
    for (const [id, theme] of out) out.set(id, this.withAvailableBackground(id, theme));
    this.themesCache = out;
    this.themesCacheAt = now;
    return out;
  }

  /**
   * A theme never references a background that is not on disk. The database rows seeded by
   * migration 0007 name NASA images (`assets/backgrounds/...`) that were never shipped: the
   * banner of the built-in theme of the same id replaces them, else the theme renders its
   * gradient. Reported once per theme and path, not on every 60 s refresh.
   */
  private withAvailableBackground(id: string, theme: CardTheme): CardTheme {
    const wanted = theme.bgFile;
    if (!wanted || this.bgs.exists(wanted)) {
      this.missing.delete(id);
      return theme;
    }
    const builtin = CARDS[id]?.bgFile;
    const fallback =
      builtin && builtin !== wanted && this.bgs.exists(builtin) ? builtin : undefined;
    if (this.missing.get(id) !== wanted) {
      this.missing.set(id, wanted);
      logger.warn(
        { theme: id, bgFile: wanted, fallback: fallback ?? null },
        "card theme background missing on disk, not used",
      );
    }
    return { ...theme, bgFile: fallback };
  }

  async resolveBannerPath(bannerKey: string): Promise<string | null> {
    if (!bannerKey) return null;
    if (bannerKey.startsWith("/banners/")) return `assets${bannerKey}`;
    if (bannerKey.startsWith("/assets/banners/")) return bannerKey.slice(1);
    if (bannerKey.startsWith("assets/banners/")) return bannerKey;
    if (bannerKey.startsWith("banner-")) return `assets/banners/${bannerKey}`;
    try {
      const backend = container.resolve(BackendClient);
      const item = await backend.rpcOr<{ meta?: string | null } | null>(
        "economy.getShopItem",
        { key: bannerKey },
        null,
      );
      if (item?.meta) {
        const parsed = JSON.parse(item.meta) as { bannerPath?: string; preview?: string };
        const raw = parsed.bannerPath ?? parsed.preview ?? null;
        if (raw) {
          if (raw.startsWith("/banners/")) return `assets${raw}`;
          if (raw.startsWith("/assets/banners/")) return raw.slice(1);
          return raw;
        }
      }
    } catch {}
    return null;
  }

  /** Thème effectif d'une carte équipée (clé brute, préfixe `card_` ou inconnue → défaut). */
  async resolveTheme(cardKey: string | null | undefined): Promise<CardTheme> {
    const themes = await this.getThemes();
    return themes.get(await this.resolveThemeKey(cardKey)) ?? CARDS.default!;
  }

  private async resolveThemeKey(cardKey: string | null | undefined): Promise<string> {
    const themes = await this.getThemes();
    const rawKey = cardKey
      ? themes.has(cardKey)
        ? cardKey
        : cardKey.replace(/^card_/, "")
      : "default";
    return themes.has(rawKey) ? rawKey : "default";
  }

  /**
   * Candidate backgrounds of a card, best first: the equipped banner (as given, then with
   * the usual extensions), the file of the theme, then the legacy `assets/cards/<key>`
   * convention of purchasable backgrounds. The renderer takes the first that decodes and
   * draws the theme gradient when none does.
   */
  private backgroundCandidates(key: string, theme: CardTheme, bannerFile: string | null): string[] {
    return [
      ...(bannerFile ? [bannerFile, ...withExtensions(`assets/banners/${bannerFile}`)] : []),
      ...(theme.bgFile ? [theme.bgFile] : []),
      ...withExtensions(`assets/cards/${key}`),
    ];
  }

  /**
   * Profile card as PNG at 2x through the shared card renderer (`~/render`): level and XP
   * gauge from `xpProgress`, rank, zeni, race, tier, equipped banner, colour and badge. A
   * missing background or avatar draws its fallback and never throws.
   */
  async renderCard(input: CardInput): Promise<RenderedCard> {
    const cardKey = await this.resolveThemeKey(input.cardKey);
    const theme = await this.resolveTheme(cardKey);
    const bannerFile =
      input.bannerPath || (input.bannerKey ? await this.resolveBannerPath(input.bannerKey) : null);
    await this.syncPool();
    // A member who bought a theme or equipped a banner keeps it; the default card shows a frame
    // of the series, chosen by race and tier or by the day.
    const frame =
      input.episodeFrame === false ||
      input.customBg?.imageUrl ||
      bannerFile ||
      cardKey !== "default"
        ? null
        : pickFrameBackdrop({
            purpose: "profile",
            seed: input.discordUser.id,
            race: input.race?.id ?? null,
            label: input.tier?.label ?? null,
          });
    const progress = xpProgress(input.xp);
    const mergedLabels = { ...LEGACY_PROFILE_LABELS, ...input.labels };
    const arcOverride =
      !input.color && input.style?.arcTheme
        ? (ARC_THEME_CARD_PALETTE[input.style.arcTheme] ?? null)
        : null;
    return renderCardOnPool(
      "profile",
      {
        name: input.discordUser.displayName || input.discordUser.username,
        title: input.title,
        avatarUrl: input.discordUser.displayAvatarURL({
          extension: "png",
          size: 512,
          forceStatic: true,
        }),
        xp: input.xp,
        // Computed here, never in the render worker: the server's level curve
        // (`setLevelThresholds`, read from the settings at startup) lives on the main thread only,
        // and a worker would fall back to the default curve (level 10 shown as "MAX").
        progress,
        zeni: input.zeni,
        messages: input.messageCount,
        rank: input.rank,
        achievementsCount: input.achievementsCount,
        inventoryCount: input.inventoryCount,
        race: input.race,
        tier: input.tier,
        badge: input.badge,
        fused: input.fused,
        color: input.color ?? arcOverride?.accent ?? null,
        theme: {
          accent: arcOverride?.accent ?? theme.accent,
          aura: arcOverride?.aura ?? theme.aura,
          gradient: theme.bgGrad,
          overlayOpacity: theme.overlayOpacity,
          tintStrength: theme.tintStrength,
          gradientAngle: theme.gradientAngle,
          label: theme.name,
        },
        backgrounds: this.backgroundCandidates(cardKey, theme, bannerFile),
        customBg: input.customBg ?? null,
        style: resolveStudioStyle(input.style, {
          level: progress.level,
          zeni: input.zeni,
          messages: input.messageCount,
          xp: input.xp,
          rank: input.rank,
          achievementsCount: input.achievementsCount,
          inventoryCount: input.inventoryCount,
          extraStats: input.extraStats ?? null,
          bgFilter: input.customBg?.filter ?? null,
          labels: mergedLabels,
          locale: input.locale,
        }),
        frame,
        progressLabel:
          input.progressLabel === undefined ? legacyProgressLabel(input.xp) : input.progressLabel,
        labels: mergedLabels,
      },
      { locale: input.locale },
      { images: imageSourceFrom(this.bgs) },
    );
  }

  /** Profile card image (see `renderCard`). */
  async render(input: CardInput): Promise<Buffer> {
    return (await this.renderCard(input)).buffer;
  }
}
