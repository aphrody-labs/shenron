"use client";

/**
 * Aperçu live d'une entité wiki (`db_*`) tel qu'il apparaîtra sur la page
 * publique : pour `db_characters` et `db_character_variants`, reproduit fidèlement
 * la fiche publique (en-tête, infobox 3:4, frise chronologique Histoire).
 * Piloté par le brouillon du studio, se met à jour à la frappe.
 */
import { WikiMarkdown } from "@/components/wiki/WikiMarkdown";
import { CharacterHistoryTimeline } from "@/components/wiki/CharacterHistoryTimeline";
import {
  buildChronologicalHistory,
  splitHistoryIntoChapters,
} from "@/lib/character-history-chronology";
import { assetUrl } from "@/lib/assets";
import { columnLabel } from "@/lib/db-labels";
import { fieldRoles, isBoolColumn } from "@/lib/wiki-fields";
import { useTranslations } from "next-intl";

interface Props {
  table: string;
  /** Valeurs courantes du formulaire (camelCase → string). */
  draft: Record<string, string>;
  /** Permet de focaliser/scroller directement vers un champ ou panneau du studio. */
  onEditField?: (field: string) => void;
}

/** Champs jamais affichés en chip (clés internes, URLs, dates, techniques). */
const HIDDEN_CHIP =
  /(^id$|Id$|^slug$|^orderIdx$|Idx$|^malId$|anilistId|^isbn$|url$|Url$|date|At$)/i;

export function WikiEntityPreview({ table, draft, onEditField }: Props) {
  const t = useTranslations("admin.wikiEntityPreview");
  const tw = useTranslations("wikiAdminUi");
  const dbLabels = useTranslations("admin.database");
  const cols = Object.keys(draft);
  const roles = fieldRoles(cols);

  const val = (k?: string) => (k ? (draft[k] ?? "").trim() : "");
  const image = val(roles.image);
  const title = val(roles.title) || val("label") || val("displayName");
  const ja = val(roles.titleJa);
  const romaji = val(roles.titleRomaji);
  const description = val(roles.description);
  const article = val("article") || val("summary") || val("biography");
  const ki = val("ki");
  const maxKi = val("maxKi");

  const used = new Set(
    [
      roles.image,
      roles.title,
      roles.titleJa,
      roles.titleRomaji,
      roles.description,
      "article",
      "summary",
      "biography",
      "ki",
      "maxKi",
    ].filter(Boolean) as string[],
  );

  const chips = cols
    .filter((c) => !used.has(c) && !HIDDEN_CHIP.test(c) && val(c) !== "")
    .map((c) => {
      const raw = val(c);
      const value = isBoolColumn(c) ? (raw === "true" || raw === "1" ? t("yes") : t("no")) : raw;
      return { key: c, label: columnLabel(dbLabels, c), value };
    });

  const isEmpty =
    !image && !title && !description && !article && chips.length === 0 && !ki && !maxKi;

  if (isEmpty) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 text-center">
        <span className="font-saiyan text-2xl uppercase text-white/15">{t("emptyTitle")}</span>
        <p className="max-w-xs text-sm text-white/50">{t("emptyHint")}</p>
      </div>
    );
  }

  // Fidèle miroir de la fiche publique personnage (/wiki/characters/[slug])
  if (table === "db_characters" || table === "db_character_variants") {
    const race = val("race");
    const origin = val("origin");
    const affiliation = val("affiliation");
    const status = val("status");
    const form = val("form");
    const role = val("role");
    const storyMarkdown = article || description;
    const timelineEntries = buildChronologicalHistory(splitHistoryIntoChapters(storyMarkdown), []);

    const infoboxRows = [
      { label: "Nom", value: title },
      ja || romaji
        ? { label: "Nom japonais", value: [ja, romaji].filter(Boolean).join(" · ") }
        : null,
      form ? { label: "Forme", value: form } : null,
      role ? { label: "Rôle", value: role } : null,
      race ? { label: "Race", value: race } : null,
      origin ? { label: "Origine", value: origin } : null,
      affiliation ? { label: "Affiliation", value: affiliation } : null,
      status ? { label: "Statut", value: status } : null,
      ki ? { label: "Ki", value: ki } : null,
      maxKi ? { label: "Max Ki", value: maxKi } : null,
    ].filter((row): row is { label: string; value: string } => Boolean(row && row.value));

    return (
      <article className="space-y-6">
        {/* En-tête identique à WikiEntityHeader */}
        <header className="space-y-3 border-b border-white/10 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {race && (
                <span className="rounded bg-dbz-orange/20 px-2.5 py-0.5 font-saiyan text-[11px] uppercase tracking-widest text-dbz-orange border border-dbz-orange/40">
                  {race}
                </span>
              )}
              {status && (
                <span className="rounded bg-black/60 px-2.5 py-0.5 font-scouter text-[11px] uppercase tracking-widest text-dbz-blue-light border border-dbz-blue/40">
                  {status}
                </span>
              )}
              {affiliation && (
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] text-white/80">
                  {affiliation}
                </span>
              )}
            </div>
            {onEditField && (
              <button
                type="button"
                onClick={() => onEditField(roles.title ?? "name")}
                className="rounded-lg border border-dbz-orange/40 bg-dbz-orange/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black"
              >
                {tw("editIdentity")}
              </button>
            )}
          </div>
          <h1 className="break-words font-saiyan text-3xl uppercase leading-none text-white sm:text-4xl">
            {title || <span className="text-white/25">{t("untitled")}</span>}
          </h1>
          {(ja || romaji) && (
            <div className="flex flex-wrap items-center gap-3">
              {ja && (
                <span lang="ja" className="text-lg font-bold tracking-widest text-dbz-orange">
                  {ja}
                </span>
              )}
              {romaji && (
                <span className="text-xs uppercase italic tracking-[0.2em] text-white/55">
                  {romaji}
                </span>
              )}
            </div>
          )}
          {description && article && (
            <p className="text-sm leading-relaxed text-white/75">{description}</p>
          )}
        </header>

        {/* Grille fiche publique : Infobox 3:4 + Contenu chronologique */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_250px]">
          <div className="min-w-0 space-y-6 order-2 lg:order-1">
            {timelineEntries.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-dbz-orange">
                    {tw("historyPreviewTitle")}
                  </p>
                  {onEditField && (
                    <button
                      type="button"
                      onClick={() => onEditField(val("article") ? "article" : "description")}
                      className="rounded-lg border border-dbz-orange/40 bg-dbz-orange/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black"
                    >
                      {tw("editHistoryShort")}
                    </button>
                  )}
                </div>
                <CharacterHistoryTimeline entries={timelineEntries} />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/15 bg-black/25 p-5 text-center text-xs text-white/50">
                {tw("historyPreviewHintPrefix")}{" "}
                <code className="text-dbz-orange">{tw("fieldArticle")}</code>{" "}
                {tw("historyPreviewHintOr")}{" "}
                <code className="text-dbz-orange">{tw("fieldDescription")}</code>{" "}
                {tw("historyPreviewHintSuffix")}
              </div>
            )}
          </div>

          {/* Infobox publique */}
          <aside className="order-1 lg:order-2">
            <div className="wiki-infobox overflow-hidden">
              <div className="wiki-infobox-header flex items-center justify-between gap-2">
                <span>{tw("characterSheetTag")}</span>
                {onEditField && (
                  <button
                    type="button"
                    onClick={() => onEditField(roles.image ?? "image")}
                    className="rounded border border-black/30 bg-black/25 px-2 py-0.5 text-[10px] font-bold uppercase text-white hover:bg-black/45"
                  >
                    {tw("portrait")}
                  </button>
                )}
              </div>
              <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-white/10 bg-black/50">
                {image ? (
                  <img
                    key={image}
                    src={assetUrl(image)}
                    alt={title || ""}
                    className="h-full w-full object-contain"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.opacity = "0.2";
                    }}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-4 text-center text-xs text-white/40">
                    {tw("missingPortrait34")}
                  </div>
                )}
              </div>
              {infoboxRows.length > 0 && (
                <table className="w-full text-left text-xs">
                  <tbody>
                    {infoboxRows.map((row) => (
                      <tr key={row.label} className="wiki-infobox-row">
                        <th className="wiki-infobox-label">{row.label}</th>
                        <td className="wiki-infobox-value text-white/90">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </aside>
        </div>

        <p className="text-center text-[10px] uppercase tracking-[0.3em] text-white/25">
          {t("footer", { table })}
        </p>
      </article>
    );
  }

  return (
    <article className="space-y-8">
      <div className="flex flex-col gap-6 sm:flex-row sm:gap-8">
        {/* Héro image */}
        {image && (
          <div className="w-full shrink-0 sm:w-2/5">
            <div className="dbz-panel group relative overflow-hidden border-2 border-dbz-orange/30 bg-dbz-card p-4">
              <div className="halftone absolute inset-0 opacity-20" />
              <img
                key={image}
                src={assetUrl(image)}
                alt={title || ""}
                className="relative z-10 h-auto w-full object-contain drop-shadow-[0_0_15px_rgba(255,178,0,0.3)]"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.opacity = "0.15";
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-dbz-orange/10 to-transparent" />
            </div>
          </div>
        )}

        {/* Titre + identité */}
        <div className="min-w-0 flex-1 space-y-4">
          <h1 className="break-words font-saiyan text-3xl uppercase leading-none text-white sm:text-4xl lg:text-5xl">
            {title || <span className="text-white/25">{t("untitled")}</span>}
          </h1>
          {(ja || romaji) && (
            <div className="flex flex-wrap items-center gap-3">
              {ja && (
                <span className="text-xl font-bold tracking-widest text-dbz-orange">{ja}</span>
              )}
              {romaji && (
                <span className="text-xs uppercase italic tracking-[0.2em] text-white/50">
                  {romaji}
                </span>
              )}
            </div>
          )}
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <span
                  key={c.key}
                  className="border border-dbz-orange/30 bg-dbz-orange/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.15em] text-dbz-orange/90"
                  title={c.label}
                >
                  <span className="text-white/50">{c.label}</span>{" "}
                  <span className="text-white/90">{c.value}</span>
                </span>
              ))}
            </div>
          )}
          {(ki || maxKi) && (
            <div className="grid grid-cols-2 gap-3">
              {ki && <KiCard label={t("ki")} value={ki} />}
              {maxKi && <KiCard label={t("maxKi")} value={maxKi} />}
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      {description && (
        <div className="dbz-panel relative p-6">
          <div className="absolute left-0 top-0 h-full w-1 bg-dbz-orange" />
          <h3 className="mb-3 font-saiyan text-xl uppercase tracking-widest text-dbz-orange">
            {t("description")}
          </h3>
          <div className="prose prose-invert wiki-content max-w-none text-justify text-sm">
            <WikiMarkdown body={description} />
          </div>
        </div>
      )}
      <p className="text-center text-[10px] uppercase tracking-[0.3em] text-white/20">
        {t("footer", { table })}
      </p>
    </article>
  );
}

function KiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="dbz-panel border-l-4 border-l-dbz-orange p-4">
      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.3em] text-white/50">{label}</p>
      <p className="scouter-text break-words text-2xl text-dbz-orange">{value}</p>
    </div>
  );
}
