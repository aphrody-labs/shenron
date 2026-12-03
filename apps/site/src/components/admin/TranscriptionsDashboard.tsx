/* oxlint-disable react/no-array-index-key -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  ScanText,
  BookOpen,
  BookMarked,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  Layers,
  Check,
  Cpu,
  Languages,
  BookA,
  Search,
} from "lucide-react";
import type {
  DefectivePlateItem,
  GpuBatchItem,
  LexiconOverviewItem,
} from "@/lib/transcriptions-admin";
import type { TranscriptionsOverviewView } from "@/lib/admin-status-view";
import { onTablistKeyDown } from "@/lib/tablist-keys";
import { DRAGON_BALL_TANKOBON } from "@aphrody/shenron-config/manga-catalogue";

/** Engines the local GPU batches are prepared for (proper names, not translated). */
const GPU_ENGINES = "PP-OCRv5 + Vision VLM";
const OCR_CORE_ENGINE = "PP-OCRv5 Core (Shenron)";
/** Shell commands shown in <code> (not language). */
const OCR_BATCH_COMMAND = "bun scripts/ops/batch-databooks-ocr.ts --exporter --taille 100";
const TRANSLATE_BATCH_COMMAND =
  "bun scripts/ops/translate-databooks.ts --databook 4 --exporter-lots";

const translationLink = (chunks: ReactNode) => (
  <Link href="/workshop/translation" className="text-dbz-orange underline">
    {chunks}
  </Link>
);

export function TranscriptionsDashboard({
  initialData,
}: {
  initialData: TranscriptionsOverviewView;
}) {
  const t = useTranslations("admin.transcriptionsDashboard");
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<
    "vue-globale" | "databooks" | "manga" | "arbitrage" | "lots-gpu" | "traduction-vps" | "lexique"
  >("vue-globale");
  const [selectedPlates, setSelectedPlates] = useState<
    Array<{ databookId: number; pageNumber: number }>
  >([]);
  const [lexiconSearch, setLexiconSearch] = useState("");
  const [lexiconKind, setLexiconKind] = useState("all");

  // Live overview query
  const { data: overview, isFetching: isFetchingOverview } = useQuery<TranscriptionsOverviewView>({
    queryKey: ["admin", "transcriptions", "overview"],
    queryFn: async () => {
      const res = await fetch("/api/admin/transcriptions?mode=overview");
      if (!res.ok) throw new Error(t("fetchTranscriptionsError"));
      return res.json();
    },
    initialData,
    refetchInterval: 10_000,
  });

  // Batches query (GPU & VPS)
  const { data: batchesData, isLoading: isLoadingBatches } = useQuery<{
    gpuBatches: GpuBatchItem[];
    translationBatches: Array<{
      lotId: string;
      count: number;
      path: string;
      status: "ready" | "in_progress" | "completed";
    }>;
  }>({
    queryKey: ["admin", "transcriptions", "batches"],
    queryFn: async () => {
      const res = await fetch("/api/admin/transcriptions?mode=batches");
      if (!res.ok) throw new Error(t("fetchBatchesError"));
      return res.json();
    },
    enabled: activeTab === "lots-gpu" || activeTab === "traduction-vps",
  });

  // Lexicon query
  const { data: lexiconData, isLoading: isLoadingLexicon } = useQuery<{
    items: LexiconOverviewItem[];
    total: number;
    stats: Record<string, number>;
  }>({
    queryKey: ["admin", "transcriptions", "lexicon", lexiconSearch, lexiconKind],
    queryFn: async () => {
      const params = new URLSearchParams({ mode: "lexicon", limit: "80" });
      if (lexiconSearch) params.set("query", lexiconSearch);
      if (lexiconKind !== "all") params.set("kind", lexiconKind);
      const res = await fetch(`/api/admin/transcriptions?${params.toString()}`);
      if (!res.ok) throw new Error(t("fetchLexiconError"));
      return res.json();
    },
    enabled: activeTab === "lexique",
  });

  // Defective plates query for the arbitration queue
  const { data: defectiveData, isLoading: isLoadingDefective } = useQuery<{
    items: DefectivePlateItem[];
    total: number;
  }>({
    queryKey: ["admin", "transcriptions", "defective"],
    queryFn: async () => {
      const res = await fetch("/api/admin/transcriptions?mode=defective&limit=60");
      if (!res.ok) throw new Error(t("fetchDefectiveError"));
      return res.json();
    },
    enabled: activeTab === "arbitrage",
  });

  // Batch verify mutation
  const verifyMutation = useMutation({
    mutationFn: async (plates: Array<{ databookId: number; pageNumber: number }>) => {
      const res = await fetch("/api/admin/transcriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify-batch", plates }),
      });
      if (!res.ok) throw new Error(t("verifyFailed"));
      return res.json();
    },
    onSuccess: () => {
      setSelectedPlates([]);
      queryClient.invalidateQueries({ queryKey: ["admin", "transcriptions"] });
    },
  });

  const toggleSelectPlate = (databookId: number, pageNumber: number) => {
    setSelectedPlates((prev) => {
      const exists = prev.some((p) => p.databookId === databookId && p.pageNumber === pageNumber);
      if (exists) {
        return prev.filter((p) => !(p.databookId === databookId && p.pageNumber === pageNumber));
      }
      return [...prev, { databookId, pageNumber }];
    });
  };

  const selectAllDefective = () => {
    if (!defectiveData?.items) return;
    if (selectedPlates.length === defectiveData.items.length) {
      setSelectedPlates([]);
    } else {
      setSelectedPlates(
        defectiveData.items.map((i) => ({
          databookId: i.databookId,
          pageNumber: i.pageNumber,
        })),
      );
    }
  };

  const databooks = overview?.databooks ?? initialData.databooks;
  const manga = overview?.manga ?? initialData.manga;

  return (
    <div className="space-y-6">
      {/* Subnav Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div
          role="tablist"
          onKeyDown={onTablistKeyDown}
          tabIndex={-1}
          aria-label={t("tabsLabel")}
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "vue-globale"}
            tabIndex={activeTab === "vue-globale" ? 0 : -1}
            onClick={() => setActiveTab("vue-globale")}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
              activeTab === "vue-globale"
                ? "bg-dbz-orange text-black shadow-sm"
                : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Layers className="h-4 w-4" />
            {t("tabOverview")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "lots-gpu"}
            tabIndex={activeTab === "lots-gpu" ? 0 : -1}
            onClick={() => setActiveTab("lots-gpu")}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
              activeTab === "lots-gpu"
                ? "bg-dbz-orange text-black shadow-sm"
                : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Cpu className="h-4 w-4" />
            {t("tabGpuBatches")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "traduction-vps"}
            tabIndex={activeTab === "traduction-vps" ? 0 : -1}
            onClick={() => setActiveTab("traduction-vps")}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
              activeTab === "traduction-vps"
                ? "bg-dbz-orange text-black shadow-sm"
                : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Languages className="h-4 w-4" />
            {t("tabVpsTranslation")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "lexique"}
            tabIndex={activeTab === "lexique" ? 0 : -1}
            onClick={() => setActiveTab("lexique")}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
              activeTab === "lexique"
                ? "bg-dbz-orange text-black shadow-sm"
                : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <BookA className="h-4 w-4" />
            {t("tabLexicon")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "databooks"}
            tabIndex={activeTab === "databooks" ? 0 : -1}
            onClick={() => setActiveTab("databooks")}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
              activeTab === "databooks"
                ? "bg-dbz-orange text-black shadow-sm"
                : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            {t("tabDatabooks", { done: databooks.transcribedPages, total: databooks.totalPages })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "manga"}
            tabIndex={activeTab === "manga" ? 0 : -1}
            onClick={() => setActiveTab("manga")}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange ${
              activeTab === "manga"
                ? "bg-dbz-orange text-black shadow-sm"
                : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <BookMarked className="h-4 w-4" />
            {t("tabManga", { done: manga.ocrWithText, total: manga.totalPages })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "arbitrage"}
            tabIndex={activeTab === "arbitrage" ? 0 : -1}
            onClick={() => setActiveTab("arbitrage")}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              activeTab === "arbitrage"
                ? "bg-amber-400 text-black font-bold shadow-sm"
                : "bg-amber-400/10 text-amber-300 border border-amber-400/20 hover:bg-amber-400/20"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            {t("tabArbitration", { count: databooks.defectivePages })}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => queryClient.invalidateQueries({ queryKey: ["admin", "transcriptions"] })}
            disabled={isFetchingOverview}
            className="btn btn-ghost btn-sm flex items-center gap-2 text-xs text-white/60 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetchingOverview ? "animate-spin" : ""}`} />
            {t("refresh")}
          </button>
        </div>
      </div>

      {/* TAB 1: VUE GLOBALE */}
      {activeTab === "vue-globale" && (
        <div className="space-y-6">
          {/* Stat KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="dbz-panel p-5">
              <div className="flex items-center justify-between text-xs text-white/55">
                <span>{t("kpiTranscription")}</span>
                <ScanText className="h-4 w-4 text-dbz-orange" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-white">
                  {databooks.transcriptionRate}%
                </span>
                <span className="text-xs text-white/45">
                  ({databooks.transcribedPages.toLocaleString("fr-FR")} /{" "}
                  {databooks.totalPages.toLocaleString("fr-FR")})
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-dbz-orange transition-all"
                  style={{ width: `${databooks.transcriptionRate}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-white/40">
                {t("japaneseCharsExtracted", {
                  count: Math.round(databooks.japaneseChars / 1000).toLocaleString("fr-FR"),
                })}
              </p>
            </div>

            <div className="dbz-panel p-5">
              <div className="flex items-center justify-between text-xs text-white/55">
                <span>{t("kpiTranslation")}</span>
                <Sparkles className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-emerald-400">
                  {databooks.translationRate}%
                </span>
                <span className="text-xs text-white/45">
                  ({databooks.translatedPages.toLocaleString("fr-FR")} /{" "}
                  {databooks.transcribedPages.toLocaleString("fr-FR")})
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${databooks.translationRate}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-white/40">
                {t("frenchCharsDeposited", {
                  count: Math.round(databooks.frenchChars / 1000).toLocaleString("fr-FR"),
                })}
              </p>
            </div>

            <div className="dbz-panel p-5">
              <div className="flex items-center justify-between text-xs text-white/55">
                <span>{t("kpiManga")}</span>
                <CheckCircle2 className="h-4 w-4 text-green-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-green-400">100%</span>
                <span className="text-xs text-white/45">
                  ({manga.ocrWithText.toLocaleString("fr-FR")} /{" "}
                  {manga.totalPages.toLocaleString("fr-FR")})
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-green-400 w-full" />
              </div>
              <p className="mt-2 text-[11px] text-white/40">
                {t("mangaScope", { volumes: DRAGON_BALL_TANKOBON.volumes })}
              </p>
            </div>

            <div className="dbz-panel p-5">
              <div className="flex items-center justify-between text-xs text-white/55">
                <span>{t("kpiAnomalies")}</span>
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-amber-300">
                  {databooks.defectivePages}
                </span>
                <span className="text-xs text-white/45">
                  {t("anomaliesMissingScans", { count: databooks.missingScans })}
                </span>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("arbitrage")}
                  className="text-xs font-semibold text-amber-400 hover:underline"
                >
                  {t("openArbitration")}
                </button>
              </div>
            </div>
          </div>

          {/* Pipeline & Infrastructure Cards */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="dbz-panel p-6">
              <h2 className="mb-4 font-saiyan text-lg uppercase text-dbz-orange">
                {t("pipelinesTitle")}
              </h2>
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3">
                  <div>
                    <div className="font-semibold text-white">{OCR_CORE_ENGINE}</div>
                    <div className="text-xs text-white/50">{t("ocrCoreDetail")}</div>
                  </div>
                  <span className="rounded-full border border-green-500/30 bg-green-500/10 px-2.5 py-0.5 text-xs text-green-300">
                    {t("operational")}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3">
                  <div>
                    <div className="font-semibold text-white">{t("multiAgentTitle")}</div>
                    <div className="text-xs text-white/50">{t("multiAgentDetail")}</div>
                  </div>
                  <span className="rounded-full border border-green-500/30 bg-green-500/10 px-2.5 py-0.5 text-xs text-green-300">
                    {t("sealed")}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3">
                  <div>
                    <div className="font-semibold text-white">{t("campaignTitle")}</div>
                    <div className="text-xs text-white/50">{t("campaignDetail")}</div>
                  </div>
                  <span className="rounded-full border border-dbz-orange/30 bg-dbz-orange/10 px-2.5 py-0.5 text-xs text-dbz-orange">
                    {t("inProgress")}
                  </span>
                </div>
              </div>
            </div>

            <div className="dbz-panel p-6">
              <h2 className="mb-4 font-saiyan text-lg uppercase text-dbz-orange">
                {t("quickActions")}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Link
                  href="/workshop/translation"
                  className="flex flex-col justify-between rounded-lg border border-white/10 bg-white/5 p-4 transition hover:border-dbz-orange hover:bg-white/10"
                >
                  <span className="font-semibold text-white">{t("manageDatabooks")}</span>
                  <span className="mt-1 text-xs text-white/50">
                    {t("manageDatabooksDetail", { count: databooks.totalBooks })}
                  </span>
                  <span className="mt-3 text-xs font-bold text-dbz-orange">{t("open")}</span>
                </Link>

                <Link
                  href="/admin/ai?tab=overview"
                  className="flex flex-col justify-between rounded-lg border border-white/10 bg-white/5 p-4 transition hover:border-dbz-orange hover:bg-white/10"
                >
                  <span className="font-semibold text-white">{t("aiCockpit")}</span>
                  <span className="mt-1 text-xs text-white/50">{t("aiCockpitDetail")}</span>
                  <span className="mt-3 text-xs font-bold text-dbz-orange">{t("open")}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DATABOOKS */}
      {activeTab === "databooks" && (
        <div className="dbz-panel p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-saiyan text-xl uppercase text-dbz-orange">
                {t("databooksTitle")}
              </h2>
              <p className="text-xs text-white/50">
                {t("databooksSummary", {
                  books: databooks.totalBooks,
                  pages: databooks.transcribedPages.toLocaleString("fr-FR"),
                })}
              </p>
            </div>
            <Link href="/workshop/translation" className="btn btn-primary btn-sm text-xs">
              {t("openTranslationTab")}
            </Link>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
            <p className="text-sm leading-relaxed text-white/70">
              {t.rich("databooksMoved", { link: translationLink })}
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: MANGA OCR */}
      {activeTab === "manga" && (
        <div className="dbz-panel p-6 space-y-6">
          <div>
            <h2 className="font-saiyan text-xl uppercase text-dbz-orange">{t("mangaTitle")}</h2>
            <p className="text-xs text-white/50">
              {t("mangaSummary", { pages: manga.totalPages })}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {manga.seriesBreakdown.map((s) => (
              <div key={s.series} className="rounded-lg border border-white/10 bg-white/5 p-4">
                <div className="text-xs font-bold uppercase text-dbz-orange">{s.series}</div>
                <div className="mt-2 text-2xl font-bold text-white">
                  {s.pages.toLocaleString("fr-FR")}
                </div>
                <div className="text-xs text-white/50">
                  {t("pagesInChapters", { count: s.chapters })}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-green-500/20 bg-green-500/5 p-4 text-sm text-green-300">
            {t("mangaComplete", { volumes: DRAGON_BALL_TANKOBON.volumes })}
          </div>
        </div>
      )}

      {/* TAB 4: FILE D'ARBITRAGE */}
      {activeTab === "arbitrage" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h2 className="font-saiyan text-xl uppercase text-amber-400">
                {t("arbitrationTitle")}
              </h2>
              <p className="text-xs text-white/50">
                {t("arbitrationSummary", { count: defectiveData?.total ?? 0 })}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllDefective}
                className="btn btn-ghost btn-sm text-xs text-white/70"
              >
                {selectedPlates.length === (defectiveData?.items.length ?? 0)
                  ? t("deselectAll")
                  : t("selectAll")}
              </button>

              {selectedPlates.length > 0 && (
                <button
                  type="button"
                  onClick={() => verifyMutation.mutate(selectedPlates)}
                  disabled={verifyMutation.isPending}
                  className="btn btn-primary btn-sm flex items-center gap-1.5 text-xs font-bold"
                >
                  <Check className="h-3.5 w-3.5" />
                  {t("verifySelected", { count: selectedPlates.length })}
                </button>
              )}
            </div>
          </div>

          {isLoadingDefective ? (
            <div className="dbz-panel p-12 text-center text-white/40">{t("loadingDefective")}</div>
          ) : defectiveData?.items.length === 0 ? (
            <div className="dbz-panel p-12 text-center text-green-300">{t("noDefective")}</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {defectiveData?.items.map((item) => {
                const isSelected = selectedPlates.some(
                  (p) => p.databookId === item.databookId && p.pageNumber === item.pageNumber,
                );

                return (
                  <div
                    key={`${item.databookId}-${item.pageNumber}`}
                    className={`dbz-panel p-4 transition ${
                      isSelected ? "ring-2 ring-dbz-orange" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/workshop/databooks/${item.databookId}?page=${item.pageNumber}`}
                          className="text-xs font-bold text-dbz-orange hover:underline"
                        >
                          {t("plateRef", {
                            id: item.databookId,
                            title: item.databookTitle,
                            page: item.pageNumber,
                          })}
                        </Link>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="rounded bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                            {item.defectKind}
                          </span>
                          <span className="text-[10px] text-white/40">
                            {t("charCount", { count: item.charCount })}
                          </span>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectPlate(item.databookId, item.pageNumber)}
                        className="checkbox checkbox-sm checkbox-warning"
                      />
                    </div>

                    <div className="mt-3 max-h-28 overflow-y-auto rounded bg-black/30 p-2 text-xs font-mono text-white/70">
                      {item.textJa || <span className="italic text-white/30">{t("noText")}</span>}
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <Link
                        href={`/workshop/databooks/${item.databookId}?page=${item.pageNumber}`}
                        className="text-[11px] text-white/50 hover:text-white"
                      >
                        {t("inspectScan")}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          verifyMutation.mutate([
                            { databookId: item.databookId, pageNumber: item.pageNumber },
                          ])
                        }
                        className="rounded border border-green-500/30 px-2 py-0.5 text-[10px] font-semibold text-green-300 hover:bg-green-500/10"
                      >
                        {t("verify")}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: LOTS GPU LOCAL */}
      {activeTab === "lots-gpu" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Cpu className="h-5 w-5 text-dbz-orange" />
                {t("gpuTitle", { engines: GPU_ENGINES })}
              </h3>
              <p className="mt-1 text-xs text-white/60">{t("gpuDetail")}</p>
            </div>
            <div className="flex items-center gap-2">
              <code className="rounded bg-black/60 px-3 py-1.5 text-xs text-amber-300 font-mono">
                {OCR_BATCH_COMMAND}
              </code>
            </div>
          </div>

          {isLoadingBatches ? (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-md text-dbz-orange" />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(batchesData?.gpuBatches ?? []).map((batch) => (
                <div key={batch.lotId} className="dbz-panel p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">{batch.lotId}</span>
                    <span className="rounded bg-green-500/10 px-2 py-0.5 text-[11px] font-semibold text-green-400">
                      {t("plateCount", { count: batch.count })}
                    </span>
                  </div>
                  {batch.details && (
                    <p className="text-xs text-white/50 truncate" title={batch.details}>
                      {batch.details}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-white/30 truncate" title={batch.path}>
                    {batch.path}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: TRADUCTION VPS */}
      {activeTab === "traduction-vps" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Languages className="h-5 w-5 text-dbz-orange" />
                {t("vpsTitle")}
              </h3>
              <p className="mt-1 text-xs text-white/60">{t("vpsDetail")}</p>
            </div>
            <div className="flex items-center gap-2">
              <code className="rounded bg-black/60 px-3 py-1.5 text-xs text-emerald-300 font-mono">
                {TRANSLATE_BATCH_COMMAND}
              </code>
            </div>
          </div>

          {isLoadingBatches ? (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-md text-dbz-orange" />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(batchesData?.translationBatches ?? []).map((batch) => (
                <div key={batch.lotId} className="dbz-panel p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">{batch.lotId}</span>
                    <span className="rounded bg-dbz-orange/10 px-2 py-0.5 text-[11px] font-semibold text-dbz-orange">
                      {t("plateCount", { count: batch.count })}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-white/40 truncate" title={batch.path}>
                    {batch.path}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: LEXIQUE CANONIQUE */}
      {activeTab === "lexique" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 min-w-[280px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
              <input
                type="text"
                value={lexiconSearch}
                onChange={(e) => setLexiconSearch(e.target.value)}
                placeholder={t("lexiconSearchPlaceholder")}
                className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-4 text-sm text-white placeholder:text-white/30 focus:border-dbz-orange focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                "all",
                "personnage",
                "technique",
                "transformation",
                "race",
                "planete",
                "saga",
                "autre",
              ].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLexiconKind(k)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold capitalize transition ${
                    lexiconKind === k
                      ? "bg-dbz-orange text-black"
                      : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {t(`lexiconKinds.${k}`)}
                  {lexiconData?.stats[k] ? ` (${lexiconData.stats[k]})` : ""}
                </button>
              ))}
            </div>
          </div>

          {isLoadingLexicon ? (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-md text-dbz-orange" />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/5">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 bg-white/5 text-xs uppercase text-white/50">
                  <tr>
                    <th className="px-4 py-3">{t("colJapanese")}</th>
                    <th className="px-4 py-3">{t("colFrench")}</th>
                    <th className="px-4 py-3">{t("colCategory")}</th>
                    <th className="px-4 py-3 text-right">{t("colLength")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(lexiconData?.items ?? []).map((item, idx) => (
                    <tr key={idx} className="hover:bg-white/5">
                      <td className="px-4 py-2.5 font-bold font-mono text-amber-300">{item.ja}</td>
                      <td className="px-4 py-2.5 font-medium text-white">{item.fr}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/70">
                          {item.kind}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-white/40">
                        {item.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
