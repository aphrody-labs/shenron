// SPDX-License-Identifier: Apache-2.0
import type { CwCard } from "./types";

export interface SetAlbumDef {
  id: "bs_c1" | "c2" | "c3_cb3" | "legendary" | "suprematique";
  rewardZeni: number;
  rewardShards: number;
  match: (card: CwCard) => boolean;
}

export const SET_ALBUMS: readonly SetAlbumDef[] = [
  {
    id: "bs_c1",
    rewardZeni: 30_000,
    rewardShards: 180,
    match: (c) => c.set === "BS" || c.set === "C1",
  },
  {
    id: "c2",
    rewardZeni: 35_000,
    rewardShards: 220,
    match: (c) => c.set === "C2",
  },
  {
    id: "c3_cb3",
    rewardZeni: 40_000,
    rewardShards: 260,
    match: (c) => c.set === "C3" || c.set === "CB3",
  },
  {
    id: "legendary",
    rewardZeni: 60_000,
    rewardShards: 500,
    match: (c) => c.rarity === 4,
  },
  {
    id: "suprematique",
    rewardZeni: 100_000,
    rewardShards: 900,
    match: (c) => c.rarity === 5,
  },
];

export const ALBUM_BY_ID = new Map<string, SetAlbumDef>(SET_ALBUMS.map((a) => [a.id, a]));
