"use client";
// SPDX-License-Identifier: Apache-2.0
import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { useLangue } from "@/lib/i18n/client";
import { wikiNarrativeMessages } from "@/lib/wiki-narrative-messages";
import { WikiCatalogueToolbar } from "./WikiCatalogueToolbar";
import { WikiImg } from "./WikiImg";
import { WikiCatalogueText } from "./WikiCatalogueText";
import {
  classifyTransformation,
  formatTransformationDisplayName,
  getAuraTheme,
  inferTransformationAccent,
  type TransformationFamily,
} from "@/lib/transformations-lore";
import styles from "./wiki-editorial.module.css";

export type TransformationCatalogueGroup = {
  name: string;
  image: string | null;
  ki: string | null;
  members: Array<{ id: number; slug: string; name: string; image: string | null }>;
  ficheId: number | null;
  ficheSlug: string | null;
};

type SummaryFilter = "all" | "saiyan" | "divine" | "fusion_size" | "other";

/** `key` is relative to the `wiki.transformations` namespace. */
const SUMMARY_FILTERS: Array<{ value: SummaryFilter; key: string }> = [
  { value: "all", key: "catalogue.filterAll" },
  { value: "saiyan", key: "charts.familySaiyan" },
  { value: "divine", key: "charts.familyDivine" },
  { value: "fusion_size", key: "charts.familyFusion" },
  { value: "other", key: "charts.familyOther" },
];

export function TransformationsCatalogue({ groups }: { groups: TransformationCatalogueGroup[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [family, setFamily] = useState<SummaryFilter>("all");
  const { locale } = useLangue();
  const t = wikiNarrativeMessages(locale);
  const tt = useTranslations("wiki.transformations");

  const filtered = useMemo(() => {
    const value = query.trim().toLocaleLowerCase();
    return groups.filter((group) => {
      const displayName = formatTransformationDisplayName(group.name);
      const { family: groupFamily } = classifyTransformation(group.name);
      if (family === "saiyan" && groupFamily !== "saiyan") return false;
      if (family === "divine" && groupFamily !== "divine") return false;
      if (
        family === "fusion_size" &&
        groupFamily !== "fusion_absorption" &&
        groupFamily !== "size_shape"
      ) {
        return false;
      }
      if (family === "other" && groupFamily !== "other") return false;
      if (filter === "article" && !group.ficheId) return false;
      if (filter === "image" && !group.image) return false;
      if (!value) return true;
      return (
        displayName.toLocaleLowerCase().includes(value) ||
        group.name.toLocaleLowerCase().includes(value) ||
        group.members.some((member) => member.name.toLocaleLowerCase().includes(value))
      );
    });
  }, [groups, query, filter, family]);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-500/10 via-zinc-950/80 to-cyan-500/10 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className={styles.sectionTitle}>{t("allForms")}</h2>
            <p className="mt-1 text-xs text-white/65">
              {tt("catalogue.intro", { count: groups.length })}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="rounded-xl border border-amber-400/30 bg-black/50 px-3.5 py-2 font-scouter text-xs font-bold text-amber-300">
              {tt("catalogue.formsShown", { shown: filtered.length, total: groups.length })}
            </span>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {SUMMARY_FILTERS.map((f) => {
            const active = family === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setFamily(f.value)}
                aria-pressed={active}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                  active
                    ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange shadow-[0_0_14px_rgba(255,140,0,0.25)]"
                    : "border-white/10 bg-black/40 text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                {tt(f.key)}
              </button>
            );
          })}
        </div>
      </div>

      <WikiCatalogueToolbar
        query={query}
        onQueryChange={setQuery}
        value={filter}
        onValueChange={setFilter}
        options={[
          { value: "all", label: t("all") },
          { value: "article", label: t("withArticle") },
          { value: "image", label: t("withImage") },
        ]}
        searchLabel={t("formsSearch")}
        filterLabel={t("formsFilter")}
        count={filtered.length}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((group) => {
          const displayName = formatTransformationDisplayName(group.name);
          const aura = getAuraTheme(inferTransformationAccent(group.name));
          const href = group.ficheSlug
            ? "/wiki/transformations/" + group.ficheSlug
            : group.ficheId
              ? "/wiki/transformations/" + group.ficheId
              : group.members[0]
                ? "/wiki/characters/" + group.members[0].slug
                : "/wiki/search?q=" + encodeURIComponent(displayName);
          return (
            <Link
              key={group.name}
              href={href}
              className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-zinc-950/60 transition-all duration-300 hover:-translate-y-1 ${aura.border} hover:${aura.glow}`}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
                <WikiImg
                  src={group.image}
                  alt={displayName}
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  sizes="(min-width:1024px) 420px, (min-width:640px) 50vw, 100vw"
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${aura.gradient} opacity-60`}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent"
                />
                {group.ki && (
                  <span className="absolute top-2.5 right-2.5 z-10 rounded-md border border-white/15 bg-black/75 px-2 py-0.5 font-scouter text-[10px] font-bold text-amber-300 backdrop-blur-sm max-w-[65%] truncate">
                    {group.ki}
                  </span>
                )}
              </div>

              <div className="relative flex flex-1 flex-col gap-3 p-4">
                <div className={`h-0.5 w-10 rounded-full ${aura.bar} opacity-80`} />
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-saiyan text-lg tracking-wide text-white group-hover:text-dbz-orange transition-colors">
                    {displayName}
                  </h3>
                  <ArrowUpRight
                    aria-hidden="true"
                    size={18}
                    className="shrink-0 text-white/40 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-dbz-orange"
                  />
                </div>

                <div className="mt-auto flex items-center justify-between pt-3 border-t border-white/5">
                  <div className="flex items-center gap-2.5">
                    {group.members.some((m) => m.image) && (
                      <div className="flex -space-x-2.5">
                        {group.members
                          .filter((member) => member.image)
                          .slice(0, 4)
                          .map((member) => (
                            <span
                              key={member.id}
                              className="relative h-7 w-7 overflow-hidden rounded-full border border-zinc-900 bg-zinc-800"
                              title={member.name}
                            >
                              <WikiImg
                                src={member.image}
                                alt={member.name}
                                sizes="28px"
                                className="h-full w-full object-cover object-top"
                              />
                            </span>
                          ))}
                      </div>
                    )}
                    <span className="text-[11px] font-medium text-white/60">
                      <WikiCatalogueText
                        name="memberCount"
                        values={{ count: group.members.length }}
                      />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      {filtered.length === 0 && <p className={styles.catalogueEmpty}>{t("empty")}</p>}
    </section>
  );
}
