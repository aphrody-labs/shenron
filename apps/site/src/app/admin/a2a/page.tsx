// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { A2AViewer } from "./A2AViewer";

export const metadata: Metadata = {
  title: "Supervision A2A & Pairs Autonomes | Administration Shenron",
  description:
    "Console unifiée Agent2Agent (A2A 1.0) : Codex, agycli, Claude, Modèles locaux et Sous-agents",
};

export const dynamic = "force-dynamic";

const monoTag = (chunks: ReactNode) => <span className="font-mono text-primary">{chunks}</span>;

export default async function AdminA2APage() {
  const t = await getTranslations("admin.a2a");
  return (
    <div className="space-y-6 max-w-6xl mx-auto py-6 px-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("heading")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t.rich("intro", { code: monoTag })}</p>
      </div>

      <A2AViewer />
    </div>
  );
}
