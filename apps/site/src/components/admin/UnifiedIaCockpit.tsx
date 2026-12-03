/* oxlint-disable jsx-a11y/prefer-tag-over-role, react/no-array-index-key, react/set-state-in-effect -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { DRAGON_BALL_TANKOBON } from "@aphrody/shenron-config/manga-catalogue";
import { NativeAiPanel } from "./NativeAiPanel";
import {
  type CockpitFailure,
  type IaCockpitTab,
  CockpitFailureError,
  bytesToBase64,
  cockpitFailureText,
  describeHttpFailure,
  failureOf,
  ocrProbeFileError,
  parseCockpitTab,
  splitMarkedExcerpt,
} from "./ia-cockpit-view";
import {
  Brain,
  Shield,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  Database,
  Sparkles,
  Cpu,
  Send,
  MessageSquare,
  Award,
  Activity,
  ExternalLink,
  Play,
  Clock,
  Scale,
  BookOpen,
  TrendingUp,
  Users,
  Server,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import CanonEditor from "@/app/admin/canon/CanonEditor";
import type { CanonConfig } from "@/lib/canon-engine";
import type {
  CockpitEvalResult,
  IaCockpitReport,
  IaSourceKey,
  RagBackendInfo,
  RetrievalHit,
  SourceReport,
  SourceStatus,
} from "@/lib/ia-cockpit";
import { Card, CardContent, CardHeader, CardTitle } from "@aphrody/shenron-ui/card";

type IaDashboardData = IaCockpitReport & {
  canonConfig: CanonConfig;
  canonDefaults: CanonConfig;
  canonExpected?: string;
  timestamp: string;
};

interface MangaHit {
  series: string;
  volume: string;
  page: number;
  excerpt: string;
  score: number;
}

interface TestPromptResult {
  ok: boolean;
  query: string;
  latencyMs: number;
  backend: RagBackendInfo;
  rag: SourceReport<{ mode: string; results: RetrievalHit[] }>;
  canon: {
    tier: string;
    tierLabel: string;
    score: number;
    verdict: string;
    nature: string;
    toriyamaQuote?: { text: string; source: string; year?: number };
    evidence?: unknown;
  } | null;
  manga: SourceReport<MangaHit[]>;
}

type Notice = { kind: "ok" | "info" | "error"; text: string };

interface Props {
  initialTab?: IaCockpitTab;
}

// ── Formatting ───────────────────────────────────────────────────────────────

type CockpitText = ReturnType<typeof useTranslations<"admin.iaCockpit">>;

/** Number and date formatters in the reader's locale. */
function formatters(locale: string) {
  return {
    fmtInt: (value: number | null | undefined) =>
      typeof value === "number" ? value.toLocaleString(locale) : "—",
    fmtPct: (value: number | null | undefined) =>
      typeof value === "number" ? `${(value * 100).toFixed(1)} %` : "—",
    fmtDate: (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(locale) : "—"),
    fmtMs: (value: number) =>
      new Intl.NumberFormat(locale, { style: "unit", unit: "millisecond" }).format(value),
  };
}

function modeLabel(t: CockpitText, mode: string | null | undefined): string {
  switch (mode) {
    case "hybrid":
      return t("modes.hybrid");
    case "hybrid+rerank":
      return t("modes.hybridRerank");
    case "lexical":
      return t("modes.lexical");
    case "unavailable":
      return t("modes.unavailable");
    case null:
    case undefined:
      return t("modes.unknown");
    default:
      return mode;
  }
}

/** Channel of the admin lab on Discord. */
const LAB_CHANNEL_ID = "1548677623935139901";
/** Environment variable that selects the RAG backend (an identifier, not language). */
const RAG_BACKEND_ENV = "RAG_BACKEND";
/** Author credited under a canon quote (a person's name). */
const TORIYAMA = "Akira Toriyama";
/** Instruction files each agent family reads (file names). */
const CLAUDE_INSTRUCTIONS_FILE = "CLAUDE.md";
const OTHER_AGENTS_INSTRUCTIONS_FILES = "GEMINI / CODEX.md";

const strongWhite = (chunks: React.ReactNode) => <strong className="text-white">{chunks}</strong>;
const codeTag = (chunks: React.ReactNode) => <code>{chunks}</code>;
const codeBright = (chunks: React.ReactNode) => <code className="text-white/80">{chunks}</code>;

const STATUS_CLASS: Record<SourceStatus, string> = {
  ok: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  unavailable: "border-red-500/30 bg-red-500/10 text-red-300",
  unconfigured: "border-amber-500/30 bg-amber-500/10 text-amber-300",
};

const DOT_CLASS: Record<SourceStatus, string> = {
  ok: "bg-emerald-400",
  unavailable: "bg-red-400",
  unconfigured: "bg-amber-400",
};

function StatusBadge({ status }: { status: SourceStatus }) {
  const t = useTranslations("admin.iaCockpit");
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_CLASS[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASS[status]}`} />
      {t(`status.${status}`)}
    </span>
  );
}

function Flag({ label, on }: { label: string; on: boolean }) {
  const t = useTranslations("admin.iaCockpit");
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${on ? STATUS_CLASS.ok : STATUS_CLASS.unavailable}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${on ? DOT_CLASS.ok : DOT_CLASS.unavailable}`} />
      {t(on ? "flagOn" : "flagOff", { label })}
    </span>
  );
}

/** One data source: status, target, latency, then either its details or its error. */
function SourceRow<T>({
  report,
  label,
  children,
}: {
  report: SourceReport<T>;
  /** Name of the source in the reader's language. */
  label: string;
  children?: (data: T) => React.ReactNode;
}) {
  const t = useTranslations("admin.iaCockpit");
  const { fmtMs } = formatters(useLocale());
  return (
    <div className="space-y-1.5 rounded-lg border border-white/10 bg-black/30 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-white">{label}</span>
        <div className="flex items-center gap-2">
          {report.latencyMs !== null && (
            <span className="font-mono text-[10px] text-white/40">{fmtMs(report.latencyMs)}</span>
          )}
          <StatusBadge status={report.status} />
        </div>
      </div>
      <div className="font-mono text-[10px] text-white/40">{report.target}</div>
      {report.status === "ok" && report.data !== null ? (
        children?.(report.data)
      ) : (
        <div className="text-[11px] text-red-300">{report.error ?? t("sourceUnavailable")}</div>
      )}
    </div>
  );
}

function SourceError({
  report,
  label,
}: {
  report: SourceReport<unknown> | undefined;
  label: string;
}) {
  const t = useTranslations("admin.iaCockpit");
  if (!report || report.status === "ok") return null;
  return (
    <div className={`rounded-lg border px-3 py-2 text-[11px] ${STATUS_CLASS[report.status]}`}>
      {t("sourceErrorLine", {
        label,
        status: t(`status.${report.status}`),
        error: report.error ?? t("sourceUnavailableLower"),
      })}
    </div>
  );
}

/** Cockpit tabs; each label is `admin.iaCockpit.tabs.<key>`. */
const TABS: Array<{ key: IaCockpitTab; icon: LucideIcon }> = [
  { key: "overview", icon: Activity },
  { key: "training", icon: Award },
  { key: "canon", icon: Scale },
  { key: "corpus", icon: BookOpen },
  { key: "agents", icon: Users },
];

const HEADER_SOURCES: Array<{ key: IaSourceKey; name: string }> = [
  { key: "shenronHealth", name: "Shenron AI" },
  { key: "yoloWeb", name: "YOLO WEB" },
  { key: "botRag", name: "Bot" },
  { key: "evalHistory", name: "PostgreSQL" },
];

export function UnifiedIaCockpit({ initialTab = "overview" }: Props) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const t = useTranslations("admin.iaCockpit");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { fmtInt, fmtPct, fmtDate, fmtMs } = formatters(locale);
  const statusText = (status: SourceStatus) => t(`status.${status}`);

  const activeTab = parseCockpitTab(searchParams.get("tab"), initialTab);

  const setTab = (tab: IaCockpitTab) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.push(`/admin/ai?${params.toString()}`, { scroll: false });
  };

  // ── Données et rafraîchissement en direct ─────────────────────────────────
  const [data, setData] = useState<IaDashboardData | null>(null);
  const [loadFailure, setLoadFailure] = useState<CockpitFailure | null>(null);
  // Auto-refresh can overlap a manual refresh; only the latest request may write state.
  const latestFetch = useRef(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState<number>(15000);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [ocrImage, setOcrImage] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<string | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);

  const fetchData = useCallback(async (silent = false) => {
    const ticket = ++latestFetch.current;
    if (!silent) setIsRefreshing(true);
    try {
      const res = await fetch("/api/admin/ai", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (ticket !== latestFetch.current) return;
      if (!res.ok) {
        setLoadFailure(describeHttpFailure(res.status, json?.error));
        return;
      }
      setData(json as IaDashboardData);
      setLoadFailure(null);
    } catch (err) {
      if (ticket === latestFetch.current) setLoadFailure(failureOf(err));
    } finally {
      if (ticket === latestFetch.current) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (autoRefreshInterval <= 0) return;
    const timer = setInterval(() => {
      fetchData(true);
    }, autoRefreshInterval);
    return () => clearInterval(timer);
  }, [autoRefreshInterval, fetchData]);

  /** POST an action; surfaces the server error or notice instead of failing silently. */
  const postAction = async (payload: Record<string, unknown>): Promise<any | null> => {
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice({ kind: "error", text: json?.error ?? t("httpError", { status: res.status }) });
        return null;
      }
      if (typeof json?.notice === "string") setNotice({ kind: "info", text: json.notice });
      return json;
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : String(err) });
      return null;
    }
  };

  const handleOcrProbe = async () => {
    if (!ocrImage) return;
    setOcrBusy(true);
    setOcrResult(null);
    const result = await postAction({ action: "ocr_probe", imageBase64: ocrImage, language: "ja" });
    if (result)
      setOcrResult(typeof result.result?.text === "string" ? result.result.text : t("ocrNoText"));
    setOcrBusy(false);
  };

  // ── Test multi-moteurs en direct ──────────────────────────────────────────
  const [testQuery, setTestQuery] = useState("");
  const [isTestingQuery, setIsTestingQuery] = useState(false);
  const [testResult, setTestResult] = useState<TestPromptResult | null>(null);

  const handleRunTest = async (queryToRun?: string) => {
    const q = (queryToRun ?? testQuery).trim();
    if (!q) return;
    setIsTestingQuery(true);
    try {
      const json = await postAction({ action: "test_prompt", query: q });
      if (json) setTestResult(json as TestPromptResult);
    } finally {
      setIsTestingQuery(false);
    }
  };

  // ── Évaluation RAG directe ────────────────────────────────────────────────
  const [evalSampleSize, setEvalSampleSize] = useState<number>(25);
  const [isRunningEval, setIsRunningEval] = useState(false);
  const [evalMessage, setEvalMessage] = useState<Notice | null>(null);
  const [liveEvalResult, setLiveEvalResult] = useState<CockpitEvalResult | null>(null);

  const handleRunLiveEval = async () => {
    setIsRunningEval(true);
    setEvalMessage({
      kind: "info",
      text:
        evalSampleSize > 0
          ? t("evalRunningSample", { count: evalSampleSize })
          : t("evalRunningAll"),
    });
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "evaluate_rag", samples: evalSampleSize }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setEvalMessage({
          kind: "error",
          text: json?.error ?? t("httpError", { status: res.status }),
        });
        return;
      }
      const metrics = json.metrics as CockpitEvalResult;
      setLiveEvalResult(metrics);
      setEvalMessage({
        kind: "ok",
        text: metrics.persisted
          ? t("evalDonePersisted", { engine: metrics.engine })
          : t("evalDoneNotPersisted", { engine: metrics.engine }),
      });
      fetchData(true);
    } catch (err) {
      setEvalMessage({ kind: "error", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setIsRunningEval(false);
    }
  };

  // ── Jeu doré ──────────────────────────────────────────────────────────────
  const [newGoldQ, setNewGoldQ] = useState("");
  const [newGoldExpect, setNewGoldExpect] = useState("");
  const [goldFilter, setGoldFilter] = useState("");
  const [isAddingGold, setIsAddingGold] = useState(false);

  const handleAddGoldCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoldQ.trim() || !newGoldExpect.trim()) return;
    setIsAddingGold(true);
    try {
      const json = await postAction({
        action: "add_gold_case",
        q: newGoldQ.trim(),
        expect: newGoldExpect
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      if (json) {
        setNewGoldQ("");
        setNewGoldExpect("");
        fetchData(true);
      }
    } finally {
      setIsAddingGold(false);
    }
  };

  // ── Modération des retours ────────────────────────────────────────────────
  const handleUpdateFeedback = async (id: number, status: string) => {
    if (await postAction({ action: "update_feedback", id, status })) fetchData(true);
  };

  // ── Salon Discord admin ───────────────────────────────────────────────────
  const [discordInput, setDiscordInput] = useState("");
  const [isSendingDiscord, setIsSendingDiscord] = useState(false);

  const handleSendDiscord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discordInput.trim()) return;
    setIsSendingDiscord(true);
    try {
      if (await postAction({ action: "send_lab_message", message: discordInput.trim() })) {
        setDiscordInput("");
        setTimeout(() => fetchData(true), 800);
      }
    } finally {
      setIsSendingDiscord(false);
    }
  };

  // ── Objectifs ─────────────────────────────────────────────────────────────
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [newGoalDesc, setNewGoalDesc] = useState("");

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    const json = await postAction({
      action: "create_goal",
      title: newGoalTitle.trim(),
      description: newGoalDesc.trim() || newGoalTitle.trim(),
    });
    if (json) {
      setNewGoalTitle("");
      setNewGoalDesc("");
      fetchData(true);
    }
  };

  const handleCompleteGoal = async (id: number) => {
    if (await postAction({ action: "complete_goal", id, notes: "Validé depuis le Web Cockpit" }))
      fetchData(true);
  };

  const sources = data?.sources;
  const summary = data?.summary;
  const goldSample = sources?.goldSet.data?.sample ?? [];
  const filteredGoldCases = (() => {
    if (!goldFilter.trim()) return goldSample;
    const f = goldFilter.toLowerCase();
    return goldSample.filter(
      (c) => c.q.toLowerCase().includes(f) || c.expected.some((e) => e.toLowerCase().includes(f)),
    );
  })();

  const latestEval = summary?.latestEval ?? null;
  const countsReport = summary && sources ? sources[summary.countsSource] : undefined;
  const countsLabel = summary ? t(`sources.${summary.countsSource}`) : "";
  const servingStatus = summary?.serving.status;
  const gatewayReady = sources?.botRag.data?.gatewayReady ?? null;

  return (
    <div className="mx-auto w-full max-w-[1700px] space-y-6 pb-16">
      {/* ── BARRE DE CONTRÔLE SUPÉRIEURE ─────────────────────────────────── */}
      <header className="rounded-2xl border border-dbz-border bg-gradient-to-b from-dbz-card to-black/80 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-dbz-orange to-red-600 text-white shadow-lg shadow-dbz-orange/20">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-black uppercase tracking-wider text-white flex items-center gap-2">
                  {t("title")}
                  {summary && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${summary.status === "ok" ? STATUS_CLASS.ok : STATUS_CLASS.unavailable}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${summary.status === "ok" ? DOT_CLASS.ok : DOT_CLASS.unavailable}`}
                      />
                      {summary.status === "ok"
                        ? t("allSourcesOk")
                        : t("failingSources", { count: summary.failing.length })}
                    </span>
                  )}
                </h1>
                <p className="text-xs text-white/50">{t("subtitle")}</p>
              </div>
            </div>
          </div>

          {/* Télémesures en direct */}
          <div className="flex flex-wrap items-center gap-2">
            {sources &&
              HEADER_SOURCES.map(({ key, name }) => {
                const report = sources[key];
                return (
                  <div
                    key={key}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${STATUS_CLASS[report.status]}`}
                    title={report.error ? `${report.target} — ${report.error}` : report.target}
                  >
                    <span className={`h-2 w-2 rounded-full ${DOT_CLASS[report.status]}`} />
                    <span>{name}</span>
                    <span className="font-mono text-[10px] text-white/40">
                      {report.latencyMs !== null
                        ? fmtMs(report.latencyMs)
                        : statusText(report.status)}
                    </span>
                  </div>
                );
              })}

            {/* Contrôle de rafraîchissement */}
            <div className="flex items-center gap-1.5 rounded-lg border border-dbz-border bg-black/40 px-2 py-1">
              <button
                onClick={() => fetchData()}
                disabled={isRefreshing}
                className="btn btn-ghost btn-xs h-7 px-2 text-white/70 hover:text-white flex items-center gap-1"
                title={t("refreshTitle")}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-dbz-orange" : ""}`}
                />
                <span className="text-[11px]">{t("refresh")}</span>
              </button>

              <select
                value={autoRefreshInterval}
                onChange={(e) => setAutoRefreshInterval(Number(e.target.value))}
                className="bg-transparent text-[11px] text-white/60 outline-none cursor-pointer"
                title={t("autoRefreshTitle")}
              >
                <option value="5000">{t("autoEvery", { seconds: 5 })}</option>
                <option value="15000">{t("autoEvery", { seconds: 15 })}</option>
                <option value="30000">{t("autoEvery", { seconds: 30 })}</option>
                <option value="0">{t("manual")}</option>
              </select>
            </div>

            <Link
              href="/wiki/canon"
              target="_blank"
              className="btn btn-ghost btn-xs h-8 px-2.5 text-xs text-white/60 hover:text-white border border-white/10 rounded-lg flex items-center gap-1"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t("publicDetector")}
            </Link>
          </div>
        </div>

        {/* Bandeau d'onglets */}
        <nav
          aria-label={t("tabsLabel")}
          className="mt-5 flex flex-wrap gap-1 border-t border-dbz-border/50 pt-4"
        >
          {TABS.map(({ key, icon: Icon }) => {
            const badge =
              key === "training"
                ? summary?.pendingFeedbacks
                : key === "agents"
                  ? summary?.activeGoals
                  : 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={activeTab === key ? "page" : undefined}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                  activeTab === key
                    ? "bg-dbz-orange text-black shadow-lg shadow-dbz-orange/30"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(`tabs.${key}`)}
                {badge ? (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] text-white font-mono font-bold ${
                      key === "training" ? "bg-red-500" : "bg-blue-500"
                    }`}
                  >
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </header>

      <NativeAiPanel />

      {!data && !loadFailure && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-xs text-blue-300"
        >
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          {t("loading")}
        </div>
      )}

      {loadFailure && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${STATUS_CLASS.unavailable}`}
        >
          <span>
            {data
              ? t("staleWithData", {
                  error: cockpitFailureText(t, loadFailure),
                  date: fmtDate(data.timestamp),
                })
              : t("stale", { error: cockpitFailureText(t, loadFailure) })}
          </span>
          {loadFailure.kind === "unauthenticated" || loadFailure.kind === "forbidden" ? (
            <Link
              href={`/signin?callbackURL=${encodeURIComponent(`/admin/ai?tab=${activeTab}`)}`}
              className="font-semibold underline"
            >
              {t("signInAgain")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => fetchData()}
              disabled={isRefreshing}
              className="font-semibold underline disabled:opacity-50"
            >
              {t("retry")}
            </button>
          )}
        </div>
      )}

      {notice && (
        <div
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            notice.kind === "error"
              ? STATUS_CLASS.unavailable
              : notice.kind === "ok"
                ? STATUS_CLASS.ok
                : "border-blue-500/30 bg-blue-500/10 text-blue-300"
          }`}
        >
          <span>{notice.text}</span>
          <button
            onClick={() => setNotice(null)}
            className="text-white/50 hover:text-white"
            title={tCommon("close")}
          >
            {tCommon("close")}
          </button>
        </div>
      )}

      {activeTab === "corpus" && (
        <section
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
          aria-labelledby="corpus-title"
        >
          <div className="md:col-span-2 xl:col-span-4">
            <h2 id="corpus-title" className="text-xl font-bold text-white">
              {t("corpusTitle")}
            </h2>
            <p className="mt-1 max-w-3xl text-sm text-white/55">{t("corpusIntro")}</p>
          </div>
          <CorpusLink
            href="/workshop/transcription"
            title={t("corpusLinks.transcription.title")}
            text={t("corpusLinks.transcription.text")}
          />
          <CorpusLink
            href="/workshop/translation"
            title={t("corpusLinks.translation.title")}
            text={t("corpusLinks.translation.text")}
          />
          <CorpusLink
            href="/admin/db-universe/databooks"
            title={t("corpusLinks.databooks.title")}
            text={t("corpusLinks.databooks.text")}
          />
          <CorpusLink
            href="/admin/ai?tab=canon"
            title={t("corpusLinks.canon.title")}
            text={t("corpusLinks.canon.text")}
          />
          <CorpusLiveStatus />
          <Card className="border-dbz-border bg-dbz-card md:col-span-2 xl:col-span-4">
            <CardHeader>
              <CardTitle className="text-base text-white">{t("ocrProbeTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-white/55">{t("ocrProbeHint")}</p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="text-sm text-white/70 file:mr-3 file:rounded-lg file:border-0 file:bg-dbz-orange file:px-3 file:py-2 file:font-semibold file:text-black"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    setOcrResult(null);
                    if (!file) {
                      setOcrImage(null);
                      return;
                    }
                    const rejection = ocrProbeFileError(file);
                    if (rejection) {
                      setOcrImage(null);
                      setNotice({
                        kind: "error",
                        text: t(`ocrProbeErrors.${rejection.key}`, rejection.values),
                      });
                      return;
                    }
                    setOcrImage(bytesToBase64(new Uint8Array(await file.arrayBuffer())));
                  }}
                />
                <button
                  type="button"
                  onClick={handleOcrProbe}
                  disabled={!ocrImage || ocrBusy}
                  className="btn bg-dbz-orange px-4 py-2 text-sm font-bold text-black disabled:opacity-40"
                >
                  {ocrBusy ? t("ocrAnalyzing") : t("ocrTest")}
                </button>
              </div>
              {ocrResult !== null && (
                <pre className="max-h-48 overflow-auto rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white/80">
                  {ocrResult}
                </pre>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
			    ONGLET 1 : SUPERVISION & TEST DIRECT MULTI-MOTEURS
			    ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Métriques globales */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            <div className="rounded-xl border border-dbz-border bg-dbz-card/60 p-4">
              <div className="text-[11px] font-semibold text-white/50 uppercase">
                {t("activeEngine")}
              </div>
              <div className="mt-1 text-base font-black text-white">
                {data?.backend.engine ?? "—"}
              </div>
              <div className="mt-1 font-mono text-[10px] text-white/40">
                {RAG_BACKEND_ENV}={data ? (data.backend.raw ?? t("notDefined")) : "—"}
              </div>
              {servingStatus && (
                <div className="mt-1.5">
                  <StatusBadge status={servingStatus} />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-dbz-border bg-dbz-card/60 p-4">
              <div className="text-[11px] font-semibold text-white/50 uppercase">
                {t("ragDocuments")}
              </div>
              <div className="mt-1 text-2xl font-black text-white font-mono">
                {fmtInt(summary?.documents)}
              </div>
              <div
                className={`text-[10px] mt-1 flex items-center gap-1 ${countsReport?.status === "ok" ? "text-emerald-400" : "text-red-400"}`}
              >
                {countsReport?.status === "ok" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <AlertTriangle className="h-3 w-3" />
                )}
                {countsReport
                  ? countsReport.status === "ok"
                    ? countsLabel
                    : `${countsLabel} : ${countsReport.error ?? statusText(countsReport.status)}`
                  : "—"}
              </div>
            </div>

            <div className="rounded-xl border border-dbz-border bg-dbz-card/60 p-4">
              <div className="text-[11px] font-semibold text-white/50 uppercase">
                {t("ragVectors")}
              </div>
              <div className="mt-1 text-2xl font-black text-white font-mono">
                {fmtInt(summary?.vectors)}
              </div>
              <div
                className={`text-[10px] mt-1 flex items-center gap-1 ${summary?.mode ? "text-emerald-400" : "text-red-400"}`}
              >
                <Cpu className="h-3 w-3" /> {summary ? modeLabel(t, summary.mode) : "—"}
              </div>
            </div>

            <div className="rounded-xl border border-dbz-border bg-dbz-card/60 p-4">
              <div className="text-[11px] font-semibold text-white/50 uppercase">
                {t("goldBench")}
              </div>
              <div className="mt-1 text-2xl font-black text-white font-mono">
                {fmtInt(summary?.goldCases)}
              </div>
              <div className="text-[10px] text-white/40 mt-1">
                {sources?.goldSet.status === "ok"
                  ? latestEval
                    ? t("lastEvalCases", { count: latestEval.casesCount })
                    : t("noEvalHistory")
                  : (sources?.goldSet.error ?? "—")}
              </div>
            </div>

            <div className="rounded-xl border border-dbz-border bg-dbz-card/60 p-4">
              <div className="text-[11px] font-semibold text-white/50 uppercase">
                {t("lastRecall5")}
              </div>
              <div className="mt-1 text-2xl font-black text-emerald-400 font-mono">
                {fmtPct(latestEval?.recall5)}
              </div>
              <div className="text-[10px] text-white/40 mt-1">
                {latestEval
                  ? fmtDate(latestEval.createdAt)
                  : (sources?.evalHistory.error ?? t("noSnapshot"))}
              </div>
            </div>

            <div className="rounded-xl border border-dbz-border bg-dbz-card/60 p-4">
              <div className="text-[11px] font-semibold text-white/50 uppercase">
                {t("lastMrr")}
              </div>
              <div className="mt-1 text-2xl font-black text-cyan-400 font-mono">
                {fmtPct(latestEval?.mrr)}
              </div>
              <div className="text-[10px] text-white/40 mt-1">{t("mrrHint")}</div>
            </div>

            <div className="rounded-xl border border-dbz-border bg-dbz-card/60 p-4">
              <div className="text-[11px] font-semibold text-white/50 uppercase">
                {t("ragFeedbacks")}
              </div>
              <div className="mt-1 text-2xl font-black text-white font-mono">
                {fmtInt(sources?.feedbacks.data?.total)}
              </div>
              <div className="text-[10px] text-amber-400 mt-1">
                {sources?.feedbacks.status === "ok"
                  ? t("pendingArbitration", { count: sources.feedbacks.data?.pending ?? 0 })
                  : (sources?.feedbacks.error ?? "—")}
              </div>
            </div>
          </div>

          {/* ── SOURCES IA : chaque propriétaire rend son propre état ───────── */}
          {sources && (
            <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Server className="h-5 w-5 text-dbz-orange" />
                  {t("liveSourcesTitle")}
                </h2>
                <p className="text-xs text-white/50">{t("liveSourcesHint")}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <SourceRow report={sources.shenronHealth} label={t("sources.shenronHealth")}>
                  {(health) => (
                    <div className="flex flex-wrap gap-1.5">
                      <Flag label="RAG" on={health.rag} />
                      <Flag label="LLM" on={health.llm} />
                      <Flag label="OCR" on={health.ocr} />
                    </div>
                  )}
                </SourceRow>

                <SourceRow report={sources.shenronRagStats} label={t("sources.shenronRagStats")}>
                  {(stats) => (
                    <div className="space-y-1 text-[11px] text-white/70">
                      <div>
                        {stats.vectorsStored !== null
                          ? t("ragAlignedStored", {
                              chunks: fmtInt(stats.chunks),
                              vectors: fmtInt(stats.vectors),
                              stored: fmtInt(stats.vectorsStored),
                            })
                          : t("ragAligned", {
                              chunks: fmtInt(stats.chunks),
                              vectors: fmtInt(stats.vectors),
                            })}{" "}
                        · {t("ragSources", { count: fmtInt(stats.sources) })}
                      </div>
                      {stats.kinds.length > 0 && (
                        <div className="text-white/50">
                          {stats.kinds
                            .slice(0, 6)
                            .map((k) => `${k.kind} ${fmtInt(k.count)}`)
                            .join(" · ")}
                        </div>
                      )}
                    </div>
                  )}
                </SourceRow>

                <SourceRow report={sources.shenronRagProbe} label={t("sources.shenronRagProbe")}>
                  {(probe) => (
                    <div className="text-[11px] text-white/70">
                      {t("probeLine", {
                        mode: modeLabel(t, probe.mode),
                        count: probe.hits,
                        query: probe.query,
                      })}
                    </div>
                  )}
                </SourceRow>

                <SourceRow report={sources.yoloWeb} label={t("sources.yoloWeb")}>
                  {(web) => (
                    <div className="text-[11px] text-white/70">
                      {t("yoloLine", {
                        server: web.server,
                        tools: fmtInt(web.tools),
                        endpoint: web.cdpEndpoint,
                        browser: web.cdpBrowser,
                      })}
                    </div>
                  )}
                </SourceRow>

                <SourceRow report={sources.botRag} label={t("sources.botRag")}>
                  {(bot) => (
                    <div className="text-[11px] text-white/70">
                      {[
                        t("botCounts", {
                          chunks: fmtInt(bot.chunks),
                          vectors: fmtInt(bot.vectors),
                        }),
                        modeLabel(t, bot.mode),
                        bot.builtAt ? t("builtAt", { date: fmtDate(bot.builtAt) }) : null,
                        data?.backend.value === "shenron" ? t("offTraffic") : t("servesTraffic"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  )}
                </SourceRow>

                <SourceRow report={sources.evalHistory} label={t("sources.evalHistory")}>
                  {(rows) => (
                    <div className="text-[11px] text-white/70">
                      {t("snapshots", { count: rows.length })}
                      {rows[0]
                        ? ` · ${t("lastSnapshot", { date: fmtDate(rows[0].createdAt) })}`
                        : ""}
                    </div>
                  )}
                </SourceRow>
              </div>
            </div>
          )}

          {/* ── BANC D'ESSAI MULTI-MOTEURS INTERACTIF ──────────────────────── */}
          <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-dbz-orange" />
                  {t("benchTitle")}
                </h2>
                <p className="text-xs text-white/50">
                  {t("benchHint", { engine: data?.backend.engine ?? "—" })}
                </p>
              </div>

              {/* Suggestions rapides */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Kamehameha",
                  "Broly DBZ 1993",
                  "Gine mère de Goku",
                  "Freezer 530 000",
                  "Gogeta vs Vegito",
                  "Planète Namek",
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isTestingQuery}
                    onClick={() => {
                      setTestQuery(preset);
                      handleRunTest(preset);
                    }}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-white/70 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Formulaire de recherche */}
            <div className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                <input
                  type="text"
                  value={testQuery}
                  onChange={(e) => setTestQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleRunTest()}
                  placeholder={t("benchQueryPlaceholder")}
                  className="w-full rounded-xl border border-dbz-border bg-black/40 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-white/30 outline-none focus:border-dbz-orange transition-colors"
                />
              </div>
              <button
                onClick={() => handleRunTest()}
                disabled={isTestingQuery || !testQuery.trim()}
                className="btn bg-dbz-orange hover:bg-dbz-orange/90 text-black font-bold px-5 rounded-xl flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {isTestingQuery ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
                {t("diagnose")}
              </button>
            </div>

            {/* Résultats du diagnostic multi-moteurs */}
            {testResult && (
              <div className="mt-6 space-y-4 border-t border-white/10 pt-5">
                <div className="flex items-center justify-between text-xs text-white/60">
                  <span>
                    {t.rich("resultsFor", {
                      query: testResult.query,
                      strong: strongWhite,
                    })}
                  </span>
                  <span className="font-mono bg-white/5 px-2 py-0.5 rounded border border-white/10">
                    {t("totalLatency", { ms: testResult.latencyMs })}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Carte 1 : Verdict canonique */}
                  <div className="rounded-xl border border-dbz-border bg-black/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-white/70 flex items-center gap-1.5">
                        <Scale className="h-3.5 w-3.5 text-amber-400" />
                        {t("canonDoctrine")}
                      </span>
                      {testResult.canon ? (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            testResult.canon.tier === "canon"
                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                              : testResult.canon.tier === "retcon"
                                ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                                : "bg-red-500/20 text-red-400 border border-red-500/30"
                          }`}
                        >
                          {testResult.canon.tierLabel} ({testResult.canon.score}/100)
                        </span>
                      ) : (
                        <span className="text-[10px] text-white/40">{t("unknown")}</span>
                      )}
                    </div>

                    {testResult.canon ? (
                      <div className="space-y-2 text-xs">
                        <div className="font-semibold text-white">{testResult.canon.verdict}</div>
                        <div className="text-white/60 text-[11px] leading-relaxed">
                          {t("nature", { nature: testResult.canon.nature })}
                        </div>
                        {testResult.canon.toriyamaQuote && (
                          <div className="rounded-lg bg-dbz-orange/5 p-2.5 border border-dbz-orange/30 text-[11px] italic text-white/80">
                            « {testResult.canon.toriyamaQuote.text} »
                            <div className="mt-1 font-sans not-italic text-[10px] text-white/40">
                              {t("quoteAttribution", {
                                author: TORIYAMA,
                                source: testResult.canon.toriyamaQuote.source,
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-white/40 italic">{t("noCanonRule")}</div>
                    )}
                  </div>

                  {/* Carte 2 : RAG (moteur actif) */}
                  <div className="rounded-xl border border-dbz-border bg-black/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-white/70 flex items-center gap-1.5">
                        <Database className="h-3.5 w-3.5 text-cyan-400" />
                        {t("ragResultsTitle", { count: testResult.rag.data?.results.length ?? 0 })}
                      </span>
                      <span className="text-[10px] text-white/40">
                        {testResult.backend.engine} ·{" "}
                        {testResult.rag.data
                          ? modeLabel(t, testResult.rag.data.mode)
                          : statusText(testResult.rag.status)}
                      </span>
                    </div>

                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {testResult.rag.status !== "ok" ? (
                        <SourceError report={testResult.rag} label={testResult.backend.engine} />
                      ) : testResult.rag.data && testResult.rag.data.results.length > 0 ? (
                        testResult.rag.data.results.map((hit, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between font-medium text-white">
                              <span className="truncate max-w-[180px] text-dbz-orange">
                                {hit.title}
                              </span>
                              {typeof hit.score === "number" && (
                                <span className="font-mono text-[10px] text-white/40">
                                  {t("score", { score: hit.score.toFixed(2) })}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-white/60 line-clamp-3 leading-relaxed">
                              {hit.snippet}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-white/40 italic">{t("noPassage")}</div>
                      )}
                    </div>
                  </div>

                  {/* Carte 3 : Extraits manga */}
                  <div className="rounded-xl border border-dbz-border bg-black/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-white/70 flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
                        {t("mangaTitle", {
                          volumes: DRAGON_BALL_TANKOBON.volumes,
                          count: testResult.manga.data?.length ?? 0,
                        })}
                      </span>
                      <span className="text-[10px] text-white/40">{t("ocrBubbles")}</span>
                    </div>

                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {testResult.manga.status !== "ok" ? (
                        <SourceError report={testResult.manga} label={t("sources.mangaSearch")} />
                      ) : testResult.manga.data && testResult.manga.data.length > 0 ? (
                        testResult.manga.data.map((m, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between font-medium text-white">
                              <span className="text-emerald-400 font-bold">
                                {t("mangaHit", {
                                  series: m.series.toUpperCase(),
                                  volume: m.volume,
                                  page: m.page,
                                })}
                              </span>
                              <span className="font-mono text-[10px] text-white/40">
                                {t("score", { score: m.score.toFixed(1) })}
                              </span>
                            </div>
                            <p className="text-[11px] text-white/70 line-clamp-3 leading-relaxed [&>mark]:bg-dbz-orange/40 [&>mark]:text-white [&>mark]:px-0.5 rounded">
                              {splitMarkedExcerpt(m.excerpt).map((part, i) =>
                                part.marked ? <mark key={i}>{part.text}</mark> : part.text,
                              )}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-white/40 italic">{t("noPage")}</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── DIALOGUE DIRECT AVEC LE SALON DISCORD ADMIN ──────────────────── */}
          <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-blue-400" />
                  {t("discordTitle")}
                </h2>
                <p className="text-xs text-white/50">
                  {t("discordHint", { channel: LAB_CHANNEL_ID })}
                </p>
              </div>
              <span className="text-xs font-mono text-white/40 bg-white/5 px-2.5 py-1 rounded border border-white/10">
                {t("discordChannel", { channel: LAB_CHANNEL_ID })}
              </span>
            </div>

            {/* Messages récents */}
            <div className="max-h-[260px] overflow-y-auto space-y-2 rounded-xl border border-white/10 bg-black/50 p-4 font-mono text-xs">
              {sources && sources.labMessages.status !== "ok" ? (
                <SourceError report={sources.labMessages} label={t("sources.labMessages")} />
              ) : sources?.labMessages.data && sources.labMessages.data.length > 0 ? (
                sources.labMessages.data.map((m, idx) => {
                  const isShenron = m.author.toLowerCase().includes("shenron");
                  return (
                    <div
                      key={m.id || idx}
                      className="flex flex-col gap-0.5 border-b border-white/5 pb-2"
                    >
                      <div className="flex items-center gap-2 text-[11px] text-white/40">
                        <span
                          className={
                            isShenron ? "font-bold text-dbz-orange" : "font-bold text-blue-400"
                          }
                        >
                          {m.author}
                        </span>
                        <span>•</span>
                        <span>
                          {m.timestamp ? new Date(m.timestamp).toLocaleTimeString(locale) : "—"}
                        </span>
                      </div>
                      <div className="text-white/80 whitespace-pre-wrap font-sans text-xs">
                        {m.content}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-white/40 italic">{t("noLabMessage")}</div>
              )}
            </div>

            {/* Envoi rapide */}
            <form onSubmit={handleSendDiscord} className="flex gap-2">
              <input
                type="text"
                value={discordInput}
                onChange={(e) => setDiscordInput(e.target.value)}
                placeholder={t("discordPlaceholder")}
                className="flex-1 rounded-xl border border-dbz-border bg-black/40 px-4 py-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-blue-400 transition-colors"
              />
              <button
                type="submit"
                disabled={isSendingDiscord || !discordInput.trim()}
                className="btn bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 rounded-xl flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                {isSendingDiscord ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {t("send")}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
			    ONGLET 2 : ENTRAÎNEMENT RAG & BANCS D'ÉVALUATION
			    ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === "training" && (
        <div className="space-y-6">
          {/* Évaluation RAG en direct */}
          <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Award className="h-5 w-5 text-dbz-orange" />
                  {t("evalTitle")}
                </h2>
                <p className="text-xs text-white/50">
                  {t("evalHint", { engine: data?.backend.engine ?? "—" })}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={evalSampleSize}
                  onChange={(e) => setEvalSampleSize(Number(e.target.value))}
                  className="rounded-lg border border-dbz-border bg-black/40 px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="10">{t("sampleCases", { count: 10 })}</option>
                  <option value="25">{t("sampleCases", { count: 25 })}</option>
                  <option value="0">{t("allCases", { count: fmtInt(summary?.goldCases) })}</option>
                </select>

                <button
                  onClick={handleRunLiveEval}
                  disabled={isRunningEval}
                  className="btn bg-dbz-orange hover:bg-dbz-orange/90 text-black font-bold px-4 py-2 rounded-lg flex items-center gap-2 text-xs disabled:opacity-50"
                >
                  {isRunningEval ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                  {t("runEval")}
                </button>
              </div>
            </div>

            {evalMessage && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  evalMessage.kind === "ok"
                    ? STATUS_CLASS.ok
                    : evalMessage.kind === "error"
                      ? STATUS_CLASS.unavailable
                      : "bg-blue-500/10 border-blue-500/20 text-blue-400"
                }`}
              >
                {isRunningEval && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                <span>{evalMessage.text}</span>
              </div>
            )}

            {liveEvalResult && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 border-t border-white/10 pt-4">
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <div className="text-[10px] text-white/50 uppercase">{t("cases")}</div>
                  <div className="text-xl font-bold text-white font-mono">
                    {liveEvalResult.cases}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <div className="text-[10px] text-white/50 uppercase">Recall@1</div>
                  <div className="text-xl font-bold text-white font-mono">
                    {fmtPct(liveEvalResult.recall[1])}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <div className="text-[10px] text-white/50 uppercase">Recall@5</div>
                  <div className="text-xl font-bold text-emerald-400 font-mono">
                    {fmtPct(liveEvalResult.recall[5])}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <div className="text-[10px] text-white/50 uppercase">MRR</div>
                  <div className="text-xl font-bold text-cyan-400 font-mono">
                    {fmtPct(liveEvalResult.mrr)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <div className="text-[10px] text-white/50 uppercase">nDCG@10</div>
                  <div className="text-xl font-bold text-purple-400 font-mono">
                    {fmtPct(liveEvalResult.ndcg)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Historique des évaluations */}
          <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-white/60" />
              {t("historyTitle")}
            </h3>
            <SourceError report={sources?.evalHistory} label={t("sources.evalHistory")} />

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-white/80">
                <thead className="border-b border-white/10 text-[11px] uppercase text-white/40 font-mono">
                  <tr>
                    <th className="py-2.5 px-3">{t("colDate")}</th>
                    <th className="py-2.5 px-3">{t("cases")}</th>
                    <th className="py-2.5 px-3">Recall@1</th>
                    <th className="py-2.5 px-3">Recall@5</th>
                    <th className="py-2.5 px-3">MRR</th>
                    <th className="py-2.5 px-3">nDCG@10</th>
                    <th className="py-2.5 px-3">{t("colDuration")}</th>
                    <th className="py-2.5 px-3">{t("colStatus")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {sources?.evalHistory.data && sources.evalHistory.data.length > 0 ? (
                    sources.evalHistory.data.map((snap) => (
                      <tr key={snap.id} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 font-sans text-white/60">
                          {fmtDate(snap.createdAt)}
                        </td>
                        <td className="py-2.5 px-3">{snap.casesCount}</td>
                        <td className="py-2.5 px-3 text-white">{fmtPct(snap.recall1)}</td>
                        <td className="py-2.5 px-3 text-emerald-400 font-bold">
                          {fmtPct(snap.recall5)}
                        </td>
                        <td className="py-2.5 px-3 text-cyan-400">{fmtPct(snap.mrr)}</td>
                        <td className="py-2.5 px-3 text-purple-400">{fmtPct(snap.ndcg)}</td>
                        <td className="py-2.5 px-3 text-white/40">{fmtMs(snap.durationMs)}</td>
                        <td className="py-2.5 px-3">
                          {snap.missesCount === 0 ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" /> {t("perfect")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-400">
                              <AlertTriangle className="h-3 w-3" />{" "}
                              {t("failures", { count: snap.missesCount })}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-4 text-center text-white/40 italic">
                        {sources?.evalHistory.status === "ok"
                          ? t("noEvalSnapshot")
                          : t("historyUnavailable")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Jeu doré & retours */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Award className="h-4 w-4 text-dbz-orange" />
                  {t("goldTitle", { count: fmtInt(summary?.goldCases) })}
                </h3>
              </div>
              <SourceError report={sources?.goldSet} label={t("sources.goldSet")} />

              <form
                onSubmit={handleAddGoldCase}
                className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-3"
              >
                <div className="text-xs font-bold text-white/80">{t("goldAdd")}</div>
                <input
                  type="text"
                  value={newGoldQ}
                  onChange={(e) => setNewGoldQ(e.target.value)}
                  placeholder={t("goldQuestionPlaceholder")}
                  className="w-full rounded-lg border border-dbz-border bg-black/40 px-3 py-1.5 text-xs text-white outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGoldExpect}
                    onChange={(e) => setNewGoldExpect(e.target.value)}
                    placeholder={t("goldExpectPlaceholder")}
                    className="flex-1 rounded-lg border border-dbz-border bg-black/40 px-3 py-1.5 text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isAddingGold || !newGoldQ.trim() || !newGoldExpect.trim()}
                    className="btn bg-dbz-orange text-black font-bold px-3 py-1.5 text-xs rounded-lg disabled:opacity-50"
                  >
                    {t("add")}
                  </button>
                </div>
              </form>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/40" />
                <input
                  type="text"
                  value={goldFilter}
                  onChange={(e) => setGoldFilter(e.target.value)}
                  placeholder={t("goldFilterPlaceholder")}
                  className="w-full rounded-lg border border-dbz-border bg-black/40 pl-9 pr-3 py-1.5 text-xs text-white outline-none"
                />
              </div>

              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                {filteredGoldCases.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-xs space-y-1"
                  >
                    <div className="font-medium text-white">{c.q}</div>
                    <div className="text-[11px] text-emerald-400">
                      {t("expected", { list: c.expected.join(", ") })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                {t("feedbackTitle")}
              </h3>
              <SourceError report={sources?.feedbacks} label={t("sources.feedbacks")} />

              <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
                {sources?.feedbacks.data && sources.feedbacks.data.rows.length > 0 ? (
                  sources.feedbacks.data.rows.map((fb) => (
                    <div
                      key={fb.id}
                      className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white/80">
                          #{fb.id} — « {fb.query} »
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold ${
                            fb.status === "pending"
                              ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                              : fb.status === "gold_added"
                                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                : "bg-white/10 text-white/50"
                          }`}
                        >
                          {fb.status}
                        </span>
                      </div>

                      {fb.expected && (
                        <div className="text-[11px] text-emerald-400">
                          {t("proposedExpected", { expected: fb.expected })}
                        </div>
                      )}
                      {fb.comment && (
                        <div className="text-[11px] text-white/60 italic">« {fb.comment} »</div>
                      )}

                      {fb.status === "pending" && (
                        <div className="flex gap-2 pt-1 border-t border-white/5">
                          <button
                            onClick={() => handleUpdateFeedback(fb.id, "gold_added")}
                            className="btn bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded text-[11px] font-bold"
                          >
                            {t("approve")}
                          </button>
                          <button
                            onClick={() => handleUpdateFeedback(fb.id, "rejected")}
                            className="btn bg-red-600/30 hover:bg-red-600/50 text-red-300 px-2.5 py-1 rounded text-[11px]"
                          >
                            {t("reject")}
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                ) : sources?.feedbacks.status === "ok" ? (
                  <div className="text-xs text-white/40 italic text-center py-6">
                    {t("noFeedback")}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
			    ONGLET 3 : DOCTRINE DE CANONICITÉ & PAROLES DE TORIYAMA
			    ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === "canon" && data?.canonConfig && (
        <div className="space-y-6">
          <CanonEditor
            initial={data.canonConfig}
            defaults={data.canonDefaults}
            initialExpected={data.canonExpected}
          />
        </div>
      )}
      {activeTab === "canon" && !data?.canonConfig && loadFailure && (
        <p className="rounded-xl border border-white/10 bg-black/30 px-4 py-6 text-center text-xs text-white/50">
          {t("canonUnavailable")}
        </p>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
			    ONGLET 4 : AGENTS AUTONOMES, CLÉS D'ACCÈS & OBJECTIFS DE SESSION
			    ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === "agents" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="h-5 w-5 text-dbz-orange" />
              {t("agentsTitle")}
            </h2>
            <p className="text-xs text-white/50">{t.rich("agentsIntro", { code: codeTag })}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-2">
                <div className="flex items-center justify-between font-bold text-white text-sm">
                  <span>Shenron Discord Bot</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded border ${
                      gatewayReady === true
                        ? STATUS_CLASS.ok
                        : gatewayReady === false
                          ? STATUS_CLASS.unavailable
                          : STATUS_CLASS.unconfigured
                    }`}
                  >
                    {gatewayReady === true
                      ? t("gatewayReady")
                      : gatewayReady === false
                        ? t("gatewayOffline")
                        : t("gatewayUnknown")}
                  </span>
                </div>
                <p className="text-xs text-white/60">{t.rich("botAgentHint", { code: codeTag })}</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-2">
                <div className="flex items-center justify-between font-bold text-white text-sm">
                  <span>Claude Code Agent</span>
                  <span className="text-[10px] bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded">
                    {CLAUDE_INSTRUCTIONS_FILE}
                  </span>
                </div>
                <p className="text-xs text-white/60">
                  {t.rich("claudeAgentHint", {
                    volumes: DRAGON_BALL_TANKOBON.volumes,
                    code: codeTag,
                  })}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-2">
                <div className="flex items-center justify-between font-bold text-white text-sm">
                  <span>Gemini / AGY / Codex</span>
                  <span className="text-[10px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">
                    {OTHER_AGENTS_INSTRUCTIONS_FILES}
                  </span>
                </div>
                <p className="text-xs text-white/60">
                  {t.rich("otherAgentsHint", { code: codeTag })}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-400" />
                  {t("goalsTitle")}
                </h3>
                <span className="text-xs text-white/40">
                  {t("activeGoals", { count: summary?.activeGoals ?? 0 })}
                </span>
              </div>
              <SourceError report={sources?.goals} label={t("sources.goals")} />

              <form
                onSubmit={handleCreateGoal}
                className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-3"
              >
                <div className="text-xs font-bold text-white/80">{t("goalSet")}</div>
                <input
                  type="text"
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                  placeholder={t("goalTitlePlaceholder")}
                  className="w-full rounded-lg border border-dbz-border bg-black/40 px-3 py-1.5 text-xs text-white outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGoalDesc}
                    onChange={(e) => setNewGoalDesc(e.target.value)}
                    placeholder={t("goalDescPlaceholder")}
                    className="flex-1 rounded-lg border border-dbz-border bg-black/40 px-3 py-1.5 text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!newGoalTitle.trim()}
                    className="btn bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 text-xs rounded-lg disabled:opacity-50"
                  >
                    {t("goalSubmit")}
                  </button>
                </div>
              </form>

              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                {sources?.goals.data?.rows.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">
                        #{g.id} — {g.title}
                      </span>
                      <button
                        onClick={() => handleCompleteGoal(g.id)}
                        className="btn btn-xs bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 hover:text-white px-2 py-0.5 rounded text-[10px]"
                      >
                        {t("goalComplete")}
                      </button>
                    </div>
                    {g.description && <p className="text-[11px] text-white/60">{g.description}</p>}
                  </div>
                ))}
                {sources?.goals.status === "ok" && sources.goals.data?.rows.length === 0 && (
                  <div className="text-xs text-white/40 italic text-center py-6">{t("noGoal")}</div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-dbz-border bg-dbz-card p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Shield className="h-4 w-4 text-dbz-orange" />
                  {t("keysTitle")}
                </h3>
                <Link href="/admin/agents" className="text-xs text-dbz-orange hover:underline">
                  {t("keysManager")}
                </Link>
              </div>
              <SourceError report={sources?.agentKeys} label={t("sources.agentKeys")} />

              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {sources?.agentKeys.data && sources.agentKeys.data.length > 0 ? (
                  sources.agentKeys.data.map((k) => (
                    <div
                      key={k.id}
                      className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-medium text-white">
                        <span className="font-bold">{k.name}</span>
                        <span className="font-mono text-[10px] text-white/40">
                          {t("keyCreated", {
                            date: k.createdAt
                              ? new Date(k.createdAt).toLocaleDateString(locale)
                              : "—",
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/50">
                        {t.rich("keyScopes", {
                          scopes: k.scopes.join(", "),
                          code: codeBright,
                        })}
                      </div>
                    </div>
                  ))
                ) : sources?.agentKeys.status === "ok" ? (
                  <div className="text-xs text-white/40 italic text-center py-6">{t("noKey")}</div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CorpusLink({ href, title, text }: { href: string; title: string; text: string }) {
  return (
    <Card className="group border-dbz-border bg-dbz-card transition-colors hover:border-dbz-orange/60 hover:bg-dbz-orange/[.06]">
      <Link href={href} className="block focus-visible:outline-2 focus-visible:outline-dbz-orange">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base text-white group-hover:text-dbz-orange">
            {title}
          </CardTitle>
          <ExternalLink className="h-4 w-4 text-white/40 group-hover:text-dbz-orange" aria-hidden />
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-white/55">{text}</p>
        </CardContent>
      </Link>
    </Card>
  );
}

interface CorpusTranscription {
  databooks?: { transcribedPages?: number; defectivePages?: number };
  manga?: { ocrPages?: number; ocrWithText?: number };
}

interface CorpusPipeline {
  databooks?: { state?: string };
  manga?: { state?: string };
}

interface CorpusLive {
  transcription: CorpusTranscription | null;
  pipeline: CorpusPipeline | null;
  /** Failed reads: the catalogue key of the source and its cause. */
  errors: { key: "transcriptionsError" | "pipelineError"; failure: CockpitFailure }[];
  loading: boolean;
}

/** GET a private admin route; a non-2xx answer throws its failure instead of parsing as data. */
async function readAdminJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new CockpitFailureError(describeHttpFailure(res.status, json?.error));
  return json as T;
}

function CorpusLiveStatus() {
  const t = useTranslations("admin.iaCockpit");
  const [state, setState] = useState<CorpusLive>({
    transcription: null,
    pipeline: null,
    errors: [],
    loading: true,
  });

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [transcription, pipeline] = await Promise.allSettled([
        readAdminJson<CorpusTranscription>("/api/admin/transcriptions?mode=overview"),
        readAdminJson<{ local?: CorpusPipeline }>("/api/admin/databooks/status"),
      ]);
      if (!alive) return;
      const errors: CorpusLive["errors"] = [];
      if (transcription.status === "rejected")
        errors.push({ key: "transcriptionsError", failure: failureOf(transcription.reason) });
      if (pipeline.status === "rejected")
        errors.push({ key: "pipelineError", failure: failureOf(pipeline.reason) });
      setState({
        transcription: transcription.status === "fulfilled" ? transcription.value : null,
        pipeline: pipeline.status === "fulfilled" ? (pipeline.value.local ?? null) : null,
        errors,
        loading: false,
      });
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  const { transcription, pipeline, errors, loading } = state;
  return (
    <Card className="border-dbz-border bg-dbz-card md:col-span-2 xl:col-span-4">
      <CardHeader>
        <CardTitle className="text-base text-white">{t("liveCorpusTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p role="status" className="text-sm text-white/50">
            {t("measuring")}
          </p>
        ) : null}
        {errors.map(({ key, failure }) => (
          <p key={key} role="alert" className="text-sm text-red-300">
            {t(key, { error: cockpitFailureText(t, failure) })}
          </p>
        ))}
        {!loading && (
          <div className="grid gap-3 sm:grid-cols-3">
            <LiveMetric
              label={t("metricDatabookPages")}
              value={transcription?.databooks?.transcribedPages ?? "—"}
            />
            <LiveMetric
              label={t("metricMangaPages")}
              value={transcription?.manga?.ocrWithText ?? transcription?.manga?.ocrPages ?? "—"}
            />
            <LiveMetric
              label={t("metricPipeline")}
              value={pipeline?.databooks?.state ?? pipeline?.manga?.state ?? "—"}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LiveMetric({ label, value }: { label: string; value: unknown }) {
  const t = useTranslations("admin.iaCockpit");
  const display =
    typeof value === "object" && value !== null
      ? String(
          (value as { status?: unknown; state?: unknown }).status ??
            (value as { state?: unknown }).state ??
            t("available"),
        )
      : String(value);
  return (
    <div className="rounded-xl border border-white/10 bg-black/20 p-3">
      <div className="text-xs text-white/50">{label}</div>
      <div className="mt-1 text-lg font-semibold text-white">{display}</div>
    </div>
  );
}
