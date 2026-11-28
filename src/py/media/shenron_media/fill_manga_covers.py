"""Fill missing manga volume covers from community and official sources (MangaDex JA covers, Google Books by ISBN).

Images are validated (magic bytes, minimum size), written to the origin asset directory and referenced with the
same './assets/ext/db_manga_volumes/<id>.jpg' convention as the existing covers. Nothing is invented: a volume
with no verified image keeps an empty cover.
"""

import json
import os
import re
import sys
import time
import unicodedata

import httpx
import psycopg

DB = os.environ["DATABASE_URL"]
OUT = "/srv/shenron/data/bot/assets/ext/db_manga_volumes"
UA = {"User-Agent": "shenron-media/1.4 (https://dragonballfr.com; contact via site)"}
os.makedirs(OUT, exist_ok=True)
client = httpx.Client(timeout=20, headers=UA, follow_redirects=True)


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKC", s or "").lower()
    return re.sub(r"[\s\W_]+", "", s)


def series_query(title_ja: str) -> str:
    return re.sub(
        r"[\s　]*[0-9０-９]+\s*$", "", unicodedata.normalize("NFKC", title_ja or "")
    ).strip()


def is_image(raw: bytes) -> bool:
    return len(raw) > 4000 and (
        raw[:3] == b"\xff\xd8\xff" or raw[:8] == b"\x89PNG\r\n\x1a\n" or raw[:4] == b"RIFF"
    )


_mdx_cache: dict[str, tuple[str, list[dict]] | None] = {}


def mangadex_covers(query: str) -> tuple[str, list[dict]] | None:
    if query in _mdx_cache:
        return _mdx_cache[query]
    time.sleep(0.4)
    r = client.get("https://api.mangadex.org/manga", params={"title": query, "limit": 5})
    found = None
    if r.status_code == 200:
        want = norm(query)
        for m in r.json().get("data", []):
            attr = m["attributes"]
            names = list(attr["title"].values()) + [
                v for alt in attr.get("altTitles", []) for v in alt.values()
            ]
            if any(norm(n).startswith(want) or want.startswith(norm(n)) for n in names if n):
                time.sleep(0.4)
                cr = client.get(
                    "https://api.mangadex.org/cover", params={"manga[]": m["id"], "limit": 100}
                )
                if cr.status_code == 200:
                    found = (
                        m["id"],
                        [c["attributes"] | {"id": c["id"]} for c in cr.json().get("data", [])],
                    )
                break
    _mdx_cache[query] = found
    return found


def from_mangadex(title_ja: str, volume: int | None) -> tuple[bytes, str] | None:
    hit = mangadex_covers(series_query(title_ja))
    if not hit or volume is None:
        return None
    manga_id, covers = hit
    pick = sorted(
        (c for c in covers if str(c.get("volume")) == str(volume)),
        key=lambda c: (c.get("locale") != "ja", c.get("locale") != "en"),
    )
    for c in pick[:2]:
        time.sleep(0.4)
        r = client.get(f"https://uploads.mangadex.org/covers/{manga_id}/{c['fileName']}.512.jpg")
        if r.status_code == 200 and is_image(r.content):
            return r.content, f"mangadex:{manga_id}:{c.get('locale')}"
    return None


def from_google_books(isbn: str) -> tuple[bytes, str] | None:
    if not isbn:
        return None
    for attempt in range(3):
        time.sleep(2.5 * (attempt + 1))
        r = client.get(
            "https://www.googleapis.com/books/v1/volumes",
            params={"q": f"isbn:{isbn}", "maxResults": 1},
        )
        if r.status_code == 429:
            continue
        if r.status_code != 200:
            return None
        items = r.json().get("items") or []
        links = (items[0]["volumeInfo"].get("imageLinks") if items else None) or {}
        url = links.get("large") or links.get("medium") or links.get("thumbnail")
        if not url:
            return None
        url = url.replace("http://", "https://").replace("zoom=1", "zoom=0")
        img = client.get(url)
        if img.status_code == 200 and is_image(img.content):
            return img.content, "google-books"
        return None
    return None


def main() -> int:
    apply = "--apply" in sys.argv
    report = {"filled": [], "missing": []}
    with psycopg.connect(DB, autocommit=True) as conn:
        rows = conn.execute(
            "SELECT id, series, volume_number, title_ja, coalesce(isbn,'') FROM bot.db_manga_volumes "
            "WHERE visible AND coalesce(btrim(cover),'') = '' ORDER BY series, volume_number, id"
        ).fetchall()
        for vid, series, vol, title_ja, isbn in rows:
            got = from_mangadex(title_ja or "", vol) or from_google_books(isbn)
            if not got:
                report["missing"].append([vid, series, vol])
                print(f"- {vid} {series} #{vol}: no verified image", flush=True)
                continue
            raw, source = got
            print(f"+ {vid} {series} #{vol}: {len(raw)} B from {source}", flush=True)
            if apply:
                with open(f"{OUT}/{vid}.jpg", "wb") as fh:
                    fh.write(raw)
                os.chmod(f"{OUT}/{vid}.jpg", 0o644)
                conn.execute(
                    "UPDATE bot.db_manga_volumes SET cover = %s WHERE id = %s",
                    (f"./assets/ext/db_manga_volumes/{vid}.jpg", vid),
                )
            report["filled"].append([vid, source])
    print(
        json.dumps(
            {"filled": len(report["filled"]), "missing": len(report["missing"]), "apply": apply}
        )
    )
    return 0


raise SystemExit(main())
