"use client";

import { useState } from "react";
import type { InterviewRecord } from "@/lib/interview-types";
import { assetUrl } from "@/lib/assets";
import { onTablistKeyDown } from "@/lib/tablist-keys";

type LangTab = "fr" | "ja" | "en" | "compare";

function getYouTubeEmbedId(url: string | null): string | null {
  if (!url) return null;
  const m =
    url.match(/[?&]v=([A-Za-z0-9_-]{6,})/) ||
    url.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/) ||
    url.match(/youtube\.com\/embed\/([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

function FormattedInterviewText({ text, lang }: { text: string; lang: "fr" | "en" | "ja" }) {
  const blocks = text.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return (
    <div className={`space-y-4 leading-relaxed text-white/85 ${lang === "ja" ? "font-sans" : ""}`}>
      {blocks.map((block, i) => {
        const trimmed = block.trim();
        const blockKey = `${lang}-${i}-${trimmed.slice(0, 24)}`;
        if (trimmed.startsWith("### ") || trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
          const heading = trimmed.replace(/^#+\s*/, "");
          return (
            <h3
              key={blockKey}
              className="pt-3 text-base font-bold uppercase tracking-wide text-orange-300 border-b border-white/10 pb-1.5"
            >
              {heading}
            </h3>
          );
        }
        const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
        if (imgMatch) {
          const alt = imgMatch[1]?.trim() || "Illustration de l'entretien";
          const rawUrl = imgMatch[2].trim();
          const src = rawUrl.startsWith("http") ? rawUrl : assetUrl(rawUrl);
          return (
            <figure
              key={blockKey}
              className="my-4 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-2"
            >
              <img
                src={src}
                alt={alt}
                loading="lazy"
                className="mx-auto max-h-[520px] w-auto rounded-lg object-contain"
              />
              {imgMatch[1]?.trim() && (
                <figcaption className="mt-2 text-center text-xs italic text-white/60">
                  {imgMatch[1].trim()}
                </figcaption>
              )}
            </figure>
          );
        }
        if (trimmed.startsWith("> ")) {
          return (
            <blockquote
              key={blockKey}
              className="border-l-2 border-orange-500/60 bg-white/[0.02] pl-4 py-2 pr-3 rounded-r-lg text-sm italic text-white/80 whitespace-pre-line"
            >
              {trimmed.replace(/^>\s?/gm, "")}
            </blockquote>
          );
        }
        return (
          <p key={blockKey} className="text-sm sm:text-base whitespace-pre-line">
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

export function InterviewDetailView({ interview }: { interview: InterviewRecord }) {
  const defaultTab: LangTab = interview.textFr
    ? "fr"
    : interview.textJa
      ? "ja"
      : interview.textEn
        ? "en"
        : "fr";
  const [activeTab, setActiveTab] = useState<LangTab>(defaultTab);
  const ytId = getYouTubeEmbedId(interview.youtubeUrl);

  return (
    <div className="space-y-6">
      {/* Résumé éditorial */}
      {(interview.summaryFr || interview.summaryEn) && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-6 backdrop-blur-md">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-orange-400">
            Présentation & Contexte
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-white/85">
            {interview.summaryFr || interview.summaryEn}
          </p>
        </div>
      )}

      {/* Lecteur vidéo intégré sur le site (auto-hébergé en priorité, sinon embed) */}
      {(interview.localVideoUrl || interview.youtubeUrl) && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/15 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                {interview.localVideoUrl
                  ? "▶ Vidéo hébergée sur Dragon Ball FR"
                  : "▶ Entretien Vidéo (Lecteur intégré)"}
              </span>
              <h2 className="text-base font-bold text-white mt-0.5">
                {interview.titleFr || interview.titleEn}
              </h2>
            </div>
          </div>
          {interview.localVideoUrl ? (
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black">
              <video
                controls
                playsInline
                preload="metadata"
                poster={interview.image ?? undefined}
                src={interview.localVideoUrl}
                className="h-full w-full bg-black object-contain"
              >
                <track
                  kind="subtitles"
                  src={`/api/interviews/subtitles/${interview.slug}/fr`}
                  srcLang="fr"
                  label="Français"
                  default
                />
                <track
                  kind="subtitles"
                  src={`/api/interviews/subtitles/${interview.slug}/ja`}
                  srcLang="ja"
                  label="日本語 (Japonais)"
                />
              </video>
            </div>
          ) : (
            ytId && (
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${ytId}`}
                  title={interview.titleFr || interview.titleEn}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            )
          )}
        </div>
      )}

      {/* Sélecteur trilingue VO / EN / FR */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <h2 className="text-base font-semibold uppercase tracking-wider text-orange-400">
            Contenu intégral de l'entretien
          </h2>
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Langue de lecture"
            onKeyDown={onTablistKeyDown}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "fr"}
              onClick={() => setActiveTab("fr")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "fr"
                  ? "bg-emerald-600 text-white"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              🇫🇷 Français
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "ja"}
              onClick={() => setActiveTab("ja")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "ja"
                  ? "bg-amber-600 text-white"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              🇯🇵 Japonais (VO){!interview.textJa ? " — indisponible" : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "en"}
              onClick={() => setActiveTab("en")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "en"
                  ? "bg-sky-600 text-white"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              🇬🇧 Anglais
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "compare"}
              onClick={() => setActiveTab("compare")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "compare"
                  ? "bg-orange-600 text-white"
                  : "bg-white/5 text-white/70 hover:bg-white/10"
              }`}
            >
              ⚖️ Comparatif côte à côte
            </button>
          </div>
        </div>

        {activeTab === "fr" &&
          (interview.textFr ? (
            <FormattedInterviewText text={interview.textFr} lang="fr" />
          ) : (
            <p className="text-sm text-white/50">Traduction française en cours de consolidation.</p>
          ))}

        {activeTab === "ja" &&
          (interview.textJa ? (
            <FormattedInterviewText text={interview.textJa} lang="ja" />
          ) : (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-200/80">
              La version originale japonaise complète de cette archive imprimée ou télévisée n'est
              pas disponible en texte libre dans les sources publiques accessibles ; consultez les
              onglets <strong>Français</strong> ou <strong>Anglais</strong> ainsi que les sources
              originales ci-contre.
            </div>
          ))}

        {activeTab === "en" &&
          (interview.textEn ? (
            <FormattedInterviewText text={interview.textEn} lang="en" />
          ) : (
            <p className="text-sm text-white/50">Version anglaise non disponible.</p>
          ))}

        {activeTab === "compare" && (
          <div className={`grid gap-6 ${interview.textJa ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
            {interview.textJa && (
              <div className="min-w-0 rounded-xl border border-amber-500/20 bg-black/30 p-4">
                <div className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-300">
                  🇯🇵 Japonais (VO)
                </div>
                <FormattedInterviewText text={interview.textJa} lang="ja" />
              </div>
            )}
            <div className="min-w-0 rounded-xl border border-sky-500/20 bg-black/30 p-4">
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-300">
                🇬🇧 Anglais
              </div>
              {interview.textEn ? (
                <FormattedInterviewText text={interview.textEn} lang="en" />
              ) : (
                <p className="text-xs text-white/50">Indisponible</p>
              )}
            </div>
            <div className="min-w-0 rounded-xl border border-emerald-500/20 bg-black/30 p-4">
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-300">
                🇫🇷 Français
              </div>
              {interview.textFr ? (
                <FormattedInterviewText text={interview.textFr} lang="fr" />
              ) : (
                <p className="text-xs text-white/50">Indisponible</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
