"use client";
/* oxlint-disable react/set-state-in-effect -- reviewed: legacy patterns, behavior preserved */

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pagination } from "@/components/kit/Pagination";
import { CharacterCardGrid, CharacterPosterCard } from "@/components/wiki/CharacterPosterCard";
import {
  WikiFacet,
  WikiListLayout,
  WikiSearchField,
  WikiSegmented,
  normaliser as norm,
  type FacetOption,
} from "@/components/wiki/WikiListLayout";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { comparerRichesse, RICHESSE_MAX } from "@/lib/character-richesse";
import {
  CANONICAL_AFFILIATION_ORDER,
  CANONICAL_RACE_ORDER,
  CANON_STATUS_ORDER,
  resolveCharacterCanonStatus,
  resolveCharacterRaceBadge,
  type CharacterCanonStatus,
} from "@/lib/tierlist-filter";

// Grille personnages filtrable (client). Importe `@/lib/assets` (client-safe),
// JAMAIS db-universe/shenron (server-only → `postgres` fuiterait dans le bundle).
export type GridCharacter = {
  id: number;
  slug?: string;
  name: string;
  nameJa: string | null;
  race: string | null;
  raceBadge?: string;
  canonStatus?: CharacterCanonStatus;
  affiliations?: string[];
  image: string | null;
  /** Portrait XV2 — repli d'image quand `image` 404 (cf. WikiImg). */
  portraitXv2?: string | null;
  /**
   * Note de richesse mesurée (`@/lib/character-richesse`), calculée côté
   * serveur. Sert au tri par défaut ; absente, la grille retombe sur l'alpha.
   */
  richesse?: number;
  /** Indice de complétude réaliste (0–100 %) affiché en jauge sur la carte. */
  completudePct?: number;
};

const QUICK_FACTIONS = [
  "Guerriers Z",
  "Clan Saiyan",
  "Armée de Freezer",
  "Armée du Ruban Rouge",
  "Équipe Univers 7",
  "Patrouille Galactique",
  "Hiérarchie Divine & Anges",
  "Clan Majin & Babidi",
  "Royaume des Démons (Makai)",
] as const;

/**
 * Facettes de filtrage servies par `dbUniverse.characterFacets()` (server) :
 * options Techniques/Arcs + mappings perso→techniques/arcs (sparse) pour le
 * filtrage cumulatif client. Optionnel : la grille dégrade en filtre Race seul
 * si la DB n'a pas répondu.
 */
/**
 * Version d'un personnage rattachée à une saga, affichée comme une carte à
 * part entière — « Goku (Saga Namek) ».
 *
 * Ces 451 versions n'existaient que dans l'onglet « Au fil des sagas » d'une
 * fiche : pour les voir il fallait déjà savoir de qui l'on parle. Dans la
 * grille, elles deviennent parcourables et filtrables comme le reste, et
 * chacune peut porter sa propre illustration.
 */
export type GridVariant = {
  id: number;
  characterId: number;
  name: string;
  saga: string;
  sagaId: number;
  /** Illustration propre à la version ; `null` = celle du personnage. */
  image: string | null;
  characterImage: string | null;
  race: string | null;
  form: string | null;
};

export type CharacterFacets = {
  techniqueOptions: FacetOption[];
  arcOptions: FacetOption[];
  charTechniques: Record<string, string[]>;
  charArcs: Record<string, string[]>;
};

export function CharacterGrid({
  characters,
  nbVariants = 0,
  facets,
  access,
}: {
  characters: GridCharacter[];
  /**
   * Nombre de versions par saga existantes. Sert uniquement à savoir s'il faut
   * proposer la bascule — les versions elles-mêmes sont chargées à la demande
   * (`/api/wiki/variants`), parce qu'elles pesaient 110 Ko dans la charge de
   * chaque visiteur pour une vue que peu ouvrent.
   */
  nbVariants?: number;
  facets?: CharacterFacets;
  /** Instantané de la configuration de lancement, résolu côté serveur. */
  access?: AccessSnapshot | null;
}) {
  // « fiches » = une carte par personnage (défaut) ; « versions » = une carte
  // par couple personnage × saga. Le choix est dans l'URL (`?view=versions`, ancien `?vue=` encore lu)
  // pour qu'une liste de versions se partage.
  const t = useTranslations("wiki.characterGrid");
  const [vue, setVue] = useState<"fiches" | "versions">("fiches");
  const [tri, setTri] = useState<"richesse" | "alpha">("richesse");
  /**
   * État repris de l'URL (`?view=versions&p=3`), lu au PREMIER RENDU.
   *
   * Et non dans un effet, comme c'était le cas pour `?p` : React vide les
   * effets des ENFANTS avant ceux du parent, et `Pagination` synchronise l'URL
   * dès son montage — avec `page` encore à 1, elle SUPPRIMAIT `?p` avant que
   * cette grille ait pu le lire. Un lien partagé retombait donc toujours sur la
   * page 1, malgré l'effet écrit pour l'éviter.
   *
   * On ne lit ici qu'une valeur rangée dans une ref : le rendu, lui, reste
   * identique à celui du serveur, donc aucun écart d'hydratation.
   */
  const [initial] = useState<{
    vue: "fiches" | "versions";
    tri: "richesse" | "alpha";
    page: number;
  }>(() => {
    const params =
      typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
    const p = Number(params?.get("p"));
    return {
      vue: (params?.get("view") ?? params?.get("vue")) === "versions" ? "versions" : "fiches",
      tri: params?.get("sort") === "alpha" ? "alpha" : "richesse",
      page: Number.isFinite(p) && p > 1 ? Math.floor(p) : 1,
    };
  });
  // Chargées au premier passage en mode « Versions », puis gardées.
  const [variants, setVariants] = useState<GridVariant[]>([]);
  /**
   * État du chargement des versions, et NON deux booléens dérivés du contenu.
   *
   * La condition d'arrêt était « la liste n'est plus vide ». Or
   * `/api/wiki/variants` rattrape ses propres erreurs et répond `200` avec un
   * tableau VIDE (cf. la route) : sur une base indisponible, la liste restait
   * donc vide, le drapeau de chargement retombait à `false`, l'effet se
   * redéclenchait — et la page rappelait l'API en boucle, sans fin et sans
   * jamais rien afficher d'autre que « aucune version ne correspond ». Une
   * réponse vide légitime produisait exactement le même emballement.
   *
   * Avec un état explicite, la requête part une fois ; l'échec se dit et se
   * rejoue à la demande du lecteur.
   */
  const [etatVersions, setEtatVersions] = useState<"vierge" | "chargement" | "pret" | "erreur">(
    "vierge",
  );
  useEffect(() => {
    if (vue !== "versions" || etatVersions !== "vierge") return;
    setEtatVersions("chargement");
    fetch("/api/wiki/variants")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        setVariants(Array.isArray(d?.variants) ? d.variants : []);
        setEtatVersions("pret");
        return undefined;
      })
      .catch(() => setEtatVersions("erreur"));
  }, [vue, etatVersions]);
  useEffect(() => {
    if (initial.vue === "versions") setVue("versions");
    if (initial.tri === "alpha") setTri("alpha");
  }, [initial.vue, initial.tri]);
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("vue");
    if (vue === "versions") url.searchParams.set("view", "versions");
    else url.searchParams.delete("view");
    if (tri === "alpha") url.searchParams.set("sort", "alpha");
    else url.searchParams.delete("sort");
    window.history.replaceState(null, "", url.toString());
  }, [vue, tri]);

  const [query, setQuery] = useState("");
  const [races, setRaces] = useState<string[]>([]);
  const [canonFilters, setCanonFilters] = useState<string[]>([]);
  const [affiliations, setAffiliations] = useState<string[]>([]);
  const [techniques, setTechniques] = useState<string[]>([]);
  const [arcs, setArcs] = useState<string[]>([]);
  const [onlyWithImage, setOnlyWithImage] = useState(false);

  const techniqueOptions = facets?.techniqueOptions ?? [];
  const arcOptions = facets?.arcOptions ?? [];
  // `?? {}` fabriquait un objet NEUF à chaque rendu quand la base n'avait pas
  // répondu : les deux `useMemo` de filtrage le voyaient changer d'identité et
  // re-filtraient les 1 307 fiches à chaque frappe de touche, à chaque bascule,
  // à chaque changement de page. Le repli est mémoïsé pour rester stable.
  const vide = useMemo<Record<string, string[]>>(() => ({}), []);
  const charTechniques = facets?.charTechniques ?? vide;
  const charArcs = facets?.charArcs ?? vide;

  // Facettes races canoniques dédoublonnées (14 familles propres + déduction canonique).
  const raceOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of characters) {
      const canonical = c.raceBadge ?? resolveCharacterRaceBadge(c.race, c.name);
      if (!canonical || canonical === "Non établie") continue;
      counts.set(canonical, (counts.get(canonical) ?? 0) + 1);
    }
    return [...counts.entries()]
      .toSorted((a, b) => {
        const ia = CANONICAL_RACE_ORDER.indexOf(a[0] as (typeof CANONICAL_RACE_ORDER)[number]);
        const ib = CANONICAL_RACE_ORDER.indexOf(b[0] as (typeof CANONICAL_RACE_ORDER)[number]);
        if (ia !== -1 && ib !== -1) return ia - ib;
        return b[1] - a[1] || a[0].localeCompare(b[0], "fr");
      })
      .map(([value, count]) => ({ value, label: value, count }));
  }, [characters]);

  // Facettes statut canonique selon la doctrine DBFR.
  const canonOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of characters) {
      const status = c.canonStatus ?? resolveCharacterCanonStatus({ name: c.name });
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
    return CANON_STATUS_ORDER.filter((s) => (counts.get(s) ?? 0) > 0).map((value) => ({
      value,
      label: value,
      count: counts.get(value) ?? 0,
    }));
  }, [characters]);

  // Facettes affiliations canoniques (multi-affiliations par personnage).
  const affiliationOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of characters) {
      for (const a of c.affiliations ?? []) {
        counts.set(a, (counts.get(a) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .toSorted((a, b) => {
        const ia = CANONICAL_AFFILIATION_ORDER.indexOf(
          a[0] as (typeof CANONICAL_AFFILIATION_ORDER)[number],
        );
        const ib = CANONICAL_AFFILIATION_ORDER.indexOf(
          b[0] as (typeof CANONICAL_AFFILIATION_ORDER)[number],
        );
        if (ia !== -1 && ib !== -1) return ia - ib;
        return b[1] - a[1] || a[0].localeCompare(b[0], "fr");
      })
      .map(([value, count]) => ({ value, label: value, count }));
  }, [characters]);

  const charAffiliationsById = useMemo(
    () => new Map(characters.map((c) => [c.id, c.affiliations ?? []])),
    [characters],
  );

  const charCanonById = useMemo(
    () =>
      new Map(
        characters.map((c) => [
          c.id,
          c.canonStatus ?? resolveCharacterCanonStatus({ name: c.name }),
        ]),
      ),
    [characters],
  );

  // Filtrage CUMULATIF : ET entre catégories (race ET canon ET affiliation ET technique ET arc ET
  // recherche), OU à l'intérieur d'une catégorie.
  const filtered = useMemo(() => {
    const q = norm(query);
    const raceSet = races.length ? new Set(races) : null;
    const canonSet = canonFilters.length ? new Set(canonFilters) : null;
    const affSet = affiliations.length ? new Set(affiliations) : null;
    const techSet = techniques.length ? new Set(techniques) : null;
    const arcSet = arcs.length ? new Set(arcs) : null;
    return characters.filter((c) => {
      if (onlyWithImage && !c.image && !c.portraitXv2) return false;
      if (raceSet) {
        const canonicalRace = c.raceBadge ?? resolveCharacterRaceBadge(c.race, c.name);
        if (!raceSet.has(canonicalRace)) return false;
      }
      if (canonSet) {
        const status = c.canonStatus ?? resolveCharacterCanonStatus({ name: c.name });
        if (!canonSet.has(status)) return false;
      }
      if (affSet) {
        const ca = c.affiliations ?? [];
        if (!ca.some((a) => affSet.has(a))) return false;
      }
      if (techSet) {
        const ct = charTechniques[String(c.id)];
        if (!ct || !ct.some((tech) => techSet.has(tech))) return false;
      }
      if (arcSet) {
        const ca = charArcs[String(c.id)];
        if (!ca || !ca.some((a) => arcSet.has(a))) return false;
      }
      if (!q) return true;
      return (
        norm(c.name).includes(q) ||
        (c.nameJa ? c.nameJa.includes(query.trim()) : false) ||
        (c.affiliations?.some((a) => norm(a).includes(q)) ?? false)
      );
    });
  }, [
    characters,
    query,
    races,
    canonFilters,
    affiliations,
    techniques,
    arcs,
    onlyWithImage,
    charTechniques,
    charArcs,
  ]);

  /**
   * Versions filtrées — mêmes règles que les fiches, appliquées au personnage
   * PARENT (race, affiliations, techniques, arcs lui appartiennent), plus la saga
   * dans la recherche.
   */
  const versionsFiltrees = useMemo(() => {
    if (vue !== "versions") return [];
    const q = norm(query);
    const raceSet = races.length ? new Set(races) : null;
    const canonSet = canonFilters.length ? new Set(canonFilters) : null;
    const affSet = affiliations.length ? new Set(affiliations) : null;
    const techSet = techniques.length ? new Set(techniques) : null;
    const arcSet = arcs.length ? new Set(arcs) : null;
    return variants.filter((v) => {
      if (onlyWithImage && !v.image && !v.characterImage) return false;
      if (raceSet) {
        const canonicalRace = resolveCharacterRaceBadge(v.race, v.name);
        if (!raceSet.has(canonicalRace)) return false;
      }
      if (canonSet) {
        const status =
          charCanonById.get(v.characterId) ?? resolveCharacterCanonStatus({ name: v.name });
        if (!canonSet.has(status)) return false;
      }
      if (affSet) {
        const ca = charAffiliationsById.get(v.characterId) ?? [];
        if (!ca.some((a) => affSet.has(a))) return false;
      }
      if (techSet) {
        const ct = charTechniques[String(v.characterId)];
        if (!ct || !ct.some((tech) => techSet.has(tech))) return false;
      }
      if (arcSet) {
        const ca = charArcs[String(v.characterId)];
        if (!ca || !ca.some((a) => arcSet.has(a))) return false;
      }
      if (!q) return true;
      return norm(v.name).includes(q) || norm(v.saga).includes(q);
    });
  }, [
    variants,
    vue,
    query,
    races,
    canonFilters,
    affiliations,
    techniques,
    arcs,
    onlyWithImage,
    charCanonById,
    charAffiliationsById,
    charTechniques,
    charArcs,
  ]);

  /** Fiches filtrées PUIS classées. */
  const fichesTriees = useMemo(
    () =>
      tri === "alpha"
        ? [...filtered].toSorted((a, b) => a.name.localeCompare(b.name, "fr"))
        : [...filtered].toSorted(comparerRichesse),
    [filtered, tri],
  );

  /**
   * Versions classées par la richesse de leur personnage PARENT, puis par saga.
   * Une version ne porte pas de note propre : elle n'a ni article ni rubriques,
   * seulement ce qui change d'une saga à l'autre. La classer par son parent
   * remonte les versions de Goku avant celles d'un figurant, ce qui est bien la
   * question posée.
   */
  const versionsTriees = useMemo(() => {
    if (vue !== "versions") return versionsFiltrees;
    const note = new Map(characters.map((c) => [c.id, c.richesse ?? 0]));
    return [...versionsFiltrees].toSorted((a, b) => {
      if (tri === "alpha") return a.name.localeCompare(b.name, "fr");
      const d = (note.get(b.characterId) ?? 0) - (note.get(a.characterId) ?? 0);
      return d !== 0 ? d : a.name.localeCompare(b.name, "fr");
    });
  }, [versionsFiltrees, characters, tri, vue]);

  /** Liste réellement paginée et rendue, selon la vue choisie. */
  const liste = vue === "versions" ? versionsTriees : fichesTriees;

  // Pagination bornée : 48 cartes à l'écran (multiple élégant de 2, 3, 4, 6, 8 pour
  // remplir parfaitement toutes les grilles sans saut de ligne incomplet).
  const PAGE = 48;
  const [page, setPage] = useState(1);
  // Page reprise de l'URL (cf. `initial`), appliquée une fois montée.
  useEffect(() => {
    const p = initial.page;
    if (p > 1) setPage(p);
  }, [initial.page]);
  /**
   * Tout changement de filtre ramène à la première page : rester en page 7
   * d'une liste qui vient d'en perdre 6 affiche un vide inexplicable.
   *
   * Deux précautions, pour ne pas défaire la restauration de `?p` :
   *  - on compare les filtres au lieu de se fier au déclenchement de l'effet,
   *    qui s'exécute aussi au montage (et deux fois en mode strict) ;
   *  - tant que `vue` n'a pas rejoint la valeur lue dans l'URL, on est encore
   *    dans la mise en place de l'état initial, pas devant un choix du lecteur
   *    — sans quoi `?view=versions&p=3` perdait sa page au montage.
   */
  const filtresPrecedents = useRef<string | null>(null);
  const restauration = useRef(initial.page > 1);
  useEffect(() => {
    const cle = JSON.stringify([
      query,
      races,
      canonFilters,
      affiliations,
      techniques,
      arcs,
      onlyWithImage,
      vue,
      tri,
    ]);
    if (filtresPrecedents.current === cle) return;
    const premier = filtresPrecedents.current === null;
    filtresPrecedents.current = cle;
    if (restauration.current) {
      if (vue === initial.vue) restauration.current = false;
      return;
    }
    if (!premier) setPage(1);
  }, [
    query,
    races,
    canonFilters,
    affiliations,
    techniques,
    arcs,
    onlyWithImage,
    vue,
    tri,
    initial.vue,
  ]);
  const pages = Math.max(1, Math.ceil(liste.length / PAGE));
  const pageSure = Math.min(page, pages);
  const visible = useMemo(
    () => fichesTriees.slice((pageSure - 1) * PAGE, pageSure * PAGE),
    [fichesTriees, pageSure],
  );
  const versionsVisibles = useMemo(
    () => versionsTriees.slice((pageSure - 1) * PAGE, pageSure * PAGE),
    [versionsTriees, pageSure],
  );

  const activeCount =
    races.length +
    canonFilters.length +
    affiliations.length +
    techniques.length +
    arcs.length +
    (onlyWithImage ? 1 : 0);
  const resetFilters = () => {
    setRaces([]);
    setCanonFilters([]);
    setAffiliations([]);
    setTechniques([]);
    setArcs([]);
    setOnlyWithImage(false);
  };
  const quickFactionsAvailable = useMemo(
    () => QUICK_FACTIONS.filter((f) => affiliationOptions.some((o) => o.value === f)),
    [affiliationOptions],
  );
  const unite = vue === "versions" ? t("unitVersions") : t("unitCharacters");

  return (
    <WikiListLayout
      search={
        <WikiSearchField
          value={query}
          onChange={setQuery}
          label={t("searchLabel")}
          placeholder={vue === "versions" ? t("searchPlaceholderVersions") : t("searchPlaceholder")}
        />
      }
      filters={
        <>
          <WikiFacet
            title={t("facetCanon")}
            options={canonOptions}
            selected={canonFilters}
            onChange={setCanonFilters}
          />
          <WikiFacet
            title={t("facetRace")}
            options={raceOptions}
            selected={races}
            onChange={setRaces}
          />
          {affiliationOptions.length > 0 && (
            <WikiFacet
              title={t("facetAffiliations")}
              options={affiliationOptions}
              selected={affiliations}
              onChange={setAffiliations}
            />
          )}
          <WikiFacet
            title={t("facetTechniques")}
            options={techniqueOptions}
            selected={techniques}
            onChange={setTechniques}
          />
          <WikiFacet
            title={t("facetArcs")}
            options={arcOptions}
            selected={arcs}
            onChange={setArcs}
          />
        </>
      }
      activeCount={activeCount}
      onReset={resetFilters}
      tools={
        <>
          {/* Deux ordres seulement : « ce que le wiki connaît le mieux » et « je
					    cherche un nom précis ». Trier par race ou par ki ferait doublon
					    avec les filtres, qui répondent déjà mieux. */}
          <WikiSegmented
            label={t("sortLabel")}
            value={tri}
            onChange={setTri}
            options={[
              ["richesse", t("sortRichness")],
              ["alpha", t("sortAlpha")],
            ]}
          />
          {nbVariants > 0 && (
            <WikiSegmented
              label={t("viewLabel")}
              value={vue}
              onChange={setVue}
              options={[
                ["fiches", t("viewCards")],
                ["versions", t("viewVersions")],
              ]}
            />
          )}
        </>
      }
      resultCount={vue === "versions" ? versionsFiltrees.length : filtered.length}
      resultLabel={
        vue === "versions"
          ? t("resultVersions", { shown: versionsFiltrees.length, total: nbVariants })
          : t("resultCharacters", { shown: filtered.length, total: characters.length })
      }
    >
      {/* Barre d'accès rapide par grandes factions + filtre illustrés */}
      {quickFactionsAvailable.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAffiliations([])}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              affiliations.length === 0
                ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                : "border-white/12 text-white/65 hover:border-white/35 hover:text-white"
            }`}
          >
            {t("quickAll")}
          </button>
          {quickFactionsAvailable.map((faction) => {
            const active = affiliations.includes(faction);
            return (
              <button
                key={faction}
                type="button"
                onClick={() =>
                  setAffiliations((prev) =>
                    prev.includes(faction) ? prev.filter((x) => x !== faction) : [...prev, faction],
                  )
                }
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-emerald-400 bg-emerald-400/15 text-emerald-200"
                    : "border-white/12 text-white/65 hover:border-white/35 hover:text-white"
                }`}
              >
                {faction}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setOnlyWithImage((v) => !v)}
            aria-pressed={onlyWithImage}
            className={`ml-auto rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              onlyWithImage
                ? "border-sky-400/60 bg-sky-400/15 text-sky-300"
                : "border-white/12 text-white/55 hover:border-white/35 hover:text-white"
            }`}
          >
            {t("onlyWithImage")}
          </button>
        </div>
      )}

      {vue === "versions" && (etatVersions === "vierge" || etatVersions === "chargement") ? (
        <p className="py-20 text-center text-sm text-white/55">{t("loadingVersions")}</p>
      ) : vue === "versions" && etatVersions === "erreur" ? (
        // Un échec réseau ne doit pas se déguiser en « aucun résultat » : le
        // lecteur croirait la rubrique vide et n'aurait aucun moyen de réessayer.
        <div className="py-20 text-center">
          <p className="text-sm text-white/60">{t("versionsError")}</p>
          <button
            type="button"
            onClick={() => setEtatVersions("vierge")}
            className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-dbz-orange/60 bg-dbz-orange/10 px-5 font-display text-[13px] font-semibold text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
          >
            {t("retry")}
          </button>
        </div>
      ) : liste.length === 0 ? (
        <p className="py-20 text-center text-white/60">
          {vue === "versions"
            ? query
              ? t("emptyVersionsQuery", { query })
              : t("emptyVersionsFilters")
            : query
              ? t("emptyCharactersQuery", { query })
              : t("emptyCharactersFilters")}
        </p>
      ) : vue === "versions" ? (
        <CharacterCardGrid dense>
          {versionsVisibles.map((v, index) => (
            <CharacterPosterCard
              key={v.id}
              // La version renvoie vers la fiche du personnage, à l'ancre de sa
              // saga : c'est là que vivent son résumé, ses faits marquants et
              // ses preuves. Une page par version dupliquerait la fiche pour
              // n'en changer que quelques champs.
              href={`/wiki/characters/${v.characterId}#saga-${v.sagaId}`}
              name={v.name}
              raceBadge={resolveCharacterRaceBadge(v.race, v.name)}
              subtitle={v.saga}
              meta={v.form}
              image={v.image ?? v.characterImage}
              width="full"
              loading={index < 12 ? "eager" : "lazy"}
              access={access}
            />
          ))}
        </CharacterCardGrid>
      ) : (
        <CharacterCardGrid dense>
          {visible.map((c, index) => {
            const badge = c.raceBadge ?? resolveCharacterRaceBadge(c.race, c.name);
            const cardSubtitle =
              c.affiliations?.[0] ??
              (c.race && c.race.trim().toLowerCase() !== badge.toLowerCase() ? c.race : undefined);
            return (
              <CharacterPosterCard
                key={c.id}
                href={`/wiki/characters/${c.slug ?? c.id}`}
                name={c.name}
                nameJa={c.nameJa}
                subtitle={cardSubtitle}
                raceBadge={badge}
                image={c.image}
                fallback={c.portraitXv2}
                width="full"
                loading={index < 12 ? "eager" : "lazy"}
                access={access}
                richnessPct={
                  typeof c.completudePct === "number"
                    ? c.completudePct
                    : typeof c.richesse === "number" && c.richesse > 0
                      ? Math.min(100, Math.round((c.richesse / RICHESSE_MAX) * 100))
                      : undefined
                }
                // Morph d'élément partagé : la vignette et l'image de la fiche
                // partagent `character-img-${id}`, la grille « se déplie » au clic.
                morphId={c.id}
              />
            );
          })}
        </CharacterCardGrid>
      )}

      <Pagination
        page={pageSure}
        parPage={PAGE}
        total={liste.length}
        onPageChange={setPage}
        unite={unite}
        className="pt-6"
      />
    </WikiListLayout>
  );
}
