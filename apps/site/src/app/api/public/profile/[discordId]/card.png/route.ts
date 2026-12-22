// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getShenronUserResult } from "@/lib/shenron";
import {
  renderFusionDuoCardSvg,
  renderOfficialProfileCardSvg,
  resolveProfileCardTheme,
  type RenderProfileCardCustomBg,
} from "@/lib/profile-card-svg";
import {
  CANON_CARD_QUOTES,
  clampCropConfig,
  parseCardMediaKey,
  sanitizeCardStyle,
  sanitizeProfileCharacters,
  type CardBannerOverlayId,
  type CardBgFilter,
  type CardLayoutId,
  type AvatarFrameId,
  type XpGaugeStyle,
  type CardStickerId,
  type CardStatKey,
  type ProfileCardStyleConfig,
} from "@/lib/profile-card-media";
import { RACE_WAR_META, normalizeRaceKey } from "@/lib/community";
import { readKnowledgeLeaderboard, readMemberKnowledgeRating } from "@/lib/knowledge-quiz-db";
import { arcThemeCardAccent } from "@/lib/arc-theme";
import {
  readFreshEquippedFromDb,
  readMergedShopCatalogFromDb,
  readProfileCardPrefs,
  resolveCardMediaByKey,
  resolveColorHexFromDb,
} from "@/lib/profile-card-studio-db";

export const dynamic = "force-dynamic";

const ID_DISCORD = /^\d{5,25}$/;

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

interface R2ObjectLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  json?<T>(): Promise<T>;
  httpMetadata?: { contentType?: string };
}

interface CfWorkersEnvLike {
  CDN?: { get(key: string): Promise<R2ObjectLike | null> };
  ASSETS?: { fetch(input: RequestInfo | URL): Promise<Response> };
}

const CDN_MANIFEST_PREFIXES = [
  "_migration/manifests/publication-060903ac2850564646dfa3e9/",
  "_migration/manifests/",
] as const;

async function lookupCdnManifestObject(
  cdn: { get(key: string): Promise<R2ObjectLike | null> },
  publicPath: string,
  maxBytes: number,
): Promise<LoadedImageResult | null> {
  const cleanPath = publicPath.startsWith("/") ? publicPath : `/${publicPath}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cleanPath));
  const shard = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 2);

  for (const prefix of CDN_MANIFEST_PREFIXES) {
    try {
      const manifestObj = await cdn.get(`${prefix}${shard}.json`);
      if (!manifestObj) continue;
      const entries = manifestObj.json
        ? await manifestObj.json<Record<string, { sha256?: string; contentType?: string }>>()
        : (JSON.parse(new TextDecoder().decode(await manifestObj.arrayBuffer())) as Record<
            string,
            { sha256?: string; contentType?: string }
          >);
      const entry = entries[cleanPath];
      if (!entry?.sha256 || !/^[a-f0-9]{64}$/.test(entry.sha256)) continue;
      const blobObj = await cdn.get(`_objects/${entry.sha256}`);
      if (!blobObj) continue;
      const buf = new Uint8Array(await blobObj.arrayBuffer());
      const ct =
        entry.contentType?.split(";")[0]?.trim() ||
        blobObj.httpMetadata?.contentType?.split(";")[0]?.trim() ||
        guessMime(cleanPath);
      const uri = bytesToDataUri(buf, ct, maxBytes);
      if (uri) return { dataUri: uri, reason: "r2-manifest" };
    } catch {
      // try next manifest prefix
    }
  }
  return null;
}

async function getCfEnv(): Promise<CfWorkersEnvLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: CfWorkersEnvLike };
    return cf.env ?? null;
  } catch {
    return null;
  }
}

function guessMime(pathOrUrl: string, fallback = "image/jpeg"): string {
  const clean = pathOrUrl.split("?")[0]?.split("#")[0] ?? "";
  const ext = clean.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? fallback;
}

function bytesToDataUri(bytes: Uint8Array, contentType: string, maxBytes: number): string | null {
  if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) return null;
  return `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;
}

interface LoadedImageResult {
  dataUri: string | null;
  reason: string;
}

/**
 * Loads an image (static `/banners/...`, R2 `cdn.dragonballfr.com/...`, `/api/wiki-assets/...`,
 * or external HTTPS URL) directly into a `data:image/...;base64,...` URI.
 *
 * Uses Cloudflare `env.CDN` (R2) and `env.ASSETS` bindings first to avoid same-zone
 * loopback failures on Cloudflare Workers, with HTTP `fetch` fallback for external hosts.
 */
async function loadImageAsDataUri(
  imageUrl: string | null | undefined,
  reqOrigin: string,
  maxBytes = 2_500_000,
  timeoutMs = 5_000,
): Promise<LoadedImageResult> {
  const raw = imageUrl?.trim();
  if (!raw) return { dataUri: null, reason: "empty-url" };

  const cfEnv = await getCfEnv();

  // Rewrite same-origin `/api/wiki-assets/<p>` directly to `https://cdn.dragonballfr.com/assets/wiki/<p>`
  // so Cloudflare Workers never loops back onto `dragonballfr.com` via a 307 redirect.
  let normalizedUrl = raw;
  const wikiAssetMatch = raw.match(
    /^(?:https?:\/\/(?:www\.)?dragonballfr\.com)?\/api\/wiki-assets\/(.+)$/i,
  );
  if (wikiAssetMatch) {
    normalizedUrl = `https://cdn.dragonballfr.com/assets/wiki/${wikiAssetMatch[1]}`;
  }

  // 1. Try direct Cloudflare R2 binding (`env.CDN`) — both direct keys and content-addressed manifest objects.
  if (cfEnv?.CDN) {
    const r2Candidates: string[] = [];
    let manifestPath: string | null = null;
    if (normalizedUrl.startsWith("/banners/")) {
      r2Candidates.push(normalizedUrl.slice(1), `assets${normalizedUrl}`);
      manifestPath = normalizedUrl;
    } else if (normalizedUrl.startsWith("/assets/")) {
      r2Candidates.push(normalizedUrl.slice(1));
      manifestPath = normalizedUrl;
    } else if (/^https?:\/\/cdn\.dragonballfr\.com\//i.test(normalizedUrl)) {
      try {
        const pathname = decodeURIComponent(new URL(normalizedUrl).pathname);
        manifestPath = pathname;
        const p = pathname.replace(/^\/+/, "");
        if (p) {
          r2Candidates.push(p);
          if (p.startsWith("assets/")) r2Candidates.push(p.slice("assets/".length));
        }
      } catch {
        // ignore
      }
    }

    for (const key of r2Candidates) {
      try {
        const obj = await cfEnv.CDN.get(key);
        if (obj) {
          const buf = new Uint8Array(await obj.arrayBuffer());
          const ct = obj.httpMetadata?.contentType?.split(";")[0]?.trim() || guessMime(key);
          const uri = bytesToDataUri(buf, ct, maxBytes);
          if (uri) return { dataUri: uri, reason: `r2:${key}` };
        }
      } catch {
        // try next candidate
      }
    }

    if (manifestPath) {
      const fromManifest = await lookupCdnManifestObject(cfEnv.CDN, manifestPath, maxBytes);
      if (fromManifest) return fromManifest;
    }
  }

  // 2. Try Cloudflare static ASSETS binding for local `/banners/...` paths.
  if (cfEnv?.ASSETS && normalizedUrl.startsWith("/")) {
    try {
      const assetRes = await cfEnv.ASSETS.fetch(new URL(normalizedUrl, reqOrigin));
      if (assetRes.ok) {
        const ct = (assetRes.headers.get("content-type") ?? guessMime(normalizedUrl))
          .split(";")[0]!
          .trim();
        if (ct.startsWith("image/")) {
          const buf = new Uint8Array(await assetRes.arrayBuffer());
          const uri = bytesToDataUri(buf, ct, maxBytes);
          if (uri) return { dataUri: uri, reason: "assets" };
        }
      }
    } catch {
      // fall through to HTTP fetch
    }
  }

  // 3. HTTP fetch fallback (external hosts like Discord CDN, cdn.dragonballfr.com, Carddass).
  const fetchUrl = normalizedUrl.startsWith("/")
    ? new URL(normalizedUrl, reqOrigin).toString()
    : normalizedUrl;
  if (!/^https?:\/\//i.test(fetchUrl)) return { dataUri: null, reason: "non-http" };
  try {
    const res = await fetch(fetchUrl, {
      redirect: "follow",
      headers: {
        accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
        "user-agent":
          "Mozilla/5.0 (compatible; ShenronCardRenderer/1.0; +https://dragonballfr.com)",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { dataUri: null, reason: `http-${res.status}` };
    const ct = (res.headers.get("content-type") ?? guessMime(fetchUrl)).split(";")[0]!.trim();
    if (!ct.startsWith("image/")) return { dataUri: null, reason: `ct-${ct}` };
    const buf = new Uint8Array(await res.arrayBuffer());
    const uri = bytesToDataUri(buf, ct, maxBytes);
    if (!uri) return { dataUri: null, reason: `size-${buf.byteLength}` };
    return { dataUri: uri, reason: "http-ok" };
  } catch (err) {
    return {
      dataUri: null,
      reason: `err-${err instanceof Error ? err.name : "unknown"}`,
    };
  }
}

interface ExtraProfileCardStats {
  messageCount: number | null;
  rank: number | null;
  raceLabel: string | null;
  raceRank: number | null;
  raceWarRank: number | null;
  knowledgeScore: number | null;
  knowledgeRank: number | null;
  favoriteCharacter: string | null;
  hatedCharacter: string | null;
  favorites: string[];
  hatedList: string[];
}

async function readExtraProfileStats(
  discordId: string,
  requestedStats: readonly CardStatKey[],
  includeCharactersAlways = false,
): Promise<ExtraProfileCardStats> {
  const out: ExtraProfileCardStats = {
    messageCount: null,
    rank: null,
    raceLabel: null,
    raceRank: null,
    raceWarRank: null,
    knowledgeScore: null,
    knowledgeRank: null,
    favoriteCharacter: null,
    hatedCharacter: null,
    favorites: [],
    hatedList: [],
  };
  const extractRows = <T>(raw: unknown): T[] =>
    Array.isArray(raw)
      ? (raw as T[])
      : raw &&
          typeof raw === "object" &&
          "rows" in raw &&
          Array.isArray((raw as { rows: unknown }).rows)
        ? (raw as { rows: T[] }).rows
        : [];

  const botDevId = (process.env.BOT_DEV_ID ?? "").trim() || "281114294152724491";

  try {
    const raw = await db.execute(sql`
      SELECT
        u.message_count,
        u.race,
        (SELECT COUNT(*) + 1 FROM bot.users o WHERE o.id <> ${botDevId} AND COALESCE(o.xp, 0) > COALESCE(u.xp, 0)) AS server_rank,
        CASE
          WHEN NULLIF(TRIM(COALESCE(u.race, '')), '') IS NOT NULL THEN
            (SELECT COUNT(*) + 1 FROM bot.users o WHERE o.id <> ${botDevId} AND LOWER(TRIM(COALESCE(o.race, ''))) = LOWER(TRIM(u.race)) AND COALESCE(o.xp, 0) > COALESCE(u.xp, 0))
          ELSE NULL
        END AS race_member_rank
      FROM bot.users u
      WHERE u.id = ${discordId}
      LIMIT 1
    `);
    const r = extractRows<{
      message_count?: number | string | null;
      race?: string | null;
      server_rank?: number | string | null;
      race_member_rank?: number | string | null;
    }>(raw)[0];
    if (r) {
      const mc = Number(r.message_count);
      const rk = Number(r.server_rank);
      const rr = Number(r.race_member_rank);
      out.messageCount = Number.isFinite(mc) ? mc : null;
      out.rank = Number.isFinite(rk) && rk > 0 ? rk : null;
      out.raceRank = Number.isFinite(rr) && rr > 0 ? rr : null;
      const rawRace = r.race?.trim() || "";
      if (rawRace) {
        const raceKey = normalizeRaceKey(rawRace);
        out.raceLabel = RACE_WAR_META[raceKey]?.label ?? rawRace;
      }
    }
  } catch {
    // keep defaults
  }

  // Only perform additional sequential DB reads when one of the extra stats is active on the card.
  const needsPrefs =
    includeCharactersAlways ||
    requestedStats.includes("knowledgeScore") ||
    requestedStats.includes("favCharacter") ||
    requestedStats.includes("hatedCharacter");
  if (needsPrefs) {
    try {
      const identity = `d:${discordId}`;
      const prefsRaw = await db.execute(
        sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
      );
      const row = extractRows<{ prefs?: unknown }>(prefsRaw)[0];
      const prefsObj =
        typeof row?.prefs === "string"
          ? (JSON.parse(row.prefs) as Record<string, unknown>)
          : row?.prefs && typeof row.prefs === "object"
            ? (row.prefs as Record<string, unknown>)
            : {};
      const chars = sanitizeProfileCharacters(prefsObj.profileCharacters);
      out.favoriteCharacter = chars.favorite?.name ?? null;
      out.hatedCharacter = chars.hated?.name ?? null;
      out.favorites = chars.favorites.map((c) => c.name);
      out.hatedList = chars.hatedList.map((c) => c.name);
    } catch {
      // ignore
    }
    if (requestedStats.includes("knowledgeScore")) {
      const kRating = await readMemberKnowledgeRating(discordId).catch(() => null);
      if (kRating && kRating.totalAnswered > 0) {
        out.knowledgeScore = kRating.score10;
      }
    }
  }

  if (requestedStats.includes("knowledgeRank")) {
    const board = await readKnowledgeLeaderboard(200, "all", "all_time").catch(() => []);
    const idx = board.findIndex((entry) => entry.discordId === discordId);
    if (idx >= 0) out.knowledgeRank = idx + 1;
  }

  if (requestedStats.includes("raceRank") && out.raceLabel && !out.raceRank) {
    try {
      const raceWarRaw = await db.execute(sql`
        SELECT LOWER(TRIM(race)) AS rkey, SUM(COALESCE(xp, 0)) AS total_xp
        FROM bot.users
        WHERE NULLIF(TRIM(COALESCE(race, '')), '') IS NOT NULL
        GROUP BY LOWER(TRIM(race))
        ORDER BY total_xp DESC
      `);
      const rows = extractRows<{ rkey?: string | null }>(raceWarRaw);
      const targetKey = normalizeRaceKey(out.raceLabel);
      const standing = rows.findIndex((row) => normalizeRaceKey(row.rkey) === targetKey);
      if (standing >= 0) out.raceWarRank = standing + 1;
    } catch {
      // ignore
    }
  }

  return out;
}

/**
 * GET /api/profile-card/:discordId
 *
 * Renders the official 1000x360 Dragon Ball FR profile card matching the
 * Discord bot's exact model, with embedded base64 avatar, theme banner or
 * cropped episode/databook artwork, Discord color role tint, rank, and XP bar.
 */
export async function GET(req: NextRequest, context: { params: Promise<{ discordId: string }> }) {
  const { discordId } = await context.params;
  if (!ID_DISCORD.test(discordId)) {
    return new NextResponse("Identifiant Discord invalide", { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const reqOrigin = req.nextUrl.origin;
  const bgKeyParam = sp.get("bgKey");
  const isLivePreview = sp.get("preview") === "1" || bgKeyParam !== null;
  const hasCacheBuster = sp.has("v") || sp.has("ts");
  const hasPreviewBg = bgKeyParam !== null;

  const result = await getShenronUserResult(discordId);
  if (result.status !== "ok") {
    return new NextResponse("Profil introuvable", {
      status: result.status === "absent" ? 404 : 503,
    });
  }

  // Read fresh equipped slots directly from PostgreSQL (sequentially, Hyperdrive-safe)
  // so saving in the Card Studio reflects immediately without waiting for API HTTP caches.
  const freshEquipped = await readFreshEquippedFromDb(discordId);
  const dbEquipped = freshEquipped ?? {
    card: result.user.equipped?.card ?? null,
    badge: result.user.equipped?.badge ?? null,
    color: result.user.equipped?.color ?? null,
    title: result.user.equipped?.title ?? null,
    banner: result.user.equipped?.banner ?? null,
  };

  // In live preview mode, an empty query param (`?badge=&title=&color=`) explicitly means
  // "unequipped" (`null`), never falling back to the previously saved DB value.
  const pickSlot = (param: string, fallback: string | null): string | null => {
    if (sp.has(param)) {
      const v = sp.get(param)?.trim() ?? "";
      return v || null;
    }
    return fallback;
  };

  const rawTheme = pickSlot("theme", dbEquipped.card) ?? "default";
  const rawBanner = sp.has("banner")
    ? pickSlot("banner", null)
    : sp.has("theme")
      ? null
      : dbEquipped.banner;
  const rawColor = pickSlot("color", dbEquipped.color);
  const rawBadge = pickSlot("badge", dbEquipped.badge);
  const rawTitle = pickSlot("title", dbEquipped.title);

  // Sequential DB reads (never concurrent `Promise.all` on Hyperdrive pg.Client).
  const resolvedColorHex = await resolveColorHexFromDb(rawColor);
  const savedPrefs = await readProfileCardPrefs(discordId);
  const activeTheme = resolveProfileCardTheme(rawTheme, resolvedColorHex ?? rawColor);

  // Resolve display labels for equipped title & badge keys (`title_saiyan_prince` -> "Prince des Saiyans").
  let displayTitle = rawTitle;
  let displayBadge = rawBadge;
  if (rawTitle || rawBadge) {
    const catalog = await readMergedShopCatalogFromDb().catch(() => []);
    if (rawTitle) {
      const hit = catalog.find((it) => it.type === "title" && it.key === rawTitle);
      if (hit) displayTitle = hit.name;
    }
    if (rawBadge) {
      const hit = catalog.find((it) => it.type === "badge" && it.key === rawBadge);
      if (hit) displayBadge = hit.name;
    }
  }

  // Duo Fusion Card mode (`?mode=fusion`) when the member has a fusion partner!
  if (sp.get("mode") === "fusion" && result.user.fusion?.partnerId) {
    const partnerRes = await getShenronUserResult(result.user.fusion.partnerId);
    if (partnerRes.status === "ok") {
      const [avA, avB, bgLoad] = await Promise.all([
        result.user.avatarUrl && /^https:\/\/cdn\.discordapp\.com\//i.test(result.user.avatarUrl)
          ? loadImageAsDataUri(result.user.avatarUrl, reqOrigin, 512_000, 2_000)
          : Promise.resolve({ dataUri: null, reason: "no-avatar" }),
        partnerRes.user.avatarUrl &&
        /^https:\/\/cdn\.discordapp\.com\//i.test(partnerRes.user.avatarUrl)
          ? loadImageAsDataUri(partnerRes.user.avatarUrl, reqOrigin, 512_000, 2_000)
          : Promise.resolve({ dataUri: null, reason: "no-avatar" }),
        loadImageAsDataUri(activeTheme.bannerPath, reqOrigin, 2_500_000, 3_500),
      ]);
      const fusionSvg = renderFusionDuoCardSvg({
        user: result.user,
        partner: partnerRes.user,
        userAvatarDataUri: avA.dataUri,
        partnerAvatarDataUri: avB.dataUri,
        customBg: bgLoad.dataUri
          ? { imageDataUri: bgLoad.dataUri, cropX: 50, cropY: 50, zoom: 1.05, opacity: 0.4 }
          : null,
      });
      return new NextResponse(fusionSvg, {
        status: 200,
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "cache-control": "public, max-age=60, stale-while-revalidate=300",
          "x-content-type-options": "nosniff",
          "x-card-mode": "fusion",
        },
      });
    }
  }

  // Merge saved card style with optional live preview query overrides
  const effectiveStyle = sanitizeCardStyle({
    ...savedPrefs.style,
    ...(sp.get("layout") ? { layout: sp.get("layout") as CardLayoutId } : {}),
    ...(sp.get("frame") ? { avatarFrame: sp.get("frame") as AvatarFrameId } : {}),
    ...(sp.get("gauge") ? { xpGauge: sp.get("gauge") as XpGaugeStyle } : {}),
    ...(sp.get("overlay") ? { bannerOverlay: sp.get("overlay") as CardBannerOverlayId } : {}),
    ...(sp.get("stickers") !== null
      ? {
          stickers: (sp.get("stickers") ?? "").split(",").filter(Boolean) as CardStickerId[],
        }
      : {}),
    ...(sp.get("stats")
      ? {
          stats: (sp.get("stats") ?? "").split(",").filter(Boolean) as [
            CardStatKey,
            CardStatKey,
            CardStatKey,
            CardStatKey,
          ],
        }
      : {}),
    ...(sp.get("quote") !== null ? { quoteId: sp.get("quote") || null } : {}),
    ...(sp.get("arc") ? { arcTheme: sp.get("arc") as ProfileCardStyleConfig["arcTheme"] } : {}),
  });
  const syncedArcColorHex = arcThemeCardAccent(effectiveStyle.arcTheme);

  // Resolve custom cropped background (preview query params override saved DB config).
  let targetBg: {
    imageUrl: string;
    cropX: number;
    cropY: number;
    zoom: number;
    opacity: number;
    flipX: boolean;
    filter: CardBgFilter;
  } | null = null;

  if (hasPreviewBg) {
    if (bgKeyParam && parseCardMediaKey(bgKeyParam)) {
      const media = await resolveCardMediaByKey(bgKeyParam);
      if (media?.imageUrl) {
        const clamped = clampCropConfig({
          cropX: sp.get("bgX") !== null ? Number(sp.get("bgX")) : 50,
          cropY: sp.get("bgY") !== null ? Number(sp.get("bgY")) : 50,
          zoom: sp.get("bgZoom") !== null ? Number(sp.get("bgZoom")) : 1.15,
          opacity: sp.get("bgOpacity") !== null ? Number(sp.get("bgOpacity")) : 0.55,
          flipX: sp.get("bgFlipX") === "1" || sp.get("bgFlipX") === "true",
          filter: (sp.get("bgFilter") as CardBgFilter) || "none",
        });
        targetBg = { imageUrl: media.imageUrl, ...clamped };
      }
    }
  } else if (savedPrefs.customBg?.mediaKey) {
    const media = await resolveCardMediaByKey(savedPrefs.customBg.mediaKey);
    const imageUrl = media?.imageUrl || savedPrefs.customBg.imageUrl;
    if (imageUrl) {
      targetBg = {
        imageUrl,
        ...clampCropConfig(savedPrefs.customBg),
      };
    }
  }

  // Resolve equipped shop banner when no explicit customBg is active (so banners are NEVER blocked by themes).
  if (!targetBg && rawBanner) {
    const bannerMedia = await resolveCardMediaByKey(`banner:${rawBanner}`);
    if (bannerMedia?.imageUrl) {
      targetBg = {
        imageUrl: bannerMedia.imageUrl,
        cropX: 50,
        cropY: 50,
        zoom: 1.05,
        opacity: 0.55,
        flipX: false,
        filter: "none",
      };
    }
  }

  // Fallback to the active theme's official banner image so themes ALWAYS show their artwork!
  if (!targetBg && activeTheme.bannerPath) {
    targetBg = {
      imageUrl: activeTheme.bannerPath,
      cropX: 50,
      cropY: 50,
      zoom: 1.05,
      opacity: 0.48,
      flipX: false,
      filter: "none",
    };
  }

  // Machine-readable Studio state for the Discord bot (`?format=json`) so `/profil`
  // renders 100% natively in Skia with exact parity even when HTTP transport is used.
  if (sp.get("format") === "json") {
    const normalizePublicMediaUrl = (url: string): string => {
      const m = url.match(/^(?:https?:\/\/(?:www\.)?dragonballfr\.com)?\/api\/wiki-assets\/(.+)$/i);
      if (m) return `https://cdn.dragonballfr.com/assets/wiki/${m[1]}`;
      return url;
    };
    const effectiveCustomBg = savedPrefs.customBg?.imageUrl
      ? {
          ...clampCropConfig(savedPrefs.customBg),
          mediaKey: savedPrefs.customBg.mediaKey,
          imageUrl: normalizePublicMediaUrl(targetBg?.imageUrl || savedPrefs.customBg.imageUrl),
          title: savedPrefs.customBg.title ?? null,
        }
      : rawBanner && targetBg?.imageUrl
        ? {
            mediaKey: `banner:${rawBanner}`,
            imageUrl: normalizePublicMediaUrl(targetBg.imageUrl),
            title: rawBanner,
            cropX: targetBg.cropX,
            cropY: targetBg.cropY,
            zoom: targetBg.zoom,
            opacity: targetBg.opacity,
            flipX: targetBg.flipX,
            filter: targetBg.filter,
          }
        : null;
    const extraStatsJson = await readExtraProfileStats(discordId, effectiveStyle.stats, true);
    const quoteNorm = effectiveStyle.quoteId?.replace(/^quote_/, "") ?? null;
    const quoteText = quoteNorm
      ? (CANON_CARD_QUOTES.find((q) => q.id === quoteNorm || q.key === effectiveStyle.quoteId)
          ?.text ?? null)
      : null;
    return NextResponse.json(
      {
        discordId,
        equipped: dbEquipped,
        displayTitle: displayTitle ?? null,
        displayBadge: displayBadge ?? null,
        colorHex:
          resolvedColorHex ?? (rawColor?.startsWith("#") ? rawColor : null) ?? syncedArcColorHex,
        customBg: effectiveCustomBg,
        style: effectiveStyle,
        quoteText,
        extraStats: {
          knowledgeScore: extraStatsJson.knowledgeScore,
          knowledgeRank: extraStatsJson.knowledgeRank,
          raceLabel: extraStatsJson.raceLabel,
          raceRank: extraStatsJson.raceRank,
          raceWarRank: extraStatsJson.raceWarRank,
          favoriteCharacter: extraStatsJson.favoriteCharacter,
          hatedCharacter: extraStatsJson.hatedCharacter,
        },
        favorites: extraStatsJson.favorites,
        hatedList: extraStatsJson.hatedList,
        achievementsCount: result.user.achievements?.length ?? 0,
        inventoryCount: result.user.inventory?.length ?? 0,
      },
      {
        status: 200,
        headers: {
          "cache-control": "no-store",
        },
      },
    );
  }

  const [avatarLoad, bgLoad, wordmarkLoad, extraStats] = await Promise.all([
    result.user.avatarUrl && /^https:\/\/cdn\.discordapp\.com\//i.test(result.user.avatarUrl)
      ? loadImageAsDataUri(result.user.avatarUrl, reqOrigin, 512_000, 2_000)
      : Promise.resolve({ dataUri: null, reason: "no-avatar" }),
    targetBg
      ? loadImageAsDataUri(targetBg.imageUrl, reqOrigin, 2_500_000, 5_000)
      : Promise.resolve({ dataUri: null, reason: "no-bg" }),
    loadImageAsDataUri("/brand/dragonballfr-logo-512.png", reqOrigin, 512_000, 2_000),
    readExtraProfileStats(discordId, effectiveStyle.stats),
  ]);

  const customBg: RenderProfileCardCustomBg | null =
    targetBg && bgLoad.dataUri
      ? {
          imageDataUri: bgLoad.dataUri,
          cropX: targetBg.cropX,
          cropY: targetBg.cropY,
          zoom: targetBg.zoom,
          opacity: targetBg.opacity,
          flipX: targetBg.flipX,
          filter: targetBg.filter,
        }
      : null;

  const svg = renderOfficialProfileCardSvg({
    user: {
      ...result.user,
      equipped: dbEquipped,
    },
    theme: rawTheme,
    badge: displayBadge,
    title: displayTitle,
    color: resolvedColorHex ?? rawColor ?? syncedArcColorHex,
    rank: extraStats.rank,
    messageCount: extraStats.messageCount,
    knowledgeScore: extraStats.knowledgeScore,
    knowledgeRank: extraStats.knowledgeRank,
    raceLabel: extraStats.raceLabel,
    raceRank: extraStats.raceRank,
    raceWarRank: extraStats.raceWarRank,
    favoriteCharacter: extraStats.favoriteCharacter,
    hatedCharacter: extraStats.hatedCharacter,
    avatarDataUri: avatarLoad.dataUri,
    wordmarkDataUri: wordmarkLoad.dataUri,
    customBg,
    style: effectiveStyle,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control":
        isLivePreview || hasCacheBuster
          ? "private, no-store, max-age=0"
          : "public, max-age=30, stale-while-revalidate=120",
      "x-content-type-options": "nosniff",
      "x-card-bg": customBg ? `embedded:${bgLoad.reason}` : `gradient-only:${bgLoad.reason}`,
    },
  });
}
