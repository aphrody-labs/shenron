# SPDX-License-Identifier: Apache-2.0
# Production HTTP & JSON contract suite for Shenron (run with `hurl --test deploy/hurl/shenron-health.hurl`).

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

# 3. Streamable HTTP MCP discovery card
GET https://dragonballfr.com/.well-known/mcp.json
HTTP 200
[Asserts]
header "Content-Type" contains "application/json"
jsonpath "$.name" == "shenron-mcp"
jsonpath "$.endpoint" == "/mcp"

# 4. Canonical TV subdomain streaming origin
GET https://tv.dragonballfr.com/
HTTP 200
[Asserts]
header "Content-Type" contains "text/html"

# 5. Legacy subdomain 308 consolidation (www -> apex)
GET https://www.dragonballfr.com/wiki
HTTP 308
[Asserts]
header "Location" == "https://dragonballfr.com/wiki"

# 6. Cloudflare R2 CDN immutable asset delivery
HEAD https://cdn.dragonballfr.com/assets/crawl/dragon-ball-super.com/st06-01.jpg
HTTP 200
[Asserts]
header "Content-Type" contains "image/jpeg"
header "Access-Control-Allow-Origin" == "*"
