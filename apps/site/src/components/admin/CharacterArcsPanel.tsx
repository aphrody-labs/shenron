"use client";
// SPDX-License-Identifier: Apache-2.0
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CocheCercle, Enregistrer, Plus } from "@aphrody/shenron-ui/icones";
import { useRouter } from "next/navigation";
import { ApiError, apiAt } from "@/lib/admin-api";
import { ImageField } from "@/components/admin/ImageField";

type Row = Record<string, unknown>;

export function CharacterArcsPanel({ characterId }: { characterId: string }) {
  const tw = useTranslations("wikiAdminUi");
  const router = useRouter();
  const qc = useQueryClient();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [editingArcId, setEditingArcId] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [appearanceImage, setAppearanceImage] = useState("");
  const [newArcId, setNewArcId] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newImage, setNewImage] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const arcsQuery = useQuery({
    queryKey: ["wiki-studio-char-arcs", characterId],
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_character_arcs?as=byParent&col=characterId&id=${encodeURIComponent(characterId)}`,
      ),
  });

  const optionsQuery = useQuery({
    queryKey: ["wiki-studio-arc-options"],
    queryFn: () =>
      client.get<{ options: Array<{ id: number; label: string }> }>(`/db_arcs?as=options`),
  });

  const rows = arcsQuery.data?.rows ?? [];
  const arcOptions = optionsQuery.data?.options ?? [];
  const arcNameMap = useMemo(
    () => new Map(arcOptions.map((o) => [Number(o.id), o.label])),
    [arcOptions],
  );
  const usedArcIds = useMemo(() => new Set(rows.map((r) => Number(r.arcId))), [rows]);
  const availableArcs = arcOptions.filter((o) => !usedArcIds.has(Number(o.id)));

  const startEdit = (row: Row) => {
    setEditingArcId(Number(row.arcId));
    setNote(row.note != null ? String(row.note) : "");
    setAppearanceImage(row.appearanceImage != null ? String(row.appearanceImage) : "");
    setStatus(null);
  };

  const saveEdit = async () => {
    if (editingArcId == null || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.put(
        `/db_character_arcs/${encodeURIComponent(`${characterId},${editingArcId}`)}`,
        {
          note: note.trim() || null,
          appearanceImage: appearanceImage.trim() || null,
        },
      );
      setStatus({ ok: true, msg: "Arc mis à jour." });
      setEditingArcId(null);
      await qc.invalidateQueries({ queryKey: ["wiki-studio-char-arcs", characterId] });
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiError ? `${err.status}: ${err.message}` : "Échec sauvegarde";
      setStatus({ ok: false, msg });
    } finally {
      setSaving(false);
    }
  };

  const createArc = async () => {
    const aid = Number(newArcId);
    if (!Number.isSafeInteger(aid) || aid <= 0 || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.post("/db_character_arcs", {
        characterId: Number(characterId),
        arcId: aid,
        note: newNote.trim() || null,
        appearanceImage: newImage.trim() || null,
      });
      setStatus({ ok: true, msg: "Arc ajouté au personnage." });
      setAdding(false);
      setNewArcId("");
      setNewNote("");
      setNewImage("");
      await qc.invalidateQueries({ queryKey: ["wiki-studio-char-arcs", characterId] });
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiError ? `${err.status}: ${err.message}` : "Échec création";
      setStatus({ ok: false, msg });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-white/65">{tw("manageCharacterArcs", { count: rows.length })}</p>
        {availableArcs.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setAdding((v) => !v);
              setStatus(null);
            }}
            className="btn btn-primary h-8 px-3 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> {tw("addArc")}
          </button>
        )}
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

      {adding && (
        <div className="space-y-3 rounded-xl border border-dbz-orange/35 bg-black/40 p-4">
          <h4 className="font-saiyan text-sm uppercase text-dbz-orange">{tw("newArc")}</h4>
          <select
            className="input text-xs"
            value={newArcId}
            onChange={(e) => setNewArcId(e.target.value)}
          >
            <option value="">{tw("chooseArc")}</option>
            {availableArcs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <textarea
            className="input min-h-[70px] text-xs"
            placeholder={tw("arcNotePlaceholder")}
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
          />
          <ImageField
            value={newImage}
            onChange={setNewImage}
            subdir="characters"
            column="appearanceImage"
            cropAspect="portrait"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-ghost text-xs"
              onClick={() => setAdding(false)}
            >
              {tw("cancel")}
            </button>
            <button
              type="button"
              disabled={!newArcId || saving}
              onClick={() => void createArc()}
              className="btn btn-primary text-xs"
            >
              <Enregistrer className="h-3.5 w-3.5" /> {tw("add")}
            </button>
          </div>
        </div>
      )}

      {arcsQuery.isLoading ? (
        <p className="text-xs text-white/50">{tw("loadingArcs")}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-white/50">
          {tw("noArcsYet")}
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const aid = Number(row.arcId);
            const isEditing = editingArcId === aid;
            const arcTitle = arcNameMap.get(aid) ?? `Arc #${aid}`;
            return (
              <div
                key={aid}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-sm text-white">{arcTitle}</h4>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(row)}
                      className="rounded border border-dbz-orange/40 bg-dbz-orange/15 px-2.5 py-1 text-[10px] font-bold uppercase text-dbz-orange hover:bg-dbz-orange hover:text-black"
                    >
                      {tw("edit")}
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-3">
                    <textarea
                      className="input min-h-[80px] text-xs"
                      value={note}
                      placeholder={tw("arcEditNotePlaceholder")}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <ImageField
                      value={appearanceImage}
                      onChange={setAppearanceImage}
                      subdir="characters"
                      column="appearanceImage"
                      cropAspect="portrait"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        className="btn btn-ghost text-xs"
                        onClick={() => setEditingArcId(null)}
                      >
                        {tw("cancel")}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void saveEdit()}
                        className="btn btn-primary text-xs"
                      >
                        <Enregistrer className="h-3.5 w-3.5" /> {tw("save")}
                      </button>
                    </div>
                  </div>
                ) : (
                  row.note != null &&
                  String(row.note).trim() !== "" && (
                    <p className="text-xs leading-relaxed text-white/75">{String(row.note)}</p>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
