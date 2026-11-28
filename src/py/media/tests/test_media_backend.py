# SPDX-License-Identifier: Apache-2.0
import unittest

from shenron_media.crawlers import extract_article_with_scrapers, parse_sitemap_locs
from shenron_media.voiranime_sync import (
    episode_number,
    extract_embeds,
    match_movie,
    resolve_target,
)
from shenron_media.ytdlp_backend import normalize_youtube_embed, unpack_packer_js


class TestVoiranimeSync(unittest.TestCase):
    def test_episode_number_from_slug(self) -> None:
        self.assertEqual(
            episode_number("https://voiranime.cx/anime/dragon-ball/dragon-ball-001-vostfr/"), 1
        )
        self.assertEqual(
            episode_number(
                "https://voiranime.cx/anime/dragon-ball-super-beerus/dragon-ball-super-beerus-07-vostfr/"
            ),
            7,
        )

    def test_kai_numbering_splits_into_final_chapters(self) -> None:
        self.assertEqual(resolve_target("DBZ_KAI", 97), ("DBZ_KAI", 97))
        self.assertEqual(resolve_target("DBZ_KAI", 98), ("DBZ_KAI_FINAL", 1))
        self.assertEqual(resolve_target("DBZ_KAI", 167), ("DBZ_KAI_FINAL", 70))
        self.assertEqual(resolve_target("DBZ", 12), ("DBZ", 12))

    def test_movie_match_ignores_movie_number_and_noise(self) -> None:
        movies = {"dragon-ball-z-movie-14-kami-to-kami": 13, "dragon-ball-super-broly": 12}
        self.assertEqual(match_movie("dragon-ball-z-movie-kami-to-kami", movies), 13)
        self.assertEqual(match_movie("dragon-ball-super-broly-vf", movies), 12)
        self.assertIsNone(match_movie("dragon-ball-z-movie-other", movies))

    def test_extract_embeds_keeps_players_and_drops_site_links(self) -> None:
        html = '<iframe src="https://voembed.net/embed-abc.html"></iframe><a href="https://voiranime.cx/x">x</a>'
        embeds = extract_embeds(html, "vf")
        self.assertEqual([e["embedUrl"] for e in embeds], ["https://voembed.net/embed-abc.html"])
        self.assertEqual(embeds[0]["lang"], "vf")


class TestMediaBackend(unittest.TestCase):
    def test_youtube_embed_normalization(self) -> None:
        self.assertEqual(
            normalize_youtube_embed("https://www.youtube.com/watch?v=8dgszLUSWHg"),
            "https://www.youtube-nocookie.com/embed/8dgszLUSWHg?rel=0",
        )
        self.assertEqual(
            normalize_youtube_embed("https://youtu.be/AzFjK2eLrI8?t=5"),
            "https://www.youtube-nocookie.com/embed/AzFjK2eLrI8?rel=0",
        )
        self.assertIsNone(normalize_youtube_embed("https://example.com/video.mp4"))

    def test_dean_edwards_js_unpacker(self) -> None:
        packed = "eval(function(p,a,c,k,e,d){while(c--)if(k[c])p=p.replace(new RegExp('\\\\b'+c.toString(a)+'\\\\b','g'),k[c]);return p}('0: \"1\"',2,2,'file|https://cdn.example.invalid/master.m3u8'.split('|'),0,{}))"
        decoded = unpack_packer_js(packed)
        self.assertTrue(any("master.m3u8" in d for d in decoded))

    def test_scraper_article_extract(self) -> None:
        html = """<!doctype html><html><head><title>Dragon Ball Super: Beerus</title></head>
        <body><article><p>Beerus est le Dieu de la Destruction de l'Univers 7 dans Dragon Ball Super.</p>
        <img src="/img/beerus.jpg"/><video src="/media/ep1.mp4"></video></article></body></html>"""
        res = extract_article_with_scrapers("https://dragonballfr.com/wiki/beerus", html_text=html)
        self.assertTrue(res["ok"])
        self.assertIn("Beerus", res["title"])
        self.assertIn("https://dragonballfr.com/img/beerus.jpg", res["images"])
        self.assertIn("https://dragonballfr.com/media/ep1.mp4", res["videos"])

    def test_parse_sitemap_locs(self) -> None:
        xml = "<sitemapindex><sitemap><loc>https://voiranime.cx/wp-manga-sitemap.xml</loc></sitemap></sitemapindex>"
        self.assertEqual(parse_sitemap_locs(xml), ["https://voiranime.cx/wp-manga-sitemap.xml"])


if __name__ == "__main__":
    unittest.main()
