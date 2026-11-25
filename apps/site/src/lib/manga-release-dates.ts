// SPDX-License-Identifier: Apache-2.0

export interface SeriesReleaseInfo {
  code: string;
  label: string;
  magazineScanDates: string;
  volumeEditionDates: string;
  publisher: string;
  colorSummary: string;
}

export const SERIES_RELEASE_DATES: Record<string, SeriesReleaseInfo> = {
  DB: {
    code: "DB",
    label: "Dragon Ball (Tankōbon FR)",
    magazineScanDates: "Weekly Shōnen Jump : 20 nov. 1984 – 23 mai 1995 (519 chapitres)",
    volumeEditionDates: "Tankōbon JP : sept. 1985 – août 1995 · Édition FR Glénat : 1993 – 2000",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Noir & Blanc (+ édition Full Color numérique disponible)",
  },
  DBJP: {
    code: "DBJP",
    label: "Dragon Ball (Tankōbon JP)",
    magazineScanDates: "Weekly Shōnen Jump : 20 nov. 1984 – 23 mai 1995 (519 chapitres)",
    volumeEditionDates: "Jump Comics : 10 sept. 1985 – 4 août 1995 (42 tomes)",
    publisher: "Shūeisha",
    colorSummary: "Noir & Blanc (VO japonaise)",
  },
  DBKZ: {
    code: "DBKZ",
    label: "Dragon Ball Kanzenban (Perfect Edition)",
    magazineScanDates: "Weekly Shōnen Jump : 20 nov. 1984 – 23 mai 1995",
    volumeEditionDates:
      "Kanzenban JP : 4 déc. 2002 – 2 avr. 2004 (34 tomes) · FR Glénat : 2009 – 2015",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur & N&B (pages couleur d'origine restaurées)",
  },
  SOSH: {
    code: "SOSH",
    label: "Dragon Ball Sōshūhen (Legend)",
    magazineScanDates: "Weekly Shōnen Jump : 20 nov. 1984 – 23 mai 1995",
    volumeEditionDates: "Sōshūhen JP : 13 mai 2016 – 13 janv. 2017 (18 tomes, format Jump)",
    publisher: "Shūeisha",
    colorSummary: "Mixte (pages couleur d'origine conservées)",
  },
  DBFC: {
    code: "DBFC",
    label: "Dragon Ball Full Color",
    magazineScanDates: "Weekly Shōnen Jump : 1984 – 1995 (colorisation numérique officielle 2013)",
    volumeEditionDates:
      "Full Color JP : fév. 2013 – mars 2016 (32 tomes par arcs) · FR Glénat : dès 2024",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur intégrale",
  },
  color: {
    code: "color",
    label: "Édition Couleur (Full Color)",
    magazineScanDates:
      "Weekly Shōnen Jump : 1984 – 1995 (colorisation numérique Shūeisha 2013–2016)",
    volumeEditionDates: "Tomes couleur : 4 fév. 2013 – 4 mars 2016 (JP) · FR Glénat dès 2024",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur intégrale",
  },
  DBS: {
    code: "DBS",
    label: "Dragon Ball Super",
    magazineScanDates: "V-Jump : 20 juin 2015 – en cours (publication mensuelle le 21)",
    volumeEditionDates: "Jump Comics JP : dès le 4 avr. 2016 · FR Glénat : dès avr. 2017",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Noir & Blanc",
  },
  DBSJP: {
    code: "DBSJP",
    label: "Dragon Ball Super (VO Japonaise)",
    magazineScanDates: "V-Jump : 20 juin 2015 – en cours (publication mensuelle)",
    volumeEditionDates: "Jump Comics JP : dès le 4 avr. 2016 (24+ tomes)",
    publisher: "Shūeisha",
    colorSummary: "Noir & Blanc (VO japonaise)",
  },
  ARALE: {
    code: "ARALE",
    label: "Dr. Slump",
    magazineScanDates: "Weekly Shōnen Jump : janv. 1980 – août 1984",
    volumeEditionDates: "Tankōbon JP : août 1980 – mai 1985 (18 tomes) · Perfect FR : 2009 – 2011",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Noir & Blanc",
  },
  DB_SD: {
    code: "DB_SD",
    label: "Dragon Ball SD",
    magazineScanDates: "Saikyō Jump : déc. 2010 – en cours",
    volumeEditionDates: "Saikyō Jump Comics : dès avr. 2013 · FR Glénat : dès 2016",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur / N&B selon édition",
  },
  JACO: {
    code: "JACO",
    label: "Jaco the Galactic Patrolman",
    magazineScanDates: "Weekly Shōnen Jump : juil. 2013 – sept. 2013 (11 chapitres)",
    volumeEditionDates: "Jump Comics JP : 4 avr. 2014 · FR Glénat : juil. 2015",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Noir & Blanc",
  },
  NEKOMAJIN: {
    code: "NEKOMAJIN",
    label: "Nekomajin",
    magazineScanDates: "Weekly Shōnen Jump / Monthly Shōnen Jump : 1999 – 2005",
    volumeEditionDates: "Kanzenban JP : 4 avr. 2005 · FR Glénat : 2007",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Mixte (pages couleur incluses)",
  },
  DB_GAIDEN_YAMCHA: {
    code: "DB_GAIDEN_YAMCHA",
    label: "Dragon Ball Gaiden : Réincarné en Yamcha",
    magazineScanDates: "Shōnen Jump+ : déc. 2016 – août 2017 (3 chapitres)",
    volumeEditionDates: "Jump Comics JP : 2 nov. 2017 · FR Glénat : sept. 2018",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Noir & Blanc",
  },
  DBZ_ANIME_COMICS: {
    code: "DBZ_ANIME_COMICS",
    label: "Dragon Ball Z — Anime Comics",
    magazineScanDates: "Adaptation en captures couleur de la série animée TV (1989–1996)",
    volumeEditionDates: "Jump Comics JP : 2005 – 2010 · FR Glénat : 2006 – 2012",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur intégrale",
  },
  DB_MOVIES: {
    code: "DB_MOVIES",
    label: "Films Dragon Ball / DBZ — Anime Comics",
    magazineScanDates: "Adaptations des films et TV Specials (1986–1996)",
    volumeEditionDates: "Jump Comics JP : 1990 – 1996 · FR Glénat : 1997 – 2010",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur intégrale",
  },
  DBGT_ANIME_COMICS: {
    code: "DBGT_ANIME_COMICS",
    label: "Dragon Ball GT — Anime Comics",
    magazineScanDates: "Adaptation de la série animée TV Dragon Ball GT (1996–1997)",
    volumeEditionDates: "Jump Comics JP : déc. 2013 – juin 2014 · FR Glénat",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur intégrale",
  },
  DBS_ANIME_COMICS: {
    code: "DBS_ANIME_COMICS",
    label: "Dragon Ball Super — Anime Comics",
    magazineScanDates: "Adaptations des films Dragon Ball Super (Broly, Super Hero)",
    volumeEditionDates: "Jump Comics JP : 2019 – 2023 · FR Glénat",
    publisher: "Shūeisha / Glénat",
    colorSummary: "Couleur intégrale",
  },
  DB_LIGHT_NOVELS: {
    code: "DB_LIGHT_NOVELS",
    label: "Romans & Light Novels",
    magazineScanDates: "Romans officiels dérivés des films",
    volumeEditionDates: "Jump j Books / Shūeisha",
    publisher: "Shūeisha",
    colorSummary: "Texte & illustrations N&B",
  },
};

export interface MangaShelfGroup {
  id: string;
  title: string;
  subtitle: string;
  series: readonly string[];
}

export const MANGA_SHELF_GROUPS: readonly MangaShelfGroup[] = [
  {
    id: "dragon-ball",
    title: "Dragon Ball — Éditions du manga",
    subtitle: "Tankōbon FR & JP, Kanzenban (Perfect Edition), Sōshūhen et Full Color",
    series: ["DB", "DBJP", "DBKZ", "SOSH", "color"],
  },
  {
    id: "dbz-anime-comics",
    title: "Dragon Ball Z & Anime Comics",
    subtitle: "Séries TV et films adaptés en albums couleur",
    series: ["DBZ_ANIME_COMICS", "DB_MOVIES", "DBGT_ANIME_COMICS", "DBS_ANIME_COMICS"],
  },
  {
    id: "dragon-ball-super",
    title: "Dragon Ball Super",
    subtitle: "Éditions française et japonaise",
    series: ["DBS", "DBSJP"],
  },
  {
    id: "spinoffs",
    title: "Spin-offs & Œuvres associées",
    subtitle: "Dragon Ball SD, Jaco, Nekomajin, Gaiden Yamcha, Dr. Slump et romans",
    series: ["DB_SD", "JACO", "NEKOMAJIN", "DB_GAIDEN_YAMCHA", "ARALE", "DB_LIGHT_NOVELS"],
  },
  {
    id: "sdbh",
    title: "Super Dragon Ball Heroes",
    subtitle: "Arcs du manga promotionnel",
    series: [
      "SDBH_DARK_DEMON_REALM",
      "SDBH_UNIVERSE",
      "SDBH_BIG_BANG",
      "SDBH_ULTRA_GOD",
      "SDBH_METEOR",
      "SDBH_AVATARS",
    ],
  },
];

export function formatVolumeReleaseDate(publishedAt: number | null | undefined): string | null {
  if (!publishedAt || !Number.isFinite(publishedAt) || publishedAt <= 0) return null;
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(publishedAt * 1000));
  } catch {
    return null;
  }
}
