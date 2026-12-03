"use client";

/**
 * Transformations d'un personnage (relation 1-N via `character_id`) — gérées
 * depuis le studio du perso plutôt que via la table globale + picker de perso.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Chargement,
  Corbeille,
  Croix,
  Etincelle,
  LienExterne,
  Plus,
} from "@aphrody/shenron-ui/icones";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ImageField } from "@/components/admin/ImageField";
import { apiAt } from "@/lib/admin-api";
import { assetUrl } from "@/lib/assets";
import { uploadSubdir } from "@/lib/wiki-fields";
import { crudBase } from "@/lib/wiki-tables";
import { wikiCollectionSearch } from "@/lib/wiki-collection-query";

interface TransfoRow {
  id: number;
  name: string;
  image: string | null;
  ki: string | null;
  characterId: number | null;
}

export function TransformationsPanel({ characterId }: { characterId: string }) {
  const t = useTranslations("admin.transformations");
  const qc = useQueryClient();
  const client = apiAt(crudBase("db_transformations"));
  const key = ["character-transformations", characterId];

  const list = useQuery({
    queryKey: key,
    queryFn: () =>
      client.get<{ rows: TransfoRow[] }>(
        `/db_transformations?${wikiCollectionSearch({ kind: "byParent", col: "characterId", id: characterId })}`,
      ),
  });

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [ki, setKi] = useState("");
  const [image, setImage] = useState("");

  const invalidate = () => qc.invalidateQueries({ queryKey: key });

  const create = useMutation({
    mutationFn: () =>
      client.post<{ ok: boolean; row?: TransfoRow }>("/db_transformations", {
        name: name.trim(),
        characterId: Number(characterId),
        ...(ki.trim() ? { ki: ki.trim() } : {}),
        ...(image.trim() ? { image: image.trim() } : {}),
      }),
    onSuccess: () => {
      invalidate();
      setAdding(false);
      setName("");
      setKi("");
      setImage("");
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => client.delete(`/db_transformations/${id}`),
    onSuccess: invalidate,
  });

  const rows = list.data?.rows ?? [];
  const busy = create.isPending || remove.isPending;

  return (
    <div className="dbz-panel space-y-4 p-5">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-dbz-blue-light">
        <Etincelle className="h-3.5 w-3.5" /> {t("title")}
        <span className="text-white/50">({rows.length})</span>
        {(list.isFetching || busy) && <Chargement className="h-3 w-3 animate-spin text-white/50" />}
      </div>

      <p className="text-xs text-white/50">{t("intro")}</p>

      {list.isError ? (
        <p className="text-xs text-red-400">{t("loadFailed")}</p>
      ) : rows.length === 0 && !adding ? (
        <p className="text-xs italic text-white/50">{t("empty")}</p>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex items-center gap-3 rounded border border-dbz-border bg-dbz-card/60 p-2"
            >
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded border border-dbz-border bg-dbz-bg">
                {row.image ? (
                  <img
                    src={assetUrl(row.image)}
                    alt={row.name}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-white/20">
                    <Etincelle className="h-4 w-4" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{row.name}</p>
                {row.ki && (
                  <p className="scouter-text text-[10px] text-dbz-orange">
                    {t("ki", { ki: row.ki })}
                  </p>
                )}
              </div>
              <Link
                href={`/admin/wiki/studio/db_transformations/${row.id}`}
                className="btn btn-ghost shrink-0 px-2 py-1 text-xs"
                title={t("editDetail")}
              >
                <LienExterne className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                title={t("remove")}
                disabled={busy}
                onClick={() => remove.mutate(row.id)}
                className="shrink-0 text-red-400 hover:text-red-300 disabled:opacity-50"
              >
                <Corbeille className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {adding ? (
        <div className="space-y-3 border-t border-white/10 pt-3">
          <label>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/50">
              {t("name")}
            </span>
            <input
              className="input text-sm"
              placeholder={t("namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/50">
              {t("kiOptional")}
            </span>
            <input
              className="input text-sm"
              placeholder={t("kiPlaceholder")}
              value={ki}
              onChange={(e) => setKi(e.target.value)}
            />
          </label>
          <div>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/50">
              {t("imageOptional")}
            </span>
            <ImageField
              value={image}
              onChange={setImage}
              subdir={uploadSubdir("db_transformations")}
              column="image"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !name.trim()}
              onClick={() => create.mutate()}
              className="btn btn-primary flex-1"
            >
              <Plus className="h-4 w-4" />
              {create.isPending ? t("adding") : t("add")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setAdding(false);
                setName("");
                setKi("");
                setImage("");
              }}
              className="btn btn-ghost"
            >
              <Croix className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex w-full items-center justify-center gap-1 rounded border border-dbz-border bg-dbz-card/60 px-2 py-2 text-xs text-white/80 transition-colors hover:border-dbz-orange hover:text-white"
        >
          <Plus className="h-3 w-3" /> {t("addTransformation")}
        </button>
      )}
    </div>
  );
}
