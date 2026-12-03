/* oxlint-disable jsx-a11y/prefer-tag-over-role -- reviewed: admin-only private tooling, behavior preserved */
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { dbxv2SiteGate } from "@/lib/dbxv2-gate";
import { Dbxv2SiteError, getDbxv2Service } from "@/lib/dbxv2";
import { Explorer } from "./Explorer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Immersion",
  robots: { index: false, follow: false, nocache: true },
};

/** Private explorer. The proxy already gates `/admin`; the session is checked again here. */
export default async function AdminDbxv2Page() {
  await requireAdmin();
  const t = await getTranslations("dbxv2");

  const gate = dbxv2SiteGate();
  let reason: "public" | "production" | "unconfigured" | "unavailable" | null = gate.enabled
    ? null
    : gate.reason;
  let stats = { files: 0, characters: 0, messages: 0 };
  if (!reason) {
    try {
      stats = (await getDbxv2Service()).stats();
    } catch (error) {
      reason =
        error instanceof Dbxv2SiteError && error.code === "disabled"
          ? "unconfigured"
          : "unavailable";
    }
  }

  return (
    <main className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p>{t("lede")}</p>
      {reason ? (
        <section role="status" className="my-6">
          <h2 className="text-lg font-semibold">{t("disabled.title")}</h2>
          <p>{t(`disabled.${reason}`)}</p>
        </section>
      ) : (
        <>
          <p className="my-2">
            <Link href="/admin/dbxv2/immersion" className="underline">
              {t("tabs.immersion")}
            </Link>
          </p>
          <Explorer stats={stats} />
        </>
      )}
    </main>
  );
}
