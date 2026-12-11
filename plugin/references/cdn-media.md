# Shenron CDN, Images & Video Streaming Reference

Public media delivery across `https://cdn.dragonballfr.com` (Cloudflare Workers + R2) and `https://dragonballfr.com` image/video endpoints. All public media routes return `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, and `Accept-Ranges: bytes`.

## CDN Endpoints (`https://cdn.dragonballfr.com`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` / `HEAD` | `/health` | Plain-text health (`cdn ok`, `CORS: *`) |
| `GET` / `HEAD` | `/health.json` | Structured JSON health & feature capabilities (`range`, `etag`, `cors`, `zstd`, `br`, `hls`, `mp4`, `webp`, `avif`) |
| `GET` / `HEAD` | `/assets/wiki/{path}` | Wiki portraits, cards, and UI assets (`WebP`, `AVIF`, `PNG`, `JPEG`, `GIF`, `SVG`) |
| `GET` / `HEAD` | `/assets/ext/{path}` | Manga covers, databook plates, official HD artwork, 3D `.glb` models |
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

## SDK Usage (`@aphrody/shenron-client`)

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({ locale: "en" });

const imageUrl = client.cdn.url("assets/wiki/son-goku.webp");
const head = await client.cdn.head("assets/wiki/son-goku.webp");
const rangeBytes = await client.media.episodeVideoRange(875, { start: 0, end: 65535 });
const interviewUrl = client.media.interviewVideoUrl("toriyama-1995");
```
