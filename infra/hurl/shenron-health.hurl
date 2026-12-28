# SPDX-License-Identifier: Apache-2.0
# Production HTTP & JSON contract suite for Shenron (run with `hurl --test infra/hurl/shenron-health.hurl`).

# 1. Unified Rust API v1 health
GET https://dragonballfr.com/api/v1/health
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.ok" == true

# 2. Local backend health
GET https://dragonballfr.com/api/local/health
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"

# 3. Public leaderboard returns live ranked members
GET https://dragonballfr.com/api/public/leaderboard?limit=3
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.leaderboard" count >= 1

# 4. Better Auth session endpoint responds cleanly (never 503 auth_unavailable)
GET https://dragonballfr.com/api/auth/get-session
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"

# 5. Streamable HTTP MCP discovery card + JSON-RPC initialize
GET https://dragonballfr.com/.well-known/mcp.json
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.name" == "shenron-mcp"
jsonpath "$.endpoint" == "/mcp"

POST https://dragonballfr.com/mcp
Content-Type: application/json
Accept: application/json, text/event-stream
```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2026-07-28","capabilities":{},"clientInfo":{"name":"hurl-probe","version":"1.0"}}}
```
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.result.serverInfo.name" == "shenron-mcp"

# 6. Canonical Media domain routes on dbmedia.fun (TV, movies, timeline, manga, databooks, gifs, music)
GET https://dbmedia.fun/
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

GET https://dbmedia.fun/movies
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

GET https://dbmedia.fun/timeline
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

GET https://dbmedia.fun/manga
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

GET https://dbmedia.fun/databooks
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

GET https://dbmedia.fun/gifs
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

GET https://dbmedia.fun/music
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

# 6b. Zero-loss 1-hop 308 redirects from legacy TV/manga/wiki media URLs to dbmedia.fun
GET https://tv.dragonballfr.com/
HTTP 308
[Asserts]
header "Location" == "https://dbmedia.fun/"

GET https://tv.dragonballfr.com/movies
HTTP 308
[Asserts]
header "Location" == "https://dbmedia.fun/movies"

GET https://tv.dragonballfr.com/timeline
HTTP 308
[Asserts]
header "Location" == "https://dbmedia.fun/timeline"

GET https://manga.dragonballfr.com/
HTTP 308
[Asserts]
header "Location" == "https://dbmedia.fun/manga"

GET https://dragonballfr.com/wiki/manga
HTTP 308
[Asserts]
header "Location" == "https://dbmedia.fun/manga"

GET https://dragonballfr.com/wiki/databooks
HTTP 308
[Asserts]
header "Location" == "https://dbmedia.fun/databooks"

GET https://www.dbmedia.fun/movies
HTTP 308
[Asserts]
header "Location" == "https://dbmedia.fun/movies"

# 7. Self-hosted fonts stylesheet
GET https://dragonballfr.com/fonts/fonts.css
HTTP 200
[Asserts]
header "Content-Type" contains "text/css"

# 8. Legacy subdomain 308 consolidation (www -> apex)
GET https://www.dragonballfr.com/wiki
HTTP 308
[Asserts]
header "Location" == "https://dragonballfr.com/wiki"

# 9. Cloudflare R2 CDN immutable asset delivery (canonical cdn.dbmedia.fun + zero-loss cdn.dragonballfr.com alias)
HEAD https://cdn.dbmedia.fun/assets/wiki/characters/068c1dc8-22cc-4ee4-9423-17dc101e0705.jpg
HTTP 200
[Asserts]
header "Content-Type" contains "image/jpeg"
header "Access-Control-Allow-Origin" == "*"

HEAD https://cdn.dragonballfr.com/assets/wiki/characters/068c1dc8-22cc-4ee4-9423-17dc101e0705.jpg
HTTP 200
[Asserts]
header "Content-Type" contains "image/jpeg"
header "Access-Control-Allow-Origin" == "*"
header "Link" contains "https://cdn.dbmedia.fun/assets/wiki/characters/068c1dc8-22cc-4ee4-9423-17dc101e0705.jpg"
header "X-Canonical-CDN" == "https://cdn.dbmedia.fun"

GET https://cdn.dbmedia.fun/health.json
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.ok" == true
jsonpath "$.origin" == "https://cdn.dbmedia.fun"

GET https://dbmedia.fun/api/v1/health
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.ok" == true

# 10. Rust 25 Hz Arena WebSocket backend health (n3 via Cloudflare Tunnel)
GET https://api.dragonballfr.com/arena-ws/health
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.ok" == true
jsonpath "$.runtime" == "rust"

# 11. Mobile PWA manifest & service worker contracts
GET https://dragonballfr.com/manifest.webmanifest
HTTP 200
[Asserts]
header "Content-Type" contains "application/manifest+json"
jsonpath "$.display" == "standalone"
jsonpath "$.scope" == "/"

GET https://dragonballfr.com/sw.js
HTTP 200
[Asserts]
header "Content-Type" contains "javascript"
