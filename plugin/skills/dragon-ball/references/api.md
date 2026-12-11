# API REST publique dragonballfr.com & api.dragonballfr.com — catalogue complet

> **Facultatif (hors ligne d'abord).** Ces routes enrichissent les instantanés embarqués ([faits](faits.md), [doctrine de canon](../../dragon-ball-canon/references/doctrine.md), [lexique canonique](../../dragon-ball-japonais/references/lexique-canonique.md)) quand les serveurs répondent. Une seule sonde courte suffit : sur un délai dépassé, un 5xx ou un champ `error`, revenir à l'instantané et le dire, sans rien inventer.

- **Origines publiques :** `https://dragonballfr.com` (site, wiki, canon, plugin, MCP `/mcp`), `https://api.dragonballfr.com` (backend natif Rust `shenron-api`), `https://tv.dragonballfr.com` (épisodes/streaming) et `https://docs.dragonballfr.com` (documentation).
- **Accès public :** **lecture sans authentification**, `Access-Control-Allow-Origin: *` sur `/api/public/*`, `/api/openapi.json`, `/api/public/openapi.json` et `/mcp`. Les écritures et routes `/api/admin/*`, `/api/v1/admin/*` ou `/api/v1/account/*` exigent une authentification dédiée.
- **Spécification machine (OpenAPI 3.1) :** `GET https://dragonballfr.com/api/public/openapi.json` et `GET https://api.dragonballfr.com/api/openapi.json` (90 routes déclarées sur `Shenron Native Rust API` lors de la sonde live).
- **Client TypeScript / Bun officiel :** `@aphrody/shenron-client` (`bun add @aphrody/shenron-client`, doc sur `https://docs.dragonballfr.com`).

## Sommaire

- [Santé, OpenAPI et Distribution du plugin](#santé-openapi-et-distribution-du-plugin)
- [Wiki — catégories, listes et fiches](#wiki--catégories-listes-et-fiches)
- [Séries, Épisodes, Films et Streaming TV](#séries-épisodes-films-et-streaming-tv)
- [Crunchyroll](#crunchyroll)
- [Manga](#manga)
- [Databooks](#databooks)
- [Canon (arbitre de canonicité)](#canon-arbitre-de-canonicité)
- [Chronologie & Atlas (Timeline)](#chronologie--atlas-timeline)
- [Lexique japonais / français / anglais](#lexique-japonais--français--anglais)
- [RAG & Recherche transverse](#rag--recherche-transverse)
- [Chat & Modèles](#chat--modèles)
- [Bot Discord & Communauté](#bot-discord--communauté)
- [SDK `@aphrody/shenron-client`](#sdk-aphrodyshenron-client)
- [Champs des entités](#champs-des-entités)

---

## Santé, OpenAPI et Distribution du plugin

| Méthode & chemin | Origine | Renvoie |
| --- | --- | --- |
| `GET /api/v1/health` · `GET /health` | `api.dragonballfr.com` | État Rust `shenron-api`, PostgreSQL et Redis / cache |
| `GET /api/health` · `GET /api/health/ready` | `dragonballfr.com` | Santé et disponibilité du site |
| `GET /api/public/openapi.json` · `GET /api/openapi.json` | `dragonballfr.com` / `api.` | Spécification OpenAPI 3.1 complète (JSON) |
| `GET /.well-known/mcp.json` | `dragonballfr.com` | Carte de découverte MCP (transport, 48 outils publics, palier élevé) |
| `GET /api/public/plugin` | `dragonballfr.com` | Index JSON du plugin (`skills`, `agents`, `files`, `formats`, `archive`, `install`) |
| `GET /api/public/plugin/export/{json,md,txt,html}` | `dragonballfr.com` | Export complet du plugin dans le format demandé (`?full=1` inclut les gros JSON) |
| `GET /api/public/plugin/archive.tar.gz` | `dragonballfr.com` | Archive gzip prête pour `agy plugin install` (dossier racine `shenron/`) |
| `GET /api/public/plugin/agy.md` | `dragonballfr.com` | Prompt d'installation autonome pour `agy -i` |
| `GET /api/public/plugin/file?path=<chemin>` | `dragonballfr.com` | Fichier individuel du plugin (`&format=raw\|json\|md\|txt\|html`) |

---

## Wiki — catégories, listes et fiches

Base : `https://dragonballfr.com` ou `https://api.dragonballfr.com`.

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/public/wiki/categories` | — | Registre des 21 catégories (`characters`, `planets`, `races`, `techniques`, `transformations`, `sagas`, `arcs`, `episodes`, `movies`, `games`, `tools`, `battles`, `items`, `dragons`, `wishes`, `locations`, `tournaments`, `voice_actors`, `soundtracks`, `power_levels`, `timeline_events`) |
| `GET /api/public/wiki/{category}` | `limit` (1–200, déf. 50), `offset` | Liste paginée de la catégorie |
| `GET /api/public/wiki/{category}/{idOrSlug}` | path | Fiche complète d'une entité par `id` ou `slug` |
| `GET /api/public/wiki/search` | `q`, `limit` (1–50, déf. 20) | Recherche plein-texte transverse du wiki |
| `GET /api/v1/characters` · `GET /api/v1/characters/{slugOrId}` | `limit`, `offset` | Personnages via l'API native v1 |
| `GET /api/v1/sagas` · `GET /api/v1/sagas/{slugOrId}` | `limit`, `offset` | Sagas via l'API native v1 |
| `GET /api/v1/games` · `GET /api/v1/games/{slugOrId}` | `limit`, `offset` | Jeux vidéo Dragon Ball (`.../games/cdn/manifest`, `.../games/steam/{appId}`) |

```bash
curl -sS "https://dragonballfr.com/api/public/wiki/categories" | jq '.categories'
curl -sS "https://dragonballfr.com/api/public/wiki/characters/son-goku" | jq
```

---

## Séries, Épisodes, Films et Streaming TV

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/v1/series` | — | Catalogue des 9 séries Dragon Ball (`slug`, `titleNative`, `titleRomaji`, `langs`, `latestEpisodes`) |
| `GET /api/v1/series/{slugOrCode}` | `q`, `limit`, `offset` | Métadonnées complètes de la série + liste paginée des épisodes |
| `GET /api/v1/episodes` · `GET /api/episodes` | `series`, `limit`, `offset` | Liste paginée des épisodes |
| `GET /api/v1/episodes/{slugOrId}` · `GET /api/episodes/{slugOrId}` | — | Fiche canonique, sources vidéo/CDN, sous-titres et frise d'images |
| `GET /api/v1/episodes/{slugOrId}/neighbors` | — | Épisodes précédent / suivant dans la série |
| `GET /api/episodes/{id}/timeline` | `kind` (`frame`\|`gif`), `index` | Frise visuelle d'un épisode |
| `GET /api/v1/movies` · `GET /api/movies` | `limit`, `offset` | Liste des films Dragon Ball |
| `GET /api/v1/movies/{slugOrId}` · `GET /api/movies/{slugOrId}` | — | Fiche détaillée d'un film |
| `GET /api/v1/stream/episode/{slugOrId}` | `lang` (`vostfr`\|`vf`\|`vo`) | Proxy flux HLS/MP4 avec bascule récursive et repli R2 (`X-Shenron-Stream-Provider`) |
| `GET /api/v1/stream/movie/{slugOrId}` | `lang` | Proxy flux film |
| `GET /api/v1/tv/enrichment/{slugOrId}` | — | Enrichissement TV d'un épisode |

---

## Crunchyroll

Base : `https://dragonballfr.com`.

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/crunchyroll/series` | — | Catalogue des séries Dragon Ball disponibles sur Crunchyroll |
| `GET /api/crunchyroll/series/{series}` | path | Détail et épisodes d'une série Crunchyroll |
| `GET /api/crunchyroll/resolve` | query (`series`, `episode`, etc.) | Résolution d'un épisode vers son lien/identifiant Crunchyroll |

---

## Manga

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/v1/manga/volumes` · `GET /api/manga` | `limit`, `offset` | Tomes du manga Dragon Ball |
| `GET /api/v1/manga/chapters` | `volumeId`, `limit`, `offset` | Chapitres d'un tome |
| `GET /api/v1/manga/pages` | `chapterId`, `limit`, `offset` | Pages d'un chapitre |
| `GET /api/manga/search` · `GET /api/public/manga/search` | `q`, `limit` | Recherche plein-texte (OCR) dans les planches du manga |
| `GET /api/public/manga/tomes` | — | Liste des volumes indexés (`series`, `volume`, `pages`, `lines`, `pagesWithJa`, `pageRange`) |
| `GET /api/public/manga/tomes/{series}/{volume}` | path | Détail d'un volume (`pageCount`, `pages[]`) |
| `GET /api/public/manga/page/{series}/{volume}/{page}` | path | Métadonnées et texte d'une page |

---

## Databooks

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/v1/databooks` · `GET /api/databooks` | `limit`, `offset` | Catalogue des databooks officiels (Daizenshuu, Chouzenshuu, Super Exciting Guide, etc.) |
| `GET /api/databooks/search` | `q`, `limit` | Recherche dans les planches et transcriptions (note : index trigramme bruité sous 3 caractères ; un OCR isolé peut être faux) |

---

## Canon (arbitre de canonicité)

Base : `https://dragonballfr.com` (et `GET /api/v1/canon` sur `api.dragonballfr.com`). Lecture seule, CORS ouvert.

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/canon` · `GET /api/v1/canon` | — | Doctrine complète : `tiers`, `doctrine`, `admittedSources`, `forbiddenSources`, `heuristics`, `entries`, `stats` |
| `GET /api/canon?q=` | `q` (≤ 400 car.) | `{ question, verdict, references, plates, records, suggestions, mode }` |
| `GET /api/canon/references` | `q`, `provenance` (`shenron`\|`databooks`\|`manuel`\|`manga`), `limit` ≤ 100, `offset` | `{ total, items: CanonReference[] }` |

- `origin` ∈ `entry:<id>` (sujet tranché) · `heuristic:<id>` (famille de formulations) · `fallback` (la doctrine n'a pas tranché — ne pas inventer).
- Les cinq rangs et leur score **par défaut** : `CANON_ABSOLU` (100), `CANON_SUPERVISE` (88), `EXTENSION_OFFICIELLE` (70), `NON_CANON_DERIVE` (20), `APOCRYPHE_FANON` (0). Lire toujours `verdict.score` (chaque sujet porte son propre score, ex. `broly` 85, `daima` 98, `db-gt` 15 ; le repli `fallback` vaut 50 sans établir de rang).
- Hors ligne, la même logique tourne dans `bun skills/dragon-ball-canon/scripts/canon.js`.

```bash
curl -sS "https://dragonballfr.com/api/canon?q=Broly+est-il+canon" | jq '.verdict.tier, .verdict.score, .verdict.origin'
```

---

## Chronologie & Atlas (Timeline)

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/timeline` · `GET /api/v1/timeline` | `limit`, `offset` | Chronologie Dragon Ball sourcée |
| `GET /api/v1/wiki/timeline` | — | Données de chronologie du wiki |
| `GET /api/v1/wiki/timeline/events` | `era`, `limit`, `offset` | Événements paginés filtrables par ère |
| `GET /api/v1/wiki/timeline/atlas` | — | Atlas de la chronologie (lieux / univers / lignes temporelles) |

---

## Lexique japonais / français / anglais

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/public/lexicon` | `kind`, `lang`, `limit`, `offset` | Liste paginée du lexique canonique Shenron |
| `GET /api/public/lexicon/{idOrForm}` | path | Entrée détaillée (graphie japonaise, forme française du wiki, forme anglaise sourcée, alias) |

Hors ligne : `bun skills/dragon-ball-japonais/scripts/lexique.js`.

---

## RAG & Recherche transverse

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/public/rag/search` | `q` (requis, ≥ 2 car.), `limit` (1–25, déf. 8), `lang`, `entity`, `sourceId`, `kind`, `lexicalOnly` | `{ q, mode, results: RagHit[] }` |
| `GET /api/public/rag/context` | `q` (requis), `limit` (1–12, déf. 6), `maxChars` (500–16000, déf. 6000), `lang`, `entity`, `sourceId`, `kind` | `{ q, mode, context, sources[] }` — passages numérotés `[n]` avec URLs |
| `GET /api/v1/corpus/search` | `q` (requis), `kind`, `limit` | Recherche plein-texte dans le corpus RAG (`external_source_records`, `canon_references`, `databooks`) |
| `GET /api/v1/search` · `GET /api/search` | `q` (requis), `category`, `limit` | Recherche transverse épisodes, films, personnages, sagas, jeux et chronologie |
| `GET /api/public/sources` · `GET /api/v1/sources` | — | Sources canoniques indexées et métriques de couverture |
| `GET /api/public/data/coverage` | — | Couverture réelle par corpus et par rubrique wiki |

> Lire toujours `error` et `mode` (`hybrid+rerank | hybrid | lexical`) : un index absent (`error: "index_unavailable"`) ou une recherche vide ne prouve aucune absence. Le score RAG et une réponse générée ne sont pas une preuve : contrôler et citer `hits` et leurs URLs.

---

## Chat & Modèles

| Méthode & chemin | Auth | Renvoie |
| --- | --- | --- |
| `GET /api/v1/models` · `GET /v1/models` | Public | Modèles disponibles |
| `POST /api/v1/chat` | Session / Bearer utilisateur | Chat Dragon Ball (JSON ou SSE avec `stream: true`) ; annulation via `POST /api/v1/chat/streams/{streamId}/cancel` |
| `POST /v1/chat/completions` | Selon passerelle | Interface compatible OpenAI Chat Completions |
| `GET\|POST /api/public/rag/chat` | Public (selon disponibilité LLM) | Réponse RAG avec `answer`, `citations[]`, `refusal`, `hits[]`, `mode` |

---

## Bot Discord & Communauté

| Méthode & chemin | Paramètres | Renvoie |
| --- | --- | --- |
| `GET /api/public/stats` | — | Statistiques publiques du serveur Discord |
| `GET /api/public/leaderboard` · `GET /api/v1/leaderboard` | `limit` | Classement communautaire par niveau/XP |
| `GET /api/public/personas` | — | Les 6 personas (Shenron, Beerus, Whis, Grand Prêtre, Enma, Kaïo) |
| `GET /api/public/commands` | — | Commandes Discord publiques |
| `GET /api/public/news` | `limit` | Actualités Dragon Ball |
| `GET\|POST /api/v1/ratings/{targetType}/{targetId}` | `episode`\|`movie`\|`game`\|`arc` | Notes communautaires (1–5 étoiles) |
| `GET\|POST /api/v1/comments/{targetKind}/{targetId}` | `post`\|`wiki`\|`databook`\|`tierlist`\|`comment` | Commentaires communautaires (+ `POST /api/v1/comments/{commentId}/react`) |
| `GET /api/public/profile/{discordId}/{card,scan}.png` | path | Cartes PNG de profil et scouter |

---

## SDK `@aphrody/shenron-client`

Client TypeScript zéro-dépendance (Bun, Node ≥ 20, Cloudflare Workers, navigateur) ne levant jamais d'exception sur erreur HTTP/réseau (retourne `ApiResult<T>`) :

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({
  baseUrl: "https://dragonballfr.com", // ou "https://api.dragonballfr.com"
  locale: "fr",
});

const goku = await client.wiki.get("characters", "son-goku");
const canon = await client.canon.check("Broly");
const series = await client.crunchyroll.series();
const mcpCard = await client.mcp.card();
```

---

## Champs des entités

- **Character** : `id, name, name_ja, name_romaji, race, gender, affiliation, ki, max_ki, origin_planet_id, description, image` (`ki`/`max_ki` sont indicatifs selon le support : à citer avec contexte).
- **Saga** : `id, name, name_ja, slug, series, order_idx, description, image` (trier par `order_idx`).
- **Technique** : `id, name, name_ja, slug, type, creator_id, description`.
- **Planet / Race / Transformation** : `id, name, name_ja, slug, description, image`.
- **Episode / Movie / Game** : `id, title|name, slug, series/saga, description, …`.
- **RagHit** : `kind`, `title`, `url` (si relative `/wiki/...`, préfixer `https://dragonballfr.com`), `snippet`.
