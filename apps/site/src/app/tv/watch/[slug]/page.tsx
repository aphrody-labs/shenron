// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { buildTvMetadata, renderTvPage } from "../../_episode-view";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ v?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return buildTvMetadata({
    watchSlug: slug,
    v: query?.v,
    canonicalPath: `/tv/watch/${slug}`,
  });
}

export default async function TvWatchSlugPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return renderTvPage({
    watchSlug: slug,
    v: query?.v,
    canonicalPath: `/tv/watch/${slug}`,
  });
}
