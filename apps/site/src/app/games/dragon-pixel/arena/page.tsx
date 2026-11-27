// SPDX-License-Identifier: Apache-2.0

import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import fr from "../../../../../messages/dragon-arena/fr.json";
import en from "../../../../../messages/dragon-arena/en.json";
import ja from "../../../../../messages/dragon-arena/ja.json";
import { ogMeta } from "@/lib/og";
import ArenaGame from "./ArenaGame";

export const dynamic = "force-dynamic";

const dictionaries = { fr, en, ja } as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const text = dictionaries[locale === "en" ? "en" : locale === "ja" ? "ja" : "fr"];
  return {
    title: `${text.title} — DBFR`,
    description: text.subtitle,
    ...ogMeta({
      title: `${text.title} — DBFR`,
      description: text.subtitle,
      canonical: "/games/dragon-pixel/arena",
    }),
  };
}

export default function DragonPixelArenaPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <ArenaGame />
    </main>
  );
}
