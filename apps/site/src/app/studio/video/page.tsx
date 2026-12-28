// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { WebApplication, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { StudioVideoWorkspace } from "./StudioVideoWorkspace";

const title = "Shenron Video Studio — Montage Dragon Ball";
const description =
  "Studio vidéo interactif Dragon Ball Super : montage NLE FilmCraft, interpolation HyperFrame/Remotion et assets manga Toriyama.";

export const metadata: Metadata = {
  title,
  description,
  keywords: mergeKeywords(
    [
      "Shenron Video Studio",
      "montage vidéo Dragon Ball",
      "FilmCraft",
      "Remotion",
      "animation Dragon Ball",
    ],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({ title, description, type: "website", canonical: "/studio/video" }),
};

export default function StudioVideoPage() {
  const appLd: WithContext<WebApplication> = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: title,
    description,
    url: `${SITE_URL}/studio/video`,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web Browser",
    inLanguage: "fr",
  };
  return (
    <>
      <JsonLd data={appLd} />
      <StudioVideoWorkspace />
    </>
  );
}
