// SPDX-License-Identifier: Apache-2.0 AND MIT
// Derived from SpaceUI (SpaceUI), MIT, rebuilt on Material Design 3.

import type { ForwardRefExoticComponent, HTMLAttributes, RefAttributes } from "react";

import { tw } from "../lib/m3";

// A small M3 outlined card for lists and grids (corner `small`).
const LayoutCardImpl = tw.div`flex px-4 py-2 text-body-medium text-on-surface rounded-small border border-outline-variant bg-surface`;

export const LayoutCard = LayoutCardImpl as unknown as ForwardRefExoticComponent<
  HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>
>;

const GridLayoutImpl = tw.div`grid grid-cols-2 gap-3 expanded:grid-cols-3`;

export const GridLayout = GridLayoutImpl as unknown as ForwardRefExoticComponent<
  HTMLAttributes<HTMLDivElement> & RefAttributes<HTMLDivElement>
>;
