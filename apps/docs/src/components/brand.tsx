// SPDX-License-Identifier: Apache-2.0
/**
 * Authentic Shenron / Dragon Ball FR brand SVG components for `apps/docs`.
 * Reuses the exact measured Toriyama geometry from `packages/ui/src/toriyama-svg/`
 * (`wordmark.ts` & `sphere.ts`) so zero paths are invented or duplicated.
 */
import {
  SPHERE_DEGRADE,
  SPHERE_ENCRE,
  SPHERE_FOYER,
  SPHERE_R_EXT,
  SPHERE_R_INT,
  SPHERE_ROUGE_ETOILE,
  etoilesSphere,
} from "../../../../packages/ui/src/toriyama-svg/sphere";
import {
  WORDMARK_VIEWBOX,
  renderWordmarkArtwork,
} from "../../../../packages/ui/src/toriyama-svg/wordmark";

const WORDMARK_MARKUP = renderWordmarkArtwork("shenron-docs-wm");

export function ShenronWordmark({
  className = "brand-wordmark",
  title = "Dragon Ball France",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={WORDMARK_VIEWBOX}
      className={className}
      aria-label={title}
      focusable="false"
    >
      <title>{title}</title>
      <g dangerouslySetInnerHTML={{ __html: WORDMARK_MARKUP }} />
    </svg>
  );
}

export function DragonBallFourStar({
  size = 24,
  className = "brand-sphere",
  decorative = true,
  title = "Dragon Ball",
}: {
  size?: number;
  className?: string;
  decorative?: boolean;
  title?: string;
}) {
  const gid = "docs-db-sphere-4";
  const stars = etoilesSphere(4);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={className}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : title}
      focusable="false"
    >
      {!decorative ? <title>{title}</title> : null}
      <defs>
        <radialGradient
          id={gid}
          gradientUnits="userSpaceOnUse"
          cx={SPHERE_R_EXT}
          cy={SPHERE_R_EXT}
          r={SPHERE_R_INT}
          fx={SPHERE_FOYER.x}
          fy={SPHERE_FOYER.y}
        >
          {SPHERE_DEGRADE.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </radialGradient>
      </defs>
      <circle cx={SPHERE_R_EXT} cy={SPHERE_R_EXT} r={SPHERE_R_EXT} fill={SPHERE_ENCRE} />
      <circle cx={SPHERE_R_EXT} cy={SPHERE_R_EXT} r={SPHERE_R_INT} fill={`url(#${gid})`} />
      {stars.map((points) => (
        <polygon key={points} points={points} fill={SPHERE_ROUGE_ETOILE} />
      ))}
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.65" y2="16.65" />
    </svg>
  );
}

export function ThemeIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

export function MenuIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </svg>
  );
}
