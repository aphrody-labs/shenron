"use client";
// SPDX-License-Identifier: Apache-2.0
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CocheCercle, Enregistrer, Plus } from "@aphrody/shenron-ui/icones";
import { useRouter } from "next/navigation";
import { ApiError, apiAt } from "@/lib/admin-api";
import { assetUrl } from "@/lib/assets";
import { ImageField } from "@/components/admin/ImageField";
import {
  ensurePersistedVariant,
  findExistingDbVariant,
  isSyntheticVariantId,
  type CuratedVariantSeed,
} from "@/lib/wiki-curated-variant-seed";

type Row = Record<string, unknown>;

interface DisplayedAppearance {
  id: number;
  image: string;
  label: string;
}

function normLabel(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function VariantAppearancesPanel({
  variantId,
  characterId,
  variantSeed,
  displayedAppearances = [],
  initialAppearance = null,
}: {
  variantId: string;
  characterId: string;
  variantSeed?: CuratedVariantSeed;
  displayedAppearances?: DisplayedAppearance[];
  initialAppearance?: DisplayedAppearance | "new" | null;
}) {
  const tw = useTranslations("wikiAdminUi");
  const router = useRouter();
  const qc = useQueryClient();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [resolvedVariantId, setResolvedVariantId] = useState<string>(variantId);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [image, setImage] = useState("");
  const [altText, setAltText] = useState("");
  const [transformationId, setTransformationId] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [didInitTarget, setDidInitTarget] = useState(false);

  useEffect(() => {
    setResolvedVariantId(variantId);
    if (!isSyntheticVariantId(variantId) || !variantSeed) return;
    let alive = true;
    findExistingDbVariant(client, variantSeed.characterId, variantSeed.slug)
      .then((existing) => {
        if (alive && existing && Number(existing.id) > 0) {
          setResolvedVariantId(String(existing.id));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [client, variantId, variantSeed]);

  const hasPersistedVariant = !isSyntheticVariantId(resolvedVariantId);

  const listQuery = useQuery({
    queryKey: ["wiki-studio-variant-appearances", resolvedVariantId],
    enabled: hasPersistedVariant,
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_character_variant_appearances?as=byParent&col=variantId&id=${encodeURIComponent(resolvedVariantId)}`,
      ),
  });

  const transfoQuery = useQuery({
    queryKey: ["wiki-studio-char-transfos", characterId],
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_transformations?as=byParent&col=characterId&id=${encodeURIComponent(characterId)}`,
      ),
  });

  const rows = listQuery.data?.rows ?? [];
  const transfos = transfoQuery.data?.rows ?? [];
  const transfoNameMap = useMemo(
    () => new Map(transfos.map((t) => [Number(t.id), String(t.name ?? `#${t.id}`)])),
    [transfos],
  );

  const matchTransfoId = (label: string): string => {
    const wanted = normLabel(label);
    if (!wanted) return "";
    const exact = transfos.find((t) => normLabel(String(t.name ?? "")) === wanted);
    if (exact) return String(exact.id);
    const partial = transfos.find((t) => {
      const n = normLabel(String(t.name ?? ""));
      return n.length >= 3 && (wanted.includes(n) || n.includes(wanted));
    });
    return partial ? String(partial.id) : "";
  };

  const curatedOnlyAppearances = useMemo(() => {
    const dbLabels = new Set(
      rows.map((r) => {
        const tid = r.transformationId != null ? Number(r.transformationId) : null;
        return normLabel(
          (tid != null ? transfoNameMap.get(tid) : null) || (r.altText ? String(r.altText) : ""),
        );
      }),
    );
    const dbImages = new Set(rows.map((r) => String(r.image ?? "").trim()));
    return displayedAppearances.filter((app) => {
      if (app.id > 0 && rows.some((r) => Number(r.id) === app.id)) return false;
      if (dbImages.has(app.image.trim())) return false;
      const n = normLabel(app.label);
      if (n && dbLabels.has(n)) return false;
      return true;
    });
  }, [displayedAppearances, rows, transfoNameMap]);

  const startEdit = (row: Row) => {
    setEditingId(Number(row.id));
    setImage(row.image != null ? String(row.image) : "");
    setAltText(row.altText != null ? String(row.altText) : "");
    setTransformationId(row.transformationId != null ? String(row.transformationId) : "");
    setAdding(false);
    setStatus(null);
  };

  const startCuratedOverride = (app: DisplayedAppearance) => {
    setAdding(true);
    setEditingId(null);
    setImage(app.image);
    setAltText(app.label);
    setTransformationId(matchTransfoId(app.label));
    setStatus(null);
  };

  const startNew = () => {
    setAdding(true);
    setEditingId(null);
    setImage("");
    setAltText("");
    setTransformationId("");
    setStatus(null);
  };

  useEffect(() => {
    if (didInitTarget || !initialAppearance) return;
    if (initialAppearance === "new") {
      setDidInitTarget(true);
      startNew();
      return;
    }
    if (hasPersistedVariant && listQuery.isLoading) return;
    setDidInitTarget(true);
    if (initialAppearance.id > 0) {
      const match = rows.find((r) => Number(r.id) === initialAppearance.id);
      if (match) {
        startEdit(match);
        return;
      }
    }
    startCuratedOverride(initialAppearance);
  }, [didInitTarget, hasPersistedVariant, initialAppearance, listQuery.isLoading, rows]);

  const save = async () => {
    if (!image.trim() || saving || uploading) return;
    setSaving(true);
    setStatus(null);
    try {
      let targetVariantId = Number(resolvedVariantId);
      if (isSyntheticVariantId(targetVariantId)) {
        if (!variantSeed) {
          throw new Error("Variante non enregistrée en base : enregistrez d'abord la variante.");
        }
        const persisted = await ensurePersistedVariant(client, variantSeed);
        targetVariantId = Number(persisted.id);
        setResolvedVariantId(String(targetVariantId));
      }
      const payload = {
        variantId: targetVariantId,
        transformationId: transformationId ? Number(transformationId) : null,
        image: image.trim(),
        altText: altText.trim() || "Apparence",
        visible: true,
      };
      let savedRow: Record<string, unknown> | undefined;
      if (adding) {
        const res = await client.post<{ ok: boolean; row?: Record<string, unknown> }>(
          "/db_character_variant_appearances",
          payload,
        );
        savedRow = res.row;
        setStatus({ ok: true, msg: "Apparence ajoutée à cette version." });
        setAdding(false);
      } else if (editingId != null) {
        const res = await client.put<{ ok: boolean; row?: Record<string, unknown> }>(
          `/db_character_variant_appearances/${editingId}`,
          payload,
        );
        savedRow = res.row;
        setStatus({ ok: true, msg: "Apparence mise à jour." });
        setEditingId(null);
      }
      if (typeof window !== "undefined") {
        const tid = payload.transformationId;
        const resolvedLabel =
          (tid != null ? transfoNameMap.get(tid) : null) || payload.altText || "Apparence";
        window.dispatchEvent(
          new CustomEvent("shenron:character-portrait-updated", {
            detail: {
              characterId: Number(characterId),
              variantId: targetVariantId,
              appearance: {
                id: Number(savedRow?.id ?? editingId ?? Date.now()),
                image: payload.image,
                label: resolvedLabel,
              },
            },
          }),
        );
      }
      await qc.invalidateQueries({
        queryKey: ["wiki-studio-variant-appearances", String(targetVariantId)],
      });
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? `${err.status}: ${err.message}`
          : err instanceof Error
            ? err.message
            : "Échec sauvegarde";
      setStatus({ ok: false, msg });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-white/65">
          {tw("variantAppearancesIntro", { count: rows.length + curatedOnlyAppearances.length })}
        </p>
        <button type="button" onClick={startNew} className="btn btn-primary h-8 px-3 text-xs">
          <Plus className="h-3.5 w-3.5" /> {tw("addAppearance")}
        </button>
      </div>

      {status && (
        <p
          role={status.ok ? "status" : "alert"}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            status.ok
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-dbz-red/40 bg-dbz-red/10 text-dbz-red"
          }`}
        >
          {status.ok && <CocheCercle className="h-3.5 w-3.5 shrink-0" />}
          {status.msg}
        </p>
      )}

      {(adding || editingId != null) && (
        <div className="space-y-3 rounded-xl border border-dbz-orange/35 bg-black/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-saiyan text-sm uppercase text-dbz-orange">
              {adding ? "Photo de forme (3:4 / 1:1)" : `Apparence #${editingId}`}
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-ghost h-8 px-2.5 text-xs"
                onClick={() => {
                  setAdding(false);
                  setEditingId(null);
                }}
              >
                {tw("cancel")}
              </button>
              <button
                type="button"
                disabled={!image.trim() || saving || uploading}
                onClick={() => void save()}
                className="btn btn-primary h-8 px-3 text-xs"
              >
                <Enregistrer className="h-3.5 w-3.5" />{" "}
                {uploading ? "Envoi…" : saving ? tw("loading") : tw("save")}
              </button>
            </div>
          </div>
          <select
            className="input text-xs"
            value={transformationId}
            onChange={(e) => setTransformationId(e.target.value)}
          >
            <option value="">{tw("baseForm")}</option>
            {transfos.map((t) => (
              <option key={Number(t.id)} value={String(t.id)}>
                {String(t.name ?? `#${t.id}`)}
              </option>
            ))}
          </select>
          <input
            className="input text-xs"
            placeholder={tw("appearanceAltPlaceholder")}
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
          />
          <ImageField
            value={image}
            onChange={setImage}
            onUploadStateChange={setUploading}
            subdir="characters"
            column="image"
            cropAspect="portrait"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-ghost text-xs"
              onClick={() => {
                setAdding(false);
                setEditingId(null);
              }}
            >
              {tw("cancel")}
            </button>
            <button
              type="button"
              disabled={!image.trim() || saving || uploading}
              onClick={() => void save()}
              className="btn btn-primary text-xs"
            >
              <Enregistrer className="h-3.5 w-3.5" />{" "}
              {uploading ? "Envoi…" : saving ? tw("loading") : tw("save")}
            </button>
          </div>
        </div>
      )}

      {listQuery.isLoading ? (
        <p className="text-xs text-white/50">{tw("loading")}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rows.map((row) => {
            const rid = Number(row.id);
            const tid = row.transformationId != null ? Number(row.transformationId) : null;
            const label =
              (tid != null ? transfoNameMap.get(tid) : null) ||
              (row.altText ? String(row.altText) : `#${rid}`);
            return (
              <div
                key={rid}
                className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] p-2 space-y-2"
              >
                <div className="aspect-[3/4] overflow-hidden rounded-lg bg-black/40">
                  {row.image ? (
                    <img
                      src={assetUrl(String(row.image))}
                      alt={label}
                      className="h-full w-full object-contain"
                    />
                  ) : null}
                </div>
                <p className="truncate text-xs font-semibold text-white">{label}</p>
                <button
                  type="button"
                  onClick={() => startEdit(row)}
                  className="w-full rounded border border-dbz-orange/40 bg-dbz-orange/15 py-1 text-[10px] font-bold uppercase text-dbz-orange hover:bg-dbz-orange hover:text-black"
                >
                  {tw("edit")}
                </button>
              </div>
            );
          })}
          {curatedOnlyAppearances.map((app) => (
            <div
              key={`curated-${app.id}`}
              className="overflow-hidden rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-2 space-y-2"
            >
              <div className="aspect-[3/4] overflow-hidden rounded-lg bg-black/40">
                <img
                  src={assetUrl(app.image)}
                  alt={app.label}
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="truncate text-xs font-semibold text-white">{app.label}</p>
              <button
                type="button"
                onClick={() => startCuratedOverride(app)}
                className="w-full rounded border border-dbz-orange/40 bg-dbz-orange/15 py-1 text-[10px] font-bold uppercase text-dbz-orange hover:bg-dbz-orange hover:text-black"
              >
                {tw("edit")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
