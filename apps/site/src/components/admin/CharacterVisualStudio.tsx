"use client";
// SPDX-License-Identifier: Apache-2.0
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crayon, Plus } from "@aphrody/shenron-ui/icones";
import { apiAt } from "@/lib/admin-api";
import { assetUrl } from "@/lib/assets";
import { CharacterHistoryTimeline } from "@/components/wiki/CharacterHistoryTimeline";
import {
  buildChronologicalHistory,
  splitHistoryIntoChapters,
} from "@/lib/character-history-chronology";
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import {
  AdminQuickEditDrawer,
  type QuickEditDrawerProps,
} from "@/components/wiki/AdminQuickEditDrawer";
import { CharacterStatsPanel } from "@/components/admin/CharacterStatsPanel";
import { TransformationsPanel } from "@/components/admin/TransformationsPanel";
import { RelationsPanel } from "@/components/admin/RelationsPanel";
import { WikiSectionsPanel } from "@/components/admin/WikiSectionsPanel";
import { CharacterArcsPanel } from "@/components/admin/CharacterArcsPanel";
import { VariantAppearancesPanel } from "@/components/admin/VariantAppearancesPanel";

type Row = Record<string, unknown>;

const VARIANT_EDIT_FIELDS = [
  "label",
  "displayName",
  "nameJa",
  "form",
  "image",
  "age",
  "powerLevel",
  "ki",
  "maxKi",
  "role",
  "affiliation",
  "summary",
  "article",
  "highlights",
  "transformationIds",
  "techniqueIds",
  "firstVolume",
  "lastVolume",
] as const;

export function CharacterVisualStudio({
  characterId,
  row,
  onRowUpdated,
}: {
  characterId: string;
  row: Row;
  onRowUpdated: (updated: Row) => void;
}) {
  const tw = useTranslations("wikiAdminUi");
  const qc = useQueryClient();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [activeTab, setActiveTab] = useState<
    "history" | "arcs" | "powers" | "relations" | "sections"
  >("history");
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [drawer, setDrawer] = useState<Omit<QuickEditDrawerProps, "onClose"> | null>(null);

  const variantsQuery = useQuery({
    queryKey: ["wiki-studio-variants", characterId],
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_character_variants?as=byParent&col=characterId&id=${encodeURIComponent(characterId)}`,
      ),
  });
  const sagasQuery = useQuery({
    queryKey: ["wiki-studio-saga-options"],
    queryFn: () =>
      client.get<{ options: Array<{ id: number; label: string }> }>(`/db_sagas?as=options`),
  });

  const variants = variantsQuery.data?.rows ?? [];
  const sagaLabelMap = useMemo(
    () => new Map((sagasQuery.data?.options ?? []).map((o) => [Number(o.id), o.label])),
    [sagasQuery.data?.options],
  );
  const activeVariant =
    selectedVariantId != null
      ? (variants.find((v) => Number(v.id) === selectedVariantId) ?? null)
      : null;

  const str = (source: Row | null | undefined, key: string) =>
    source?.[key] != null ? String(source[key]).trim() : "";

  const displayName =
    (activeVariant && (str(activeVariant, "displayName") || str(activeVariant, "label"))) ||
    str(row, "name") ||
    `Personnage #${characterId}`;
  const nameJa = (activeVariant && str(activeVariant, "nameJa")) || str(row, "nameJa");
  const nameRomaji = str(row, "nameRomaji");
  const race = str(row, "race");
  const gender = str(row, "gender");
  const affiliation =
    (activeVariant && str(activeVariant, "affiliation")) || str(row, "affiliation");
  const ki = (activeVariant && str(activeVariant, "ki")) || str(row, "ki");
  const maxKi = (activeVariant && str(activeVariant, "maxKi")) || str(row, "maxKi");
  const heroImage = (activeVariant && str(activeVariant, "image")) || str(row, "image");
  const description = str(row, "description");
  const storyMarkdown = activeVariant
    ? str(activeVariant, "article") || str(activeVariant, "summary") || str(row, "article")
    : str(row, "article") || description;

  const timelineEntries = buildChronologicalHistory(splitHistoryIntoChapters(storyMarkdown), []);

  const refreshVariants = () => {
    void qc.invalidateQueries({ queryKey: ["wiki-studio-variants", characterId] });
  };

  const editButtonClass =
    "inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black";

  return (
    <div className="space-y-8">
      {/* En-tête identique à la fiche publique */}
      <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] via-dbz-card/85 to-black/60 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {race && (
              <span className="toriyama-badge bg-dbz-orange px-3 py-0.5 text-xs font-black text-black">
                {race}
              </span>
            )}
            {affiliation && (
              <span className="toriyama-badge bg-white px-3 py-0.5 text-xs font-black text-black">
                {affiliation}
              </span>
            )}
            {gender && (
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-xs text-white/80">
                {gender}
              </span>
            )}
          </div>
          <button
            type="button"
            className={editButtonClass}
            onClick={() =>
              setDrawer({
                table: "db_characters",
                id: characterId,
                title: `Identité · ${str(row, "name")}`,
                fields: [
                  "name",
                  "nameJa",
                  "nameRomaji",
                  "race",
                  "gender",
                  "affiliation",
                  "originPlanetId",
                  "description",
                ],
                onSaved: onRowUpdated,
              })
            }
          >
            <Crayon className="h-3 w-3" /> {tw("editIdentityBadges")}
          </button>
        </div>

        <h2 className="font-saiyan text-4xl uppercase leading-none text-white sm:text-5xl">
          {displayName}
        </h2>
        {(nameJa || nameRomaji) && (
          <div className="flex flex-wrap items-center gap-3">
            {nameJa && (
              <span lang="ja" className="text-xl font-bold tracking-widest text-dbz-orange">
                {nameJa}
              </span>
            )}
            {nameRomaji && (
              <span className="text-xs uppercase italic tracking-[0.2em] text-white/55">
                {nameRomaji}
              </span>
            )}
          </div>
        )}
        {description && (
          <p className="max-w-3xl text-sm leading-relaxed text-white/80">{description}</p>
        )}
      </section>

      {/* Grille 2 colonnes identique à la fiche publique : Infobox à gauche + Contenu à droite */}
      <div className="grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-[310px_minmax(0,1fr)]">
        {/* Infobox publique éditable */}
        <aside className="space-y-4">
          <div className="wiki-infobox overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/45 px-3 py-2">
              <button
                type="button"
                className={editButtonClass}
                onClick={() =>
                  setDrawer(
                    activeVariant
                      ? {
                          table: "db_character_variants",
                          id: String(activeVariant.id),
                          title: `Portrait variante · ${str(activeVariant, "label")}`,
                          fields: ["image", ...VARIANT_EDIT_FIELDS],
                          onSaved: refreshVariants,
                        }
                      : {
                          table: "db_characters",
                          id: characterId,
                          title: `Portrait · ${str(row, "name")}`,
                          fields: ["image"],
                          onSaved: onRowUpdated,
                        },
                  )
                }
              >
                <Crayon className="h-3 w-3" />{" "}
                {activeVariant ? tw("variantPortrait") : tw("portrait34")}
              </button>
              <button
                type="button"
                className={editButtonClass}
                onClick={() =>
                  setDrawer({
                    table: "db_character_variants",
                    id: "new",
                    characterId,
                    title: `Nouvelle version / saga · ${str(row, "name")}`,
                    panel: "new-variant",
                    fields: [
                      "characterId",
                      "sagaId",
                      "slug",
                      "label",
                      "displayName",
                      "form",
                      "image",
                      "role",
                      "summary",
                    ],
                    onSaved: refreshVariants,
                  })
                }
              >
                <Plus className="h-3 w-3" /> {tw("saga")}
              </button>
            </div>

            <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-white/10 bg-black/50">
              {heroImage ? (
                <img
                  key={heroImage}
                  src={assetUrl(heroImage)}
                  alt={displayName}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-4 text-center text-xs text-white/40">
                  {tw("noImage34")}
                </div>
              )}
            </div>

            {/* Sélecteur des versions / sagas */}
            <div className="border-b border-white/10 bg-black/30 p-3 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-white/55">
                <span>{tw("versionsAndSagas", { count: variants.length })}</span>
                {activeVariant && (
                  <button
                    type="button"
                    onClick={() =>
                      setDrawer({
                        table: "db_character_variants",
                        id: String(activeVariant.id),
                        title: `Modifier variante · ${str(activeVariant, "label")}`,
                        fields: [...VARIANT_EDIT_FIELDS],
                        onSaved: refreshVariants,
                      })
                    }
                    className="text-dbz-orange hover:underline"
                  >
                    {tw("editShort")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedVariantId(null)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    selectedVariantId === null
                      ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                      : "border-white/15 bg-white/5 text-white/75 hover:border-white/40"
                  }`}
                >
                  {tw("mainSheet")}
                </button>
                {variants.map((v) => {
                  const vid = Number(v.id);
                  const active = selectedVariantId === vid;
                  const sagaName = v.sagaId != null ? sagaLabelMap.get(Number(v.sagaId)) : null;
                  const vLabel = str(v, "label") || str(v, "displayName") || `#${vid}`;
                  return (
                    <button
                      key={vid}
                      type="button"
                      onClick={() => setSelectedVariantId(vid)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                          : "border-white/15 bg-white/5 text-white/75 hover:border-white/40"
                      }`}
                    >
                      {sagaName && !vLabel.toLowerCase().includes(sagaName.toLowerCase())
                        ? `${vLabel} · ${sagaName}`
                        : vLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Attributs structurés */}
            <div className="divide-y divide-white/[0.08]">
              {[
                { label: "Nom officiel", value: displayName },
                nameJa ? { label: "Nom japonais", value: nameJa } : null,
                race ? { label: "Race", value: race } : null,
                affiliation ? { label: "Affiliation", value: affiliation } : null,
                ki ? { label: "Ki", value: ki } : null,
                maxKi ? { label: "Max Ki", value: maxKi } : null,
                activeVariant && str(activeVariant, "powerLevel")
                  ? { label: "Puissance", value: str(activeVariant, "powerLevel") }
                  : null,
                activeVariant && str(activeVariant, "age")
                  ? { label: "Âge", value: str(activeVariant, "age") }
                  : null,
              ]
                .filter((x): x is { label: string; value: string } => Boolean(x))
                .map((item) => (
                  <div key={item.label} className="wiki-infobox-row">
                    <span className="wiki-infobox-label">{item.label}</span>
                    <span className="wiki-infobox-value">{item.value}</span>
                  </div>
                ))}
            </div>
            <div className="border-t border-white/10 p-3">
              <button
                type="button"
                className={`${editButtonClass} w-full justify-center`}
                onClick={() =>
                  setDrawer({
                    table: "db_characters",
                    id: characterId,
                    title: `Attributs & Débuts · ${str(row, "name")}`,
                    fields: [
                      "ki",
                      "maxKi",
                      "race",
                      "gender",
                      "affiliation",
                      "originPlanetId",
                      "debutEpisodeId",
                      "debutChapterId",
                      "debutSagaId",
                    ],
                    onSaved: onRowUpdated,
                  })
                }
              >
                <Crayon className="h-3 w-3" /> {tw("editAttributesKi")}
              </button>
            </div>
          </div>
        </aside>

        {/* Corps de fiche avec onglets identiques au public */}
        <div className="min-w-0 space-y-6">
          <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
            {(
              [
                ["history", "Histoire & Sagas"],
                ["arcs", "Arcs & Apparitions"],
                ["powers", "Pouvoirs, Stats & Transformations"],
                ["relations", "Relations"],
                ["sections", "Rubriques complémentaires"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                  activeTab === key
                    ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                    : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {activeTab === "history" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 p-4">
                <p className="text-xs text-white/70">
                  {activeVariant
                    ? `Vous visualisez la variante « ${str(activeVariant, "label") || activeVariant.id} ».`
                    : "Vous visualisez l'Histoire principale de la fiche."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={editButtonClass}
                    onClick={() =>
                      setDrawer({
                        table: "db_characters",
                        id: characterId,
                        title: `Histoire principale · ${str(row, "name")}`,
                        fields: ["description", "article"],
                        onSaved: onRowUpdated,
                      })
                    }
                  >
                    <Crayon className="h-3 w-3" /> {tw("editMainHistory")}
                  </button>
                  {activeVariant && (
                    <>
                      <button
                        type="button"
                        className={editButtonClass}
                        onClick={() =>
                          setDrawer({
                            table: "db_character_variants",
                            id: String(activeVariant.id),
                            title: `Récit Saga · ${str(activeVariant, "label")}`,
                            fields: [...VARIANT_EDIT_FIELDS],
                            onSaved: refreshVariants,
                          })
                        }
                      >
                        <Crayon className="h-3 w-3" /> {tw("editThisSaga")}
                      </button>
                      <button
                        type="button"
                        className={editButtonClass}
                        onClick={() =>
                          setDrawer({
                            table: "db_character_variants",
                            id: String(activeVariant.id),
                            characterId,
                            title: `Apparences · ${str(activeVariant, "label")}`,
                            panel: "variant-appearances",
                          })
                        }
                      >
                        <Crayon className="h-3 w-3" /> {tw("appearances")}
                      </button>
                      <button
                        type="button"
                        className={editButtonClass}
                        onClick={() =>
                          setDrawer({
                            table: "db_character_variants",
                            id: String(activeVariant.id),
                            characterId,
                            title: `Combats · ${str(activeVariant, "label")}`,
                            panel: "variant-battles",
                          })
                        }
                      >
                        <Crayon className="h-3 w-3" /> {tw("battles")}
                      </button>
                      <button
                        type="button"
                        className={editButtonClass}
                        onClick={() =>
                          setDrawer({
                            table: "db_character_variants",
                            id: String(activeVariant.id),
                            characterId,
                            title: `Techniques · ${str(activeVariant, "label")}`,
                            panel: "variant-techniques",
                          })
                        }
                      >
                        <Crayon className="h-3 w-3" /> {tw("techniques")}
                      </button>
                      <button
                        type="button"
                        className={editButtonClass}
                        onClick={() =>
                          setDrawer({
                            table: "db_character_variants",
                            id: String(activeVariant.id),
                            characterId,
                            title: `Voix & Staff · ${str(activeVariant, "label")}`,
                            panel: "variant-credits",
                          })
                        }
                      >
                        <Crayon className="h-3 w-3" /> {tw("voiceAndStaff")}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {activeVariant && str(activeVariant, "summary") && (
                <div className="rounded-2xl border border-dbz-orange/30 bg-dbz-orange/[0.06] p-5">
                  <h3 className="mb-2 font-saiyan text-lg uppercase text-dbz-orange">
                    {tw("sagaSummary")}
                  </h3>
                  <div className="prose prose-invert max-w-none text-sm">
                    <WikiMarkdown body={str(activeVariant, "summary")} />
                  </div>
                </div>
              )}

              {timelineEntries.length > 0 ? (
                <CharacterHistoryTimeline entries={timelineEntries} />
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 bg-black/25 p-8 text-center text-sm text-white/55">
                  {tw("noStoryYet")}
                </div>
              )}

              {activeVariant && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                  <VariantAppearancesPanel
                    variantId={String(activeVariant.id)}
                    characterId={characterId}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === "arcs" && <CharacterArcsPanel characterId={characterId} />}

          {activeTab === "powers" && (
            <div className="space-y-6">
              <CharacterStatsPanel characterId={characterId} />
              <TransformationsPanel characterId={characterId} />
            </div>
          )}

          {activeTab === "relations" && (
            <RelationsPanel table="db_characters" entityId={characterId} />
          )}

          {activeTab === "sections" && (
            <WikiSectionsPanel
              table="db_characters"
              entityId={characterId}
              entityType="character"
            />
          )}
        </div>
      </div>

      {drawer && (
        <AdminQuickEditDrawer
          table={drawer.table}
          id={drawer.id}
          title={drawer.title}
          fields={drawer.fields}
          panel={drawer.panel}
          characterId={drawer.characterId}
          onClose={() => setDrawer(null)}
          onSaved={drawer.onSaved}
        />
      )}
    </div>
  );
}
