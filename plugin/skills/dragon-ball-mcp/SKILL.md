---
name: dragon-ball-mcp
description: "Connect to and call the public Streamable HTTP MCP server at https://dragonballfr.com/mcp (no auth required for read-only Dragon Ball wiki, RAG, manga, databooks, canon, timeline, and lexicon tools)."
---

# Dragon Ball Public MCP Server (`https://dragonballfr.com/mcp`)

Use this skill to connect any MCP-compatible client (Claude Code, Claude Desktop, Antigravity CLI `agy`, Cursor, Windsurf, Codex, or raw HTTP agents) to **dragonballfr.com** without local binaries or repository access.

## Connection & Discovery

- **Streamable HTTP Endpoint**: `https://dragonballfr.com/mcp`
- **Discovery Card**: `GET https://dragonballfr.com/.well-known/mcp.json` and `GET https://dragonballfr.com/api/mcp/card`
- **Authentication**: None required for public read-only Dragon Ball tools; CORS `Access-Control-Allow-Origin: *` enabled.

```json
{
  "mcpServers": {
    "shenron-public": {
      "type": "http",
      "url": "https://dragonballfr.com/mcp"
    }
  }
}
```

## JSON-RPC 2.0 Quick Calls

```bash
# Initialize
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"agent","version":"1.0"}}}'

# List public tools
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'

# Search RAG + Check Canon + Lookup Wiki
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"dragonball.canon_check","arguments":{"q":"Broly"}}}'
```

## Tool Selection Priority

1. **General Dragon Ball questions**: `dragonball.rag_search`, `dragonball.rag_context`, `dragonball.search`
2. **Wiki entities**: `dragonball.wiki_categories`, `dragonball.wiki_list`, `dragonball.wiki_get`, `dragonball.wiki_variants`, `dragonball.wiki_contributors`, `dragonball.wiki_media`
3. **Canon**: `dragonball.canon_check`, `dragonball.canon_references`
4. **Manga & Databooks**: `dragonball.manga_catalog`, `dragonball.manga_volume`, `dragonball.manga_chapter`, `dragonball.manga_chapter_page`, `dragonball.manga_search_pages`, `dragonball.databooks_search`, `dragonball.databooks_plates`, `dragonball.databooks_get`, `dbfr_databooks`, `dbfr_pages`, `dbfr_texts`
5. **Timeline & Events**: `dragonball.timeline`, `dragonball.wiki_timelines`, `dragonball.wiki_events`
6. **Japanese / French / English Spelling**: `dragonball.lexicon_search`

Complete tool catalogue: [mcp-tools.md](../../references/mcp-tools.md).
