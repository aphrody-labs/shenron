/* oxlint-disable react/no-array-index-key -- reviewed: legacy patterns, behavior preserved */
import Link from "next/link";
import { dbUniverse } from "@/lib/db-universe";
import { markdownToPlainText } from "@/lib/markdown-plain";
import { T } from "@/components/T";

/** RAG passage kind (English technical key) → catalogue key under `wiki.ragArchives.kinds`. */
const KIND_KEYS: Record<string, string> = {
  character: "character",
  planet: "planet",
  location: "location",
  item: "item",
  movie: "movie",
  game: "game",
  episode: "episode",
  chapter: "chapter",
  volume: "volume",
  battle: "battle",
  tournament: "tournament",
  soundtrack: "soundtrack",
  voice_actor: "voiceActor",
  news: "news",
  dragon: "dragon",
  timeline: "timeline",
};

/** Pertinence normalisée → clé de libellé + couleur (heuristique d'affichage). */
function relevance(score?: number): { key: string; cls: string } | null {
  if (typeof score !== "number") return null;
  if (score >= 0.66) return { key: "veryRelevant", cls: "text-emerald-300 border-emerald-400/40" };
  if (score >= 0.45) return { key: "relevant", cls: "text-amber-300 border-amber-400/40" };
  return { key: "context", cls: "text-zinc-400 border-zinc-500/40" };
}

export default async function WikiRagArchives({
  query,
  limit = 4,
}: {
  query: string;
  limit?: number;
}) {
  const ragData = await dbUniverse.rag(query, limit);
  if (!ragData || ragData.results.length === 0) return null;

  return (
    <section className="space-y-8 pt-12 reveal-up motion-safe:animate-fade-in">
      <div className="flex items-center gap-6">
        <h2 className="font-saiyan text-2xl sm:text-4xl md:text-5xl text-emerald-400 uppercase tracking-widest">
          <T k="wiki.ragArchives.title" />
        </h2>
        <div className="h-px flex-1 bg-gradient-to-r from-emerald-500/50 to-transparent" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {ragData.results.map((r, i) => (
          <div
            key={i}
            className="dbz-panel p-6 border border-emerald-500/35 bg-emerald-950/5 relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-emerald-500/30 group-hover:border-emerald-400 transition-colors" />
            <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-emerald-500/30 group-hover:border-emerald-400 transition-colors" />

            <div className="flex justify-between items-start mb-3 gap-2">
              <h3 className="font-display font-bold text-white group-hover:text-emerald-400 transition-colors text-sm">
                {r.title}
              </h3>
              <div className="flex items-center gap-1.5 shrink-0">
                {(() => {
                  const rel = relevance(r.score);
                  return rel ? (
                    <span
                      className={`text-[9px] font-mono bg-black/30 border ${rel.cls} px-2 py-0.5 rounded font-bold uppercase`}
                    >
                      <T k={`wiki.ragArchives.relevance.${rel.key}`} />
                    </span>
                  ) : null;
                })()}
                <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/20 border border-emerald-500/30 px-2 py-0.5 rounded font-bold uppercase">
                  {KIND_KEYS[r.kind] ? (
                    <T k={`wiki.ragArchives.kinds.${KIND_KEYS[r.kind]}`} />
                  ) : (
                    r.kind
                  )}
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed font-sans line-clamp-4">
              {/* Les passages indexés sont du markdown (`**Vegeta vs Goku Black**`) :
							    rendus tels quels, astérisques et crochets s'affichaient au lecteur. */}
              {markdownToPlainText(r.snippet)}
            </p>
            <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap justify-between items-center text-[10px] font-mono text-emerald-500/40 gap-2">
              <span>
                <T
                  k="wiki.ragArchives.source"
                  values={{
                    host: r.url.startsWith("/")
                      ? "dragonballfr.com"
                      : (r.url.replace("https://", "").replace("http://", "").split("/")[0] ?? ""),
                  }}
                />
              </span>
              {r.url.startsWith("/") ? (
                <Link
                  href={r.url}
                  className="-my-2 flex min-h-11 items-center gap-1 py-2 font-bold uppercase tracking-widest text-emerald-400 transition-colors hover:text-white"
                >
                  <T k="wiki.ragArchives.open" />{" "}
                  <span className="translate-x-0 group-hover:translate-x-0.5 transition-transform">
                    →
                  </span>
                </Link>
              ) : (
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="-my-2 flex min-h-11 items-center gap-1 py-2 font-bold uppercase tracking-widest text-emerald-400 transition-colors hover:text-white"
                >
                  <T k="wiki.ragArchives.open" />{" "}
                  <span className="translate-x-0 group-hover:translate-x-0.5 transition-transform">
                    →
                  </span>
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
