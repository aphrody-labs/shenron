// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { AdminAssetsStudio } from "@/components/admin/AdminAssetsStudio";

export const metadata: Metadata = {
  title: "Assets & Serveur de fichiers",
};

export default function AdminAssetsPage() {
  return <AdminAssetsStudio />;
}
