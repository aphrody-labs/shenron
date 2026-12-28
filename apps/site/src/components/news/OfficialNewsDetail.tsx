// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AdUnit } from "@/components/ads/AdUnit";
import { T } from "@/components/T";
import { InterviewDetailView } from "@/components/wiki/InterviewDetailView";
import type { OfficialNewsRecord } from "@/lib/news-catalog";
import { NEWS_CATEGORY_META } from "@/lib/news-types";
import { getDictionary } from "@/lib/i18n";
import { assetUrl } from "@/lib/assets";

export function OfficialNewsDetail({
  item,
  related,
}: {
  item: OfficialNewsRecord;
  related: OfficialNewsRecord[];
}) {
  const title = item.titleFr || item.titleEn;
  const imgSrc = item.image
    ? item.image.startsWith("http")
      ? item.image
      : assetUrl(item.image)
    : null;

  return (
    <PageShell rhythm="tight" className="font-sans">
      <Breadcrumbs
        className="mb-6"
        items={[
          { label: "Actualités", display: <T k="home.news.index.title" />, href: "/news" },
          {
            // Reference-language label for the JSON-LD trail; `display` follows the reader.
            label: getDictionary("fr").news.categories[item.primaryCategory].label,
            display: <T k={`news.categories.${item.primaryCategory}.label`} />,
            href: "/news",
          },
          { label: title },
        ]}
      />

      <header className="mb-8 space-y-4 border-b border-white/10 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          {item.categories.map((cat) => {
            const meta = NEWS_CATEGORY_META[cat];
            return (
              <span
                key={cat}
                className={`rounded-md border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${meta.badgeClass}`}
              >
                <T k={`news.categories.${cat}.label`} />
              </span>
            );
          })}
          {item.date && (
            <time dateTime={item.publishedIso} className="text-xs text-white/60">
              {item.date}
            </time>
          )}
        </div>

        <h1 className="text-2xl font-bold leading-tight text-white sm:text-3xl">{title}</h1>

        {item.titleJa && <p className="text-sm text-white/50">{item.titleJa}</p>}

        <p className="text-sm text-white/70">
          <T k="news.official.sourceLabel" />{" "}
          <span className="font-semibold text-white/90">{item.publication}</span>
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <InterviewDetailView interview={item} />
        </div>

        <aside className="space-y-5">
          {imgSrc && (
            <div className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
              <img src={imgSrc} alt={title} className="w-full object-cover" />
            </div>
          )}

          {item.sources.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white/55">
                <T k="news.official.officialSources" />
              </h2>
              <ul className="mt-3 space-y-2 text-xs">
                {item.sources.map((src, idx) => (
                  <li key={`${src.label}-${idx}`}>
                    {src.url ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-dbz-orange hover:underline"
                      >
                        {src.label} ↗
                      </a>
                    ) : (
                      <span className="text-white/75">{src.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {related.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white/55">
                <T k="news.official.sameCategory" />
              </h2>
              <ul className="mt-3 space-y-3">
                {related.map((other) => (
                  <li key={other.slug}>
                    <Link
                      href={`/news/${other.slug}`}
                      className="block rounded-lg border border-white/5 bg-black/25 p-2.5 transition-colors hover:border-dbz-orange/40"
                    >
                      <p className="line-clamp-2 text-xs font-semibold text-white">
                        {other.titleFr || other.titleEn}
                      </p>
                      {other.date && <p className="mt-1 text-[11px] text-white/45">{other.date}</p>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="hidden lg:block sticky top-24">
            <AdUnit placement="sidebar" className="mt-6" />
          </div>
        </aside>
      </div>

      <AdUnit placement="multiplex" className="mt-16" label={null} />
    </PageShell>
  );
}
