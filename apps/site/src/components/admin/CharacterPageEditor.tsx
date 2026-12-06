"use client";

import { useQuery } from "@tanstack/react-query";
import { Couches, Lien, LienExterne, Livre, Plus, ZSword } from "@aphrody/shenron-ui/icones";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CharacterAppearancesAndTransformationsPanel,
  CharacterBaseProfilePanel,
  CharacterVariantSagaPanel,
} from "@/components/admin/CharacterInlinePanels";
import { useAdminCatalogText } from "@/lib/admin-catalog-text";
import { apiAt } from "@/lib/admin-api";
import { crudBase } from "@/lib/wiki-tables";

interface Option {
  value: string;
  label: string;
}

interface SagaVariant {
  id: number;
  characterId: number;
  sagaId: number;
  slug: string;
  label: string;
  displayName: string | null;
  form: string | null;
  image: string | null;
  summary: string | null;
  visible: boolean;
  sortOrder: number;
}

const characterClient = apiAt(crudBase("db_characters"));
const continuityClient = apiAt(crudBase("db_character_continuities"));
const variantClient = apiAt(crudBase("db_character_variants"));

type EditorTab = "base" | "saga" | "appearances" | "relations";

export function CharacterPageEditor() {
  const t = useAdminCatalogText();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<EditorTab>("saga");

  const characterOptionsQuery = useQuery({
    queryKey: ["character-editor", "character-options"],
    queryFn: () =>
      characterClient
        .get<{ options: Option[] }>("/db_characters?as=options")
        .then((r) => r.options),
    staleTime: 5 * 60_000,
  });
  const characterOptions = characterOptionsQuery.data ?? [];
  const filteredCharacters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return characterOptions;
    return characterOptions.filter((o) => o.label.toLowerCase().includes(q));
  }, [characterOptions, search]);

  const queryCharacterId = searchParams.get("characterId") ?? "";
  const defaultCharacterId =
    characterOptions.find((option) => option.label.toLocaleLowerCase().includes("goku"))?.value ??
    characterOptions[0]?.value ??
    "";
  const characterId = queryCharacterId || defaultCharacterId;

  const continuityQuery = useQuery({
    queryKey: ["character-editor", "versions", characterId],
    queryFn: () =>
      continuityClient.get<{ ids: string[] }>(
        `/db_character_continuities?as=relations&col=characterId&id=${encodeURIComponent(characterId)}&target=versionCharacterId`,
      ),
    enabled: /^\d+$/.test(characterId),
    staleTime: 60_000,
  });
  const versionIds = continuityQuery.data?.ids ?? [];
  const versionOptions = characterOptions.filter(
    (option) => option.value === characterId || versionIds.includes(option.value),
  );
  const requestedVersionId = searchParams.get("versionId") ?? "";
  const versionId = continuityQuery.isLoading
    ? requestedVersionId || characterId
    : versionOptions.some((option) => option.value === requestedVersionId)
      ? requestedVersionId
      : characterId;

  const variantsQuery = useQuery({
    queryKey: ["character-editor", "sagas", versionId],
    queryFn: () =>
      variantClient.get<{ rows: SagaVariant[]; total: number }>(
        `/db_character_variants?as=byParent&col=characterId&id=${encodeURIComponent(versionId)}`,
      ),
    enabled: /^\d+$/.test(versionId),
    staleTime: 60_000,
  });
  const sagaVariants = useMemo(
    () =>
      [...(variantsQuery.data?.rows ?? [])].sort(
        (left, right) => left.sortOrder - right.sortOrder || left.id - right.id,
      ),
    [variantsQuery.data?.rows],
  );
  const requestedVariantId = searchParams.get("variantId") ?? "";
  const selectedVariant =
    sagaVariants.find((variant) => String(variant.id) === requestedVariantId) ??
    sagaVariants[0] ??
    null;

  const characterLabel =
    characterOptions.find((option) => option.value === characterId)?.label ?? "";
  const versionLabel =
    versionOptions.find((option) => option.value === versionId)?.label ?? characterLabel;
  const sagaLabel = selectedVariant?.displayName || selectedVariant?.label || "";

  const updateQuery = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      router.replace(`/admin/wiki/characters?${params.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  useEffect(() => {
    if (!queryCharacterId && defaultCharacterId) {
      updateQuery({ characterId: defaultCharacterId, versionId: defaultCharacterId });
    }
  }, [defaultCharacterId, queryCharacterId, updateQuery]);

  useEffect(() => {
    if (!continuityQuery.isLoading && requestedVersionId && versionId !== requestedVersionId) {
      updateQuery({ versionId, variantId: null });
    }
  }, [continuityQuery.isLoading, requestedVersionId, updateQuery, versionId]);

  function tableHref(table: string, parentId: string, workflowStep: string, editId?: string) {
    const params = new URLSearchParams({
      workflow: "character",
      characterId,
      versionId,
      variantId: selectedVariant ? String(selectedVariant.id) : "",
      parentId,
      workflowStep,
      characterLabel,
      versionLabel,
      sagaLabel,
      step: "3",
    });
    if (editId) params.set("editId", editId);
    return `/admin/database/${table}?${params.toString()}`;
  }

  const relationCards = selectedVariant
    ? [
        {
          key: "relations",
          icon: Couches,
          href: tableHref("db_character_relations", String(selectedVariant.id), "relations"),
          title: t("characterEditor.sections.relations.title"),
          description: t("characterEditor.sections.relations.description"),
        },
        {
          key: "techniqueUses",
          icon: Lien,
          href: tableHref(
            "db_character_variant_technique_uses",
            String(selectedVariant.id),
            "techniques",
          ),
          title: t("characterEditor.sections.techniqueUses.title"),
          description: t("characterEditor.sections.techniqueUses.description"),
        },
        {
          key: "battles",
          icon: ZSword,
          href: tableHref("db_character_variant_battles", String(selectedVariant.id), "battles"),
          title: t("characterEditor.sections.battles.title"),
          description: t("characterEditor.sections.battles.description"),
        },
        {
          key: "voiceActors",
          icon: Couches,
          href: tableHref(
            "db_character_variant_voice_actors",
            String(selectedVariant.id),
            "voiceActors",
          ),
          title: t("characterEditor.sections.voiceActors.title"),
          description: t("characterEditor.sections.voiceActors.description"),
        },
        {
          key: "animationCredits",
          icon: ZSword,
          href: tableHref(
            "db_character_variant_staff_credits",
            String(selectedVariant.id),
            "animationCredits",
          ),
          title: t("characterEditor.sections.animationCredits.title"),
          description: t("characterEditor.sections.animationCredits.description"),
        },
      ]
    : [];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5">
      <header className="dbz-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-dbz-blue-light">
            {t("characterEditor.eyebrow")}
          </p>
          <h1 className="font-saiyan text-2xl uppercase text-dbz-orange sm:text-3xl">
            {t("characterEditor.title")}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-white/70">
            Modifiez directement chaque personnage, ses versions, ses sagas, ses transformations et
            uploadez ses images sans quitter l&apos;atelier.
          </p>
        </div>
        {versionId && (
          <div className="flex flex-wrap gap-2">
            <a
              href={`/wiki/characters/${encodeURIComponent(versionId)}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost min-h-11"
            >
              <LienExterne className="h-4 w-4" />
              Fiche publique
            </a>
            <a
              href={`/admin/wiki/studio/db_characters/${encodeURIComponent(versionId)}`}
              className="btn btn-ghost min-h-11"
            >
              <Livre className="h-4 w-4" />
              WikiStudio complet
            </a>
          </div>
        )}
      </header>

      {/* Barre de sélection persistante */}
      <section className="dbz-panel space-y-4 p-5">
        <div className="grid gap-4 md:grid-cols-4">
          <label className="space-y-1.5">
            <span className="wiki-infobox-label">Rechercher un personnage</span>
            <input
              className="input min-h-11"
              placeholder="Ex. Vegeta, Piccolo, Majin Buu…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="space-y-1.5">
            <span className="wiki-infobox-label">{t("characterEditor.character")}</span>
            <select
              className="input min-h-11"
              value={characterId}
              disabled={characterOptionsQuery.isLoading}
              onChange={(event) =>
                updateQuery({
                  characterId: event.target.value,
                  versionId: event.target.value,
                  variantId: null,
                })
              }
            >
              <option value="">{t("characterEditor.selectCharacter")}</option>
              {filteredCharacters.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="wiki-infobox-label">{t("characterEditor.version")}</span>
            <select
              className="input min-h-11"
              value={versionId}
              disabled={continuityQuery.isLoading || versionOptions.length === 0}
              onChange={(event) => updateQuery({ versionId: event.target.value, variantId: null })}
            >
              {versionOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5">
            <span className="wiki-infobox-label">{t("characterEditor.saga")}</span>
            <select
              className="input min-h-11"
              value={selectedVariant ? String(selectedVariant.id) : ""}
              disabled={variantsQuery.isLoading || sagaVariants.length === 0}
              onChange={(event) => updateQuery({ variantId: event.target.value || null })}
            >
              {sagaVariants.length === 0 && <option value="">Aucune variante saga</option>}
              {sagaVariants.map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {variant.label}
                  {variant.visible ? "" : ` · ${t("characterEditor.hidden")}`}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Navigation par onglets */}
        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
          {(
            [
              ["base", "Fiche de base & Portrait"],
              ["saga", "Version & Saga (Image & Texte)"],
              ["appearances", "Transformations & Apparences (Images)"],
              ["relations", "Relations, Combats & Crédits"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-11 rounded-xl border px-4 text-xs font-bold uppercase tracking-wider transition-colors ${
                tab === key
                  ? "border-dbz-orange bg-dbz-orange text-black"
                  : "border-white/15 bg-white/[0.03] text-white/80 hover:border-dbz-orange/50 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
          <a
            href={tableHref("db_character_continuities", characterId, "versions")}
            className="btn btn-ghost ml-auto min-h-11 text-xs"
          >
            <Plus className="h-4 w-4" />
            {t("characterEditor.manageVersions")}
          </a>
        </div>
      </section>

      {tab === "base" && versionId && <CharacterBaseProfilePanel characterId={versionId} />}

      {tab === "saga" && versionId && (
        <CharacterVariantSagaPanel
          versionId={versionId}
          variantId={selectedVariant ? String(selectedVariant.id) : ""}
          onCreated={(newId) => updateQuery({ variantId: newId })}
        />
      )}

      {tab === "appearances" && versionId && (
        <CharacterAppearancesAndTransformationsPanel
          versionId={versionId}
          variantId={selectedVariant ? String(selectedVariant.id) : ""}
        />
      )}

      {tab === "relations" && (
        <section className="space-y-4">
          {!selectedVariant ? (
            <div className="dbz-panel p-5 text-sm text-white/70">
              Sélectionnez ou créez d&apos;abord une variante saga pour gérer ses relations, combats
              et crédits.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {relationCards.map(({ key, icon: Icon, href, title, description }, index) => (
                <a
                  key={key}
                  href={href}
                  className="dbz-panel group flex min-h-36 flex-col p-4 transition-colors hover:border-dbz-orange"
                >
                  <span className="mb-3 flex size-9 items-center justify-center rounded-lg border border-dbz-border text-dbz-orange">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-bold text-white group-hover:text-dbz-orange">
                    {title}
                  </span>
                  <span className="mt-1 flex-1 text-xs leading-5 text-white/55">{description}</span>
                  <span className="mt-3 text-[10px] font-bold uppercase tracking-wider text-dbz-blue-light">
                    {t("characterEditor.editSection", { number: String(index + 1) })}
                  </span>
                </a>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
