// SPDX-License-Identifier: Apache-2.0
import { AdminPageHeader } from "@aphrody/shenron-ui/admin";
import { QuizAuditDashboardClient } from "@/components/admin/QuizAuditDashboardClient";

export const dynamic = "force-dynamic";

export default function AdminQuizAuditPage() {
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Audit & Anti-Triche — Examen Dragon Ball"
        description="Inspecte les membres du classement, vérifie leurs réponses, leurs temps exacts côté serveur et traite les comportements suspects signalés automatiquement."
      />
      <QuizAuditDashboardClient />
    </div>
  );
}
