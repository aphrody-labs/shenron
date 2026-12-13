// SPDX-License-Identifier: Apache-2.0
import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { PageShell } from "@/components/kit";
import { LensWorkbench } from "@/components/lens/LensWorkbench";
import { ogMeta } from "@/lib/og";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("lens");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    ...ogMeta({
      title: t("metaTitle"),
      description: t("metaDescription"),
      type: "website",
      canonical: "/lens",
    }),
  };
}

export default async function LensPage() {
  const t = await getTranslations("lens");

  return (
    <PageShell width="default" rhythm="tight">
      <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} />
      <Suspense fallback={null}>
        <LensWorkbench />
      </Suspense>
    </PageShell>
  );
}
