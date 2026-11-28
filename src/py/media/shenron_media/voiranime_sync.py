# SPDX-License-Identifier: Apache-2.0
"""VoirAnime embed sync for every episode and film, with per-row snapshots and rollback.

Every UPDATE of `players` first stores the previous value in
`public.shenron_sync_snapshots` under a run id, so `rollback_run` can restore a whole
run, or a single series, without touching rows the run never changed.
"""

from __future__ import annotations

import json
import re
import time
from typing import Any
from urllib.parse import urlparse

import psycopg
from curl_cffi import requests
from selectolax.lexbor import LexborHTMLParser

from .crawlers import notify_content_updated, update_checkpoint

SITEMAP_INDEX = "https://voiranime.cx/sitemap_index.xml"
SOURCE = "voiranime.cx"

# VoirAnime numbers Kai and The Final Chapters as one run (167 pages); the database keeps
# 97 DBZ_KAI rows then 70 DBZ_KAI_FINAL rows (97 + 70 = 167).
KAI_SPLIT = 97

SERIES_SLUGS: dict[str, tuple[str, str]] = {
    "dragon-ball": ("DB", "vostfr"),
    "dragon-ball-vf": ("DB", "vf"),
    "dragon-ball-z": ("DBZ", "vostfr"),
    "dragon-ball-z-vf": ("DBZ", "vf"),
    "dragon-ball-gt": ("DBGT", "vostfr"),
    "dragon-ball-gt-vf": ("DBGT", "vf"),
    "dragon-ball-super": ("DBS", "vostfr"),
    "dragon-ball-super-vf": ("DBS", "vf"),
    "dragon-ball-kai": ("DBZ_KAI", "vostfr"),
    "dragon-ball-kai-vf": ("DBZ_KAI", "vf"),
    "dragon-ball-daima": ("DB_DAIMA", "vostfr"),
    "dragon-ball-daima-vf": ("DB_DAIMA", "vf"),
    "dragon-ball-super-beerus": ("DBS_BEERUS", "vostfr"),
    "dragon-ball-super-beerus-vf": ("DBS_BEERUS", "vf"),
    "super-dragon-ball-heroes": ("SDBH", "vostfr"),
}

_EMBED_RE = re.compile(
    r'https?://[^\s"\'<>\\]+(?:voembed|vidmoly|voe\.sx|sibnet|sendvid|my\.mail\.ru|ok\.ru|uqload|'
    r"filemoon|streamtape|dood|lulustream|myvi|vidoza|mixdrop|mp4upload|embed-)[^\s\"'<>\\]*",
    re.IGNORECASE,
)
_MOVIE_NOISE = {"movie", "film", "vf", "vostfr"}


def episode_number(episode_url: str, link_text: str = "") -> int | None:
    slug = episode_url.rstrip("/").split("/")[-1].lower()
    match = re.search(r"[-_](\d{1,3})(?:[-_](?:vostfr|vf|final|sp))?$", slug)
    if match:
        return int(match.group(1))
    fallback = re.search(r"\b(\d{1,3})\b", link_text)
    return int(fallback.group(1)) if fallback else None


def resolve_target(series_code: str, number: int) -> tuple[str, int]:
    """Map a VoirAnime (series, number) onto the database (series, number_in_series)."""
    if series_code == "DBZ_KAI" and number > KAI_SPLIT:
        return "DBZ_KAI_FINAL", number - KAI_SPLIT
    return series_code, number


def movie_tokens(slug: str) -> frozenset[str]:
    tokens = re.findall(r"[a-z0-9]+", slug.lower())
    return frozenset(t for t in tokens if t not in _MOVIE_NOISE and not t.isdigit())


def match_movie(voiranime_slug: str, movies: dict[str, int]) -> int | None:
    """Return the db_movies id whose slug tokens equal the VoirAnime slug tokens."""
    wanted = movie_tokens(voiranime_slug)
    if not wanted:
        return None
    for db_slug, movie_id in movies.items():
        if movie_tokens(db_slug) == wanted:
            return movie_id
    return None


def _get(url: str, pace: float, tries: int = 3) -> str | None:
    """Sequential, paced GET: the site rate-limits parallel clients, so retry with backoff."""
    for attempt in range(1, tries + 1):
        time.sleep(pace * attempt)
        try:
            response = requests.get(url, impersonate="chrome", timeout=20)
        except Exception:
            continue
        if response.status_code == 200:
            return response.text
        if response.status_code in (403, 429, 503):
            time.sleep(5 * attempt)
            continue
        return None
    return None


def extract_embeds(html: str, lang: str) -> list[dict[str, str]]:
    found: list[dict[str, str]] = []
    seen: set[str] = set()

    def add(raw: str) -> None:
        url = raw.replace("\\/", "/").replace("&amp;", "&").strip()
        if (
            not url.startswith("http")
            or SOURCE in url
            or "/wp-json/oembed" in url
            or "gravatar" in url
        ):
            return
        if url in seen:
            return
        seen.add(url)
        host = (urlparse(url).hostname or "voiranime").lower().removeprefix("www.")
        label = host.split(".")[0]
        found.append(
            {
                "name": f"{label.upper()} ({lang.upper()})",
                "provider": label,
                "embedUrl": url,
                "lang": lang,
                "source": SOURCE,
            }
        )

    document = LexborHTMLParser(html)
    for node in document.css("iframe[src], option[data-url], option[value]"):
        for attribute in ("src", "data-url", "value"):
            add(node.attributes.get(attribute) or "")
    for match in _EMBED_RE.findall(html):
        add(match)
    return found


def _discover_anime_pages(pace: float) -> list[str]:
    index = _get(SITEMAP_INDEX, pace)
    if not index:
        return []
    pages: list[str] = []
    sitemaps = [
        u
        for u in re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", index, re.I)
        if "anime" in u.lower() or "manga" in u.lower()
    ]
    for sitemap in sitemaps[:8]:
        body = _get(sitemap, pace)
        if body:
            pages += [
                u
                for u in re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", body, re.I)
                if "dragon-ball" in u.lower() or "dragonball" in u.lower()
            ]
    return list(dict.fromkeys(pages))


def _episode_links(anime_url: str, html: str) -> list[tuple[int, str]]:
    base = anime_url.rstrip("/")
    links: dict[str, int] = {}
    for anchor in LexborHTMLParser(html).css("a[href]"):
        href = anchor.attributes.get("href") or ""
        if href.startswith(base + "/") and href.rstrip("/") != base:
            number = episode_number(href, anchor.text(strip=True))
            if number is not None:
                links[href] = number
    return [(number, href) for href, number in links.items()]


def _merge_players(
    conn: psycopg.Connection[Any],
    table: str,
    row_id: int,
    embeds: list[dict[str, str]],
    run_id: str,
    apply: bool,
) -> bool:
    row = conn.execute(f"SELECT players FROM bot.{table} WHERE id = %s", (row_id,)).fetchone()
    if row is None:
        return False
    current = row[0] if isinstance(row[0], list) else []
    known = {p.get("embedUrl") for p in current if isinstance(p, dict)}
    additions = [e for e in embeds if e["embedUrl"] not in known]
    if not additions:
        return False
    if apply:
        conn.execute(
            "INSERT INTO public.shenron_sync_snapshots (run_id, table_name, row_id, before_players) "
            "VALUES (%s, %s, %s, %s::jsonb) ON CONFLICT DO NOTHING",
            (run_id, table, row_id, json.dumps(current)),
        )
        conn.execute(
            f"UPDATE bot.{table} SET players = %s::jsonb WHERE id = %s",
            (json.dumps(current + additions), row_id),
        )
    return True


def sync_voiranime(
    database_url: str,
    *,
    run_id: str,
    apply: bool = False,
    only_series: str | None = None,
    pace: float = 0.6,
    max_pages: int | None = None,
    redis_url: str | None = None,
) -> dict[str, Any]:
    report: dict[str, Any] = {
        "ok": True,
        "runId": run_id,
        "apply": apply,
        "series": {},
        "films": {},
        "unmatched": [],
    }
    anime_pages = _discover_anime_pages(pace)
    scraped = 0
    with psycopg.connect(database_url, autocommit=True) as conn:
        update_checkpoint(conn, "voiranime-sync", cursor=run_id, status="running")
        movies = {
            slug: movie_id
            for movie_id, slug in conn.execute("SELECT id, slug FROM bot.db_movies").fetchall()
        }
        for anime_url in anime_pages:
            slug = anime_url.rstrip("/").split("/")[-1].lower()
            mapped = SERIES_SLUGS.get(slug)
            is_film = mapped is None and (
                "movie" in slug
                or "film" in slug
                or slug.startswith("dragon-ball-super-")
                or "episode-of" in slug
            )
            if mapped is None and not is_film:
                continue
            if only_series and mapped and mapped[0] != only_series.upper():
                continue
            if only_series and is_film:
                continue
            html = _get(anime_url, pace)
            if html is None:
                report["unmatched"].append({"page": anime_url, "reason": "index unreachable"})
                continue
            lang = mapped[1] if mapped else ("vf" if slug.endswith("-vf") else "vostfr")
            stats = {"pages": 0, "withEmbeds": 0, "updated": 0}
            for number, episode_url in _episode_links(anime_url, html):
                if max_pages is not None and scraped >= max_pages:
                    break
                scraped += 1
                stats["pages"] += 1
                page = _get(episode_url, pace)
                embeds = extract_embeds(page, lang) if page else []
                if not embeds:
                    continue
                stats["withEmbeds"] += 1
                if mapped:
                    code, target = resolve_target(mapped[0], number)
                    row = conn.execute(
                        "SELECT id FROM bot.db_episodes WHERE upper(series) = %s AND number_in_series = %s",
                        (code, target),
                    ).fetchone()
                    if row is None:
                        report["unmatched"].append(
                            {"page": episode_url, "reason": f"no episode {code} #{target}"}
                        )
                        continue
                    if _merge_players(conn, "db_episodes", row[0], embeds, run_id, apply):
                        stats["updated"] += 1
                else:
                    movie_id = match_movie(slug, movies)
                    if movie_id is None:
                        report["unmatched"].append(
                            {"page": episode_url, "reason": f"no film for {slug}"}
                        )
                        continue
                    if _merge_players(conn, "db_movies", movie_id, embeds, run_id, apply):
                        stats["updated"] += 1
            report["films" if is_film else "series"][f"{slug}"] = stats
        update_checkpoint(conn, "voiranime-sync", cursor=run_id, status="ok", items_indexed=scraped)
    if apply:
        notify_content_updated(database_url, redis_url, f"voiranime:{run_id}")
    return report


def rollback_run(
    database_url: str, run_id: str, *, series: str | None = None, redis_url: str | None = None
) -> dict[str, Any]:
    """Restore `players` of the rows this run changed (optionally one series only)."""
    restored = {"db_episodes": 0, "db_movies": 0}
    wanted = series.upper() if series else None
    with psycopg.connect(database_url, autocommit=True) as conn:
        for table in ("db_episodes", "db_movies"):
            if wanted == "FILMS" and table == "db_episodes":
                continue
            if wanted and wanted != "FILMS" and table == "db_movies":
                continue
            series_filter = (
                "" if (wanted is None or wanted == "FILMS") else "AND upper(t.series) = %s"
            )
            params: tuple[Any, ...] = (run_id, table) + (() if not series_filter else (wanted,))
            rows = conn.execute(
                f"""
                UPDATE bot.{table} t SET players = s.before_players
                FROM public.shenron_sync_snapshots s
                WHERE s.run_id = %s AND s.table_name = %s AND s.row_id = t.id AND s.restored_at IS NULL {series_filter}
                RETURNING t.id
                """,
                params,
            ).fetchall()
            ids = [r[0] for r in rows]
            if ids:
                conn.execute(
                    "UPDATE public.shenron_sync_snapshots SET restored_at = now() "
                    "WHERE run_id = %s AND table_name = %s AND row_id = ANY(%s)",
                    (run_id, table, ids),
                )
            restored[table] = len(ids)
    notify_content_updated(database_url, redis_url, f"rollback:{run_id}")
    return {"ok": True, "runId": run_id, "series": wanted, "restored": restored}
