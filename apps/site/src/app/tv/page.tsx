// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { buildTvMetadata, renderTvPage } from "./_episode-view";

export const dynamic = "force-dynamic";

type TvSearchParams = Promise<{ ep?: string; v?: string; series?: string }>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: TvSearchParams;
}): Promise<Metadata> {
  const query = await searchParams;
  return buildTvMetadata({
    ep: query?.ep,
    v: query?.v,
    series: query?.series,
  });
}

export default async function TvHubPage({
  searchParams,
}: {
  searchParams?: TvSearchParams;
}) {
  const query = await searchParams;
  return renderTvPage({
    ep: query?.ep,
    v: query?.v,
    series: query?.series,
  });
}
