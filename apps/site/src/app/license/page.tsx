import { PageShell } from "@/components/kit";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import type { Metadata } from "next";
import { T } from "@/components/T";
import { nowDate } from "@/lib/clock";
import { LicenseContent } from "./LicenseContent";

export const metadata: Metadata = {
  title: "Licence & usage",
  description:
    "Politique d'usage des contenus DBFR, mentions fair-use, sources éditoriales, contact pour demande de retrait.",
  alternates: { canonical: "/license" },
};

export default function LicencePage() {
  return (
    <PageShell width="narrow" rhythm="loose">
      <PageHeader
        eyebrow={<T k="legal.eyebrow" />}
        title={<T k="license.title" />}
        subtitle={<T k="license.subtitle" />}
      />

      <LicenseContent
        revisionDate={nowDate().toLocaleDateString("fr-FR", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      />
    </PageShell>
  );
}
