#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Deep real-Chrome CDP auditor for video players, embeds, images, console/CORS errors,
 * and UI overlap across the live sitemap (zero hardcoded URL lists).
 *
 * Usage:
 *   bun scripts/ops/audit-video-players-cdp.ts [--sitemap=https://dragonballfr.com/sitemap.xml]
 *     [--sample-per-group=3] [--all] [--mobile] [--out-dir=/tmp/shenron-cdp-audit]
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface AuditOptions {
  sitemapUrl: string;
  samplePerGroup: number;
  all: boolean;
  mobile: boolean;
  outDir: string;
  settleMs: number;
}

interface FrameInspection {
  href: string;
  textSample: string;
  videoCount: number;
  blockedEmbed: boolean;
}

interface PageAuditResult {
  url: string;
  group: string;
  viewport: string;
  httpStatus: number | null;
  consoleErrors: string[];
  corsErrors: string[];
  failedRequests: Array<{ url: string; status: number }>;
  brokenImages: string[];
  videoSummary: {
    videoElements: number;
    videoErrors: number;
    stuckLoading: boolean;
    iframeCount: number;
    iframeFrames: FrameInspection[];
  };
  fabOverlap: boolean;
  screenshotPath: string;
  pass: boolean;
  failures: string[];
}

function parseArgs(argv: string[]): AuditOptions {
  const opts: AuditOptions = {
    sitemapUrl: "https://dragonballfr.com/sitemap.xml",
    samplePerGroup: 2,
    all: false,
    mobile: false,
    outDir: "/tmp/shenron-cdp-audit",
    settleMs: 5000,
  };
  for (const arg of argv) {
    if (arg.startsWith("--sitemap=")) opts.sitemapUrl = arg.slice("--sitemap=".length);
    else if (arg.startsWith("--sample-per-group="))
      opts.samplePerGroup = Math.max(1, Number(arg.slice("--sample-per-group=".length)) || 2);
    else if (arg === "--all") opts.all = true;
    else if (arg === "--mobile") opts.mobile = true;
    else if (arg.startsWith("--out-dir=")) opts.outDir = arg.slice("--out-dir=".length);
    else if (arg.startsWith("--settle-ms="))
      opts.settleMs = Math.max(1500, Number(arg.slice("--settle-ms=".length)) || 5000);
  }
  return opts;
}

function findChromeExecutable(): string {
  const candidates = [
    process.env.CHROME_BIN,
    process.env.CHROMIUM_BIN,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe",
    "/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  ].filter((p): p is string => Boolean(p));
  for (const bin of candidates) {
    if (existsSync(bin)) return bin;
  }
  throw new Error(
    "No Chrome/Chromium executable found (set CHROME_BIN or install Chrome/Chromium).",
  );
}

async function discoverSitemapUrls(sitemapUrl: string): Promise<string[]> {
  const res = await fetch(sitemapUrl, { redirect: "follow" });
  if (!res.ok) throw new Error(`Failed to fetch sitemap ${sitemapUrl}: HTTP ${res.status}`);
  const xml = await res.text();
  const urls: string[] = [];
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const loc = match[1]?.trim();
    if (loc) urls.push(loc);
  }
  return urls;
}

function classifyMediaUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    const p = u.pathname;
    if (host.startsWith("tv.") || p.startsWith("/tv")) {
      const sub = p.replace(/^\/tv(?=\/|$)/, "") || "/";
      if (sub === "/") return "tv:home";
      if (sub.startsWith("/watch/")) return "tv:watch";
      if (sub.startsWith("/series/")) return "tv:series";
      if (sub.startsWith("/movies/")) return "tv:movie";
      if (sub === "/movies") return "tv:movies-index";
      if (sub === "/timeline") return "tv:timeline";
    }
    if (p.startsWith("/wiki/episodes/series/")) return "legacy:series";
    if (p.startsWith("/wiki/episodes/")) return "legacy:episode";
    if (p.startsWith("/wiki/movies/")) return "legacy:movie";
    if (p === "/wiki/interviews" || p.startsWith("/wiki/interviews/")) return "wiki:interviews";
    if (p === "/games") return "site:games";
    return null;
  } catch {
    return null;
  }
}

function selectRepresentativeUrls(
  urls: string[],
  samplePerGroup: number,
  all: boolean,
): Array<{ url: string; group: string }> {
  const buckets = new Map<string, string[]>();
  for (const url of urls) {
    const group = classifyMediaUrl(url);
    if (!group) continue;
    const list = buckets.get(group) ?? [];
    list.push(url);
    buckets.set(group, list);
  }

  const selected: Array<{ url: string; group: string }> = [];
  for (const [group, list] of buckets.entries()) {
    if (all || list.length <= samplePerGroup) {
      for (const url of list) selected.push({ url, group });
      continue;
    }
    // Evenly stratified sample across the full catalog (beginning, middle, end)
    const step = (list.length - 1) / Math.max(1, samplePerGroup - 1);
    const picked = new Set<number>();
    for (let i = 0; i < samplePerGroup; i++) {
      picked.add(Math.round(i * step));
    }
    for (const idx of picked) {
      const url = list[idx];
      if (url) selected.push({ url, group });
    }
  }
  return selected;
}

const BLOCKED_EMBED_PATTERNS = [
  /the embed could not be loaded/i,
  /this video not found/i,
  /file was deleted/i,
  /video has been removed/i,
];

async function auditOneUrl(
  port: number,
  targetUrl: string,
  group: string,
  viewport: { width: number; height: number; mobile: boolean },
  outDir: string,
  settleMs: number,
): Promise<PageAuditResult> {
  const target = (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
    method: "PUT",
  }).then((r) => r.json())) as { id: string; webSocketDebuggerUrl: string };

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = (err) => reject(err);
  });

  let seq = 1;
  const pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();
  const consoleErrors: string[] = [];
  const corsErrors: string[] = [];
  const failedRequests: Array<{ url: string; status: number }> = [];
  let mainDocStatus: number | null = null;

  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(String(event.data));
    if (typeof msg.id === "number" && pending.has(msg.id)) {
      const p = pending.get(msg.id)!;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message ?? JSON.stringify(msg.error)));
      else p.resolve(msg.result);
      return;
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
      const text = (msg.params.args ?? [])
        .map((a: any) => a.value ?? a.description ?? "")
        .join(" ")
        .trim();
      if (text) {
        if (/cors|access-control-allow-origin/i.test(text)) corsErrors.push(text);
        else consoleErrors.push(text);
      }
    } else if (msg.method === "Log.entryAdded" && msg.params?.entry?.level === "error") {
      const text = String(msg.params.entry.text ?? "").trim();
      if (text) {
        if (/cors|access-control-allow-origin/i.test(text)) corsErrors.push(text);
        else consoleErrors.push(text);
      }
    } else if (msg.method === "Network.responseReceived") {
      const resp = msg.params?.response;
      const type = msg.params?.type;
      if (type === "Document" && mainDocStatus === null && typeof resp?.status === "number") {
        mainDocStatus = resp.status;
      }
      if (typeof resp?.status === "number" && resp.status >= 400) {
        const u = String(resp.url ?? "");
        // Ignore third-party ad/tracker domains outside our own origins and known video embeds
        if (/dragonballfr\.com/i.test(u)) {
          failedRequests.push({ url: u, status: resp.status });
        }
      }
    }
  });

  const send = (method: string, params: Record<string, unknown> = {}) =>
    new Promise<any>((resolve, reject) => {
      const id = seq++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Log.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: viewport.mobile ? 2 : 1,
    mobile: viewport.mobile,
  });

  await send("Page.navigate", { url: targetUrl });
  await new Promise((r) => setTimeout(r, settleMs));

  const domEval = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const videos = Array.from(document.querySelectorAll("video"));
      const videoErrors = videos.filter((v) => v.error !== null).length;
      const bodyText = document.body?.innerText ?? "";
      const stuckLoading = videos.length > 0 && /Chargement de la vid/i.test(bodyText) && videos.every((v) => v.readyState === 0);
      const iframes = Array.from(document.querySelectorAll("iframe"));
      const brokenImages = Array.from(document.querySelectorAll("img"))
        .filter((img) => img.complete && img.naturalWidth === 0 && img.src && /dragonballfr\\.com/i.test(img.src))
        .map((img) => img.src);
      const fab = document.querySelector(".fab-discord");
      let fabOverlap = false;
      if (fab) {
        const fr = fab.getBoundingClientRect();
        if (fr.width > 0 && fr.height > 0) {
          const targets = Array.from(document.querySelectorAll("video, iframe, h1"));
          for (const el of targets) {
            const tr = el.getBoundingClientRect();
            const overlap = !(fr.right <= tr.left || fr.left >= tr.right || fr.bottom <= tr.top || fr.top >= tr.bottom);
            if (overlap) { fabOverlap = true; break; }
          }
        }
      }
      return {
        videoElements: videos.length,
        videoErrors,
        stuckLoading,
        iframeCount: iframes.length,
        brokenImages,
        fabOverlap,
      };
    })()`,
  });

  const dom = (domEval?.result?.value ?? {
    videoElements: 0,
    videoErrors: 0,
    stuckLoading: false,
    iframeCount: 0,
    brokenImages: [],
    fabOverlap: false,
  }) as {
    videoElements: number;
    videoErrors: number;
    stuckLoading: boolean;
    iframeCount: number;
    brokenImages: string[];
    fabOverlap: boolean;
  };

  // Deeply inspect child iframes via CDP FrameTree + IsolatedWorld
  const iframeFrames: FrameInspection[] = [];
  try {
    const tree = await send("Page.getFrameTree");
    const children: any[] = tree?.frameTree?.childFrames ?? [];
    for (const childNode of children) {
      const f = childNode?.frame;
      if (!f?.id || !f?.url || f.url === "about:blank") continue;
      try {
        const world = await send("Page.createIsolatedWorld", {
          frameId: f.id,
          worldName: "shenron-audit",
        });
        const ev = await send("Runtime.evaluate", {
          contextId: world.executionContextId,
          returnByValue: true,
          expression: `JSON.stringify({
            href: location.href,
            textSample: (document.body?.innerText ?? "").trim().replace(/\\s+/g, " ").slice(0, 160),
            videoCount: document.querySelectorAll("video").length
          })`,
        });
        const parsed = JSON.parse(ev?.result?.value ?? "{}") as {
          href?: string;
          textSample?: string;
          videoCount?: number;
        };
        const sample = parsed.textSample ?? "";
        iframeFrames.push({
          href: parsed.href ?? f.url,
          textSample: sample,
          videoCount: parsed.videoCount ?? 0,
          blockedEmbed: BLOCKED_EMBED_PATTERNS.some((re) => re.test(sample)),
        });
      } catch {
        iframeFrames.push({
          href: f.url,
          textSample: "(cross-origin isolated)",
          videoCount: 0,
          blockedEmbed: false,
        });
      }
    }
  } catch {
    // Ignore frame tree errors on single-frame pages
  }

  const slug = targetUrl
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const vpLabel = `${viewport.width}x${viewport.height}`;
  const screenshotPath = join(outDir, `${slug}-${vpLabel}.png`);
  const shot = await send("Page.captureScreenshot", { format: "png" });
  if (shot?.data) {
    writeFileSync(screenshotPath, Buffer.from(shot.data, "base64"));
  }

  ws.close();
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});

  const failures: string[] = [];
  if (mainDocStatus !== null && mainDocStatus >= 400) {
    failures.push(`HTTP ${mainDocStatus}`);
  }
  if (corsErrors.length > 0) failures.push(`CORS errors (${corsErrors.length})`);
  if (dom.videoErrors > 0) failures.push(`video element errors (${dom.videoErrors})`);
  if (dom.stuckLoading) failures.push("video player stuck loading (readyState=0)");
  if (iframeFrames.some((f) => f.blockedEmbed)) {
    failures.push(
      `blocked embed: ${iframeFrames
        .filter((f) => f.blockedEmbed)
        .map((f) => f.textSample)
        .join("; ")}`,
    );
  }
  if (dom.fabOverlap) failures.push("DiscordInviteFAB overlaps video player or heading");
  if (dom.brokenImages.length > 0) {
    failures.push(`broken first-party images (${dom.brokenImages.length})`);
  }
  if (failedRequests.length > 0) {
    failures.push(`first-party HTTP >=400 requests (${failedRequests.length})`);
  }

  return {
    url: targetUrl,
    group,
    viewport: vpLabel,
    httpStatus: mainDocStatus,
    consoleErrors,
    corsErrors,
    failedRequests,
    brokenImages: dom.brokenImages,
    videoSummary: {
      videoElements: dom.videoElements,
      videoErrors: dom.videoErrors,
      stuckLoading: dom.stuckLoading,
      iframeCount: dom.iframeCount,
      iframeFrames,
    },
    fabOverlap: dom.fabOverlap,
    screenshotPath,
    pass: failures.length === 0,
    failures,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  mkdirSync(opts.outDir, { recursive: true });
  const chromeBin = findChromeExecutable();
  const sitemapUrls = await discoverSitemapUrls(opts.sitemapUrl);
  const targets = selectRepresentativeUrls(sitemapUrls, opts.samplePerGroup, opts.all);

  if (targets.length === 0) {
    throw new Error(`No media/video URLs discovered in sitemap ${opts.sitemapUrl}`);
  }

  const port = 19400 + Math.floor(Math.random() * 400);
  const chrome = Bun.spawn(
    [
      chromeBin,
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--remote-debugging-port=${port}`,
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "ignore" },
  );

  try {
    let ready = false;
    for (let i = 0; i < 40; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/json/version`);
        if (r.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    if (!ready) throw new Error("Chrome CDP endpoint failed to start");

    const viewports = opts.mobile
      ? [
          { width: 1440, height: 900, mobile: false },
          { width: 390, height: 844, mobile: true },
        ]
      : [{ width: 1440, height: 900, mobile: false }];

    const results: PageAuditResult[] = [];
    for (const target of targets) {
      for (const vp of viewports) {
        const res = await auditOneUrl(
          port,
          target.url,
          target.group,
          vp,
          opts.outDir,
          opts.settleMs,
        );
        results.push(res);
        const badge = res.pass ? "PASS" : "FAIL";
        console.log(
          `[${badge}] (${res.group}) ${res.url} [${res.viewport}]${
            res.failures.length ? ` :: ${res.failures.join(" | ")}` : ""
          }`,
        );
      }
    }

    const reportPath = join(opts.outDir, "video-audit-report.json");
    writeFileSync(
      reportPath,
      JSON.stringify(
        {
          sitemapUrl: opts.sitemapUrl,
          totalSitemapUrls: sitemapUrls.length,
          auditedCount: results.length,
          passed: results.filter((r) => r.pass).length,
          failed: results.filter((r) => !r.pass).length,
          results,
        },
        null,
        2,
      ),
    );
    console.log(`Report saved to ${reportPath}`);

    const failedCount = results.filter((r) => !r.pass).length;
    if (failedCount > 0) {
      process.exitCode = 1;
    }
  } finally {
    chrome.kill();
  }
}

await main();
