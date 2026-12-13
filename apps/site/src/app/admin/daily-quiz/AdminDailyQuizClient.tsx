"use client";

// SPDX-License-Identifier: Apache-2.0
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { DailyQuizCategory, DailyQuizEntry } from "@/data/home-daily-quiz";

const CATEGORY_IDS: ReadonlyArray<DailyQuizCategory> = [
  "traps",
  "manga",
  "techniques",
  "interviews",
  "universe",
  "superDaimaGt",
];

const LETTERS = ["A", "B", "C", "D"] as const;

function emptyQuestion(): DailyQuizEntry {
  return {
    id: `custom-${Date.now().toString(36)}`,
    category: "traps",
    question: "",
    choices: ["", "", "", ""],
    correctIndex: 0,
    explanation: "",
    source: "",
    href: "/wiki",
    enabled: true,
  };
}

export function AdminDailyQuizClient({ initialQuestions }: { initialQuestions: DailyQuizEntry[] }) {
  const t = useTranslations("adminDailyQuiz");
  const categoryLabel = (id: DailyQuizCategory | string) => {
    switch (id) {
      case "traps":
        return t("categories.traps");
      case "manga":
        return t("categories.manga");
      case "techniques":
        return t("categories.techniques");
      case "interviews":
        return t("categories.interviews");
      case "universe":
        return t("categories.universe");
      case "superDaimaGt":
        return t("categories.superDaimaGt");
      default:
        return id;
    }
  };
  const [questions, setQuestions] = useState<DailyQuizEntry[]>(initialQuestions);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [editing, setEditing] = useState<DailyQuizEntry | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.choices.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [questions, search, categoryFilter]);

  const persist = async (next: DailyQuizEntry[], message: string) => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/daily-quiz", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questions: next }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        questions?: DailyQuizEntry[];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.questions) {
        setStatus(t("errSave", { detail: json.error ?? String(res.status) }));
        return;
      }
      setQuestions(json.questions);
      setStatus(message);
    } catch {
      setStatus(t("errNetwork"));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    if (!editing.question.trim() || editing.choices.some((c) => !c.trim())) {
      setStatus(t("errValidation"));
      return;
    }
    const next = isNew
      ? [editing, ...questions]
      : questions.map((item) => (item.id === editing.id ? editing : item));
    await persist(next, isNew ? t("msgAdded") : t("msgUpdated"));
    setEditing(null);
    setIsNew(false);
  };

  const handleDelete = async (id: string) => {
    const next = questions.filter((q) => q.id !== id);
    await persist(next, t("msgDeleted"));
  };

  const handleToggle = async (id: string) => {
    const next = questions.map((q) => (q.id === id ? { ...q, enabled: q.enabled === false } : q));
    await persist(next, t("msgToggled"));
  };

  const handleReset = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/daily-quiz", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const json = (await res.json()) as { ok?: boolean; questions?: DailyQuizEntry[] };
      if (res.ok && json.ok && json.questions) {
        setQuestions(json.questions);
        setEditing(null);
        setStatus(t("msgReset", { count: json.questions.length }));
      } else {
        setStatus(t("errReset"));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black text-white">
            {t("title", { count: questions.length })}
          </h1>
          <p className="mt-1 text-sm text-white/65">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setEditing(emptyQuestion());
              setIsNew(true);
            }}
            className="cursor-pointer rounded-lg bg-dbz-orange px-4 py-2 text-sm font-bold text-black hover:bg-dbz-gold disabled:opacity-50"
          >
            {t("newQuestion")}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleReset}
            className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80 hover:border-white/40 disabled:opacity-50"
          >
            {t("resetDefault")}
          </button>
        </div>
      </div>

      {status && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-sm font-semibold text-amber-100">
          {status}
        </div>
      )}

      {editing && (
        <div className="space-y-4 rounded-2xl border border-dbz-orange/50 bg-dbz-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-white">
              {isNew ? t("addModalTitle") : t("editModalTitle", { id: editing.id })}
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setIsNew(false);
              }}
              className="cursor-pointer rounded-lg border border-white/15 px-3 py-1 text-xs font-semibold text-white/75 hover:text-white"
            >
              {t("cancel")}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-white/75">
              <span>{t("category")}</span>
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value as DailyQuizCategory })
                }
                className="w-full rounded-lg border border-white/15 bg-dbz-bg px-3 py-2 text-sm text-white"
              >
                {CATEGORY_IDS.map((id) => (
                  <option key={id} value={id}>
                    {categoryLabel(id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-white/75">
              <span>{t("correctAnswer")}</span>
              <select
                value={editing.correctIndex}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    correctIndex: Number(e.target.value) as 0 | 1 | 2 | 3,
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-dbz-bg px-3 py-2 text-sm text-white"
              >
                {LETTERS.map((l, idx) => (
                  <option key={l} value={idx}>
                    {t("choiceOption", { letter: l })}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs font-semibold text-white/75">
            <span>{t("question")}</span>
            <textarea
              rows={2}
              value={editing.question}
              onChange={(e) => setEditing({ ...editing, question: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-dbz-bg px-3 py-2 text-sm text-white"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            {LETTERS.map((l, idx) => (
              <label key={l} className="space-y-1 text-xs font-semibold text-white/75">
                <span>
                  {t("choiceOption", { letter: l })}{" "}
                  {editing.correctIndex === idx ? t("correctTag") : ""}
                </span>
                <input
                  type="text"
                  value={editing.choices[idx]}
                  onChange={(e) => {
                    const nextChoices = [...editing.choices] as [string, string, string, string];
                    nextChoices[idx] = e.target.value;
                    setEditing({ ...editing, choices: nextChoices });
                  }}
                  className="w-full rounded-lg border border-white/15 bg-dbz-bg px-3 py-2 text-sm text-white"
                />
              </label>
            ))}
          </div>

          <label className="block space-y-1 text-xs font-semibold text-white/75">
            <span>{t("explanation")}</span>
            <textarea
              rows={2}
              value={editing.explanation}
              onChange={(e) => setEditing({ ...editing, explanation: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-dbz-bg px-3 py-2 text-sm text-white"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-white/75">
              <span>{t("sourceLabel")}</span>
              <input
                type="text"
                value={editing.source}
                onChange={(e) => setEditing({ ...editing, source: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-dbz-bg px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-white/75">
              <span>{t("sourceHref")}</span>
              <input
                type="text"
                value={editing.href}
                onChange={(e) => setEditing({ ...editing, href: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-dbz-bg px-3 py-2 text-sm text-white"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveEdit}
              className="cursor-pointer rounded-lg bg-emerald-400 px-5 py-2 text-sm font-extrabold text-black hover:bg-emerald-300 disabled:opacity-50"
            >
              {saving ? t("saving") : t("save")}
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="min-w-[240px] flex-1 rounded-lg border border-white/15 bg-dbz-card px-3.5 py-2 text-sm text-white placeholder:text-white/40"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-white/15 bg-dbz-card px-3 py-2 text-sm text-white"
        >
          <option value="all">{t("allCategories", { count: questions.length })}</option>
          {CATEGORY_IDS.map((id) => (
            <option key={id} value={id}>
              {categoryLabel(id)} ({questions.filter((q) => q.category === id).length})
            </option>
          ))}
        </select>
      </div>

      <ul className="space-y-2.5">
        {filtered.map((q) => (
          <li
            key={q.id}
            className={`rounded-xl border p-4 ${
              q.enabled === false
                ? "border-white/8 bg-white/[0.02] opacity-55"
                : "border-white/12 bg-dbz-card/85"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-dbz-orange/20 px-2 py-0.5 font-bold text-amber-200">
                    {categoryLabel(q.category)}
                  </span>
                  <span className="font-mono text-white/45">{q.id}</span>
                  <span className="text-emerald-300">
                    {t("answerLine", {
                      letter: LETTERS[q.correctIndex] ?? "",
                      text: q.choices[q.correctIndex] ?? "",
                    })}
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{q.question}</p>
                <p className="text-xs text-white/65">{q.explanation}</p>
                <p className="text-xs text-amber-200/75">
                  {q.source} — <span className="font-mono">{q.href}</span>
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(q);
                    setIsNew(false);
                  }}
                  className="cursor-pointer rounded-lg border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-400/25"
                >
                  {t("edit")}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleToggle(q.id)}
                  className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 hover:border-white/35"
                >
                  {q.enabled === false ? t("enable") : t("hide")}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDelete(q.id)}
                  className="cursor-pointer rounded-lg border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  {t("delete")}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
