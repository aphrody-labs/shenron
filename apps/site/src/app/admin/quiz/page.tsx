// SPDX-License-Identifier: Apache-2.0
import { getTranslations } from "next-intl/server";
import { AdminPageHeader } from "@aphrody/shenron-ui/admin";
import { QuizAuditDashboardClient } from "@/components/admin/QuizAuditDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminQuizAuditPage() {
  const tUi = await getTranslations("uiInline");
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={tUi("admin_quiz_audit_title")}
        description={tUi("admin_quiz_audit_description")}
      />
      <QuizAuditDashboardClient />
    </div>
  );
}
