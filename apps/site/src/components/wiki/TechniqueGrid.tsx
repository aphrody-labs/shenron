"use client";
// SPDX-License-Identifier: Apache-2.0
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Pagination } from "@/components/kit/Pagination";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { CharacterCardGrid } from "@/components/wiki/CharacterPosterCard";
import { TechniqueFamiliesView } from "@/components/wiki/TechniqueFamiliesView";
import { AdminEditModeOnly, AdminInlineEditButton } from "@/components/wiki/AdminInlineEditButton";
import { TechniqueVisualFallback, techniquePalette } from "@/components/wiki/TechniqueVisualCard";
import { WikiImg } from "@/components/wiki/WikiImg";
import {
  WikiFacet,
  WikiListLayout,
  WikiSearchField,
  WikiSegmented,
  normaliser,
} from "@/components/wiki/WikiListLayout";
import { assetUrl } from "@/lib/assets";
import { SEG_CATEGORY_LABELS, type SegCategoryKey } from "@/lib/technique-citations";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

export type TechniqueCard = {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  description: string | null;
  type: string | null;
  image: string | null;
  /** Only a source-verified technique SVG may populate this field. */
  icon?: string | null;
  source?: { label: string; url: string } | null;
  creatorName: string | null;
  segCategory?: SegCategoryKey | null;
  hasCuratedDossier?: boolean;
};

const PAGE_SIZE = 60;

export function TechniqueGrid({
  techniques,
  libelles,
  access,
}: {
  techniques: TechniqueCard[];
  libelles: Record<string, string>;
  access: AccessSnapshot;
}) {
  const t = useTranslations("techniques");
  const tw = useTranslations("wikiAdminUi");
  const [query, setQuery] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [segCategories, setSegCategories] = useState<string[]>([]);
  const [creators, setCreators] = useState<string[]>([]);
  const [sort, setSort] = useState<"documented" | "alpha">("documented");
  const [view, setView] = useState<"cards" | "families">("cards");
  const [page, setPage] = useState(1);
  const [initialPage] = useState(() => {
    const value =
      typeof window === "undefined"
        ? 1
        : Number(new URLSearchParams(window.location.search).get("p"));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
  });
  useEffect(() => {
    // Restore a captured URL after hydration; children may already have synchronized page 1.
    // oxlint-disable-next-line react/set-state-in-effect, react/no-deriving-state-in-effects -- restore an external URL snapshot after the matching server render
    setPage(initialPage);
  }, [initialPage]);

  const typeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const technique of techniques) {
      const type = technique.type ?? "";
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    return [...counts]
      .toSorted((a, b) => b[1] - a[1])
      .map(([value, count]) => ({ value, label: libelles[value] ?? (value || t("other")), count }));
  }, [techniques, libelles, t]);
  const segOptions = useMemo(() => {
    const counts = new Map<SegCategoryKey, number>();
    for (const technique of techniques) {
      if (technique.segCategory) {
        counts.set(technique.segCategory, (counts.get(technique.segCategory) ?? 0) + 1);
      }
    }
    return [...counts]
      .toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, label: SEG_CATEGORY_LABELS[value], count }));
  }, [techniques]);
  const creatorOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const technique of techniques) {
      if (technique.creatorName)
        counts.set(technique.creatorName, (counts.get(technique.creatorName) ?? 0) + 1);
    }
    return [...counts]
      .toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, label: value, count }));
  }, [techniques]);
  const filtered = useMemo(() => {
    const text = normaliser(query);
    const selectedTypes = new Set(types);
    const selectedSeg = new Set(segCategories);
    const selectedCreators = new Set(creators);
    const richness = (technique: TechniqueCard) =>
      Number(Boolean(technique.hasCuratedDossier)) * 4 +
      Number(Boolean(technique.image)) * 3 +
      Number(Boolean(technique.description)) +
      Number(Boolean(technique.creatorName));
    return techniques
      .filter((technique) => {
        if (types.length && !selectedTypes.has(technique.type ?? "")) return false;
        if (segCategories.length && !selectedSeg.has(technique.segCategory ?? "")) return false;
        if (creators.length && !selectedCreators.has(technique.creatorName ?? "")) return false;
        return (
          !text ||
          normaliser(
            [technique.name, technique.nameJa, technique.creatorName].filter(Boolean).join(" "),
          ).includes(text)
        );
      })
      .toSorted(
        (a, b) =>
          (sort === "documented" ? richness(b) - richness(a) : 0) || a.name.localeCompare(b.name),
      );
  }, [techniques, query, types, segCategories, creators, sort]);
  const resetPage = () => {
    setPage(1);
  };
  const reset = () => {
    setQuery("");
    setTypes([]);
    setSegCategories([]);
    setCreators([]);
    resetPage();
  };
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <WikiListLayout
      search={
        <WikiSearchField
          value={query}
          onChange={(value) => {
            setQuery(value);
            resetPage();
          }}
          label={t("search")}
          placeholder={t("searchPlaceholder")}
        />
      }
      filters={
        <>
          <WikiFacet
            title={t("type")}
            options={typeOptions}
            selected={types}
            onChange={(value) => {
              setTypes(value);
              resetPage();
            }}
          />
          {segOptions.length > 0 && (
            <WikiFacet
              title={tw("segClassification")}
              options={segOptions}
              selected={segCategories}
              onChange={(value) => {
                setSegCategories(value);
                resetPage();
              }}
            />
          )}
          <WikiFacet
            title={t("creator")}
            options={creatorOptions}
            selected={creators}
            onChange={(value) => {
              setCreators(value);
              resetPage();
            }}
          />
        </>
      }
      activeCount={types.length + segCategories.length + creators.length + Number(Boolean(query))}
      onReset={reset}
      tools={
        <>
          <WikiSegmented
            label={t("sort")}
            value={sort}
            onChange={(value) => {
              setSort(value);
              resetPage();
            }}
            options={[
              ["documented", t("documented")],
              ["alpha", t("alphabetical")],
            ]}
          />
          <WikiSegmented
            label={t("display")}
            value={view}
            onChange={setView}
            options={[
              ["cards", t("cards")],
              ["families", t("families")],
            ]}
          />
        </>
      }
      resultCount={filtered.length}
      resultLabel={t("results", { count: filtered.length, total: techniques.length })}
    >
      <AdminEditModeOnly>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dbz-orange/35 bg-dbz-orange/10 px-4 py-2.5">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
            {tw("editionTechniques", { count: techniques.length })}
          </span>
          <AdminInlineEditButton
            href="/admin/wiki/studio/db_techniques/new"
            labelKey="wikiAdminUi.newTechnique"
          />
        </div>
      </AdminEditModeOnly>
      {view === "families" ? (
        <TechniqueFamiliesView techniques={filtered} access={access} />
      ) : (
        <>
          <CharacterCardGrid>
            {visible.map((technique, index) => {
              const palette = techniquePalette(technique.type);
              return (
                <article key={technique.id} className="relative min-w-0">
                  <AdminEditModeOnly>
                    <div className="absolute right-2 top-2 z-30 flex items-center gap-1">
                      <AdminInlineEditButton
                        href={`/admin/wiki/studio/db_techniques/${technique.id}`}
                        labelKey="wikiAdminUi.editShort"
                        drawer={{
                          table: "db_techniques",
                          id: technique.id,
                          title: `Modifier · ${technique.name}`,
                          fields: [
                            "name",
                            "nameJa",
                            "nameRomaji",
                            "type",
                            "creatorId",
                            "image",
                            "description",
                            "article",
                          ],
                        }}
                      />
                    </div>
                  </AdminEditModeOnly>
                  <ClientGatedWrap
                    access={access}
                    href={`/wiki/techniques/${technique.slug}`}
                    className="group/card block min-w-0 rounded-xl outline-none transition-transform duration-300 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-dbz-bg motion-reduce:transition-none"
                  >
                    <div
                      className={`relative aspect-[3/4] overflow-hidden rounded-xl border ${palette.border} ${palette.hoverBorder} bg-dbz-card transition-colors`}
                    >
                      {technique.image ? (
                        <WikiImg
                          src={technique.image}
                          alt={technique.name}
                          loading={index < 12 ? "eager" : "lazy"}
                          sizes="(min-width: 1280px) 180px, (min-width: 1024px) 16vw, (min-width: 640px) 25vw, 45vw"
                          className="object-contain transition-transform duration-500 group-hover/card:scale-[1.04] motion-reduce:transition-none"
                        />
                      ) : (
                        <TechniqueVisualFallback
                          name={technique.name}
                          nameJa={technique.nameJa}
                          slug={technique.slug}
                          type={technique.type}
                        />
                      )}
                      {technique.icon && (
                        <div className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-lg border border-white/15 bg-black/75 backdrop-blur-sm">
                          <Image src={assetUrl(technique.icon)} alt="" width={28} height={28} />
                        </div>
                      )}
                    </div>
                    <div className="mt-2.5 space-y-1 px-0.5">
                      <h2 className="line-clamp-2 font-display text-[13px] font-semibold leading-5 text-white/95 transition-colors group-hover/card:text-dbz-orange group-focus-visible/card:text-dbz-orange">
                        {technique.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${palette.badge}`}
                        >
                          {libelles[technique.type ?? ""] ?? technique.type ?? t("other")}
                        </span>
                        {technique.hasCuratedDossier && (
                          <span className="inline-block rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-200">
                            {tw("curatedDossier")}
                          </span>
                        )}
                      </div>
                      {technique.creatorName && (
                        <p className="line-clamp-1 text-xs leading-5 text-white/70">
                          {technique.creatorName}
                        </p>
                      )}
                      {technique.description && (
                        <p className="line-clamp-2 text-xs leading-5 text-white/55">
                          {technique.description}
                        </p>
                      )}
                    </div>
                  </ClientGatedWrap>
                  {technique.source && (
                    <a
                      href={technique.source.url}
                      className="mt-1 block break-words text-xs leading-5 text-white/55 underline decoration-white/20 underline-offset-4 hover:text-dbz-orange focus-visible:outline-2 focus-visible:outline-dbz-orange"
                    >
                      {technique.source.label}
                    </a>
                  )}
                </article>
              );
            })}
          </CharacterCardGrid>
          <Pagination
            page={safePage}
            parPage={PAGE_SIZE}
            total={filtered.length}
            onPageChange={setPage}
            unite={t("unit")}
            className="pt-6"
          />
        </>
      )}
    </WikiListLayout>
  );
}
