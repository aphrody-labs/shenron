# MCP Shenron (Streamable HTTP & stdio) et GraphQL

Le serveur MCP **Shenron** (`shenron-mcp`) expose la connaissance sourcée de `dragonballfr.com` à tout agent compatible MCP, sans avoir besoin du dépôt git. Sans connexion, les instantanés embarqués du plugin (`faits.ts`, `canon.js`, `lexique.js`) restent utilisables hors ligne.

## 1. Endpoint public Streamable HTTP & découverte

| Ressource | URL | Authentification |
| --- | --- | --- |
| **Endpoint MCP (Streamable HTTP)** | `https://dragonballfr.com/mcp` | **Aucune** pour les 48 outils publics en lecture ; Bearer token ou IP autorisée pour les outils élevés |
| **Carte de découverte MCP** | `https://dragonballfr.com/.well-known/mcp.json` | Aucune (JSON public, `Access-Control-Allow-Origin: *`) |
| **Carte A2A** | `https://dragonballfr.com/.well-known/agent-card.json` | Aucune |

### Configuration client

- **Claude Code (`.mcp.json` du plugin) :** déclare `shenron-public` (`type: "http"`, `url: "https://dragonballfr.com/mcp"`) utilisable immédiatement sans binaire local, ainsi que `shenron` (`command: "shenron-mcp"` en stdio) pour les postes où le binaire est installé.
- **Antigravity CLI (`agy`, `mcp_config.json`) :** déclare `serverUrl: "https://dragonballfr.com/mcp"`.
- **OpenAI / ChatGPT (`openai/mcp.json`) :** déclare `url: "https://dragonballfr.com/mcp"`.

## 2. Exemples JSON-RPC 2.0 (vérifiés en production)

Le transport Streamable HTTP accepte `POST https://dragonballfr.com/mcp` avec `Content-Type: application/json` et `Accept: application/json, text/event-stream` :

```bash
# 1. Initialisation MCP
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-03-26",
      "capabilities": {},
      "clientInfo": { "name": "external-agent", "version": "1.0" }
    }
  }'

# 2. Lister les outils disponibles (48 outils publics sans auth)
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'

# 3. Appeler un outil (ex. recherche RAG sourcée)
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 3,
    "method": "tools/call",
    "params": {
      "name": "dragonball.rag_search",
      "arguments": { "q": "Super Saiyan", "limit": 5 }
    }
  }'
```

## 3. Paliers d'accès (Public vs Élevé)

Le transport HTTP public distingue deux paliers :

- **Anonyme (aucun en-tête `Authorization`) :** expose uniquement les **48 outils publics en lecture seule** (RAG, wiki, manga, databooks, canon, chronologie, lexique, stats bot, lecture A2A).
- **Élevé (`Authorization: Bearer <token>` valide ou IP d'administration autorisée) :** ajoute les outils d'écriture et d'administration (`dbfr_deposit`, `dragonball.a2a_send`, `dragonball.admin_*`, `dragonball.agent_*`, `dragonball.databook_*`, `dragonball.site_config_*`, `dragonball.reports_*`, plan de données `db.*`, `redis.*`, `memory.*`). Un Bearer présent mais invalide est refusé.
- **Scanlation (`koharu`) :** uniquement enregistré dans les builds disposant de la feature `koharu`, jamais dans le catalogue anonyme.

Les secrets des opérations élevées restent sur le serveur et ne sont jamais distribués dans le plugin.

## 4. Catalogue des 48 outils publics (vérifié sur `/.well-known/mcp.json`)

Les noms de protocole utilisent le préfixe `dragonball.*` ou `dbfr_*` (certains clients les normalisent avec `mcp__` ou `_`). Toujours consulter `tools/list` pour les schémas d'arguments exacts.

| Domaine | Outils publics (lecture seule, sans auth) |
| --- | --- |
| **RAG & Recherche** | `dragonball.rag_search`, `dragonball.rag_context`, `dragonball.rag_ask`, `dragonball.search`, `dragonball.sources`, `dragonball.sources_search`, `dragonball.data_coverage` |
| **Wiki** | `dragonball.wiki_categories`, `dragonball.wiki_list`, `dragonball.wiki_get`, `dragonball.wiki_search`, `dragonball.wiki_events`, `dragonball.wiki_media`, `dragonball.wiki_timelines`, `dragonball.wiki_variants`, `dragonball.wiki_contributors` |
| **Canon** | `dragonball.canon_check`, `dragonball.canon_references` |
| **Chronologie** | `dragonball.timeline`, `dragonball.chronologie` |
| **Lexique** | `dragonball.lexicon_search` |
| **Manga** | `dragonball.manga_catalog`, `dragonball.manga_volumes`, `dragonball.manga_volume`, `dragonball.manga_tomes`, `dragonball.manga_chapter`, `dragonball.manga_chapitre`, `dragonball.manga_chapter_page`, `dragonball.manga_page`, `dragonball.manga_planche`, `dragonball.manga_search`, `dragonball.manga_recherche`, `dragonball.manga_search_pages` |
| **Databooks** | `dragonball.databooks_search`, `dragonball.databooks_get`, `dragonball.databooks_plates`, `dragonball.databooks_planches`, `dbfr_databooks`, `dbfr_pages`, `dbfr_texts`, `dbfr_textes` |
| **Actualités & Bot** | `dragonball.news`, `dragonball.bot_stats`, `dragonball.bot_commands`, `dragonball.bot_leaderboard` |
| **A2A (lecture)** | `dragonball.a2a_agent_card`, `dragonball.a2a_task_list`, `dragonball.a2a_task_status` |

## 5. A2A et administration

- `dragonball.a2a_send` est un outil **élevé avec effet externe**, exclu du catalogue anonyme. Un verdict `FAIT` requiert un artefact réel.
- Les outils `dragonball.admin_*`, `dbfr_deposit` et les writers `dragonball.agent_*` exigent le palier élevé et des gardes d'API distinctes. Consulter le [contrat d'administration](../../shenron-admin/SKILL.md) et le [contrat de synchronisation](../../../references/synchronization.md) avant toute action.

## 6. Modes de recherche locaux (`shenron-mcp` stdio)

Lorsque le binaire `shenron-mcp` tourne localement :
- `local: true` ou `SHENRON_LOCAL_RAG=1` interroge le corpus local sans réseau ;
- `SHENRON_AUTO_FALLBACK=1` replie la recherche sur le corpus local si l'API distante échoue.

Lire toujours le champ `mode` retourné et ouvrir la source citée : un index local peut ne pas couvrir les pages du manga.

## 7. GraphQL (hérité / facultatif)

L'interface GraphQL en lecture (`https://bot.dragonballfr.com/graphql`) peut être exposée ou retirée selon la release. Inspecter le schéma courant avant toute requête et privilégier les outils MCP ou l'OpenAPI 3.1 (`/api/public/openapi.json`) en cas d'indisponibilité. Ne jamais envoyer de mutation GraphQL depuis ce plugin.
