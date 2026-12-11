# Public Streamable HTTP MCP Reference (`https://dragonballfr.com/mcp`)

Complete standalone MCP protocol guide for **dragonballfr.com**. For the full tool-by-tool descriptions, see [references/mcp-tools.md](../../../references/mcp-tools.md).

## 1. Endpoints & Discovery

| Surface | URL | Auth |
| --- | --- | --- |
| **Streamable HTTP MCP** | `https://dragonballfr.com/mcp` | None for public read-only Dragon Ball tools |
| **Discovery Card** | `https://dragonballfr.com/.well-known/mcp.json` | None (`CORS: *`) |
| **Site MCP Card** | `https://dragonballfr.com/api/mcp/card` | None (`CORS: *`) |
| **OpenAPI 3.1** | `https://dragonballfr.com/api/openapi.json` | None (`CORS: *`) |

## 2. Client Configuration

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

## 3. JSON-RPC 2.0 Examples

```bash
# 1. Initialize
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"agent","version":"1.0"}}}'

# 2. List public tools
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'

# 3. Call canon_check
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"dragonball.canon_check","arguments":{"q":"Broly"}}}'
```

## 4. Access Tiers

- **Anonymous (no `Authorization` header)**: read-only Dragon Ball tools across RAG, Wiki, Manga, Databooks, Canon, Timelines, Lexicon, Official Sources, and Community Stats.
- **Elevated (`Authorization: Bearer <token>` or allow-listed admin IP)**: adds write/admin tools (`dbfr_deposit`, `dragonball.admin_*`, `dragonball.agent_*`, `dragonball.databook_*`, `dragonball.site_config_*`, `db.*`, `redis.*`, `memory.*`). An invalid Bearer token is rejected.

## 5. Legacy GraphQL Retirement

The legacy GraphQL endpoint has been retired in favor of the unified Streamable HTTP MCP server (`https://dragonballfr.com/mcp`) and the OpenAPI 3.1 REST contract (`https://dragonballfr.com/api/openapi.json` and `https://docs.dragonballfr.com/openapi.json`).
