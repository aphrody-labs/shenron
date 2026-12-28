// SPDX-License-Identifier: Apache-2.0

/**
 * Registre de LANCEMENT du wiki (client-safe — aucun import server-only).
 *
 * Chaque catégorie mappe vers ses **préfixes d'URL** (index + routes détail) qui
 * doivent être ouverts ENSEMBLE quand on la publie. Le gating (`proxy.ts`), la nav
 * (`SiteNav`) et le teaser (`/coming-soon`) résolvent tous « catégorie ouverte ? »
 * via ce registre + l'ensemble des clés ouvertes (DB, `wiki-launch-config.ts`).
 *
 * `alwaysOpen` = catégories déjà publiques en bêta (episodes/films/manga/chrono) :
 * elles ne peuvent pas être refermées depuis l'admin (garde-fou).
 */
/**
 * Qui a le droit de voir une entrée :
 *   public  → tout le monde, y compris les moteurs de recherche
 *   members → visiteurs connectés (compte Discord lié)
 *   roles   → connectés portant AU MOINS UN des `roleIds` sur le serveur Discord
 *   admin   → staff du site uniquement (équivaut à « fermé »)
 */
export type AccessMode = "public" | "members" | "roles" | "admin";

export interface AccessRule {
  mode: AccessMode;
  /** Rôles Discord autorisés — signifiant uniquement quand `mode === "roles"`. */
  roleIds: string[];
}

/**
 * Place d'une rubrique dans la navigation :
 *
 *  - `wiki`       → **l'encyclopédie claire** (personnages, transformations, techniques, races, sagas, arcs).
 *  - `oeuvres`    → **les médias & diffusion** (épisodes, films, streaming, chronologie).
 *  - `archives`   → **livres & sources** (manga, databooks/Daizenshuu, doctrine, guides).
 *  - `communaute` → **communauté & loisirs** (actualités, mini-jeux, boutique, classements, tierlists).
 *  - `univers`    → alias rétro-compatible vers `wiki`.
 */
export type NavGroup = "wiki" | "oeuvres" | "archives" | "communaute" | "univers";

/**
 * One entry of the access registry. Ids and routing only: its name and blurb are catalogue keys
 * (`launchEntries.<key>.label` / `.blurb` in `apps/site/messages/{fr,en,ja}.json`), read in the
 * reader's language by the site.
 */
export interface LaunchCategory {
  key: string;
  /** Lien de nav principal (null = pas d'entrée navbar propre). */
  href: string | null;
  /** Préfixes d'URL à ouvrir ensemble (index + détail). Match par préfixe. */
  prefixes: string[];
  /** Toujours ouverte (bêta) — non refermable depuis l'admin. */
  alwaysOpen?: boolean;
  /** `wiki` = catégorie de l'encyclopédie ; `site` = section hors wiki. */
  scope?: "wiki" | "site";
  /** Accès appliqué tant que rien n'est enregistré en base. */
  defaultMode?: AccessMode;
  /** Famille de navigation (méga-menu). Absent = pas proposé dans le menu. */
  group?: NavGroup;
}

export const LAUNCH_CATEGORIES: LaunchCategory[] = [
  // ── Déjà ouvertes en bêta (verrouillées ON) ──────────────────────────────
  {
    key: "episodes",
    href: "https://dbmedia.fun",
    // The GIF library exposes derivatives of the same published episodes.
    prefixes: ["/wiki/episodes", "/wiki/gifs", "/tv"],
    alwaysOpen: true,
    group: "oeuvres",
  },
  {
    key: "movies",
    href: "https://dbmedia.fun/movies",
    prefixes: ["/wiki/movies", "/tv/movies"],
    alwaysOpen: true,
    group: "oeuvres",
  },
  {
    key: "timeline",
    href: "https://dbmedia.fun/timeline",
    prefixes: ["/wiki/timeline", "/tv/timeline"],
    alwaysOpen: true,
    group: "oeuvres",
  },
  {
    key: "manga",
    href: "https://dbmedia.fun/manga",
    prefixes: ["/wiki/manga", "/manga"],
    alwaysOpen: true,
    group: "archives",
  },
  {
    key: "cards",
    href: "/wiki/cards",
    prefixes: ["/wiki/cards"],
    scope: "site",
    defaultMode: "public",
    group: "archives",
  },
  // ── Fermées par défaut, ouvrables une par une depuis /admin/launch ─────────
  //
  // Chaque rubrique garde son ANCIEN préfixe `/wiki/dragon-ball/…` en second :
  // les fiches ont été rapatriées sous le segment de leur index (`/wiki/characters/12`
  // et non `/wiki/dragon-ball/character/12`), et le 308 de `next.config` récupère
  // les URL déjà indexées. Sans le préfixe historique ici, une vieille URL d'une
  // rubrique fermée qui atteindrait le proxy traverserait le gating. Les anciens
  // segments français (`/wiki/personnages`…) n'ont pas besoin d'y figurer : le proxy
  // les renvoie en 308 (`lib/legacy-routes.ts`) avant de consulter ce registre.
  {
    // Compatibilité uniquement : la rubrique n'est plus proposée dans la
    // navigation, mais ses anciennes URLs doivent atteindre la redirection
    // `/wiki/locations` au lieu d'être bloquées par le proxy.
    key: "planets",
    href: null,
    prefixes: ["/wiki/cosmologie", "/wiki/planetes", "/wiki/dragon-ball/planet"],
    alwaysOpen: true,
  },
  {
    key: "characters",
    href: "/wiki/characters",
    prefixes: ["/wiki/characters", "/wiki/dragon-ball/character", "/wiki/dragons"],
    group: "wiki",
  },
  {
    key: "races",
    href: "/wiki/races",
    prefixes: ["/wiki/races"],
    group: "wiki",
  },
  {
    key: "transformations",
    href: "/wiki/transformations",
    prefixes: ["/wiki/transformations"],
    group: "wiki",
  },
  {
    key: "techniques",
    href: "/wiki/techniques",
    prefixes: ["/wiki/techniques", "/wiki/dragon-ball/techniques"],
    group: "wiki",
  },
  {
    key: "sagas",
    href: "/wiki/sagas",
    prefixes: ["/wiki/sagas", "/wiki/arcs", "/wiki/events"],
    group: "wiki",
  },
  {
    key: "games",
    href: "/wiki/games",
    prefixes: ["/wiki/games", "/wiki/dragon-ball/games"],
    group: "oeuvres",
  },
  {
    key: "databooks",
    href: "https://dbmedia.fun/databooks",
    prefixes: ["/wiki/databooks", "/databooks"],
    group: "archives",
  },
  // L'espace Bibliothèque (`lib/library.ts`) : manga et databooks ci-dessus, puis
  // l'atelier (avancement public, outils staff gardés par le proxy) et l'éditeur Shenron Studio.
  {
    key: "workshop",
    href: "/workshop",
    prefixes: ["/workshop"],
    alwaysOpen: true,
    scope: "site",
    defaultMode: "public",
    group: "archives",
  },
  {
    key: "studio",
    href: "/studio",
    prefixes: ["/studio"],
    alwaysOpen: true,
    scope: "site",
    defaultMode: "public",
    group: "archives",
  },
  {
    key: "power-levels",
    href: "/wiki/power-levels",
    prefixes: ["/wiki/power-levels"],
    group: "wiki",
  },
  {
    key: "items",
    href: "/wiki/items",
    prefixes: ["/wiki/items"],
    group: "wiki",
  },
  {
    key: "locations",
    href: "/wiki/locations",
    prefixes: ["/wiki/locations"],
    group: "wiki",
  },
  {
    key: "music",
    href: "https://dbmedia.fun/music",
    prefixes: ["/wiki/music", "/music"],
    group: "oeuvres",
  },
  // Outils communautaires (43 dépôts GitHub : modding, shaders, API).
  {
    key: "tools",
    href: "/wiki/tools",
    prefixes: ["/wiki/tools"],
    alwaysOpen: true,
    group: "communaute",
  },
  {
    key: "corrections",
    href: null,
    prefixes: ["/wiki/corrections"],
    alwaysOpen: true,
    defaultMode: "public",
  },
  {
    // Le flux public des révisions du wiki a été retiré le 2026-09-12 : il
    // racontait la fabrication du site. L'entrée du registre reste, sans `href`
    // ni `group` — donc absente de la nav, du pied de page et du plan du site —
    // uniquement pour que `/wiki/modifications` (qui redirige) et `/news/feed`
    // (le fil public) continuent d'être traités comme publics par le gating.
    key: "feed",
    href: null,
    prefixes: ["/wiki/modifications", "/news/feed"],
    alwaysOpen: true,
    defaultMode: "public",
  },
  {
    key: "contribute",
    href: "/wiki/contribute",
    prefixes: ["/wiki/contribute"],
    alwaysOpen: true,
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "toriyama-archives",
    href: "/wiki/canon",
    prefixes: [
      "/wiki/canon",
      "/wiki/guide-officiel-power-scaling-sentoryoku-kiri",
      "/wiki/structure-du-macrocosme-univers-7",
      "/wiki/hierarchie-divine-dragon-ball",
      "/wiki/chronologie-canonique-univers-7",
      "/wiki/histoire-et-physiologie-des-saiyans",
      "/wiki/mecanique-du-ki-et-du-combat",
      "/wiki/guide-reference-databooks-officiels",
      "/wiki/akira-toriyama-tankobon-introductions",
      "/wiki/doctrine-artistique-akira-toriyama",
      "/wiki/archives-akira-toriyama",
    ],
    alwaysOpen: true,
    defaultMode: "public",
    group: "archives",
  },
  {
    key: "interviews",
    href: "/wiki/interviews",
    prefixes: ["/wiki/interviews", "/wiki/manga/interviews"],
    alwaysOpen: true,
    defaultMode: "public",
    group: "archives",
  },
  {
    // Les paroles de l'auteur avaient trois domiciles (corpus canon, interviews
    // du catalogue, introductions de tomes) et aucune page à elles. Elles en ont
    // une seule désormais, déclarée ici pour apparaître d'un coup dans la nav, le
    // pied de page, le menu mobile, le plan du site et le sitemap.
    key: "toriyama-words",
    href: "/wiki/toriyama",
    prefixes: ["/wiki/toriyama"],
    alwaysOpen: true,
    defaultMode: "public",
    group: "archives",
  },
  {
    key: "staff",
    href: "/wiki/staff",
    prefixes: ["/wiki/staff", "/wiki/contributors"],
    alwaysOpen: true,
    defaultMode: "public",
    group: "archives",
  },
];

/**
 * Sections du site HORS wiki, soumises au même contrôle d'accès (public /
 * connectés / rôles Discord / staff) et au même classement.
 */
export const SITE_SECTIONS: LaunchCategory[] = [
  {
    key: "tierlists",
    href: "/tierlists",
    prefixes: ["/tierlists"],
    alwaysOpen: true,
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "rankings",
    href: "/rankings",
    prefixes: ["/rankings", "/leaderboard"],
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "shop",
    href: "/shop",
    prefixes: ["/shop"],
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "games-hub",
    href: "/games",
    prefixes: ["/games"],
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "card-warriors",
    href: "/card-warriors",
    prefixes: ["/card-warriors"],
    alwaysOpen: true,
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "news",
    href: "/news",
    prefixes: ["/news", "/actualites"],
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "faq",
    href: "/faq",
    prefixes: ["/faq"],
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "pws",
    href: "/pws",
    prefixes: ["/pws"],
    alwaysOpen: true,
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "vip",
    href: "/vip",
    prefixes: ["/vip"],
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  {
    key: "donations",
    href: "/donations",
    prefixes: ["/donations"],
    scope: "site",
    defaultMode: "public",
    group: "communaute",
  },
  // (Ancienne section « Articles communautaires » sur /post : supprimée avec la
  // route. Les articles vivent sous /actualites, déjà couvert par l'entrée
  // ci-dessus, et /post/:slug est redirigé en 308 au niveau du routing — donc
  // avant même que ce registre soit consulté.)
  {
    key: "assistant",
    href: "/ask",
    prefixes: ["/ask"],
    scope: "site",
    defaultMode: "public",
  },
  {
    key: "canvas",
    href: "/canvas",
    prefixes: ["/canvas"],
    scope: "site",
    defaultMode: "public",
  },
  {
    // Sans entrée ici, `/wiki/random` retomberait sur le défaut « sous /wiki,
    // fermé » du proxy et redirigerait vers /coming-soon. La route ne fait
    // elle-même que rediriger vers une rubrique OUVERTE (elle relit ce même
    // registre) : l'ouvrir n'expose donc rien de fermé.
    key: "random",
    href: "/wiki/random",
    prefixes: ["/wiki/random"],
    scope: "site",
    defaultMode: "public",
  },
  {
    // La recherche n'avait AUCUNE entrée au registre : `/wiki/search` retombait
    // donc sur le défaut « sous /wiki, fermé » et redirigeait tout anonyme vers
    // /coming-soon — alors que `SiteJsonLd` annonce à Google une sitelinks
    // searchbox pointant précisément cette URL, et que la palette ⌘K s'appuie
    // dessus. La page est `noindex, follow` : elle n'ajoute pas de contenu
    // mince à l'index, elle sert la découverte.
    key: "search",
    href: "/wiki/search",
    prefixes: ["/wiki/search"],
    scope: "site",
    defaultMode: "public",
  },
  {
    key: "stats",
    href: "/stats",
    prefixes: ["/stats"],
    scope: "site",
    defaultMode: "public",
  },
  {
    key: "personas",
    href: "/personas",
    prefixes: ["/personas"],
    scope: "site",
    defaultMode: "public",
  },
  {
    key: "commands",
    href: "/commands",
    prefixes: ["/commands"],
    scope: "site",
    defaultMode: "public",
  },
  {
    key: "profile",
    href: "/profile",
    prefixes: ["/profile"],
    scope: "site",
    defaultMode: "public",
  },
];

/** Registre complet : catégories wiki + sections du site. */
export const ALL_ENTRIES: LaunchCategory[] = [...LAUNCH_CATEGORIES, ...SITE_SECTIONS];

const BY_KEY = new Map(ALL_ENTRIES.map((e) => [e.key, e]));

/**
 * Anciennes clés (françaises) du registre → clé actuelle. La configuration d'accès
 * enregistrée en base (`WikiLaunch.data` : `openKeys`, `order`, `access`) est indexée
 * par ces clés : `wiki-launch-config.ts` les lit en repli, pour qu'aucune rubrique ne
 * change d'état d'ouverture au passage à l'anglais. La prochaine sauvegarde depuis
 * /admin/launch réécrit la configuration avec les clés actuelles.
 */
export const LEGACY_ENTRY_KEYS: Readonly<Record<string, string>> = {
  films: "movies",
  chronologie: "timeline",
  planetes: "planets",
  personnages: "characters",
  jeux: "games",
  koharu: "studio",
  atelier: "workshop",
  puissances: "power-levels",
  objets: "items",
  lieux: "locations",
  events: "sagas",
  evenements: "sagas",
  musiques: "music",
  corriger: "corrections",
  modifications: "feed",
  contribuer: "contribute",
  "toriyama-paroles": "toriyama-words",
  classements: "rankings",
  boutique: "shop",
  "jeux-hub": "games-hub",
  hasard: "random",
  recherche: "search",
  commandes: "commands",
  profil: "profile",
};

/** Clé actuelle d'une clé lue en base (ancienne clé française comprise). */
export function currentEntryKey(key: string): string {
  return BY_KEY.has(key) ? key : (LEGACY_ENTRY_KEYS[key] ?? key);
}

/** Entrée du registre pour une clé (ancienne clé française comprise ; undefined si obsolète). */
export function entryByKey(key: string): LaunchCategory | undefined {
  return BY_KEY.get(key) ?? BY_KEY.get(LEGACY_ENTRY_KEYS[key] ?? "");
}

const OWNED_LAUNCH_HOSTS = new Set([
  "dragonballfr.com",
  "www.dragonballfr.com",
  "dbmedia.fun",
  "www.dbmedia.fun",
  "tv.dbmedia.fun",
  "tv.dragonballfr.com",
]);

const MEDIA_LAUNCH_HOSTS = new Set([
  "dbmedia.fun",
  "www.dbmedia.fun",
  "tv.dbmedia.fun",
  "tv.dragonballfr.com",
]);

function stripQueryAndHash(pathname: string): string {
  const cut = pathname.search(/[?#]/);
  return cut === -1 ? pathname : pathname.slice(0, cut);
}

/**
 * Normalize either a relative path or an absolute owned URL (`dragonballfr.com`,
 * `dbmedia.fun`, legacy `tv.dragonballfr.com`) into a prefix-matchable path.
 */
function normalizeLaunchPath(pathname: string): string {
  const trimmed = pathname.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const host = url.hostname.toLowerCase();
      if (OWNED_LAUNCH_HOSTS.has(host)) {
        const path = url.pathname.replace(/\/+$/, "") || "/";
        if (MEDIA_LAUNCH_HOSTS.has(host)) {
          if (
            path === "/" ||
            path === "/series" ||
            path.startsWith("/series/") ||
            path === "/watch" ||
            path.startsWith("/watch/")
          ) {
            return "/tv";
          }
          if (path === "/episodes" || path.startsWith("/episodes/")) {
            return `/wiki${path}`;
          }
          if (
            path === "/movies" ||
            path.startsWith("/movies/") ||
            path === "/timeline" ||
            path.startsWith("/timeline/")
          ) {
            return `/tv${path}`;
          }
        }
        return path;
      }
    } catch {
      // Fall through to raw path stripping.
    }
  }
  const clean = stripQueryAndHash(trimmed);
  return clean.length > 1 ? clean.replace(/\/+$/, "") : clean;
}

/**
 * Entrée gouvernant un pathname, par match de préfixe **le plus long** : sans ça
 * `/wiki/techniques` serait capté par une entrée `/wiki` plus courte.
 */
export function findEntry(pathname: string): LaunchCategory | undefined {
  const cleanPath = normalizeLaunchPath(pathname);
  let best: LaunchCategory | undefined;
  let bestLen = -1;
  for (const e of ALL_ENTRIES) {
    for (const p of e.prefixes) {
      if ((cleanPath === p || cleanPath.startsWith(`${p}/`)) && p.length > bestLen) {
        best = e;
        bestLen = p.length;
      }
    }
  }
  return best;
}

/**
 * Règle d'accès effective d'une clé.
 *
 * Rétrocompatibilité : tant qu'aucune règle n'est enregistrée, on **dérive** le
 * comportement historique — une catégorie wiki présente dans `openKeys` est
 * publique, sinon réservée au staff ; une section du site prend son
 * `defaultMode`. Une entrée `alwaysOpen` est publique par construction et ne peut
 * pas être restreinte (garde-fou bêta).
 */
export function resolveAccess(
  key: string,
  cfg: { openKeys: readonly string[]; access?: Readonly<Record<string, AccessRule>> },
): AccessRule {
  const entry = BY_KEY.get(key);
  if (entry?.alwaysOpen) return { mode: "public", roleIds: [] };

  const stored = cfg.access?.[key];
  if (stored) return stored;

  if (entry?.scope === "site") return { mode: entry.defaultMode ?? "public", roleIds: [] };
  return { mode: cfg.openKeys.includes(key) ? "public" : "admin", roleIds: [] };
}

/** Registre trié selon l'ordre enregistré ; les clés inconnues gardent l'ordre du code. */
export function orderedEntries(
  order: readonly string[],
  entries: readonly LaunchCategory[] = ALL_ENTRIES,
): LaunchCategory[] {
  const rank = new Map(order.map((k, i) => [k, i]));
  return [...entries].toSorted((a, b) => {
    const ra = rank.get(a.key) ?? Number.MAX_SAFE_INTEGER;
    const rb = rank.get(b.key) ?? Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return entries.indexOf(a) - entries.indexOf(b);
  });
}

/** Clés toujours ouvertes (bêta), jamais refermables. */
export const ALWAYS_OPEN_KEYS = LAUNCH_CATEGORIES.filter((c) => c.alwaysOpen).map((c) => c.key);

/** Défaut si la config DB est vide/absente : uniquement les catégories bêta. */
export const DEFAULT_OPEN_KEYS = ALWAYS_OPEN_KEYS;

/** Catégories refermables/ouvrables depuis l'admin (hors bêta verrouillées). */
export const GATEABLE_CATEGORIES = LAUNCH_CATEGORIES.filter((c) => !c.alwaysOpen);

/** Ensemble effectif des clés ouvertes (alwaysOpen ∪ clés stockées). */
export function effectiveOpenKeys(stored: readonly string[]): Set<string> {
  return new Set([...ALWAYS_OPEN_KEYS, ...stored]);
}

/**
 * Configuration d'accès minimale nécessaire pour trancher « cette URL est-elle
 * publique ? ». Volontairement structurelle et non le type `LaunchConfig`
 * complet (`wiki-launch-config.ts` est `server-only`) : ce module reste
 * importable depuis un composant client.
 */
export type AccessSnapshot = {
  openKeys: readonly string[];
  access?: Readonly<Record<string, AccessRule>>;
};

/**
 * Cette URL est-elle accessible à un visiteur **anonyme** ?
 *
 * `isPathOpen` ne regarde que l'héritage `openKeys` et ignore donc les modes
 * `members` / `roles` / `admin` posés depuis /admin/launch. C'est cette
 * fonction-ci qui fait autorité partout où l'on décide d'émettre un lien ou une
 * URL de sitemap : le proxy applique la même règle (`findEntry` + `resolveAccess`),
 * donc ce qu'on annonce ici est exactement ce que le visiteur obtiendra.
 *
 * Hors registre : sous `/wiki` on ferme par défaut (même politique que
 * `proxy.ts`), ailleurs la page est publique (accueil, à propos, crédits…).
 */
export function isPathPublic(pathname: string, cfg: AccessSnapshot): boolean {
  const cleanPath = normalizeLaunchPath(pathname);
  // `/wiki` exactement = le sommaire, public (cf. `proxy.ts`, même règle).
  if (cleanPath === "/wiki") return true;
  const entry = findEntry(cleanPath);
  if (!entry) return !cleanPath.startsWith("/wiki/");
  return resolveAccess(entry.key, cfg).mode === "public";
}

/** Clés de rubrique réellement publiques, dans l'ordre du registre. */
export function publicEntries(cfg: AccessSnapshot): LaunchCategory[] {
  return ALL_ENTRIES.filter((e) => resolveAccess(e.key, cfg).mode === "public");
}
