import { PageShell } from "@/components/kit";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import type { Metadata } from "next";
import { T } from "@/components/T";
import { PrivacyContent } from "./PrivacyContent";

/**
 * Politique de confidentialité — page **exigée** par les règles du programme
 * Google AdSense : un site qui diffuse des annonces doit publier une politique
 * indiquant l'usage de cookies tiers par Google et ses partenaires, et les
 * moyens de s'y opposer. Sans cette page, la demande de validation du site est
 * refusée (motif « contenu de faible valeur / règles non respectées »).
 *
 * Page statique, sans cookie ni header → cache CDN préservé.
 */
export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Cookies, mesure d'audience, publicité Google AdSense, données de compte Discord : ce que DBFR collecte, pourquoi, et comment refuser ou effacer.",
  alternates: { canonical: "/privacy" },
};

export default function ConfidentialitePage() {
  return (
    <PageShell width="narrow" rhythm="loose">
      <PageHeader
        eyebrow={<T k="legal.eyebrow" />}
        title={<T k="privacy.title" />}
        subtitle={<T k="privacy.subtitle" />}
      />

      <PrivacyContent />
    </PageShell>
  );
}
