import { expect, test } from "bun:test";
import { allowsPublicAds, isAdEligibleHost, needsAdvertisingReset } from "../src/lib/public-ads";

test("advertising never loads on administration, private, auth, utility or editorial staff workspaces", () => {
  for (const path of [
    "/admin",
    "/admin/dashboard",
    "/admin/dashboard/",
    "/workshop/transcription",
    "/workshop/translation/19",
    "/workshop/databooks/19",
    "/studio",
    "/desktop",
    "/atelier/traduction",
    "/admin/databooks",
    "/signin",
    "/signup",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/two-factor",
    "/oauth",
    "/oauth/callback",
    "/account",
    "/settings",
    "/dashboard",
    "/profile",
    "/profile/me",
    "/favorites",
    "/watchlist",
    "/wiki/search",
    "/wiki/contribute",
    "/wiki/corrections",
    "/wiki/random",
    "/wiki/manga/review",
    "/ask",
    "/lens",
    "/canvas",
    "/catalog",
    "/assets",
    "/download",
    "/pws",
    "/tierlists/new",
    "/tierlists/mine",
    "/coming-soon",
    "/preview",
    "/embed",
    "/donations",
    "/vip",
    "/shop",
    "/tv",
    "/tv/series/dragon-ball-z",
    "/watch/123",
    null,
  ])
    expect(allowsPublicAds(path)).toBe(false);
});

test("public library and workshop overview retain advertising", () => {
  for (const path of [
    "/",
    "/news/test",
    "/wiki/manga",
    "/workshop",
    "/administrator",
    "/workshop/translation-guide",
  ])
    expect(allowsPublicAds(path)).toBe(true);
});

test("only eligible public editorial hosts may load AdSense", () => {
  for (const host of [
    "dragonballfr.com",
    "DRAGONBALLFR.COM",
    "www.dragonballfr.com",
    "wiki.dragonballfr.com",
    "games.dragonballfr.com",
  ]) {
    expect(isAdEligibleHost(host)).toBe(true);
  }

  for (const host of [
    "dbmedia.fun",
    "www.dbmedia.fun",
    "tv.dbmedia.fun",
    "dev.dragonballfr.com",
    "tv.dev.dragonballfr.com",
    "tv.dragonballfr.com",
    "manga.dragonballfr.com",
    "cdn.dragonballfr.com",
    "",
    null,
    undefined,
  ]) {
    expect(isAdEligibleHost(host)).toBe(false);
  }
});

test("only leaving public advertising for a staff route requires a fresh document", () => {
  expect(needsAdvertisingReset("/", "/admin/dashboard")).toBe(true);
  expect(needsAdvertisingReset("/wiki/manga", "/workshop/translation")).toBe(true);
  expect(needsAdvertisingReset("/admin/wiki", "/admin/dashboard")).toBe(false);
  expect(needsAdvertisingReset("/admin/dashboard", "/news")).toBe(false);
  expect(needsAdvertisingReset("/news", "/wiki/manga")).toBe(false);
  expect(needsAdvertisingReset(null, "/admin/dashboard")).toBe(false);
});
