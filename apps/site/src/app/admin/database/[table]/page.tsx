/* oxlint-disable jsx-a11y/control-has-associated-label -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alerte,
  CocheCercle,
  Corbeille,
  Crayon,
  Croix,
  Enregistrer,
  FlecheGauche,
  Plus,
  Recherche,
} from "@aphrody/shenron-ui/icones";
import { useState, type ReactNode, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { SmartField } from "@/components/admin/SmartField";
import { api, apiAt } from "@/lib/admin-api";
import { assetUrl } from "@/lib/assets";
import { columnLabel, tableLabel } from "@/lib/db-labels";
import { WIKI_TABLE_SPECS, crudBase, isWikiTable } from "@/lib/wiki-tables";
import { buildSubmitBody, IMAGE_COL_RE, isImageColumn, isStudioTable } from "@/lib/wiki-fields";
import { browserWikiSnapshotHash } from "@/lib/wiki-snapshot";
import {
  normalizeWikiListQuery,
  wikiCollectionSearch,
  wikiPageWindow,
} from "@/lib/wiki-collection-query";

interface TableSpec {
  name: string;
  pk: string;
  readonly: boolean;
  mutableColumns: string[];
  description: string | null;
}

export default function TablePage() {
  const common = useTranslations("common");
  const t = useTranslations("admin.databaseTable");
  const dbLabels = useTranslations("admin.database");
  const adminCatalogText = useTranslations("adminWikiCatalog");
  const format = useFormatter();
  const { table } = useParams<{ table: string }>();
  const router = useRouter();
  // `?q=` pré-remplit la recherche : la worklist /admin/wiki/todo ouvre ainsi
  // directement la fiche à compléter des tables sans studio.
  const initialSearch = useSearchParams().get("q")?.trim() ?? "";
  const searchParams = useSearchParams();
  const workflow = searchParams.get("workflow") === "character";
  const characterId = searchParams.get("characterId") ?? "";
  const versionId = searchParams.get("versionId") ?? "";
  const variantId = searchParams.get("variantId") ?? "";
  const parentId = searchParams.get("parentId") ?? "";
  const workflowStep = searchParams.get("workflowStep") ?? "content";
  const parentColumn =
    table === "db_character_variants" || table === "db_character_continuities"
      ? "characterId"
      : table === "db_character_relations" ||
          table === "db_character_variant_battles" ||
          table === "db_character_variant_staff_credits" ||
          table === "db_character_variant_voice_actors" ||
          table === "db_character_variant_appearances" ||
          table === "db_character_variant_technique_uses"
        ? "variantId"
        : null;
  const parentFilter = useMemo(
    () =>
      workflow && parentColumn && /^\d+$/.test(parentId)
        ? { column: parentColumn, id: parentId }
        : null,
    [workflow, parentColumn, parentId],
  );
  const wiki = isWikiTable(table);
  const studio = isStudioTable(table);
  const client = wiki ? apiAt(crudBase(table)) : api;
  const collection = wiki ? `/${table}` : `/database/${table}`;
  const rowPath = (id: unknown) => `${collection}/${encodeURIComponent(String(id))}`;
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);
  const [autoEditHandled, setAutoEditHandled] = useState<string | null>(null);
  const autoCreateHandled = useRef(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    msg: string;
  } | null>(null);
  const limit = 25;
  const fieldLabel = (column: string) =>
    table === "db_character_variant_staff_credits" && column === "image"
      ? adminCatalogText("fields.episodeImage")
      : table === "db_battles" && column === "image"
        ? adminCatalogText("fields.battleImage")
        : table === "db_battles" && column === "imageAlt"
          ? adminCatalogText("fields.battleImageAlt")
          : table === "db_character_variant_technique_uses" ||
              table === "db_character_variant_appearances" ||
              table === "db_character_variant_staff_credits" ||
              table === "db_character_variant_voice_actors"
            ? adminCatalogText(`fields.${column}` as AdminWikiFieldKey)
            : columnLabel(dbLabels, column);
  const offset = page * limit;
  const listQuery = normalizeWikiListQuery({ limit, offset, q: debouncedSearch });
  const collectionQuery = parentFilter
    ? wikiCollectionSearch({ kind: "byParent", col: parentFilter.column, id: parentFilter.id })
    : wikiCollectionSearch(listQuery);
  const qc = useQueryClient();

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const wikiSpecRaw = WIKI_TABLE_SPECS[table];
  const tableSpec = useQuery({
    queryKey: ["db", "tables"],
    queryFn: () => api.get<{ tables: TableSpec[] }>("/database/tables"),
    enabled: !wikiSpecRaw,
  });
  const spec: TableSpec | undefined = wikiSpecRaw
    ? {
        name: wikiSpecRaw.name,
        pk: Array.isArray(wikiSpecRaw.pk) ? wikiSpecRaw.pk.join(",") : wikiSpecRaw.pk,
        readonly: false,
        mutableColumns: wikiSpecRaw.mutableColumns,
        description: null,
      }
    : tableSpec.data?.tables.find((candidate) => candidate.name === table);

  // Identifiant d'une ligne. `spec.pk` peut porter PLUSIEURS colonnes pour les
  // tables de jointure (« character_id,technique_id ») : lire `row[spec.pk]` tel
  // quel rendait `undefined`, donc une modale « supprimer l'entrée undefined » et
  // un PUT/DELETE sur /<table>/undefined. Les colonnes de pk sont déclarées en
  // snake_case alors que les lignes arrivent en camelCase (cf. `pkCamelKeys` de
  // lib/wiki-admin) → on tente les deux, et on joint par « , », la forme que
  // `pkCondition` sait redécouper côté serveur.
  const pkCols = spec
    ? spec.pk
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : [];
  const cellOfPk = (row: Record<string, unknown>, col: string): unknown => {
    if (col in row) return row[col];
    const camel = col.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
    return row[camel];
  };
  const rowId = (row: Record<string, unknown>): string =>
    pkCols.map((c) => String(cellOfPk(row, c) ?? "")).join(",");

  // Entités wiki « contenu » → studio d'édition visuelle (form + aperçu live) ;
  // les autres tables gardent la modale générique.
  const openCreate = () =>
    studio ? router.push(`/admin/wiki/studio/${table}/new`) : setCreating(true);
  const openEdit = (row: Record<string, unknown>) => {
    if (studio && spec)
      router.push(`/admin/wiki/studio/${table}/${encodeURIComponent(rowId(row))}`);
    else setEditing(row);
  };

  // Débounce de la recherche → une requête par terme stabilisé (pas par frappe).
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const rows = useQuery({
    queryKey: ["db", table, parentFilter?.column, parentFilter?.id, listQuery],
    queryFn: () =>
      client.get<{ rows: Record<string, unknown>[]; total: number }>(
        `${collection}?${collectionQuery}`,
      ),
    enabled: !!table,
  });

  const editId = workflow ? searchParams.get("editId") : null;
  const createRequested = workflow && searchParams.get("create") === "1";
  // Open the requested row once it is loaded, adjusting state during render.
  if (editId && rows.data && autoEditHandled !== editId) {
    const target = rows.data.rows.find((row) => rowId(row) === editId);
    if (target) {
      setAutoEditHandled(editId);
      setEditing(target);
    }
  }
  useEffect(() => {
    if (createRequested && !autoCreateHandled.current) {
      autoCreateHandled.current = true;
      setCreating(true);
    }
  }, [createRequested]);

  const creationDefaults = useMemo(() => {
    if (!parentFilter) return {};
    const defaults: Record<string, unknown> = { [parentFilter.column]: Number(parentFilter.id) };
    if (table === "db_character_relations" && /^\d+$/.test(characterId)) {
      defaults.characterId = Number(characterId);
    }
    return defaults;
  }, [characterId, parentFilter, table]);

  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => client.post(collection, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["db", table] });
      setCreating(false);
      setToast({ type: "success", msg: t("created") });
    },
    onError: (err: Error) => {
      setToast({ type: "error", msg: t("errorMessage", { message: err.message }) });
    },
  });

  const update = useMutation({
    mutationFn: async (data: { id: unknown; body: Record<string, unknown> }) => {
      if (table !== "db_character_variants") return client.put(rowPath(data.id), data.body);
      if (!editing || rowId(editing) !== String(data.id)) {
        throw new Error(t("staleRow"));
      }
      const expected = structuredClone(editing);
      return client.put(rowPath(data.id), {
        ...data.body,
        expected,
        expectedSha256: await browserWikiSnapshotHash(expected),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["db", table] });
      setEditing(null);
      setToast({ type: "success", msg: t("updated") });
    },
    onError: (err: Error) => {
      setToast({ type: "error", msg: t("errorMessage", { message: err.message }) });
    },
  });

  const remove = useMutation({
    mutationFn: (id: unknown) => client.delete(rowPath(id)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["db", table] });
      setDeleteTarget(null);
      setToast({ type: "success", msg: t("deleted") });
    },
    onError: (err: Error) => {
      setDeleteTarget(null);
      setToast({ type: "error", msg: t("errorMessage", { message: err.message }) });
    },
  });

  const humanLabel =
    table === "db_character_variant_technique_uses"
      ? adminCatalogText("tables.db_character_variant_technique_uses")
      : table === "db_character_variant_appearances"
        ? adminCatalogText("tables.db_character_variant_appearances")
        : table === "db_character_variant_staff_credits"
          ? adminCatalogText("tables.db_character_variant_staff_credits")
          : table === "db_character_variant_voice_actors"
            ? adminCatalogText("tables.db_character_variant_voice_actors")
            : tableLabel(dbLabels, table);
  const workflowReturnParams = new URLSearchParams();
  if (characterId) workflowReturnParams.set("characterId", characterId);
  if (versionId) workflowReturnParams.set("versionId", versionId);
  if (variantId) workflowReturnParams.set("variantId", variantId);
  workflowReturnParams.set(
    "step",
    ["content", "additionalInformation", "voiceActors", "animationCredits"].includes(workflowStep)
      ? "3"
      : "2",
  );
  const workflowReturnHref = `/admin/wiki/characters?${workflowReturnParams.toString()}`;
  const workflowContext = [
    searchParams.get("characterLabel"),
    searchParams.get("versionLabel"),
    searchParams.get("sagaLabel"),
  ].filter(Boolean);
  const cols = rows.data?.rows[0] ? Object.keys(rows.data.rows[0]) : [];
  const total = rows.data?.total ?? 0;
  const pagination = wikiPageWindow(total, listQuery);
  // A changed result count can invalidate the requested page; the pure bound converges once.
  if (rows.data && pagination.page !== page) setPage(pagination.page);

  return (
    <div className="space-y-4">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm shadow-xl ${
            toast.type === "success"
              ? "border-green-500/50 bg-dbz-card text-green-300"
              : "border-red-500/50 bg-dbz-card text-red-300"
          }`}
        >
          {toast.type === "success" ? (
            <CocheCercle className="h-4 w-4 shrink-0" />
          ) : (
            <Alerte className="h-4 w-4 shrink-0" />
          )}
          {toast.msg}
        </div>
      )}

      {/* En-tête */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => router.push("/admin/database")}
          className="btn btn-ghost"
        >
          <FlecheGauche className="h-4 w-4" />
          <span className="sr-only">{common("back")}</span>
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="font-saiyan text-xl uppercase text-dbz-orange">{humanLabel}</h2>
          {spec?.description && <p className="text-xs text-white/50">{spec.description}</p>}
          <code className="text-[10px] text-white/25 font-mono">{table}</code>
        </div>
        <div className="text-sm text-white/50 tabular-nums">
          {rows.data ? (
            t("count", { total, page: page + 1, pages: pagination.pages })
          ) : (
            <output>{rows.isError ? common("error") : common("loading")}</output>
          )}
        </div>
        {spec && !spec.readonly && (
          <button type="button" onClick={openCreate} className="btn btn-primary">
            <Plus className="h-4 w-4" />
            {t("newEntry")}
          </button>
        )}
      </div>

      {workflow && (
        <div className="dbz-panel flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light">
              {adminCatalogText("characterEditor.workflowContext")}
            </p>
            <p className="mt-1 truncate text-sm text-white/85">
              {workflowContext.join("  /  ") || adminCatalogText("characterEditor.selectedSaga")}
            </p>
          </div>
          <Link href={workflowReturnHref} className="btn btn-ghost min-h-11">
            <FlecheGauche className="h-4 w-4" />
            {adminCatalogText("characterEditor.returnToSteps")}
          </Link>
        </div>
      )}

      {/* Recherche (tables wiki disposant d'une colonne libellé) */}
      {!parentFilter &&
        wiki &&
        spec?.mutableColumns.some((c) =>
          ["name", "title", "slug", "nameJa", "titleJa"].includes(c),
        ) && (
          <div className="relative max-w-sm">
            <Recherche className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
            <input
              type="search"
              className="input pl-9"
              aria-label={t("searchIn", { label: humanLabel.toLowerCase() })}
              placeholder={t("searchInPlaceholder", { label: humanLabel.toLowerCase() })}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
        )}

      {/* Tableau */}
      {rows.isLoading ? (
        <div className="card animate-pulse h-64" />
      ) : rows.isError ? (
        <div className="card text-center py-12">
          <p className="text-dbz-orange font-saiyan uppercase mb-1">{t("loadErrorTitle")}</p>
          <p className="text-white/50 text-sm">{t("loadErrorText")}</p>
        </div>
      ) : rows.data?.rows.length === 0 ? (
        <div className="card text-center py-12">
          <p className="font-saiyan text-xl uppercase text-white/50 mb-1">{t("emptyTitle")}</p>
          <p className="text-white/50 text-sm mb-4">{t("emptyText")}</p>
          {spec && !spec.readonly && (
            <button type="button" onClick={openCreate} className="btn btn-primary">
              <Plus className="h-4 w-4" />
              {t("createFirst")}
            </button>
          )}
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-dbz-border/60 bg-dbz-card/40">
              <tr>
                {cols.map((c) => (
                  <th
                    key={c}
                    className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light whitespace-nowrap"
                    title={c}
                  >
                    {fieldLabel(c)}
                  </th>
                ))}
                <th className="w-20 px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-dbz-border/30">
              {rows.data?.rows.map((row, i) => (
                <tr
                  key={rowId(row) || `ligne-${i}`}
                  className="hover:bg-dbz-orange/5 transition-colors"
                >
                  {cols.map((c) => (
                    <td key={c} className="max-w-[200px] truncate px-3 py-2 text-xs">
                      {renderCell(row[c], c, table, { yes: t("yes"), no: t("no") }, (d) =>
                        format.dateTime(d),
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right">
                    {!spec?.readonly && (
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="btn btn-ghost px-2 h-7 text-xs"
                          title={t("edit")}
                        >
                          <Crayon className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          className="btn btn-ghost px-2 h-7 text-xs text-red-400 hover:border-red-500/50 hover:bg-red-500/10"
                          title={t("delete")}
                        >
                          <Corbeille className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={rows.isFetching || (rows.data ? !pagination.hasPrevious : page === 0)}
          className="btn btn-ghost"
        >
          {t("previousPage")}
        </button>
        <span className="text-xs text-white/50 tabular-nums">
          {pagination.start}–{pagination.end} / {format.number(total)}
        </span>
        <button
          type="button"
          onClick={() => setPage((p) => p + 1)}
          disabled={rows.isFetching || !rows.data || !pagination.hasNext}
          className="btn btn-ghost"
        >
          {t("nextPage")}
        </button>
      </div>

      {/* Modale création */}
      {creating && spec && (
        <EditModal
          mode="create"
          row={creationDefaults}
          spec={spec}
          onClose={() => setCreating(false)}
          onSave={(body) => create.mutate(body)}
          saving={create.isPending}
        />
      )}

      {/* Modale édition */}
      {editing && spec && (
        <EditModal
          mode="edit"
          row={editing}
          rowId={rowId(editing)}
          spec={
            workflow &&
            workflowStep === "additionalInformation" &&
            table === "db_character_variants"
              ? { ...spec, mutableColumns: ["article"] }
              : spec
          }
          onClose={() => setEditing(null)}
          onSave={(body) => update.mutate({ id: rowId(editing), body })}
          saving={update.isPending}
        />
      )}

      {/* Modale confirmation suppression */}
      {deleteTarget && spec && (
        <DeleteModal
          rowId={rowId(deleteTarget)}
          tableName={humanLabel}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => remove.mutate(rowId(deleteTarget))}
          deleting={remove.isPending}
        />
      )}
    </div>
  );
}

function renderCell(
  v: unknown,
  col: string,
  table: string,
  booleanLabels: { yes: string; no: string },
  formatDate: (date: Date) => string,
): ReactNode {
  if (v === null || v === undefined) return <span className="text-white/25">—</span>;
  if (typeof v === "boolean") return v ? booleanLabels.yes : booleanLabels.no;
  if (typeof v === "object")
    return (
      <code className="text-[10px] text-white/50 font-mono">{JSON.stringify(v).slice(0, 60)}</code>
    );
  const s = String(v);

  // Détection image : chemin DB relatif ("./assets/dbz/characters/goku.webp")
  // → résolu vers le host du bot via assetUrl ; ou URL http(s) pointant une image.
  const isImageCol = !!col && (table ? isImageColumn(table, col) : IMAGE_COL_RE.test(col));
  const isImagePath = /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(s);
  const isHttpImage = /^https?:\/\/.+\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i.test(s);
  if (isImageCol && (isImagePath || isHttpImage) && s.length < 300) {
    const src = assetUrl(s);
    return (
      <a href={src} target="_blank" rel="noreferrer" className="inline-block">
        <img
          src={src}
          alt=""
          loading="lazy"
          className="h-10 w-10 rounded object-cover border border-dbz-border"
        />
      </a>
    );
  }

  // URL externe http(s) → lien tronqué
  if (/^https?:\/\//.test(s)) {
    return (
      <a
        href={s}
        target="_blank"
        rel="noreferrer"
        className="text-dbz-orange/80 hover:text-dbz-orange hover:underline"
      >
        {s.length > 45 ? `${s.slice(0, 45)}…` : s}
      </a>
    );
  }

  // Timestamp numérique Unix ms ou s
  if (col && /date|at$/i.test(col) && /^\d{10,13}$/.test(s)) {
    const ms = s.length === 10 ? Number(s) * 1000 : Number(s);
    return <span className="text-white/70">{formatDate(new Date(ms))}</span>;
  }

  return <span className="font-mono text-white/80">{s}</span>;
}

interface EditProps {
  row: Record<string, unknown>;
  /** Identifiant lisible de la ligne (composite joint par « , » le cas échéant). */
  rowId?: string;
  spec: TableSpec;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => void;
  saving: boolean;
  mode: "create" | "edit";
}

type AdminWikiFieldKey =
  | "fields.variantId"
  | "fields.techniqueId"
  | "fields.transformationId"
  | "fields.sourceType"
  | "fields.sourceLabel"
  | "fields.sourceUrl"
  | "fields.note"
  | "fields.image"
  | "fields.altText"
  | "fields.sortOrder"
  | "fields.visible"
  | "fields.battleImage"
  | "fields.battleImageAlt"
  | "fields.voiceActorId"
  | "fields.roleNotes"
  | "fields.episodeNumber"
  | "fields.sceneTitle"
  | "fields.animationSupervisor"
  | "fields.supervisorSlug"
  | "fields.keyAnimators"
  | "fields.episodeUrl"
  | "fields.episodeImage";

function EditModal({ row, rowId, spec, onClose, onSave, saving, mode }: EditProps) {
  const adminCatalogText = useTranslations("adminWikiCatalog");
  const t = useTranslations("admin.databaseTable");
  const dbLabels = useTranslations("admin.database");
  const common = useTranslations("common");
  const supplementaryArticle =
    spec.name === "db_character_variants" &&
    spec.mutableColumns.length === 1 &&
    spec.mutableColumns[0] === "article";
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(spec.mutableColumns.map((c) => [c, row[c] != null ? String(row[c]) : ""])),
  );

  const submit = () => {
    onSave(buildSubmitBody(draft, row, spec.mutableColumns, { mode, table: spec.name }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur">
      <div className="dbz-panel w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="font-saiyan text-lg uppercase text-dbz-orange">
              {mode === "create" ? t("newEntry") : t("editEntry")}
            </h3>
            <p className="text-xs text-white/50 font-mono mt-0.5">
              {mode === "create" ? spec.name : `${spec.name} · ${spec.pk} = ${rowId ?? ""}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost px-2"
            aria-label={common("close")}
          >
            <Croix className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          {spec.mutableColumns.map((c) => (
            <div key={c}>
              <label className="mb-1 block text-xs font-semibold text-dbz-blue-light uppercase tracking-wider">
                {spec.name === "db_character_variant_staff_credits" && c === "image"
                  ? adminCatalogText("fields.episodeImage")
                  : supplementaryArticle
                    ? adminCatalogText(
                        "characterEditor.sections.additionalInformation.articleField",
                      )
                    : spec.name === "db_character_variant_technique_uses" ||
                        spec.name === "db_character_variant_appearances" ||
                        spec.name === "db_character_variant_staff_credits" ||
                        spec.name === "db_character_variant_voice_actors"
                      ? adminCatalogText(`fields.${c}` as AdminWikiFieldKey)
                      : columnLabel(dbLabels, c)}
                <span className="ml-2 text-white/25 font-mono normal-case font-normal">{c}</span>
              </label>
              <SmartField
                table={spec.name}
                col={c}
                value={draft[c] ?? ""}
                original={row[c]}
                onChange={(v) => setDraft((d) => ({ ...d, [c]: v }))}
              />
              {supplementaryArticle && (
                <p className="mt-2 text-xs leading-5 text-white/60">
                  {adminCatalogText("characterEditor.sections.additionalInformation.articleHelp")}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-dbz-border/40 pt-4">
          <button type="button" onClick={onClose} className="btn btn-ghost">
            {common("cancel")}
          </button>
          <button type="button" onClick={submit} disabled={saving} className="btn btn-primary">
            <Enregistrer className="h-3 w-3" />
            {saving ? t("saving") : t("saveChanges")}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteProps {
  rowId: string;
  tableName: string;
  onClose: () => void;
  onConfirm: () => void;
  deleting: boolean;
}

function DeleteModal({ rowId, tableName, onClose, onConfirm, deleting }: DeleteProps) {
  const t = useTranslations("admin.databaseTable");
  const common = useTranslations("common");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur">
      <div className="dbz-panel w-full max-w-md p-6">
        <div className="mb-4 flex items-center gap-3">
          <Alerte className="h-6 w-6 text-red-400 shrink-0" />
          <h3 className="font-saiyan text-lg uppercase text-red-400">{t("deleteTitle")}</h3>
        </div>
        <p className="text-sm text-white/70 mb-1">
          {t.rich("deleteText", {
            id: rowId,
            section: tableName,
            code: (chunks) => <code className="text-dbz-orange font-mono text-xs">{chunks}</code>,
            strong: (chunks) => <strong className="text-white">{chunks}</strong>,
          })}
        </p>
        <p className="text-sm text-red-400/80 font-semibold mb-6">{t("irreversible")}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost" disabled={deleting}>
            {common("cancel")}
          </button>
          <button type="button" onClick={onConfirm} disabled={deleting} className="btn btn-danger">
            <Corbeille className="h-3.5 w-3.5" />
            {deleting ? t("deleting") : t("confirmDelete")}
          </button>
        </div>
      </div>
    </div>
  );
}
