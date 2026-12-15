import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { VipExperience } from "@/components/stripe/VipExperience";
import { getReferenceTranslations } from "@/lib/i18n/reference";
import "./vip.css";

/** Metadata stays in the reference language, like the cached HTML (see `components/T.tsx`). */
export function generateMetadata(): Metadata {
  const t = getReferenceTranslations("billing.vip");
  return {
    title: `${t("title")} & Dons — Genki Dama`,
    description: t("metaDescription"),
    alternates: { canonical: "/vip" },
  };
}

export default function VipPage() {
  return (
    <PageShell width="default" rhythm="tight">
      <VipExperience />
    </PageShell>
  );
}
