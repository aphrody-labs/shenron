"use client";
/* oxlint-disable jsx-a11y/control-has-associated-label -- reviewed: legacy patterns, behavior preserved */

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { ClientGatedWrap } from "@/components/GatedClientLink";
import { AdminEditModeOnly, AdminInlineEditButton } from "@/components/wiki/AdminInlineEditButton";
import { Layers, ChevronDown, ChevronUp } from "lucide-react";
import { TechniqueVisualFallback } from "./TechniqueVisualCard";
import { WikiImg } from "./WikiImg";
import type { TechniqueCard } from "./TechniqueGrid";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

interface TechniqueFamily {
  id: string;
  /** Catalogue key under `wiki.techniqueFamilies.families` (name, school, description, badge). */
  key: string;
  color: string;
  filterRegex: RegExp;
  /** Figures quoted by the family description (story facts, not counts of our data). */
  descriptionValues?: Record<string, number>;
}

const FAMILIES: TechniqueFamily[] = [
  {
    id: "kamehameha",
    key: "kamehameha",
    color: "from-blue-950/40 via-cyan-950/20 to-black border-cyan-500/30 text-cyan-300",
    filterRegex: /kamehameha|kaméhaméha/i,
    descriptionValues: { roshiYears: 50 },
  },
  {
    id: "saiyan_royal",
    key: "saiyanRoyal",
    color: "from-amber-950/40 via-yellow-950/20 to-black border-amber-500/30 text-amber-300",
    filterRegex: /galick|final flash|big bang|gamma burst|explosion finale|canon garric/i,
  },
  {
    id: "kaio",
    key: "kaio",
    color: "from-red-950/40 via-rose-950/20 to-black border-rose-500/30 text-rose-300",
    filterRegex: /kaioken|kaiō-ken|genkidama|genki dama|sphère genki/i,
  },
  {
    id: "demon_namek",
    key: "demonNamek",
    color: "from-purple-950/40 via-indigo-950/20 to-black border-purple-500/30 text-purple-300",
    filterRegex: /makanko|makankōsappō|masenko|masenkō|grenade infernale|gekiretsu|bakuriki/i,
  },
  {
    id: "crane_school",
    key: "craneSchool",
    color: "from-emerald-950/40 via-green-950/20 to-black border-emerald-500/30 text-emerald-300",
    filterRegex: /dodonpa|kikoho|kikōhō|shiyoken|shiyōken|bukuujutsu|canon de l'esprit/i,
  },
  {
    id: "freezer_lineage",
    key: "freezerLineage",
    color: "from-fuchsia-950/40 via-purple-950/20 to-black border-fuchsia-500/30 text-fuchsia-300",
    filterRegex:
      /death beam|death ball|supernova|rayon de la mort|boule de la mort|cage de la mort/i,
  },
];

export function TechniqueFamiliesView({
  techniques,
  access,
}: {
  techniques: TechniqueCard[];
  access?: AccessSnapshot;
}) {
  const t = useTranslations("wiki.techniqueFamilies");
  const [expandedFamily, setExpandedFamily] = useState<string | null>("kamehameha");

  const grouped = useMemo(() => {
    const map = new Map<string, TechniqueCard[]>();
    for (const fam of FAMILIES) {
      const matches = techniques.filter((tech) => fam.filterRegex.test(tech.name));
      map.set(fam.id, matches);
    }
    return map;
  }, [techniques]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-black/40 p-4 sm:p-5 backdrop-blur-md">
        <h3 className="font-saiyan text-lg text-white flex items-center gap-2">
          <Layers className="h-5 w-5 text-orange-400" />
          <span>{t("title")}</span>
        </h3>
        <p className="mt-1 text-xs text-white/70 max-w-2xl">{t("intro")}</p>
      </div>

      <div className="space-y-4">
        {FAMILIES.map((fam) => {
          const list = grouped.get(fam.id) ?? [];
          const isExpanded = expandedFamily === fam.id;

          return (
            <div
              key={fam.id}
              className={`rounded-2xl border bg-gradient-to-br ${fam.color} p-5 backdrop-blur-xl transition-all shadow-xl`}
            >
              <button
                type="button"
                onClick={() => setExpandedFamily(isExpanded ? null : fam.id)}
                aria-expanded={isExpanded}
                aria-controls={`technique-family-${fam.id}`}
                className="flex min-h-11 w-full items-start justify-between gap-4 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-white/10 bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
                      {t(`families.${fam.key}.school`)}
                    </span>
                    <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      {t(`families.${fam.key}.badge`)} ({list.length})
                    </span>
                  </div>
                  <h4 className="font-saiyan text-xl text-white tracking-wide mt-1">
                    {t(`families.${fam.key}.name`)}
                  </h4>
                  <p className="text-xs text-white/75 leading-relaxed max-w-3xl">
                    {t(`families.${fam.key}.description`, fam.descriptionValues)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 pt-1">
                  <span className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/60 hover:text-white transition-colors">
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </div>
              </button>

              {isExpanded && (
                <div
                  id={`technique-family-${fam.id}`}
                  className="mt-6 pt-5 border-t border-white/10"
                >
                  {list.length === 0 ? (
                    <p className="text-xs text-white/50 italic">{t("empty")}</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                      {list.map((tech) => (
                        <div key={tech.slug} className="relative min-w-0">
                          <AdminEditModeOnly>
                            <div className="absolute right-2 top-2 z-20">
                              <AdminInlineEditButton
                                href={`/admin/wiki/studio/db_techniques/${tech.id}`}
                                labelKey="wikiAdminUi.editShort"
                                drawer={{
                                  table: "db_techniques",
                                  id: tech.id,
                                  title: `Modifier · ${tech.name}`,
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
                            href={`/wiki/techniques/${tech.slug}`}
                            className="group flex h-full flex-col justify-between rounded-xl border border-white/10 bg-black/50 p-3 hover:border-orange-500/50 hover:bg-black/70 transition-all shadow-md"
                          >
                            <div>
                              <div className="relative mb-2.5 aspect-[16/10] w-full overflow-hidden rounded-lg border border-white/10 bg-black/40">
                                {tech.image ? (
                                  <WikiImg
                                    src={tech.image}
                                    alt={tech.name}
                                    sizes="(min-width: 1024px) 220px, 45vw"
                                    className="object-contain"
                                  />
                                ) : (
                                  <TechniqueVisualFallback
                                    name={tech.name}
                                    nameJa={tech.nameJa}
                                    slug={tech.slug}
                                    type={tech.type}
                                  />
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-1 text-[10px] text-white/40">
                                <span>{tech.type ?? t("technique")}</span>
                                {tech.creatorName && (
                                  <span className="text-orange-300/80 font-medium truncate max-w-[120px]">
                                    {tech.creatorName}
                                  </span>
                                )}
                              </div>
                              <h5 className="font-bold text-sm text-white group-hover:text-orange-300 transition-colors mt-1">
                                {tech.name}
                              </h5>
                              {tech.description && (
                                <p className="text-[11px] leading-relaxed text-white/60 line-clamp-2 mt-1.5">
                                  {tech.description}
                                </p>
                              )}
                            </div>
                            <div className="mt-3 text-right text-[10px] font-bold text-orange-400 group-hover:translate-x-0.5 transition-transform">
                              {t("viewEntry")}
                            </div>
                          </ClientGatedWrap>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
