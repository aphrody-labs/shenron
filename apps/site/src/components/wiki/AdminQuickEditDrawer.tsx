"use client";
// SPDX-License-Identifier: Apache-2.0
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CocheCercle, Croix, Enregistrer } from "@aphrody/shenron-ui/icones";
import { QueryProvider } from "@aphrody/shenron-ui/admin/QueryProvider";
import { useT } from "@/components/T";
import { ApiError, apiAt } from "@/lib/admin-api";
import { prepareStudioSubmission, toStudioDraft } from "@/lib/wiki-studio-draft";
import { SmartField } from "@/components/admin/SmartField";
import { CharacterStatsPanel } from "@/components/admin/CharacterStatsPanel";
import { TransformationsPanel } from "@/components/admin/TransformationsPanel";
import { RelationsPanel } from "@/components/admin/RelationsPanel";
import { WikiSectionsPanel } from "@/components/admin/WikiSectionsPanel";
import { CharacterArcsPanel } from "@/components/admin/CharacterArcsPanel";
import { VariantAppearancesPanel } from "@/components/admin/VariantAppearancesPanel";
import { VariantExtrasPanel } from "@/components/admin/VariantExtrasPanel";
import {
  ensurePersistedVariant,
  findExistingDbVariant,
  isSyntheticVariantId,
  type CuratedVariantSeed,
} from "@/lib/wiki-curated-variant-seed";

export type QuickEditPanelKind =
  | "stats"
  | "transformations"
  | "relations"
  | "sections"
  | "arcs"
  | "variant-appearances"
  | "variant-battles"
  | "variant-techniques"
  | "variant-credits"
  | "new-variant";

export interface QuickEditDrawerProps {
  table: "db_characters" | "db_character_variants" | "db_techniques" | "db_locations";
  id: string | number;
  title: string;
  fields?: readonly string[];
  panel?: QuickEditPanelKind;
  characterId?: string | number;
  variantSeed?: CuratedVariantSeed;
  displayedAppearances?: Array<{ id: number; image: string; label: string }>;
  initialAppearance?: { id: number; image: string; label: string } | "new" | null;
  onClose: () => void;
  onSaved?: (row: Record<string, unknown>) => void;
}

export function AdminQuickEditDrawer(props: QuickEditDrawerProps) {
  return (
    <QueryProvider>
      <AdminQuickEditDrawerInner {...props} />
    </QueryProvider>
  );
}

function AdminQuickEditDrawerInner({
  table,
  id,
  title,
  fields = [],
  panel,
  characterId,
  variantSeed,
  displayedAppearances,
  initialAppearance,
  onClose,
  onSaved,
}: QuickEditDrawerProps) {
  const t = useT();
  const router = useRouter();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [row, setRow] = useState<Record<string, unknown> | null>(null);
  const [resolvedId, setResolvedId] = useState<string | number>(id);
  const [isVirtualVariant, setIsVirtualVariant] = useState(
    table === "db_character_variants" && !panel && isSyntheticVariantId(id),
  );
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(!panel || panel === "new-variant");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);
  const uploads = useRef(new Set<string>());
  const [uploading, setUploading] = useState(false);

  const effectiveCharacterId = String(characterId ?? id);

  useEffect(() => {
    if (panel && panel !== "new-variant") {
      setLoading(false);
      return;
    }
    if (panel === "new-variant") {
      setRow({});
      setDraft({ characterId: effectiveCharacterId });
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    if (table === "db_character_variants" && isSyntheticVariantId(id) && variantSeed) {
      findExistingDbVariant(client, variantSeed.characterId, variantSeed.slug)
        .then((existing) => {
          if (!alive) return;
          if (existing && Number(existing.id) > 0) {
            setResolvedId(Number(existing.id));
            setIsVirtualVariant(false);
            setRow(existing);
            setDraft(toStudioDraft([...fields], existing));
          } else {
            const seedRow: Record<string, unknown> = { ...variantSeed };
            setResolvedId(id);
            setIsVirtualVariant(true);
            setRow(seedRow);
            setDraft(toStudioDraft([...fields], seedRow));
          }
        })
        .catch((err) => {
          if (!alive) return;
          setError(err instanceof Error ? err.message : "Erreur de chargement");
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
      return () => {
        alive = false;
      };
    }
    setResolvedId(id);
    setIsVirtualVariant(false);
    client
      .get<Record<string, unknown>>(`/${table}/${encodeURIComponent(String(id))}`)
      .then((data) => {
        if (!alive) return;
        setRow(data);
        setDraft(toStudioDraft([...fields], data));
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : "Erreur de chargement");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [client, effectiveCharacterId, fields, id, panel, table, variantSeed]);

  const handleSave = async () => {
    if (saving || uploading) return;
    setSaving(true);
    setError(null);
    setSavedOk(false);
    try {
      if (panel === "new-variant") {
        const nextDraft = { ...draft };
        if (!nextDraft.slug?.trim() && nextDraft.label?.trim()) {
          nextDraft.slug = nextDraft.label
            .normalize("NFD")
            .replace(/\p{Diacritic}/gu, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
        }
        const body = await prepareStudioSubmission(nextDraft, null, [...fields], "create");
        const res = await client.post<{ ok: boolean; row?: Record<string, unknown> }>(
          "/db_character_variants",
          body,
        );
        setSavedOk(true);
        if (res.row) onSaved?.(res.row);
        router.refresh();
        setTimeout(onClose, 350);
        return;
      }
      if (isVirtualVariant && variantSeed) {
        const overrides = await prepareStudioSubmission(draft, null, [...fields], "create");
        const created = await ensurePersistedVariant(client, variantSeed, overrides);
        setResolvedId(Number(created.id));
        setIsVirtualVariant(false);
        setRow(created);
        setSavedOk(true);
        onSaved?.(created);
        router.refresh();
        setTimeout(onClose, 350);
        return;
      }
      if (!row) throw new Error("Ligne non chargée");
      const body = await prepareStudioSubmission(draft, row, [...fields], "edit");
      const res = await client.put<{ ok: boolean; row?: Record<string, unknown> }>(
        `/${table}/${encodeURIComponent(String(resolvedId))}`,
        body,
      );
      setSavedOk(true);
      if (res.row) {
        setRow(res.row);
        onSaved?.(res.row);
      }
      router.refresh();
      setTimeout(onClose, 350);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? `${err.status}: ${err.message}`
          : err instanceof Error
            ? err.message
            : "Enregistrement impossible";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-dbz-orange/35 bg-dbz-bg shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-black/50 px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-dbz-orange">
              {t("wikiAdminUi.liveEdit")}
            </p>
            <h2 className="truncate font-saiyan text-xl uppercase text-white">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("wikiAdminUi.close")}
            className="btn btn-ghost px-2.5 py-2"
          >
            <Croix className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-dbz-red/40 bg-dbz-red/10 px-4 py-3 text-xs font-medium text-dbz-red"
            >
              {error}
            </p>
          )}
          {savedOk && (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-medium text-emerald-300">
              <CocheCercle className="h-4 w-4 shrink-0" />
              {t("wikiAdminUi.savedToSheet")}
            </p>
          )}

          {loading ? (
            <div className="py-12 text-center text-sm text-white/55">{t("common.loading")}</div>
          ) : panel === "stats" ? (
            <CharacterStatsPanel characterId={effectiveCharacterId} />
          ) : panel === "transformations" ? (
            <TransformationsPanel characterId={effectiveCharacterId} />
          ) : panel === "relations" ? (
            <RelationsPanel table="db_characters" entityId={effectiveCharacterId} />
          ) : panel === "sections" ? (
            <WikiSectionsPanel
              table={table === "db_character_variants" ? "db_characters" : table}
              entityId={table === "db_character_variants" ? effectiveCharacterId : String(id)}
              entityType={
                table === "db_techniques"
                  ? "technique"
                  : table === "db_locations"
                    ? "location"
                    : "character"
              }
            />
          ) : panel === "arcs" ? (
            <CharacterArcsPanel characterId={effectiveCharacterId} />
          ) : panel === "variant-appearances" ? (
            <VariantAppearancesPanel
              variantId={String(resolvedId)}
              characterId={effectiveCharacterId}
              variantSeed={variantSeed}
              displayedAppearances={displayedAppearances}
              initialAppearance={initialAppearance}
            />
          ) : panel === "variant-battles" ? (
            <VariantExtrasPanel variantId={String(id)} mode="battles" />
          ) : panel === "variant-techniques" ? (
            <VariantExtrasPanel variantId={String(id)} mode="techniques" />
          ) : panel === "variant-credits" ? (
            <VariantExtrasPanel variantId={String(id)} mode="credits" />
          ) : (
            <form
              id="quick-edit-form"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSave();
              }}
              className="space-y-4"
            >
              {fields.map((col) => (
                <fieldset key={col} className="min-w-0">
                  <legend className="mb-1 block text-xs font-semibold uppercase tracking-wider text-dbz-blue-light">
                    {t(`adminWiki.fields.${col}`)}
                    <span className="ml-2 font-mono font-normal normal-case text-white/30">
                      {col}
                    </span>
                  </legend>
                  <SmartField
                    table={panel === "new-variant" ? "db_character_variants" : table}
                    col={col}
                    value={draft[col] ?? ""}
                    original={row?.[col]}
                    onChange={(v) => setDraft((prev) => ({ ...prev, [col]: v }))}
                    onUploadStateChange={(busy) => {
                      if (busy) uploads.current.add(col);
                      else uploads.current.delete(col);
                      setUploading(uploads.current.size > 0);
                    }}
                  />
                </fieldset>
              ))}
            </form>
          )}
        </div>

        {(!panel || panel === "new-variant") && (
          <footer className="flex items-center justify-end gap-2 border-t border-white/10 bg-black/50 px-5 py-4">
            <button type="button" onClick={onClose} className="btn btn-ghost">
              {t("wikiAdminUi.cancel")}
            </button>
            <button
              type="submit"
              form="quick-edit-form"
              disabled={loading || saving || uploading}
              className="btn btn-primary"
            >
              <Enregistrer className="h-4 w-4" />
              {saving ? t("common.loading") : t("common.save")}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
