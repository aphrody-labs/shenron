// SPDX-License-Identifier: Apache-2.0
/**
 * Toriyama Canon Icon Set — Lucide / Phosphor / Material-Symbols-style 24x24 vector icons
 * anchored to canonical appearances in Akira Toriyama's 42 Dragon Ball manga volumes.
 *
 * Pure TypeScript (zero DOM/React runtime dependency): safe across Cloudflare Workers,
 * Bun/Elysia APIs, CLI tools, and web apps.
 */

export type ToriyamaIconCategory =
  | "relics"
  | "tech"
  | "emblems"
  | "techniques"
  | "places"
  | "dragons";

export type ToriyamaIconVariant = "outline" | "duotone" | "ink";

export interface ToriyamaIconSpec {
  readonly id: string;
  readonly label: string;
  readonly labelJa: string;
  readonly category: ToriyamaIconCategory;
  /** Canonical Dragon Ball tankōbon volume (1..42). */
  readonly volume: number;
  /** Canonical Dragon Ball manga chapter (1..519). */
  readonly chapter: number;
  readonly tags: readonly string[];
  /** Primary 24x24 stroke paths (`stroke-linecap="round" stroke-linejoin="round"`). */
  readonly paths: readonly string[];
  /** Optional secondary 24x24 fill paths used in `duotone` and `ink` variants. */
  readonly accentPaths?: readonly string[];
}

export interface ToriyamaIconRenderOptions {
  size?: number;
  strokeWidth?: number;
  color?: string;
  accentColor?: string;
  variant?: ToriyamaIconVariant;
}

const STAR_CENTERS: Record<number, readonly [number, number][]> = {
  1: [[12, 12]],
  2: [
    [9.2, 12],
    [14.8, 12],
  ],
  3: [
    [12, 8.8],
    [9.2, 14],
    [14.8, 14],
  ],
  4: [
    [9.3, 9.3],
    [14.7, 9.3],
    [9.3, 14.7],
    [14.7, 14.7],
  ],
  5: [
    [12, 8.2],
    [8.5, 11],
    [15.5, 11],
    [9.6, 15.2],
    [14.4, 15.2],
  ],
  6: [
    [12, 12],
    [12, 7.6],
    [15.8, 9.8],
    [15.8, 14.2],
    [12, 16.4],
    [8.2, 14.2],
  ],
  7: [
    [12, 12],
    [12, 7.6],
    [15.8, 9.8],
    [15.8, 14.2],
    [12, 16.4],
    [8.2, 14.2],
    [8.2, 9.8],
  ],
};

function starDiamond(cx: number, cy: number, r = 1.25): string {
  const x = (v: number) => Number(v.toFixed(2));
  return `M${x(cx)} ${x(cy - r)}L${x(cx + r * 0.72)} ${x(cy)}L${x(cx)} ${x(cy + r)}L${x(cx - r * 0.72)} ${x(cy)}Z`;
}

function makeDragonBallIcon(stars: 1 | 2 | 3 | 4 | 5 | 6 | 7, ja: string): ToriyamaIconSpec {
  const centers = STAR_CENTERS[stars]!;
  const starPaths = centers.map(([cx, cy]) => starDiamond(cx, cy, stars >= 6 ? 1.0 : 1.2));
  return {
    id: `dragon-ball-${stars}`,
    label: `Dragon Ball ${stars} ${stars === 1 ? "étoile" : "étoiles"}`,
    labelJa: ja,
    category: "relics",
    volume: 1,
    chapter: 1,
    tags: ["dragon-ball", "relic", `${stars}-stars`, "shinchuu", "tome-1"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M7.4 7.6a6.4 6.4 0 0 1 3.2-2.1",
      ...starPaths,
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"],
  };
}

export const TORIYAMA_ICON_SET: readonly ToriyamaIconSpec[] = [
  // --- RELICS (18) ---
  makeDragonBallIcon(1, "一星球"),
  makeDragonBallIcon(2, "二星球"),
  makeDragonBallIcon(3, "三星球"),
  makeDragonBallIcon(4, "四星球"),
  makeDragonBallIcon(5, "五星球"),
  makeDragonBallIcon(6, "六星球"),
  makeDragonBallIcon(7, "七星球"),
  {
    id: "dragon-radar",
    label: "Dragon Radar",
    labelJa: "ドラゴンレーダー",
    category: "relics",
    volume: 1,
    chapter: 1,
    tags: ["radar", "bulma", "tracker", "capsule-corp", "tome-1"],
    paths: [
      "M10 3.25h4v2h-4z",
      "M12 5.25a8.25 8.25 0 1 0 0 16.5a8.25 8.25 0 1 0 0-16.5Z",
      "M6.5 13.5h11M12 8v11",
      "M12 13.5l-1.4 2.2h2.8z",
      "M15.2 10.4h.01M8.8 11.2h.01",
    ],
    accentPaths: ["M12 7.25a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5Z"],
  },
  {
    id: "nyoi-bo",
    label: "Nyoï-Bō (Bâton Magique)",
    labelJa: "如意棒",
    category: "relics",
    volume: 1,
    chapter: 1,
    tags: ["nyoi-bo", "power-pole", "baton", "goku", "tome-1"],
    paths: [
      "M5 19L19 5",
      "M3.8 17.8l2.4 2.4M17.8 3.8l2.4 2.4",
      "M7.2 16.8l-1.4-1.4M16.8 7.2l-1.4-1.4",
    ],
    accentPaths: ["M5 19L19 5"],
  },
  {
    id: "kinto-un-icon",
    label: "Kinto-Un (Nuage Magique)",
    labelJa: "筋斗雲",
    category: "relics",
    volume: 1,
    chapter: 4,
    tags: ["kinto-un", "cloud", "nuage", "goku", "tome-1"],
    paths: [
      "M6.5 16.5h11.2a3.3 3.3 0 0 0 .4-6.56a4.8 4.8 0 0 0-9.1-1.44a3.6 3.6 0 0 0-2.5 8Z",
      "M3 14.5h2.5M2.5 17h3.2",
    ],
    accentPaths: [
      "M6.5 16.5h11.2a3.3 3.3 0 0 0 .4-6.56a4.8 4.8 0 0 0-9.1-1.44a3.6 3.6 0 0 0-2.5 8Z",
    ],
  },
  {
    id: "senzu-bean",
    label: "Haricot Senzu",
    labelJa: "仙豆",
    category: "relics",
    volume: 8,
    chapter: 88,
    tags: ["senzu", "bean", "karin", "heal", "tome-8"],
    paths: [
      "M16.8 6.4c2.4 2.2 2.4 7.4-.6 10.6c-2.6 2.8-6.9 3.2-9.2 1c-2.2-2-1.8-5.7.6-7.6c1.5-1.2 1.6-2.5 3.1-3.9c1.9-1.8 4.4-1.7 6.1-.1Z",
      "M10.4 13.8c1-1.2 2.2-2.2 3.8-2.8",
    ],
    accentPaths: [
      "M16.8 6.4c2.4 2.2 2.4 7.4-.6 10.6c-2.6 2.8-6.9 3.2-9.2 1c-2.2-2-1.8-5.7.6-7.6c1.5-1.2 1.6-2.5 3.1-3.9c1.9-1.8 4.4-1.7 6.1-.1Z",
    ],
  },
  {
    id: "senzu-pouch",
    label: "Bourse à Senzu",
    labelJa: "仙豆の袋",
    category: "relics",
    volume: 14,
    chapter: 160,
    tags: ["senzu", "pouch", "bag", "yajirobe", "karin"],
    paths: [
      "M9 5l3 2l3-2l-1 3h-4l-1-3Z",
      "M9.5 8h5c2.8 2 4.5 5 4.5 8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5c0-3 1.7-6 4.5-8Z",
      "M9 9.5h6",
    ],
    accentPaths: ["M9.5 8h5c2.8 2 4.5 5 4.5 8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5c0-3 1.7-6 4.5-8Z"],
  },
  {
    id: "potara-icon",
    label: "Boucle Potara",
    labelJa: "ポタラ",
    category: "relics",
    volume: 42,
    chapter: 501,
    tags: ["potara", "earring", "fusion", "kaioshin", "vegeto", "tome-42"],
    paths: [
      "M12 4a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4Z",
      "M12 8.4v2.6",
      "M12 11a4.8 4.8 0 1 0 0 9.6a4.8 4.8 0 1 0 0-9.6Z",
      "M10.2 14.3a2.2 2.2 0 0 1 1.8-1.1",
    ],
    accentPaths: ["M12 11a4.8 4.8 0 1 0 0 9.6a4.8 4.8 0 1 0 0-9.6Z"],
  },
  {
    id: "z-sword",
    label: "Z-Sword",
    labelJa: "ゼットソード",
    category: "relics",
    volume: 40,
    chapter: 472,
    tags: ["z-sword", "sword", "gohan", "kaioshin", "tome-40"],
    paths: [
      "M14.5 3.5l6 6l-9.5 9.5l-4.5-1.5l-1.5-4.5l9.5-9.5Z",
      "M7 12l5 5M4 20l3.5-3.5",
      "M13 7l4 4",
    ],
    accentPaths: ["M14.5 3.5l6 6l-9.5 9.5l-4.5-1.5l-1.5-4.5l9.5-9.5Z"],
  },
  {
    id: "mafuba-jar",
    label: "Autocuiseur Mafūba",
    labelJa: "魔封波の電子ジャー",
    category: "relics",
    volume: 12,
    chapter: 135,
    tags: ["mafuba", "jar", "seal", "piccolo-daimao", "mutaito", "tome-12"],
    paths: [
      "M6 9h12v9a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 18V9Z",
      "M5 9c0-2.5 3-4.5 7-4.5s7 2 7 4.5",
      "M10.5 4.5V3h3v1.5",
      "M10 12h4v5h-4z",
      "M12 13.5v2",
    ],
    accentPaths: ["M10 12h4v5h-4z"],
  },
  {
    id: "brave-sword",
    label: "Épée de Trunks",
    labelJa: "トランクスの剣",
    category: "relics",
    volume: 28,
    chapter: 331,
    tags: ["sword", "trunks", "future-trunks", "blade", "tome-28"],
    paths: ["M19.5 4.5l-2 5.5l-7 7l-3.5-3.5l7-7l5.5-2Z", "M6.5 13.5l4 4M4 20l3.8-3.8", "M5 17l2 2"],
    accentPaths: ["M19.5 4.5l-2 5.5l-7 7l-3.5-3.5l7-7l5.5-2Z"],
  },
  {
    id: "bancho-fan",
    label: "Éventail Bashōsen",
    labelJa: "芭蕉扇",
    category: "relics",
    volume: 2,
    chapter: 13,
    tags: ["bashosen", "fan", "kame-sennin", "gyumao", "tome-2"],
    paths: [
      "M12 20v-4",
      "M12 16c-5 0-8-3.2-8-7.5c0-2.5 2-4.5 4.5-4.5c1.5 0 2.7.7 3.5 1.8c.8-1.1 2-1.8 3.5-1.8c2.5 0 4.5 2 4.5 4.5c0 4.3-3 7.5-8 7.5Z",
      "M12 6v10M8.5 8.5l3.5 4M15.5 8.5l-3.5 4",
    ],
    accentPaths: [
      "M12 16c-5 0-8-3.2-8-7.5c0-2.5 2-4.5 4.5-4.5c1.5 0 2.7.7 3.5 1.8c.8-1.1 2-1.8 3.5-1.8c2.5 0 4.5 2 4.5 4.5c0 4.3-3 7.5-8 7.5Z",
    ],
  },
  {
    id: "scouter-lens",
    label: "Viseur Scouter",
    labelJa: "スカウターレンズ",
    category: "relics",
    volume: 17,
    chapter: 195,
    tags: ["scouter", "lens", "power-level", "hud", "tome-17"],
    paths: [
      "M4 7h12l4 5l-4 5H4V7Z",
      "M10 12a2.5 2.5 0 1 0 0 .01",
      "M10 8.5v1.2M10 14.3v1.2M6.5 12h1.2M12.3 12h1.2",
    ],
    accentPaths: ["M4 7h12l4 5l-4 5H4V7Z"],
  },

  // --- TECH (10) ---
  {
    id: "hoi-poi-capsule",
    label: "Capsule Hoï-Poï",
    labelJa: "ホイポイカプセル",
    category: "tech",
    volume: 1,
    chapter: 2,
    tags: ["capsule", "hoi-poi", "bulma", "capsule-corp", "tome-1"],
    paths: ["M8 6.5a4 4 0 0 1 8 0v11a4 4 0 0 1-8 0v-11Z", "M8 12h8", "M10.5 3.2h3", "M10.5 15.5h3"],
    accentPaths: ["M8 6.5a4 4 0 0 1 8 0V12H8V6.5Z"],
  },
  {
    id: "capsule-corp",
    label: "Capsule Corporation",
    labelJa: "カプセルコーポレーション",
    category: "tech",
    volume: 1,
    chapter: 2,
    tags: ["capsule-corp", "bulma", "brief", "logo", "tome-1"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M15.2 8.2a4.6 4.6 0 1 0 0 7.6",
      "M13.8 10.1a2.4 2.4 0 1 0 0 3.8",
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"],
  },
  {
    id: "scouter",
    label: "Scouter Saiyan",
    labelJa: "スカウター",
    category: "tech",
    volume: 17,
    chapter: 195,
    tags: ["scouter", "raditz", "vegeta", "freezer", "tome-17"],
    paths: [
      "M4 9.5a2.5 2.5 0 0 1 2.5-2.5H9v10H6.5A2.5 2.5 0 0 1 4 14.5v-5Z",
      "M9 9h9.5l1.5 3l-1.5 3H9",
      "M12 12h4M14 10.5v3",
    ],
    accentPaths: ["M9 9h9.5l1.5 3l-1.5 3H9V9Z"],
  },
  {
    id: "time-machine",
    label: "Machine à remonter le temps",
    labelJa: "タイムマシン",
    category: "tech",
    volume: 28,
    chapter: 334,
    tags: ["time-machine", "trunks", "bulma", "cell", "tome-28"],
    paths: [
      "M7 11a5 5 0 0 1 10 0v2H7v-2Z",
      "M6 13h12l-1.5 4h-9L6 13Z",
      "M8.5 17l-2 3.5M15.5 17l2 3.5M12 17v3.5",
      "M12 3.5v2.5",
    ],
    accentPaths: ["M7 11a5 5 0 0 1 10 0v2H7v-2Z"],
  },
  {
    id: "gravity-chamber",
    label: "Salle de Gravité",
    labelJa: "重力室",
    category: "tech",
    volume: 22,
    chapter: 254,
    tags: ["gravity", "spaceship", "training", "goku", "vegeta", "tome-22"],
    paths: [
      "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z",
      "M3.5 12h17",
      "M12 6.5v6M9.5 10l2.5 2.5L14.5 10",
      "M8 16.5h8",
    ],
    accentPaths: ["M3.5 12a8.5 8.5 0 0 1 17 0H3.5Z"],
  },
  {
    id: "saiyan-pod",
    label: "Capsule Spatiale Saiyan",
    labelJa: "宇宙ポッド",
    category: "tech",
    volume: 17,
    chapter: 195,
    tags: ["space-pod", "saiyan", "raditz", "vegeta", "tome-17"],
    paths: [
      "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z",
      "M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z",
      "M12 3v4M12 17v4M3 12h4M17 12h4",
    ],
    accentPaths: ["M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z"],
  },
  {
    id: "healing-tank",
    label: "Cuve de Régénération",
    labelJa: "メディカルマシーン",
    category: "tech",
    volume: 21,
    chapter: 247,
    tags: ["medical-machine", "healing", "namek", "vegeta", "goku", "tome-21"],
    paths: ["M7 4h10v3H7z", "M7 17h10v3H7z", "M8 7v10M16 7v10", "M12 10v4M10 12h4"],
    accentPaths: ["M8 7h8v10H8z"],
  },
  {
    id: "android-remote",
    label: "Télécommande d'Arrêt Cyborg",
    labelJa: "緊急停止コントローラー",
    category: "tech",
    volume: 31,
    chapter: 374,
    tags: ["remote", "android", "c18", "bulma", "krilin", "tome-31"],
    paths: [
      "M7 6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6Z",
      "M12 2v2",
      "M12 10a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z",
      "M10 17.5h4",
    ],
    accentPaths: ["M12 10a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z"],
  },
  {
    id: "bulma-bike",
    label: "Moto Capsule N°9",
    labelJa: "ホイポイカプセルNo.9 バイク",
    category: "tech",
    volume: 1,
    chapter: 2,
    tags: ["bike", "motorcycle", "bulma", "capsule-9", "tome-1"],
    paths: [
      "M6 17a3 3 0 1 0 0-6a3 3 0 1 0 0 6Z",
      "M18 17a3 3 0 1 0 0-6a3 3 0 1 0 0 6Z",
      "M6 14l4.5-5h4l2.5 5",
      "M13 9l2-3h2.5",
      "M9 14h5.5",
    ],
    accentPaths: ["M10.5 9h4l1.5 3H9.5Z"],
  },
  {
    id: "jet-pack",
    label: "Jet-Pack Capsule",
    labelJa: "ジェットパック",
    category: "tech",
    volume: 2,
    chapter: 15,
    tags: ["jetpack", "tech", "toriyama", "capsule-corp"],
    paths: [
      "M6 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z",
      "M14 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z",
      "M10 8h4M10 12h4",
      "M7 17l1 3l1-3M15 17l1 3l1-3",
    ],
    accentPaths: [
      "M6 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z",
      "M14 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z",
    ],
  },

  // --- EMBLEMS (8) ---
  {
    id: "kame-emblem",
    label: "Emblème Tortue (Kame)",
    labelJa: "亀",
    category: "emblems",
    volume: 3,
    chapter: 33,
    tags: ["kame", "turtle", "roshi", "goku", "krilin", "tome-3"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M9 7.5h6M8.5 10.5h7v4.5h-7zM12 7.5v9.5M8.5 12.75h7M15.5 17h1.5",
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"],
  },
  {
    id: "kaio-emblem",
    label: "Emblème Kaïō",
    labelJa: "界王",
    category: "emblems",
    volume: 18,
    chapter: 211,
    tags: ["kaio", "king-kai", "goku", "emblem", "tome-18"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M8.5 7.5h7v3.5h-7zM12 7.5v3.5",
      "M8.5 13.5h7M12 13.5v4M9 17.5h6",
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"],
  },
  {
    id: "go-emblem",
    label: "Emblème Go (Goku)",
    labelJa: "悟",
    category: "emblems",
    volume: 24,
    chapter: 279,
    tags: ["go", "goku", "namek", "kanji", "tome-24"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M8 8v8M11 8h5M13.5 8v4M11 10.5h4.5",
      "M11 13.5h5v3h-5z",
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"],
  },
  {
    id: "ma-emblem",
    label: "Emblème Démon (Ma)",
    labelJa: "魔",
    category: "emblems",
    volume: 12,
    chapter: 135,
    tags: ["ma", "demon", "piccolo-daimao", "emblem", "tome-12"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M8 8h8M8.5 8v8.5",
      "M10.5 11h5M11.5 10v3M14.5 10v3M10.5 15h5",
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"],
  },
  {
    id: "red-ribbon",
    label: "Armée du Ruban Rouge (RR)",
    labelJa: "レッドリボン軍",
    category: "emblems",
    volume: 5,
    chapter: 55,
    tags: ["red-ribbon", "rr", "army", "android", "gero", "tome-5"],
    paths: [
      "M4 5h16v14H4z",
      "M6.5 15.5V8.5h2.8a1.8 1.8 0 0 1 0 3.6H6.5M9.5 12.1l1.8 3.4",
      "M13 15.5V8.5h2.8a1.8 1.8 0 0 1 0 3.6H13M16 12.1l1.8 3.4",
    ],
    accentPaths: ["M4 5h16v14H4z"],
  },
  {
    id: "majin-mark",
    label: "Marque Majin (M)",
    labelJa: "魔人の刻印",
    category: "emblems",
    volume: 38,
    chapter: 456,
    tags: ["majin", "babidi", "vegeta", "buu", "tome-38"],
    paths: ["M4.5 18L7.5 6l4.5 9l4.5-9l3 12", "M7.5 12.5l4.5 6l4.5-6"],
    accentPaths: ["M4.5 18L7.5 6l4.5 9l4.5-9l3 12Z"],
  },
  {
    id: "tenkaichi-ring",
    label: "Arène Tenkaichi Budōkai",
    labelJa: "天下一武道会",
    category: "emblems",
    volume: 3,
    chapter: 34,
    tags: ["tenkaichi", "budokai", "tournament", "ring", "tome-3"],
    paths: ["M3.5 14.5L12 10l8.5 4.5L12 19l-8.5-4.5Z", "M6.5 9V5.5h11V9", "M12 5.5V3.5M9 7.5h6"],
    accentPaths: ["M3.5 14.5L12 10l8.5 4.5L12 19l-8.5-4.5Z"],
  },
  {
    id: "saiyan-crest",
    label: "Blason Royal Saiyan",
    labelJa: "サイヤ人王家の紋章",
    category: "emblems",
    volume: 21,
    chapter: 247,
    tags: ["saiyan", "vegeta", "royal", "crest", "emblem"],
    paths: [
      "M12 3l6 4v6c0 4-2.8 6.8-6 8c-3.2-1.2-6-4-6-8V7l6-4Z",
      "M9 9.5l3 2.5l3-2.5M9 13.5l3 2.5l3-2.5",
    ],
    accentPaths: ["M12 3l6 4v6c0 4-2.8 6.8-6 8c-3.2-1.2-6-4-6-8V7l6-4Z"],
  },

  // --- TECHNIQUES & FORMS (9) ---
  {
    id: "kamehameha",
    label: "Kaméhaméha",
    labelJa: "かめはめ波",
    category: "techniques",
    volume: 2,
    chapter: 14,
    tags: ["kamehameha", "wave", "ki", "roshi", "goku", "tome-2"],
    paths: ["M6.5 12a3.5 3.5 0 1 0 0 .01", "M10 9.5h11M10 14.5h11M10.5 12h10.5", "M17 7l4 5l-4 5"],
    accentPaths: ["M6.5 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z"],
  },
  {
    id: "genki-dama",
    label: "Genkidama",
    labelJa: "元気玉",
    category: "techniques",
    volume: 19,
    chapter: 227,
    tags: ["genki-dama", "spirit-bomb", "goku", "kaio", "tome-19"],
    paths: [
      "M12 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z",
      "M8.5 20.5l2-3.5M15.5 20.5l-2-3.5M12 17v4",
      "M3.5 6.5l2 1.2M20.5 6.5l-2 1.2",
    ],
    accentPaths: ["M12 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z"],
  },
  {
    id: "kienzan",
    label: "Kienzan (Disque Destructeur)",
    labelJa: "気円斬",
    category: "techniques",
    volume: 19,
    chapter: 222,
    tags: ["kienzan", "destructo-disc", "krilin", "tome-19"],
    paths: [
      "M3 12c0-2.8 4-5 9-5s9 2.2 9 5s-4 5-9 5s-9-2.2-9-5Z",
      "M7.5 12c0-1.1 2-2 4.5-2s4.5.9 4.5 2s-2 2-4.5 2s-4.5-.9-4.5-2Z",
      "M5 7.5l2 1M19 7.5l-2 1M5 16.5l2-1M19 16.5l-2-1",
    ],
    accentPaths: ["M3 12c0-2.8 4-5 9-5s9 2.2 9 5s-4 5-9 5s-9-2.2-9-5Z"],
  },
  {
    id: "makankosappo",
    label: "Makankōsappō",
    labelJa: "魔貫光殺砲",
    category: "techniques",
    volume: 17,
    chapter: 201,
    tags: ["makankosappo", "special-beam-cannon", "piccolo", "raditz", "tome-17"],
    paths: ["M3 12h18", "M5 9.5c2-2 3 7 5 5s3-7 5-5s3 7 5 5", "M17.5 9l3.5 3l-3.5 3"],
    accentPaths: ["M3 12h18"],
  },
  {
    id: "final-flash",
    label: "Final Flash",
    labelJa: "ファイナルフラッシュ",
    category: "techniques",
    volume: 32,
    chapter: 384,
    tags: ["final-flash", "vegeta", "cell", "ki", "tome-32"],
    paths: [
      "M12 3l2.2 6.2L21 9l-5.2 3.8L18 19l-6-3.8L6 19l2.2-6.2L3 9l6.8.2L12 3Z",
      "M12 9v6M9 12h6",
    ],
    accentPaths: ["M12 3l2.2 6.2L21 9l-5.2 3.8L18 19l-6-3.8L6 19l2.2-6.2L3 9l6.8.2L12 3Z"],
  },
  {
    id: "solar-flare",
    label: "Taiyōken (Morsure du Soleil)",
    labelJa: "太陽拳",
    category: "techniques",
    volume: 11,
    chapter: 124,
    tags: ["taiyoken", "solar-flare", "tenshinhan", "krilin", "tome-11"],
    paths: [
      "M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z",
      "M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3",
      "M5.3 5.3l2.2 2.2M16.5 16.5l2.2 2.2M18.7 5.3l-2.2 2.2M7.5 16.5l-2.2 2.2",
    ],
    accentPaths: ["M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z"],
  },
  {
    id: "fusion-dance",
    label: "Danse de la Fusion (Metamol)",
    labelJa: "フュージョン",
    category: "techniques",
    volume: 39,
    chapter: 469,
    tags: ["fusion", "metamol", "gotenks", "gogeta", "tome-39"],
    paths: [
      "M3 12h7M14 12h7",
      "M8.5 9.5L11 12l-2.5 2.5",
      "M15.5 9.5L13 12l2.5 2.5",
      "M12 6v2M12 16v2",
    ],
    accentPaths: ["M12 10.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z"],
  },
  {
    id: "super-saiyan-hair",
    label: "Aura Super Saiyan",
    labelJa: "超サイヤ人",
    category: "techniques",
    volume: 27,
    chapter: 317,
    tags: ["super-saiyan", "ssj", "goku", "namek", "transformation", "tome-27"],
    paths: ["M4.5 17.5L7 9.5l3 2.5L12 3.5l2 8.5l3-2.5l2.5 8", "M6.5 19.5h11"],
    accentPaths: ["M4.5 17.5L7 9.5l3 2.5L12 3.5l2 8.5l3-2.5l2.5 8Z"],
  },
  {
    id: "ozaru-moon",
    label: "Pleine Lune (Ōzaru)",
    labelJa: "満月・大猿",
    category: "techniques",
    volume: 2,
    chapter: 21,
    tags: ["ozaru", "great-ape", "moon", "saiyan", "tome-2"],
    paths: [
      "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z",
      "M9 9.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z",
      "M15 13.5a1 1 0 1 0 0 2a1 1 0 1 0 0-2Z",
      "M14.5 8.5h.01",
    ],
    accentPaths: ["M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z"],
  },

  // --- PLACES & DRAGONS (6) ---
  {
    id: "korin-tower",
    label: "Tour Karin",
    labelJa: "カリン塔",
    category: "places",
    volume: 8,
    chapter: 87,
    tags: ["karin", "korin-tower", "sacred-land", "tome-8"],
    paths: [
      "M10.5 10.5v10.5M13.5 10.5v10.5",
      "M7 9.5h10l-1.2-3.5H8.2L7 9.5Z",
      "M9.5 6L12 3l2.5 3",
      "M6 21h12",
    ],
    accentPaths: ["M7 9.5h10l-1.2-3.5H8.2L7 9.5Z"],
  },
  {
    id: "kami-lookout",
    label: "Palais de Dieu (Sanctuaire)",
    labelJa: "神の神殿",
    category: "places",
    volume: 14,
    chapter: 162,
    tags: ["kami", "lookout", "palace", "dende", "mr-popo", "tome-14"],
    paths: [
      "M3.5 11.5h17",
      "M5 11.5c1.2 4.5 4.2 6.8 7 8c2.8-1.2 5.8-3.5 7-8",
      "M9.5 11.5V7.5a2.5 2.5 0 0 1 5 0v4",
      "M12 5V3.5",
    ],
    accentPaths: ["M5 11.5h14c-1.2 4.5-4.2 6.8-7 8c-2.8-1.2-5.8-3.5-7-8Z"],
  },
  {
    id: "snake-way",
    label: "Chemin du Serpent",
    labelJa: "蛇の道",
    category: "places",
    volume: 18,
    chapter: 205,
    tags: ["snake-way", "other-world", "kaio", "goku", "tome-18"],
    paths: [
      "M4 17c2-4 5-4 7 0s5 4 7 0s2-6-1-8s-6-2-8 1",
      "M17.5 6.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z",
    ],
    accentPaths: ["M17.5 6.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z"],
  },
  {
    id: "planet-namek",
    label: "Planète Namek",
    labelJa: "ナメック星",
    category: "places",
    volume: 21,
    chapter: 243,
    tags: ["namek", "planet", "ajissa", "porunga", "tome-21"],
    paths: [
      "M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15Z",
      "M5.8 10.5c2.2 1 4.2.4 6.2-.5s4.2-.8 6.2.5",
      "M6.5 15c2-.8 4.2-.2 5.8.6s3.2.4 5.2-.6",
      "M4 4.5h.01M19.5 4h.01M20 8.5h.01",
    ],
    accentPaths: ["M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15Z"],
  },
  {
    id: "shenron-head",
    label: "Shenron (Dragon Sacré)",
    labelJa: "神龍",
    category: "dragons",
    volume: 2,
    chapter: 19,
    tags: ["shenron", "dragon", "wish", "earth", "tome-2"],
    paths: [
      "M7 6l2 3M17 6l-2 3",
      "M7.5 10.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4v3.5c0 2.5-2 4.5-4.5 4.5s-4.5-2-4.5-4.5v-3.5Z",
      "M9.8 11.5h.01M14.2 11.5h.01",
      "M7.5 14.5c-1.8.4-2.8 1.5-3.5 3M16.5 14.5c1.8.4 2.8 1.5 3.5 3",
      "M10 15.5h4",
    ],
    accentPaths: [
      "M7.5 10.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4v3.5c0 2.5-2 4.5-4.5 4.5s-4.5-2-4.5-4.5v-3.5Z",
    ],
  },
  {
    id: "porunga-head",
    label: "Porunga (Dragon de Namek)",
    labelJa: "ポルンガ",
    category: "dragons",
    volume: 25,
    chapter: 292,
    tags: ["porunga", "dragon", "namek", "wish", "tome-25"],
    paths: [
      "M5 7l3 2.5M19 7l-3 2.5M7 4.5l2 3.5M17 4.5l-2 3.5",
      "M7 10.5c0-2.2 2.2-3.5 5-3.5s5 1.3 5 3.5v4c0 2.5-2.2 4.5-5 4.5s-5-2-5-4.5v-4Z",
      "M9.5 12h1.2M13.3 12h1.2",
      "M9.5 15.8h5",
    ],
    accentPaths: ["M7 10.5c0-2.2 2.2-3.5 5-3.5s5 1.3 5 3.5v4c0 2.5-2.2 4.5-5 4.5s-5-2-5-4.5v-4Z"],
  },

  // --- CANONICAL TOME 1-42 EXPANSION (15) ---
  {
    id: "kame-house",
    label: "Kame House",
    labelJa: "カメハウス",
    category: "places",
    volume: 1,
    chapter: 3,
    tags: ["kame-house", "island", "roshi", "beach", "tome-1"],
    paths: [
      "M3 19.5c2.5-1.5 5.5-2 9-2s6.5.5 9 2",
      "M6.5 17.5V11l5.5-4.5L17.5 11v6.5",
      "M5 11.5L12 6l7 5.5",
      "M10.5 17.5v-4h3v4",
      "M17.5 8.5c1.5-1.8 2.8-2 3.5-1.5M18 9.5c1.5-.3 2.5.2 3 1",
    ],
    accentPaths: ["M6.5 11L12 6.5L17.5 11v6.5h-11V11Z"],
  },
  {
    id: "kame-shell",
    label: "Carapace de Tortue (Entraînement)",
    labelJa: "亀の甲羅",
    category: "relics",
    volume: 3,
    chapter: 29,
    tags: ["kame-shell", "turtle-shell", "training", "roshi", "goku", "krilin", "tome-3"],
    paths: [
      "M12 3.5c4.5 0 7.5 3.8 7.5 8.5s-3 8.5-7.5 8.5s-7.5-3.8-7.5-8.5s3-8.5 7.5-8.5Z",
      "M9.5 8.5h5l2 3.5l-2 3.5h-5l-2-3.5l2-3.5Z",
      "M12 3.5v5M12 15.5v5M4.5 12h3M16.5 12h3",
    ],
    accentPaths: ["M9.5 8.5h5l2 3.5l-2 3.5h-5l-2-3.5l2-3.5Z"],
  },
  {
    id: "roshi-sunglasses",
    label: "Lunettes de Kamé Sennin",
    labelJa: "亀仙人のサングラス",
    category: "relics",
    volume: 1,
    chapter: 3,
    tags: ["roshi", "kame-sennin", "sunglasses", "muten-roshi", "tome-1"],
    paths: [
      "M3 10h7v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4Z",
      "M14 10h7v4a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3v-4Z",
      "M10 11.5h4M3 10l2-3M21 10l-2-3",
    ],
    accentPaths: [
      "M3 10h7v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4Z",
      "M14 10h7v4a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3v-4Z",
    ],
  },
  {
    id: "gohan-4star-hat",
    label: "Chapeau 4 Étoiles de Gohan",
    labelJa: "悟飯の帽子",
    category: "relics",
    volume: 17,
    chapter: 196,
    tags: ["gohan", "hat", "4-stars", "suu-shinchuu", "tome-17"],
    paths: [
      "M12 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z",
      "M5 17.5c0-4.2 3.1-7.5 7-7.5s7 3.3 7 7.5",
      "M3.5 17.5h17v2h-17z",
      "M8.5 13.5l3.5-1.5l3.5 1.5",
    ],
    accentPaths: ["M12 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z"],
  },
  {
    id: "saiyan-armor",
    label: "Armure de Combat Saiyan",
    labelJa: "戦闘服",
    category: "tech",
    volume: 17,
    chapter: 195,
    tags: ["saiyan-armor", "battle-armor", "vegeta", "raditz", "freezer", "tome-17"],
    paths: [
      "M3 6.5l5.5 2l1.5-2h4l1.5 2l5.5-2l-1.5 4.5l-3.5 1v7.5h-8V12l-3.5-1L3 6.5Z",
      "M8 12h8M8 15.5h8M12 8.5v3.5",
    ],
    accentPaths: ["M8 8.5h8v11H8z"],
  },
  {
    id: "freeza-hover-pod",
    label: "Pod Flottant de Freezer",
    labelJa: "フリーザのポッド",
    category: "tech",
    volume: 21,
    chapter: 247,
    tags: ["freezer", "frieza", "hover-pod", "chair", "namek", "tome-21"],
    paths: [
      "M4.5 10.5c0-2.5 3.4-4 7.5-4s7.5 1.5 7.5 4v2c0 4-3.4 7-7.5 7s-7.5-3-7.5-7v-2Z",
      "M5 11.5c2 1.2 4.4 1.8 7 1.8s5-.6 7-1.8",
      "M8.5 16.5h7",
    ],
    accentPaths: ["M4.5 10.5c0-2.5 3.4-4 7.5-4s7.5 1.5 7.5 4v2c0 4-3.4 7-7.5 7s-7.5-3-7.5-7v-2Z"],
  },
  {
    id: "namekian-ship",
    label: "Vaisseau Namek de Dieu",
    labelJa: "ナメック星の宇宙船",
    category: "tech",
    volume: 21,
    chapter: 244,
    tags: ["namekian-ship", "spaceship", "kami", "bulma", "namek", "tome-21"],
    paths: [
      "M12 4.5c4.8 0 8.5 3.2 8.5 7.5s-3.7 7.5-8.5 7.5s-8.5-3.2-8.5-7.5s3.7-7.5 8.5-7.5Z",
      "M8 6.5L6.5 3.5M16 6.5l1.5-3M8 17.5L6.5 20.5M16 17.5l1.5 3",
      "M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z",
    ],
    accentPaths: ["M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z"],
  },
  {
    id: "heart-medicine",
    label: "Médicament pour le Cœur",
    labelJa: "心臓病の特効薬",
    category: "relics",
    volume: 28,
    chapter: 335,
    tags: ["heart-medicine", "trunks", "goku", "android", "virus", "tome-28"],
    paths: [
      "M9.5 3.5h5v3h-5z",
      "M7.5 8.5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-10Z",
      "M12 11.2c-.8-1-2.5-.8-2.5.7c0 1.4 2.5 3.1 2.5 3.1s2.5-1.7 2.5-3.1c0-1.5-1.7-1.7-2.5-.7Z",
    ],
    accentPaths: [
      "M12 11.2c-.8-1-2.5-.8-2.5.7c0 1.4 2.5 3.1 2.5 3.1s2.5-1.7 2.5-3.1c0-1.5-1.7-1.7-2.5-.7Z",
    ],
  },
  {
    id: "hyperbolic-time-chamber",
    label: "Salle de l'Esprit et du Temps",
    labelJa: "精神と時の部屋",
    category: "places",
    volume: 31,
    chapter: 366,
    tags: [
      "room-of-spirit-and-time",
      "hyperbolic-time-chamber",
      "hourglass",
      "training",
      "tome-31",
    ],
    paths: [
      "M6.5 3.5h11M6.5 20.5h11",
      "M8 3.5v3.2c0 2 1.8 3.6 4 5.3c2.2-1.7 4-3.3 4-5.3V3.5",
      "M8 20.5v-3.2c0-2 1.8-3.6 4-5.3c2.2 1.7 4 3.3 4 5.3v3.2",
      "M10.5 18.5h3",
    ],
    accentPaths: ["M9 19.5c.6-2 1.7-3.2 3-4.2c1.3 1 2.4 2.2 3 4.2H9Z"],
  },
  {
    id: "cell-games-ring",
    label: "Arène du Cell Game",
    labelJa: "セルゲーム会場",
    category: "places",
    volume: 33,
    chapter: 390,
    tags: ["cell-games", "cell", "ring", "arena", "gohan", "tome-33"],
    paths: [
      "M4 13.5L12 9l8 4.5L12 18l-8-4.5Z",
      "M4 13.5v3L12 21l8-4.5v-3",
      "M8 11.25l8 4.5M16 11.25l-8 4.5",
      "M12 4.5l1.5 2.5h-3L12 4.5Z",
    ],
    accentPaths: ["M4 13.5L12 9l8 4.5L12 18l-8-4.5Z"],
  },
  {
    id: "king-kai-planet",
    label: "Planète de Kaïō",
    labelJa: "界王星",
    category: "places",
    volume: 18,
    chapter: 210,
    tags: ["king-kai-planet", "kaio", "bubbles", "otherworld", "tome-18"],
    paths: [
      "M12 10.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11Z",
      "M9.5 10.8V7.8l2.5-2l2.5 2v3",
      "M16.5 12.2l1.8-2.2M17.5 10a1.5 1.5 0 1 0 2.2-1.8",
    ],
    accentPaths: ["M12 10.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11Z"],
  },
  {
    id: "otherworld-halo",
    label: "Auréole de l'Au-Delà",
    labelJa: "天使の輪",
    category: "relics",
    volume: 18,
    chapter: 205,
    tags: ["halo", "otherworld", "goku", "afterlife", "tome-18"],
    paths: [
      "M3.5 12c0-2.6 3.8-4.5 8.5-4.5s8.5 1.9 8.5 4.5s-3.8 4.5-8.5 4.5s-8.5-1.9-8.5-4.5Z",
      "M7 12c0-1.1 2.2-2 5-2s5 .9 5 2s-2.2 2-5 2s-5-.9-5-2Z",
    ],
    accentPaths: [
      "M3.5 12c0-2.6 3.8-4.5 8.5-4.5s8.5 1.9 8.5 4.5s-3.8 4.5-8.5 4.5s-8.5-1.9-8.5-4.5Z",
    ],
  },
  {
    id: "babidi-cocoon",
    label: "Cocon de Majin Buu",
    labelJa: "魔人ブウの玉",
    category: "relics",
    volume: 38,
    chapter: 447,
    tags: ["buu", "babidi", "cocoon", "seal", "majin", "tome-38"],
    paths: [
      "M12 3.5c4.5 0 7.5 3.6 7.5 8.5s-3 8.5-7.5 8.5s-7.5-3.6-7.5-8.5s3-8.5 7.5-8.5Z",
      "M8.5 14l1.2-4l2.3 3l2.3-3l1.2 4",
      "M6 17.5h12",
    ],
    accentPaths: ["M12 3.5c4.5 0 7.5 3.6 7.5 8.5s-3 8.5-7.5 8.5s-7.5-3.6-7.5-8.5s3-8.5 7.5-8.5Z"],
  },
  {
    id: "tsuru-emblem",
    label: "Emblème Grue (Tsuru)",
    labelJa: "鶴",
    category: "emblems",
    volume: 10,
    chapter: 113,
    tags: ["tsuru", "crane", "tenshinhan", "chaozu", "tsuru-sennin", "tome-10"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M6.5 13.5c2.2-3.5 4.2-4.8 5.5-5.5c1.3.7 3.3 2 5.5 5.5",
      "M12 8v8.5M9.5 14.5l2.5 2l2.5-2",
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"],
  },
  {
    id: "kaioken",
    label: "Kaïōken",
    labelJa: "界王拳",
    category: "techniques",
    volume: 19,
    chapter: 226,
    tags: ["kaioken", "aura", "kaio", "goku", "technique", "tome-19"],
    paths: [
      "M12 2.5c2.5 3.2 5.5 6.2 5.5 10.5a5.5 5.5 0 0 1-11 0c0-4.3 3-7.3 5.5-10.5Z",
      "M12 8.5c1.3 1.7 2.5 3.2 2.5 5.2a2.5 2.5 0 0 1-5 0c0-2 1.2-3.5 2.5-5.2Z",
      "M4.5 19.5l2-2M19.5 19.5l-2-2",
    ],
    accentPaths: ["M12 2.5c2.5 3.2 5.5 6.2 5.5 10.5a5.5 5.5 0 0 1-11 0c0-4.3 3-7.3 5.5-10.5Z"],
  },
];

const ICON_MAP: ReadonlyMap<string, ToriyamaIconSpec> = new Map(
  TORIYAMA_ICON_SET.map((icon) => [icon.id, icon]),
);

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const SAFE_COLOR = /^(?:currentColor|#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([0-9.,%\s/]+\)|[a-z]{3,20})$/i;

function sanitizeColor(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  return SAFE_COLOR.test(trimmed) ? trimmed : fallback;
}

export function getToriyamaIcon(id: string): ToriyamaIconSpec | undefined {
  return ICON_MAP.get(
    id
      .toLowerCase()
      .trim()
      .replace(/\.svg$/, ""),
  );
}

export function listToriyamaIcons(category?: ToriyamaIconCategory): readonly ToriyamaIconSpec[] {
  if (!category) return TORIYAMA_ICON_SET;
  return TORIYAMA_ICON_SET.filter((icon) => icon.category === category);
}

export function renderToriyamaIconSvg(
  id: string,
  opts: ToriyamaIconRenderOptions = {},
): string | null {
  const spec = getToriyamaIcon(id);
  if (!spec) return null;

  const size = Math.min(2048, Math.max(12, Math.round(opts.size ?? 24)));
  const strokeWidth = Math.min(4, Math.max(0.5, Number(opts.strokeWidth ?? 1.75) || 1.75));
  const variant: ToriyamaIconVariant =
    opts.variant === "duotone" || opts.variant === "ink" ? opts.variant : "outline";
  const color = sanitizeColor(opts.color, variant === "ink" ? "#131B08" : "currentColor");
  const accentColor = sanitizeColor(opts.accentColor, "#FF850D");

  const inkBackdrop =
    variant === "ink"
      ? `<rect x="0.75" y="0.75" width="22.5" height="22.5" rx="5.5" fill="#FAF6F0" stroke="#131B08" stroke-width="1.2"/>`
      : "";

  const duotoneLayer =
    (variant === "duotone" || variant === "ink") && spec.accentPaths?.length
      ? spec.accentPaths
          .map(
            (d) =>
              `<path d="${d}" fill="${escapeAttr(accentColor)}" fill-opacity="${variant === "ink" ? "0.26" : "0.22"}" stroke="none"/>`,
          )
          .join("")
      : "";

  const strokeLayer = spec.paths.map((d) => `<path d="${d}"/>`).join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" ` +
    `fill="none" stroke="${escapeAttr(color)}" stroke-width="${strokeWidth}" ` +
    `stroke-linecap="round" stroke-linejoin="round" role="img" ` +
    `aria-label="${escapeAttr(spec.label)} (Vol. ${spec.volume}, Ch. ${spec.chapter})">` +
    `${inkBackdrop}${duotoneLayer}${strokeLayer}</svg>\n`
  );
}
