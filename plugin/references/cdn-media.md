# Shenron CDN, Images & Video Streaming Reference

Public media delivery across `https://cdn.dragonballfr.com` (Cloudflare Workers + R2) and `https://dragonballfr.com` image/video endpoints. All public media routes return `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, and `Accept-Ranges: bytes`.

## CDN Endpoints (`https://cdn.dragonballfr.com`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` / `HEAD` | `/health` | Plain-text health (`cdn ok`, `CORS: *`) |
| `GET` / `HEAD` | `/health.json` | Structured JSON health & feature capabilities (`range`, `etag`, `cors`, `zstd`, `br`, `hls`, `mp4`, `webp`, `avif`) |
| `GET` / `HEAD` | `/assets/wiki/{path}` | Wiki portraits, cards, and UI assets (`WebP`, `AVIF`, `PNG`, `JPEG`, `GIF`, `SVG`) |
| `GET` / `HEAD` | `/assets/ext/{path}` | Manga covers, databook plates, official HD artwork, 3D `.glb` models |
| `GET` / `HEAD` | `/assets/gallery/public/{uuid}.{ext}` | Community-uploaded TV Gallery images (validated magic bytes & dimensions, immutable R2 cache) |
| `GET` / `HEAD` | `/releases/{path}` | Public release bundles & `SHA256SUMS` manifests |

## Site Image & Video Endpoints (`https://dragonballfr.com`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` / `HEAD` / `OPTIONS` | `/api/wiki-assets/{path}` | Direct R2 stream or 307 CDN redirect for wiki images (`CORS: *`) |
| `GET` | `/api/ext-image/{path}` | Cached first-party proxy for Wikimedia creator/staff portraits |
| `GET` / `HEAD` / `OPTIONS` | `/api/episodes/{id}/video` | MP4 episode video stream with RFC 9110 `Range` (`206 Partial Content`) & `CORS: *` |
| `GET` | `/api/episodes/{id}/timeline?kind=frame\|gif` | Chronological episode HD frames and GIFs |
| `GET` / `HEAD` / `OPTIONS` | `/api/media/video?source={url}` | Approved-origin video proxy with `Range` & `CORS: *` |
| `GET` / `HEAD` / `OPTIONS` | `/api/interviews/video/{slug}` | Interview video MP4 stream (`Range` 206 + automatic CDN fallback) |
| `GET` / `HEAD` / `OPTIONS` | `/api/gallery` | Public TV & Encyclopaedia Gallery API (`https://tv.dragonballfr.com/gallery`) with fuzzy search, modality filters (`image`, `video`, `svg`, `community`), sorting & compose links |
| `POST` / `OPTIONS` | `/api/gallery/upload` | Public community image upload (`multipart/form-data`: `file`, `title`, `series`, `author`, `tags`) stored in R2 `assets/gallery/public/` |
| `GET` / `HEAD` | `/api/catalog/db` | Public read-only Dragon Ball database catalog (all 25 visible tables, live counts & canonical REST/CDN/MCP/Gallery endpoints) |
| `GET` | `https://api.dragonballfr.com/api/v1/protocols` | Live transport, HTTP/3 `Alt-Svc`, compression, streaming & downloader capability discovery |

## On-the-Fly Asset Generation (`@aphrody/shenron-ui/toriyama-svg/render`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/assets/toriyama-svg` | JSON catalog of measured Toriyama SVG generators (`wordmark`, `dragon-ball`, `kinto-un`, `senzu`, `potara`, `emblem`) |
| `GET` / `HEAD` | `/api/assets/toriyama-svg/{asset}?stars=4&size=512` | Generates measured `image/svg+xml` on the fly (`CORS: *`, `ETag`) |
| `GET` / `HEAD` | `/api/assets/crop?chapter=1&page=1&x=0.1&y=0.1&w=0.5&h=0.5&inkBorder=1` | On-the-fly normalized panel/character cutout from manga pages or approved CDN images (`format=svg\|json`) |
| `GET` / `HEAD` | `/api/assets/episode-clip?episode=875&kind=frame\|gif\|video` | On-the-fly HD frame, animated GIF, or byte-range MP4 clip extraction |

## SDK Usage (`@aphrody/shenron-client`)

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({ locale: "en" });

const imageUrl = client.cdn.url("assets/wiki/son-goku.webp");
const head = await client.cdn.head("assets/wiki/son-goku.webp");
const rangeBytes = await client.media.episodeVideoRange(875, { start: 0, end: 65535 });
const interviewUrl = client.media.interviewVideoUrl("toriyama-1995");
const contextBundle = await client.assets.context({ type: "character", slug: "son-goku" });
const composedCard = await client.assets.compose({ type: "character", slug: "son-goku", layout: "sheet", embed: 1 });
```

## Context-Linked Asset Graph & Cross-Platform CLI (Zero `curl` on Windows)

- `GET https://dragonballfr.com/api/assets/context?type=character&slug=son-goku` (also supports `type=episode|manga|databook|saga|soundtrack`, `q=...`, or reverse image lookup `src=<cdn-url>`): links every image, video, SVG, and audio asset to its full structured Dragon Ball entity data.
- `GET` / `POST https://dragonballfr.com/api/assets/compose?type=character&slug=son-goku&layout=card|poster|sheet&theme=nuit|jour&embed=1`: renders a standalone visual image (`image/svg+xml`) combining the entity's data + primary image + Toriyama SVG + linked media provenance (`embed=1` inlines the image as base64 for offline viewing).
- Windows / macOS / Linux CLI (avoids Windows PowerShell `curl` alias issues):
  - `bunx @aphrody-labs/shenron-client health`
  - `bunx @aphrody-labs/shenron-client context character son-goku`
  - `bunx @aphrody-labs/shenron-client compose character son-goku --layout sheet --embed --out goku-sheet.svg`
  - `bunx @aphrody-labs/shenron-client svg dragon-ball --stars 4 --out db4.svg`
