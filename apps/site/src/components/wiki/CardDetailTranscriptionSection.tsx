// SPDX-License-Identifier: Apache-2.0
import {
  CARD_MODEL_DEFINITIONS,
  detectCardModel,
  hasRichTranscriptionContent,
  parseCardEditorialDescription,
} from "@/lib/card-transcription";

export type CardTranscriptionLabels = {
  title: string;
  modelLabel: string;
  specsTitle: string;
  frontTitle: string;
  backTitle: string;
  originalLabel: string;
  frenchLabel: string;
  pendingNotice: string;
  pendingSide: string;
};

/**
 * Structured, model-aware showcase of a card's editorial description, game/collector specs,
 * and verbatim front & back text transcriptions (original + French).
 */
export function CardDetailTranscriptionSection({
  seriesName,
  description,
  labels,
}: {
  seriesName: string;
  description: string | null;
  labels: CardTranscriptionLabels;
}) {
  const detectedModel = detectCardModel(seriesName);
  const parsed = parseCardEditorialDescription(description, detectedModel);
  const modelDef = CARD_MODEL_DEFINITIONS[parsed.model] ?? CARD_MODEL_DEFINITIONS.carddass;
  const hasContent = hasRichTranscriptionContent(parsed);
  const keyToLabel = new Map(modelDef.fields.map((f) => [f.key, f.labelFr]));
  const specEntries = Object.entries(parsed.specs).filter(([, v]) => v.trim().length > 0);
  const hasFront = Boolean(parsed.frontOriginal.trim() || parsed.frontFrench.trim());
  const hasBack = Boolean(parsed.backOriginal.trim() || parsed.backFrench.trim());

  return (
    <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-card via-card to-amber-500/[0.04] p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-300">
            {labels.title}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {labels.modelLabel} :{" "}
            <span className="font-semibold text-foreground">{modelDef.labelFr}</span> ·{" "}
            <span>{modelDef.formatLabelFr}</span>
          </p>
        </div>
      </div>

      {parsed.summary && (
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/95">
          {parsed.summary}
        </p>
      )}

      {specEntries.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {labels.specsTitle}
          </h3>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {specEntries.map(([key, value]) => (
              <div
                key={key}
                className="rounded-xl border border-border/80 bg-background/60 px-3 py-2"
              >
                <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {keyToLabel.get(key) ?? key}
                </dt>
                <dd className="mt-0.5 text-xs font-bold text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {/* Front Side Transcription */}
        <div className="rounded-xl border border-amber-400/25 bg-black/25 p-3.5 space-y-2.5">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              {labels.frontTitle}
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{modelDef.frontHintFr}</p>
          </div>
          {hasFront ? (
            <div className="space-y-2.5">
              {parsed.frontOriginal && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {labels.originalLabel}
                  </p>
                  <p className="mt-1 whitespace-pre-line rounded-lg border border-border/60 bg-background/70 p-2.5 font-mono text-xs leading-relaxed text-foreground">
                    {parsed.frontOriginal}
                  </p>
                </div>
              )}
              {parsed.frontFrench && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
                    {labels.frenchLabel}
                  </p>
                  <p className="mt-1 whitespace-pre-line rounded-lg border border-amber-400/20 bg-amber-500/[0.06] p-2.5 text-xs leading-relaxed text-foreground">
                    {parsed.frontFrench}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-border/70 px-3 py-2.5 text-xs text-muted-foreground">
              {labels.pendingSide}
            </p>
          )}
        </div>

        {/* Back Side Transcription */}
        <div className="rounded-xl border border-emerald-400/25 bg-black/25 p-3.5 space-y-2.5">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              {labels.backTitle}
            </h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{modelDef.backHintFr}</p>
          </div>
          {hasBack ? (
            <div className="space-y-2.5">
              {parsed.backOriginal && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {labels.originalLabel}
                  </p>
                  <p className="mt-1 whitespace-pre-line rounded-lg border border-border/60 bg-background/70 p-2.5 font-mono text-xs leading-relaxed text-foreground">
                    {parsed.backOriginal}
                  </p>
                </div>
              )}
              {parsed.backFrench && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/80">
                    {labels.frenchLabel}
                  </p>
                  <p className="mt-1 whitespace-pre-line rounded-lg border border-emerald-400/20 bg-emerald-500/[0.06] p-2.5 text-xs leading-relaxed text-foreground">
                    {parsed.backFrench}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-border/70 px-3 py-2.5 text-xs text-muted-foreground">
              {labels.pendingSide}
            </p>
          )}
        </div>
      </div>

      {!hasContent && <p className="text-[11px] text-muted-foreground">{labels.pendingNotice}</p>}
    </section>
  );
}
