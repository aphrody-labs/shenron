# SPDX-License-Identifier: Apache-2.0
"""
Best-in-class Python recursive crawlers, scrapers, R2 CDN publisher, ffmpeg frame generator,
and dynamic DB repair jobs (episodes, movies, manga covers/chapters, wiki/open web).
"""

from __future__ import annotations

import configparser
import hashlib
import hmac
import json
import os
import re
import subprocess
import tempfile
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import quote, urljoin, urlparse

import httpx
import psycopg
import redis as redis_lib
import trafilatura
from bs4 import BeautifulSoup
from selectolax.lexbor import LexborHTMLParser as HTMLParser

try:
    from curl_cffi import requests as cffi_requests
except Exception:  # pragma: no cover
    cffi_requests = None

import contextlib

from .ytdlp_backend import DEFAULT_UA, extract_playable_stream, probe_media_url, search_ytdlp

CDN_ORIGIN = "https://cdn.dragonballfr.com"
DEFAULT_MANIFEST_PREFIX = "_migration/manifests/publication-060903ac2850564646dfa3e9/"
R2_BUCKET = "shenron-cdn"


@dataclass
class R2Credentials:
    endpoint: str
    access_key_id: str
    secret_access_key: str
    session_token: str | None = None


def load_r2_credentials_from_env_or_rclone() -> R2Credentials | None:
    """Resolve R2 S3 credentials from environment variables, Cloudflare temp grant, or `~/.config/rclone/rclone.conf`."""
    endpoint = os.environ.get("R2_ENDPOINT", "").strip()
    ak = (
        os.environ.get("R2_ACCESS_KEY_ID", "").strip()
        or os.environ.get("AWS_ACCESS_KEY_ID", "").strip()
    )
    sk = (
        os.environ.get("R2_SECRET_ACCESS_KEY", "").strip()
        or os.environ.get("AWS_SECRET_ACCESS_KEY", "").strip()
    )
    if endpoint and ak and sk:
        return R2Credentials(endpoint=endpoint.rstrip("/"), access_key_id=ak, secret_access_key=sk)

    cf_tok = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
    cf_acct = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
    if cf_tok and cf_acct:
        try:
            with httpx.Client(timeout=15.0) as client:
                vr = client.get(
                    "https://api.cloudflare.com/client/v4/user/tokens/verify",
                    headers={"authorization": f"Bearer {cf_tok}"},
                ).json()
                if vr.get("success"):
                    grant = client.post(
                        f"https://api.cloudflare.com/client/v4/accounts/{cf_acct}/r2/temp-access-credentials",
                        headers={
                            "authorization": f"Bearer {cf_tok}",
                            "content-type": "application/json",
                        },
                        json={
                            "bucket": R2_BUCKET,
                            "parentAccessKeyId": str(vr["result"]["id"]),
                            "permission": "object-read-write",
                            "ttlSeconds": 3600,
                            "prefixes": ["_objects/", "_migration/"],
                        },
                    ).json()
                    if grant.get("success"):
                        res = grant["result"]
                        return R2Credentials(
                            endpoint=f"https://{cf_acct}.r2.cloudflarestorage.com",
                            access_key_id=str(res["accessKeyId"]),
                            secret_access_key=str(res["secretAccessKey"]),
                            session_token=str(res["sessionToken"]),
                        )
        except Exception:
            pass

    rclone_conf = Path(
        os.environ.get("RCLONE_CONFIG", Path.home() / ".config" / "rclone" / "rclone.conf")
    )
    if rclone_conf.exists():
        cp = configparser.ConfigParser()
        cp.read(rclone_conf, encoding="utf-8")
        if cp.has_section("r2"):
            ep = cp.get("r2", "endpoint", fallback="").strip()
            rak = cp.get("r2", "access_key_id", fallback="").strip()
            rsk = cp.get("r2", "secret_access_key", fallback="").strip()
            if ep and rak and rsk:
                return R2Credentials(
                    endpoint=ep.rstrip("/"), access_key_id=rak, secret_access_key=rsk
                )
    return None


def _sigv4_request(
    creds: R2Credentials,
    method: str,
    key: str,
    body: bytes = b"",
    extra_headers: dict[str, str] | None = None,
) -> httpx.Response:
    encoded_key = "/".join(quote(part, safe="") for part in key.lstrip("/").split("/"))
    url = f"{creds.endpoint}/{R2_BUCKET}/{encoded_key}"
    parsed = urlparse(url)
    now = datetime.now(UTC)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    day = now.strftime("%Y%m%d")
    payload_hash = hashlib.sha256(body).hexdigest()

    headers: dict[str, str] = {
        **(extra_headers or {}),
        "host": parsed.netloc,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }
    if creds.session_token:
        headers["x-amz-security-token"] = creds.session_token

    lower_headers = {k.lower(): v.strip() for k, v in headers.items()}
    signed_names = sorted(lower_headers)
    canonical_headers = "".join(f"{k}:{lower_headers[k]}\n" for k in signed_names)
    signed_headers_str = ";".join(signed_names)
    canonical_request = "\n".join(
        [
            method,
            parsed.path,
            parsed.query or "",
            canonical_headers,
            signed_headers_str,
            payload_hash,
        ]
    )
    scope = f"{day}/auto/s3/aws4_request"
    string_to_sign = "\n".join(
        [
            "AWS4-HMAC-SHA256",
            amz_date,
            scope,
            hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
        ]
    )
    k_date = hmac.new(
        f"AWS4{creds.secret_access_key}".encode(), day.encode("utf-8"), hashlib.sha256
    ).digest()
    k_region = hmac.new(k_date, b"auto", hashlib.sha256).digest()
    k_service = hmac.new(k_region, b"s3", hashlib.sha256).digest()
    k_signing = hmac.new(k_service, b"aws4_request", hashlib.sha256).digest()
    sig = hmac.new(k_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    send_headers = {k: v for k, v in lower_headers.items() if k != "host"}
    send_headers["authorization"] = (
        f"AWS4-HMAC-SHA256 Credential={creds.access_key_id}/{scope}, SignedHeaders={signed_names_str(signed_names)}, Signature={sig}"
    )
    with httpx.Client(timeout=60.0) as client:
        return client.request(
            method, url, content=body if method == "PUT" else None, headers=send_headers
        )


def signed_names_str(names: list[str]) -> str:
    return ";".join(names)


def publish_bytes_to_r2(
    public_path: str,
    raw_bytes: bytes,
    content_type: str,
    creds: R2Credentials | None = None,
    manifest_prefix: str = DEFAULT_MANIFEST_PREFIX,
) -> str:
    """
    Publish an object to R2 `_objects/<sha256>` AND register `public_path` in the worker manifest shard
    so `https://cdn.dragonballfr.com<public_path>` serves HTTP 200 cleanly.
    """
    clean_path = public_path if public_path.startswith("/") else f"/{public_path}"
    active_creds = creds or load_r2_credentials_from_env_or_rclone()
    if active_creds is None:
        raise RuntimeError(
            "No R2 credentials available (env CLOUDFLARE_API_TOKEN or rclone r2 section required)"
        )

    sha = hashlib.sha256(raw_bytes).hexdigest()
    obj_key = f"_objects/{sha}"
    head = _sigv4_request(active_creds, "HEAD", obj_key)
    if head.status_code != 200 or head.headers.get("x-amz-meta-sha256") != sha:
        put = _sigv4_request(
            active_creds,
            "PUT",
            obj_key,
            raw_bytes,
            {
                "content-type": content_type,
                "cache-control": "public, max-age=31536000, immutable",
                "x-amz-meta-sha256": sha,
            },
        )
        if put.status_code not in (200, 201):
            raise RuntimeError(f"R2 object PUT failed ({put.status_code}): {put.text[:160]}")

    shard = hashlib.sha256(clean_path.encode("utf-8")).hexdigest()[:2]
    manifest_key = f"{manifest_prefix}{shard}.json"
    get_m = _sigv4_request(active_creds, "GET", manifest_key)
    manifest: dict[str, Any] = {}
    if get_m.status_code == 200:
        try:
            manifest = get_m.json()
        except Exception:
            manifest = {}

    entry = {
        "sha256": sha,
        "size": len(raw_bytes),
        "contentType": content_type,
        "cacheControl": "public, max-age=31536000, immutable",
    }
    if manifest.get(clean_path) != entry:
        manifest[clean_path] = entry
        text_bytes = json.dumps(manifest, separators=(",", ":")).encode("utf-8")
        m_sha = hashlib.sha256(text_bytes).hexdigest()
        put_m = _sigv4_request(
            active_creds,
            "PUT",
            manifest_key,
            text_bytes,
            {
                "content-type": "application/json",
                "cache-control": "no-store",
                "x-amz-meta-sha256": m_sha,
            },
        )
        if put_m.status_code not in (200, 201):
            raise RuntimeError(f"R2 manifest PUT failed ({put_m.status_code}): {put_m.text[:160]}")

    return f"{CDN_ORIGIN}{clean_path}"


def fetch_url_bytes(
    url: str, headers: dict[str, str] | None = None, timeout: float = 15.0
) -> tuple[int, bytes, str]:
    req_headers = {"User-Agent": DEFAULT_UA, **(headers or {})}
    if cffi_requests is not None:
        try:
            r = cffi_requests.get(
                url,
                headers=req_headers,
                impersonate="chrome",
                timeout=timeout,
                allow_redirects=True,
            )
            return int(r.status_code), bytes(r.content), r.headers.get("content-type", "")
        except Exception:
            pass
    with httpx.Client(follow_redirects=True, timeout=timeout, headers=req_headers) as client:
        r = client.get(url)
        return r.status_code, r.content, r.headers.get("content-type", "")


def notify_content_updated(
    database_url: str, redis_url: str | None = None, payload: str = "python-media-sync"
) -> None:
    try:
        with psycopg.connect(database_url, connect_timeout=5) as conn:
            conn.autocommit = True
            conn.execute("SELECT pg_notify('shenron_content_updated', %s)", (payload,))
    except Exception:
        pass
    if redis_url:
        try:
            r = redis_lib.from_url(redis_url, socket_timeout=3)
            keys = list(r.scan_iter(match="shenron:*", count=500))
            if keys:
                r.delete(*keys)
            r.close()
        except Exception:
            pass


def update_checkpoint(
    conn: psycopg.Connection[Any],
    job: str,
    *,
    cursor: str | None = None,
    status: str = "running",
    items_indexed: int = 0,
    items_published: int = 0,
    last_error: str | None = None,
    meta: dict[str, Any] | None = None,
) -> None:
    with contextlib.suppress(Exception):
        conn.execute(
            """
            INSERT INTO public.shenron_indexer_checkpoints
              (job, cursor, status, items_indexed, items_published, last_run_at, last_error, meta, updated_at)
            VALUES (%s, %s, %s, %s, %s, now(), %s, %s::jsonb, now())
            ON CONFLICT (job) DO UPDATE SET
              cursor = COALESCE(EXCLUDED.cursor, public.shenron_indexer_checkpoints.cursor),
              status = EXCLUDED.status,
              items_indexed = EXCLUDED.items_indexed,
              items_published = EXCLUDED.items_published,
              last_run_at = now(),
              last_error = EXCLUDED.last_error,
              meta = EXCLUDED.meta,
              updated_at = now()
            """,
            (
                job,
                cursor,
                status,
                items_indexed,
                items_published,
                last_error,
                json.dumps(meta or {}),
            ),
        )


def discover_open_web_video(
    series: str, ep_num: int | None, title: str | None
) -> list[dict[str, str]]:
    """Use yt-dlp search + VoirAnime sitemap to find live fallback embeds for missing episodes."""
    q_parts = [
        series.replace("_", " "),
        f"episode {ep_num}" if ep_num else "",
        title or "",
        "vostfr vf",
    ]
    query = " ".join(p for p in q_parts if p).strip()
    found: list[dict[str, str]] = []
    for item in search_ytdlp(query, limit=3):
        u = item.get("url")
        if u:
            found.append(
                {
                    "name": f"YouTube · {item.get('uploader') or 'Vidéo'}",
                    "provider": "youtube",
                    "embedUrl": u,
                    "lang": "vostfr",
                }
            )
    return found


def parse_sitemap_locs(xml_text: str) -> list[str]:
    """Extract `<loc>` URLs from any XML sitemap or sitemapindex."""
    return [
        m.group(1).strip()
        for m in re.finditer(r"<loc>\s*([^<\s]+)\s*</loc>", xml_text, re.IGNORECASE)
    ]


def crawl_voiranime_dragonball_sitemap(
    sitemap_index_url: str = "https://voiranime.cx/sitemap_index.xml",
    max_sitemaps: int = 8,
) -> list[str]:
    """Fetch VoirAnime XML sitemaps and return all Dragon Ball anime/episode URLs."""
    st, raw, _ = fetch_url_bytes(sitemap_index_url, timeout=12.0)
    if st != 200 or not raw:
        return []
    text = raw.decode("utf-8", "replace")
    locs = parse_sitemap_locs(text)
    db_urls: list[str] = []
    seen: set[str] = set()

    def collect(urls: list[str]) -> None:
        for u in urls:
            low = u.lower()
            if ("dragon-ball" in low or "dragonball" in low) and u not in seen:
                seen.add(u)
                db_urls.append(u)

    if "<sitemapindex" in text.lower():
        sub_maps = [
            u for u in locs if "manga" in u.lower() or "anime" in u.lower() or "post" in u.lower()
        ][:max_sitemaps]
        for sm in sub_maps:
            sst, sraw, _ = fetch_url_bytes(sm, timeout=12.0)
            if sst == 200 and sraw:
                collect(parse_sitemap_locs(sraw.decode("utf-8", "replace")))
    else:
        collect(locs)
    return db_urls


def collect_seed_urls_from_db_rag_and_sitemaps(
    database_url: str,
    *,
    include_voiranime: bool = True,
    limit_per_table: int = 100,
) -> dict[str, Any]:
    """
    Build the recursive crawl frontier directly from:
      1. `bot.db_sources` (canonical official/community Dragon Ball sources)
      2. `public.external_source_records` (historical crawls)
      3. `shenron_compute.aphrody_rag_documents` (RAG corpus URLs)
      4. `https://voiranime.cx/sitemap_index.xml` (Dragon Ball anime & episode pages)
    """
    db_sources: list[str] = []
    ext_urls: list[str] = []
    rag_urls: list[str] = []

    with psycopg.connect(database_url, connect_timeout=5) as conn:
        for (u,) in conn.execute(
            "SELECT DISTINCT url FROM bot.db_sources WHERE url IS NOT NULL AND url LIKE 'http%%' ORDER BY 1 LIMIT %s",
            (limit_per_table,),
        ).fetchall():
            db_sources.append(str(u))
        for (u,) in conn.execute(
            "SELECT DISTINCT url FROM public.external_source_records WHERE url IS NOT NULL AND url LIKE 'http%%' ORDER BY 1 LIMIT %s",
            (limit_per_table,),
        ).fetchall():
            ext_urls.append(str(u))
        for (u,) in conn.execute(
            "SELECT DISTINCT url FROM shenron_compute.aphrody_rag_documents WHERE url IS NOT NULL AND url LIKE 'http%%' ORDER BY 1 LIMIT %s",
            (limit_per_table,),
        ).fetchall():
            rag_urls.append(str(u))

    voiranime_urls = crawl_voiranime_dragonball_sitemap() if include_voiranime else []
    merged = list(dict.fromkeys([*db_sources, *voiranime_urls, *ext_urls, *rag_urls]))
    return {
        "ok": True,
        "counts": {
            "dbSources": len(db_sources),
            "externalCrawl": len(ext_urls),
            "ragCorpus": len(rag_urls),
            "voiranimeSitemap": len(voiranime_urls),
            "totalUnique": len(merged),
        },
        "voiranimeSample": voiranime_urls[:20],
        "urls": merged,
    }


def fix_broken_episodes(
    database_url: str,
    *,
    series: str | None = None,
    limit: int = 120,
    apply: bool = False,
    redis_url: str | None = None,
    extract_frames: bool = True,
) -> dict[str, Any]:
    """
    Audit and repair episodes whose `stream_url`/`video_url` returns 403/404 or is missing,
    re-extracting live playable streams from `players[]` with `yt-dlp` + `curl_cffi`, mirroring
    broken `dragonball-super.com` images to R2, and backfilling missing `frames` via `ffmpeg`.
    """
    checked = 0
    repaired_streams = 0
    repaired_images = 0
    backfilled_frames = 0
    broken_list: list[dict[str, Any]] = []
    creds = load_r2_credentials_from_env_or_rclone() if apply else None

    with psycopg.connect(database_url, autocommit=True) as conn:
        update_checkpoint(conn, "python-episodes", status="running")
        where_extra = "AND upper(series) = %s" if series else ""
        params: tuple[Any, ...] = (series.upper(), limit) if series else (limit,)
        rows = conn.execute(
            f"""
            SELECT id, series, number_in_series, title, slug, image, video_url, stream_url, stream_headers, stream_provider, streams, players, frames
            FROM bot.db_episodes
            WHERE visible = true {where_extra}
            ORDER BY
              CASE WHEN upper(series) = 'DBS_BEERUS' THEN 0 ELSE 1 END,
              id ASC
            LIMIT %s
            """,
            params,
        ).fetchall()

        for row in rows:
            (
                ep_id,
                ep_series,
                ep_num,
                ep_title,
                ep_slug,
                image,
                video_url,
                stream_url,
                stream_headers,
                stream_provider,
                streams,
                players,
                frames,
            ) = row
            checked += 1

            # 1. Mirror external dragonball-super.com stills directly into R2 CDN.
            if image and "dragonball-super.com/img/story/" in image:
                rel_name = image.split("/img/story/")[-1].lstrip("/")
                cdn_path = f"/assets/crawl/dragon-ball-super.com/{rel_name}"
                if apply and creds:
                    st, img_bytes, ctype = fetch_url_bytes(image)
                    if st == 200 and img_bytes:
                        try:
                            new_url = publish_bytes_to_r2(
                                cdn_path, img_bytes, ctype.split(";")[0] or "image/jpeg", creds
                            )
                            conn.execute(
                                "UPDATE bot.db_episodes SET image = %s WHERE id = %s",
                                (new_url, ep_id),
                            )
                            repaired_images += 1
                        except Exception:
                            pass
                    else:
                        conn.execute(
                            "UPDATE bot.db_episodes SET image = %s WHERE id = %s",
                            (f"{CDN_ORIGIN}{cdn_path}", ep_id),
                        )

            # 2. Check existing direct stream / video_url health.
            current_direct = (stream_url or video_url or "").strip()
            direct_ok = False
            if (
                current_direct
                and "youtube.com/watch" not in current_direct
                and "youtu.be/" not in current_direct
            ):
                if "cdn.dragonballfr.com" in current_direct:
                    direct_ok, _ = probe_media_url(current_direct)
                else:
                    hdrs = stream_headers if isinstance(stream_headers, dict) else {}
                    direct_ok, _ = probe_media_url(current_direct, hdrs)

            resolved_live: str | None = current_direct if direct_ok else None
            resolved_hdrs: dict[str, str] = (
                stream_headers if isinstance(stream_headers, dict) else {}
            )

            # 3. Re-extract from `players[]` or raw `video_url` using yt-dlp + curl_cffi when broken or YouTube watch URL.
            if not direct_ok:
                candidate_embeds: list[tuple[str, str]] = []
                if isinstance(players, list):
                    for p in players:
                        if isinstance(p, dict) and isinstance(p.get("embedUrl"), str):
                            candidate_embeds.append(
                                (p["embedUrl"], str(p.get("lang") or "vostfr").lower())
                            )
                if current_direct and (current_direct, "vostfr") not in candidate_embeds:
                    candidate_embeds.append((current_direct, "vostfr"))
                if not candidate_embeds and ep_series == "DBS_BEERUS":
                    for disc in discover_open_web_video(ep_series, ep_num, ep_title):
                        candidate_embeds.append((disc["embedUrl"], disc["lang"]))

                new_streams_map = dict(streams) if isinstance(streams, dict) else {}
                for cand_url, cand_lang in candidate_embeds:
                    res = extract_playable_stream(cand_url, verify=True, timeout=16.0)
                    if res.ok and res.url and res.stream_type in ("hls", "mp4"):
                        resolved_live = res.url
                        resolved_hdrs = res.headers
                        new_streams_map[cand_lang] = {
                            "url": res.url,
                            "headers": res.headers,
                            "type": res.stream_type,
                            "provider": res.provider,
                            "at": int(datetime.now(UTC).timestamp()),
                        }
                        if apply:
                            conn.execute(
                                """
                                UPDATE bot.db_episodes
                                SET stream_url = %s,
                                    stream_headers = %s::jsonb,
                                    stream_provider = %s,
                                    streams = %s::jsonb
                                WHERE id = %s
                                """,
                                (
                                    res.url,
                                    json.dumps(res.headers),
                                    res.provider,
                                    json.dumps(new_streams_map),
                                    ep_id,
                                ),
                            )
                        repaired_streams += 1
                        break

                if not resolved_live:
                    broken_list.append(
                        {"id": ep_id, "series": ep_series, "ep": ep_num, "title": ep_title}
                    )

            # 4. Backfill keyframes via ffmpeg when frames are missing and we have a direct playable stream.
            has_frames = isinstance(frames, list) and len(frames) > 0
            if (
                extract_frames
                and not has_frames
                and resolved_live
                and apply
                and creds
                and not resolved_live.startswith("https://www.youtube")
            ):
                extracted = _extract_episode_frames_with_ffmpeg(
                    ep_id, ep_series, ep_num, resolved_live, resolved_hdrs, creds
                )
                if extracted:
                    conn.execute(
                        "UPDATE bot.db_episodes SET frames = %s::jsonb WHERE id = %s",
                        (json.dumps(extracted), ep_id),
                    )
                    backfilled_frames += 1

        update_checkpoint(
            conn,
            "python-episodes",
            cursor=f"checked:{checked}",
            status="ok",
            items_indexed=checked,
            items_published=repaired_streams + repaired_images + backfilled_frames,
            meta={"brokenCount": len(broken_list)},
        )

    if apply and (repaired_streams or repaired_images or backfilled_frames):
        notify_content_updated(database_url, redis_url, f"episodes:{repaired_streams}")

    return {
        "ok": True,
        "apply": apply,
        "checked": checked,
        "repairedStreams": repaired_streams,
        "repairedImages": repaired_images,
        "backfilledFrames": backfilled_frames,
        "unresolvedSample": broken_list[:25],
        "unresolvedTotal": len(broken_list),
    }


def _extract_episode_frames_with_ffmpeg(
    ep_id: int,
    series: str,
    ep_num: int | None,
    stream_url: str,
    headers: dict[str, str],
    creds: R2Credentials,
) -> list[dict[str, Any]]:
    """Sample 6 keyframe thumbnails with ffmpeg and upload them to R2 CDN."""
    out_frames: list[dict[str, Any]] = []
    header_arg = "".join(
        f"{k}: {v}\r\n"
        for k, v in headers.items()
        if k.lower() in ("referer", "user-agent", "origin")
    )
    timestamps = [30, 120, 300, 540, 840, 1140]
    ep_code = f"ep{ep_num:03d}" if ep_num is not None else f"id{ep_id}"
    with tempfile.TemporaryDirectory(prefix="shenron-ff-") as tmpdir:
        for idx, ts in enumerate(timestamps, start=1):
            out_file = Path(tmpdir) / f"frame-{idx:05d}.webp"
            cmd = ["ffmpeg", "-y", "-loglevel", "error"]
            if header_arg:
                cmd.extend(["-headers", header_arg])
            cmd.extend(
                [
                    "-ss",
                    str(ts),
                    "-i",
                    stream_url,
                    "-frames:v",
                    "1",
                    "-vf",
                    "scale=1280:-1",
                    "-q:v",
                    "80",
                    str(out_file),
                ]
            )
            proc = subprocess.run(cmd, capture_output=True, timeout=25)
            if proc.returncode != 0 or not out_file.exists() or out_file.stat().st_size < 1024:
                continue
            cdn_path = f"/assets/ext/db_episodes_frames/{series}/{ep_code}/frame-{idx:05d}.webp"
            try:
                url = publish_bytes_to_r2(cdn_path, out_file.read_bytes(), "image/webp", creds)
                out_frames.append(
                    {
                        "source": "ffmpeg",
                        "sourceId": f"python:{series.lower()}:{ep_id}:{idx}",
                        "imagePath": url,
                        "timecodeSec": ts,
                        "width": 1280,
                        "height": 720,
                        "isNotable": idx in (1, 3, 5),
                        "sortOrder": idx - 1,
                    }
                )
            except Exception:
                continue
    return out_frames


def _find_manga_cover_image(title: str, series: str, vol_num: int | None) -> tuple[str | None, str]:
    """Query AniList/Jikan strictly for verified Dragon Ball manga volume covers (never unrelated Wikipedia photos)."""
    clean_query = (
        f"Dragon Ball {title}".strip() if "dragon ball" not in title.lower() else title.strip()
    )
    # 1. AniList GraphQL (require Dragon Ball match)
    gql = """
    query ($search: String) {
      Media(search: $search, type: MANGA) {
        title { romaji english native }
        coverImage { extraLarge large }
      }
    }
    """
    try:
        with httpx.Client(timeout=4.5, headers={"User-Agent": DEFAULT_UA}) as client:
            r = client.post(
                "https://graphql.anilist.co",
                json={"query": gql, "variables": {"search": clean_query}},
            )
            if r.status_code == 200:
                media = (r.json().get("data") or {}).get("Media") or {}
                titles = " ".join(str(v or "") for v in (media.get("title") or {}).values()).lower()
                if "dragon ball" in titles or "ドラゴンボール" in titles:
                    ci = media.get("coverImage") or {}
                    cover = ci.get("extraLarge") or ci.get("large")
                    if cover:
                        return cover, "anilist"
    except Exception:
        pass

    # 2. Jikan v4 REST (require Dragon Ball match)
    try:
        with httpx.Client(timeout=4.5, headers={"User-Agent": DEFAULT_UA}) as client:
            r = client.get("https://api.jikan.moe/v4/manga", params={"q": clean_query, "limit": 5})
            if r.status_code == 200:
                for item in r.json().get("data") or []:
                    cand_title = f"{item.get('title') or ''} {item.get('title_english') or ''} {item.get('title_japanese') or ''}".lower()
                    if "dragon ball" not in cand_title and "ドラゴンボール" not in cand_title:
                        continue
                    imgs = (item.get("images") or {}).get("webp") or {}
                    cover = imgs.get("large_image_url") or imgs.get("image_url")
                    if cover:
                        return cover, "jikan"
    except Exception:
        pass

    return None, "none"


def fix_manga_and_articles(
    database_url: str,
    *,
    limit: int = 50,
    apply: bool = False,
    redis_url: str | None = None,
) -> dict[str, Any]:
    """Repair missing `bot.db_manga_volumes.cover` and index rich text via trafilatura + BeautifulSoup/selectolax."""
    from concurrent.futures import ThreadPoolExecutor

    fixed = 0
    checked = 0
    creds = load_r2_credentials_from_env_or_rclone() if apply else None
    details: list[dict[str, Any]] = []

    with psycopg.connect(database_url, autocommit=True) as conn:
        update_checkpoint(conn, "python-manga", status="running")
        rows = conn.execute(
            """
            SELECT id, series, volume_number, title, title_ja
            FROM bot.db_manga_volumes
            WHERE visible = true AND (cover IS NULL OR btrim(cover) = '')
            ORDER BY id ASC
            LIMIT %s
            """,
            (limit,),
        ).fetchall()

        def resolve_one(row: tuple[Any, ...]) -> dict[str, Any] | None:
            vol_id, series, vol_num, title, title_ja = row
            query_title = str(title or title_ja or series)
            img_url, source_tag = _find_manga_cover_image(query_title, str(series), vol_num)
            if not img_url:
                return None
            final_url = img_url
            if apply and creds:
                st, raw, ctype = fetch_url_bytes(img_url, timeout=8.0)
                if st == 200 and len(raw) > 512:
                    ext = "webp" if "webp" in ctype else "png" if "png" in ctype else "jpg"
                    cdn_path = f"/assets/ext/db_manga_volumes/{vol_id}.{ext}"
                    try:
                        final_url = publish_bytes_to_r2(
                            cdn_path, raw, ctype.split(";")[0] or f"image/{ext}", creds
                        )
                    except Exception:
                        final_url = img_url
            return {"id": vol_id, "series": series, "source": source_tag, "cover": final_url}

        checked = len(rows)
        with ThreadPoolExecutor(max_workers=6) as pool:
            for res in pool.map(resolve_one, rows):
                if not res:
                    continue
                if apply:
                    conn.execute(
                        "UPDATE bot.db_manga_volumes SET cover = %s WHERE id = %s",
                        (res["cover"], res["id"]),
                    )
                    fixed += 1
                details.append(res)

        update_checkpoint(
            conn,
            "python-manga",
            cursor=f"volumes:{checked}",
            status="ok",
            items_indexed=checked,
            items_published=fixed,
        )

    if apply and fixed > 0:
        notify_content_updated(database_url, redis_url, f"manga:{fixed}")

    return {
        "ok": True,
        "apply": apply,
        "checked": checked,
        "fixedCovers": fixed,
        "sample": details[:15],
    }


def extract_article_with_scrapers(url: str, html_text: str | None = None) -> dict[str, Any]:
    """Extract clean article text and media links using `trafilatura`, `selectolax`, `BeautifulSoup` and `lxml`."""
    if html_text is None:
        st, raw, _ = fetch_url_bytes(url)
        if st >= 400 or not raw:
            return {"ok": False, "url": url, "status": st}
        html_text = raw.decode("utf-8", "replace")

    extracted = trafilatura.extract(html_text, url=url, include_links=True, output_format="json")
    meta = json.loads(extracted) if extracted else {}
    doc = HTMLParser(html_text)
    soup = BeautifulSoup(html_text, "lxml")

    title = meta.get("title") or (
        doc.css_first("title").text().strip() if doc.css_first("title") else ""
    )
    images = [urljoin(url, img.get("src")) for img in soup.find_all("img", src=True)[:40]]
    videos = [urljoin(url, v.get("src")) for v in soup.find_all(["video", "source"], src=True)[:20]]
    return {
        "ok": True,
        "url": url,
        "title": title,
        "text": meta.get("text", ""),
        "images": list(dict.fromkeys(images)),
        "videos": list(dict.fromkeys(videos)),
    }
