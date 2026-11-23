// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { buildTvMetadata, renderTvPage } from "../../_episode-view";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ ep?: string; v?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return buildTvMetadata({
    seriesSlug: slug,
    ep: query?.ep,
    v: query?.v,
    canonicalPath: `/tv/series/${slug}`,
  });
}

export default async function TvSeriesSlugPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return renderTvPage({
    seriesSlug: slug,
    ep: query?.ep,
    v: query?.v,
    canonicalPath: `/tv/series/${slug}`,
  });
}
