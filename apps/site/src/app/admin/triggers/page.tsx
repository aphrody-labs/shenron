/* oxlint-disable react/no-array-index-key -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  Plus,
  Save,
  Sparkles,
  TestTube,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import type { AchievementTrigger } from "@aphrody/shenron-api/bot-client";
import { type FormEvent, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/admin-api";
import { PlainField } from "@/components/editor/PlainField";

/** Example values shown as placeholders in the trigger form (identifiers and regex, not language). */
const TRIGGER_EXAMPLE = {
  code: "KAMEHAMEHA_FAN",
  pattern: "kameham(é|e)ha",
  flags: "i",
  flagsList: "i, gi, im…",
} as const;

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const tc = useTranslations("common");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-sm space-y-4 border border-red-500/40">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <div>
            <h3 className="font-semibold text-white">{title}</h3>
            <p className="mt-1 text-sm text-zinc-400">{message}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="ml-auto btn btn-ghost px-1 py-1"
            aria-label={tc("close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn btn-ghost">
            {tc("cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="btn btn-primary bg-red-600 hover:bg-red-500 border-red-500"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Page de gestion des déclencheurs de succès (achievement_triggers).
 * Un déclencheur est un pattern regex : quand un message d'un joueur
 * correspond, le succès associé lui est attribué automatiquement.
 */
export default function TriggersPage() {
  const t = useTranslations("admin.triggers");
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AchievementTrigger | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<AchievementTrigger | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const triggers = useQuery({
    queryKey: ["triggers", "list"],
    queryFn: () =>
      api.get<{ rows: AchievementTrigger[]; total: number }>(
        "/database/achievement_triggers?limit=200",
      ),
  });

  const remove = useMutation({
    mutationFn: (code: string) =>
      api.delete(`/database/achievement_triggers/${encodeURIComponent(code)}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["triggers"] });
      showSuccess(t("deleted"));
    },
  });

  const refresh = useMutation({
    mutationFn: () => api.post("/services/achievements/refresh"),
    onSuccess: () => showSuccess(t("cacheReloaded")),
  });

  return (
    <div className="space-y-4">
      {confirmDelete && (
        <ConfirmDialog
          title={t("deleteTitle", { code: confirmDelete.code })}
          message={t("deleteMessage")}
          confirmLabel={t("deleteConfirm")}
          onConfirm={() => {
            remove.mutate(confirmDelete.code);
            setConfirmDelete(null);
          }}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {/* En-tête */}
      <div className="card">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-400" />
          <h2 className="text-lg font-semibold">{t("heading")}</h2>
          <span className="ml-2 text-xs text-zinc-500">
            {t("count", { count: triggers.data?.total ?? 0 })}
          </span>
          <button
            type="button"
            className="ml-auto btn btn-ghost"
            disabled={refresh.isPending}
            onClick={() => refresh.mutate()}
            title={t("reloadTitle")}
          >
            <RefreshCw className={`h-3 w-3 ${refresh.isPending ? "animate-spin" : ""}`} />
            {t("reload")}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus className="h-3 w-3" /> {t("create")}
          </button>
        </div>
        <p className="mt-1 text-sm text-zinc-400">{t("intro")}</p>
      </div>

      {/* Feedback */}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* Testeur regex */}
      <RegexTester />

      {/* Chargement */}
      {triggers.isLoading && (
        <div className="flex items-center gap-2 text-zinc-500 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("loading")}
        </div>
      )}

      {/* Erreur */}
      {triggers.isError && (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {t("loadError")}
        </div>
      )}

      {/* Liste */}
      <div className="space-y-2">
        {triggers.data?.rows.map((trigger) => (
          <TriggerCard
            key={trigger.code}
            trigger={trigger}
            onEdit={() => setEditing(trigger)}
            onDelete={() => setConfirmDelete(trigger)}
          />
        ))}
        {triggers.data?.rows.length === 0 && !triggers.isLoading && (
          <div className="card text-center text-zinc-500">{t("empty")}</div>
        )}
      </div>

      {/* Formulaire création / édition */}
      {(editing || creating) && (
        <TriggerEditor
          trigger={editing}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ["triggers"] });
            refresh.mutate();
            showSuccess(editing ? t("updated") : t("created"));
          }}
        />
      )}
    </div>
  );
}

function TriggerCard({
  trigger,
  onEdit,
  onDelete,
}: {
  trigger: AchievementTrigger;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("admin.triggers");
  const valid = useMemo(() => {
    try {
      RegExp(trigger.pattern, trigger.flags ?? "i");
      return true;
    } catch {
      return false;
    }
  }, [trigger.pattern, trigger.flags]);

  return (
    <div className={`card ${trigger.enabled ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <code className="text-sm font-semibold text-brand-300">{trigger.code}</code>
            {!trigger.enabled && <span className="badge badge-error">{t("disabled")}</span>}
            {!valid && <span className="badge badge-error">{t("invalid")}</span>}
          </div>
          {trigger.description ? (
            <p className="mt-1 text-xs text-zinc-400">{trigger.description}</p>
          ) : (
            <p className="mt-1 text-xs italic text-zinc-600">{t("noDescription")}</p>
          )}
          <div className="mt-2 flex items-center gap-2">
            <code className="rounded bg-zinc-900 px-2 py-1 font-mono text-[11px]">
              /{trigger.pattern}/{trigger.flags ?? ""}
            </code>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" className="btn btn-ghost" onClick={onEdit}>
            {t("edit")}
          </button>
          <button
            type="button"
            className="btn btn-ghost px-2 text-red-400"
            title={t("deleteTrigger")}
            onClick={onDelete}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

function TriggerEditor({
  trigger,
  onClose,
  onSaved,
}: {
  trigger: AchievementTrigger | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("admin.triggers");
  const tc = useTranslations("common");
  const isCreate = !trigger;
  const [draft, setDraft] = useState<AchievementTrigger>(
    trigger ?? {
      code: "",
      description: "",
      pattern: "",
      flags: "i",
      enabled: true,
    },
  );
  const [error, setError] = useState<string | null>(null);

  const regexValid = useMemo(() => {
    try {
      RegExp(draft.pattern, draft.flags ?? "i");
      return true;
    } catch (e) {
      return (e as Error).message;
    }
  }, [draft.pattern, draft.flags]);

  const save = useMutation({
    mutationFn: async (payload: AchievementTrigger) => {
      if (isCreate) {
        return api.post("/database/achievement_triggers", payload);
      }
      return api.put(`/database/achievement_triggers/${encodeURIComponent(payload.code)}`, payload);
    },
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError((err as Error).message),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!draft.code || !draft.pattern) {
      setError(t("errRequired"));
      return;
    }
    if (regexValid !== true) {
      setError(t("errInvalid", { error: regexValid }));
      return;
    }
    save.mutate(draft);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur">
      <form
        onSubmit={submit}
        className="card w-full max-w-2xl space-y-3 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold">
            {isCreate ? t("create") : t("editTitle", { code: draft.code })}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto btn btn-ghost px-2"
            aria-label={tc("close")}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
        {error && (
          <div className="rounded border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-400">
            {error}
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label
              htmlFor="page-code-du-succes-identifiant-uni"
              className="block text-xs text-zinc-500"
            >
              {t("fieldCode")}
              <span className="ml-1 text-zinc-600">{t("fieldCodeHint")}</span>
            </label>
            <input
              id="page-code-du-succes-identifiant-uni"
              className="input w-full font-mono text-xs"
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value })}
              disabled={!isCreate}
              placeholder={TRIGGER_EXAMPLE.code}
            />
          </div>
          <div>
            <span className="block text-xs text-zinc-500">{t("fieldActive")}</span>
            <button
              type="button"
              className={`btn ${draft.enabled ? "btn-primary" : "btn-ghost"} w-full`}
              onClick={() => setDraft({ ...draft, enabled: !draft.enabled })}
            >
              {draft.enabled ? t("activeOn") : t("activeOff")}
            </button>
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="page-description-explique-quand-ce-"
              className="block text-xs text-zinc-500"
            >
              {t("fieldDescription")}
            </label>
            <input
              id="page-description-explique-quand-ce-"
              className="input w-full"
              value={draft.description ?? ""}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder={t("descriptionPlaceholder")}
            />
          </div>
          <div>
            <label
              htmlFor="page-expression-reguliere-pattern"
              className="block text-xs text-zinc-500"
            >
              {t("fieldPattern")}
            </label>
            <input
              id="page-expression-reguliere-pattern"
              className="input w-full font-mono text-xs"
              value={draft.pattern}
              onChange={(e) => setDraft({ ...draft, pattern: e.target.value })}
              placeholder={TRIGGER_EXAMPLE.pattern}
            />
          </div>
          <div>
            <label htmlFor="page-options-flags-ex-i-gi-im" className="block text-xs text-zinc-500">
              {t("fieldFlags")}
              <span className="ml-1 text-zinc-600">{t("fieldFlagsHint")}</span>
            </label>
            <input
              id="page-options-flags-ex-i-gi-im"
              className="input w-full font-mono text-xs"
              value={draft.flags ?? ""}
              onChange={(e) => setDraft({ ...draft, flags: e.target.value })}
              placeholder={TRIGGER_EXAMPLE.flags}
            />
          </div>
        </div>
        {regexValid === true ? (
          <p className="flex items-center gap-1 text-xs text-emerald-400">
            <Check className="h-3 w-3" /> {t("valid")}
          </p>
        ) : (
          <p className="flex items-center gap-1 text-xs text-red-400">
            <AlertCircle className="h-3 w-3" /> {regexValid}
          </p>
        )}
        <div className="flex items-center gap-2 border-t border-zinc-800 pt-3">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={save.isPending || regexValid !== true}
          >
            <Save className="h-3 w-3" />
            {save.isPending ? t("saving") : isCreate ? t("createSubmit") : t("saveChanges")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {tc("cancel")}
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Testeur d'expression régulière côté navigateur.
 * Aucun appel serveur — utilise new RegExp() JavaScript.
 */
function RegexTester() {
  const t = useTranslations("admin.triggers");
  const [pattern, setPattern] = useState("kameham(é|e)ha");
  const [flags, setFlags] = useState("i");
  const [sample, setSample] = useState(() => t("testerSampleDefault"));

  const result = useMemo(() => {
    try {
      const rx = new RegExp(pattern, flags);
      const m = rx.exec(sample);
      if (!m) return { ok: true, matched: false };
      return {
        ok: true,
        matched: true,
        match: m[0],
        index: m.index,
        groups: m.slice(1),
        named: m.groups ?? null,
      };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }, [pattern, flags, sample]);

  return (
    <div className="card">
      <div className="flex items-center gap-2">
        <TestTube className="h-5 w-5 text-brand-400" />
        <h3 className="font-semibold">{t("testerTitle")}</h3>
      </div>
      <p className="mt-1 text-xs text-zinc-500">{t("testerIntro")}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_120px]">
        <div>
          <label htmlFor="page-expression-pattern" className="mb-1 block text-xs text-zinc-500">
            {t("testerPattern")}
          </label>
          <input
            id="page-expression-pattern"
            className="input w-full font-mono text-xs"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder={t("testerPatternPlaceholder")}
          />
        </div>
        <div>
          <label htmlFor="page-options-flags" className="mb-1 block text-xs text-zinc-500">
            {t("fieldFlags")}
          </label>
          <input
            id="page-options-flags"
            className="input w-full font-mono text-xs"
            value={flags}
            onChange={(e) => setFlags(e.target.value)}
            placeholder={TRIGGER_EXAMPLE.flagsList}
          />
        </div>
      </div>
      <div className="mt-2">
        <span className="mb-1 block text-xs text-zinc-500">{t("testerSample")}</span>
        <PlainField
          value={sample}
          onChange={setSample}
          minRows={2}
          maxRows={8}
          placeholder={t("testerSamplePlaceholder")}
        />
      </div>
      <div className="mt-2 text-xs">
        {!result.ok ? (
          <span className="flex items-center gap-1 text-red-400">
            <AlertCircle className="h-3 w-3" /> {result.error}
          </span>
        ) : result.matched ? (
          <div className="space-y-1 text-emerald-400">
            <div className="flex items-center gap-1">
              <Check className="h-3 w-3" />
              <span>
                {t.rich("matchFound", {
                  code: (chunks) => <code>{chunks}</code>,
                  match: result.match ?? "",
                  index: result.index ?? 0,
                })}
              </span>
            </div>
            {result.groups && result.groups.length > 0 && (
              <div className="text-zinc-300">
                {t("groups")}{" "}
                {result.groups.map((g, i) => (
                  <code key={i} className="ml-1 rounded bg-zinc-800 px-1">
                    {g ?? "—"}
                  </code>
                ))}
              </div>
            )}
          </div>
        ) : (
          <span className="text-zinc-500">{t("noMatch")}</span>
        )}
      </div>
    </div>
  );
}
