import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

/** Ancienne entrée imbriquée sous le manga : l'index autonome est canonique. */
export default function LegacyMangaInterviewsPage() {
  permanentRedirect("/wiki/interviews");
}
