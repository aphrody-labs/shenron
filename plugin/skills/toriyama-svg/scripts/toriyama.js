// @bun
// Généré par scripts/plugin/build-references.ts — ne pas éditer.
// Sources : packages/ui/src/toriyama-svg/compose.ts, packages/ui/src/toriyama-svg/couverture.ts, packages/ui/src/toriyama-svg/emblems.ts, packages/ui/src/toriyama-svg/geometry.ts, packages/ui/src/toriyama-svg/gohan-ultime.ts, packages/ui/src/toriyama-svg/icons.ts, packages/ui/src/toriyama-svg/index.ts, packages/ui/src/toriyama-svg/kinto-un.ts, packages/ui/src/toriyama-svg/model3d.ts, packages/ui/src/toriyama-svg/palette.ts, packages/ui/src/toriyama-svg/potara.ts, packages/ui/src/toriyama-svg/render.ts, packages/ui/src/toriyama-svg/senzu.ts, packages/ui/src/toriyama-svg/sphere.ts, packages/ui/src/toriyama-svg/wordmark.ts, scripts/plugin/src/toriyama.ts
// Révision : 295ce5279+modifications (2026-12-12)
var __defProp = Object.defineProperty;
var __returnValue = (v) => v;
function __exportSetter(name, newValue) {
  this[name] = __returnValue.bind(null, newValue);
}
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: __exportSetter.bind(all, name)
    });
};

// packages/ui/src/toriyama-svg/potara.ts
var exports_potara = {};
__export(exports_potara, {
  POTARA_COULEURS: () => POTARA_COULEURS,
  POTARA_MESURES: () => POTARA_MESURES,
  corpsPotara: () => corpsPotara,
  svgIcone: () => svgIcone,
  svgIllustration: () => svgIllustration
});

// packages/ui/src/toriyama-svg/senzu.ts
var exports_senzu = {};
__export(exports_senzu, {
  SENZU_COULEURS: () => SENZU_COULEURS,
  SENZU_MESURES: () => SENZU_MESURES,
  corpsIcone: () => corpsIcone,
  corpsSenzu: () => corpsSenzu,
  svgIcone: () => svgIcone2,
  svgIllustration: () => svgIllustration2
});

// packages/ui/src/toriyama-svg/kinto-un.ts
var exports_kinto_un = {};
__export(exports_kinto_un, {
  KINTO_UN_COULEURS: () => KINTO_UN_COULEURS,
  KINTO_UN_ICONE: () => KINTO_UN_ICONE,
  KINTO_UN_ILLUSTRATION: () => KINTO_UN_ILLUSTRATION,
  arcs: () => arcs,
  corpsIcone: () => corpsIcone2,
  corpsNuage: () => corpsNuage,
  lobesIcone: () => lobesIcone,
  svgIcone: () => svgIcone3,
  svgIllustration: () => svgIllustration3,
  svgMonochrome: () => svgMonochrome,
  volute: () => volute
});

// packages/ui/src/toriyama-svg/gohan-ultime.ts
var exports_gohan_ultime = {};
__export(exports_gohan_ultime, {
  GOHAN_ULTIME_COULEURS: () => GOHAN_ULTIME_COULEURS,
  GOHAN_ULTIME_COULEURS_BRUTES: () => GOHAN_ULTIME_COULEURS_BRUTES,
  GOHAN_ULTIME_MESURES: () => GOHAN_ULTIME_MESURES,
  cheminAura: () => cheminAura,
  cheminChevelure: () => cheminChevelure,
  cheminShuchusen: () => cheminShuchusen,
  svgCalqueBanniere: () => svgCalqueBanniere,
  svgChevelure: () => svgChevelure,
  svgEmbleme: () => svgEmbleme
});

// packages/ui/src/toriyama-svg/couverture.ts
var exports_couverture = {};
__export(exports_couverture, {
  BANC_NUAGE: () => BANC_NUAGE,
  CADRE_CASE: () => CADRE_CASE,
  ETOILE_INTERIEUR: () => ETOILE_INTERIEUR,
  NUAGE_MESURES: () => NUAGE_MESURES,
  PASTILLE: () => PASTILLE,
  anneauPastille: () => anneauPastille,
  anneauxCadre: () => anneauxCadre,
  bancNuage: () => bancNuage,
  corpsBancNuage: () => corpsBancNuage,
  etoilePath: () => etoilePath,
  etoileViewBox: () => etoileViewBox,
  ombreCadre: () => ombreCadre,
  svgBancNuage: () => svgBancNuage
});

// packages/ui/src/toriyama-svg/geometry.ts
var roundTo = (val, decimals = 1) => {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
};
function arcs(pts, fleches, ferme = true) {
  const n = pts.length;
  if (n === 0)
    return "";
  const fin = ferme ? n : n - 1;
  let d = `M${roundTo(pts[0][0])} ${roundTo(pts[0][1])}`;
  for (let i = 0;i < fin; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    const corde = Math.hypot(x2 - x1, y2 - y1);
    const h = fleches[i % fleches.length];
    const a = Math.max(1, Math.abs(h));
    const r = corde * corde / 4 / (2 * a) + a / 2;
    d += `A${roundTo(r)} ${roundTo(r)} 0 ${a > corde / 2 ? 1 : 0} ${h < 0 ? 0 : 1} ${roundTo(x2)} ${roundTo(y2)}`;
  }
  return ferme ? `${d}Z` : d;
}
function volute(depart, vers, r, tours = 1.2, sens = 1) {
  const dx = vers[0] - depart[0];
  const dy = vers[1] - depart[1];
  const l = Math.hypot(dx, dy) || 1;
  const cx = depart[0] + dx / l * r;
  const cy = depart[1] + dy / l * r;
  const a0 = Math.atan2(depart[1] - cy, depart[0] - cx);
  const pas = Math.ceil(tours * 12);
  let d = `M${roundTo(depart[0])} ${roundTo(depart[1])}`;
  for (let i = 1;i <= pas; i++) {
    const t = i / pas;
    const a = a0 + sens * t * Math.PI * 2 * tours;
    const rr = r * (1 - 0.85 * t);
    d += `L${roundTo(cx + rr * Math.cos(a))} ${roundTo(cy + rr * Math.sin(a))}`;
  }
  return d;
}
function meche(base, tip, baseWidth, curvature = 0.25) {
  const [bx, by] = base;
  const [px, py] = tip;
  const dx = px - bx;
  const dy = py - by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const a = [bx + nx * baseWidth * 0.5, by + ny * baseWidth * 0.5];
  const b = [bx - nx * baseWidth * 0.5, by - ny * baseWidth * 0.5];
  const sagitta = len * curvature;
  const curve1 = arcs([a, tip], [sagitta], false);
  const curve2 = arcs([tip, b], [sagitta], false).replace(/^M[^A]*/, "");
  return `${curve1}${curve2}Z`;
}
var inkStroke = (subjectWidth, percentage = 0.8) => roundTo(subjectWidth * percentage / 100, 2);
function planDombre(contour, offset, width, attenuation = 0) {
  const [dx, dy] = offset;
  return contour.map(([x, y]) => [x + dx, y + dy + attenuation * (x / width)]);
}
var mirrorX = (pts, axisX) => pts.map(([x, y]) => [2 * axisX - x, y]);
function starPoints(cx, cy, outerR, innerRatio = 0.45) {
  const innerR = outerR * innerRatio;
  const pts = [];
  for (let i = 0;i < 10; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    pts.push(`${roundTo(cx + rad * Math.cos(angle))},${roundTo(cy + rad * Math.sin(angle))}`);
  }
  return pts.join(" ");
}
function scouterBrackets(x, y, width, height, cornerLen = 8) {
  const r = x + width;
  const b = y + height;
  const c = Math.min(cornerLen, width / 3, height / 3);
  return [
    `M ${x} ${y + c} L ${x} ${y} L ${x + c} ${y}`,
    `M ${r - c} ${y} L ${r} ${y} L ${r} ${y + c}`,
    `M ${x} ${b - c} L ${x} ${b} L ${x + c} ${b}`,
    `M ${r - c} ${b} L ${r} ${b} L ${r} ${b - c}`
  ].join(" ");
}
function radialSpeedlines(cx, cy, innerRadius, outerRadius, count = 24) {
  const lines = [];
  const angleStep = Math.PI * 2 / count;
  for (let i = 0;i < count; i++) {
    const jitter = (i * 17 % 7 - 3) * 0.02;
    const angle = i * angleStep + jitter;
    const r1 = innerRadius + i * 13 % 5;
    const r2 = outerRadius - i * 19 % 8;
    const x1 = roundTo(cx + r1 * Math.cos(angle));
    const y1 = roundTo(cy + r1 * Math.sin(angle));
    const x2 = roundTo(cx + r2 * Math.cos(angle));
    const y2 = roundTo(cy + r2 * Math.sin(angle));
    lines.push(`M ${x1} ${y1} L ${x2} ${y2}`);
  }
  return lines;
}
var OVALE_PAS = 12;
function ovale(cx, cy, a, b) {
  const at = (t) => [cx + a * Math.cos(t), cy + b * Math.sin(t)];
  const pts = [];
  const fleches = [];
  for (let i = 0;i < OVALE_PAS; i++) {
    const t0 = i / OVALE_PAS * 2 * Math.PI;
    const t1 = (i + 1) / OVALE_PAS * 2 * Math.PI;
    const p0 = at(t0);
    const p1 = at(t1);
    const [dx, dy] = [p1[0] - p0[0], p1[1] - p0[1]];
    const l = Math.hypot(dx, dy);
    let h = 0;
    for (let k = 1;k < 16; k++) {
      const [x, y] = at(t0 + (t1 - t0) * k / 16);
      h = Math.max(h, Math.abs((x - p0[0]) * dy - (y - p0[1]) * dx) / l);
    }
    pts.push(p0);
    fleches.push(h);
  }
  return { pts, fleches };
}
// packages/ui/src/toriyama-svg/potara.ts
var POTARA_MESURES = {
  ratio: 1,
  trait: 3.5 / 46.5,
  ceinture: 10.5 / 47,
  ceintureSurTrait: 2 / 3.5,
  fentes: [
    { x: -0.4, y: 0.01, long: 0.34, large: 0.19, angle: -49 },
    { x: -0.01, y: 0.31, long: 0.29, large: 0.17, angle: -41 }
  ],
  tigeLarge: 0.16,
  tigeLong: 0.6
};
var POTARA_COULEURS = {
  sphere: "#ebc442",
  fente: "#beb7b3",
  encre: "#180c00"
};
function corpsPotara(cx, cy, D, id = "potara") {
  const m = POTARA_MESURES;
  const c = POTARA_COULEURS;
  const s = D * m.trait;
  const R = D / 2;
  const r = R - s / 2;
  const sil = ovale(cx, cy, r, r);
  const silhouette = arcs(sil.pts, sil.fleches);
  const yC = cy - R + m.ceinture * D;
  const ceinture = `M${roundTo(cx - R)} ${roundTo(yC)}H${roundTo(cx + R)}`;
  const fentes = m.fentes.map((f) => {
    const o = ovale(cx + f.x * R, cy + f.y * R, f.long * D / 2, f.large * D / 2);
    return `<path d="${arcs(o.pts, o.fleches)}" transform="rotate(${f.angle} ${roundTo(cx + f.x * R)} ${roundTo(cy + f.y * R)})" fill="${c.fente}" stroke="${c.encre}" stroke-width="${roundTo(s * m.ceintureSurTrait, 2)}"/>`;
  }).join("");
  const yTige = cy - R - m.tigeLong * D;
  const tige = `<path d="M${roundTo(cx)} ${roundTo(cy - R + s / 2)}V${roundTo(yTige)}" stroke="${c.encre}" stroke-width="${roundTo(m.tigeLarge * D, 2)}" stroke-linecap="round"/>`;
  const defs = `<clipPath id="${id}-sil"><path d="${silhouette}"/></clipPath>`;
  const dessin = [
    tige,
    `<path d="${silhouette}" fill="${c.sphere}"/>`,
    `<path d="${ceinture}" stroke="${c.encre}" stroke-width="${roundTo(s * m.ceintureSurTrait, 2)}" clip-path="url(#${id}-sil)"/>`,
    `<g clip-path="url(#${id}-sil)">${fentes}</g>`,
    `<path d="${silhouette}" fill="none" stroke="${c.encre}" stroke-width="${roundTo(s, 2)}"/>`
  ].join("");
  return { defs, dessin };
}
function svgIllustration(D = 320, marge = 16) {
  const m = POTARA_MESURES;
  const haut = D * (1 + m.tigeLong) + m.tigeLarge * D / 2;
  const vw = Math.round(D + 2 * marge);
  const vh = Math.round(haut + 2 * marge);
  const { defs, dessin } = corpsPotara(vw / 2, vh - marge - D / 2, D);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" role="img" aria-label="Potara"><defs>${defs}</defs>${dessin}</svg>
`;
}
function svgIcone(cote = 512, occupation = 0.88) {
  const m = POTARA_MESURES;
  const haut = cote * occupation;
  const D = haut / (1 + m.tigeLong + m.tigeLarge / 2);
  const bas = (cote + haut) / 2;
  const { defs, dessin } = corpsPotara(cote / 2, bas - D / 2, D, "potara-icone");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cote} ${cote}" width="${cote}" height="${cote}" role="img" aria-label="Potara"><defs>${defs}</defs>${dessin}</svg>
`;
}

// packages/ui/src/toriyama-svg/senzu.ts
var SENZU_MESURES = {
  ratio: 1.435,
  traitSurLongueur: 3 / 31.75,
  hilePosition: 0.28,
  hileEtendue: 0.5,
  hileSurTrait: 2 / 3,
  angleIcone: -31.6
};
var SENZU_COULEURS = {
  clair: "#bed37e",
  calotte: "#a8b26c",
  encre: "#180c00"
};
function corpsSenzu(cx, cy, L, id = "senzu") {
  const m = SENZU_MESURES;
  const c = SENZU_COULEURS;
  const W = L / m.ratio;
  const s = L * m.traitSurLongueur;
  const a = (L - s) / 2;
  const b = (W - s) / 2;
  const { pts, fleches } = ovale(cx, cy, a, b);
  const silhouette = arcs(pts, fleches);
  const xh = cx - L / 2 + m.hilePosition * L;
  const y = m.hileEtendue * W / 2;
  const hile = `M${roundTo(xh)} ${roundTo(cy + y)}L${roundTo(xh)} ${roundTo(cy - y)}`;
  const clair = `M${roundTo(xh)} ${roundTo(cy - W)}H${roundTo(cx + L)}V${roundTo(cy + W)}H${roundTo(xh)}Z`;
  const defs = `<clipPath id="${id}-sil"><path d="${silhouette}"/></clipPath>`;
  const dessin = [
    `<path d="${silhouette}" fill="${c.calotte}"/>`,
    `<path d="${clair}" fill="${c.clair}" clip-path="url(#${id}-sil)"/>`,
    `<path d="${hile}" fill="none" stroke="${c.encre}" stroke-width="${roundTo(s * m.hileSurTrait, 2)}" stroke-linecap="round"/>`,
    `<path d="${silhouette}" fill="none" stroke="${c.encre}" stroke-width="${roundTo(s, 2)}" stroke-linejoin="round"/>`
  ].join("");
  return { defs, dessin };
}
function svgIllustration2(L = 480, marge = 16) {
  const W = L / SENZU_MESURES.ratio;
  const vw = Math.round(L + 2 * marge);
  const vh = Math.round(W + 2 * marge);
  const { defs, dessin } = corpsSenzu(vw / 2, vh / 2, L, "senzu");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" role="img" aria-label="Senzu"><defs>${defs}</defs>${dessin}</svg>
`;
}
function corpsIcone(cote = 512, occupation = 0.88, id = "senzu-icone") {
  const m = SENZU_MESURES;
  const t = Math.abs(m.angleIcone) * Math.PI / 180;
  const enveloppe = (L) => {
    const A = L / 2;
    const B = L / m.ratio / 2;
    return 2 * Math.max(Math.hypot(A * Math.cos(t), B * Math.sin(t)), Math.hypot(A * Math.sin(t), B * Math.cos(t)));
  };
  const L = cote * occupation / (enveloppe(1) || 1);
  const c = cote / 2;
  const { defs, dessin } = corpsSenzu(c, c, L, id);
  return { defs, dessin: `<g transform="rotate(${m.angleIcone} ${c} ${c})">${dessin}</g>` };
}
function svgIcone2(cote = 512, occupation = 0.88) {
  const { defs, dessin } = corpsIcone(cote, occupation);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cote} ${cote}" width="${cote}" height="${cote}" role="img" aria-label="Senzu"><defs>${defs}</defs>${dessin}</svg>
`;
}

// packages/ui/src/toriyama-svg/sphere.ts
var SPHERE_BOITE = 512;
var SPHERE_R_EXT = 256;
var SPHERE_CERNE = Math.round(0.045 * SPHERE_BOITE);
var SPHERE_R_INT = SPHERE_R_EXT - SPHERE_CERNE;
var SPHERE_FOYER = {
  x: SPHERE_R_EXT - 0.3 * SPHERE_R_INT,
  y: SPHERE_R_EXT - 0.39 * SPHERE_R_INT
};
var SPHERE_DEGRADE = [
  [0, "#fdffea"],
  [0.1, "#fdfcca"],
  [0.2, "#fef6bb"],
  [0.3, "#fce7a6"],
  [0.4, "#fcdc93"],
  [0.5, "#fdcd7f"],
  [0.6, "#fcc06a"],
  [0.7, "#fcb455"],
  [0.8, "#fba740"],
  [0.9, "#f29d32"],
  [1, "#ef9a2b"]
];
var SPHERE_ROUGE_ETOILE = "#e81f23";
var SPHERE_ENCRE = "#000000";
var SPHERE_ETOILES = {
  1: [[0, 0]],
  2: [
    [-0.22, 0],
    [0.22, 0]
  ],
  3: [
    [0, -0.24],
    [-0.21, 0.13],
    [0.21, 0.13]
  ],
  4: [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2]
  ],
  5: [
    [-0.22, -0.2],
    [0.22, -0.2],
    [0, 0],
    [-0.22, 0.2],
    [0.22, 0.2]
  ],
  6: [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0],
    [0.22, 0],
    [-0.22, 0.22],
    [0.22, 0.22]
  ],
  7: [
    [0, -0.26],
    [-0.22, -0.11],
    [0.22, -0.11],
    [0, 0.04],
    [-0.22, 0.2],
    [0.22, 0.2],
    [0, 0.28]
  ]
};
var SPHERE_R_ETOILE = {
  1: 0.412,
  2: 0.3,
  3: 0.26,
  4: 0.25,
  5: 0.21,
  6: 0.2,
  7: 0.185
};
var nombreEtoiles = (n) => Math.min(7, Math.max(1, Math.round(n)));
function etoilesSphere(n) {
  const k = nombreEtoiles(n);
  const r = SPHERE_R_ETOILE[k] * SPHERE_R_INT;
  return SPHERE_ETOILES[k].map(([nx, ny]) => starPoints(SPHERE_R_EXT + nx * SPHERE_BOITE, SPHERE_R_EXT + ny * SPHERE_BOITE, r));
}

// packages/ui/src/toriyama-svg/palette.ts
var TORIYAMA_PALETTE = {
  goku: {
    orange: "#f85b1a",
    blue: "#1b365d",
    red: "#de1b22",
    beltNavy: "#0d1b2a",
    wristband: "#1d3557"
  },
  kame: {
    orange: "#ff6b00",
    yellow: "#fed700",
    crestWhite: "#ffffff",
    crestBlack: "#121417"
  },
  kai: {
    black: "#111111",
    white: "#f8f9fa",
    redRing: "#d90429"
  },
  piccolo: {
    skinGreen: "#40916c",
    skinShade: "#2d6a4f",
    musclePink: "#f72585",
    giPurple: "#5a189a",
    capeWhite: "#f8f9fa"
  },
  capsule: {
    cyan: "#00b4d8",
    lightCyan: "#90e0ef",
    deepBlue: "#0077b6",
    hullWhite: "#ffffff",
    metalGray: "#6c757d"
  },
  redRibbon: {
    scarletRed: "#d90429",
    ribbonDark: "#9d0208",
    letterWhite: "#ffffff",
    blackAccent: "#121417"
  },
  majin: {
    ink: "#121417",
    darkViolet: "#3a0ca3",
    auraPink: "#f72585"
  },
  dragonBall: {
    amberLight: SPHERE_DEGRADE[0][1],
    amberMid: SPHERE_DEGRADE[3][1],
    amberDeep: SPHERE_DEGRADE[SPHERE_DEGRADE.length - 1][1],
    starRed: SPHERE_ROUGE_ETOILE,
    inkRing: SPHERE_ENCRE
  },
  senzu: { ...SENZU_COULEURS },
  potara: { ...POTARA_COULEURS },
  radar: {
    bodyGreen: "#2ec4b6",
    screenDark: "#0b2528",
    gridGreen: "#00f5d4",
    blipRed: "#ff0054",
    blipYellow: "#fee440",
    buttonSilver: "#e0e1dd"
  },
  scouter: {
    hudGreen: "#00ff66",
    hudRed: "#ff0033",
    hudBlue: "#00e5ff",
    lensGreen: "rgba(0, 255, 102, 0.18)",
    lensRed: "rgba(255, 0, 51, 0.18)",
    lensBlue: "rgba(0, 229, 255, 0.18)"
  },
  superSaiyan: {
    auraGold: "#ffd700",
    auraAmber: "#ff9e00",
    coreWhite: "#ffffff",
    lightningBlue: "#00f0ff"
  },
  shenron: {
    scaleEmerald: "#2d6a4f",
    bellyGold: "#ffb703",
    hornBrown: "#6f4e37",
    eyeCrimson: "#e63946"
  },
  print: {
    ink: "#121417",
    paper: "#f7f4ea",
    halftoneDot: "rgba(18, 20, 23, 0.14)"
  }
};
// packages/ui/src/toriyama-svg/emblems.ts
var EMBLEMS = {
  kame: {
    id: "kame",
    kanji: "\u9F9C",
    viewBox: "0 0 100 100",
    bgCircleColor: "#ff6b00",
    innerCircleColor: "#ffffff",
    inkColor: "#121417",
    paths: [
      { d: "M 50 4 A 46 46 0 1 1 49.9 4 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 50 8 A 42 42 0 1 1 49.9 8 Z", fill: "#ffffff" },
      { d: "M 28 26 L 72 26", stroke: "#121417", strokeWidth: 5 },
      { d: "M 42 26 L 28 40", stroke: "#121417", strokeWidth: 5 },
      { d: "M 28 40 L 72 40 L 72 68 L 28 68 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 28 54 L 72 54", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 50 40 L 50 68", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 32 78 L 42 78", stroke: "#121417", strokeWidth: 5 },
      { d: "M 58 78 L 68 78", stroke: "#121417", strokeWidth: 5 },
      { d: "M 50 68 L 50 82", stroke: "#121417", strokeWidth: 5 }
    ]
  },
  go: {
    id: "go",
    kanji: "\u609F",
    viewBox: "0 0 100 100",
    bgCircleColor: "#f85b1a",
    innerCircleColor: "#ffffff",
    inkColor: "#121417",
    paths: [
      { d: "M 50 4 A 46 46 0 1 1 49.9 4 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 50 8 A 42 42 0 1 1 49.9 8 Z", fill: "#ffffff" },
      { d: "M 32 24 L 32 76", stroke: "#121417", strokeWidth: 5 },
      { d: "M 22 36 L 29 44", stroke: "#121417", strokeWidth: 5 },
      { d: "M 35 48 L 42 40", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 48 26 L 80 26", stroke: "#121417", strokeWidth: 5 },
      { d: "M 62 26 L 54 44", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 46 44 L 82 44", stroke: "#121417", strokeWidth: 5 },
      { d: "M 74 28 L 74 44", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 50 54 L 78 54 L 78 76 L 50 76 Z", fill: "none", stroke: "#121417", strokeWidth: 5 }
    ]
  },
  kai: {
    id: "kai",
    kanji: "\u754C",
    viewBox: "0 0 100 100",
    bgCircleColor: "#d90429",
    innerCircleColor: "#111111",
    inkColor: "#f8f9fa",
    paths: [
      { d: "M 50 4 A 46 46 0 1 1 49.9 4 Z", fill: "none", stroke: "#d90429", strokeWidth: 5 },
      { d: "M 50 8 A 42 42 0 1 1 49.9 8 Z", fill: "#111111" },
      { d: "M 30 22 L 70 22 L 70 48 L 30 48 Z", fill: "none", stroke: "#f8f9fa", strokeWidth: 5 },
      { d: "M 50 22 L 50 48", stroke: "#f8f9fa", strokeWidth: 4.5 },
      { d: "M 30 35 L 70 35", stroke: "#f8f9fa", strokeWidth: 4.5 },
      { d: "M 50 52 L 28 72", stroke: "#f8f9fa", strokeWidth: 5 },
      { d: "M 50 52 L 72 72", stroke: "#f8f9fa", strokeWidth: 5 },
      { d: "M 36 68 L 36 82", stroke: "#f8f9fa", strokeWidth: 4.5 },
      { d: "M 64 68 L 64 82", stroke: "#f8f9fa", strokeWidth: 4.5 }
    ]
  },
  demon: {
    id: "demon",
    kanji: "\u9B54",
    viewBox: "0 0 100 100",
    bgCircleColor: "#5a189a",
    innerCircleColor: "#ffffff",
    inkColor: "#121417",
    paths: [
      { d: "M 50 4 A 46 46 0 1 1 49.9 4 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 50 8 A 42 42 0 1 1 49.9 8 Z", fill: "#ffffff" },
      { d: "M 50 18 L 50 24", stroke: "#121417", strokeWidth: 5 },
      { d: "M 24 25 L 76 25", stroke: "#121417", strokeWidth: 5 },
      { d: "M 28 25 L 28 52", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 34 33 L 48 33", stroke: "#121417", strokeWidth: 3.5 },
      { d: "M 41 28 L 41 46", stroke: "#121417", strokeWidth: 3.5 },
      { d: "M 54 33 L 68 33", stroke: "#121417", strokeWidth: 3.5 },
      { d: "M 61 28 L 61 46", stroke: "#121417", strokeWidth: 3.5 },
      { d: "M 34 54 L 66 54 L 66 68 L 34 68 Z", fill: "none", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 48 68 L 48 82 L 68 82 L 72 74", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 36 74 L 28 82", stroke: "#121417", strokeWidth: 4.5 }
    ]
  },
  capsuleCorp: {
    id: "capsuleCorp",
    viewBox: "0 0 100 100",
    bgCircleColor: "#00b4d8",
    innerCircleColor: "#ffffff",
    inkColor: "#121417",
    paths: [
      { d: "M 50 4 A 46 46 0 1 1 49.9 4 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 50 8 A 42 42 0 1 1 49.9 8 Z", fill: "#ffffff" },
      {
        d: "M 70 26 A 32 32 0 1 0 70 74 L 62 74 A 24 24 0 1 1 62 26 Z",
        fill: "#121417"
      },
      {
        d: "M 60 38 A 18 18 0 1 0 60 62 L 54 62 A 12 12 0 1 1 54 38 Z",
        fill: "#00b4d8"
      }
    ]
  },
  redRibbon: {
    id: "redRibbon",
    viewBox: "0 0 100 100",
    bgCircleColor: "#d90429",
    inkColor: "#121417",
    paths: [
      {
        d: "M 10 24 L 90 24 L 90 76 L 10 76 Z",
        fill: "#d90429",
        stroke: "#121417",
        strokeWidth: 4
      },
      {
        d: "M 22 34 L 38 34 C 44 34 46 38 46 43 C 46 48 43 51 38 51 L 30 51 L 30 66 L 22 66 Z M 30 40 L 30 45 L 37 45 C 39 45 40 44 40 42.5 C 40 41 39 40 37 40 Z",
        fill: "#ffffff"
      },
      { d: "M 36 50 L 46 66 L 38 66 L 30 52 Z", fill: "#ffffff" },
      {
        d: "M 54 34 L 70 34 C 76 34 78 38 78 43 C 78 48 75 51 70 51 L 62 51 L 62 66 L 54 66 Z M 62 40 L 62 45 L 69 45 C 71 45 72 44 72 42.5 C 72 41 71 40 69 40 Z",
        fill: "#ffffff"
      },
      { d: "M 68 50 L 78 66 L 70 66 L 62 52 Z", fill: "#ffffff" }
    ]
  },
  majin: {
    id: "majin",
    viewBox: "0 0 100 100",
    inkColor: "#121417",
    paths: [
      {
        d: "M 14 28 C 22 28 26 36 34 58 C 40 44 46 34 50 34 C 54 34 60 44 66 58 C 74 36 78 28 86 28 C 90 28 92 32 90 38 C 84 62 76 80 68 80 C 60 80 54 68 50 56 C 46 68 40 80 32 80 C 24 80 16 62 10 38 C 8 32 10 28 14 28 Z",
        fill: "#121417"
      }
    ]
  },
  tenkaichi: {
    id: "tenkaichi",
    kanji: "\u6B66",
    viewBox: "0 0 100 100",
    bgCircleColor: "#fed700",
    innerCircleColor: "#ffffff",
    inkColor: "#121417",
    paths: [
      { d: "M 50 4 A 46 46 0 1 1 49.9 4 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 50 8 A 42 42 0 1 1 49.9 8 Z", fill: "#ffffff" },
      { d: "M 24 32 L 68 32", stroke: "#121417", strokeWidth: 5 },
      { d: "M 44 20 L 44 48", stroke: "#121417", strokeWidth: 5 },
      { d: "M 26 48 L 76 48", stroke: "#121417", strokeWidth: 5 },
      { d: "M 32 48 L 32 78 L 48 78", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 58 20 L 72 82 L 80 78", fill: "none", stroke: "#121417", strokeWidth: 5.5 },
      { d: "M 66 48 L 52 74", stroke: "#121417", strokeWidth: 4.5 },
      { d: "M 68 28 L 74 34", stroke: "#121417", strokeWidth: 4.5 }
    ]
  },
  vegetaRoyal: {
    id: "vegetaRoyal",
    viewBox: "0 0 100 100",
    bgCircleColor: "#1b365d",
    inkColor: "#ffd700",
    paths: [
      {
        d: "M 50 10 C 66 22 84 20 84 46 C 84 68 64 84 50 92 C 36 84 16 68 16 46 C 16 20 34 22 50 10 Z",
        fill: "none",
        stroke: "#ffd700",
        strokeWidth: 5
      },
      {
        d: "M 50 24 L 50 68",
        stroke: "#ffd700",
        strokeWidth: 5
      },
      {
        d: "M 36 34 C 40 44 42 54 50 62 C 58 54 60 44 64 34",
        fill: "none",
        stroke: "#ffd700",
        strokeWidth: 4.5
      },
      {
        d: "M 50 74 A 4 4 0 1 1 49.9 74 Z",
        fill: "#ffd700"
      }
    ]
  }
};
// packages/ui/src/toriyama-svg/kinto-un.ts
var KINTO_UN_COULEURS = {
  lumiere: "#FCF03A",
  ombre: "#E4BE05",
  encre: "#1A1A1A",
  pastille: "#0a0a0a"
};
var rayonLobe = (corde, h) => corde * corde / (8 * h) + h / 2;
function volutes(contour, fleches, creux, facteur = 0.45) {
  const n = contour.length;
  const cg = [
    contour.reduce((s, p) => s + p[0], 0) / n,
    contour.reduce((s, p) => s + p[1], 0) / n
  ];
  return creux.map((i, k) => {
    const p = contour[i];
    const prev = contour[(i - 1 + n) % n];
    const next = contour[(i + 1) % n];
    const rA = rayonLobe(Math.hypot(p[0] - prev[0], p[1] - prev[1]), fleches[(i - 1 + n) % n]);
    const rB = rayonLobe(Math.hypot(next[0] - p[0], next[1] - p[1]), fleches[i]);
    return volute(p, cg, (rA + rB) / 2 * facteur, 1.2, k % 2 === 0 ? 1 : -1);
  });
}
var Y = (y) => y * 1.27 - 90;
var CONTOUR = [
  [84, 388],
  [162, 282],
  [292, 206],
  [452, 166],
  [628, 152],
  [790, 186],
  [930, 244],
  [1040, 296],
  [1112, 338],
  [1132, 392],
  [1064, 432],
  [980, 466],
  [900, 496],
  [772, 526],
  [630, 542],
  [486, 540],
  [352, 514],
  [216, 464]
].map(([x, y]) => [x, Y(y)]);
var FLECHES = [54, 66, 74, 66, 56, 50, 40, 30, 22, 20, 24, 30, 46, 52, 52, 52, 50, 52];
var ECLAIRE = CONTOUR.map(([x, y]) => [x - 12 + x * 0.006, y - 168 + 96 * (x / 1200)]);
var INTERIEURS = [
  [[196, Y(436)], [352, Y(356)], 58],
  [[470, Y(402)], [650, Y(384)], 66],
  [[762, Y(424)], [906, Y(392)], 50],
  [[556, Y(272)], [704, Y(262)], 44]
];
var interieurs = (lobes, rayon) => lobes.flatMap(([a, b, h], k) => [
  arcs([a, b], [h], false),
  volute(b, a, rayon, 1.1, k % 2 ? 1 : -1)
]);
var KINTO_UN_ILLUSTRATION = {
  largeur: 1200,
  hauteur: 676,
  silhouette: arcs(CONTOUR, FLECHES),
  lumiere: arcs(ECLAIRE, FLECHES),
  volutes: [
    ...volutes(CONTOUR, FLECHES, [1, 2, 3, 4, 5, 6, 7, 13, 15, 17], 0.55),
    volute(CONTOUR[9], [980, Y(380)], 26, 1.1, -1)
  ],
  interieurs: interieurs(INTERIEURS, 30),
  traits: { encre: 9, volute: 7 }
};
var CONTOUR_ICONE = [
  [60, 302],
  [118, 194],
  [204, 128],
  [318, 128],
  [402, 194],
  [454, 302],
  [372, 392],
  [256, 404],
  [140, 392]
];
var FLECHES_ICONE = [62, 64, 74, 64, 62, 42, 36, 36, 42];
var ECLAIRE_ICONE = CONTOUR_ICONE.map(([x, y]) => [x - 6, y - 94]);
var KINTO_UN_ICONE = {
  largeur: 512,
  hauteur: 512,
  silhouette: arcs(CONTOUR_ICONE, FLECHES_ICONE),
  lumiere: arcs(ECLAIRE_ICONE, FLECHES_ICONE),
  volutes: volutes(CONTOUR_ICONE, FLECHES_ICONE, [1, 2, 3, 4, 7], 0.5),
  interieurs: [],
  traits: { encre: 12, volute: 9 }
};
function lobesIcone() {
  const n = CONTOUR_ICONE.length;
  const cx = CONTOUR_ICONE.reduce((s, p) => s + p[0], 0) / n;
  const cy = CONTOUR_ICONE.reduce((s, p) => s + p[1], 0) / n;
  return CONTOUR_ICONE.map((a, i) => {
    const b = CONTOUR_ICONE[(i + 1) % n];
    const h = FLECHES_ICONE[i];
    const corde = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const r = rayonLobe(corde, h);
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    let nx = -(b[1] - a[1]) / corde;
    let ny = (b[0] - a[0]) / corde;
    if (nx * (mx - cx) + ny * (my - cy) < 0)
      [nx, ny] = [-nx, -ny];
    const ox = mx + nx * (h - r);
    const oy = my + ny * (h - r);
    return { x: (ox - 256) / 256, y: (256 - oy) / 256, r: r / 256 };
  });
}
function corpsNuage(n, prefixe = "kt", avecVolutes = true) {
  const c = KINTO_UN_COULEURS;
  const volutesSvg = avecVolutes ? `<g fill="none" stroke="${c.encre}" stroke-width="${n.traits.volute}" stroke-linecap="round" stroke-linejoin="round">
${[...n.interieurs, ...n.volutes].map((d) => `<path d="${d}"/>`).join(`
`)}
</g>
` : "";
  return `<defs><clipPath id="${prefixe}-clip"><path d="${n.silhouette}"/></clipPath></defs>
<path d="${n.silhouette}" fill="${c.ombre}"/>
<g clip-path="url(#${prefixe}-clip)">
<path d="${n.lumiere}" fill="${c.lumiere}"/>
${volutesSvg}</g>
<path d="${n.silhouette}" fill="none" stroke="${c.encre}" stroke-width="${n.traits.encre}" stroke-linejoin="round"/>`;
}
var DESC = "Le Kinto-Un, nuage magique de Son Goku : lobes jaune citron finis en volutes, ombre dor\xE9e sur la face inf\xE9rieure, trait d'encre.";
function svgIllustration3() {
  const n = KINTO_UN_ILLUSTRATION;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n.largeur} ${n.hauteur}" role="img" aria-labelledby="kt-t">
<title id="kt-t">Kinto-Un</title>
<desc>${DESC}</desc>
${corpsNuage(n, "kt")}
</svg>
`;
}
function corpsIcone2({
  pastille = KINTO_UN_COULEURS.pastille,
  coins = 0.22,
  echelle = 1,
  volutes: avecVolutes = true,
  prefix = "kti"
} = {}) {
  const n = KINTO_UN_ICONE;
  const c = n.largeur / 2;
  const fond = pastille === null ? "" : `<rect width="${n.largeur}" height="${n.hauteur}" rx="${roundTo(n.largeur * coins)}" fill="${pastille}"/>
`;
  const transform = echelle === 1 ? "" : ` transform="translate(${c} ${c}) scale(${echelle}) translate(${-c} ${-c})"`;
  return `${fond}<g${transform}>
${corpsNuage(n, prefix, avecVolutes)}
</g>`;
}
function svgIcone3(options = {}) {
  const n = KINTO_UN_ICONE;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n.largeur} ${n.hauteur}" role="img" aria-labelledby="kti-t">
<title id="kti-t">Kinto-Un</title>
<desc>${DESC}</desc>
${corpsIcone2(options)}
</svg>
`;
}
function svgMonochrome() {
  const n = KINTO_UN_ICONE;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n.largeur} ${n.hauteur}">
<path d="${n.silhouette}" fill="#000"/>
</svg>
`;
}
// packages/ui/src/toriyama-svg/gohan-ultime.ts
var GOHAN_ULTIME_MESURES = {
  ratio: 193 / 161,
  creuxBas: [0.5, 13.5, 26.6, 36.7, 46.4, 50.8, 57.7],
  traitSurLargeur: 0.009,
  contour: [
    [0.254, 1.13],
    [0, 0.674],
    [0.047, 0.565],
    [0.138, 0.27],
    [0.187, 0.41],
    [0.239, 0.048],
    [0.42, 0.304],
    [0.435, 0.004],
    [0.567, 0.265],
    [0.609, 0],
    [0.896, 0.39],
    [0.969, 0.172],
    [0.995, 0.634],
    [0.94, 1],
    [0.874, 1.211],
    [0.81, 1.04],
    [0.66, 0.99],
    [0.47, 0.9],
    [0.352, 0.851],
    [0.3, 0.95]
  ],
  fleches: [
    0.004,
    0.004,
    0.004,
    0.003,
    0.003,
    0.003,
    0.003,
    0.003,
    0.003,
    0.012,
    0.003,
    0.004,
    0.014,
    0.006,
    0.004,
    -0.004,
    -0.012,
    -0.01,
    -0.006,
    0.006
  ],
  shuchusen: { traits: 96, centreLibre: 0.22 },
  aura: { pointes: 23, amplitude: 0.18 }
};
var GOHAN_ULTIME_COULEURS = {
  gi: "#fc9d18",
  giOmbre: "#ba5f1e",
  bleu: "#2150ac",
  peau: "#fed7b4",
  encre: "var(--color-encre, #131b08)",
  papier: "var(--color-os, #efe9d8)"
};
var GOHAN_ULTIME_COULEURS_BRUTES = {
  ...GOHAN_ULTIME_COULEURS,
  encre: "#131b08",
  papier: "#efe9d8"
};
function cheminChevelure(x, y, L) {
  const m = GOHAN_ULTIME_MESURES;
  const H = L / m.ratio;
  const pts = m.contour.map(([u, v]) => [x + u * L, y + v * H]);
  return arcs(pts, m.fleches.map((f) => f * L));
}
function svgChevelure(L = 480, marge = 16, couleurs = GOHAN_ULTIME_COULEURS) {
  const H = L / GOHAN_ULTIME_MESURES.ratio * 1.22;
  const vw = Math.round(L + 2 * marge);
  const vh = Math.round(H + 2 * marge);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" role="img" aria-label="Son Gohan"><path d="${cheminChevelure(marge, marge, L)}" fill="${couleurs.encre}"/></svg>
`;
}
function cheminAura(cx, cy, r) {
  const { pointes, amplitude } = GOHAN_ULTIME_MESURES.aura;
  const pts = [];
  for (let i = 0;i < pointes * 2; i++) {
    const t = i / (pointes * 2) * Math.PI * 2 - Math.PI / 2;
    const haut = Math.max(0, -Math.sin(t));
    const k = i % 2 === 0 ? 1 + amplitude * (1 + 1.6 * haut) + i * 7 % 5 * 0.012 : 1 - amplitude * 0.35;
    pts.push([cx + Math.cos(t) * r * k * 0.72, cy + Math.sin(t) * r * k]);
  }
  return arcs(pts, pts.map(() => r * 0.006));
}
function cheminShuchusen(cx, cy, rInt, rExt) {
  const { traits } = GOHAN_ULTIME_MESURES.shuchusen;
  return radialSpeedlines(cx, cy, rInt, rExt, traits).map((l, i) => {
    const [, x1, y1, x2, y2] = l.match(/M (\S+) (\S+) L (\S+) (\S+)/).map(Number);
    const a = Math.atan2(y2 - y1, x2 - x1);
    const e = rExt * (0.004 + i * 11 % 4 * 0.002);
    const [nx, ny] = [-Math.sin(a) * e, Math.cos(a) * e];
    return `M${roundTo(x1)} ${roundTo(y1)}L${roundTo(x2 + nx)} ${roundTo(y2 + ny)}L${roundTo(x2 - nx)} ${roundTo(y2 - ny)}Z`;
  }).join("");
}
function svgEmbleme(cote = 512, couleurs = GOHAN_ULTIME_COULEURS) {
  const c = cote / 2;
  const trait = roundTo(cote * 0.016, 2);
  const rDisque = c - trait;
  const rMedaillon = cote * 0.22;
  const L = cote * 0.5;
  const H = L / GOHAN_ULTIME_MESURES.ratio;
  const x = c - L / 2;
  const y = c + rMedaillon * 0.35 - H;
  const ombre = roundTo(cote * 0.03, 1);
  const aura = cheminAura(c, c + cote * 0.03, cote * 0.36);
  const chevelure = cheminChevelure(x, y, L);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cote} ${cote}" width="${cote}" height="${cote}" role="img" aria-label="Son Gohan">
<defs><clipPath id="gohan-ultime-disque"><circle cx="${c}" cy="${c}" r="${rDisque}"/></clipPath></defs>
<circle cx="${c}" cy="${c}" r="${rDisque}" fill="${couleurs.bleu}"/>
<g clip-path="url(#gohan-ultime-disque)">
<path d="${cheminShuchusen(c, c, cote * 0.36, cote * 0.75)}" fill="${couleurs.papier}"/>
<path d="${aura}" fill="${couleurs.papier}" stroke="${couleurs.encre}" stroke-width="${trait}" stroke-linejoin="round"/>
</g>
<circle cx="${c + ombre}" cy="${c + ombre}" r="${rMedaillon}" fill="${couleurs.encre}"/>
<circle cx="${c}" cy="${c}" r="${rMedaillon}" fill="${couleurs.gi}" stroke="${couleurs.encre}" stroke-width="${trait}"/>
<circle cx="${c}" cy="${c}" r="${rMedaillon - trait * 1.8}" fill="${couleurs.peau}" stroke="${couleurs.encre}" stroke-width="${trait * 0.6}"/>
<path d="${chevelure}" fill="${couleurs.giOmbre}" transform="translate(${ombre} ${ombre})"/>
<path d="${chevelure}" fill="${couleurs.encre}"/>
<circle cx="${c}" cy="${c}" r="${rDisque}" fill="none" stroke="${couleurs.encre}" stroke-width="${trait * 2}"/>
</svg>
`;
}
function svgCalqueBanniere(largeur, hauteur, cx, cy, couleurs = GOHAN_ULTIME_COULEURS) {
  const r = hauteur * 0.62;
  const trait = roundTo(hauteur * 0.006, 2);
  const ombre = roundTo(hauteur * 0.012, 1);
  const aura = cheminAura(cx, cy, r);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}" height="${hauteur}" aria-hidden="true">
<path d="${cheminShuchusen(cx, cy, r * GOHAN_ULTIME_MESURES.shuchusen.centreLibre * 4, Math.hypot(largeur, hauteur))}" fill="${couleurs.papier}"/>
<path d="${aura}" fill="${couleurs.encre}" transform="translate(${ombre} ${ombre})"/>
<path d="${aura}" fill="${couleurs.papier}" stroke="${couleurs.encre}" stroke-width="${trait}" stroke-linejoin="round"/>
</svg>
`;
}
// packages/ui/src/toriyama-svg/couverture.ts
var CADRE_CASE = {
  lisere: 0.0177,
  trait: 0.0037,
  rayon: 0,
  jaune: "var(--color-logo-jaune)",
  encre: "var(--color-encre)"
};
function anneauxCadre(largeur) {
  const trait = Math.max(1.5, roundTo(largeur * CADRE_CASE.trait));
  const lisere = Math.min(14, Math.max(3, roundTo(largeur * CADRE_CASE.lisere)));
  return { trait, lisere, rayon: CADRE_CASE.rayon, total: roundTo(2 * trait + lisere) };
}
function ombreCadre(a) {
  const t1 = a.trait;
  const t2 = roundTo(t1 + a.lisere);
  const t3 = roundTo(t2 + a.trait);
  return [
    `0 0 0 ${t1}px ${CADRE_CASE.encre}`,
    `0 0 0 ${t2}px ${CADRE_CASE.jaune}`,
    `0 0 0 ${t3}px ${CADRE_CASE.encre}`
  ].join(", ");
}
var NUAGE_MESURES = {
  corde: 46,
  fleche: 22,
  spiraleSurCorde: 0.7,
  traitSurCorde: 0.09,
  tours: 1.25,
  fond: "#CFCFE7",
  trait: "#4141A1",
  ciel: "#3760B2"
};
function bancNuage({
  creuxX = [-16, 30, 74, 108, 164, 224],
  fleches = [22, 21, 16, 27, 29],
  largeur = 240,
  base = 128,
  creux = 78
} = {}) {
  const xs = [...creuxX, creuxX[1] + largeur];
  const f = [...fleches, fleches[0]];
  const sommets = xs.map((x) => [x, creux]);
  const contour = arcs(sommets, f, false);
  const premier = xs[0];
  const dernier = xs[xs.length - 1];
  const silhouette = `${contour}L${roundTo(dernier)} ${base}L${roundTo(premier)} ${base}Z`;
  const volutes = [];
  for (let i = 0;i < sommets.length; i++) {
    const p = sommets[i];
    const g = i > 0 ? xs[i] - xs[i - 1] : xs[1] - xs[0];
    const d = i < xs.length - 1 ? xs[i + 1] - xs[i] : g;
    const r = (g + d) / 2 * NUAGE_MESURES.spiraleSurCorde / 2;
    volutes.push(volute(p, [p[0], base], r, NUAGE_MESURES.tours, i % 2 === 0 ? 1 : -1));
  }
  const trait = roundTo(NUAGE_MESURES.corde * NUAGE_MESURES.traitSurCorde);
  for (let i = 0;i < f.length; i++) {
    const corde = xs[i + 1] - xs[i];
    const r = corde * NUAGE_MESURES.spiraleSurCorde * 0.62 / 2;
    if (r < trait * 2.5)
      continue;
    const cx = (xs[i] + xs[i + 1]) / 2;
    const cy = creux + (base - creux) * 0.34;
    volutes.push(volute([cx, cy], [cx, base], r, NUAGE_MESURES.tours, i % 2 ? 1 : -1));
  }
  return { largeur, hauteur: base, silhouette, contour, volutes, trait };
}
var BANC_NUAGE = bancNuage();
function corpsBancNuage(n = BANC_NUAGE, fond = NUAGE_MESURES.fond, trait = NUAGE_MESURES.trait) {
  return `<path d="${n.silhouette}" fill="${fond}"/>
<g fill="none" stroke="${trait}" stroke-width="${n.trait}" stroke-linecap="round" stroke-linejoin="round">
<path d="${n.contour}"/>
${n.volutes.map((d) => `<path d="${d}"/>`).join(`
`)}
</g>`;
}
function svgBancNuage(n = BANC_NUAGE) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n.largeur} ${n.hauteur}" width="${n.largeur}" height="${n.hauteur}" role="img" aria-labelledby="bn-t">
<title id="bn-t">Banc de nuages</title>
<desc>Volutes de fond de case : lobes bomb\xE9s finis en spirales rentrantes, relev\xE9s sur la couverture du tome.</desc>
<defs><clipPath id="bn-c"><rect width="${n.largeur}" height="${n.hauteur}"/></clipPath></defs>
<g clip-path="url(#bn-c)">
${corpsBancNuage(n)}
</g>
</svg>
`;
}
var PASTILLE = {
  diametre: 113,
  cerne: 0.0575,
  chiffre: 0.496,
  degradeMesure: [
    [0.05, "#FCF5AA"],
    [0.27, "#FEF01D"],
    [0.48, "#FBB502"],
    [0.69, "#F17102"],
    [0.8, "#ED5102"]
  ],
  degradeJetons: [
    [0.05, "color-mix(in srgb, var(--color-logo-jaune) 78%, var(--color-os))"],
    [0.27, "var(--color-logo-jaune)"],
    [0.48, "var(--color-gi-clair)"],
    [0.8, "var(--color-gi-ombre)"]
  ]
};
function anneauPastille(diametre = PASTILLE.diametre) {
  const cerne = roundTo(diametre * PASTILLE.cerne);
  return { centre: diametre / 2, cerne, rayon: roundTo(diametre / 2 - cerne / 2) };
}
var ETOILE_INTERIEUR = 0.45;
function etoilePath(cx, cy, R, interieur = ETOILE_INTERIEUR, branches = 5) {
  const pts = [];
  for (let i = 0;i < branches * 2; i++) {
    const rayon = i % 2 === 0 ? R : R * interieur;
    const a = -Math.PI / 2 + i * Math.PI / branches;
    pts.push(`${roundTo(cx + rayon * Math.cos(a))} ${roundTo(cy + rayon * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
}
function etoileViewBox(R = 50) {
  const cx = R;
  const cy = R;
  const demiLargeur = R * Math.sin(2 * Math.PI / 5);
  const bas = R * Math.cos(Math.PI / 5);
  return {
    viewBox: `${roundTo(cx - demiLargeur)} 0 ${roundTo(2 * demiLargeur)} ${roundTo(R + bas)}`,
    cx,
    cy
  };
}
// packages/ui/src/toriyama-svg/model3d.ts
var DRAGON_BALL_PARAM_LEN = 31;
var KINTO_UN_PARAM_LEN = 66;
var rgb = (hex) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};
function dragonBallParams(stars) {
  const scale = SPHERE_BOITE / SPHERE_R_INT;
  const positions = SPHERE_ETOILES[stars].flatMap(([x, y]) => [x * scale, -y * scale]);
  const p = [
    SPHERE_CERNE / SPHERE_R_EXT,
    SPHERE_R_ETOILE[stars],
    SPHERE_ETOILES[stars].length,
    (SPHERE_FOYER.x - SPHERE_R_EXT) / SPHERE_R_INT,
    -(SPHERE_FOYER.y - SPHERE_R_EXT) / SPHERE_R_INT,
    ...rgb(SPHERE_DEGRADE[0][1]),
    ...rgb(SPHERE_DEGRADE[5][1]),
    ...rgb(SPHERE_DEGRADE.at(-1)[1]),
    ...rgb(SPHERE_ROUGE_ETOILE),
    ...positions
  ];
  while (p.length < DRAGON_BALL_PARAM_LEN)
    p.push(0);
  return Float32Array.from(p);
}
function kintoUnParams() {
  const lobes = lobesIcone();
  const xs = lobes.map((l) => l.x);
  const ys = lobes.map((l) => l.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const rx = (Math.max(...xs) - Math.min(...xs)) / 2;
  const ry = (Math.max(...ys) - Math.min(...ys)) / 2;
  const p = [
    12 / 256,
    lobes.length,
    0.035,
    cx,
    cy,
    rx,
    ry,
    Math.min(rx, ry) * 0.55,
    0.12,
    ...rgb(KINTO_UN_COULEURS.lumiere),
    ...rgb(KINTO_UN_COULEURS.ombre),
    ...rgb(KINTO_UN_COULEURS.encre),
    ...lobes.flatMap((l) => [l.x, l.y, l.r])
  ];
  while (p.length < KINTO_UN_PARAM_LEN)
    p.push(0);
  return Float32Array.from(p);
}
function modelParams(model, stars = 4) {
  return model === "dragon-ball" ? dragonBallParams(stars) : kintoUnParams();
}
// packages/ui/src/toriyama-svg/icons.ts
var STAR_CENTERS = {
  1: [[12, 12]],
  2: [
    [9.2, 12],
    [14.8, 12]
  ],
  3: [
    [12, 8.8],
    [9.2, 14],
    [14.8, 14]
  ],
  4: [
    [9.3, 9.3],
    [14.7, 9.3],
    [9.3, 14.7],
    [14.7, 14.7]
  ],
  5: [
    [12, 8.2],
    [8.5, 11],
    [15.5, 11],
    [9.6, 15.2],
    [14.4, 15.2]
  ],
  6: [
    [12, 12],
    [12, 7.6],
    [15.8, 9.8],
    [15.8, 14.2],
    [12, 16.4],
    [8.2, 14.2]
  ],
  7: [
    [12, 12],
    [12, 7.6],
    [15.8, 9.8],
    [15.8, 14.2],
    [12, 16.4],
    [8.2, 14.2],
    [8.2, 9.8]
  ]
};
function starDiamond(cx, cy, r = 1.25) {
  const x = (v) => Number(v.toFixed(2));
  return `M${x(cx)} ${x(cy - r)}L${x(cx + r * 0.72)} ${x(cy)}L${x(cx)} ${x(cy + r)}L${x(cx - r * 0.72)} ${x(cy)}Z`;
}
function makeDragonBallIcon(stars, ja) {
  const centers = STAR_CENTERS[stars];
  const starPaths = centers.map(([cx, cy]) => starDiamond(cx, cy, stars >= 6 ? 1 : 1.2));
  return {
    id: `dragon-ball-${stars}`,
    label: `Dragon Ball ${stars} ${stars === 1 ? "\xE9toile" : "\xE9toiles"}`,
    labelJa: ja,
    category: "relics",
    volume: 1,
    chapter: 1,
    tags: ["dragon-ball", "relic", `${stars}-stars`, "shinchuu", "tome-1"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M7.4 7.6a6.4 6.4 0 0 1 3.2-2.1",
      ...starPaths
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"]
  };
}
var TORIYAMA_ICON_SET = [
  makeDragonBallIcon(1, "\u4E00\u661F\u7403"),
  makeDragonBallIcon(2, "\u4E8C\u661F\u7403"),
  makeDragonBallIcon(3, "\u4E09\u661F\u7403"),
  makeDragonBallIcon(4, "\u56DB\u661F\u7403"),
  makeDragonBallIcon(5, "\u4E94\u661F\u7403"),
  makeDragonBallIcon(6, "\u516D\u661F\u7403"),
  makeDragonBallIcon(7, "\u4E03\u661F\u7403"),
  {
    id: "dragon-radar",
    label: "Dragon Radar",
    labelJa: "\u30C9\u30E9\u30B4\u30F3\u30EC\u30FC\u30C0\u30FC",
    category: "relics",
    volume: 1,
    chapter: 1,
    tags: ["radar", "bulma", "tracker", "capsule-corp", "tome-1"],
    paths: [
      "M10 3.25h4v2h-4z",
      "M12 5.25a8.25 8.25 0 1 0 0 16.5a8.25 8.25 0 1 0 0-16.5Z",
      "M6.5 13.5h11M12 8v11",
      "M12 13.5l-1.4 2.2h2.8z",
      "M15.2 10.4h.01M8.8 11.2h.01"
    ],
    accentPaths: ["M12 7.25a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5Z"]
  },
  {
    id: "nyoi-bo",
    label: "Nyo\xEF-B\u014D (B\xE2ton Magique)",
    labelJa: "\u5982\u610F\u68D2",
    category: "relics",
    volume: 1,
    chapter: 1,
    tags: ["nyoi-bo", "power-pole", "baton", "goku", "tome-1"],
    paths: [
      "M5 19L19 5",
      "M3.8 17.8l2.4 2.4M17.8 3.8l2.4 2.4",
      "M7.2 16.8l-1.4-1.4M16.8 7.2l-1.4-1.4"
    ],
    accentPaths: ["M5 19L19 5"]
  },
  {
    id: "kinto-un-icon",
    label: "Kinto-Un (Nuage Magique)",
    labelJa: "\u7B4B\u6597\u96F2",
    category: "relics",
    volume: 1,
    chapter: 4,
    tags: ["kinto-un", "cloud", "nuage", "goku", "tome-1"],
    paths: [
      "M6.5 16.5h11.2a3.3 3.3 0 0 0 .4-6.56a4.8 4.8 0 0 0-9.1-1.44a3.6 3.6 0 0 0-2.5 8Z",
      "M3 14.5h2.5M2.5 17h3.2"
    ],
    accentPaths: [
      "M6.5 16.5h11.2a3.3 3.3 0 0 0 .4-6.56a4.8 4.8 0 0 0-9.1-1.44a3.6 3.6 0 0 0-2.5 8Z"
    ]
  },
  {
    id: "senzu-bean",
    label: "Haricot Senzu",
    labelJa: "\u4ED9\u8C46",
    category: "relics",
    volume: 8,
    chapter: 88,
    tags: ["senzu", "bean", "karin", "heal", "tome-8"],
    paths: [
      "M16.8 6.4c2.4 2.2 2.4 7.4-.6 10.6c-2.6 2.8-6.9 3.2-9.2 1c-2.2-2-1.8-5.7.6-7.6c1.5-1.2 1.6-2.5 3.1-3.9c1.9-1.8 4.4-1.7 6.1-.1Z",
      "M10.4 13.8c1-1.2 2.2-2.2 3.8-2.8"
    ],
    accentPaths: [
      "M16.8 6.4c2.4 2.2 2.4 7.4-.6 10.6c-2.6 2.8-6.9 3.2-9.2 1c-2.2-2-1.8-5.7.6-7.6c1.5-1.2 1.6-2.5 3.1-3.9c1.9-1.8 4.4-1.7 6.1-.1Z"
    ]
  },
  {
    id: "senzu-pouch",
    label: "Bourse \xE0 Senzu",
    labelJa: "\u4ED9\u8C46\u306E\u888B",
    category: "relics",
    volume: 14,
    chapter: 160,
    tags: ["senzu", "pouch", "bag", "yajirobe", "karin"],
    paths: [
      "M9 5l3 2l3-2l-1 3h-4l-1-3Z",
      "M9.5 8h5c2.8 2 4.5 5 4.5 8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5c0-3 1.7-6 4.5-8Z",
      "M9 9.5h6"
    ],
    accentPaths: ["M9.5 8h5c2.8 2 4.5 5 4.5 8a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5c0-3 1.7-6 4.5-8Z"]
  },
  {
    id: "potara-icon",
    label: "Boucle Potara",
    labelJa: "\u30DD\u30BF\u30E9",
    category: "relics",
    volume: 42,
    chapter: 501,
    tags: ["potara", "earring", "fusion", "kaioshin", "vegeto", "tome-42"],
    paths: [
      "M12 4a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4Z",
      "M12 8.4v2.6",
      "M12 11a4.8 4.8 0 1 0 0 9.6a4.8 4.8 0 1 0 0-9.6Z",
      "M10.2 14.3a2.2 2.2 0 0 1 1.8-1.1"
    ],
    accentPaths: ["M12 11a4.8 4.8 0 1 0 0 9.6a4.8 4.8 0 1 0 0-9.6Z"]
  },
  {
    id: "z-sword",
    label: "Z-Sword",
    labelJa: "\u30BC\u30C3\u30C8\u30BD\u30FC\u30C9",
    category: "relics",
    volume: 40,
    chapter: 472,
    tags: ["z-sword", "sword", "gohan", "kaioshin", "tome-40"],
    paths: [
      "M14.5 3.5l6 6l-9.5 9.5l-4.5-1.5l-1.5-4.5l9.5-9.5Z",
      "M7 12l5 5M4 20l3.5-3.5",
      "M13 7l4 4"
    ],
    accentPaths: ["M14.5 3.5l6 6l-9.5 9.5l-4.5-1.5l-1.5-4.5l9.5-9.5Z"]
  },
  {
    id: "mafuba-jar",
    label: "Autocuiseur Maf\u016Bba",
    labelJa: "\u9B54\u5C01\u6CE2\u306E\u96FB\u5B50\u30B8\u30E3\u30FC",
    category: "relics",
    volume: 12,
    chapter: 135,
    tags: ["mafuba", "jar", "seal", "piccolo-daimao", "mutaito", "tome-12"],
    paths: [
      "M6 9h12v9a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 18V9Z",
      "M5 9c0-2.5 3-4.5 7-4.5s7 2 7 4.5",
      "M10.5 4.5V3h3v1.5",
      "M10 12h4v5h-4z",
      "M12 13.5v2"
    ],
    accentPaths: ["M10 12h4v5h-4z"]
  },
  {
    id: "brave-sword",
    label: "\xC9p\xE9e de Trunks",
    labelJa: "\u30C8\u30E9\u30F3\u30AF\u30B9\u306E\u5263",
    category: "relics",
    volume: 28,
    chapter: 331,
    tags: ["sword", "trunks", "future-trunks", "blade", "tome-28"],
    paths: ["M19.5 4.5l-2 5.5l-7 7l-3.5-3.5l7-7l5.5-2Z", "M6.5 13.5l4 4M4 20l3.8-3.8", "M5 17l2 2"],
    accentPaths: ["M19.5 4.5l-2 5.5l-7 7l-3.5-3.5l7-7l5.5-2Z"]
  },
  {
    id: "bancho-fan",
    label: "\xC9ventail Bash\u014Dsen",
    labelJa: "\u82AD\u8549\u6247",
    category: "relics",
    volume: 2,
    chapter: 13,
    tags: ["bashosen", "fan", "kame-sennin", "gyumao", "tome-2"],
    paths: [
      "M12 20v-4",
      "M12 16c-5 0-8-3.2-8-7.5c0-2.5 2-4.5 4.5-4.5c1.5 0 2.7.7 3.5 1.8c.8-1.1 2-1.8 3.5-1.8c2.5 0 4.5 2 4.5 4.5c0 4.3-3 7.5-8 7.5Z",
      "M12 6v10M8.5 8.5l3.5 4M15.5 8.5l-3.5 4"
    ],
    accentPaths: [
      "M12 16c-5 0-8-3.2-8-7.5c0-2.5 2-4.5 4.5-4.5c1.5 0 2.7.7 3.5 1.8c.8-1.1 2-1.8 3.5-1.8c2.5 0 4.5 2 4.5 4.5c0 4.3-3 7.5-8 7.5Z"
    ]
  },
  {
    id: "scouter-lens",
    label: "Viseur Scouter",
    labelJa: "\u30B9\u30AB\u30A6\u30BF\u30FC\u30EC\u30F3\u30BA",
    category: "relics",
    volume: 17,
    chapter: 195,
    tags: ["scouter", "lens", "power-level", "hud", "tome-17"],
    paths: [
      "M4 7h12l4 5l-4 5H4V7Z",
      "M10 12a2.5 2.5 0 1 0 0 .01",
      "M10 8.5v1.2M10 14.3v1.2M6.5 12h1.2M12.3 12h1.2"
    ],
    accentPaths: ["M4 7h12l4 5l-4 5H4V7Z"]
  },
  {
    id: "hoi-poi-capsule",
    label: "Capsule Ho\xEF-Po\xEF",
    labelJa: "\u30DB\u30A4\u30DD\u30A4\u30AB\u30D7\u30BB\u30EB",
    category: "tech",
    volume: 1,
    chapter: 2,
    tags: ["capsule", "hoi-poi", "bulma", "capsule-corp", "tome-1"],
    paths: ["M8 6.5a4 4 0 0 1 8 0v11a4 4 0 0 1-8 0v-11Z", "M8 12h8", "M10.5 3.2h3", "M10.5 15.5h3"],
    accentPaths: ["M8 6.5a4 4 0 0 1 8 0V12H8V6.5Z"]
  },
  {
    id: "capsule-corp",
    label: "Capsule Corporation",
    labelJa: "\u30AB\u30D7\u30BB\u30EB\u30B3\u30FC\u30DD\u30EC\u30FC\u30B7\u30E7\u30F3",
    category: "tech",
    volume: 1,
    chapter: 2,
    tags: ["capsule-corp", "bulma", "brief", "logo", "tome-1"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M15.2 8.2a4.6 4.6 0 1 0 0 7.6",
      "M13.8 10.1a2.4 2.4 0 1 0 0 3.8"
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"]
  },
  {
    id: "scouter",
    label: "Scouter Saiyan",
    labelJa: "\u30B9\u30AB\u30A6\u30BF\u30FC",
    category: "tech",
    volume: 17,
    chapter: 195,
    tags: ["scouter", "raditz", "vegeta", "freezer", "tome-17"],
    paths: [
      "M4 9.5a2.5 2.5 0 0 1 2.5-2.5H9v10H6.5A2.5 2.5 0 0 1 4 14.5v-5Z",
      "M9 9h9.5l1.5 3l-1.5 3H9",
      "M12 12h4M14 10.5v3"
    ],
    accentPaths: ["M9 9h9.5l1.5 3l-1.5 3H9V9Z"]
  },
  {
    id: "time-machine",
    label: "Machine \xE0 remonter le temps",
    labelJa: "\u30BF\u30A4\u30E0\u30DE\u30B7\u30F3",
    category: "tech",
    volume: 28,
    chapter: 334,
    tags: ["time-machine", "trunks", "bulma", "cell", "tome-28"],
    paths: [
      "M7 11a5 5 0 0 1 10 0v2H7v-2Z",
      "M6 13h12l-1.5 4h-9L6 13Z",
      "M8.5 17l-2 3.5M15.5 17l2 3.5M12 17v3.5",
      "M12 3.5v2.5"
    ],
    accentPaths: ["M7 11a5 5 0 0 1 10 0v2H7v-2Z"]
  },
  {
    id: "gravity-chamber",
    label: "Salle de Gravit\xE9",
    labelJa: "\u91CD\u529B\u5BA4",
    category: "tech",
    volume: 22,
    chapter: 254,
    tags: ["gravity", "spaceship", "training", "goku", "vegeta", "tome-22"],
    paths: [
      "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z",
      "M3.5 12h17",
      "M12 6.5v6M9.5 10l2.5 2.5L14.5 10",
      "M8 16.5h8"
    ],
    accentPaths: ["M3.5 12a8.5 8.5 0 0 1 17 0H3.5Z"]
  },
  {
    id: "saiyan-pod",
    label: "Capsule Spatiale Saiyan",
    labelJa: "\u5B87\u5B99\u30DD\u30C3\u30C9",
    category: "tech",
    volume: 17,
    chapter: 195,
    tags: ["space-pod", "saiyan", "raditz", "vegeta", "tome-17"],
    paths: [
      "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z",
      "M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z",
      "M12 3v4M12 17v4M3 12h4M17 12h4"
    ],
    accentPaths: ["M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10Z"]
  },
  {
    id: "healing-tank",
    label: "Cuve de R\xE9g\xE9n\xE9ration",
    labelJa: "\u30E1\u30C7\u30A3\u30AB\u30EB\u30DE\u30B7\u30FC\u30F3",
    category: "tech",
    volume: 21,
    chapter: 247,
    tags: ["medical-machine", "healing", "namek", "vegeta", "goku", "tome-21"],
    paths: ["M7 4h10v3H7z", "M7 17h10v3H7z", "M8 7v10M16 7v10", "M12 10v4M10 12h4"],
    accentPaths: ["M8 7h8v10H8z"]
  },
  {
    id: "android-remote",
    label: "T\xE9l\xE9commande d'Arr\xEAt Cyborg",
    labelJa: "\u7DCA\u6025\u505C\u6B62\u30B3\u30F3\u30C8\u30ED\u30FC\u30E9\u30FC",
    category: "tech",
    volume: 31,
    chapter: 374,
    tags: ["remote", "android", "c18", "bulma", "krilin", "tome-31"],
    paths: [
      "M7 6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6Z",
      "M12 2v2",
      "M12 10a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z",
      "M10 17.5h4"
    ],
    accentPaths: ["M12 10a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z"]
  },
  {
    id: "bulma-bike",
    label: "Moto Capsule N\xB09",
    labelJa: "\u30DB\u30A4\u30DD\u30A4\u30AB\u30D7\u30BB\u30EBNo.9 \u30D0\u30A4\u30AF",
    category: "tech",
    volume: 1,
    chapter: 2,
    tags: ["bike", "motorcycle", "bulma", "capsule-9", "tome-1"],
    paths: [
      "M6 17a3 3 0 1 0 0-6a3 3 0 1 0 0 6Z",
      "M18 17a3 3 0 1 0 0-6a3 3 0 1 0 0 6Z",
      "M6 14l4.5-5h4l2.5 5",
      "M13 9l2-3h2.5",
      "M9 14h5.5"
    ],
    accentPaths: ["M10.5 9h4l1.5 3H9.5Z"]
  },
  {
    id: "jet-pack",
    label: "Jet-Pack Capsule",
    labelJa: "\u30B8\u30A7\u30C3\u30C8\u30D1\u30C3\u30AF",
    category: "tech",
    volume: 2,
    chapter: 15,
    tags: ["jetpack", "tech", "toriyama", "capsule-corp"],
    paths: [
      "M6 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z",
      "M14 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z",
      "M10 8h4M10 12h4",
      "M7 17l1 3l1-3M15 17l1 3l1-3"
    ],
    accentPaths: [
      "M6 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z",
      "M14 6a2 2 0 0 1 4 0v8a2 2 0 0 1-4 0V6Z"
    ]
  },
  {
    id: "kame-emblem",
    label: "Embl\xE8me Tortue (Kame)",
    labelJa: "\u4E80",
    category: "emblems",
    volume: 3,
    chapter: 33,
    tags: ["kame", "turtle", "roshi", "goku", "krilin", "tome-3"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M9 7.5h6M8.5 10.5h7v4.5h-7zM12 7.5v9.5M8.5 12.75h7M15.5 17h1.5"
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"]
  },
  {
    id: "kaio-emblem",
    label: "Embl\xE8me Ka\xEF\u014D",
    labelJa: "\u754C\u738B",
    category: "emblems",
    volume: 18,
    chapter: 211,
    tags: ["kaio", "king-kai", "goku", "emblem", "tome-18"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M8.5 7.5h7v3.5h-7zM12 7.5v3.5",
      "M8.5 13.5h7M12 13.5v4M9 17.5h6"
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"]
  },
  {
    id: "go-emblem",
    label: "Embl\xE8me Go (Goku)",
    labelJa: "\u609F",
    category: "emblems",
    volume: 24,
    chapter: 279,
    tags: ["go", "goku", "namek", "kanji", "tome-24"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M8 8v8M11 8h5M13.5 8v4M11 10.5h4.5",
      "M11 13.5h5v3h-5z"
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"]
  },
  {
    id: "ma-emblem",
    label: "Embl\xE8me D\xE9mon (Ma)",
    labelJa: "\u9B54",
    category: "emblems",
    volume: 12,
    chapter: 135,
    tags: ["ma", "demon", "piccolo-daimao", "emblem", "tome-12"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M8 8h8M8.5 8v8.5",
      "M10.5 11h5M11.5 10v3M14.5 10v3M10.5 15h5"
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"]
  },
  {
    id: "red-ribbon",
    label: "Arm\xE9e du Ruban Rouge (RR)",
    labelJa: "\u30EC\u30C3\u30C9\u30EA\u30DC\u30F3\u8ECD",
    category: "emblems",
    volume: 5,
    chapter: 55,
    tags: ["red-ribbon", "rr", "army", "android", "gero", "tome-5"],
    paths: [
      "M4 5h16v14H4z",
      "M6.5 15.5V8.5h2.8a1.8 1.8 0 0 1 0 3.6H6.5M9.5 12.1l1.8 3.4",
      "M13 15.5V8.5h2.8a1.8 1.8 0 0 1 0 3.6H13M16 12.1l1.8 3.4"
    ],
    accentPaths: ["M4 5h16v14H4z"]
  },
  {
    id: "majin-mark",
    label: "Marque Majin (M)",
    labelJa: "\u9B54\u4EBA\u306E\u523B\u5370",
    category: "emblems",
    volume: 38,
    chapter: 456,
    tags: ["majin", "babidi", "vegeta", "buu", "tome-38"],
    paths: ["M4.5 18L7.5 6l4.5 9l4.5-9l3 12", "M7.5 12.5l4.5 6l4.5-6"],
    accentPaths: ["M4.5 18L7.5 6l4.5 9l4.5-9l3 12Z"]
  },
  {
    id: "tenkaichi-ring",
    label: "Ar\xE8ne Tenkaichi Bud\u014Dkai",
    labelJa: "\u5929\u4E0B\u4E00\u6B66\u9053\u4F1A",
    category: "emblems",
    volume: 3,
    chapter: 34,
    tags: ["tenkaichi", "budokai", "tournament", "ring", "tome-3"],
    paths: ["M3.5 14.5L12 10l8.5 4.5L12 19l-8.5-4.5Z", "M6.5 9V5.5h11V9", "M12 5.5V3.5M9 7.5h6"],
    accentPaths: ["M3.5 14.5L12 10l8.5 4.5L12 19l-8.5-4.5Z"]
  },
  {
    id: "saiyan-crest",
    label: "Blason Royal Saiyan",
    labelJa: "\u30B5\u30A4\u30E4\u4EBA\u738B\u5BB6\u306E\u7D0B\u7AE0",
    category: "emblems",
    volume: 21,
    chapter: 247,
    tags: ["saiyan", "vegeta", "royal", "crest", "emblem"],
    paths: [
      "M12 3l6 4v6c0 4-2.8 6.8-6 8c-3.2-1.2-6-4-6-8V7l6-4Z",
      "M9 9.5l3 2.5l3-2.5M9 13.5l3 2.5l3-2.5"
    ],
    accentPaths: ["M12 3l6 4v6c0 4-2.8 6.8-6 8c-3.2-1.2-6-4-6-8V7l6-4Z"]
  },
  {
    id: "kamehameha",
    label: "Kam\xE9ham\xE9ha",
    labelJa: "\u304B\u3081\u306F\u3081\u6CE2",
    category: "techniques",
    volume: 2,
    chapter: 14,
    tags: ["kamehameha", "wave", "ki", "roshi", "goku", "tome-2"],
    paths: ["M6.5 12a3.5 3.5 0 1 0 0 .01", "M10 9.5h11M10 14.5h11M10.5 12h10.5", "M17 7l4 5l-4 5"],
    accentPaths: ["M6.5 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z"]
  },
  {
    id: "genki-dama",
    label: "Genkidama",
    labelJa: "\u5143\u6C17\u7389",
    category: "techniques",
    volume: 19,
    chapter: 227,
    tags: ["genki-dama", "spirit-bomb", "goku", "kaio", "tome-19"],
    paths: [
      "M12 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z",
      "M8.5 20.5l2-3.5M15.5 20.5l-2-3.5M12 17v4",
      "M3.5 6.5l2 1.2M20.5 6.5l-2 1.2"
    ],
    accentPaths: ["M12 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13Z"]
  },
  {
    id: "kienzan",
    label: "Kienzan (Disque Destructeur)",
    labelJa: "\u6C17\u5186\u65AC",
    category: "techniques",
    volume: 19,
    chapter: 222,
    tags: ["kienzan", "destructo-disc", "krilin", "tome-19"],
    paths: [
      "M3 12c0-2.8 4-5 9-5s9 2.2 9 5s-4 5-9 5s-9-2.2-9-5Z",
      "M7.5 12c0-1.1 2-2 4.5-2s4.5.9 4.5 2s-2 2-4.5 2s-4.5-.9-4.5-2Z",
      "M5 7.5l2 1M19 7.5l-2 1M5 16.5l2-1M19 16.5l-2-1"
    ],
    accentPaths: ["M3 12c0-2.8 4-5 9-5s9 2.2 9 5s-4 5-9 5s-9-2.2-9-5Z"]
  },
  {
    id: "makankosappo",
    label: "Makank\u014Dsapp\u014D",
    labelJa: "\u9B54\u8CAB\u5149\u6BBA\u7832",
    category: "techniques",
    volume: 17,
    chapter: 201,
    tags: ["makankosappo", "special-beam-cannon", "piccolo", "raditz", "tome-17"],
    paths: ["M3 12h18", "M5 9.5c2-2 3 7 5 5s3-7 5-5s3 7 5 5", "M17.5 9l3.5 3l-3.5 3"],
    accentPaths: ["M3 12h18"]
  },
  {
    id: "final-flash",
    label: "Final Flash",
    labelJa: "\u30D5\u30A1\u30A4\u30CA\u30EB\u30D5\u30E9\u30C3\u30B7\u30E5",
    category: "techniques",
    volume: 32,
    chapter: 384,
    tags: ["final-flash", "vegeta", "cell", "ki", "tome-32"],
    paths: [
      "M12 3l2.2 6.2L21 9l-5.2 3.8L18 19l-6-3.8L6 19l2.2-6.2L3 9l6.8.2L12 3Z",
      "M12 9v6M9 12h6"
    ],
    accentPaths: ["M12 3l2.2 6.2L21 9l-5.2 3.8L18 19l-6-3.8L6 19l2.2-6.2L3 9l6.8.2L12 3Z"]
  },
  {
    id: "solar-flare",
    label: "Taiy\u014Dken (Morsure du Soleil)",
    labelJa: "\u592A\u967D\u62F3",
    category: "techniques",
    volume: 11,
    chapter: 124,
    tags: ["taiyoken", "solar-flare", "tenshinhan", "krilin", "tome-11"],
    paths: [
      "M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z",
      "M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3",
      "M5.3 5.3l2.2 2.2M16.5 16.5l2.2 2.2M18.7 5.3l-2.2 2.2M7.5 16.5l-2.2 2.2"
    ],
    accentPaths: ["M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z"]
  },
  {
    id: "fusion-dance",
    label: "Danse de la Fusion (Metamol)",
    labelJa: "\u30D5\u30E5\u30FC\u30B8\u30E7\u30F3",
    category: "techniques",
    volume: 39,
    chapter: 469,
    tags: ["fusion", "metamol", "gotenks", "gogeta", "tome-39"],
    paths: [
      "M3 12h7M14 12h7",
      "M8.5 9.5L11 12l-2.5 2.5",
      "M15.5 9.5L13 12l2.5 2.5",
      "M12 6v2M12 16v2"
    ],
    accentPaths: ["M12 10.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z"]
  },
  {
    id: "super-saiyan-hair",
    label: "Aura Super Saiyan",
    labelJa: "\u8D85\u30B5\u30A4\u30E4\u4EBA",
    category: "techniques",
    volume: 27,
    chapter: 317,
    tags: ["super-saiyan", "ssj", "goku", "namek", "transformation", "tome-27"],
    paths: ["M4.5 17.5L7 9.5l3 2.5L12 3.5l2 8.5l3-2.5l2.5 8", "M6.5 19.5h11"],
    accentPaths: ["M4.5 17.5L7 9.5l3 2.5L12 3.5l2 8.5l3-2.5l2.5 8Z"]
  },
  {
    id: "ozaru-moon",
    label: "Pleine Lune (\u014Czaru)",
    labelJa: "\u6E80\u6708\u30FB\u5927\u733F",
    category: "techniques",
    volume: 2,
    chapter: 21,
    tags: ["ozaru", "great-ape", "moon", "saiyan", "tome-2"],
    paths: [
      "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z",
      "M9 9.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z",
      "M15 13.5a1 1 0 1 0 0 2a1 1 0 1 0 0-2Z",
      "M14.5 8.5h.01"
    ],
    accentPaths: ["M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z"]
  },
  {
    id: "korin-tower",
    label: "Tour Karin",
    labelJa: "\u30AB\u30EA\u30F3\u5854",
    category: "places",
    volume: 8,
    chapter: 87,
    tags: ["karin", "korin-tower", "sacred-land", "tome-8"],
    paths: [
      "M10.5 10.5v10.5M13.5 10.5v10.5",
      "M7 9.5h10l-1.2-3.5H8.2L7 9.5Z",
      "M9.5 6L12 3l2.5 3",
      "M6 21h12"
    ],
    accentPaths: ["M7 9.5h10l-1.2-3.5H8.2L7 9.5Z"]
  },
  {
    id: "kami-lookout",
    label: "Palais de Dieu (Sanctuaire)",
    labelJa: "\u795E\u306E\u795E\u6BBF",
    category: "places",
    volume: 14,
    chapter: 162,
    tags: ["kami", "lookout", "palace", "dende", "mr-popo", "tome-14"],
    paths: [
      "M3.5 11.5h17",
      "M5 11.5c1.2 4.5 4.2 6.8 7 8c2.8-1.2 5.8-3.5 7-8",
      "M9.5 11.5V7.5a2.5 2.5 0 0 1 5 0v4",
      "M12 5V3.5"
    ],
    accentPaths: ["M5 11.5h14c-1.2 4.5-4.2 6.8-7 8c-2.8-1.2-5.8-3.5-7-8Z"]
  },
  {
    id: "snake-way",
    label: "Chemin du Serpent",
    labelJa: "\u86C7\u306E\u9053",
    category: "places",
    volume: 18,
    chapter: 205,
    tags: ["snake-way", "other-world", "kaio", "goku", "tome-18"],
    paths: [
      "M4 17c2-4 5-4 7 0s5 4 7 0s2-6-1-8s-6-2-8 1",
      "M17.5 6.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z"
    ],
    accentPaths: ["M17.5 6.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z"]
  },
  {
    id: "planet-namek",
    label: "Plan\xE8te Namek",
    labelJa: "\u30CA\u30E1\u30C3\u30AF\u661F",
    category: "places",
    volume: 21,
    chapter: 243,
    tags: ["namek", "planet", "ajissa", "porunga", "tome-21"],
    paths: [
      "M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15Z",
      "M5.8 10.5c2.2 1 4.2.4 6.2-.5s4.2-.8 6.2.5",
      "M6.5 15c2-.8 4.2-.2 5.8.6s3.2.4 5.2-.6",
      "M4 4.5h.01M19.5 4h.01M20 8.5h.01"
    ],
    accentPaths: ["M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15Z"]
  },
  {
    id: "shenron-head",
    label: "Shenron (Dragon Sacr\xE9)",
    labelJa: "\u795E\u9F8D",
    category: "dragons",
    volume: 2,
    chapter: 19,
    tags: ["shenron", "dragon", "wish", "earth", "tome-2"],
    paths: [
      "M7 6l2 3M17 6l-2 3",
      "M7.5 10.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4v3.5c0 2.5-2 4.5-4.5 4.5s-4.5-2-4.5-4.5v-3.5Z",
      "M9.8 11.5h.01M14.2 11.5h.01",
      "M7.5 14.5c-1.8.4-2.8 1.5-3.5 3M16.5 14.5c1.8.4 2.8 1.5 3.5 3",
      "M10 15.5h4"
    ],
    accentPaths: [
      "M7.5 10.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4v3.5c0 2.5-2 4.5-4.5 4.5s-4.5-2-4.5-4.5v-3.5Z"
    ]
  },
  {
    id: "porunga-head",
    label: "Porunga (Dragon de Namek)",
    labelJa: "\u30DD\u30EB\u30F3\u30AC",
    category: "dragons",
    volume: 25,
    chapter: 292,
    tags: ["porunga", "dragon", "namek", "wish", "tome-25"],
    paths: [
      "M5 7l3 2.5M19 7l-3 2.5M7 4.5l2 3.5M17 4.5l-2 3.5",
      "M7 10.5c0-2.2 2.2-3.5 5-3.5s5 1.3 5 3.5v4c0 2.5-2.2 4.5-5 4.5s-5-2-5-4.5v-4Z",
      "M9.5 12h1.2M13.3 12h1.2",
      "M9.5 15.8h5"
    ],
    accentPaths: ["M7 10.5c0-2.2 2.2-3.5 5-3.5s5 1.3 5 3.5v4c0 2.5-2.2 4.5-5 4.5s-5-2-5-4.5v-4Z"]
  },
  {
    id: "kame-house",
    label: "Kame House",
    labelJa: "\u30AB\u30E1\u30CF\u30A6\u30B9",
    category: "places",
    volume: 1,
    chapter: 3,
    tags: ["kame-house", "island", "roshi", "beach", "tome-1"],
    paths: [
      "M3 19.5c2.5-1.5 5.5-2 9-2s6.5.5 9 2",
      "M6.5 17.5V11l5.5-4.5L17.5 11v6.5",
      "M5 11.5L12 6l7 5.5",
      "M10.5 17.5v-4h3v4",
      "M17.5 8.5c1.5-1.8 2.8-2 3.5-1.5M18 9.5c1.5-.3 2.5.2 3 1"
    ],
    accentPaths: ["M6.5 11L12 6.5L17.5 11v6.5h-11V11Z"]
  },
  {
    id: "kame-shell",
    label: "Carapace de Tortue (Entra\xEEnement)",
    labelJa: "\u4E80\u306E\u7532\u7F85",
    category: "relics",
    volume: 3,
    chapter: 29,
    tags: ["kame-shell", "turtle-shell", "training", "roshi", "goku", "krilin", "tome-3"],
    paths: [
      "M12 3.5c4.5 0 7.5 3.8 7.5 8.5s-3 8.5-7.5 8.5s-7.5-3.8-7.5-8.5s3-8.5 7.5-8.5Z",
      "M9.5 8.5h5l2 3.5l-2 3.5h-5l-2-3.5l2-3.5Z",
      "M12 3.5v5M12 15.5v5M4.5 12h3M16.5 12h3"
    ],
    accentPaths: ["M9.5 8.5h5l2 3.5l-2 3.5h-5l-2-3.5l2-3.5Z"]
  },
  {
    id: "roshi-sunglasses",
    label: "Lunettes de Kam\xE9 Sennin",
    labelJa: "\u4E80\u4ED9\u4EBA\u306E\u30B5\u30F3\u30B0\u30E9\u30B9",
    category: "relics",
    volume: 1,
    chapter: 3,
    tags: ["roshi", "kame-sennin", "sunglasses", "muten-roshi", "tome-1"],
    paths: [
      "M3 10h7v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4Z",
      "M14 10h7v4a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3v-4Z",
      "M10 11.5h4M3 10l2-3M21 10l-2-3"
    ],
    accentPaths: [
      "M3 10h7v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4Z",
      "M14 10h7v4a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3v-4Z"
    ]
  },
  {
    id: "gohan-4star-hat",
    label: "Chapeau 4 \xC9toiles de Gohan",
    labelJa: "\u609F\u98EF\u306E\u5E3D\u5B50",
    category: "relics",
    volume: 17,
    chapter: 196,
    tags: ["gohan", "hat", "4-stars", "suu-shinchuu", "tome-17"],
    paths: [
      "M12 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z",
      "M5 17.5c0-4.2 3.1-7.5 7-7.5s7 3.3 7 7.5",
      "M3.5 17.5h17v2h-17z",
      "M8.5 13.5l3.5-1.5l3.5 1.5"
    ],
    accentPaths: ["M12 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z"]
  },
  {
    id: "saiyan-armor",
    label: "Armure de Combat Saiyan",
    labelJa: "\u6226\u95D8\u670D",
    category: "tech",
    volume: 17,
    chapter: 195,
    tags: ["saiyan-armor", "battle-armor", "vegeta", "raditz", "freezer", "tome-17"],
    paths: [
      "M3 6.5l5.5 2l1.5-2h4l1.5 2l5.5-2l-1.5 4.5l-3.5 1v7.5h-8V12l-3.5-1L3 6.5Z",
      "M8 12h8M8 15.5h8M12 8.5v3.5"
    ],
    accentPaths: ["M8 8.5h8v11H8z"]
  },
  {
    id: "freeza-hover-pod",
    label: "Pod Flottant de Freezer",
    labelJa: "\u30D5\u30EA\u30FC\u30B6\u306E\u30DD\u30C3\u30C9",
    category: "tech",
    volume: 21,
    chapter: 247,
    tags: ["freezer", "frieza", "hover-pod", "chair", "namek", "tome-21"],
    paths: [
      "M4.5 10.5c0-2.5 3.4-4 7.5-4s7.5 1.5 7.5 4v2c0 4-3.4 7-7.5 7s-7.5-3-7.5-7v-2Z",
      "M5 11.5c2 1.2 4.4 1.8 7 1.8s5-.6 7-1.8",
      "M8.5 16.5h7"
    ],
    accentPaths: ["M4.5 10.5c0-2.5 3.4-4 7.5-4s7.5 1.5 7.5 4v2c0 4-3.4 7-7.5 7s-7.5-3-7.5-7v-2Z"]
  },
  {
    id: "namekian-ship",
    label: "Vaisseau Namek de Dieu",
    labelJa: "\u30CA\u30E1\u30C3\u30AF\u661F\u306E\u5B87\u5B99\u8239",
    category: "tech",
    volume: 21,
    chapter: 244,
    tags: ["namekian-ship", "spaceship", "kami", "bulma", "namek", "tome-21"],
    paths: [
      "M12 4.5c4.8 0 8.5 3.2 8.5 7.5s-3.7 7.5-8.5 7.5s-8.5-3.2-8.5-7.5s3.7-7.5 8.5-7.5Z",
      "M8 6.5L6.5 3.5M16 6.5l1.5-3M8 17.5L6.5 20.5M16 17.5l1.5 3",
      "M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z"
    ],
    accentPaths: ["M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z"]
  },
  {
    id: "heart-medicine",
    label: "M\xE9dicament pour le C\u0153ur",
    labelJa: "\u5FC3\u81D3\u75C5\u306E\u7279\u52B9\u85AC",
    category: "relics",
    volume: 28,
    chapter: 335,
    tags: ["heart-medicine", "trunks", "goku", "android", "virus", "tome-28"],
    paths: [
      "M9.5 3.5h5v3h-5z",
      "M7.5 8.5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-10Z",
      "M12 11.2c-.8-1-2.5-.8-2.5.7c0 1.4 2.5 3.1 2.5 3.1s2.5-1.7 2.5-3.1c0-1.5-1.7-1.7-2.5-.7Z"
    ],
    accentPaths: [
      "M12 11.2c-.8-1-2.5-.8-2.5.7c0 1.4 2.5 3.1 2.5 3.1s2.5-1.7 2.5-3.1c0-1.5-1.7-1.7-2.5-.7Z"
    ]
  },
  {
    id: "hyperbolic-time-chamber",
    label: "Salle de l'Esprit et du Temps",
    labelJa: "\u7CBE\u795E\u3068\u6642\u306E\u90E8\u5C4B",
    category: "places",
    volume: 31,
    chapter: 366,
    tags: [
      "room-of-spirit-and-time",
      "hyperbolic-time-chamber",
      "hourglass",
      "training",
      "tome-31"
    ],
    paths: [
      "M6.5 3.5h11M6.5 20.5h11",
      "M8 3.5v3.2c0 2 1.8 3.6 4 5.3c2.2-1.7 4-3.3 4-5.3V3.5",
      "M8 20.5v-3.2c0-2 1.8-3.6 4-5.3c2.2 1.7 4 3.3 4 5.3v3.2",
      "M10.5 18.5h3"
    ],
    accentPaths: ["M9 19.5c.6-2 1.7-3.2 3-4.2c1.3 1 2.4 2.2 3 4.2H9Z"]
  },
  {
    id: "cell-games-ring",
    label: "Ar\xE8ne du Cell Game",
    labelJa: "\u30BB\u30EB\u30B2\u30FC\u30E0\u4F1A\u5834",
    category: "places",
    volume: 33,
    chapter: 390,
    tags: ["cell-games", "cell", "ring", "arena", "gohan", "tome-33"],
    paths: [
      "M4 13.5L12 9l8 4.5L12 18l-8-4.5Z",
      "M4 13.5v3L12 21l8-4.5v-3",
      "M8 11.25l8 4.5M16 11.25l-8 4.5",
      "M12 4.5l1.5 2.5h-3L12 4.5Z"
    ],
    accentPaths: ["M4 13.5L12 9l8 4.5L12 18l-8-4.5Z"]
  },
  {
    id: "king-kai-planet",
    label: "Plan\xE8te de Ka\xEF\u014D",
    labelJa: "\u754C\u738B\u661F",
    category: "places",
    volume: 18,
    chapter: 210,
    tags: ["king-kai-planet", "kaio", "bubbles", "otherworld", "tome-18"],
    paths: [
      "M12 10.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11Z",
      "M9.5 10.8V7.8l2.5-2l2.5 2v3",
      "M16.5 12.2l1.8-2.2M17.5 10a1.5 1.5 0 1 0 2.2-1.8"
    ],
    accentPaths: ["M12 10.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11Z"]
  },
  {
    id: "otherworld-halo",
    label: "Aur\xE9ole de l'Au-Del\xE0",
    labelJa: "\u5929\u4F7F\u306E\u8F2A",
    category: "relics",
    volume: 18,
    chapter: 205,
    tags: ["halo", "otherworld", "goku", "afterlife", "tome-18"],
    paths: [
      "M3.5 12c0-2.6 3.8-4.5 8.5-4.5s8.5 1.9 8.5 4.5s-3.8 4.5-8.5 4.5s-8.5-1.9-8.5-4.5Z",
      "M7 12c0-1.1 2.2-2 5-2s5 .9 5 2s-2.2 2-5 2s-5-.9-5-2Z"
    ],
    accentPaths: [
      "M3.5 12c0-2.6 3.8-4.5 8.5-4.5s8.5 1.9 8.5 4.5s-3.8 4.5-8.5 4.5s-8.5-1.9-8.5-4.5Z"
    ]
  },
  {
    id: "babidi-cocoon",
    label: "Cocon de Majin Buu",
    labelJa: "\u9B54\u4EBA\u30D6\u30A6\u306E\u7389",
    category: "relics",
    volume: 38,
    chapter: 447,
    tags: ["buu", "babidi", "cocoon", "seal", "majin", "tome-38"],
    paths: [
      "M12 3.5c4.5 0 7.5 3.6 7.5 8.5s-3 8.5-7.5 8.5s-7.5-3.6-7.5-8.5s3-8.5 7.5-8.5Z",
      "M8.5 14l1.2-4l2.3 3l2.3-3l1.2 4",
      "M6 17.5h12"
    ],
    accentPaths: ["M12 3.5c4.5 0 7.5 3.6 7.5 8.5s-3 8.5-7.5 8.5s-7.5-3.6-7.5-8.5s3-8.5 7.5-8.5Z"]
  },
  {
    id: "tsuru-emblem",
    label: "Embl\xE8me Grue (Tsuru)",
    labelJa: "\u9DB4",
    category: "emblems",
    volume: 10,
    chapter: 113,
    tags: ["tsuru", "crane", "tenshinhan", "chaozu", "tsuru-sennin", "tome-10"],
    paths: [
      "M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z",
      "M6.5 13.5c2.2-3.5 4.2-4.8 5.5-5.5c1.3.7 3.3 2 5.5 5.5",
      "M12 8v8.5M9.5 14.5l2.5 2l2.5-2"
    ],
    accentPaths: ["M12 2.75a9.25 9.25 0 1 0 0 18.5a9.25 9.25 0 1 0 0-18.5Z"]
  },
  {
    id: "kaioken",
    label: "Ka\xEF\u014Dken",
    labelJa: "\u754C\u738B\u62F3",
    category: "techniques",
    volume: 19,
    chapter: 226,
    tags: ["kaioken", "aura", "kaio", "goku", "technique", "tome-19"],
    paths: [
      "M12 2.5c2.5 3.2 5.5 6.2 5.5 10.5a5.5 5.5 0 0 1-11 0c0-4.3 3-7.3 5.5-10.5Z",
      "M12 8.5c1.3 1.7 2.5 3.2 2.5 5.2a2.5 2.5 0 0 1-5 0c0-2 1.2-3.5 2.5-5.2Z",
      "M4.5 19.5l2-2M19.5 19.5l-2-2"
    ],
    accentPaths: ["M12 2.5c2.5 3.2 5.5 6.2 5.5 10.5a5.5 5.5 0 0 1-11 0c0-4.3 3-7.3 5.5-10.5Z"]
  }
];
var ICON_MAP = new Map(TORIYAMA_ICON_SET.map((icon) => [icon.id, icon]));
function escapeAttr(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
var SAFE_COLOR = /^(?:currentColor|#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([0-9.,%\s/]+\)|[a-z]{3,20})$/i;
function sanitizeColor(raw, fallback) {
  if (!raw)
    return fallback;
  const trimmed = raw.trim();
  return SAFE_COLOR.test(trimmed) ? trimmed : fallback;
}
function getToriyamaIcon(id) {
  return ICON_MAP.get(id.toLowerCase().trim().replace(/\.svg$/, ""));
}
function listToriyamaIcons(category) {
  if (!category)
    return TORIYAMA_ICON_SET;
  return TORIYAMA_ICON_SET.filter((icon) => icon.category === category);
}
function renderToriyamaIconSvg(id, opts = {}) {
  const spec = getToriyamaIcon(id);
  if (!spec)
    return null;
  const size = Math.min(2048, Math.max(12, Math.round(opts.size ?? 24)));
  const strokeWidth = Math.min(4, Math.max(0.5, Number(opts.strokeWidth ?? 1.75) || 1.75));
  const variant = opts.variant === "duotone" || opts.variant === "ink" ? opts.variant : "outline";
  const color = sanitizeColor(opts.color, variant === "ink" ? "#131B08" : "currentColor");
  const accentColor = sanitizeColor(opts.accentColor, "#FF850D");
  const inkBackdrop = variant === "ink" ? `<rect x="0.75" y="0.75" width="22.5" height="22.5" rx="5.5" fill="#FAF6F0" stroke="#131B08" stroke-width="1.2"/>` : "";
  const duotoneLayer = (variant === "duotone" || variant === "ink") && spec.accentPaths?.length ? spec.accentPaths.map((d) => `<path d="${d}" fill="${escapeAttr(accentColor)}" fill-opacity="${variant === "ink" ? "0.26" : "0.22"}" stroke="none"/>`).join("") : "";
  const strokeLayer = spec.paths.map((d) => `<path d="${d}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" ` + `fill="none" stroke="${escapeAttr(color)}" stroke-width="${strokeWidth}" ` + `stroke-linecap="round" stroke-linejoin="round" role="img" ` + `aria-label="${escapeAttr(spec.label)} (Vol. ${spec.volume}, Ch. ${spec.chapter})">` + `${inkBackdrop}${duotoneLayer}${strokeLayer}</svg>
`;
}

// packages/ui/src/toriyama-svg/wordmark.ts
var WORDMARK_VIEWBOX = "20 90 1100 375";
var WORDMARK_COLORS = {
  ink: "#080808",
  yellow: "#fef102",
  red: "#e50113",
  blue: "#087cb2",
  paper: "#ffffff"
};
var WORDMARK_LETTERS = [
  {
    name: "yellow-0",
    fill: "yellow",
    d: "M54 124L54 123L60 123Q66 123 66 123.5Q66 124 69 124Q72 124 72 124.5Q72 125 76 125.5Q80 126 80 126.5Q80 127 81.5 127Q83 127 83 127.5Q83 128 85 128Q87 128 87 128.5Q87 129 88 129Q89 129 89 129.5Q89 130 92 130.5Q95 131 95 131.5Q95 132 96 132Q97 132 97 132.5Q97 133 98.5 133Q100 133 100 133.5Q100 134 101 134Q102 134 102 134.5Q102 135 103 135Q104 135 104 135.5Q104 136 105 136Q106 136 106 136.5Q106 137 107 137Q108 137 108 137.5Q108 138 111 139Q114 140 114 140.5Q114 141 115 141Q116 141 116.5 142Q117 143 119 143.5Q121 144 121.5 145Q122 146 123 146Q124 146 124.5 147Q125 148 126 148Q127 148 128 149.5Q129 151 130 151Q131 151 132 152.5Q133 154 134 154Q135 154 136.5 156Q138 158 139 158Q140 158 140 158.5Q140 159 140.5 159Q141 159 141 159.5Q141 160 141.5 160Q142 160 142 160.5Q142 161 142.5 161Q143 161 143 161.5Q143 162 143.5 162Q144 162 144 162.5Q144 163 144.5 163Q145 163 145 163.5Q145 164 145.5 164Q146 164 146 164.5Q146 165 146.5 165Q147 165 149.5 168Q152 171 152.5 171Q153 171 153 171.5Q153 172 153.5 172Q154 172 154 172.5Q154 173 154.5 173Q155 173 155 174Q155 175 157 176.5Q159 178 159 179Q159 180 160 180.5Q161 181 161 182Q161 183 161.5 183Q162 183 162 183.5Q162 184 163 184.5Q164 185 164 186Q164 187 165 187.5Q166 188 166 189Q166 190 166.5 190Q167 190 167 191Q167 192 168 192.5Q169 193 169 194Q169 195 169.5 195Q170 195 171 198Q172 201 172.5 201Q173 201 173 202.5Q173 204 173.5 204Q174 204 174 205Q174 206 174.5 206Q175 206 175 207Q175 208 175.5 208Q176 208 176.5 211Q177 214 177.5 214Q178 214 178.5 217Q179 220 179.5 220Q180 220 180.5 224Q181 228 181.5 228Q182 228 182.5 235.5Q183 243 183.5 243Q184 243 184 257Q184 271 183.5 271Q183 271 183 275.5Q183 280 182.5 280Q182 280 182 282.5Q182 285 181.5 285Q181 285 180.5 289.5Q180 294 179.5 294Q179 294 179 295.5Q179 297 178.5 297Q178 297 177.5 300Q177 303 176.5 303Q176 303 176 304.5Q176 306 175.5 306Q175 306 175 307Q175 308 174.5 308Q174 308 173 311Q172 314 171.5 314Q171 314 171 315.5Q171 317 170 317.5Q169 318 168.5 320Q168 322 167 322.5Q166 323 166 324Q166 325 165 325.5Q164 326 164 327Q164 328 163 328.5Q162 329 162 330Q162 331 160 332.5Q158 334 158 335Q158 336 157.5 336Q157 336 157 336.5Q157 337 156.5 337Q156 337 156 337.5Q156 338 155.5 338Q155 338 155 338.5Q155 339 154.5 339Q154 339 154 339.5Q154 340 153.5 340Q153 340 153 340.5Q153 341 150 343.5Q147 346 147 346.5Q147 347 146.5 347Q146 347 146 347.5Q146 348 145 348Q144 348 142.5 350Q141 352 140 352Q139 352 138.5 353Q138 354 137 354Q136 354 135.5 355Q135 356 134 356Q133 356 132.5 357Q132 358 131 358Q130 358 129.5 359Q129 360 128 360Q127 360 127 360.5Q127 361 126 361Q125 361 125 361.5Q125 362 124 362Q123 362 123 362.5Q123 363 120 364Q117 365 117 365.5Q117 366 115.5 366Q114 366 114 366.5Q114 367 113 367Q112 367 112 367.5Q112 368 109 368.5Q106 369 106 369.5Q106 370 105.5 370Q105 370 105 368Q105 366 104.5 366Q104 366 104 364Q104 362 103.5 362Q103 362 103 359Q103 356 102.5 356Q102 356 102 353Q102 350 101.5 350Q101 350 101 347Q101 344 100.5 344Q100 344 99.5 338Q99 332 98.5 332Q98 332 98 329.5Q98 327 97.5 327Q97 327 96.5 320.5Q96 314 95.5 314Q95 314 95 311Q95 308 94.5 308Q94 308 93.5 302.5Q93 297 92.5 297Q92 297 92 293.5Q92 290 91.5 290Q91 290 91 287.5Q91 285 90.5 285Q90 285 90 282Q90 279 89.5 279Q89 279 88.5 273Q88 267 87.5 267Q87 267 87 264.5Q87 262 86.5 262Q86 262 86 258.5Q86 255 85.5 255Q85 255 85 251.5Q85 248 84.5 248Q84 248 84 245Q84 242 83.5 242Q83 242 83 239.5Q83 237 82.5 237Q82 237 81.5 231.5L81 226L76 226Q71 226 71 225.5Q71 225 69.5 225L68 225L67.5 219.5Q67 214 66.5 214Q66 214 66 210.5Q66 207 65.5 207Q65 207 65 203.5Q65 200 64.5 200Q64 200 64 197Q64 194 63.5 194Q63 194 63 190.5Q63 187 62.5 187Q62 187 62 183.5Q62 180 61.5 180Q61 180 60.5 174Q60 168 59.5 168Q59 168 59 165Q59 162 58.5 162Q58 162 58 158.5Q58 155 57.5 155Q57 155 57 152Q57 149 56.5 149Q56 149 56 145.5Q56 142 55.5 142Q55 142 55 139Q55 136 54.5 136Q54 136 54 132.5Q54 129 53.5 129Q53 129 53 127Q53 125 53.5 125Q54 125 54 124Z"
  },
  {
    name: "yellow-1",
    fill: "yellow",
    d: "M168 150.5Q168 150 174.5 150Q181 150 181 150.5Q181 151 186.5 151.5Q192 152 192 152.5Q192 153 195.5 153.5Q199 154 199 154.5Q199 155 201 155Q203 155 203 155.5Q203 156 204 156Q205 156 205 156.5Q205 157 206.5 157Q208 157 208 157.5Q208 158 209 158Q210 158 210 158.5Q210 159 211 159Q212 159 212 159.5Q212 160 215 161Q218 162 218 162.5Q218 163 219 163Q220 163 220.5 164Q221 165 222 165Q223 165 223.5 166Q224 167 225 167Q226 167 227 168.5Q228 170 229 170Q230 170 230 170.5Q230 171 230.5 171Q231 171 231 171.5Q231 172 231.5 172Q232 172 232 172.5Q232 173 232.5 173Q233 173 233 173.5Q233 174 233.5 174Q234 174 234 174.5Q234 175 234.5 175Q235 175 235 175.5Q235 176 235.5 176Q236 176 236 176.5Q236 177 236.5 177Q237 177 239.5 180Q242 183 242.5 183Q243 183 243 183.5Q243 184 243.5 184Q244 184 244 184.5Q244 185 244.5 185Q245 185 245 186Q245 187 246.5 188Q248 189 248 190Q248 191 248.5 191Q249 191 249.5 192.5Q250 194 251 194.5Q252 195 253 198Q254 201 255 201.5Q256 202 256 203.5Q256 205 256.5 205Q257 205 257 206Q257 207 257.5 207Q258 207 258.5 210Q259 213 259.5 213Q260 213 260 214.5Q260 216 260.5 216Q261 216 261 218.5Q261 221 261.5 221Q262 221 262 231Q262 241 261.5 241Q261 241 261 243.5Q261 246 260.5 246Q260 246 259.5 249Q259 252 258.5 252Q258 252 257.5 254.5Q257 257 256.5 257Q256 257 256 258Q256 259 255 259.5Q254 260 253.5 262Q253 264 252.5 264Q252 264 251.5 265.5Q251 267 249.5 268Q248 269 248 270Q248 271 247.5 271Q247 271 247 271.5Q247 272 246.5 272Q246 272 246 272.5Q246 273 245.5 273Q245 273 245 273.5Q245 274 244.5 274Q244 274 244 274.5Q244 275 243.5 275Q243 275 243 275.5Q243 276 240 278.5Q237 281 237 281.5Q237 282 236.5 282Q236 282 236 282.5Q236 283 235 283Q234 283 233 284.5Q232 286 230 286.5Q228 287 228 287.5Q228 288 226.5 288.5Q225 289 225 289.5Q225 290 225.5 290Q226 290 226 291Q226 292 227 292.5Q228 293 228 294Q228 295 229 295.5Q230 296 230 297Q230 298 230.5 298Q231 298 231 299Q231 300 232 300.5Q233 301 233 302Q233 303 234 303.5Q235 304 235 305Q235 306 236 306.5Q237 307 237 308Q237 309 238 309.5Q239 310 239.5 312Q240 314 241 314.5Q242 315 242 316Q242 317 243 317.5Q244 318 244 319Q244 320 245 320.5Q246 321 246 322Q246 323 247 323.5Q248 324 248.5 326Q249 328 250 328.5Q251 329 251 330Q251 331 252 331.5Q253 332 253 333Q253 334 254 334.5Q255 335 255.5 337Q256 339 257 339.5Q258 340 258 341Q258 342 259 342.5Q260 343 260 344Q260 345 261 345.5Q262 346 262 347Q262 348 263 348.5Q264 349 264 350Q264 351 265 351.5Q266 352 266.5 354Q267 356 268 356.5Q269 357 269.5 359L270 361L269 361Q268 361 268 361.5Q268 362 267 362Q266 362 266 362.5Q266 363 264 363Q262 363 262 363.5Q262 364 259 364.5Q256 365 256 365.5Q256 366 254.5 366Q253 366 253 366.5Q253 367 251.5 367Q250 367 250 367.5Q250 368 247 368.5Q244 369 244 369.5Q244 370 242.5 370Q241 370 241 370.5Q241 371 239.5 371Q238 371 238 371.5Q238 372 236 372Q234 372 234 372.5Q234 373 231 374L228 375L227.5 373.5Q227 372 226.5 372Q226 372 226 370.5Q226 369 225.5 369Q225 369 225 368Q225 367 224.5 367Q224 367 224 365.5Q224 364 223 363.5Q222 363 222 361.5Q222 360 221.5 360Q221 360 221 359Q221 358 220.5 358Q220 358 219 355Q218 352 217.5 352Q217 352 217 350.5Q217 349 216.5 349Q216 349 216 348Q216 347 215.5 347Q215 347 214 344Q213 341 212.5 341Q212 341 212 339.5Q212 338 211.5 338Q211 338 211 337Q211 336 210.5 336Q210 336 209 333Q208 330 207.5 330Q207 330 207 328.5Q207 327 206.5 327Q206 327 206 326Q206 325 205.5 325Q205 325 205 324Q205 323 204.5 323Q204 323 204 324Q204 325 203.5 325Q203 325 203 331Q203 337 202.5 337Q202 337 202 342Q202 347 201.5 347Q201 347 201 352.5Q201 358 200.5 358Q200 358 200 363Q200 368 199.5 368Q199 368 199 370L199 372L185.5 371.5Q172 371 172 370.5Q172 370 165 370L158 370L158 361Q158 352 158.5 352Q159 352 159 347.5L159 343L161.5 341Q164 339 164 338Q164 337 164.5 337Q165 337 165 336.5Q165 336 166 335.5Q167 335 167 334Q167 333 168.5 332Q170 331 170 330Q170 329 171 328.5Q172 328 173 325Q174 322 175 321.5Q176 321 176 320Q176 319 176.5 319Q177 319 177 318Q177 317 177.5 317Q178 317 179 314Q180 311 180.5 311Q181 311 181 309.5Q181 308 181.5 308Q182 308 182 306.5Q182 305 182.5 305Q183 305 183.5 302Q184 299 184.5 299Q185 299 185 297.5Q185 296 185.5 296Q186 296 186 294Q186 292 186.5 292Q187 292 187 290Q187 288 187.5 288Q188 288 188 285Q188 282 188.5 282Q189 282 189 279Q189 276 189.5 276Q190 276 190 257.5Q190 239 189.5 239Q189 239 188.5 232.5Q188 226 187.5 226Q187 226 186.5 222Q186 218 185.5 218Q185 218 185 216.5Q185 215 184.5 215Q184 215 183.5 212Q183 209 182.5 209Q182 209 182 207.5Q182 206 181.5 206Q181 206 181 205Q181 204 180.5 204Q180 204 180 202.5Q180 201 179.5 201Q179 201 179 200Q179 199 178.5 199Q178 199 177 196Q176 193 175.5 193Q175 193 175 192Q175 191 174 190.5Q173 190 172 187Q171 184 170 183.5Q169 183 169 182Q169 181 168.5 181Q168 181 167.5 179.5Q167 178 166.5 178Q166 178 166 168.5Q166 159 166.5 159Q167 159 167 155Q167 151 167.5 151Q168 151 168 150.5Z"
  },
  {
    name: "yellow-2",
    fill: "yellow",
    d: "M256 185.5L256 182L259 182Q262 182 262 182.5Q262 183 267 183.5Q272 184 272 184.5Q272 185 275 185Q278 185 278 185.5Q278 186 280 186Q282 186 282 186.5Q282 187 288 187.5Q294 188 294 188.5Q294 189 296.5 189Q299 189 299 189.5Q299 190 299.5 190Q300 190 300 192Q300 194 300.5 194Q301 194 301 196Q301 198 301.5 198Q302 198 302 200Q302 202 302.5 202Q303 202 303 203.5Q303 205 303.5 205Q304 205 304 207Q304 209 304.5 209Q305 209 305 211Q305 213 305.5 213Q306 213 306.5 217Q307 221 307.5 221Q308 221 308 222.5Q308 224 308.5 224Q309 224 309 226Q309 228 309.5 228Q310 228 310 230Q310 232 310.5 232Q311 232 311 234.5Q311 237 311.5 237Q312 237 312 238.5Q312 240 312.5 240Q313 240 313 242Q313 244 313.5 244Q314 244 314 246Q314 248 314.5 248Q315 248 315 250Q315 252 315.5 252Q316 252 316 254Q316 256 316.5 256Q317 256 317 258Q317 260 317.5 260Q318 260 318 262Q318 264 318.5 264Q319 264 319 265.5Q319 267 319.5 267Q320 267 320 269Q320 271 320.5 271Q321 271 321 273Q321 275 321.5 275Q322 275 322 277Q322 279 322.5 279Q323 279 323 281Q323 283 323.5 283Q324 283 324 285Q324 287 324.5 287Q325 287 325 289Q325 291 325.5 291Q326 291 326 293Q326 295 326.5 295Q327 295 327 296.5Q327 298 327.5 298Q328 298 328 300Q328 302 328.5 302Q329 302 329 304Q329 306 329.5 306Q330 306 330 308Q330 310 330.5 310Q331 310 331 312Q331 314 331.5 314Q332 314 332 316.5Q332 319 332.5 319Q333 319 333 320.5Q333 322 333.5 322Q334 322 334 324Q334 326 334.5 326Q335 326 335 328Q335 330 335.5 330Q336 330 336 332Q336 334 336.5 334Q337 334 337 336Q337 338 337.5 338Q338 338 338 340Q338 342 338.5 342Q339 342 339 344Q339 346 339.5 346Q340 346 340 348Q340 350 340.5 350Q341 350 341 352Q341 354 341.5 354Q342 354 342 356Q342 358 342.5 358Q343 358 343 359.5Q343 361 342.5 361Q342 361 342 361.5Q342 362 339 362Q336 362 336 362.5Q336 363 333 363Q330 363 330 363.5Q330 364 323.5 364.5Q317 365 317 365.5Q317 366 314.5 366Q312 366 312 366.5Q312 367 308.5 367Q305 367 305 367.5Q305 368 304 368Q303 368 303 367Q303 366 302.5 366Q302 366 302 363Q302 360 301.5 360Q301 360 301 357Q301 354 300.5 354Q300 354 300 351Q300 348 299.5 348Q299 348 299 345Q299 342 298.5 342Q298 342 298 339Q298 336 297.5 336Q297 336 297 333Q297 330 296.5 330Q296 330 296 327Q296 324 295.5 324Q295 324 295 321Q295 318 294.5 318Q294 318 294 315Q294 312 293.5 312Q293 312 293 311.5Q293 311 283.5 311Q274 311 274 311.5Q274 312 273.5 312Q273 312 272 326Q271 340 270.5 340Q270 340 270 340.5Q270 341 268 341Q266 341 266 340.5Q266 340 265 339.5Q264 339 264 338Q264 337 263 336.5Q262 336 262 335Q262 334 261 333.5Q260 333 260 332Q260 331 259 330.5Q258 330 257.5 328Q257 326 256 325.5Q255 325 255 324Q255 323 254 322.5Q253 322 253 321Q253 320 252 319.5Q251 319 251 318Q251 317 250 316.5Q249 316 249 315Q249 314 248 313.5Q247 313 246.5 311Q246 309 245 308.5Q244 308 244 307Q244 306 243.5 306Q243 306 242.5 304.5Q242 303 241 302.5Q240 302 240 301Q240 300 240.5 300Q241 300 241 296Q241 292 241.5 292Q242 292 242 288.5Q242 285 242.5 285Q243 285 243 284.5Q243 284 243.5 284Q244 284 244 283.5Q244 283 244.5 283Q245 283 245 282.5Q245 282 245.5 282Q246 282 246 281.5Q246 281 249 278.5Q252 276 252 275.5Q252 275 252.5 275Q253 275 253 274Q253 273 253.5 273Q254 273 254 272.5Q254 272 255 271.5Q256 271 256 270Q256 269 257 268.5Q258 268 258.5 266Q259 264 260 263.5Q261 263 261 262Q261 261 261.5 261Q262 261 262 260Q262 259 262.5 259Q263 259 263 257.5Q263 256 263.5 256Q264 256 264.5 253.5Q265 251 265.5 251Q266 251 266 249.5Q266 248 266.5 248Q267 248 267 246Q267 244 267.5 244Q268 244 268 239.5Q268 235 268.5 235Q269 235 268.5 226.5Q268 218 267.5 218Q267 218 267 216Q267 214 266.5 214Q266 214 265.5 211Q265 208 264.5 208Q264 208 264 206.5Q264 205 263.5 205Q263 205 263 204Q263 203 262.5 203Q262 203 262 202Q262 201 261.5 201Q261 201 261 200Q261 199 260.5 199Q260 199 259 196Q258 193 257.5 193Q257 193 257 192Q257 191 256 190.5Q255 190 255 189.5Q255 189 255.5 189Q256 189 256 185.5Z"
  },
  {
    name: "yellow-3",
    fill: "yellow",
    d: "M373 203.5Q373 203 384.5 203Q396 203 396 203.5Q396 204 398 204Q400 204 400 204.5Q400 205 402 205Q404 205 404 205.5Q404 206 405.5 206Q407 206 407 206.5Q407 207 408 207Q409 207 409 207.5Q409 208 410.5 208Q412 208 412 208.5Q412 209 414 209.5Q416 210 416 211L416 212L417 211.5Q418 211 418 211.5Q418 212 419.5 212.5Q421 213 422 214.5Q423 216 424 216Q425 216 425 216.5Q425 217 425.5 217Q426 217 427.5 219Q429 221 430 221Q431 221 431 221.5Q431 222 433 223.5Q435 225 435 226Q435 227 437 228.5Q439 230 439 230.5Q439 231 438 231Q437 231 436 232.5Q435 234 434 234Q433 234 433 234.5Q433 235 432.5 235Q432 235 432 235.5Q432 236 431.5 236Q431 236 431 236.5Q431 237 430.5 237Q430 237 430 237.5Q430 238 427 240.5Q424 243 424 244Q424 245 422.5 246Q421 247 421 248Q421 249 420.5 249Q420 249 419.5 250.5Q419 252 418 252.5Q417 253 416 256L415 259L413.5 259Q412 259 412 258.5Q412 258 411.5 258Q411 258 410.5 257Q410 256 409 256Q408 256 407.5 255Q407 254 405.5 254Q404 254 404 253.5Q404 253 401.5 252.5Q399 252 399 251.5Q399 251 397 251Q395 251 395 250.5Q395 250 390 250Q385 250 385 250.5Q385 251 382.5 251Q380 251 380 251.5Q380 252 377.5 252.5Q375 253 375 253.5Q375 254 373 254.5Q371 255 370.5 256Q370 257 369 257Q368 257 368 257.5Q368 258 367.5 258Q367 258 367 258.5Q367 259 366.5 259Q366 259 366 259.5Q366 260 363 262.5Q360 265 360 266Q360 267 359 267.5Q358 268 358 269Q358 270 357.5 270Q357 270 357 271Q357 272 356.5 272Q356 272 356 273.5Q356 275 355.5 275Q355 275 355 276Q355 277 354.5 277Q354 277 354 279.5Q354 282 353.5 282Q353 282 353 289Q353 296 353.5 296Q354 296 354 299Q354 302 354.5 302Q355 302 355 303.5Q355 305 355.5 305Q356 305 357 308Q358 311 359 311.5Q360 312 360 313Q360 314 360.5 314Q361 314 363 316.5Q365 319 366 319Q367 319 367.5 320Q368 321 369.5 321Q371 321 371 321.5Q371 322 373 322Q375 322 375 322.5Q375 323 380 323Q385 323 385 322.5Q385 322 387.5 321.5Q390 321 390 320.5Q390 320 393 317.5L396 315L397 311.5L398 308L386 308L374 308L374 292.5Q374 277 374.5 277Q375 277 375 277.5Q375 278 375.5 278Q376 278 376 277.5Q376 277 392.5 277L409 277L409 278Q409 279 408.5 279Q408 279 408 289.5Q408 300 408.5 300Q409 300 409 302.5Q409 305 409.5 305Q410 305 410 307Q410 309 410.5 309Q411 309 411.5 312Q412 315 412.5 315Q413 315 413 316.5Q413 318 413.5 318Q414 318 414 319Q414 320 414.5 320Q415 320 416 323Q417 326 417.5 326Q418 326 418.5 327.5Q419 329 420 329.5Q421 330 421 331Q421 332 421.5 332Q422 332 422 332.5Q422 333 423 333.5Q424 334 424 335Q424 336 424.5 336Q425 336 425 336.5Q425 337 425.5 337Q426 337 426 337.5Q426 338 426.5 338Q427 338 427 338.5Q427 339 430 341.5Q433 344 433 345Q433 346 432.5 346Q432 346 432 346.5Q432 347 431.5 347Q431 347 428.5 350Q426 353 425 353Q424 353 423 354.5Q422 356 421 356Q420 356 419 357.5Q418 359 415 360Q412 361 411.5 362Q411 363 409.5 363Q408 363 408 363.5Q408 364 405.5 364.5Q403 365 403 365.5Q403 366 401.5 366Q400 366 400 366.5Q400 367 398 367Q396 367 396 367.5Q396 368 392.5 368Q389 368 389 368.5Q389 369 384 369Q379 369 379 368.5Q379 368 376 368Q373 368 373 367.5Q373 367 371 367Q369 367 369 366.5Q369 366 367 366Q365 366 365 365.5Q365 365 363.5 365Q362 365 362 364.5Q362 364 361 364Q360 364 360 363.5Q360 363 357 362Q354 361 354 360.5Q354 360 353 360Q352 360 352 359.5Q352 359 350.5 358L349 357L348.5 353.5Q348 350 347.5 350Q347 350 347 348Q347 346 346.5 346Q346 346 346 344Q346 342 345.5 342Q345 342 345 340.5Q345 339 344.5 339Q344 339 343.5 335Q343 331 342.5 331Q342 331 342 329Q342 327 341.5 327Q341 327 341 325.5Q341 324 340.5 324Q340 324 340 322Q340 320 339.5 320Q339 320 339 317.5Q339 315 338.5 315Q338 315 338 313.5Q338 312 337.5 312Q337 312 337 310Q337 308 336.5 308Q336 308 336 306Q336 304 335.5 304Q335 304 335 302Q335 300 334.5 300Q334 300 334 298.5Q334 297 333.5 297Q333 297 332.5 292.5Q332 288 331.5 288Q331 288 331 286.5Q331 285 330.5 285Q330 285 330 283Q330 281 329.5 281Q329 281 329 279Q329 277 328.5 277Q328 277 328 275Q328 273 327.5 273Q327 273 327 271Q327 269 326.5 269Q326 269 326 267Q326 265 325.5 265Q325 265 325 263.5Q325 262 324.5 262Q324 262 324 260Q324 258 323.5 258Q323 258 323 254.5Q323 251 323.5 251Q324 251 324 249.5Q324 248 324.5 248Q325 248 326 245Q327 242 327.5 242Q328 242 328 240.5Q328 239 329 238.5Q330 238 330 237Q330 236 330.5 236Q331 236 331.5 234Q332 232 333 231.5Q334 231 334 230Q334 229 335 228.5Q336 228 336 227Q336 226 336.5 226Q337 226 337 225.5Q337 225 340 222.5Q343 220 343 219Q343 218 344 218Q345 218 345 217.5Q345 217 345.5 217Q346 217 347.5 215Q349 213 350 213Q351 213 351.5 212Q352 211 353 211Q354 211 354 210.5Q354 210 355 210Q356 210 356 209.5Q356 209 359 208Q362 207 362 206.5Q362 206 365 205.5Q368 205 368 204.5Q368 204 370.5 204Q373 204 373 203.5Z"
  },
  {
    name: "yellow-4",
    fill: "yellow",
    d: "M530 206.5L530 205L536.5 205Q543 205 543 205.5Q543 206 548.5 206Q554 206 554 206.5Q554 207 554.5 207Q555 207 555 208Q555 209 555.5 209Q556 209 556 210Q556 211 556.5 211Q557 211 557 212Q557 213 557.5 213Q558 213 558 214.5Q558 216 558.5 216Q559 216 560 219Q561 222 562 222.5Q563 223 563 224.5Q563 226 563.5 226Q564 226 564 227Q564 228 564.5 228Q565 228 565 229Q565 230 565.5 230Q566 230 566 231Q566 232 566.5 232Q567 232 567 233Q567 234 567.5 234Q568 234 568 235Q568 236 568.5 236Q569 236 569 237Q569 238 569.5 238Q570 238 570 239Q570 240 570.5 240Q571 240 571 241Q571 242 571.5 242Q572 242 572 243Q572 244 572.5 244Q573 244 573 245Q573 246 573.5 246Q574 246 574 247Q574 248 574.5 248Q575 248 575 249Q575 250 575.5 250Q576 250 576 251Q576 252 576.5 252Q577 252 577 253Q577 254 577.5 254Q578 254 578 255Q578 256 578.5 256Q579 256 579 257Q579 258 579.5 258Q580 258 580 259Q580 260 580.5 260Q581 260 581 261Q581 262 581.5 262Q582 262 582.5 263.5Q583 265 583.5 265Q584 265 584 259.5Q584 254 584.5 254Q585 254 585.5 235Q586 216 586.5 216Q587 216 587 212.5Q587 209 587.5 209Q588 209 587.5 208L587 207L589.5 207Q592 207 592 207.5Q592 208 604.5 208Q617 208 617 208.5Q617 209 617.5 209Q618 209 618 221.5Q618 234 617.5 234Q617 234 617 288.5Q617 343 616.5 343Q616 343 616 355L616 367L600 367L584 367L584 366Q584 365 583 364.5Q582 364 582 363Q582 362 581.5 362Q581 362 581 361Q581 360 580.5 360Q580 360 580 358.5Q580 357 579 356.5Q578 356 578 354.5Q578 353 577 352.5Q576 352 576 351Q576 350 575.5 350Q575 350 575 349Q575 348 574.5 348Q574 348 574 347Q574 346 573.5 346Q573 346 573 345Q573 344 572.5 344Q572 344 572 343Q572 342 571.5 342Q571 342 571 341Q571 340 570.5 340Q570 340 570 339Q570 338 569.5 338Q569 338 569 337Q569 336 568.5 336Q568 336 568 335Q568 334 567.5 334Q567 334 567 333Q567 332 566.5 332Q566 332 566 331Q566 330 565.5 330Q565 330 565 329Q565 328 564.5 328Q564 328 563.5 326.5Q563 325 562.5 325Q562 325 562 328.5Q562 332 561.5 332Q561 332 561 336Q561 340 560.5 340Q560 340 560 344Q560 348 559.5 348Q559 348 559 352Q559 356 558.5 356Q558 356 558 360.5Q558 365 557.5 365Q557 365 557 366L557 367L534.5 367L512 367L512 365.5Q512 364 512.5 364Q513 364 513 359Q513 354 513.5 354Q514 354 514 353Q514 352 515 352Q516 352 516.5 351Q517 350 518 350Q519 350 519.5 349Q520 348 521 348Q522 348 523 346.5Q524 345 525 345Q526 345 526 344.5Q526 344 526.5 344Q527 344 527 343.5Q527 343 527.5 343Q528 343 528 342.5Q528 342 528.5 342Q529 342 529 341.5Q529 341 532 338.5Q535 336 535 335Q535 334 536.5 333Q538 332 538 331Q538 330 539 329.5Q540 329 540 328Q540 327 541 326.5Q542 326 542 325Q542 324 542.5 324Q543 324 544 321Q545 318 545.5 318Q546 318 546.5 315Q547 312 547.5 312Q548 312 548 310.5Q548 309 548.5 309Q549 309 549 307Q549 305 549.5 305Q550 305 550 302.5Q550 300 550.5 300Q551 300 551 289.5Q551 279 550.5 279Q550 279 550 276.5Q550 274 549.5 274Q549 274 549 272Q549 270 548.5 270Q548 270 547.5 267Q547 264 546.5 264Q546 264 546 262.5Q546 261 545.5 261Q545 261 545 260Q545 259 544.5 259Q544 259 543 256Q542 253 541.5 253Q541 253 540.5 251.5Q540 250 539 249.5Q538 249 538 248Q538 247 536.5 246Q535 245 535 244Q535 243 534.5 243Q534 243 534 242.5Q534 242 533.5 242Q533 242 533 241.5Q533 241 532.5 241Q532 241 532 240.5Q532 240 529 237.5Q526 235 526 234.5Q526 234 526.5 234Q527 234 527 229.5Q527 225 527.5 225Q528 225 528 220.5Q528 216 528.5 216Q529 216 529 212Q529 208 529.5 208Q530 208 530 206.5Z"
  },
  {
    name: "yellow-5",
    fill: "yellow",
    d: "M214 223.5Q214 223 213.5 223Q213 223 213 225.5Q213 228 212.5 228Q212 228 212 234Q212 240 211.5 240Q211 240 210.5 250L210 260L213.5 259.5Q217 259 217.5 258Q218 257 219 257Q220 257 220 256.5Q220 256 221.5 255Q223 254 223 253Q223 252 223.5 252Q224 252 224 251Q224 250 224.5 250Q225 250 225 248.5Q225 247 225.5 247Q226 247 226 244.5Q226 242 226.5 242Q227 242 227 239Q227 236 226.5 236Q226 236 226 234Q226 232 225.5 232Q225 232 225 231Q225 230 224.5 230Q224 230 222 227.5Q220 225 219 225Q218 225 218 224.5Q218 224 216 224Q214 224 214 223.5Z"
  },
  {
    name: "yellow-6",
    fill: "yellow",
    d: "M117 229.5Q112 229 111.5 229Q111 229 111 230Q111 231 111.5 231Q112 231 112 234.5Q112 238 112.5 238Q113 238 113 241Q113 244 113.5 244Q114 244 114.5 250Q115 256 115.5 256Q116 256 116 259Q116 262 116.5 262Q117 262 117 265.5Q117 269 117.5 269Q118 269 118 272Q118 275 118.5 275Q119 275 119.5 281Q120 287 120.5 287Q121 287 121 288Q121 289 122 289Q123 289 123 288.5Q123 288 125.5 288Q128 288 128 287.5Q128 287 130.5 286.5Q133 286 133 285.5Q133 285 134 285Q135 285 135.5 284Q136 283 137 283Q138 283 138 282.5Q138 282 138.5 282Q139 282 139 281.5Q139 281 142 278.5Q145 276 145 275Q145 274 145.5 274Q146 274 146 273Q146 272 146.5 272Q147 272 147 270.5Q147 269 147.5 269Q148 269 148 262Q148 255 147.5 255Q147 255 147 253Q147 251 146.5 251Q146 251 146 249.5Q146 248 145.5 248Q145 248 144.5 246Q144 244 143.5 244Q143 244 143 243.5Q143 243 142.5 243Q142 243 142 242.5Q142 242 141.5 242Q141 242 138.5 239Q136 236 135 236Q134 236 133.5 235Q133 234 132 234Q131 234 131 233.5Q131 233 130 233Q129 233 129 232.5Q129 232 127.5 232Q126 232 126 231.5Q126 231 124 231Q122 231 122 230.5Q122 230 117 229.5Z"
  },
  {
    name: "yellow-7",
    fill: "yellow",
    d: "M281.5 238Q281 238 280.5 238Q280 238 280 243Q280 248 279.5 248Q279 248 279 253Q279 258 278.5 258Q278 258 278 264Q278 270 277.5 270Q277 270 277 271Q277 272 277.5 272Q278 272 278 272.5Q278 273 282.5 273L287 273L286.5 268Q286 263 285.5 263Q285 263 285 259.5Q285 256 284.5 256Q284 256 284 253Q284 250 283.5 250Q283 250 283 247Q283 244 282.5 244Q282 244 282 241Q282 238 281.5 238Z"
  },
  {
    name: "red-8",
    fill: "red",
    d: "M902 166.5Q902 166 903 166L904 166L904 169.5Q904 173 903.5 173Q903 173 903 175.5Q903 178 902.5 178Q902 178 902 181Q902 184 901.5 184Q901 184 901 186.5Q901 189 900.5 189Q900 189 900 192Q900 195 899.5 195Q899 195 899 197.5Q899 200 898.5 200Q898 200 898 203Q898 206 897.5 206Q897 206 897 208Q897 210 896.5 210Q896 210 896 213.5Q896 217 895.5 217Q895 217 895 219Q895 221 894.5 221Q894 221 894 224Q894 227 893.5 227Q893 227 893 229.5Q893 232 892.5 232Q892 232 892 235Q892 238 891.5 238Q891 238 891 240.5Q891 243 890.5 243Q890 243 890 246Q890 249 889.5 249Q889 249 889 251.5Q889 254 888.5 254Q888 254 888 257Q888 260 887.5 260Q887 260 887 262Q887 264 886.5 264Q886 264 886 267Q886 270 885.5 270Q885 270 885 272.5Q885 275 884.5 275Q884 275 884 278Q884 281 883.5 281Q883 281 883 283.5Q883 286 882.5 286Q882 286 882 289Q882 292 881.5 292Q881 292 881 294Q881 296 880.5 296Q880 296 880 299L880 302L884 302Q888 302 888 301.5Q888 301 894 300.5Q900 300 900 299.5Q900 299 902 299Q904 299 904 298.5Q904 298 908 298Q912 298 912 297.5Q912 297 913.5 297Q915 297 915 297.5Q915 298 915.5 298Q916 298 916 298.5Q916 299 915.5 299Q915 299 915 301Q915 303 914.5 303Q914 303 913.5 307.5Q913 312 912.5 312Q912 312 912 315.5Q912 319 911.5 319Q911 319 911 321Q911 323 910.5 323Q910 323 909.5 327.5Q909 332 908.5 332Q908 332 908 335Q908 338 907.5 338Q907 338 907 340Q907 342 906.5 342Q906 342 906 344.5Q906 347 905.5 347Q905 347 905 349.5Q905 352 904.5 352Q904 352 903.5 356.5Q903 361 902.5 361Q902 361 901.5 362Q901 363 900 363Q899 363 899 362.5Q899 362 870 362Q841 362 841 362.5Q841 363 840 363Q839 363 839 362.5Q839 362 838 362Q837 362 837 361Q837 360 837.5 360Q838 360 838.5 353.5Q839 347 839.5 347Q840 347 840.5 346L841 345L849 344L857 343L857.5 341.5Q858 340 858.5 340Q859 340 859.5 334Q860 328 860.5 328Q861 328 861.5 322Q862 316 862.5 316Q863 316 863 313Q863 310 863.5 310Q864 310 864 306.5Q864 303 864.5 303Q865 303 865 300.5Q865 298 865.5 298Q866 298 866.5 292Q867 286 867.5 286Q868 286 868.5 279L869 272L864 272.5Q859 273 859 273.5Q859 274 855 274L851 274L851 272.5Q851 271 851.5 271Q852 271 852 267Q852 263 852.5 263Q853 263 853 260.5Q853 258 853.5 258Q854 258 854 254.5Q854 251 854.5 251Q855 251 855 248.5Q855 246 855.5 246Q856 246 856.5 239.5Q857 233 857.5 233Q858 233 858 229.5Q858 226 858.5 226Q859 226 859 223.5Q859 221 859.5 221Q860 221 860 217Q860 213 860.5 213Q861 213 861.5 207Q862 201 862.5 201Q863 201 863 198.5Q863 196 863.5 196Q864 196 864 192.5Q864 189 864.5 189Q865 189 865 186.5Q865 184 865.5 184Q866 184 866 180.5Q866 177 866.5 177Q867 177 867.5 176Q868 175 869.5 175Q871 175 871 174.5Q871 174 873.5 174Q876 174 876 173.5Q876 173 877.5 173Q879 173 879 172.5Q879 172 881 172Q883 172 883 171.5Q883 171 884.5 171Q886 171 886 170.5Q886 170 888.5 170Q891 170 891 169.5Q891 169 892.5 169Q894 169 894 168.5Q894 168 896.5 168Q899 168 899 167.5Q899 167 900.5 167Q902 167 902 166.5Z"
  },
  {
    name: "red-9",
    fill: "red",
    d: "M829 184.5Q829 184 830.5 184L832 184L832 190.5Q832 197 831.5 197Q831 197 831 201.5Q831 206 830.5 206Q830 206 830 211.5Q830 217 829.5 217Q829 217 829 222.5Q829 228 828.5 228Q828 228 828 233.5Q828 239 827.5 239Q827 239 826.5 250Q826 261 825.5 261Q825 261 825 265Q825 269 824.5 269Q824 269 824 274.5Q824 280 823.5 280Q823 280 823 282L823 284L824.5 284.5Q826 285 826 284.5Q826 284 829.5 284Q833 284 833 283.5Q833 283 835.5 283Q838 283 838 282.5Q838 282 842 282Q846 282 846 281.5Q846 281 848 281Q850 281 850 280.5Q850 280 854 280Q858 280 858 279.5Q858 279 860 279L862 279L862 282Q862 285 861.5 285Q861 285 860.5 291.5Q860 298 859.5 298Q859 298 859 300.5Q859 303 858.5 303Q858 303 858 306.5Q858 310 857.5 310Q857 310 857 312.5Q857 315 856.5 315Q856 315 856 318Q856 321 855.5 321Q855 321 855 324Q855 327 854.5 327Q854 327 853.5 332L853 337L852 337Q851 337 851 337.5Q851 338 847.5 338Q844 338 844 338.5Q844 339 841 339Q838 339 838 339.5Q838 340 834.5 340Q831 340 831 340.5Q831 341 828.5 341Q826 341 826 341.5Q826 342 822 342Q818 342 818 342.5Q818 343 813 343.5Q808 344 808 343.5Q808 343 807.5 343Q807 343 807 341Q807 339 806.5 339Q806 339 805.5 334Q805 329 804.5 329Q804 329 804 326Q804 323 803.5 323Q803 323 803 321Q803 319 802.5 319Q802 319 802 316Q802 313 801.5 313Q801 313 801 311Q801 309 800.5 309Q800 309 799.5 304Q799 299 798.5 299Q798 299 798 296Q798 293 797.5 293Q797 293 797 290.5Q797 288 796.5 288Q796 288 796 285Q796 282 795.5 282Q795 282 795 280.5Q795 279 794.5 279Q794 279 794 275.5Q794 272 793.5 272Q793 272 793.5 258Q794 244 794.5 244Q795 244 795 238.5Q795 233 795.5 233Q796 233 796.5 221Q797 209 797.5 209Q798 209 798 201.5Q798 194 798.5 194Q799 194 799 192L799 190L801.5 190Q804 190 804 189.5Q804 189 806 189Q808 189 808 188.5Q808 188 811.5 188Q815 188 815 187.5Q815 187 820 186.5Q825 186 825 185.5Q825 185 827 185Q829 185 829 184.5Z"
  },
  {
    name: "red-10",
    fill: "red",
    d: "M762 196.5Q762 196 767.5 196L773 196L773 197.5Q773 199 773.5 199Q774 199 774 202.5Q774 206 774.5 206Q775 206 775 207.5Q775 209 775.5 209Q776 209 776 212.5Q776 216 776.5 216Q777 216 777 218Q777 220 777.5 220Q778 220 778 223Q778 226 778.5 226Q779 226 779.5 231Q780 236 780.5 236Q781 236 781 238Q781 240 781.5 240Q782 240 782 243Q782 246 782.5 246Q783 246 783 248.5Q783 251 783.5 251Q784 251 784 254Q784 257 784.5 257Q785 257 785 259Q785 261 785.5 261Q786 261 786 264.5Q786 268 786.5 268Q787 268 787.5 273Q788 278 788.5 278Q789 278 789 280Q789 282 789.5 282Q790 282 790 285Q790 288 790.5 288Q791 288 791 290.5Q791 293 791.5 293Q792 293 792 296Q792 299 792.5 299Q793 299 793 301Q793 303 793.5 303Q794 303 794 306.5Q794 310 794.5 310Q795 310 795 312Q795 314 795.5 314Q796 314 796 317.5Q796 321 796.5 321Q797 321 797 323Q797 325 797.5 325Q798 325 798 328Q798 331 798.5 331Q799 331 799 333Q799 335 799.5 335Q800 335 800 338Q800 341 800.5 341Q801 341 801.5 346.5Q802 352 802.5 352Q803 352 803 354Q803 356 803.5 356Q804 356 804 357L804 358L798.5 358.5Q793 359 793 359.5Q793 360 788 360Q783 360 783 360.5Q783 361 779.5 361Q776 361 776 361.5Q776 362 771.5 362L767 362L766.5 355.5Q766 349 765.5 349Q765 349 765 345.5Q765 342 764.5 342Q764 342 764 337.5Q764 333 763.5 333Q763 333 763 329.5Q763 326 762.5 326Q762 326 762 321Q762 316 761.5 316Q761 316 760.5 314.5L760 313L752.5 313L745 313L745 314.5Q745 316 744.5 316Q744 316 744 320.5Q744 325 743.5 325Q743 325 743 328Q743 331 742.5 331Q742 331 742 335.5Q742 340 741.5 340Q741 340 741 343Q741 346 740.5 346Q740 346 740 351Q740 356 739.5 356Q739 356 738.5 361L738 366L736.5 366Q735 366 735 365.5Q735 365 731 365Q727 365 727 364.5Q727 364 720.5 364L714 364L713.5 363L713 362L714.5 361.5Q716 361 717.5 359Q719 357 720 357Q721 357 721.5 355.5Q722 354 723 354Q724 354 724.5 352.5Q725 351 726 350.5Q727 350 727 349Q727 348 727.5 348Q728 348 728 347Q728 346 728.5 346Q729 346 729 344.5Q729 343 729.5 343Q730 343 730 340.5Q730 338 730.5 338Q731 338 731 331.5Q731 325 730.5 325Q730 325 730 322Q730 319 729.5 319Q729 319 728.5 316Q728 313 727 312.5Q726 312 726 310.5Q726 309 725 308.5Q724 308 724 307Q724 306 723 305.5Q722 305 722 304Q722 303 721.5 303Q721 303 721 302.5Q721 302 718 299.5Q715 297 715 296.5Q715 296 715.5 296Q716 296 717 294.5Q718 293 719 293Q720 293 720 292.5Q720 292 723 289.5Q726 287 726 286Q726 285 727.5 284Q729 283 729 282Q729 281 729.5 281Q730 281 730 280Q730 279 730.5 279Q731 279 732 276Q733 273 733.5 273Q734 273 734 271.5Q734 270 734.5 270Q735 270 735 269Q735 268 735.5 268Q736 268 736.5 263Q737 258 737.5 258Q738 258 738 250.5Q738 243 737.5 243Q737 243 737 241Q737 239 736.5 239Q736 239 736 236.5Q736 234 735.5 234Q735 234 735 233Q735 232 734.5 232Q734 232 734 230.5Q734 229 733.5 229Q733 229 732 226Q731 223 730 222.5L729 222L729 218Q729 214 729.5 214Q730 214 730.5 208.5Q731 203 731.5 203Q732 203 732 201.5L732 200L738.5 199.5Q745 199 745 198.5Q745 198 750.5 198Q756 198 756 197.5Q756 197 759 197Q762 197 762 196.5Z"
  },
  {
    name: "red-11",
    fill: "red",
    d: "M664 203.5Q664 203 677.5 203.5Q691 204 691 204.5Q691 205 694.5 205.5Q698 206 698 206.5Q698 207 701 207.5Q704 208 704 208.5Q704 209 705 209Q706 209 706 209.5Q706 210 709 211Q712 212 712.5 213Q713 214 714 214Q715 214 715.5 215Q716 216 717 216Q718 216 718 217Q718 218 719 218Q720 218 720 219Q720 220 722 221.5Q724 223 724 224Q724 225 724.5 225Q725 225 725.5 226.5Q726 228 727 228.5Q728 229 728 230.5Q728 232 728.5 232Q729 232 729 233Q729 234 729.5 234Q730 234 730.5 238.5Q731 243 731.5 243Q732 243 732 251Q732 259 731.5 259Q731 259 731 261Q731 263 730.5 263Q730 263 730 265.5Q730 268 729.5 268Q729 268 729 269Q729 270 728.5 270Q728 270 728 271Q728 272 727.5 272Q727 272 726 275Q725 278 724.5 278Q724 278 724 279Q724 280 722 281.5Q720 283 720 284Q720 285 719.5 285Q719 285 718 286.5Q717 288 716 288Q715 288 714.5 289Q714 290 713 290Q712 290 711.5 291Q711 292 710 292Q709 292 709 292.5Q709 293 708 293Q707 293 707 293.5Q707 294 704.5 294.5L702 295L702 296L702 297L704.5 297.5Q707 298 707 298.5Q707 299 708.5 299.5Q710 300 711 301.5Q712 303 713 303Q714 303 714.5 304.5Q715 306 717 307.5Q719 309 719 310Q719 311 719.5 311Q720 311 720 312Q720 313 720.5 313Q721 313 721 314Q721 315 721.5 315Q722 315 722 316.5Q722 318 722.5 318Q723 318 723 319Q723 320 723.5 320Q724 320 724 323.5Q724 327 724.5 327Q725 327 724.5 334.5Q724 342 723.5 342Q723 342 722.5 344Q722 346 721.5 346Q721 346 721 346.5Q721 347 720.5 347Q720 347 720 347.5Q720 348 719.5 348Q719 348 719 348.5Q719 349 718.5 349Q718 349 718 349.5Q718 350 715 352.5Q712 355 712 355.5Q712 356 711 356Q710 356 710 356.5Q710 357 707 358Q704 359 704 359.5Q704 360 702.5 360Q701 360 701 360.5Q701 361 700 361Q699 361 699 361.5Q699 362 696.5 362Q694 362 694 362.5Q694 363 692 363Q690 363 690 363.5Q690 364 684.5 364Q679 364 679 364.5Q679 365 665.5 365L652 365L652 363Q652 361 651.5 361Q651 361 651 357Q651 353 650.5 353Q650 353 650 346.5Q650 340 649.5 340Q649 340 649 336Q649 332 648.5 332Q648 332 648 326Q648 320 647.5 320Q647 320 647 316Q647 312 646.5 312Q646 312 646 306Q646 300 645.5 300Q645 300 644.5 290Q644 280 643.5 280Q643 280 643 274.5Q643 269 642.5 269Q642 269 642 267L642 265L638 264.5L634 264L634 262.5Q634 261 633.5 261Q633 261 632.5 249Q632 237 631.5 237Q631 237 631 232.5Q631 228 630.5 228Q630 228 630 222Q630 216 629.5 216Q629 216 629 213.5Q629 211 629.5 211Q630 211 630 210.5Q630 210 631.5 210Q633 210 633 209.5Q633 209 634.5 209Q636 209 636 208.5Q636 208 640 207.5Q644 207 644 206.5Q644 206 649 205.5Q654 205 654 204.5Q654 204 659 204Q664 204 664 203.5Z"
  },
  {
    name: "red-12",
    fill: "red",
    d: "M675.5 248Q674 248 673.5 248Q673 248 673 252Q673 256 673.5 256Q674 256 674 264.5L674 273L675.5 273.5Q677 274 677 273.5Q677 273 680 272.5Q683 272 683 271.5Q683 271 684.5 270.5Q686 270 686 269Q686 268 687 267.5L688 267L688 261.5Q688 256 687.5 256Q687 256 687 255Q687 254 686.5 254Q686 254 685 252.5Q684 251 683 251Q682 251 682 250.5Q682 250 681 250Q680 250 680 249.5Q680 249 678.5 249Q677 249 677 248.5Q677 248 675.5 248Z"
  },
  {
    name: "red-13",
    fill: "red",
    d: "M754 257.5Q754 254 753.5 254Q753 254 753 255Q753 256 752.5 256Q752 256 752 261Q752 266 751.5 266Q751 266 751 269Q751 272 750.5 272Q750 272 750 276.5Q750 281 750.5 281Q751 281 751 281.5Q751 282 754 282L757 282L757 280Q757 278 756.5 278Q756 278 756 273Q756 268 755.5 268Q755 268 755 264.5Q755 261 754.5 261Q754 261 754 257.5Z"
  },
  {
    name: "red-14",
    fill: "red",
    d: "M679 312Q677 312 676.5 312Q676 312 676 321Q676 330 676.5 330Q677 330 677 331Q677 332 678.5 332Q680 332 680 331.5Q680 331 681.5 331Q683 331 683 330.5Q683 330 685.5 328L688 326L688 322Q688 318 687.5 318Q687 318 685 315.5Q683 313 682 313Q681 313 681 312.5Q681 312 679 312Z"
  }
];
var WORDMARK_GRADIENTS = {
  yellow: [
    {
      y: 125,
      color: "#fef305"
    },
    {
      y: 205,
      color: "#fef100"
    },
    {
      y: 270,
      color: "#fef100"
    },
    {
      y: 320,
      color: "#ddb800"
    },
    {
      y: 360,
      color: "#bc8800"
    }
  ],
  red: [
    {
      y: 205,
      color: "#e70113"
    },
    {
      y: 270,
      color: "#e60113"
    },
    {
      y: 320,
      color: "#b40f17"
    },
    {
      y: 360,
      color: "#940d15"
    }
  ]
};
var WORDMARK_FRANCE_GLYPHS = [
  "M0 0H9V3H3V5H8V8H3V12H0Z",
  "M12 0H18L21 3V6L18 8L22 12H18L15 8V12H12ZM15 3V5H18V3Z",
  "M26 0H30L34 12H31L30 9H26L25 12H22ZM28 3L27 6H29Z",
  "M36 0H39L43 7V0H46V12H43L39 5V12H36Z",
  "M51 0H58V3H52V9H58V12H51L49 10V2Z",
  "M61 0H70V3H64V5H69V8H64V9H70V12H61Z"
];
var WORDMARK_LIGHTNING = "M1028 103L954 250L1000 240L925 378L1080 220L1017 233L1085 115Z";
var WORDMARK_FRANCE_RIBBON = "M688 387L1067 381L1047 456L666 460Z";
var WORDMARK_FRANCE_TRANSFORM = "translate(708 396) skewX(-12) scale(4.5)";
var WORDMARK_CLOUD_TRANSFORM = "translate(402 248) scale(.13)";
function renderWordmarkCloud(prefix) {
  return corpsNuage(KINTO_UN_ILLUSTRATION, prefix);
}
function renderWordmarkArtwork(prefix) {
  const gradients = ["yellow", "red"].map((fill) => `<linearGradient id="${prefix}-${fill}" gradientUnits="userSpaceOnUse" x1="0" y1="125" x2="0" y2="360">${WORDMARK_GRADIENTS[fill].map(({ y, color }) => `<stop offset="${((y - 125) / 235).toFixed(5)}" stop-color="${color}"/>`).join("")}</linearGradient>`).join("");
  const paths = ["yellow", "red"].map((fill) => ({
    fill,
    d: WORDMARK_LETTERS.filter((letter) => letter.fill === fill).map(({ d }) => d).join("")
  }));
  const halo = paths.map(({ d }) => `<path d="${d}" fill="none" stroke="white" stroke-width="36"/>`).join("");
  const letters = paths.map(({ fill, d }) => `<path fill="url(#${prefix}-${fill})" d="${d}" stroke="${WORDMARK_COLORS.ink}" stroke-width="24" paint-order="stroke fill"/>`).join("");
  const franceLetters = WORDMARK_FRANCE_GLYPHS.map((d) => `<path d="${d}"/>`).join("");
  return `<defs>${gradients}</defs><g stroke-linejoin="round" fill-rule="evenodd">${halo}${letters}<path d="${WORDMARK_LIGHTNING}" fill="${WORDMARK_COLORS.yellow}" stroke="white" stroke-width="28"/><path d="${WORDMARK_LIGHTNING}" fill="url(#${prefix}-yellow)" stroke="${WORDMARK_COLORS.ink}" stroke-width="16"/><g transform="${WORDMARK_CLOUD_TRANSFORM}">${renderWordmarkCloud(`${prefix}-cloud`)}</g><path d="${WORDMARK_FRANCE_RIBBON}" fill="${WORDMARK_COLORS.yellow}" stroke="white" stroke-width="20"/><path d="${WORDMARK_FRANCE_RIBBON}" fill="${WORDMARK_COLORS.yellow}" stroke="${WORDMARK_COLORS.ink}" stroke-width="10"/><g transform="${WORDMARK_FRANCE_TRANSFORM}" fill="${WORDMARK_COLORS.ink}">${franceLetters}</g></g>`;
}
function renderDragonBallWordmark() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${WORDMARK_VIEWBOX}" role="img" aria-labelledby="title"><title id="title">Dragon Ball France</title>${renderWordmarkArtwork("dragon-wordmark")}</svg>
`;
}

// packages/ui/src/toriyama-svg/render.ts
var PUBLIC_ASSET_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, If-Range, If-None-Match",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, ETag",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "X-Content-Type-Options": "nosniff"
};
function clampInt(raw, fallback, min, max) {
  if (!raw)
    return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n))
    return fallback;
  return Math.min(max, Math.max(min, n));
}
function escapeAttr2(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
function renderDragonBallSphereSvg(starsInput = 4, size = 512) {
  const n = nombreEtoiles(starsInput);
  const gid = `db-sphere-${n}`;
  const stops = SPHERE_DEGRADE.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join("");
  const stars = etoilesSphere(n).map((points) => `<polygon points="${points}" fill="${SPHERE_ROUGE_ETOILE}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPHERE_BOITE} ${SPHERE_BOITE}" width="${size}" height="${size}" role="img" aria-label="Dragon Ball ${n} stars">` + `<defs><radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fx="${SPHERE_FOYER.x}" fy="${SPHERE_FOYER.y}">${stops}</radialGradient></defs>` + `<circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_EXT}" fill="${SPHERE_ENCRE}"/>` + `<circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fill="url(#${gid})"/>` + `${stars}</svg>
`;
}
function renderEmblemSvg(name, size = 256) {
  const key = name.toLowerCase().trim();
  const emblem = EMBLEMS[key];
  if (!emblem)
    return null;
  const paths = emblem.paths.map((p) => {
    const attrs = [
      `d="${p.d}"`,
      p.fill ? `fill="${p.fill}"` : `fill="none"`,
      p.stroke ? `stroke="${p.stroke}"` : "",
      p.strokeWidth ? `stroke-width="${p.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"` : ""
    ].filter(Boolean).join(" ");
    return `<path ${attrs}/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${emblem.viewBox}" width="${size}" height="${size}" role="img" aria-label="${escapeAttr2(emblem.id)}">${paths}</svg>
`;
}
function renderToriyamaSvgAsset(asset, params) {
  const key = asset.toLowerCase().trim().replace(/\.svg$/, "");
  const size = clampInt(params.get("size"), 512, 16, 2048);
  const variant = (params.get("variant") ?? "illustration").toLowerCase();
  if (key === "wordmark") {
    return { id: "wordmark", svg: renderDragonBallWordmark() };
  }
  if (key === "dragon-ball" || key === "sphere") {
    const stars = clampInt(params.get("stars"), 4, 1, 7);
    return { id: `dragon-ball-${stars}`, svg: renderDragonBallSphereSvg(stars, size) };
  }
  if (key === "kinto-un" || key === "kintoun") {
    if (variant === "monochrome" || variant === "mask") {
      return { id: "kinto-un-monochrome", svg: svgMonochrome() };
    }
    if (variant === "icon" || variant === "icone") {
      return { id: "kinto-un-icon", svg: svgIcone3({ volutes: size >= 64 }) };
    }
    const n = KINTO_UN_ILLUSTRATION;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n.largeur} ${n.hauteur}" width="${size}" role="img" aria-label="Kinto-Un">${corpsNuage(n, "kt", size >= 64)}</svg>
`;
    return { id: "kinto-un-illustration", svg };
  }
  if (key === "senzu") {
    const svg = variant === "icon" || variant === "icone" ? svgIcone2(size) : svgIllustration2(size);
    return { id: `senzu-${variant}`, svg };
  }
  if (key === "potara") {
    const svg = variant === "icon" || variant === "icone" ? svgIcone(size) : svgIllustration(size);
    return { id: `potara-${variant}`, svg };
  }
  if (key === "emblem" || key === "emblems") {
    const name = params.get("name") ?? "kame";
    const svg = renderEmblemSvg(name, size);
    return svg ? { id: `emblem-${name.toLowerCase()}`, svg } : null;
  }
  const directEmblem = renderEmblemSvg(key, size);
  if (directEmblem) {
    return { id: `emblem-${key}`, svg: directEmblem };
  }
  const icon = getToriyamaIcon(key);
  if (icon) {
    const iconVariant = variant === "duotone" || variant === "ink" ? variant : "outline";
    const strokeRaw = params.get("stroke") ?? params.get("strokeWidth");
    const strokeWidth = strokeRaw ? Number.parseFloat(strokeRaw) : undefined;
    const svg = renderToriyamaIconSvg(icon.id, {
      size: clampInt(params.get("size"), 64, 12, 2048),
      variant: iconVariant,
      strokeWidth: Number.isFinite(strokeWidth) ? strokeWidth : undefined,
      color: params.get("color") ?? undefined,
      accentColor: params.get("accent") ?? undefined
    });
    if (svg)
      return { id: `icon-${icon.id}`, svg };
  }
  return null;
}
function listToriyamaSvgCatalog(basePath = "/api/assets/toriyama-svg") {
  const prefix = basePath.replace(/\/+$/, "");
  const icons = listToriyamaIcons().map((icon) => ({
    id: icon.id,
    label: icon.label,
    labelJa: icon.labelJa,
    category: icon.category,
    volume: icon.volume,
    chapter: icon.chapter,
    tags: icon.tags,
    url: `${prefix}/${icon.id}?size=64&variant=duotone`,
    params: [
      "size=12..2048",
      "variant=outline|duotone|ink",
      "stroke=0.5..4",
      "color=hex|currentColor",
      "accent=hex"
    ]
  }));
  return {
    assets: [
      { id: "wordmark", url: `${prefix}/wordmark`, params: [] },
      {
        id: "dragon-ball",
        url: `${prefix}/dragon-ball?stars=4&size=512`,
        params: ["stars=1..7", "size=16..2048"]
      },
      {
        id: "kinto-un",
        url: `${prefix}/kinto-un?variant=icon&size=512`,
        params: ["variant=illustration|icon|monochrome", "size=16..2048"]
      },
      {
        id: "senzu",
        url: `${prefix}/senzu?variant=illustration&size=480`,
        params: ["variant=illustration|icon", "size=16..2048"]
      },
      {
        id: "potara",
        url: `${prefix}/potara?variant=illustration&size=320`,
        params: ["variant=illustration|icon", "size=16..2048"]
      },
      {
        id: "emblem",
        url: `${prefix}/emblem?name=kame&size=256`,
        names: Object.keys(EMBLEMS),
        params: [`name=${Object.keys(EMBLEMS).join("|")}`, "size=16..2048"]
      }
    ],
    iconCount: icons.length,
    icons
  };
}
function resolveApprovedMediaUrl(raw, opts) {
  if (!raw)
    return null;
  const trimmed = raw.trim();
  if (!trimmed)
    return null;
  if (trimmed.startsWith("/")) {
    if (trimmed.includes("..") || trimmed.includes("\\"))
      return null;
    if (trimmed.startsWith("/api/wiki-assets/") || trimmed.startsWith("/api/ext-image/")) {
      return `${opts.siteOrigin.replace(/\/+$/, "")}${trimmed}`;
    }
    return `${opts.cdnOrigin.replace(/\/+$/, "")}${trimmed}`;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:")
      return null;
    if (!opts.allowedHosts.has(u.hostname))
      return null;
    return u.toString();
  } catch {
    return null;
  }
}
function parseCropBox(params) {
  const x = Number(params.get("x") ?? "0");
  const y = Number(params.get("y") ?? "0");
  const w = Number(params.get("w") ?? "1");
  const h = Number(params.get("h") ?? "1");
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h) || x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1.0001 || y + h > 1.0001) {
    return null;
  }
  const style = params.get("style") === "icon" ? "icon" : "panel";
  const width = clampInt(params.get("width"), style === "icon" ? 256 : 800, 32, 2048);
  const height = style === "icon" ? clampInt(params.get("height"), width, 32, 2048) : clampInt(params.get("height"), Math.max(32, Math.round(width * h / w)), 32, 2048);
  const defaultRadius = style === "icon" ? Math.round(Math.min(width, height) * 0.22) : 0;
  const radius = clampInt(params.get("radius"), defaultRadius, 0, Math.round(Math.min(width, height) / 2));
  const inkBorder = style === "icon" ? params.get("inkBorder") !== "0" && params.get("inkBorder") !== "false" : params.get("inkBorder") === "1" || params.get("inkBorder") === "true";
  return { x, y, w, h, width, height, radius, inkBorder, style };
}
function renderCroppedPanelSvg(sourceUrl, box) {
  const fullW = Math.round(box.width / box.w);
  const fullH = Math.round(box.height / box.h);
  const offsetX = -Math.round(box.x * fullW);
  const offsetY = -Math.round(box.y * fullH);
  const clipId = "panel-crop-clip";
  const strokeW = box.style === "icon" ? Math.max(3, Math.round(box.width * 0.03)) : 4;
  const inset = strokeW / 2;
  const border = box.inkBorder ? `<rect x="${inset}" y="${inset}" width="${box.width - strokeW}" height="${box.height - strokeW}" rx="${box.radius}" fill="none" stroke="#131b08" stroke-width="${strokeW}"/>` : "";
  const label = box.style === "icon" ? "Dragon Ball manga panel icon" : "Dragon Ball panel cutout";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box.width} ${box.height}" width="${box.width}" height="${box.height}" role="img" aria-label="${label}">` + `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${box.width}" height="${box.height}" rx="${box.radius}"/></clipPath></defs>` + `<g clip-path="url(#${clipId})"><image href="${escapeAttr2(sourceUrl)}" x="${offsetX}" y="${offsetY}" width="${fullW}" height="${fullH}" preserveAspectRatio="none"/></g>` + `${border}</svg>
`;
}
// packages/ui/src/toriyama-svg/compose.ts
var PALETTES = {
  nuit: {
    bg: "#090808",
    surface: "#141210",
    surfaceAlt: "#1D1916",
    border: "#2E2721",
    ink: "#F5F0EB",
    inkMuted: "#A89F96",
    accent: "#FF850D",
    accentSoft: "#2A1B0E",
    chipBg: "#1F1B17",
    chipText: "#F5D0A9"
  },
  jour: {
    bg: "#FAF6F0",
    surface: "#FFFFFF",
    surfaceAlt: "#F3ECE2",
    border: "#DFD5C7",
    ink: "#171412",
    inkMuted: "#5C5349",
    accent: "#C44D00",
    accentSoft: "#FCECE0",
    chipBg: "#EFE6D8",
    chipText: "#7C3100"
  }
};
var SAFE_DATA_IMAGE_URI = /^data:image\/(?:png|jpe?g|webp|avif|gif);base64,[A-Za-z0-9+/=]+$/i;
function safeImageHref(raw) {
  if (!raw)
    return null;
  const trimmed = raw.trim();
  if (!trimmed)
    return null;
  if (SAFE_DATA_IMAGE_URI.test(trimmed))
    return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//"))
    return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:")
      return parsed.toString();
  } catch {
    return null;
  }
  return null;
}
function esc(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function wrapText(input, maxChars, maxLines) {
  const clean = input.replace(/\s+/g, " ").trim();
  if (!clean)
    return [];
  const words = clean.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current)
        lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}\u2026` : word;
      if (lines.length === maxLines - 1)
        break;
    }
  }
  if (current && lines.length < maxLines)
    lines.push(current);
  if (lines.length === maxLines) {
    const joined = lines.join(" ");
    if (joined.length < clean.length) {
      const last = lines[maxLines - 1] ?? "";
      lines[maxLines - 1] = last.length >= maxChars ? `${last.slice(0, maxChars - 1)}\u2026` : `${last}\u2026`;
    }
  }
  return lines;
}
function stripOuterSvg(svg) {
  const vbMatch = svg.match(/viewBox="([^"]+)"/i);
  const viewBox = vbMatch?.[1] ?? "0 0 100 100";
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/i, "").replace(/<\/svg>\s*$/i, "").trim();
  return { viewBox, inner };
}
function renderContextCardSvg(bundle, options = {}) {
  const theme = options.theme === "jour" ? "jour" : "nuit";
  const layout = options.layout === "poster" || options.layout === "sheet" ? options.layout : "card";
  const p = PALETTES[theme];
  const { entity, assets } = bundle;
  const width = layout === "poster" ? 900 : 1200;
  const height = layout === "poster" ? 1200 : layout === "sheet" ? 900 : 630;
  const primaryImage = assets.byKind.image[0] ?? null;
  const imageHref = safeImageHref(options.embeddedImageDataUri) || safeImageHref(primaryImage?.url);
  const badgeParams = new URLSearchParams;
  badgeParams.set("size", "96");
  if (options.badgeStars)
    badgeParams.set("stars", String(options.badgeStars));
  const badgeRendered = renderToriyamaSvgAsset(options.badgeAsset || "dragon-ball", badgeParams) ?? renderToriyamaSvgAsset("dragon-ball", badgeParams);
  const badgeInner = badgeRendered ? stripOuterSvg(badgeRendered.svg) : null;
  const titleLines = wrapText(entity.title, layout === "poster" ? 28 : 26, 2);
  const descLines = wrapText(entity.description || entity.subtitle || "Dragon Ball verified asset bundle", layout === "poster" ? 56 : 52, layout === "card" ? 3 : 4);
  const facts = entity.facts.slice(0, layout === "card" ? 4 : 6);
  const kindBadges = [
    { kind: "image", label: "IMG", count: assets.counts.image },
    { kind: "video", label: "VID", count: assets.counts.video },
    { kind: "svg", label: "SVG", count: assets.counts.svg },
    { kind: "audio", label: "AUD", count: assets.counts.audio }
  ];
  const mediaBox = layout === "poster" ? { x: 48, y: 112, w: 804, h: 500 } : { x: 48, y: 108, w: 410, h: 420 };
  const textX = layout === "poster" ? 48 : 494;
  const textY = layout === "poster" ? 656 : 138;
  const mediaElement = imageHref ? `<g clip-path="url(#media-clip)">` + `<rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" fill="${p.surfaceAlt}"/>` + `<image href="${esc(imageHref)}" x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" preserveAspectRatio="xMidYMid slice"/>` + `</g>` : `<g>` + `<rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" rx="18" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="2"/>` + (badgeInner ? `<svg x="${mediaBox.x + Math.round((mediaBox.w - 180) / 2)}" y="${mediaBox.y + Math.round((mediaBox.h - 180) / 2)}" width="180" height="180" viewBox="${esc(badgeInner.viewBox)}">${badgeInner.inner}</svg>` : "") + `</g>`;
  const titleSvg = titleLines.map((line, idx) => `<text x="${textX}" y="${textY + 46 + idx * 48}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="40" font-weight="800" fill="${p.ink}">${esc(line)}</text>`).join("");
  const afterTitleY = textY + 46 + titleLines.length * 48;
  const subtitleText = [entity.titleJa, entity.subtitle].filter(Boolean).join(" \xB7 ");
  const subtitleSvg = subtitleText ? `<text x="${textX}" y="${afterTitleY}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="18" font-weight="600" fill="${p.accent}">${esc(subtitleText.slice(0, 68))}</text>` : "";
  const descStartY = afterTitleY + (subtitleText ? 34 : 12);
  const descSvg = descLines.map((line, idx) => `<text x="${textX}" y="${descStartY + idx * 26}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="17" fill="${p.inkMuted}">${esc(line)}</text>`).join("");
  const factsStartY = descStartY + Math.max(1, descLines.length) * 26 + 24;
  const factCols = 2;
  const factColW = layout === "poster" ? 390 : 320;
  const factsSvg = facts.map((fact, i) => {
    const col = i % factCols;
    const row = Math.floor(i / factCols);
    const fx = textX + col * (factColW + 16);
    const fy = factsStartY + row * 56;
    return `<rect x="${fx}" y="${fy}" width="${factColW}" height="46" rx="10" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1"/>` + `<text x="${fx + 14}" y="${fy + 18}" font-family="'JetBrains Mono',monospace" font-size="11" font-weight="700" fill="${p.inkMuted}">${esc(fact.label.toUpperCase().slice(0, 24))}</text>` + `<text x="${fx + 14}" y="${fy + 36}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="15" font-weight="600" fill="${p.ink}">${esc(fact.value.slice(0, 32))}</text>`;
  }).join("");
  const sheetRowsSvg = layout === "sheet" ? (() => {
    const rows = assets.all.slice(0, 5);
    const baseY = 574;
    const header = `<text x="48" y="${baseY - 12}" font-family="'JetBrains Mono',monospace" font-size="13" font-weight="700" fill="${p.accent}">LINKED ASSETS (${assets.counts.total}) \u2014 CONTEXT &amp; PROVENANCE</text>`;
    const body = rows.map((a, idx) => {
      const ry = baseY + idx * 52;
      return `<rect x="48" y="${ry}" width="1104" height="44" rx="10" fill="${p.surface}" stroke="${p.border}" stroke-width="1"/>` + `<rect x="60" y="${ry + 10}" width="64" height="24" rx="6" fill="${p.accentSoft}"/>` + `<text x="92" y="${ry + 26}" text-anchor="middle" font-family="'JetBrains Mono',monospace" font-size="11" font-weight="700" fill="${p.accent}">${esc(a.kind.toUpperCase())}</text>` + `<text x="138" y="${ry + 27}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="14" font-weight="700" fill="${p.ink}">${esc(a.label.slice(0, 36))}</text>` + `<text x="450" y="${ry + 27}" font-family="'JetBrains Mono',monospace" font-size="12" fill="${p.inkMuted}">${esc(a.url.slice(0, 82))}</text>`;
    }).join("");
    return header + body;
  })() : "";
  const footerY = height - 42;
  const kindStripSvg = kindBadges.map((b, idx) => {
    const bx = 48 + idx * 108;
    return `<rect x="${bx}" y="${footerY - 22}" width="98" height="28" rx="8" fill="${b.count > 0 ? p.chipBg : p.surfaceAlt}" stroke="${p.border}" stroke-width="1"/>` + `<text x="${bx + 49}" y="${footerY - 4}" text-anchor="middle" font-family="'JetBrains Mono',monospace" font-size="12" font-weight="700" fill="${b.count > 0 ? p.chipText : p.inkMuted}">${b.label} ${b.count}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(entity.title)} \u2014 Shenron Dragon Ball Context Card">` + `<defs>` + `<clipPath id="media-clip"><rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" rx="18"/></clipPath>` + `</defs>` + `<rect width="${width}" height="${height}" fill="${p.bg}"/>` + `<rect x="20" y="20" width="${width - 40}" height="${height - 40}" rx="24" fill="${p.surface}" stroke="${p.border}" stroke-width="1.5"/>` + `<rect x="48" y="44" width="150" height="32" rx="16" fill="${p.accentSoft}" stroke="${p.accent}" stroke-width="1"/>` + `<text x="123" y="65" text-anchor="middle" font-family="'JetBrains Mono',monospace" font-size="12" font-weight="700" fill="${p.accent}">${esc(entity.type.toUpperCase())}</text>` + `<text x="214" y="65" font-family="'JetBrains Mono',monospace" font-size="13" fill="${p.inkMuted}">${esc([entity.series, entity.saga, entity.canon].filter(Boolean).join(" \xB7 ") || "dragonballfr.com")}</text>` + (badgeInner ? `<svg x="${width - 102}" y="36" width="52" height="52" viewBox="${esc(badgeInner.viewBox)}">${badgeInner.inner}</svg>` : "") + mediaElement + `<rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" rx="18" fill="none" stroke="${p.border}" stroke-width="1.5"/>` + titleSvg + subtitleSvg + descSvg + factsSvg + sheetRowsSvg + kindStripSvg + `<text x="${width - 48}" y="${footerY - 4}" text-anchor="end" font-family="'JetBrains Mono',monospace" font-size="12" fill="${p.inkMuted}">${esc(entity.webUrl.replace(/^https?:\/\//, ""))}</text>` + `</svg>
`;
}
// scripts/plugin/src/toriyama.ts
function svgSphere(n) {
  const k = nombreEtoiles(n);
  const gid = `db-sphere-${k}`;
  const arrets = SPHERE_DEGRADE.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
  const etoiles = etoilesSphere(k).map((p) => `<polygon points="${p}" fill="${SPHERE_ROUGE_ETOILE}"/>`).join(`
`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPHERE_BOITE} ${SPHERE_BOITE}" role="img" aria-labelledby="${gid}-t">
<title id="${gid}-t">Dragon Ball \xE0 ${k} \xE9toile${k > 1 ? "s" : ""}</title>
<defs><radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fx="${SPHERE_FOYER.x}" fy="${SPHERE_FOYER.y}">${arrets}</radialGradient></defs>
<circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_EXT}" fill="${SPHERE_ENCRE}"/>
<circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fill="url(#${gid})"/>
${etoiles}
</svg>
`;
}
function svgEtoile(R = 50, couleur = SPHERE_ROUGE_ETOILE) {
  const { viewBox, cx, cy } = etoileViewBox(R);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="${etoilePath(cx, cy, R)}" fill="${couleur}"/></svg>
`;
}
function mesures() {
  return {
    sphere: {
      boite: SPHERE_BOITE,
      rayonExterieur: SPHERE_R_EXT,
      rayonInterieur: SPHERE_R_INT,
      foyer: SPHERE_FOYER,
      degrade: SPHERE_DEGRADE,
      rougeEtoile: SPHERE_ROUGE_ETOILE,
      rayonEtoileUnique: SPHERE_R_ETOILE[1],
      note: "Seule la boule \xE0 une \xE9toile est mesur\xE9e ; la disposition des \xE9toiles 2 \xE0 7 est une mise en page non sourc\xE9e."
    },
    kintoUn: {
      couleurs: KINTO_UN_COULEURS,
      illustration: {
        largeur: KINTO_UN_ILLUSTRATION.largeur,
        hauteur: KINTO_UN_ILLUSTRATION.hauteur,
        traits: KINTO_UN_ILLUSTRATION.traits
      },
      icone: {
        largeur: KINTO_UN_ICONE.largeur,
        hauteur: KINTO_UN_ICONE.hauteur,
        traits: KINTO_UN_ICONE.traits
      }
    },
    couverture: {
      cadreCase: CADRE_CASE,
      nuage: NUAGE_MESURES,
      pastille: PASTILLE,
      etoileInterieur: ETOILE_INTERIEUR
    }
  };
}
function dessiner(args) {
  const [commande, variante] = args;
  switch (commande) {
    case "sphere":
      return svgSphere(Number(variante ?? 1));
    case "kinto-un":
      switch (variante ?? "illustration") {
        case "illustration":
          return svgIllustration3();
        case "icone":
          return svgIcone3();
        case "icone-petite":
          return svgIcone3({ volutes: false });
        case "maskable":
          return svgIcone3({ coins: 0, echelle: 0.8 });
        case "monochrome":
          return svgMonochrome();
        default:
          return null;
      }
    case "banc-nuage":
      return svgBancNuage();
    case "etoile":
      return svgEtoile(Number(variante ?? 50));
    case "mesures":
      return `${JSON.stringify(mesures(), null, 2)}
`;
    default:
      return null;
  }
}
if (import.meta.main) {
  const args = Bun.argv.slice(2);
  const iS = args.indexOf("--sortie");
  const sortie = iS >= 0 ? args[iS + 1] : undefined;
  const reste = iS >= 0 ? args.filter((_, i) => i !== iS && i !== iS + 1) : args;
  const contenu = dessiner(reste);
  if (!contenu) {
    console.error("usage : bun toriyama.js sphere <1-7> | kinto-un [illustration|icone|icone-petite|maskable|monochrome] | banc-nuage | etoile [R] | mesures [--sortie fichier]");
    process.exit(1);
  }
  if (sortie) {
    await Bun.write(sortie, contenu);
    console.error(`${sortie} \u2014 ${contenu.length} o`);
  } else
    process.stdout.write(contenu);
}
export {
  DRAGON_BALL_PARAM_LEN,
  EMBLEMS,
  KINTO_UN_PARAM_LEN,
  PUBLIC_ASSET_CORS,
  SPHERE_BOITE,
  SPHERE_CERNE,
  SPHERE_DEGRADE,
  SPHERE_ENCRE,
  SPHERE_ETOILES,
  SPHERE_FOYER,
  SPHERE_ROUGE_ETOILE,
  SPHERE_R_ETOILE,
  SPHERE_R_EXT,
  SPHERE_R_INT,
  TORIYAMA_ICON_SET,
  TORIYAMA_PALETTE,
  arcs,
  exports_couverture as couverture,
  dragonBallParams,
  etoilesSphere,
  getToriyamaIcon,
  exports_gohan_ultime as gohanUltime,
  inkStroke,
  exports_kinto_un as kintoUn,
  kintoUnParams,
  listToriyamaIcons,
  listToriyamaSvgCatalog,
  meche,
  mesures,
  mirrorX,
  modelParams,
  nombreEtoiles,
  ovale,
  parseCropBox,
  planDombre,
  exports_potara as potara,
  radialSpeedlines,
  renderContextCardSvg,
  renderCroppedPanelSvg,
  renderDragonBallSphereSvg,
  renderEmblemSvg,
  renderToriyamaIconSvg,
  renderToriyamaSvgAsset,
  resolveApprovedMediaUrl,
  roundTo,
  scouterBrackets,
  exports_senzu as senzu,
  starPoints,
  svgEtoile,
  svgSphere,
  volute
};
