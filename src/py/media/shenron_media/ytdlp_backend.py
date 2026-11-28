# SPDX-License-Identifier: Apache-2.0
"""Complete yt-dlp + TLS-impersonated HTML5/JS embed stream extractor and validator."""

from __future__ import annotations

import os
import re
from dataclasses import asdict, dataclass, field
from typing import Any
from urllib.parse import parse_qs, urljoin, urlparse

import yt_dlp
from selectolax.lexbor import LexborHTMLParser as HTMLParser

try:
    from curl_cffi import requests as cffi_requests
except Exception:  # pragma: no cover
    cffi_requests = None

import httpx

DEFAULT_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36"
)

STREAM_URL_RE = re.compile(
    r"""(?P<q>["'])(?P<url>https?://[^"'\\\s<>]+?\.(?:m3u8|mp4|mpd)(?:\?[^"'\\\s<>]*)?)(?P=q)""",
    re.IGNORECASE,
)
SRC_ATTR_RE = re.compile(
    r"""(?:file|src|source|hls|url)\s*:\s*(?P<q>["'])(?P<url>https?://[^"'\\\s<>]+)(?P=q)""",
    re.IGNORECASE,
)
PACKED_RE = re.compile(
    r"""eval\(function\(p,a,c,k,e,[dr]\)\{.*?return\s+p\}\('(?P<p>(?:\\.|[^'])*)',\s*(?P<a>\d+),\s*(?P<c>\d+),\s*'(?P<k>(?:\\.|[^'])*)'\.split\('\|'\)""",
    re.DOTALL,
)
YT_ERR_URL_RE = re.compile(
    r"(https?://[^\s'\"<>]+?\.(?:m3u8|mp4)(?:\?[^\s'\"<>]*)?)", re.IGNORECASE
)


@dataclass
class ResolvedMediaResult:
    ok: bool
    url: str | None = None
    stream_type: str = "hls"  # "hls" | "mp4" | "embed"
    headers: dict[str, str] = field(default_factory=dict)
    provider: str = "yt-dlp"
    extractor: str | None = None
    title: str | None = None
    duration_sec: int | None = None
    subtitles: list[dict[str, str]] = field(default_factory=list)
    http_status: int | None = None
    error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def normalize_youtube_embed(raw_url: str) -> str | None:
    """Return a clean privacy-enhanced embed URL if `raw_url` points to YouTube."""
    try:
        parsed = urlparse(raw_url)
    except Exception:
        return None
    host = parsed.hostname.lower() if parsed.hostname else ""
    vid = ""
    if host == "youtu.be":
        vid = parsed.path.lstrip("/").split("/")[0]
    elif host.endswith(("youtube.com", "youtube-nocookie.com")):
        if parsed.path.startswith("/embed/"):
            vid = parsed.path[len("/embed/") :].split("/")[0]
        elif parsed.path.startswith("/shorts/"):
            vid = parsed.path[len("/shorts/") :].split("/")[0]
        else:
            vid = parse_qs(parsed.query).get("v", [""])[0]
    if not vid or not re.fullmatch(r"[A-Za-z0-9_-]{6,20}", vid):
        return None
    return f"https://www.youtube-nocookie.com/embed/{vid}?rel=0"


def _base36(n: int) -> str:
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    if n == 0:
        return "0"
    out = []
    while n > 0:
        n, rem = divmod(n, 36)
        out.append(digits[rem])
    return "".join(reversed(out))


def _encode_radix(c: int, radix: int) -> str:
    prefix = "" if c < radix else _encode_radix(c // radix, radix)
    rem = c % radix
    return prefix + (chr(rem + 29) if rem > 35 else _base36(rem))


def unpack_packer_js(html_text: str) -> list[str]:
    """Decode Dean Edwards `eval(function(p,a,c,k,e,d)...)` packed blocks used by video embeds."""
    unpacked: list[str] = []
    for m in PACKED_RE.finditer(html_text):
        p = m.group("p").replace("\\'", "'").replace("\\\\", "\\")
        a = int(m.group("a"))
        c = int(m.group("c"))
        symtab = m.group("k").split("|")

        # Replace base-a tokens bounded cleanly across word characters.
        table: dict[str, str] = {}
        while c > 0:
            c -= 1
            key = _encode_radix(c, a)
            if c < len(symtab) and symtab[c]:
                table[key] = symtab[c]
        if table:
            decoded = re.sub(
                r"\b\w+\b",
                lambda tok, mapping=table: mapping.get(tok.group(0), tok.group(0)),
                p,
            )
            unpacked.append(decoded)
    return unpacked


def _http_get_text(
    url: str, headers: dict[str, str] | None = None, timeout: float = 12.0
) -> tuple[int, str, str]:
    req_headers = {"User-Agent": DEFAULT_UA, **(headers or {})}
    if cffi_requests is not None:
        try:
            resp = cffi_requests.get(
                url,
                headers=req_headers,
                impersonate="chrome",
                timeout=timeout,
                allow_redirects=True,
            )
            return resp.status_code, resp.text, str(resp.url)
        except Exception:
            pass
    with httpx.Client(follow_redirects=True, timeout=timeout, headers=req_headers) as client:
        resp = client.get(url)
        return resp.status_code, resp.text, str(resp.url)


def probe_media_url(
    url: str, headers: dict[str, str] | None = None, timeout: float = 8.0
) -> tuple[bool, int]:
    """Verify an extracted HLS/MP4 URL is actually readable (`200`/`206`) with the given headers."""
    is_manifest = ".m3u8" in url.lower() or ".mpd" in url.lower()
    req_headers: dict[str, str] = {"User-Agent": DEFAULT_UA, **(headers or {})}
    if not is_manifest:
        req_headers.setdefault("Range", "bytes=0-1023")
    try:
        if cffi_requests is not None:
            resp = cffi_requests.get(
                url,
                headers=req_headers,
                impersonate="chrome",
                timeout=timeout,
                allow_redirects=True,
            )
            status = int(resp.status_code)
            if status in (200, 206):
                if (
                    is_manifest
                    and "#EXTM3U" not in resp.text[:2048]
                    and "<MPD" not in resp.text[:2048]
                ):
                    return False, status
                return True, status
            if status != 403 and status != 405:
                return False, status
        with httpx.Client(follow_redirects=True, timeout=timeout, headers=req_headers) as client:
            resp = client.get(url)
            status = int(resp.status_code)
            if status in (200, 206):
                if (
                    is_manifest
                    and "#EXTM3U" not in resp.text[:2048]
                    and "<MPD" not in resp.text[:2048]
                ):
                    return False, status
                return True, status
            return False, status
    except Exception:
        return False, 0


def _probe_with_referer_variants(
    media_url: str,
    embed_url: str,
    upstream_headers: dict[str, str] | None = None,
) -> tuple[bool, int, dict[str, str]]:
    """Try clean Referer/Origin permutations required by anime HLS CDNs (vidmoly, sibnet, sendvid)."""
    parsed = urlparse(embed_url)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    variants: list[dict[str, str]] = [
        {
            "Referer": f"{origin}/",
            "Origin": origin,
            "User-Agent": DEFAULT_UA,
            **(upstream_headers or {}),
        },
        {
            "Referer": embed_url,
            "Origin": origin,
            "User-Agent": DEFAULT_UA,
            **(upstream_headers or {}),
        },
        {"User-Agent": DEFAULT_UA},
    ]
    if "vidmoly" in parsed.netloc.lower():
        for alt in (
            "https://vidmoly.to",
            "https://vidmoly.me",
            "https://vidmoly.net",
            "https://vidmoly.biz",
        ):
            variants.append({"Referer": f"{alt}/", "Origin": alt, "User-Agent": DEFAULT_UA})
    last_status = 0
    for hdrs in variants:
        ok, status = probe_media_url(media_url, hdrs)
        last_status = status
        if ok:
            return True, status, hdrs
    return False, last_status, variants[0]


def _extract_candidates_from_html(embed_url: str, html_text: str) -> list[str]:
    candidates: list[str] = []
    seen: set[str] = set()

    def push(raw: str) -> None:
        clean = raw.strip().replace("\\/", "/")
        if not clean or clean.startswith(("data:", "blob:")):
            return
        abs_url = urljoin(embed_url, clean)
        if not abs_url.startswith(("http://", "https://")) or abs_url in seen:
            return
        seen.add(abs_url)
        candidates.append(abs_url)

    doc = HTMLParser(html_text)
    for node in doc.css("video source, video, source"):
        src = node.attributes.get("src")
        if src:
            push(src)

    corpus = [html_text, *unpack_packer_js(html_text)]
    for text in corpus:
        for m in STREAM_URL_RE.finditer(text):
            push(m.group("url"))
        for m in SRC_ATTR_RE.finditer(text):
            u = m.group("url")
            if any(ext in u.lower() for ext in (".m3u8", ".mp4", ".mpd", "/hls", "/v/")):
                push(u)

    # Prefer HLS master playlists then direct MP4.
    candidates.sort(key=lambda u: 0 if ".m3u8" in u.lower() else 1 if ".mp4" in u.lower() else 2)
    return candidates


def _provider_name(url: str, extractor: str | None = None) -> str:
    if extractor and extractor.lower() != "generic":
        return extractor.lower()
    host = (urlparse(url).hostname or "").lower()
    return host.removeprefix("www.").split(".")[0] or "yt-dlp"


def extract_playable_stream(
    target_url: str,
    upstream_headers: dict[str, str] | None = None,
    *,
    verify: bool = True,
    timeout: float = 18.0,
) -> ResolvedMediaResult:
    """
    Resolve a working direct HLS/MP4 stream (with required HTTP headers) using `yt-dlp`,
    falling back to `curl_cffi` + `selectolax` + JS unpacker for obfuscated anime embeds.
    """
    url = target_url.strip()
    if not url.startswith(("http://", "https://")):
        return ResolvedMediaResult(ok=False, error="Unsupported URL scheme")

    # Fast path if the caller already has a direct CDN media link.
    lower = url.lower()
    if (
        verify
        and any(ext in lower for ext in (".m3u8", ".mp4", ".webm"))
        and "dragonballfr.com" in lower
    ):
        ok, status = probe_media_url(url, upstream_headers)
        if ok:
            return ResolvedMediaResult(
                ok=True,
                url=url,
                stream_type="hls" if ".m3u8" in lower else "mp4",
                headers=dict(upstream_headers or {}),
                provider="shenron-cdn",
                http_status=status,
            )

    parsed = urlparse(url)
    origin_referer = f"{parsed.scheme}://{parsed.netloc}/"
    base_headers = {"Referer": origin_referer, "User-Agent": DEFAULT_UA, **(upstream_headers or {})}

    # 1. Run official yt-dlp Python library first.
    ydl_opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "noplaylist": True,
        "socket_timeout": max(5, int(timeout / 2)),
        "extract_flat": False,
        "format": "best[protocol*=m3u8][ext=mp4]/best[ext=mp4]/best",
        "http_headers": base_headers,
        "nocheckcertificate": os.environ.get("SHENRON_YTDLP_INSECURE") == "1",
    }
    error_messages: list[str] = []
    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            if isinstance(info, dict):
                direct_url = info.get("url")
                formats = info.get("formats") or []
                if not direct_url and isinstance(formats, list) and formats:
                    best = next(
                        (
                            f
                            for f in reversed(formats)
                            if f.get("url") and f.get("vcodec") != "none"
                        ),
                        formats[-1],
                    )
                    direct_url = best.get("url")
                if isinstance(direct_url, str) and direct_url.startswith(("http://", "https://")):
                    ext_headers = {**base_headers, **(info.get("http_headers") or {})}
                    is_hls = (
                        ".m3u8" in direct_url.lower()
                        or "m3u8" in str(info.get("protocol", "")).lower()
                    )
                    if not verify:
                        ok, status = True, 200
                    else:
                        ok, status = probe_media_url(direct_url, ext_headers)
                    if ok:
                        subs = []
                        for lang, items in (info.get("subtitles") or {}).items():
                            if isinstance(items, list) and items and items[0].get("url"):
                                subs.append(
                                    {
                                        "lang": str(lang),
                                        "label": str(lang).upper(),
                                        "src": str(items[0]["url"]),
                                    }
                                )
                        return ResolvedMediaResult(
                            ok=True,
                            url=direct_url,
                            stream_type="hls" if is_hls else "mp4",
                            headers=ext_headers,
                            provider=_provider_name(url, info.get("extractor_key")),
                            extractor=info.get("extractor_key"),
                            title=info.get("title"),
                            duration_sec=int(info["duration"]) if info.get("duration") else None,
                            subtitles=subs,
                            http_status=status,
                        )
    except Exception as exc:
        msg = str(exc)
        error_messages.append(msg)
        # Note: yt-dlp generic extractor often exposes an un-probed `master.m3u8?...` URL in its error trace
        # when the host requires the embed's Referer/Origin header!
        for found in YT_ERR_URL_RE.findall(msg):
            if verify:
                ok, status, working_headers = _probe_with_referer_variants(
                    found, url, upstream_headers
                )
                if not ok:
                    continue
            else:
                status, working_headers = 200, base_headers
            return ResolvedMediaResult(
                ok=True,
                url=found,
                stream_type="hls" if ".m3u8" in found.lower() else "mp4",
                headers=working_headers,
                provider=_provider_name(url),
                extractor="yt-dlp-trace",
                http_status=status,
            )

    # 2. Fallback: curl_cffi TLS-impersonating scrape + Dean Edwards JS unpacker.
    try:
        st, html_text, final_url = _http_get_text(url, base_headers, timeout=timeout)
        if st == 200 and html_text:
            candidates = _extract_candidates_from_html(final_url or url, html_text)
            for cand in candidates:
                if verify:
                    ok, status, working_headers = _probe_with_referer_variants(
                        cand, final_url or url, upstream_headers
                    )
                    if not ok:
                        continue
                else:
                    status, working_headers = (
                        200,
                        {"Referer": final_url or url, "User-Agent": DEFAULT_UA},
                    )
                return ResolvedMediaResult(
                    ok=True,
                    url=cand,
                    stream_type="hls" if ".m3u8" in cand.lower() else "mp4",
                    headers=working_headers,
                    provider=_provider_name(url, "embed-scraper"),
                    extractor="curl_cffi+selectolax",
                    http_status=status,
                )
    except Exception as exc:
        error_messages.append(str(exc))

    # 3. Clean YouTube embed normalization so browser DOM uses valid <iframe> instead of broken <video src=youtube.com/watch>.
    yt_embed = normalize_youtube_embed(url)
    if yt_embed:
        return ResolvedMediaResult(
            ok=True,
            url=yt_embed,
            stream_type="embed",
            headers={},
            provider="youtube",
            extractor="youtube-embed",
            error=" | ".join(error_messages) if error_messages else None,
        )

    return ResolvedMediaResult(
        ok=False,
        error=" | ".join(error_messages)[:400]
        if error_messages
        else "No playable stream extracted",
    )


def search_ytdlp(query: str, limit: int = 5) -> list[dict[str, Any]]:
    """Run a `ytsearch` metadata lookup through yt-dlp without downloading files."""
    opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "extract_flat": True,
        "socket_timeout": 12,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        res = ydl.extract_info(f"ytsearch{max(1, min(15, limit))}:{query}", download=False)
    entries = res.get("entries") if isinstance(res, dict) else []
    out: list[dict[str, Any]] = []
    for e in entries or []:
        if not isinstance(e, dict):
            continue
        video_id = e.get("id")
        u = e.get("url") or (f"https://www.youtube.com/watch?v={video_id}" if video_id else None)
        if not u:
            continue
        out.append(
            {
                "id": video_id,
                "title": e.get("title"),
                "url": u,
                "durationSec": e.get("duration"),
                "thumbnail": e.get("thumbnail"),
                "uploader": e.get("uploader"),
            }
        )
    return out
