// SPDX-License-Identifier: Apache-2.0
/**
 * Unreal-style Virtual Asset Registry for ALL Dragon Ball Steam Games (Bun 1.4.5 + Bevy).
 *
 * Resolves `/Game/<SLUG>/...` virtual paths directly to the live `fr1` XFS CDN
 * (`http://10.200.77.1:8800`) for real-time Range streaming and Steam proxy queries.
 */

export type DragonBallGameSlug =
  | "dbxv1"
  | "dbxv2"
  | "dbfz"
  | "kakarot"
  | "breakers"
  | "sparking-zero"
  | "gekishin-squadra";

export interface CleanRoomGameSpec {
  readonly slug: DragonBallGameSlug;
  readonly title: string;
  readonly steamAppId: number;
  readonly primaryDepotId: number;
  readonly virtualRoot: `/Game/${string}`;
  readonly engineFormat:
    | "dimps-cpk"
    | "arcsys-ue4-pak"
    | "cc2-ue4-pak"
    | "spike-ue5-pak"
    | "ue4-pak";
}

export const CLEAN_ROOM_GAMES: Readonly<Record<DragonBallGameSlug, CleanRoomGameSpec>> = {
  dbxv1: {
    slug: "dbxv1",
    title: "DRAGON BALL XENOVERSE",
    steamAppId: 323470,
    primaryDepotId: 323471,
    virtualRoot: "/Game/DBXV1",
    engineFormat: "dimps-cpk",
  },
  dbxv2: {
    slug: "dbxv2",
    title: "DRAGON BALL XENOVERSE 2",
    steamAppId: 454650,
    primaryDepotId: 454651,
    virtualRoot: "/Game/DBXV2",
    engineFormat: "dimps-cpk",
  },
  dbfz: {
    slug: "dbfz",
    title: "DRAGON BALL FighterZ",
    steamAppId: 678950,
    primaryDepotId: 678951,
    virtualRoot: "/Game/DBFZ",
    engineFormat: "arcsys-ue4-pak",
  },
  kakarot: {
    slug: "kakarot",
    title: "DRAGON BALL Z: KAKAROT",
    steamAppId: 851850,
    primaryDepotId: 851851,
    virtualRoot: "/Game/Kakarot",
    engineFormat: "cc2-ue4-pak",
  },
  breakers: {
    slug: "breakers",
    title: "DRAGON BALL: THE BREAKERS",
    steamAppId: 1276760,
    primaryDepotId: 1276761,
    virtualRoot: "/Game/Breakers",
    engineFormat: "dimps-cpk",
  },
  "sparking-zero": {
    slug: "sparking-zero",
    title: "DRAGON BALL: Sparking! ZERO",
    steamAppId: 1790600,
    primaryDepotId: 1790601,
    virtualRoot: "/Game/SparkingZero",
    engineFormat: "spike-ue5-pak",
  },
  "gekishin-squadra": {
    slug: "gekishin-squadra",
    title: "DRAGON BALL GEKISHIN SQUADRA",
    steamAppId: 2125000,
    primaryDepotId: 2125001,
    virtualRoot: "/Game/GekishinSquadra",
    engineFormat: "ue4-pak",
  },
};

export function getGamesCdnOrigin(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return (env.SHENRON_GAMES_CDN_URL?.trim() || "http://10.200.77.1:8800").replace(/\/+$/, "");
}

/**
 * Resolve an Unreal-style virtual asset path (`/Game/DBXV2/...`, `/Game/DBFZ/...`, etc.)
 * into a live `fr1` XFS CDN URL. Returns `null` if the path is not a mounted game path.
 */
export function resolveVirtualAssetUrl(
  virtualPath: string,
  origin: string = getGamesCdnOrigin(),
): string | null {
  const normalized = virtualPath.replaceAll("\\", "/");
  for (const spec of Object.values(CLEAN_ROOM_GAMES)) {
    const prefix = `${spec.virtualRoot}/`;
    if (normalized.startsWith(prefix)) {
      const rel = normalized.slice(prefix.length).replace(/^\/+/, "");
      if (!rel || rel.includes("..")) return null;
      return `${origin.replace(/\/+$/, "")}/games/${spec.slug}/${rel}`;
    }
  }
  return null;
}

/** Stream a byte range from a mounted clean-room game asset in real time. */
export async function fetchVirtualAssetRange(
  virtualPath: string,
  start: number,
  end: number,
  origin: string = getGamesCdnOrigin(),
): Promise<Uint8Array> {
  const url = resolveVirtualAssetUrl(virtualPath, origin);
  if (!url) {
    throw new Error(`Unmounted virtual asset path: ${virtualPath}`);
  }
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
  });
  if (res.status !== 206 && res.status !== 200) {
    throw new Error(`CDN range fetch failed (${res.status}) for ${virtualPath}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}
