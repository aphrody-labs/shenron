# SPDX-License-Identifier: Apache-2.0
"""Persistent FastAPI + CLI entrypoint for Shenron's Python yt-dlp & recursive crawler backend."""

from __future__ import annotations

import argparse
import json
import os
import sys
import uuid
from contextlib import asynccontextmanager, suppress
from typing import Any

import psycopg
import redis as redis_lib
import uvicorn
import yt_dlp
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from .crawlers import (
    collect_seed_urls_from_db_rag_and_sitemaps,
    extract_article_with_scrapers,
    fix_broken_episodes,
    fix_manga_and_articles,
    notify_content_updated,
)
from .native_bridge import get_native_bridge
from .voiranime_sync import rollback_run, sync_voiranime
from .ytdlp_backend import extract_playable_stream, search_ytdlp


class ResolveRequest(BaseModel):
    url: str | None = None
    urls: list[str] = Field(default_factory=list)
    headers: dict[str, str] = Field(default_factory=dict)
    verify: bool = True
    episode_id: int | None = None
    lang: str = "vostfr"
    persist: bool = False


class CrawlRequest(BaseModel):
    series: str | None = None
    limit: int = 80
    apply: bool = False
    extract_frames: bool = True


class ScrapeRequest(BaseModel):
    url: str


class JevDecideBody(BaseModel):
    request: dict[str, Any]
    public: bool = True
    minimum_confidence: float | None = 0.8


class JevRerankBody(BaseModel):
    query: str
    passages: list[dict[str, Any]]
    limit: int | None = 8


class RagChunkBody(BaseModel):
    markdown: str
    max_chars: int = 1200
    overlap_pct: float = 0.15


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    yield


app = FastAPI(title="Shenron Python Media & Crawler Backend", version="1.4.6", lifespan=_lifespan)


@app.get("/health")
def health() -> dict[str, Any]:
    db_ok = False
    redis_ok = False
    db_url = os.environ.get("DATABASE_URL", "").strip()
    redis_url = os.environ.get("REDIS_URL", "").strip()
    if db_url:
        try:
            with psycopg.connect(db_url, connect_timeout=2) as conn:
                conn.execute("SELECT 1")
                db_ok = True
        except Exception:
            pass
    if redis_url:
        try:
            r = redis_lib.from_url(redis_url, socket_timeout=2)
            redis_ok = bool(r.ping())
            r.close()
        except Exception:
            pass
    return {
        "ok": True,
        "service": "shenron-python-media",
        "ytDlpVersion": yt_dlp.version.__version__,
        "databaseConfigured": bool(db_url),
        "databaseConnected": db_ok,
        "redisConfigured": bool(redis_url),
        "redisConnected": redis_ok,
    }


@app.post("/api/resolve")
def api_resolve(req: ResolveRequest) -> dict[str, Any]:
    candidates = [u.strip() for u in ([req.url] if req.url else []) + req.urls if u and u.strip()]
    if not candidates:
        raise HTTPException(status_code=400, detail="url or urls[] required")

    redis_url = os.environ.get("REDIS_URL", "").strip()
    r_client = None
    if redis_url:
        try:
            r_client = redis_lib.from_url(redis_url, socket_timeout=2)
        except Exception:
            r_client = None

    for cand in candidates:
        cache_key = f"shenron:py:resolve:{cand}"
        if r_client:
            try:
                cached = r_client.get(cache_key)
                if cached:
                    data = json.loads(cached)
                    data["cached"] = True
                    return data
            except Exception:
                pass

        res = extract_playable_stream(cand, req.headers, verify=req.verify)
        if res.ok and res.url:
            payload = res.to_dict()
            payload["cached"] = False
            if r_client and res.stream_type in ("hls", "mp4"):
                with suppress(Exception):
                    r_client.setex(cache_key, 1800, json.dumps(payload))
            db_url = os.environ.get("DATABASE_URL", "").strip()
            if req.persist and req.episode_id and db_url and res.stream_type in ("hls", "mp4"):
                try:
                    with psycopg.connect(db_url, autocommit=True) as conn:
                        conn.execute(
                            "UPDATE bot.db_episodes SET stream_url = %s, stream_headers = %s::jsonb, stream_provider = %s WHERE id = %s",
                            (res.url, json.dumps(res.headers), res.provider, req.episode_id),
                        )
                    notify_content_updated(db_url, redis_url or None, f"ep:{req.episode_id}")
                except Exception:
                    pass
            if r_client:
                r_client.close()
            return payload

    if r_client:
        r_client.close()
    return {
        "ok": False,
        "error": "No playable stream resolved from candidates",
        "candidatesChecked": len(candidates),
    }


@app.post("/api/crawl/episodes")
def api_crawl_episodes(req: CrawlRequest) -> dict[str, Any]:
    db_url = os.environ.get("DATABASE_URL", "").strip()
    if not db_url:
        raise HTTPException(status_code=503, detail="DATABASE_URL is required")
    return fix_broken_episodes(
        db_url,
        series=req.series,
        limit=max(1, min(1000, req.limit)),
        apply=req.apply,
        redis_url=os.environ.get("REDIS_URL", "").strip() or None,
        extract_frames=req.extract_frames,
    )


@app.post("/api/crawl/manga")
def api_crawl_manga(req: CrawlRequest) -> dict[str, Any]:
    db_url = os.environ.get("DATABASE_URL", "").strip()
    if not db_url:
        raise HTTPException(status_code=503, detail="DATABASE_URL is required")
    return fix_manga_and_articles(
        db_url,
        limit=max(1, min(500, req.limit)),
        apply=req.apply,
        redis_url=os.environ.get("REDIS_URL", "").strip() or None,
    )


@app.post("/api/scrape")
def api_scrape(req: ScrapeRequest) -> dict[str, Any]:
    return extract_article_with_scrapers(req.url)


@app.get("/api/seeds")
def api_seeds(limit: int = 100, voiranime: bool = True) -> dict[str, Any]:
    db_url = os.environ.get("DATABASE_URL", "").strip()
    if not db_url:
        raise HTTPException(status_code=503, detail="DATABASE_URL is required")
    return collect_seed_urls_from_db_rag_and_sitemaps(
        db_url, include_voiranime=voiranime, limit_per_table=max(10, min(1000, limit))
    )


@app.get("/api/search")
def api_search(q: str, limit: int = 5) -> dict[str, Any]:
    return {"ok": True, "query": q, "items": search_ytdlp(q, limit=limit)}


@app.get("/api/native/status")
def api_native_status() -> dict[str, Any]:
    return get_native_bridge().status()


@app.post("/api/decision/decide")
def api_decision_decide(body: JevDecideBody) -> dict[str, Any]:
    bridge = get_native_bridge()
    if not bridge.available:
        raise HTTPException(status_code=503, detail="Shenron native Rust bridge unavailable")
    try:
        return bridge.jev_decide(
            body.request, public=body.public, minimum_confidence=body.minimum_confidence
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/decision/rerank")
def api_decision_rerank(body: JevRerankBody) -> dict[str, Any]:
    bridge = get_native_bridge()
    if not bridge.available:
        raise HTTPException(status_code=503, detail="Shenron native Rust bridge unavailable")
    try:
        return bridge.jev_rerank(body.query, body.passages, limit=body.limit)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/rag/chunk")
def api_rag_chunk(body: RagChunkBody) -> dict[str, Any]:
    bridge = get_native_bridge()
    if not bridge.available:
        raise HTTPException(status_code=503, detail="Shenron native Rust bridge unavailable")
    return {"chunks": bridge.rag_chunk(body.markdown, body.max_chars, body.overlap_pct)}


@app.get("/api/rag/local-search")
def api_rag_local_search(q: str, limit: int = 8, kind: str | None = None) -> dict[str, Any]:
    bridge = get_native_bridge()
    if not bridge.available:
        raise HTTPException(status_code=503, detail="Shenron native Rust bridge unavailable")
    return bridge.local_search(q, limit=limit, kind=kind)


def cli(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="shenron-media")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_srv = sub.add_parser("serve", help="Run persistent FastAPI yt-dlp + crawler service")
    p_srv.add_argument("--host", default="127.0.0.1")
    p_srv.add_argument("--port", type=int, default=8788)

    p_res = sub.add_parser("resolve", help="Resolve a URL via yt-dlp + curl_cffi")
    p_res.add_argument("url")
    p_res.add_argument("--no-verify", action="store_true")

    p_ep = sub.add_parser("fix-episodes", help="Fix broken/expired streams and images in DB")
    p_ep.add_argument("--series")
    p_ep.add_argument("--limit", type=int, default=120)
    p_ep.add_argument("--apply", action="store_true")
    p_ep.add_argument("--no-frames", action="store_true")

    p_mg = sub.add_parser("fix-manga", help="Repair missing manga covers via Jikan/AniList/R2 CDN")
    p_mg.add_argument("--limit", type=int, default=50)
    p_mg.add_argument("--apply", action="store_true")

    p_all = sub.add_parser("fix-all", help="Run full episode + manga fix cycle")
    p_all.add_argument("--limit", type=int, default=120)
    p_all.add_argument("--apply", action="store_true")

    p_vo = sub.add_parser(
        "sync-voiranime",
        help="Add VoirAnime embeds to every episode and film (snapshots for rollback)",
    )
    p_vo.add_argument("--run-id", default=None)
    p_vo.add_argument("--series")
    p_vo.add_argument("--pace", type=float, default=0.6)
    p_vo.add_argument("--max-pages", type=int)
    p_vo.add_argument("--apply", action="store_true")

    p_rb = sub.add_parser(
        "rollback", help="Restore players changed by a sync run (all, or one series / FILMS)"
    )
    p_rb.add_argument("--run-id", required=True)
    p_rb.add_argument("--series")

    ns = parser.parse_args(argv)
    if ns.cmd == "serve":
        uvicorn.run(app, host=ns.host, port=ns.port, log_level="info")
        return 0
    if ns.cmd == "resolve":
        out = extract_playable_stream(ns.url, verify=not ns.no_verify).to_dict()
        print(json.dumps(out, ensure_ascii=False, indent=2))
        return 0 if out.get("ok") else 1
    db_url = os.environ.get("DATABASE_URL", "").strip()
    redis_url = os.environ.get("REDIS_URL", "").strip() or None
    if not db_url:
        print(json.dumps({"ok": False, "error": "DATABASE_URL is required"}), file=sys.stderr)
        return 1
    if ns.cmd == "sync-voiranime":
        report = sync_voiranime(
            db_url,
            run_id=ns.run_id or str(uuid.uuid4()),
            apply=ns.apply,
            only_series=ns.series,
            pace=ns.pace,
            max_pages=ns.max_pages,
            redis_url=redis_url,
        )
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0
    if ns.cmd == "rollback":
        print(
            json.dumps(
                rollback_run(db_url, ns.run_id, series=ns.series, redis_url=redis_url),
                ensure_ascii=False,
                indent=2,
            )
        )
        return 0
    if ns.cmd == "fix-episodes":
        print(
            json.dumps(
                fix_broken_episodes(
                    db_url,
                    series=ns.series,
                    limit=ns.limit,
                    apply=ns.apply,
                    redis_url=redis_url,
                    extract_frames=not ns.no_frames,
                ),
                ensure_ascii=False,
                indent=2,
            )
        )
        return 0
    if ns.cmd == "fix-manga":
        print(
            json.dumps(
                fix_manga_and_articles(db_url, limit=ns.limit, apply=ns.apply, redis_url=redis_url),
                ensure_ascii=False,
                indent=2,
            )
        )
        return 0
    if ns.cmd == "fix-all":
        ep_res = fix_broken_episodes(db_url, limit=ns.limit, apply=ns.apply, redis_url=redis_url)
        mg_res = fix_manga_and_articles(db_url, limit=ns.limit, apply=ns.apply, redis_url=redis_url)
        print(
            json.dumps(
                {"ok": True, "episodes": ep_res, "manga": mg_res}, ensure_ascii=False, indent=2
            )
        )
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(cli())
