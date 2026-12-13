// SPDX-License-Identifier: Apache-2.0
import { readCommunityConfig } from "@/lib/community-db";
import { AdminCommunityClient } from "./AdminCommunityClient";

export const dynamic = "force-dynamic";

export default async function AdminCommunityPage() {
  const config = await readCommunityConfig();
  return <AdminCommunityClient initialConfig={config} />;
}
