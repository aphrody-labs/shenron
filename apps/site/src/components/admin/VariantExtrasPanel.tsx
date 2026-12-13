"use client";
// SPDX-License-Identifier: Apache-2.0
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CocheCercle, Enregistrer, OeilBarre, Plus } from "@aphrody/shenron-ui/icones";
import { useRouter } from "next/navigation";
import { ApiError, apiAt } from "@/lib/admin-api";
import { ImageField } from "@/components/admin/ImageField";

type Row = Record<string, unknown>;
type Option = { id: number; label: string };

export type VariantExtrasMode = "battles" | "techniques" | "credits";

export function VariantExtrasPanel({
  variantId,
  mode,
}: {
  variantId: string;
  mode: VariantExtrasMode;
}) {
  if (mode === "battles") return <VariantBattlesSection variantId={variantId} />;
  if (mode === "techniques") return <VariantTechniquesSection variantId={variantId} />;
  return <VariantCreditsSection variantId={variantId} />;
}

function StatusBanner({ status }: { status: { ok: boolean; msg: string } | null }) {
  if (!status) return null;
  return (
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
  );
}

function VariantBattlesSection({ variantId }: { variantId: string }) {
  const t = useTranslations("admin.variantExtras");
  const router = useRouter();
  const qc = useQueryClient();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [battleId, setBattleId] = useState("");
  const [sortOrder, setSortOrder] = useState("10");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const listQuery = useQuery({
    queryKey: ["wiki-studio-variant-battles", variantId],
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_character_variant_battles?as=byParent&col=variantId&id=${encodeURIComponent(variantId)}`,
      ),
  });
  const optionsQuery = useQuery({
    queryKey: ["wiki-studio-battle-options"],
    queryFn: () => client.get<{ options: Option[] }>(`/db_battles?as=options`),
  });

  const rows = listQuery.data?.rows ?? [];
  const options = optionsQuery.data?.options ?? [];
  const labelMap = useMemo(() => new Map(options.map((o) => [Number(o.id), o.label])), [options]);

  const addBattle = async () => {
    const bid = Number(battleId);
    if (!Number.isSafeInteger(bid) || bid <= 0 || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.post("/db_character_variant_battles", {
        variantId: Number(variantId),
        battleId: bid,
        sortOrder: Number(sortOrder) || 0,
        visible: true,
      });
      setBattleId("");
      setStatus({ ok: true, msg: t("battleLinked") });
      await qc.invalidateQueries({ queryKey: ["wiki-studio-variant-battles", variantId] });
      router.refresh();
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof ApiError ? `${err.status}: ${err.message}` : t("addFailed"),
      });
    } finally {
      setSaving(false);
    }
  };

  const hideRow = async (id: number) => {
    if (saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.put(`/db_character_variant_battles/${id}`, { visible: false });
      setStatus({ ok: true, msg: t("battleHidden") });
      await qc.invalidateQueries({ queryKey: ["wiki-studio-variant-battles", variantId] });
      router.refresh();
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof ApiError ? `${err.status}: ${err.message}` : t("deleteFailed"),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/65">
        {t("battlesCount", { count: rows.filter((r) => r.visible !== false).length })}
      </p>
      <StatusBanner status={status} />
      <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/40 p-4">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
          {t("linkBattle")}
        </label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_90px_auto]">
          <select
            className="input text-xs"
            value={battleId}
            onChange={(e) => setBattleId(e.target.value)}
          >
            <option value="">{t("chooseBattle")}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            className="input text-xs"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            placeholder={t("orderPlaceholder")}
          />
          <button
            type="button"
            disabled={!battleId || saving}
            onClick={() => void addBattle()}
            className="btn btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> {t("add")}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {rows
          .filter((r) => r.visible !== false)
          .map((row) => {
            const rid = Number(row.id);
            const bid = Number(row.battleId);
            return (
              <div
                key={rid}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">
                    {labelMap.get(bid) ?? t("battleFallback", { id: bid })}
                  </p>
                  <p className="text-[10px] text-white/45">
                    {t("orderLine", { order: String(row.sortOrder ?? 0) })}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void hideRow(rid)}
                  className="btn btn-ghost h-7 px-2 text-[11px] text-red-400"
                >
                  <OeilBarre className="h-3 w-3" /> {t("remove")}
                </button>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function VariantTechniquesSection({ variantId }: { variantId: string }) {
  const t = useTranslations("admin.variantExtras");
  const router = useRouter();
  const qc = useQueryClient();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [techniqueId, setTechniqueId] = useState("");
  const [sourceType, setSourceType] = useState("manga");
  const [sourceLabel, setSourceLabel] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const listQuery = useQuery({
    queryKey: ["wiki-studio-variant-techs", variantId],
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_character_variant_technique_uses?as=byParent&col=variantId&id=${encodeURIComponent(variantId)}`,
      ),
  });
  const optionsQuery = useQuery({
    queryKey: ["wiki-studio-technique-options"],
    queryFn: () => client.get<{ options: Option[] }>(`/db_techniques?as=options`),
  });

  const rows = listQuery.data?.rows ?? [];
  const options = optionsQuery.data?.options ?? [];
  const labelMap = useMemo(() => new Map(options.map((o) => [Number(o.id), o.label])), [options]);

  const addTech = async () => {
    const tid = Number(techniqueId);
    if (!Number.isSafeInteger(tid) || tid <= 0 || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.post("/db_character_variant_technique_uses", {
        variantId: Number(variantId),
        techniqueId: tid,
        sourceType,
        sourceLabel: sourceLabel.trim() || null,
        note: note.trim() || null,
        visible: true,
      });
      setTechniqueId("");
      setSourceLabel("");
      setNote("");
      setStatus({ ok: true, msg: "Technique ajoutée à cette version / saga." });
      await qc.invalidateQueries({ queryKey: ["wiki-studio-variant-techs", variantId] });
      router.refresh();
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof ApiError ? `${err.status}: ${err.message}` : "Échec ajout",
      });
    } finally {
      setSaving(false);
    }
  };

  const hideRow = async (id: number) => {
    if (saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.put(`/db_character_variant_technique_uses/${id}`, { visible: false });
      setStatus({ ok: true, msg: "Technique retirée de cette version." });
      await qc.invalidateQueries({ queryKey: ["wiki-studio-variant-techs", variantId] });
      router.refresh();
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof ApiError ? `${err.status}: ${err.message}` : "Échec retrait",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/65">
        {t("techniquesCount", { count: rows.filter((r) => r.visible !== false).length })}
      </p>
      <StatusBanner status={status} />
      <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/40 p-4">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
          {t("addUsedTechnique")}
        </label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            className="input text-xs"
            value={techniqueId}
            onChange={(e) => setTechniqueId(e.target.value)}
          >
            <option value="">{t("chooseTechnique")}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            className="input text-xs"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
          >
            <option value="manga">{t("sourceManga")}</option>
            <option value="anime">{t("sourceAnime")}</option>
            <option value="movie">{t("sourceMovie")}</option>
            <option value="game">{t("sourceGame")}</option>
          </select>
        </div>
        <input
          className="input text-xs"
          value={sourceLabel}
          onChange={(e) => setSourceLabel(e.target.value)}
          placeholder={t("sourcePlaceholder")}
        />
        <input
          className="input text-xs"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("notePlaceholder")}
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!techniqueId || saving}
            onClick={() => void addTech()}
            className="btn btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> {t("add")}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {rows
          .filter((r) => r.visible !== false)
          .map((row) => {
            const rid = Number(row.id);
            const tid = Number(row.techniqueId);
            return (
              <div
                key={rid}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">
                    {labelMap.get(tid) ?? t("techniqueFallback", { id: tid })}
                  </p>
                  <p className="text-[11px] text-white/55">
                    {[row.sourceType, row.sourceLabel, row.note].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void hideRow(rid)}
                  className="btn btn-ghost h-7 px-2 text-[11px] text-red-400"
                >
                  <OeilBarre className="h-3 w-3" /> {t("remove")}
                </button>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function VariantCreditsSection({ variantId }: { variantId: string }) {
  const t = useTranslations("admin.variantExtras");
  const router = useRouter();
  const qc = useQueryClient();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [voiceActorId, setVoiceActorId] = useState("");
  const [roleNotes, setRoleNotes] = useState("");
  const [sceneTitle, setSceneTitle] = useState("");
  const [episodeNumber, setEpisodeNumber] = useState("");
  const [animationSupervisor, setAnimationSupervisor] = useState("");
  const [staffImage, setStaffImage] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const vaQuery = useQuery({
    queryKey: ["wiki-studio-variant-va", variantId],
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_character_variant_voice_actors?as=byParent&col=variantId&id=${encodeURIComponent(variantId)}`,
      ),
  });
  const vaOptionsQuery = useQuery({
    queryKey: ["wiki-studio-va-options"],
    queryFn: () => client.get<{ options: Option[] }>(`/db_voice_actors?as=options`),
  });
  const staffQuery = useQuery({
    queryKey: ["wiki-studio-variant-staff", variantId],
    queryFn: () =>
      client.get<{ rows: Row[] }>(
        `/db_character_variant_staff_credits?as=byParent&col=variantId&id=${encodeURIComponent(variantId)}`,
      ),
  });

  const vaRows = vaQuery.data?.rows ?? [];
  const vaOptions = vaOptionsQuery.data?.options ?? [];
  const vaMap = useMemo(() => new Map(vaOptions.map((o) => [Number(o.id), o.label])), [vaOptions]);
  const staffRows = staffQuery.data?.rows ?? [];

  const addVoice = async () => {
    const vid = Number(voiceActorId);
    if (!Number.isSafeInteger(vid) || vid <= 0 || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.post("/db_character_variant_voice_actors", {
        variantId: Number(variantId),
        voiceActorId: vid,
        roleNotes: roleNotes.trim() || null,
        visible: true,
      });
      setVoiceActorId("");
      setRoleNotes("");
      setStatus({ ok: true, msg: "Doubleur ajouté à cette version." });
      await qc.invalidateQueries({ queryKey: ["wiki-studio-variant-va", variantId] });
      router.refresh();
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof ApiError ? `${err.status}: ${err.message}` : "Échec ajout doubleur",
      });
    } finally {
      setSaving(false);
    }
  };

  const addStaff = async () => {
    if (!sceneTitle.trim() || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      await client.post("/db_character_variant_staff_credits", {
        variantId: Number(variantId),
        sceneTitle: sceneTitle.trim(),
        episodeNumber: episodeNumber ? Number(episodeNumber) : null,
        animationSupervisor: animationSupervisor.trim() || null,
        image: staffImage.trim() || null,
        visible: true,
      });
      setSceneTitle("");
      setEpisodeNumber("");
      setAnimationSupervisor("");
      setStaffImage("");
      setStatus({ ok: true, msg: "Crédit d'animation ajouté." });
      await qc.invalidateQueries({ queryKey: ["wiki-studio-variant-staff", variantId] });
      router.refresh();
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof ApiError ? `${err.status}: ${err.message}` : "Échec ajout crédit",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StatusBanner status={status} />

      <div className="space-y-3 rounded-xl border border-white/10 bg-black/40 p-4">
        <h4 className="font-saiyan text-sm uppercase text-dbz-orange">
          {t("voicesHeading", { count: vaRows.filter((r) => r.visible !== false).length })}
        </h4>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            className="input text-xs"
            value={voiceActorId}
            onChange={(e) => setVoiceActorId(e.target.value)}
          >
            <option value="">{t("chooseVoiceActor")}</option>
            {vaOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <input
            className="input text-xs"
            value={roleNotes}
            onChange={(e) => setRoleNotes(e.target.value)}
            placeholder={t("voiceNotePlaceholder")}
          />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!voiceActorId || saving}
            onClick={() => void addVoice()}
            className="btn btn-primary text-xs"
          >
            <Enregistrer className="h-3.5 w-3.5" /> {t("addVoiceActor")}
          </button>
        </div>
        <div className="space-y-1.5">
          {vaRows
            .filter((r) => r.visible !== false)
            .map((r) => (
              <div
                key={Number(r.id)}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs"
              >
                <span className="font-medium text-white">
                  {vaMap.get(Number(r.voiceActorId)) ?? `#${r.voiceActorId}`}
                </span>
                {r.roleNotes != null && (
                  <span className="text-white/55">{String(r.roleNotes)}</span>
                )}
              </div>
            ))}
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-white/10 bg-black/40 p-4">
        <h4 className="font-saiyan text-sm uppercase text-dbz-orange">
          {t("creditsHeading", { count: staffRows.filter((r) => r.visible !== false).length })}
        </h4>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            className="input text-xs sm:col-span-2"
            value={sceneTitle}
            onChange={(e) => setSceneTitle(e.target.value)}
            placeholder={t("scenePlaceholder")}
          />
          <input
            type="number"
            className="input text-xs"
            value={episodeNumber}
            onChange={(e) => setEpisodeNumber(e.target.value)}
            placeholder={t("episodePlaceholder")}
          />
        </div>
        <input
          className="input text-xs"
          value={animationSupervisor}
          onChange={(e) => setAnimationSupervisor(e.target.value)}
          placeholder={t("supervisorPlaceholder")}
        />
        <ImageField
          value={staffImage}
          onChange={setStaffImage}
          subdir="characters"
          column="image"
          cropAspect="wide"
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!sceneTitle.trim() || saving}
            onClick={() => void addStaff()}
            className="btn btn-primary text-xs"
          >
            <Enregistrer className="h-3.5 w-3.5" /> {t("addCredit")}
          </button>
        </div>
        <div className="space-y-1.5">
          {staffRows
            .filter((r) => r.visible !== false)
            .map((r) => (
              <div
                key={Number(r.id)}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs"
              >
                <span className="truncate font-medium text-white">
                  {String(r.sceneTitle ?? `#${r.id}`)}
                </span>
                <span className="shrink-0 text-white/55">
                  {[
                    r.episodeNumber ? t("episodeShort", { number: Number(r.episodeNumber) }) : null,
                    r.animationSupervisor,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
