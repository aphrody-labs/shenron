// SPDX-License-Identifier: Apache-2.0
/**
 * Authentic Akira Toriyama SVG renderers for `apps/server` SSR, sourced directly
 * from `@aphrody/shenron-ui/toriyama-svg/*` (single source of truth, zero React).
 */
import { corpsNuage, KINTO_UN_ILLUSTRATION } from "@aphrody/shenron-ui/toriyama-svg/kinto-un";
import {
  etoilesSphere,
  SPHERE_BOITE,
  SPHERE_DEGRADE,
  SPHERE_ENCRE,
  SPHERE_FOYER,
  SPHERE_R_EXT,
  SPHERE_R_INT,
  SPHERE_ROUGE_ETOILE,
} from "@aphrody/shenron-ui/toriyama-svg/sphere";
import { renderWordmarkArtwork, WORDMARK_VIEWBOX } from "@aphrody/shenron-ui/toriyama-svg/wordmark";

/** Measured official Dragon Ball France SVG wordmark (yellow/red lettering, lightning, Kinto-Un, FRANCE ribbon). */
export function renderBrandWordmarkSvg(prefix = "sr-wm", height = 36): string {
  const width = Math.round((height * 1100) / 375);
  return `<svg class="sr-wordmark-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${WORDMARK_VIEWBOX}" width="${width}" height="${height}" role="img" aria-label="Dragon Ball France">${renderWordmarkArtwork(prefix)}</svg>`;
}

/** Measured Toriyama Dragon Ball crystal sphere (1..7 crimson stars, focal radial gradient, comic ink ring). */
export function renderDragonBallSphereSvg(stars = 4, size = 24, prefix = "sr-db"): string {
  const stops = SPHERE_DEGRADE.map(
    ([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`,
  ).join("");
  const starPolys = etoilesSphere(stars)
    .map((pts) => `<polygon points="${pts}" fill="${SPHERE_ROUGE_ETOILE}"/>`)
    .join("");
  return `<svg class="sr-db-sphere-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPHERE_BOITE} ${SPHERE_BOITE}" width="${size}" height="${size}" aria-hidden="true"><defs><radialGradient id="${prefix}-grad" cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fx="${SPHERE_FOYER.x}" fy="${SPHERE_FOYER.y}" gradientUnits="userSpaceOnUse">${stops}</radialGradient></defs><circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_EXT}" fill="${SPHERE_ENCRE}"/><circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fill="url(#${prefix}-grad)"/>${starPolys}</svg>`;
}

/** Measured Toriyama Kinto-Un magic cloud (pure arcs + spiral volutes, lemon yellow + golden shadow). */
export function renderKintoUnSvg(prefix = "sr-kinto", height = 148, className = "sr-kinto-deco"): string {
  const n = KINTO_UN_ILLUSTRATION;
  const width = Math.round((height * n.largeur) / n.hauteur);
  return `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n.largeur} ${n.hauteur}" width="${width}" height="${height}" aria-hidden="true">${corpsNuage(n, prefix)}</svg>`;
}
