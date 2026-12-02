// @bun
// Généré par scripts/plugin/build-references.ts — ne pas éditer.
// Sources : packages/ui/src/toriyama-svg/couverture.ts, packages/ui/src/toriyama-svg/emblems.ts, packages/ui/src/toriyama-svg/geometry.ts, packages/ui/src/toriyama-svg/gohan-ultime.ts, packages/ui/src/toriyama-svg/index.ts, packages/ui/src/toriyama-svg/kinto-un.ts, packages/ui/src/toriyama-svg/model3d.ts, packages/ui/src/toriyama-svg/palette.ts, packages/ui/src/toriyama-svg/potara.ts, packages/ui/src/toriyama-svg/senzu.ts, packages/ui/src/toriyama-svg/sphere.ts, scripts/plugin/src/toriyama.ts
// Révision : 987f6dd62 (2026-11-24)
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
      set: __exportSetter.bind(all, name),
    });
};

// packages/ui/src/toriyama-svg/potara.ts
var exports_potara = {};
__export(exports_potara, {
  POTARA_COULEURS: () => POTARA_COULEURS,
  POTARA_MESURES: () => POTARA_MESURES,
  corpsPotara: () => corpsPotara,
  svgIcone: () => svgIcone,
  svgIllustration: () => svgIllustration,
});

// packages/ui/src/toriyama-svg/senzu.ts
var exports_senzu = {};
__export(exports_senzu, {
  SENZU_COULEURS: () => SENZU_COULEURS,
  SENZU_MESURES: () => SENZU_MESURES,
  corpsIcone: () => corpsIcone,
  corpsSenzu: () => corpsSenzu,
  svgIcone: () => svgIcone2,
  svgIllustration: () => svgIllustration2,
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
  volute: () => volute,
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
  svgEmbleme: () => svgEmbleme,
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
  svgBancNuage: () => svgBancNuage,
});

// packages/ui/src/toriyama-svg/geometry.ts
var roundTo = (val, decimals = 1) => {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
};
function arcs(pts, fleches, ferme = true) {
  const n = pts.length;
  if (n === 0) return "";
  const fin = ferme ? n : n - 1;
  let d = `M${roundTo(pts[0][0])} ${roundTo(pts[0][1])}`;
  for (let i = 0; i < fin; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    const corde = Math.hypot(x2 - x1, y2 - y1);
    const h = fleches[i % fleches.length];
    const a = Math.max(1, Math.abs(h));
    const r = (corde * corde) / 4 / (2 * a) + a / 2;
    d += `A${roundTo(r)} ${roundTo(r)} 0 ${a > corde / 2 ? 1 : 0} ${h < 0 ? 0 : 1} ${roundTo(x2)} ${roundTo(y2)}`;
  }
  return ferme ? `${d}Z` : d;
}
function volute(depart, vers, r, tours = 1.2, sens = 1) {
  const dx = vers[0] - depart[0];
  const dy = vers[1] - depart[1];
  const l = Math.hypot(dx, dy) || 1;
  const cx = depart[0] + (dx / l) * r;
  const cy = depart[1] + (dy / l) * r;
  const a0 = Math.atan2(depart[1] - cy, depart[0] - cx);
  const pas = Math.ceil(tours * 12);
  let d = `M${roundTo(depart[0])} ${roundTo(depart[1])}`;
  for (let i = 1; i <= pas; i++) {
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
var inkStroke = (subjectWidth, percentage = 0.8) => roundTo((subjectWidth * percentage) / 100, 2);
function planDombre(contour, offset, width, attenuation = 0) {
  const [dx, dy] = offset;
  return contour.map(([x, y]) => [x + dx, y + dy + attenuation * (x / width)]);
}
var mirrorX = (pts, axisX) => pts.map(([x, y]) => [2 * axisX - x, y]);
function starPoints(cx, cy, outerR, innerRatio = 0.45) {
  const innerR = outerR * innerRatio;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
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
    `M ${r - c} ${b} L ${r} ${b} L ${r} ${b - c}`,
  ].join(" ");
}
function radialSpeedlines(cx, cy, innerRadius, outerRadius, count = 24) {
  const lines = [];
  const angleStep = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const jitter = (((i * 17) % 7) - 3) * 0.02;
    const angle = i * angleStep + jitter;
    const r1 = innerRadius + ((i * 13) % 5);
    const r2 = outerRadius - ((i * 19) % 8);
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
  for (let i = 0; i < OVALE_PAS; i++) {
    const t0 = (i / OVALE_PAS) * 2 * Math.PI;
    const t1 = ((i + 1) / OVALE_PAS) * 2 * Math.PI;
    const p0 = at(t0);
    const p1 = at(t1);
    const [dx, dy] = [p1[0] - p0[0], p1[1] - p0[1]];
    const l = Math.hypot(dx, dy);
    let h = 0;
    for (let k = 1; k < 16; k++) {
      const [x, y] = at(t0 + ((t1 - t0) * k) / 16);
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
    { x: -0.01, y: 0.31, long: 0.29, large: 0.17, angle: -41 },
  ],
  tigeLarge: 0.16,
  tigeLong: 0.6,
};
var POTARA_COULEURS = {
  sphere: "#ebc442",
  fente: "#beb7b3",
  encre: "#180c00",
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
  const fentes = m.fentes
    .map((f) => {
      const o = ovale(cx + f.x * R, cy + f.y * R, (f.long * D) / 2, (f.large * D) / 2);
      return `<path d="${arcs(o.pts, o.fleches)}" transform="rotate(${f.angle} ${roundTo(cx + f.x * R)} ${roundTo(cy + f.y * R)})" fill="${c.fente}" stroke="${c.encre}" stroke-width="${roundTo(s * m.ceintureSurTrait, 2)}"/>`;
    })
    .join("");
  const yTige = cy - R - m.tigeLong * D;
  const tige = `<path d="M${roundTo(cx)} ${roundTo(cy - R + s / 2)}V${roundTo(yTige)}" stroke="${c.encre}" stroke-width="${roundTo(m.tigeLarge * D, 2)}" stroke-linecap="round"/>`;
  const defs = `<clipPath id="${id}-sil"><path d="${silhouette}"/></clipPath>`;
  const dessin = [
    tige,
    `<path d="${silhouette}" fill="${c.sphere}"/>`,
    `<path d="${ceinture}" stroke="${c.encre}" stroke-width="${roundTo(s * m.ceintureSurTrait, 2)}" clip-path="url(#${id}-sil)"/>`,
    `<g clip-path="url(#${id}-sil)">${fentes}</g>`,
    `<path d="${silhouette}" fill="none" stroke="${c.encre}" stroke-width="${roundTo(s, 2)}"/>`,
  ].join("");
  return { defs, dessin };
}
function svgIllustration(D = 320, marge = 16) {
  const m = POTARA_MESURES;
  const haut = D * (1 + m.tigeLong) + (m.tigeLarge * D) / 2;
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
  angleIcone: -31.6,
};
var SENZU_COULEURS = {
  clair: "#bed37e",
  calotte: "#a8b26c",
  encre: "#180c00",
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
  const y = (m.hileEtendue * W) / 2;
  const hile = `M${roundTo(xh)} ${roundTo(cy + y)}L${roundTo(xh)} ${roundTo(cy - y)}`;
  const clair = `M${roundTo(xh)} ${roundTo(cy - W)}H${roundTo(cx + L)}V${roundTo(cy + W)}H${roundTo(xh)}Z`;
  const defs = `<clipPath id="${id}-sil"><path d="${silhouette}"/></clipPath>`;
  const dessin = [
    `<path d="${silhouette}" fill="${c.calotte}"/>`,
    `<path d="${clair}" fill="${c.clair}" clip-path="url(#${id}-sil)"/>`,
    `<path d="${hile}" fill="none" stroke="${c.encre}" stroke-width="${roundTo(s * m.hileSurTrait, 2)}" stroke-linecap="round"/>`,
    `<path d="${silhouette}" fill="none" stroke="${c.encre}" stroke-width="${roundTo(s, 2)}" stroke-linejoin="round"/>`,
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
  const t = (Math.abs(m.angleIcone) * Math.PI) / 180;
  const enveloppe = (L) => {
    const A = L / 2;
    const B = L / m.ratio / 2;
    return (
      2 *
      Math.max(
        Math.hypot(A * Math.cos(t), B * Math.sin(t)),
        Math.hypot(A * Math.sin(t), B * Math.cos(t)),
      )
    );
  };
  const L = (cote * occupation) / (enveloppe(1) || 1);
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
  y: SPHERE_R_EXT - 0.39 * SPHERE_R_INT,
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
  [1, "#ef9a2b"],
];
var SPHERE_ROUGE_ETOILE = "#e81f23";
var SPHERE_ENCRE = "#000000";
var SPHERE_ETOILES = {
  1: [[0, 0]],
  2: [
    [-0.22, 0],
    [0.22, 0],
  ],
  3: [
    [0, -0.24],
    [-0.21, 0.13],
    [0.21, 0.13],
  ],
  4: [
    [-0.2, -0.2],
    [0.2, -0.2],
    [-0.2, 0.2],
    [0.2, 0.2],
  ],
  5: [
    [-0.22, -0.2],
    [0.22, -0.2],
    [0, 0],
    [-0.22, 0.2],
    [0.22, 0.2],
  ],
  6: [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0],
    [0.22, 0],
    [-0.22, 0.22],
    [0.22, 0.22],
  ],
  7: [
    [0, -0.26],
    [-0.22, -0.11],
    [0.22, -0.11],
    [0, 0.04],
    [-0.22, 0.2],
    [0.22, 0.2],
    [0, 0.28],
  ],
};
var SPHERE_R_ETOILE = {
  1: 0.412,
  2: 0.3,
  3: 0.26,
  4: 0.25,
  5: 0.21,
  6: 0.2,
  7: 0.185,
};
var nombreEtoiles = (n) => Math.min(7, Math.max(1, Math.round(n)));
function etoilesSphere(n) {
  const k = nombreEtoiles(n);
  const r = SPHERE_R_ETOILE[k] * SPHERE_R_INT;
  return SPHERE_ETOILES[k].map(([nx, ny]) =>
    starPoints(SPHERE_R_EXT + nx * SPHERE_BOITE, SPHERE_R_EXT + ny * SPHERE_BOITE, r),
  );
}

// packages/ui/src/toriyama-svg/palette.ts
var TORIYAMA_PALETTE = {
  goku: {
    orange: "#f85b1a",
    blue: "#1b365d",
    red: "#de1b22",
    beltNavy: "#0d1b2a",
    wristband: "#1d3557",
  },
  kame: {
    orange: "#ff6b00",
    yellow: "#fed700",
    crestWhite: "#ffffff",
    crestBlack: "#121417",
  },
  kai: {
    black: "#111111",
    white: "#f8f9fa",
    redRing: "#d90429",
  },
  piccolo: {
    skinGreen: "#40916c",
    skinShade: "#2d6a4f",
    musclePink: "#f72585",
    giPurple: "#5a189a",
    capeWhite: "#f8f9fa",
  },
  capsule: {
    cyan: "#00b4d8",
    lightCyan: "#90e0ef",
    deepBlue: "#0077b6",
    hullWhite: "#ffffff",
    metalGray: "#6c757d",
  },
  redRibbon: {
    scarletRed: "#d90429",
    ribbonDark: "#9d0208",
    letterWhite: "#ffffff",
    blackAccent: "#121417",
  },
  majin: {
    ink: "#121417",
    darkViolet: "#3a0ca3",
    auraPink: "#f72585",
  },
  dragonBall: {
    amberLight: SPHERE_DEGRADE[0][1],
    amberMid: SPHERE_DEGRADE[3][1],
    amberDeep: SPHERE_DEGRADE[SPHERE_DEGRADE.length - 1][1],
    starRed: SPHERE_ROUGE_ETOILE,
    inkRing: SPHERE_ENCRE,
  },
  senzu: { ...SENZU_COULEURS },
  potara: { ...POTARA_COULEURS },
  radar: {
    bodyGreen: "#2ec4b6",
    screenDark: "#0b2528",
    gridGreen: "#00f5d4",
    blipRed: "#ff0054",
    blipYellow: "#fee440",
    buttonSilver: "#e0e1dd",
  },
  scouter: {
    hudGreen: "#00ff66",
    hudRed: "#ff0033",
    hudBlue: "#00e5ff",
    lensGreen: "rgba(0, 255, 102, 0.18)",
    lensRed: "rgba(255, 0, 51, 0.18)",
    lensBlue: "rgba(0, 229, 255, 0.18)",
  },
  superSaiyan: {
    auraGold: "#ffd700",
    auraAmber: "#ff9e00",
    coreWhite: "#ffffff",
    lightningBlue: "#00f0ff",
  },
  shenron: {
    scaleEmerald: "#2d6a4f",
    bellyGold: "#ffb703",
    hornBrown: "#6f4e37",
    eyeCrimson: "#e63946",
  },
  print: {
    ink: "#121417",
    paper: "#f7f4ea",
    halftoneDot: "rgba(18, 20, 23, 0.14)",
  },
};
// packages/ui/src/toriyama-svg/emblems.ts
var EMBLEMS = {
  kame: {
    id: "kame",
    title: "Kame School Crest",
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
      { d: "M 50 68 L 50 82", stroke: "#121417", strokeWidth: 5 },
    ],
  },
  go: {
    id: "go",
    title: "Son Goku Crest",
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
      { d: "M 50 54 L 78 54 L 78 76 L 50 76 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
    ],
  },
  kai: {
    id: "kai",
    title: "King Kai Crest",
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
      { d: "M 64 68 L 64 82", stroke: "#f8f9fa", strokeWidth: 4.5 },
    ],
  },
  demon: {
    id: "demon",
    title: "Demon Clan Crest (Piccolo)",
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
      { d: "M 36 74 L 28 82", stroke: "#121417", strokeWidth: 4.5 },
    ],
  },
  capsuleCorp: {
    id: "capsuleCorp",
    title: "Capsule Corporation Official Emblem",
    viewBox: "0 0 100 100",
    bgCircleColor: "#00b4d8",
    innerCircleColor: "#ffffff",
    inkColor: "#121417",
    paths: [
      { d: "M 50 4 A 46 46 0 1 1 49.9 4 Z", fill: "none", stroke: "#121417", strokeWidth: 5 },
      { d: "M 50 8 A 42 42 0 1 1 49.9 8 Z", fill: "#ffffff" },
      {
        d: "M 70 26 A 32 32 0 1 0 70 74 L 62 74 A 24 24 0 1 1 62 26 Z",
        fill: "#121417",
      },
      {
        d: "M 60 38 A 18 18 0 1 0 60 62 L 54 62 A 12 12 0 1 1 54 38 Z",
        fill: "#00b4d8",
      },
    ],
  },
  redRibbon: {
    id: "redRibbon",
    title: "Red Ribbon Army Insignia",
    viewBox: "0 0 100 100",
    bgCircleColor: "#d90429",
    inkColor: "#121417",
    paths: [
      {
        d: "M 10 24 L 90 24 L 90 76 L 10 76 Z",
        fill: "#d90429",
        stroke: "#121417",
        strokeWidth: 4,
      },
      {
        d: "M 22 34 L 38 34 C 44 34 46 38 46 43 C 46 48 43 51 38 51 L 30 51 L 30 66 L 22 66 Z M 30 40 L 30 45 L 37 45 C 39 45 40 44 40 42.5 C 40 41 39 40 37 40 Z",
        fill: "#ffffff",
      },
      { d: "M 36 50 L 46 66 L 38 66 L 30 52 Z", fill: "#ffffff" },
      {
        d: "M 54 34 L 70 34 C 76 34 78 38 78 43 C 78 48 75 51 70 51 L 62 51 L 62 66 L 54 66 Z M 62 40 L 62 45 L 69 45 C 71 45 72 44 72 42.5 C 72 41 71 40 69 40 Z",
        fill: "#ffffff",
      },
      { d: "M 68 50 L 78 66 L 70 66 L 62 52 Z", fill: "#ffffff" },
    ],
  },
  majin: {
    id: "majin",
    title: "Majin Brand (M)",
    viewBox: "0 0 100 100",
    inkColor: "#121417",
    paths: [
      {
        d: "M 14 28 C 22 28 26 36 34 58 C 40 44 46 34 50 34 C 54 34 60 44 66 58 C 74 36 78 28 86 28 C 90 28 92 32 90 38 C 84 62 76 80 68 80 C 60 80 54 68 50 56 C 46 68 40 80 32 80 C 24 80 16 62 10 38 C 8 32 10 28 14 28 Z",
        fill: "#121417",
      },
    ],
  },
  tenkaichi: {
    id: "tenkaichi",
    title: "Tenkaichi Budokai Crest",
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
      { d: "M 68 28 L 74 34", stroke: "#121417", strokeWidth: 4.5 },
    ],
  },
  vegetaRoyal: {
    id: "vegetaRoyal",
    title: "Saiyan Royal Crest (Vegeta)",
    viewBox: "0 0 100 100",
    bgCircleColor: "#1b365d",
    inkColor: "#ffd700",
    paths: [
      {
        d: "M 50 10 C 66 22 84 20 84 46 C 84 68 64 84 50 92 C 36 84 16 68 16 46 C 16 20 34 22 50 10 Z",
        fill: "none",
        stroke: "#ffd700",
        strokeWidth: 5,
      },
      {
        d: "M 50 24 L 50 68",
        stroke: "#ffd700",
        strokeWidth: 5,
      },
      {
        d: "M 36 34 C 40 44 42 54 50 62 C 58 54 60 44 64 34",
        fill: "none",
        stroke: "#ffd700",
        strokeWidth: 4.5,
      },
      {
        d: "M 50 74 A 4 4 0 1 1 49.9 74 Z",
        fill: "#ffd700",
      },
    ],
  },
};
// packages/ui/src/toriyama-svg/kinto-un.ts
var KINTO_UN_COULEURS = {
  lumiere: "#FCF03A",
  ombre: "#E4BE05",
  encre: "#1A1A1A",
  pastille: "#0a0a0a",
};
var rayonLobe = (corde, h) => (corde * corde) / (8 * h) + h / 2;
function volutes(contour, fleches, creux, facteur = 0.45) {
  const n = contour.length;
  const cg = [contour.reduce((s, p) => s + p[0], 0) / n, contour.reduce((s, p) => s + p[1], 0) / n];
  return creux.map((i, k) => {
    const p = contour[i];
    const prev = contour[(i - 1 + n) % n];
    const next = contour[(i + 1) % n];
    const rA = rayonLobe(Math.hypot(p[0] - prev[0], p[1] - prev[1]), fleches[(i - 1 + n) % n]);
    const rB = rayonLobe(Math.hypot(next[0] - p[0], next[1] - p[1]), fleches[i]);
    return volute(p, cg, ((rA + rB) / 2) * facteur, 1.2, k % 2 === 0 ? 1 : -1);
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
  [216, 464],
].map(([x, y]) => [x, Y(y)]);
var FLECHES = [54, 66, 74, 66, 56, 50, 40, 30, 22, 20, 24, 30, 46, 52, 52, 52, 50, 52];
var ECLAIRE = CONTOUR.map(([x, y]) => [x - 12 + x * 0.006, y - 168 + 96 * (x / 1200)]);
var INTERIEURS = [
  [[196, Y(436)], [352, Y(356)], 58],
  [[470, Y(402)], [650, Y(384)], 66],
  [[762, Y(424)], [906, Y(392)], 50],
  [[556, Y(272)], [704, Y(262)], 44],
];
var interieurs = (lobes, rayon) =>
  lobes.flatMap(([a, b, h], k) => [
    arcs([a, b], [h], false),
    volute(b, a, rayon, 1.1, k % 2 ? 1 : -1),
  ]);
var KINTO_UN_ILLUSTRATION = {
  largeur: 1200,
  hauteur: 676,
  silhouette: arcs(CONTOUR, FLECHES),
  lumiere: arcs(ECLAIRE, FLECHES),
  volutes: [
    ...volutes(CONTOUR, FLECHES, [1, 2, 3, 4, 5, 6, 7, 13, 15, 17], 0.55),
    volute(CONTOUR[9], [980, Y(380)], 26, 1.1, -1),
  ],
  interieurs: interieurs(INTERIEURS, 30),
  traits: { encre: 9, volute: 7 },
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
  [140, 392],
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
  traits: { encre: 12, volute: 9 },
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
    if (nx * (mx - cx) + ny * (my - cy) < 0) [nx, ny] = [-nx, -ny];
    const ox = mx + nx * (h - r);
    const oy = my + ny * (h - r);
    return { x: (ox - 256) / 256, y: (256 - oy) / 256, r: r / 256 };
  });
}
function corpsNuage(n, prefixe = "kt", avecVolutes = true) {
  const c = KINTO_UN_COULEURS;
  const volutesSvg = avecVolutes
    ? `<g fill="none" stroke="${c.encre}" stroke-width="${n.traits.volute}" stroke-linecap="round" stroke-linejoin="round">
${[...n.interieurs, ...n.volutes].map((d) => `<path d="${d}"/>`).join(`
`)}
</g>
`
    : "";
  return `<defs><clipPath id="${prefixe}-clip"><path d="${n.silhouette}"/></clipPath></defs>
<path d="${n.silhouette}" fill="${c.ombre}"/>
<g clip-path="url(#${prefixe}-clip)">
<path d="${n.lumiere}" fill="${c.lumiere}"/>
${volutesSvg}</g>
<path d="${n.silhouette}" fill="none" stroke="${c.encre}" stroke-width="${n.traits.encre}" stroke-linejoin="round"/>`;
}
var DESC =
  "Le Kinto-Un, nuage magique de Son Goku : lobes jaune citron finis en volutes, ombre dor\xE9e sur la face inf\xE9rieure, trait d'encre.";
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
  prefix = "kti",
} = {}) {
  const n = KINTO_UN_ICONE;
  const c = n.largeur / 2;
  const fond =
    pastille === null
      ? ""
      : `<rect width="${n.largeur}" height="${n.hauteur}" rx="${roundTo(n.largeur * coins)}" fill="${pastille}"/>
`;
  const transform =
    echelle === 1
      ? ""
      : ` transform="translate(${c} ${c}) scale(${echelle}) translate(${-c} ${-c})"`;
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
    [0.3, 0.95],
  ],
  fleches: [
    0.004, 0.004, 0.004, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.012, 0.003, 0.004, 0.014,
    0.006, 0.004, -0.004, -0.012, -0.01, -0.006, 0.006,
  ],
  shuchusen: { traits: 96, centreLibre: 0.22 },
  aura: { pointes: 23, amplitude: 0.18 },
};
var GOHAN_ULTIME_COULEURS = {
  gi: "#fc9d18",
  giOmbre: "#ba5f1e",
  bleu: "#2150ac",
  peau: "#fed7b4",
  encre: "var(--color-encre, #131b08)",
  papier: "var(--color-os, #efe9d8)",
};
var GOHAN_ULTIME_COULEURS_BRUTES = {
  ...GOHAN_ULTIME_COULEURS,
  encre: "#131b08",
  papier: "#efe9d8",
};
function cheminChevelure(x, y, L) {
  const m = GOHAN_ULTIME_MESURES;
  const H = L / m.ratio;
  const pts = m.contour.map(([u, v]) => [x + u * L, y + v * H]);
  return arcs(
    pts,
    m.fleches.map((f) => f * L),
  );
}
function svgChevelure(L = 480, marge = 16, couleurs = GOHAN_ULTIME_COULEURS) {
  const H = (L / GOHAN_ULTIME_MESURES.ratio) * 1.22;
  const vw = Math.round(L + 2 * marge);
  const vh = Math.round(H + 2 * marge);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" role="img" aria-label="Son Gohan"><path d="${cheminChevelure(marge, marge, L)}" fill="${couleurs.encre}"/></svg>
`;
}
function cheminAura(cx, cy, r) {
  const { pointes, amplitude } = GOHAN_ULTIME_MESURES.aura;
  const pts = [];
  for (let i = 0; i < pointes * 2; i++) {
    const t = (i / (pointes * 2)) * Math.PI * 2 - Math.PI / 2;
    const haut = Math.max(0, -Math.sin(t));
    const k =
      i % 2 === 0 ? 1 + amplitude * (1 + 1.6 * haut) + ((i * 7) % 5) * 0.012 : 1 - amplitude * 0.35;
    pts.push([cx + Math.cos(t) * r * k * 0.72, cy + Math.sin(t) * r * k]);
  }
  return arcs(
    pts,
    pts.map(() => r * 0.006),
  );
}
function cheminShuchusen(cx, cy, rInt, rExt) {
  const { traits } = GOHAN_ULTIME_MESURES.shuchusen;
  return radialSpeedlines(cx, cy, rInt, rExt, traits)
    .map((l, i) => {
      const [, x1, y1, x2, y2] = l.match(/M (\S+) (\S+) L (\S+) (\S+)/).map(Number);
      const a = Math.atan2(y2 - y1, x2 - x1);
      const e = rExt * (0.004 + ((i * 11) % 4) * 0.002);
      const [nx, ny] = [-Math.sin(a) * e, Math.cos(a) * e];
      return `M${roundTo(x1)} ${roundTo(y1)}L${roundTo(x2 + nx)} ${roundTo(y2 + ny)}L${roundTo(x2 - nx)} ${roundTo(y2 - ny)}Z`;
    })
    .join("");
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
  encre: "var(--color-encre)",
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
    `0 0 0 ${t3}px ${CADRE_CASE.encre}`,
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
  ciel: "#3760B2",
};
function bancNuage({
  creuxX = [-16, 30, 74, 108, 164, 224],
  fleches = [22, 21, 16, 27, 29],
  largeur = 240,
  base = 128,
  creux = 78,
} = {}) {
  const xs = [...creuxX, creuxX[1] + largeur];
  const f = [...fleches, fleches[0]];
  const sommets = xs.map((x) => [x, creux]);
  const contour = arcs(sommets, f, false);
  const premier = xs[0];
  const dernier = xs[xs.length - 1];
  const silhouette = `${contour}L${roundTo(dernier)} ${base}L${roundTo(premier)} ${base}Z`;
  const volutes = [];
  for (let i = 0; i < sommets.length; i++) {
    const p = sommets[i];
    const g = i > 0 ? xs[i] - xs[i - 1] : xs[1] - xs[0];
    const d = i < xs.length - 1 ? xs[i + 1] - xs[i] : g;
    const r = (((g + d) / 2) * NUAGE_MESURES.spiraleSurCorde) / 2;
    volutes.push(volute(p, [p[0], base], r, NUAGE_MESURES.tours, i % 2 === 0 ? 1 : -1));
  }
  const trait = roundTo(NUAGE_MESURES.corde * NUAGE_MESURES.traitSurCorde);
  for (let i = 0; i < f.length; i++) {
    const corde = xs[i + 1] - xs[i];
    const r = (corde * NUAGE_MESURES.spiraleSurCorde * 0.62) / 2;
    if (r < trait * 2.5) continue;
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
    [0.8, "#ED5102"],
  ],
  degradeJetons: [
    [0.05, "color-mix(in srgb, var(--color-logo-jaune) 78%, var(--color-os))"],
    [0.27, "var(--color-logo-jaune)"],
    [0.48, "var(--color-gi-clair)"],
    [0.8, "var(--color-gi-ombre)"],
  ],
};
function anneauPastille(diametre = PASTILLE.diametre) {
  const cerne = roundTo(diametre * PASTILLE.cerne);
  return { centre: diametre / 2, cerne, rayon: roundTo(diametre / 2 - cerne / 2) };
}
var ETOILE_INTERIEUR = 0.45;
function etoilePath(cx, cy, R, interieur = ETOILE_INTERIEUR, branches = 5) {
  const pts = [];
  for (let i = 0; i < branches * 2; i++) {
    const rayon = i % 2 === 0 ? R : R * interieur;
    const a = -Math.PI / 2 + (i * Math.PI) / branches;
    pts.push(`${roundTo(cx + rayon * Math.cos(a))} ${roundTo(cy + rayon * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
}
function etoileViewBox(R = 50) {
  const cx = R;
  const cy = R;
  const demiLargeur = R * Math.sin((2 * Math.PI) / 5);
  const bas = R * Math.cos(Math.PI / 5);
  return {
    viewBox: `${roundTo(cx - demiLargeur)} 0 ${roundTo(2 * demiLargeur)} ${roundTo(R + bas)}`,
    cx,
    cy,
  };
}
// packages/ui/src/toriyama-svg/model3d.ts
var DRAGON_BALL_PARAM_LEN = 31;
var KINTO_UN_PARAM_LEN = 66;
var rgb = (hex) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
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
    ...positions,
  ];
  while (p.length < DRAGON_BALL_PARAM_LEN) p.push(0);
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
    ...lobes.flatMap((l) => [l.x, l.y, l.r]),
  ];
  while (p.length < KINTO_UN_PARAM_LEN) p.push(0);
  return Float32Array.from(p);
}
function modelParams(model, stars = 4) {
  return model === "dragon-ball" ? dragonBallParams(stars) : kintoUnParams();
}
// scripts/plugin/src/toriyama.ts
function svgSphere(n) {
  const k = nombreEtoiles(n);
  const gid = `db-sphere-${k}`;
  const arrets = SPHERE_DEGRADE.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
  const etoiles = etoilesSphere(k).map(
    (p) => `<polygon points="${p}" fill="${SPHERE_ROUGE_ETOILE}"/>`,
  ).join(`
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
      note: "Seule la boule \xE0 une \xE9toile est mesur\xE9e ; la disposition des \xE9toiles 2 \xE0 7 est une mise en page non sourc\xE9e.",
    },
    kintoUn: {
      couleurs: KINTO_UN_COULEURS,
      illustration: {
        largeur: KINTO_UN_ILLUSTRATION.largeur,
        hauteur: KINTO_UN_ILLUSTRATION.hauteur,
        traits: KINTO_UN_ILLUSTRATION.traits,
      },
      icone: {
        largeur: KINTO_UN_ICONE.largeur,
        hauteur: KINTO_UN_ICONE.hauteur,
        traits: KINTO_UN_ICONE.traits,
      },
    },
    couverture: {
      cadreCase: CADRE_CASE,
      nuage: NUAGE_MESURES,
      pastille: PASTILLE,
      etoileInterieur: ETOILE_INTERIEUR,
    },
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
    console.error(
      "usage : bun toriyama.js sphere <1-7> | kinto-un [illustration|icone|icone-petite|maskable|monochrome] | banc-nuage | etoile [R] | mesures [--sortie fichier]",
    );
    process.exit(1);
  }
  if (sortie) {
    await Bun.write(sortie, contenu);
    console.error(`${sortie} \u2014 ${contenu.length} o`);
  } else process.stdout.write(contenu);
}
export {
  DRAGON_BALL_PARAM_LEN,
  EMBLEMS,
  KINTO_UN_PARAM_LEN,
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
  TORIYAMA_PALETTE,
  arcs,
  exports_couverture as couverture,
  dragonBallParams,
  etoilesSphere,
  exports_gohan_ultime as gohanUltime,
  inkStroke,
  exports_kinto_un as kintoUn,
  kintoUnParams,
  meche,
  mesures,
  mirrorX,
  modelParams,
  nombreEtoiles,
  ovale,
  planDombre,
  exports_potara as potara,
  radialSpeedlines,
  roundTo,
  scouterBrackets,
  exports_senzu as senzu,
  starPoints,
  svgEtoile,
  svgSphere,
  volute,
};
