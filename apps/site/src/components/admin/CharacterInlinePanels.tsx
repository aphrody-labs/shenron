"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ImageField } from "@/components/admin/ImageField";
import { apiAt } from "@/lib/admin-api";
import { assetUrl } from "@/lib/assets";
import { crudBase } from "@/lib/wiki-tables";

interface Option {
  value: string;
  label: string;
}

const charClient = apiAt(crudBase("db_characters"));
const variantClient = apiAt(crudBase("db_character_variants"));
const appearanceClient = apiAt(crudBase("db_character_variant_appearances"));
const transfoClient = apiAt(crudBase("db_transformations"));
const sagaClient = apiAt(crudBase("db_sagas"));

function str(v: unknown): string {
  return v == null ? "" : String(v);
}

function numOrNull(v: string): number | null {
  const n = Number(v.trim());
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
}

function SaveBanner({
  status,
  message,
}: {
  status: "idle" | "saving" | "saved" | "error";
  message?: string;
}) {
  if (status === "idle") return null;
  const cls =
    status === "saved"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      : status === "error"
        ? "border-red-500/40 bg-red-500/10 text-red-300"
        : "border-dbz-orange/40 bg-dbz-orange/10 text-dbz-orange";
  return (
    <p role="status" className={`rounded-lg border px-3 py-2 text-xs font-medium ${cls}`}>
      {status === "saving"
        ? "Enregistrement en cours…"
        : status === "saved"
          ? message || "Modifications enregistrées."
          : message || "Erreur lors de l'enregistrement."}
    </p>
  );
}

export function CharacterBaseProfilePanel({ characterId }: { characterId: string }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const hydratedRef = useRef<string>("");

  const rowQuery = useQuery({
    queryKey: ["character-inline", "base", characterId],
    queryFn: () => charClient.get<Record<string, unknown>>(`/db_characters/${characterId}`),
    enabled: /^\d+$/.test(characterId),
  });

  const [form, setForm] = useState({
    name: "",
    nameJa: "",
    nameRomaji: "",
    image: "",
    race: "",
    gender: "",
    affiliation: "",
    ki: "",
    maxKi: "",
    originPlanetId: "",
    debutSagaId: "",
    debutChapterId: "",
    debutEpisodeId: "",
    description: "",
    article: "",
  });

  useEffect(() => {
    hydratedRef.current = "";
    setStatus("idle");
  }, [characterId]);

  useEffect(() => {
    const d = rowQuery.data;
    if (!d || hydratedRef.current === characterId) return;
    hydratedRef.current = characterId;
    setForm({
      name: str(d.name),
      nameJa: str(d.nameJa),
      nameRomaji: str(d.nameRomaji),
      image: str(d.image),
      race: str(d.race),
      gender: str(d.gender),
      affiliation: str(d.affiliation),
      ki: str(d.ki),
      maxKi: str(d.maxKi),
      originPlanetId: str(d.originPlanetId),
      debutSagaId: str(d.debutSagaId),
      debutChapterId: str(d.debutChapterId),
      debutEpisodeId: str(d.debutEpisodeId),
      description: str(d.description),
      article: str(d.article),
    });
  }, [characterId, rowQuery.data]);

  const save = useMutation({
    mutationFn: async () => {
      await charClient.put(`/db_characters/${characterId}`, {
        name: form.name.trim(),
        nameJa: form.nameJa.trim() || null,
        nameRomaji: form.nameRomaji.trim() || null,
        image: form.image.trim() || null,
        race: form.race.trim() || null,
        gender: form.gender.trim() || null,
        affiliation: form.affiliation.trim() || null,
        ki: form.ki.trim() || null,
        maxKi: form.maxKi.trim() || null,
        originPlanetId: numOrNull(form.originPlanetId),
        debutSagaId: numOrNull(form.debutSagaId),
        debutChapterId: numOrNull(form.debutChapterId),
        debutEpisodeId: numOrNull(form.debutEpisodeId),
        description: form.description.trim() || null,
        article: form.article.trim() || null,
      });
    },
    onMutate: () => setStatus("saving"),
    onSuccess: () => {
      setStatus("saved");
      setStatusMsg("Fiche de base enregistrée et mise à jour.");
      void qc.invalidateQueries({ queryKey: ["character-inline", "base", characterId] });
      void qc.invalidateQueries({ queryKey: ["character-editor", "character-options"] });
    },
    onError: (e) => {
      setStatus("error");
      const msg = e instanceof Error ? e.message : "Échec de l'enregistrement.";
      setStatusMsg(
        msg === "duplicate_entry"
          ? "Une variante existe déjà pour cette saga ou ce slug. Sélectionnez-la dans le menu « Saga / Variante » ci-dessus pour la modifier, ou choisissez une autre saga / un autre slug."
          : msg,
      );
    },
  });

  if (rowQuery.isLoading) {
    return <p className="text-sm text-white/60">Chargement de la fiche de base…</p>;
  }

  return (
    <div className="dbz-panel space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h3 className="font-saiyan text-xl uppercase text-dbz-orange">
            Fiche de base &amp; Portrait principal
          </h3>
          <p className="text-xs text-white/60">
            Modifiez l&apos;identité, les stats, l&apos;image principale et l&apos;article complet.
          </p>
        </div>
        <button
          type="button"
          disabled={save.isPending || uploading || !form.name.trim()}
          onClick={() => save.mutate()}
          className="btn btn-primary min-h-11"
        >
          <Save className="h-4 w-4" />
          Enregistrer la fiche de base
        </button>
      </div>

      <SaveBanner status={status} message={statusMsg} />

      <div className="grid gap-4 md:grid-cols-3">
        <label className="space-y-1">
          <span className="wiki-infobox-label">Nom (FR)</span>
          <input
            className="input"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">Nom japonais (Kanji/Kana)</span>
          <input
            className="input font-jp"
            value={form.nameJa}
            onChange={(e) => setForm((f) => ({ ...f, nameJa: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">Rōmaji</span>
          <input
            className="input"
            value={form.nameRomaji}
            onChange={(e) => setForm((f) => ({ ...f, nameRomaji: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">Race</span>
          <input
            className="input"
            value={form.race}
            onChange={(e) => setForm((f) => ({ ...f, race: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">Sexe</span>
          <input
            className="input"
            placeholder="Masculin / Féminin / Asexué"
            value={form.gender}
            onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">Affiliation</span>
          <input
            className="input"
            value={form.affiliation}
            onChange={(e) => setForm((f) => ({ ...f, affiliation: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">Ki de base</span>
          <input
            className="input"
            value={form.ki}
            onChange={(e) => setForm((f) => ({ ...f, ki: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">Ki maximum</span>
          <input
            className="input"
            value={form.maxKi}
            onChange={(e) => setForm((f) => ({ ...f, maxKi: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="wiki-infobox-label">ID Planète d&apos;origine</span>
          <input
            className="input"
            inputMode="numeric"
            value={form.originPlanetId}
            onChange={(e) => setForm((f) => ({ ...f, originPlanetId: e.target.value }))}
          />
        </label>
      </div>

      <div className="space-y-1.5">
        <span className="wiki-infobox-label">
          Image principale du personnage (upload / galerie)
        </span>
        <ImageField
          value={form.image}
          onChange={(v) => setForm((f) => ({ ...f, image: v }))}
          subdir="characters"
          column="image"
          cropAspect="portrait"
          onUploadStateChange={setUploading}
        />
      </div>

      <label className="block space-y-1.5">
        <span className="wiki-infobox-label">Description courte (Présentation)</span>
        <textarea
          className="input min-h-24 py-2"
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />
      </label>

      <label className="block space-y-1.5">
        <span className="wiki-infobox-label">Article encyclopédique (Markdown)</span>
        <textarea
          className="input min-h-64 py-2 font-mono text-xs"
          value={form.article}
          onChange={(e) => setForm((f) => ({ ...f, article: e.target.value }))}
        />
      </label>
    </div>
  );
}

export function CharacterVariantSagaPanel({
  versionId,
  variantId,
  onCreated,
}: {
  versionId: string;
  variantId: string;
  onCreated: (newId: string) => void;
}) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);
  const hydratedRef = useRef<string>("");

  const sagasOptionsQuery = useQuery({
    queryKey: ["character-inline", "saga-options"],
    queryFn: () =>
      sagaClient.get<{ options: Option[] }>("/db_sagas?as=options").then((r) => r.options),
    staleTime: 5 * 60_000,
  });

  const variantQuery = useQuery({
    queryKey: ["character-inline", "variant", variantId],
    queryFn: () =>
      variantClient.get<Record<string, unknown>>(`/db_character_variants/${variantId}`),
    enabled: !creating && /^\d+$/.test(variantId),
  });

  const [form, setForm] = useState({
    sagaId: "",
    slug: "",
    label: "",
    displayName: "",
    nameJa: "",
    form: "",
    image: "",
    age: "",
    powerLevel: "",
    ki: "",
    maxKi: "",
    role: "",
    affiliation: "",
    firstVolume: "",
    lastVolume: "",
    sortOrder: "0",
    visible: true,
    summary: "",
    highlightsText: "",
    article: "",
  });

  useEffect(() => {
    hydratedRef.current = "";
    setStatus("idle");
  }, [creating, variantId]);

  useEffect(() => {
    if (creating) {
      if (hydratedRef.current === "creating") return;
      hydratedRef.current = "creating";
      setForm({
        sagaId: sagasOptionsQuery.data?.[0]?.value ?? "",
        slug: "",
        label: "",
        displayName: "",
        nameJa: "",
        form: "",
        image: "",
        age: "",
        powerLevel: "",
        ki: "",
        maxKi: "",
        role: "",
        affiliation: "",
        firstVolume: "",
        lastVolume: "",
        sortOrder: "0",
        visible: true,
        summary: "",
        highlightsText: "",
        article: "",
      });
      return;
    }
    const d = variantQuery.data;
    if (!d || hydratedRef.current === variantId) return;
    hydratedRef.current = variantId;
    const hl = Array.isArray(d.highlights) ? (d.highlights as string[]).join("\n") : "";
    setForm({
      sagaId: str(d.sagaId),
      slug: str(d.slug),
      label: str(d.label),
      displayName: str(d.displayName),
      nameJa: str(d.nameJa),
      form: str(d.form),
      image: str(d.image),
      age: str(d.age),
      powerLevel: str(d.powerLevel),
      ki: str(d.ki),
      maxKi: str(d.maxKi),
      role: str(d.role),
      affiliation: str(d.affiliation),
      firstVolume: str(d.firstVolume),
      lastVolume: str(d.lastVolume),
      sortOrder: str(d.sortOrder || "0"),
      visible: d.visible !== false,
      summary: str(d.summary),
      highlightsText: hl,
      article: str(d.article),
    });
  }, [creating, variantId, variantQuery.data, sagasOptionsQuery.data]);

  useEffect(() => {
    if (creating && !form.sagaId && sagasOptionsQuery.data?.[0]?.value) {
      setForm((f) => ({ ...f, sagaId: sagasOptionsQuery.data![0]!.value }));
    }
  }, [creating, form.sagaId, sagasOptionsQuery.data]);

  const save = useMutation({
    mutationFn: async () => {
      const highlights = form.highlightsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const body = {
        characterId: Number(versionId),
        sagaId: Number(form.sagaId),
        slug:
          form.slug.trim() ||
          `${versionId}-${form.sagaId}-${form.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        label: form.label.trim(),
        displayName: form.displayName.trim() || null,
        nameJa: form.nameJa.trim() || null,
        form: form.form.trim() || null,
        image: form.image.trim() || null,
        age: numOrNull(form.age),
        powerLevel: form.powerLevel.trim() || null,
        ki: form.ki.trim() || null,
        maxKi: form.maxKi.trim() || null,
        role: form.role.trim() || null,
        affiliation: form.affiliation.trim() || null,
        firstVolume: numOrNull(form.firstVolume),
        lastVolume: numOrNull(form.lastVolume),
        origin: "editorial",
        sortOrder: Number(form.sortOrder) || 0,
        visible: form.visible,
        summary: form.summary.trim() || null,
        highlights: highlights.length > 0 ? highlights : null,
        article: form.article.trim() || null,
      };
      if (creating) {
        return variantClient.post<{ ok: boolean; row: { id: number } }>(
          "/db_character_variants",
          body,
        );
      }
      return variantClient.put<{ ok: boolean; row: { id: number } }>(
        `/db_character_variants/${variantId}`,
        body,
      );
    },
    onMutate: () => setStatus("saving"),
    onSuccess: (res) => {
      setStatus("saved");
      setStatusMsg(creating ? "Nouvelle variante saga créée." : "Variante saga enregistrée.");
      void qc.invalidateQueries({ queryKey: ["character-editor", "sagas", versionId] });
      void qc.invalidateQueries({ queryKey: ["character-inline", "variant", variantId] });
      if (creating && res?.row?.id) {
        setCreating(false);
        onCreated(String(res.row.id));
      }
    },
    onError: (e) => {
      setStatus("error");
      const msg = e instanceof Error ? e.message : "Échec de l'enregistrement.";
      setStatusMsg(
        msg === "duplicate_entry"
          ? "Une variante existe déjà pour cette saga ou ce slug. Sélectionnez-la dans le menu « Saga / Variante » ci-dessus pour la modifier, ou choisissez une autre saga / un autre slug."
          : msg,
      );
    },
  });

  return (
    <div className="dbz-panel space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h3 className="font-saiyan text-xl uppercase text-dbz-orange">
            {creating ? "Nouvelle variante Version / Saga" : "Éditer cette Version / Saga"}
          </h3>
          <p className="text-xs text-white/60">
            Uploadez une image propre à cette version &amp; saga et modifiez toutes ses données.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCreating((c) => !c)}
            className="btn btn-ghost min-h-11"
          >
            <Plus className="h-4 w-4" />
            {creating ? "Revenir à la saga sélectionnée" : "Nouvelle variante Saga"}
          </button>
          {(creating || /^\d+$/.test(variantId)) && (
            <button
              type="button"
              disabled={save.isPending || uploading || !form.label.trim() || !form.sagaId}
              onClick={() => save.mutate()}
              className="btn btn-primary min-h-11"
            >
              <Save className="h-4 w-4" />
              {creating ? "Créer la variante" : "Enregistrer la variante"}
            </button>
          )}
        </div>
      </div>

      <SaveBanner status={status} message={statusMsg} />

      {!creating && !/^\d+$/.test(variantId) ? (
        <p className="text-sm text-white/70">
          Sélectionnez une saga ci-dessus ou cliquez sur « Nouvelle variante Saga » pour en créer
          une.
        </p>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="space-y-1">
              <span className="wiki-infobox-label">Saga (Catalogue)</span>
              <select
                className="input"
                value={form.sagaId}
                onChange={(e) => setForm((f) => ({ ...f, sagaId: e.target.value }))}
              >
                <option value="">Choisir une saga…</option>
                {(sagasOptionsQuery.data ?? []).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="wiki-infobox-label">Libellé court</span>
              <input
                className="input"
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="wiki-infobox-label">Titre affiché</span>
              <input
                className="input"
                value={form.displayName}
                onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="wiki-infobox-label">Forme atteinte</span>
              <input
                className="input"
                value={form.form}
                onChange={(e) => setForm((f) => ({ ...f, form: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="wiki-infobox-label">Âge</span>
              <input
                className="input"
                inputMode="numeric"
                value={form.age}
                onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="wiki-infobox-label">Niveau de puissance</span>
              <input
                className="input"
                value={form.powerLevel}
                onChange={(e) => setForm((f) => ({ ...f, powerLevel: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="wiki-infobox-label">Rôle</span>
              <input
                className="input"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              />
            </label>
            <label className="space-y-1">
              <span className="wiki-infobox-label">Affiliation</span>
              <input
                className="input"
                value={form.affiliation}
                onChange={(e) => setForm((f) => ({ ...f, affiliation: e.target.value }))}
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm text-white/80">
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(e) => setForm((f) => ({ ...f, visible: e.target.checked }))}
              />
              Visible sur le site public
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="wiki-infobox-label">
              Image de cette Version / Saga (upload / galerie)
            </span>
            <ImageField
              value={form.image}
              onChange={(v) => setForm((f) => ({ ...f, image: v }))}
              subdir="character-variants"
              column="image"
              cropAspect="portrait"
              onUploadStateChange={setUploading}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="wiki-infobox-label">Résumé de la saga</span>
              <textarea
                className="input min-h-24 py-2"
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="wiki-infobox-label">Faits marquants (1 par ligne)</span>
              <textarea
                className="input min-h-24 py-2"
                value={form.highlightsText}
                onChange={(e) => setForm((f) => ({ ...f, highlightsText: e.target.value }))}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="wiki-infobox-label">Article Markdown de cette saga</span>
            <textarea
              className="input min-h-48 py-2 font-mono text-xs"
              value={form.article}
              onChange={(e) => setForm((f) => ({ ...f, article: e.target.value }))}
            />
          </label>
        </>
      )}
    </div>
  );
}

export function CharacterAppearancesAndTransformationsPanel({
  versionId,
  variantId,
}: {
  versionId: string;
  variantId: string;
}) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState("");

  const appearancesQuery = useQuery({
    queryKey: ["character-inline", "appearances", variantId],
    queryFn: () =>
      appearanceClient.get<{ rows: Array<Record<string, unknown>> }>(
        `/db_character_variant_appearances?as=byParent&col=variantId&id=${variantId}`,
      ),
    enabled: /^\d+$/.test(variantId),
  });

  const transfosQuery = useQuery({
    queryKey: ["character-inline", "transformations", versionId],
    queryFn: () =>
      transfoClient.get<{ rows: Array<Record<string, unknown>> }>(
        `/db_transformations?as=byParent&col=characterId&id=${versionId}`,
      ),
    enabled: /^\d+$/.test(versionId),
  });

  const [newApp, setNewApp] = useState({
    image: "",
    transformationId: "",
    altText: "",
    sortOrder: "0",
  });

  const [newTransfo, setNewTransfo] = useState({
    name: "",
    ki: "",
    image: "",
  });

  const addAppearance = useMutation({
    mutationFn: () =>
      appearanceClient.post("/db_character_variant_appearances", {
        variantId: Number(variantId),
        transformationId: numOrNull(newApp.transformationId),
        image: newApp.image.trim(),
        altText: newApp.altText.trim() || "Apparence",
        sortOrder: Number(newApp.sortOrder) || 0,
        visible: true,
      }),
    onSuccess: () => {
      setStatus("saved");
      setStatusMsg("Photo d'apparence ajoutée à cette saga.");
      setNewApp({ image: "", transformationId: "", altText: "", sortOrder: "0" });
      void qc.invalidateQueries({ queryKey: ["character-inline", "appearances", variantId] });
    },
    onError: (e) => {
      setStatus("error");
      setStatusMsg(e instanceof Error ? e.message : "Erreur d'ajout.");
    },
  });

  const deleteAppearance = useMutation({
    mutationFn: (id: number) => appearanceClient.delete(`/db_character_variant_appearances/${id}`),
    onMutate: () => setStatus("saving"),
    onSuccess: () => {
      setStatus("saved");
      setStatusMsg("Apparence supprimée.");
      void qc.invalidateQueries({ queryKey: ["character-inline", "appearances", variantId] });
    },
    onError: (e) => {
      setStatus("error");
      setStatusMsg(e instanceof Error ? e.message : "Erreur de suppression.");
    },
  });

  const addTransfo = useMutation({
    mutationFn: () =>
      transfoClient.post("/db_transformations", {
        characterId: Number(versionId),
        name: newTransfo.name.trim(),
        ki: newTransfo.ki.trim() || null,
        image: newTransfo.image.trim() || null,
      }),
    onSuccess: () => {
      setStatus("saved");
      setStatusMsg("Transformation ajoutée au personnage.");
      setNewTransfo({ name: "", ki: "", image: "" });
      void qc.invalidateQueries({ queryKey: ["character-inline", "transformations", versionId] });
    },
    onError: (e) => {
      setStatus("error");
      setStatusMsg(e instanceof Error ? e.message : "Erreur d'ajout transformation.");
    },
  });

  const updateTransfoImage = useMutation({
    mutationFn: ({ id, image }: { id: number; image: string }) =>
      transfoClient.put(`/db_transformations/${id}`, { image: image.trim() || null }),
    onMutate: () => setStatus("saving"),
    onSuccess: () => {
      setStatus("saved");
      setStatusMsg("Image de transformation mise à jour.");
      void qc.invalidateQueries({ queryKey: ["character-inline", "transformations", versionId] });
    },
    onError: (e) => {
      setStatus("error");
      setStatusMsg(e instanceof Error ? e.message : "Erreur de mise à jour de la transformation.");
    },
  });

  const transfos = transfosQuery.data?.rows ?? [];
  const appearances = appearancesQuery.data?.rows ?? [];

  return (
    <div className="space-y-6">
      <SaveBanner status={status} message={statusMsg} />

      {/* Apparences par saga */}
      <div className="dbz-panel space-y-4 p-5">
        <h3 className="font-saiyan text-xl uppercase text-dbz-orange">
          Photos d&apos;apparences &amp; transformations pour cette saga
        </h3>
        {!/^\d+$/.test(variantId) ? (
          <p className="text-sm text-white/60">
            Sélectionnez d&apos;abord une saga pour ajouter ses photos d&apos;apparences.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {appearances.map((app) => (
                <div
                  key={String(app.id)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {str(app.image) && (
                      <img
                        src={assetUrl(str(app.image))}
                        alt={str(app.altText)}
                        className="h-12 w-12 shrink-0 rounded border border-white/10 object-cover"
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-bold text-white">{str(app.altText)}</p>
                      <p className="truncate font-mono text-[11px] text-white/50">
                        {str(app.image)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteAppearance.mutate(Number(app.id))}
                    className="btn btn-ghost text-red-300 hover:text-red-200"
                    aria-label="Supprimer cette apparence"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-xl border border-dbz-orange/25 bg-dbz-orange/[0.04] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-dbz-orange">
                + Ajouter une photo de transformation / apparence à cette saga
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="space-y-1">
                  <span className="wiki-infobox-label">Transformation liée (optionnel)</span>
                  <select
                    className="input"
                    value={newApp.transformationId}
                    onChange={(e) => setNewApp((a) => ({ ...a, transformationId: e.target.value }))}
                  >
                    <option value="">Aucune</option>
                    {transfos.map((tr) => (
                      <option key={String(tr.id)} value={String(tr.id)}>
                        {str(tr.name)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="wiki-infobox-label">Légende / Texte alternatif</span>
                  <input
                    className="input"
                    placeholder="Ex. Super Saiyan (Namek)"
                    value={newApp.altText}
                    onChange={(e) => setNewApp((a) => ({ ...a, altText: e.target.value }))}
                  />
                </label>
              </div>
              <ImageField
                value={newApp.image}
                onChange={(v) => setNewApp((a) => ({ ...a, image: v }))}
                subdir="character-appearances"
                column="image"
                cropAspect="portrait"
              />
              <button
                type="button"
                disabled={addAppearance.isPending || !newApp.image.trim()}
                onClick={() => addAppearance.mutate()}
                className="btn btn-primary min-h-11"
              >
                <Plus className="h-4 w-4" />
                Ajouter cette photo à la saga
              </button>
            </div>
          </>
        )}
      </div>

      {/* Transformations du personnage */}
      <div className="dbz-panel space-y-4 p-5">
        <h3 className="font-saiyan text-xl uppercase text-dbz-gold">
          Transformations du personnage (Images &amp; Noms)
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {transfos.map((tr) => (
            <div
              key={String(tr.id)}
              className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-white">{str(tr.name)}</span>
                {str(tr.ki) && (
                  <span className="font-mono text-xs text-dbz-gold">{str(tr.ki)}</span>
                )}
              </div>
              <ImageField
                value={str(tr.image)}
                onChange={(v) => updateTransfoImage.mutate({ id: Number(tr.id), image: v })}
                subdir="transformations"
                column="image"
                cropAspect="portrait"
              />
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-xl border border-dbz-gold/25 bg-dbz-gold/[0.04] p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-dbz-gold">
            + Créer une nouvelle transformation pour ce personnage
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className="input"
              placeholder="Nom de la transformation (ex. Super Saiyan 3)"
              value={newTransfo.name}
              onChange={(e) => setNewTransfo((t) => ({ ...t, name: e.target.value }))}
            />
            <input
              className="input"
              placeholder="Ki / multiplicateur (optionnel)"
              value={newTransfo.ki}
              onChange={(e) => setNewTransfo((t) => ({ ...t, ki: e.target.value }))}
            />
          </div>
          <ImageField
            value={newTransfo.image}
            onChange={(v) => setNewTransfo((t) => ({ ...t, image: v }))}
            subdir="transformations"
            column="image"
            cropAspect="portrait"
          />
          <button
            type="button"
            disabled={addTransfo.isPending || !newTransfo.name.trim()}
            onClick={() => addTransfo.mutate()}
            className="btn btn-primary min-h-11"
          >
            <Plus className="h-4 w-4" />
            Ajouter la transformation
          </button>
        </div>
      </div>
    </div>
  );
}
