/* oxlint-disable react/set-state-in-effect -- reviewed: legacy patterns, behavior preserved */
/**
 * Notation 1–5 ★ pour fiches wiki (jeu, épisode, film, arc).
 *
 * Split UX demandé :
 *  - `EntityRatingSummary` → moyenne compacte en haut de page
 *  - `EntityRating`        → onglets « Noter / Avis » tout en bas
 *    (formulaire + commentaires ne monopolisent plus le milieu de page)
 */
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { TDate } from "@/components/T";
import { Avatar } from "@/components/Avatar";
import {
  useCallback,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Bulle, Chargement, ChevronBas, Corbeille, Etoile } from "@aphrody/shenron-ui/icones";
import { useMe } from "@/lib/use-me";
import { RatingBadge, Stars } from "@aphrody/shenron-ui/public/Stars";
import { onTablistKeyDown } from "@/lib/tablist-keys";
import { PlainField } from "@/components/editor/PlainField";

/** Aligné sur `RATING_TARGET_TYPES` (schema) — union locale pour rester client-safe. */
export type RatingTargetType = "game" | "episode" | "movie" | "arc";

type CommentRow = {
  id: string;
  score: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    avatar: string | null;
  };
};

type Mine = {
  id: string;
  score: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
} | null;

type ExternalReference = {
  source: "IMDb";
  score10: number;
  score5: number;
  votes: number;
  imdbId?: string;
} | null;

type State = {
  summary: { average: number; count: number };
  reference: ExternalReference;
  mine: Mine;
  comments: CommentRow[];
};

type SharedProps = {
  targetType: RatingTargetType;
  targetId: string | number;
  /** Chemin pour le callback après login Discord. */
  signinCallback: string;
  className?: string;
};

const COMMENT_MAX = 800;
const ANCHOR_ID = "notes";

/** Rich-text tags of the rating messages that close over nothing. */
const optionalTag = (chunks: ReactNode) => (
  <span className="font-normal text-muted-foreground">{chunks}</span>
);
const strongTag = (chunks: ReactNode) => (
  <strong className="text-muted-foreground">{chunks}</strong>
);

/**
 * État partagé par fiche.
 *
 * `EntityRatingSummary` (haut de fiche) et `EntityRating` (bas de fiche) sont
 * posés sur la MÊME page : chacun lançait sa propre requête, soit deux appels
 * identiques à `/api/ratings` par ouverture d'épisode, de film, de jeu ou
 * d'arc. Pire, après un vote seul le panneau du bas se rafraîchissait — le
 * badge du haut gardait l'ancienne moyenne jusqu'au rechargement.
 *
 * On mutualise donc la requête en vol et on diffuse toute nouvelle valeur aux
 * deux abonnés.
 */
type AbonneNotes = () => void;
const cacheNotes = new Map<string, State>();
const requetesNotes = new Map<string, Promise<State | null>>();
const abonnesNotes = new Map<string, Set<AbonneNotes>>();

function diffuserNotes(cle: string, state: State): void {
  cacheNotes.set(cle, state);
  for (const abonne of abonnesNotes.get(cle) ?? []) abonne();
}

/** Renvoie `null` en cas d'échec — jamais de rejet à gérer chez l'appelant. */
function chargerNotes(
  cle: string,
  targetType: RatingTargetType,
  id: string,
): Promise<State | null> {
  const enVol = requetesNotes.get(cle);
  if (enVol) return enVol;
  const requete = fetch(
    `/api/ratings?type=${encodeURIComponent(targetType)}&id=${encodeURIComponent(id)}`,
    { credentials: "include" },
  )
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as Partial<State>;
      const frais: State = {
        summary: data.summary ?? { average: 0, count: 0 },
        reference: data.reference ?? null,
        mine: data.mine ?? null,
        comments: data.comments ?? [],
      };
      diffuserNotes(cle, frais);
      return frais;
    })
    .catch(() => null)
    .finally(() => {
      requetesNotes.delete(cle);
    });
  requetesNotes.set(cle, requete);
  return requete;
}

function useRatingState(targetType: RatingTargetType, targetId: string | number) {
  const id = String(targetId);
  const cle = `${targetType}:${id}`;
  const t = useTranslations("communaute.ratings");
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const subscribe = useCallback(
    (notify: AbonneNotes) => {
      let group = abonnesNotes.get(cle);
      if (!group) {
        group = new Set();
        abonnesNotes.set(cle, group);
      }
      group.add(notify);
      return () => {
        group.delete(notify);
        if (group.size === 0) abonnesNotes.delete(cle);
      };
    },
    [cle],
  );
  const getSnapshot = useCallback(() => cacheNotes.get(cle) ?? null, [cle]);
  const state = useSyncExternalStore(subscribe, getSnapshot, () => null);

  const publier = useCallback((s: State) => diffuserNotes(cle, s), [cle]);

  const load = useCallback(async () => {
    setLoadErr(null);
    if (!(await chargerNotes(cle, targetType, id))) {
      setLoadErr(t("loadError"));
    }
  }, [cle, targetType, id, t]);

  // The server snapshot remains empty to preserve hydration parity.
  useEffect(() => {
    let vivant = true;
    const connu = cacheNotes.get(cle);
    void chargerNotes(cle, targetType, id).then((frais) => {
      // Un échec de rafraîchissement ne doit pas effacer une valeur déjà à
      // l'écran : on n'affiche l'erreur que si on n'a rien à montrer.
      if (vivant && !frais && !connu) setLoadErr(t("loadError"));
      return undefined;
    });
    return () => {
      vivant = false;
    };
  }, [cle, targetType, id, t]);

  return { id, state, setState: publier, load, loadErr: state ? null : loadErr };
}

// ─── Moyenne compacte (haut de page) ─────────────────────────────────────────

/**
 * Badge moyenne uniquement — à placer dans l'en-tête de fiche.
 * Clic → scroll vers l'onglet notes en bas (`#notes`).
 */
export function EntityRatingSummary({
  targetType,
  targetId,
  className = "",
}: {
  targetType: RatingTargetType;
  targetId: string | number;
  className?: string;
}) {
  const t = useTranslations("communaute.ratings");
  const tc = useTranslations("communaute.classements");
  const { state, loadErr } = useRatingState(targetType, targetId);
  const summary = state?.summary ?? { average: 0, count: 0 };

  if (loadErr) {
    return (
      <span className={`text-[12px] text-muted-foreground ${className}`}>{t("unavailable")}</span>
    );
  }

  if (!state) {
    return (
      <span
        className={`inline-block h-7 w-28 animate-pulse motion-reduce:animate-none rounded-full bg-muted ${className}`}
        aria-hidden
      />
    );
  }

  return (
    <a
      href={`#${ANCHOR_ID}`}
      className={`group inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card text-card-foreground px-3 py-1.5 transition-colors hover:border-primary/50 hover:bg-primary/10 ${className}`}
      title={t("seeRatings")}
    >
      {summary.count > 0 ? (
        <>
          <Stars value={summary.average} size="sm" label={t("average")} />
          <span className="text-sm font-bold tabular-nums text-foreground">
            {summary.average.toFixed(1)}/10
          </span>
          <span className="text-[0.75rem] tabular-nums text-muted-foreground">
            {t("count", { count: summary.count })}
          </span>
        </>
      ) : state.reference ? (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/80 bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-100">
            <span className="rounded bg-[#f5c518] px-1.5 py-0.2 text-[10px] font-black text-black">
              {tc("imdbTag")}
            </span>
            <span>{`${state.reference.score10.toFixed(1)}/10`}</span>
          </span>
          <span className="text-[0.8125rem] font-semibold text-muted-foreground group-hover:text-primary">
            {tc("rateCta")}
          </span>
        </>
      ) : (
        <>
          <span className="text-primary" aria-hidden>
            ★
          </span>
          <span className="text-[0.8125rem] font-semibold text-muted-foreground group-hover:text-primary">
            {tc("rateCta")}
          </span>
        </>
      )}
      <ChevronBas
        className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary"
        aria-hidden
      />
    </a>
  );
}

// ─── Onglets bas de page (formulaire + avis) ─────────────────────────────────

type TabId = "rate" | "reviews";

/**
 * Panneau notes en onglets — à placer **en bas** de la fiche (après le contenu).
 * Onglet « Noter » = saisie ; onglet « Avis » = commentaires communautaires.
 */
export function EntityRating({
  targetType,
  targetId,
  signinCallback,
  className = "",
}: SharedProps) {
  const t = useTranslations("communaute.ratings");
  const tc = useTranslations("communaute.classements");
  const me = useMe();
  const { id, state, setState, load, loadErr } = useRatingState(targetType, targetId);
  const [hover, setHover] = useState<number | null>(null);
  const [draftScore, setDraftScore] = useState(0);
  const [draftComment, setDraftComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("rate");
  const baseId = useId();

  const mineScore = state?.mine?.score ?? 0;
  const mineComment = state?.mine?.comment ?? "";
  const draftSource = JSON.stringify([targetType, id, mineScore, mineComment]);
  const [previousDraftSource, setPreviousDraftSource] = useState(draftSource);
  // Keep edits when an unrelated summary or comment refresh arrives.
  if (draftSource !== previousDraftSource) {
    setPreviousDraftSource(draftSource);
    setDraftScore(mineScore);
    setDraftComment(mineComment);
  }

  // Si l'URL arrive avec #notes, ouvrir l'onglet Avis s'il y en a.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== `#${ANCHOR_ID}`) return;
    if (state && state.comments.length > 0) setTab("reviews");
  }, [state]);

  async function submit(score: number, comment: string) {
    if (saving) return;
    if (score < 1 || score > 10) {
      setSaveErr(t("errorScore"));
      return;
    }
    setSaving(true);
    setSaveErr(null);
    setSaveOk(false);
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          type: targetType,
          id,
          score,
          comment: comment.trim() || null,
        }),
      });
      if (res.status === 401) {
        setSaveErr(t("errorSignIn"));
        return;
      }
      if (res.status === 429) {
        setSaveErr(t("errorRateLimit"));
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setSaveErr(body?.error === "comment_too_long" ? t("errorTooLong") : t("errorSend"));
        return;
      }
      const data = (await res.json()) as Partial<State>;
      setState({
        summary: data.summary ?? { average: 0, count: 0 },
        reference: data.reference ?? null,
        mine: data.mine ?? null,
        comments: data.comments ?? [],
      });
      setSaveOk(true);
      window.setTimeout(() => setSaveOk(false), 2000);
    } catch {
      setSaveErr(t("errorNetwork"));
    } finally {
      setSaving(false);
    }
  }

  async function remove(ratingId: string, mode: "full" | "comment" = "full") {
    if (deletingId) return;
    setDeletingId(ratingId);
    setSaveErr(null);
    try {
      const res = await fetch(`/api/ratings/${ratingId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mode }),
      });
      if (!res.ok) {
        setSaveErr(t("errorDelete"));
        return;
      }
      const data = (await res.json()) as State;
      if (data.summary) {
        setState({
          summary: data.summary,
          reference: data.reference ?? null,
          mine: data.mine ?? null,
          comments: data.comments ?? [],
        });
      } else {
        await load();
      }
    } catch {
      setSaveErr(t("errorNetwork"));
    } finally {
      setDeletingId(null);
    }
  }

  const summary = state?.summary ?? { average: 0, count: 0 };
  const comments = state?.comments ?? [];
  const authReady = me !== undefined;
  const canRate = Boolean(me?.authenticated);
  const reviewCount = comments.length;

  const tabBtn =
    "inline-flex min-h-11 items-center gap-1.5 rounded-t-lg border border-b-0 px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kinto-lumiere";
  const tabActive = "border-primary bg-card text-card-foreground";
  const tabIdle = "border-transparent bg-transparent text-muted-foreground hover:text-foreground";

  return (
    <section
      id={ANCHOR_ID}
      className={`scroll-mt-24 ${className}`}
      aria-labelledby={`${baseId}-heading`}
    >
      {/* En-tête compact + onglets */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border">
        <div
          tabIndex={0}
          className="flex flex-wrap items-end gap-1"
          role="tablist"
          aria-label={t("tablistLabel")}
          onKeyDown={onTablistKeyDown}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "rate"}
            aria-controls={`${baseId}-rate`}
            id={`${baseId}-tab-rate`}
            tabIndex={tab === "rate" ? 0 : -1}
            onClick={() => setTab("rate")}
            className={`${tabBtn} ${tab === "rate" ? tabActive : tabIdle}`}
          >
            <Etoile className="h-3.5 w-3.5 text-primary" aria-hidden />
            {tc("rateCta")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "reviews"}
            aria-controls={`${baseId}-reviews`}
            id={`${baseId}-tab-reviews`}
            tabIndex={tab === "reviews" ? 0 : -1}
            onClick={() => setTab("reviews")}
            className={`${tabBtn} ${tab === "reviews" ? tabActive : tabIdle}`}
          >
            <Bulle className="h-3.5 w-3.5" aria-hidden />
            {t("reviewsTab")}
            {reviewCount > 0 && (
              <span className="rounded bg-muted px-1.5 text-[11px] tabular-nums text-primary">
                {reviewCount}
              </span>
            )}
          </button>
        </div>

        <div className="mb-2 flex items-center gap-2 pr-1">
          {state ? (
            <>
              <span className="sr-only" id={`${baseId}-heading`}>
                {t("heading")}
              </span>
              {summary.count === 0 && state.reference ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/80 bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-100">
                  <span className="rounded bg-[#f5c518] px-1.5 py-0.2 text-[10px] font-black text-black">
                    {tc("imdbTag")}
                  </span>
                  <span>{`${state.reference.score10.toFixed(1)}/10`}</span>
                  <span className="text-slate-400">
                    ({tc("imdbVotes", { count: state.reference.votes.toLocaleString() })})
                  </span>
                </span>
              ) : (
                <RatingBadge average={summary.average} count={summary.count} />
              )}
            </>
          ) : loadErr ? (
            <span className="text-[12px] text-red-400">{loadErr}</span>
          ) : (
            <span
              className="h-5 w-20 animate-pulse motion-reduce:animate-none rounded bg-muted"
              aria-hidden
            />
          )}
        </div>
      </div>

      <div className="rounded-b-xl rounded-tr-xl border border-t-0 border-border bg-card p-4 sm:p-5">
        {/* ── Onglet Noter ── */}
        {tab === "rate" && (
          <div
            role="tabpanel"
            id={`${baseId}-rate`}
            aria-labelledby={`${baseId}-tab-rate`}
            className="space-y-4"
          >
            <p className="text-[13px] text-muted-foreground">
              {t("intro", { target: targetType })}
            </p>

            {!authReady ? (
              <div className="h-20 rounded-lg bg-muted" aria-hidden />
            ) : canRate ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[0.8125rem] font-semibold text-muted-foreground">
                    {t("yourRating")}
                  </span>
                  <Stars
                    value={draftScore}
                    size="lg"
                    interactive
                    hover={hover}
                    onHover={setHover}
                    onSelect={(n) => {
                      setDraftScore(n);
                      void submit(n, draftComment);
                    }}
                    label={t("yourRating")}
                  />
                  {(hover ?? draftScore) > 0 && (
                    <span
                      className={`text-[13px] font-bold tabular-nums ${
                        hover != null ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {hover ?? draftScore}/10
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`rating-comment-${id}`}
                    className="mb-1.5 block text-[0.8125rem] font-semibold text-muted-foreground"
                  >
                    {t.rich("commentLabel", { optional: optionalTag })}
                  </label>
                  <PlainField
                    id={`rating-comment-${id}`}
                    value={draftComment}
                    onChange={(v) => setDraftComment(v.slice(0, COMMENT_MAX))}
                    minRows={2}
                    maxRows={6}
                    maxLength={COMMENT_MAX}
                    placeholder={t("commentPlaceholder")}
                  />
                  <div className="mt-1 flex justify-end text-[11px] text-muted-foreground">
                    {state?.mine && (
                      <button
                        type="button"
                        // Seul contrôle de sa rangée : on lui donne les 44 px en hauteur
                        // plutôt qu'un `.cible-44`, dont le pseudo-élément déborderait
                        // sur le champ de commentaire juste au-dessus et lui volerait
                        // les clics. `disabled` restait sans effet visible pendant la
                        // suppression en cours.
                        className="inline-flex min-h-11 items-center px-1 transition-colors hover:text-red-400 disabled:opacity-40"
                        onClick={() => void remove(state.mine!.id, "full")}
                        disabled={deletingId === state.mine.id}
                      >
                        {t("removeMine")}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={saving || draftScore < 1}
                    onClick={() => void submit(draftScore, draftComment)}
                    className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-display text-[0.8125rem] font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-40"
                  >
                    {saving ? (
                      <>
                        <Chargement className="mr-2 h-3.5 w-3.5 animate-spin" />
                        {t("sending")}
                      </>
                    ) : state?.mine ? (
                      t("update")
                    ) : (
                      t("publish")
                    )}
                  </button>
                  {saveOk && <span className="text-[13px] text-emerald-400">{t("saved")}</span>}
                  {saveErr && <span className="text-[13px] text-red-400">{saveErr}</span>}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/10 px-4 py-3">
                <p className="text-[13px] text-foreground">
                  {t("signInPrompt", { target: targetType })}
                </p>
                <Link
                  href={`/signin?callbackURL=${encodeURIComponent(signinCallback)}`}
                  className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-primary px-5 font-display text-[0.8125rem] font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {t("signInCta")}
                </Link>
              </div>
            )}
          </div>
        )}

        {/* ── Onglet Avis ── */}
        {tab === "reviews" && (
          <div role="tabpanel" id={`${baseId}-reviews`} aria-labelledby={`${baseId}-tab-reviews`}>
            {!state ? (
              <div
                className="h-16 animate-pulse motion-reduce:animate-none rounded-lg bg-muted"
                aria-hidden
              />
            ) : comments.length > 0 ? (
              <ul className="space-y-3">
                {comments.map((c) => {
                  const canDelete = me?.isAdmin || (me?.authenticated && state.mine?.id === c.id);
                  return (
                    <li key={c.id} className="rounded-lg border border-border bg-muted/50 p-3.5">
                      <div className="mb-1.5 flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar src={c.author.avatar} size={28} />
                          <div className="min-w-0">
                            <p className="truncate font-display text-[13px] font-semibold text-foreground">
                              {c.author.username}
                            </p>
                            <div className="flex items-center gap-2">
                              <Stars value={c.score} size="sm" />
                              <span className="text-[11px] font-semibold tabular-nums text-foreground/80">
                                {c.score}/10
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                <TDate value={c.updatedAt} />
                              </span>
                            </div>
                          </div>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            title={me?.isAdmin ? t("deleteAdmin") : t("deleteMine")}
                            aria-label={me?.isAdmin ? t("deleteAdmin") : t("deleteMine")}
                            onClick={() => void remove(c.id, "full")}
                            disabled={deletingId === c.id}
                            // 28 px au dessin : `.cible-44` porte la zone tactile à
                            // 44 px sans grossir la corbeille ni décaler l'en-tête de
                            // l'avis. Même traitement que la croix de `/settings`.
                            className="cible-44 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-red-400 disabled:opacity-40"
                          >
                            {deletingId === c.id ? (
                              <Chargement className="h-4 w-4 animate-spin" />
                            ) : (
                              <Corbeille className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-foreground">
                        {c.comment}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : summary.count > 0 ? (
              <p className="py-4 text-center text-[13px] text-muted-foreground">
                {t.rich("noCommentsYet", { strong: strongTag })}
              </p>
            ) : (
              <p className="py-4 text-center text-[13px] text-muted-foreground">
                {t.rich("noReviews", {
                  tab: (chunks) => (
                    <button
                      type="button"
                      onClick={() => setTab("rate")}
                      className="cible-44 font-semibold text-primary hover:underline"
                    >
                      {chunks}
                    </button>
                  ),
                })}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** Résumé agrégé en lecture seule (ex. moyenne d'une saga = arcs). */
export function AggregateRatingBanner({
  average,
  count,
  className = "",
}: {
  average: number;
  count: number;
  className?: string;
}) {
  const t = useTranslations("communaute.ratings");
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted px-4 py-3 ${className}`}
    >
      <Stars value={average} size="md" label={t("average")} />
      <div>
        <p className="font-display text-lg font-bold tabular-nums leading-none text-foreground">
          {count > 0 ? average.toFixed(1) : "—"}
          <span className="text-sm font-normal text-muted-foreground"> / 10</span>
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {count > 0 ? t("arcsCount", { count }) : t("arcsNone")}
        </p>
      </div>
    </div>
  );
}
