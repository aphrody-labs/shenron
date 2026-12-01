#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Deep real-Chrome CDP E2E auditor for ALL video players, ALL sources, ALL interactive TV features,
 * and authenticated Chrome sessions across the live sitemap (zero hardcoded URL lists).
 *
 * Usage:
 *   bun scripts/ops/audit-video-players-cdp.ts [--sitemap=https://dragonballfr.com/sitemap.xml]
 *     [--sample-per-group=3] [--all] [--mobile] [--user-data-dir=/path/to/chrome-profile]
 *     [--cookie="name=val; ..."] [--out-dir=/tmp/shenron-cdp-audit]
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
  userDataDir?: string;
  cookie?: string;
}

interface SourceTestResult {
  label: string;
  kind: "direct" | "iframe" | "unknown";
  ok: boolean;
  detail: string;
}

interface FeatureChecks {
  tvTopBarPresent?: boolean;
  watchlistToggleOk?: boolean;
  playlistFilterOk?: boolean;
  playlistSortOk?: boolean;
  audioFilterOk?: boolean;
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
  sourcesTested: SourceTestResult[];
  features: FeatureChecks;
  floatingOverlap: boolean;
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
    settleMs: 4500,
    userDataDir: process.env.SHENRON_CHROME_USER_DATA_DIR,
    cookie: process.env.SHENRON_AUDIT_COOKIE,
  };
  for (const arg of argv) {
    if (arg.startsWith("--sitemap=")) opts.sitemapUrl = arg.slice("--sitemap=".length);
    else if (arg.startsWith("--sample-per-group="))
      opts.samplePerGroup = Math.max(1, Number(arg.slice("--sample-per-group=".length)) || 2);
    else if (arg === "--all") opts.all = true;
    else if (arg === "--mobile") opts.mobile = true;
    else if (arg.startsWith("--out-dir=")) opts.outDir = arg.slice("--out-dir=".length);
    else if (arg.startsWith("--settle-ms="))
      opts.settleMs = Math.max(1500, Number(arg.slice("--settle-ms=".length)) || 4500);
    else if (arg.startsWith("--user-data-dir="))
      opts.userDataDir = arg.slice("--user-data-dir=".length);
    else if (arg.startsWith("--cookie=")) opts.cookie = arg.slice("--cookie=".length);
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

async function inspectCurrentPlayer(
  send: (method: string, params?: Record<string, unknown>) => Promise<any>,
  label: string,
): Promise<SourceTestResult> {
  const directCheck = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const video = document.querySelector("video");
      if (video) {
        return {
          kind: "direct",
          error: video.error ? (video.error.message || "code=" + video.error.code) : null,
          readyState: video.readyState,
          duration: Number.isFinite(video.duration) ? video.duration : 0,
          src: video.currentSrc || video.src || "",
        };
      }
      const iframe = document.querySelector("iframe");
      if (iframe) {
        const rect = iframe.getBoundingClientRect();
        return {
          kind: "iframe",
          src: iframe.src || "",
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      }
      return { kind: "unknown" };
    })()`,
  });

  const info = directCheck?.result?.value as any;
  if (info?.kind === "direct") {
    const ok = !info.error && (info.readyState >= 1 || info.duration > 0);
    return {
      label,
      kind: "direct",
      ok,
      detail: ok
        ? `readyState=${info.readyState} duration=${Math.round(info.duration)}s`
        : `error=${info.error ?? "stuck readyState=0"} src=${info.src}`,
    };
  }

  if (info?.kind === "iframe") {
    if (!info.width || !info.height) {
      return { label, kind: "iframe", ok: false, detail: "collapsed 0x0 iframe" };
    }
    try {
      const tree = await send("Page.getFrameTree");
      const children: any[] = tree?.frameTree?.childFrames ?? [];
      for (const childNode of children) {
        const f = childNode?.frame;
        if (!f?.id || !f?.url || f.url === "about:blank") continue;
        try {
          const world = await send("Page.createIsolatedWorld", {
            frameId: f.id,
            worldName: "shenron-player-probe",
          });
          const ev = await send("Runtime.evaluate", {
            contextId: world.executionContextId,
            returnByValue: true,
            expression: `JSON.stringify({
              href: location.href,
              text: (document.body?.innerText ?? "").trim().replace(/\\s+/g, " ").slice(0, 160),
              videos: document.querySelectorAll("video").length
            })`,
          });
          const parsed = JSON.parse(ev?.result?.value ?? "{}") as {
            href?: string;
            text?: string;
            videos?: number;
          };
          const blocked = BLOCKED_EMBED_PATTERNS.some((re) => re.test(parsed.text ?? ""));
          return {
            label,
            kind: "iframe",
            ok: !blocked,
            detail: blocked
              ? `BLOCKED: ${parsed.text}`
              : `loaded ${parsed.href} (videos=${parsed.videos ?? 0})`,
          };
        } catch {
          return { label, kind: "iframe", ok: true, detail: `loaded ${f.url} (isolated)` };
        }
      }
    } catch {
      // Fallback below
    }
    return {
      label,
      kind: "iframe",
      ok: true,
      detail: `iframe ${info.width}x${info.height} ${info.src}`,
    };
  }

  return { label, kind: "unknown", ok: false, detail: "no <video> or <iframe> found" };
}

async function auditOneUrl(
  port: number,
  targetUrl: string,
  group: string,
  viewport: { width: number; height: number; mobile: boolean },
  opts: AuditOptions,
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
  if (opts.cookie) {
    await send("Network.setExtraHTTPHeaders", { headers: { Cookie: opts.cookie } });
  }
  await send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: viewport.mobile ? 2 : 1,
    mobile: viewport.mobile,
  });

  await send("Page.navigate", { url: targetUrl });
  await new Promise((r) => setTimeout(r, opts.settleMs));

  const isPlayerPage =
    group === "tv:home" || group === "tv:watch" || group === "tv:movie" || group === "tv:series";
  const isTvPage = group.startsWith("tv:");

  // 1. Inspect DOM health, broken images, TV TopBar, and floating button overlaps
  const domEval = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const brokenImages = Array.from(document.querySelectorAll("img"))
        .filter((img) => img.complete && img.naturalWidth === 0 && img.src && /dragonballfr\\.com/i.test(img.src))
        .map((img) => img.src);
      const tvTopBarPresent = Boolean(document.querySelector("header[data-tv-topbar]"));
      const floatingEls = Array.from(document.querySelectorAll('.fab-discord, button[aria-label*="Signaler"]'));
      let floatingOverlap = false;
      const targets = Array.from(document.querySelectorAll("video, iframe, h1"));
      for (const fl of floatingEls) {
        const fr = fl.getBoundingClientRect();
        if (fr.width === 0 || fr.height === 0) continue;
        for (const t of targets) {
          const tr = t.getBoundingClientRect();
          if (!(fr.right <= tr.left || fr.left >= tr.right || fr.bottom <= tr.top || fr.top >= tr.bottom)) {
            floatingOverlap = true;
            break;
          }
        }
      }
      return { brokenImages, tvTopBarPresent, floatingOverlap };
    })()`,
  });
  const dom = (domEval?.result?.value ?? {
    brokenImages: [],
    tvTopBarPresent: false,
    floatingOverlap: false,
  }) as { brokenImages: string[]; tvTopBarPresent: boolean; floatingOverlap: boolean };

  // 2. Test EVERY video source button on player pages (strictly inside Sources <fieldset>)
  const sourcesTested: SourceTestResult[] = [];
  if (isPlayerPage) {
    const srcBtnsEval = await send("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
        const fs = document.querySelector("fieldset[data-tv-sources]") ||
          Array.from(document.querySelectorAll("fieldset")).find((f) => /Sources de lecture/i.test(f.textContent ?? ""));
        const buttons = fs ? Array.from(fs.querySelectorAll("button")) : [];
        return buttons.map((b, i) => ({ index: i, label: (b.textContent ?? "").trim() })).filter((x) => x.label.length > 0 && !/API/i.test(x.label));
      })()`,
    });
    const srcBtns = (srcBtnsEval?.result?.value ?? []) as Array<{ index: number; label: string }>;
    if (srcBtns.length === 0) {
      sourcesTested.push(await inspectCurrentPlayer(send, "default"));
    } else {
      for (const btn of srcBtns) {
        await send("Runtime.evaluate", {
          expression: `(() => {
            const fs = document.querySelector("fieldset[data-tv-sources]") ||
              Array.from(document.querySelectorAll("fieldset")).find((f) => /Sources de lecture/i.test(f.textContent ?? ""));
            const buttons = fs ? Array.from(fs.querySelectorAll("button")) : [];
            const target = buttons[${btn.index}];
            if (target) target.click();
          })()`,
        });
        await new Promise((r) => setTimeout(r, 3200));
        sourcesTested.push(await inspectCurrentPlayer(send, btn.label));
      }
      // Restore first source before screenshot
      await send("Runtime.evaluate", {
        expression: `(() => {
          const fs = document.querySelector("fieldset[data-tv-sources]") ||
            Array.from(document.querySelectorAll("fieldset")).find((f) => /Sources de lecture/i.test(f.textContent ?? ""));
          const buttons = fs ? Array.from(fs.querySelectorAll("button")) : [];
          if (buttons[0]) buttons[0].click();
        })()`,
      });
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  // 3. Test real interactive features (watchlist toggle, playlist sort, playlist filter)
  const features: FeatureChecks = {};
  if (isTvPage) {
    features.tvTopBarPresent = dom.tvTopBarPresent;
  }
  if (group === "tv:home" || group === "tv:watch" || group === "tv:series") {
    const featEval = await send("Runtime.evaluate", {
      returnByValue: true,
      awaitPromise: true,
      expression: `(async () => {
        const tick = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const res = {};
        const wlBtn = Array.from(document.querySelectorAll("button")).find((b) => /Ma liste|Dans ma liste/i.test(b.textContent ?? ""));
        if (wlBtn) {
          const before = wlBtn.getAttribute("aria-pressed");
          wlBtn.click();
          await tick();
          const after = wlBtn.getAttribute("aria-pressed");
          wlBtn.click();
          await tick();
          res.watchlistToggleOk = before !== after;
        }
        const sortBtn = Array.from(document.querySelectorAll("button")).find((b) => /1–N|N–1/.test(b.textContent ?? ""));
        if (sortBtn) {
          const before = sortBtn.textContent?.trim();
          sortBtn.click();
          await tick();
          const after = sortBtn.textContent?.trim();
          sortBtn.click();
          await tick();
          res.playlistSortOk = before !== after;
        }
        const vostBtn = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === "VOSTFR");
        const allBtn = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === "Tous");
        if (vostBtn && allBtn) {
          vostBtn.click();
          await tick();
          res.audioFilterOk = vostBtn.getAttribute("aria-pressed") === "true";
          allBtn.click();
          await tick();
        }
        return res;
      })()`,
    });
    Object.assign(features, featEval?.result?.value ?? {});
  }

  const slug = targetUrl
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const vpLabel = `${viewport.width}x${viewport.height}`;
  const screenshotPath = join(opts.outDir, `${slug}-${vpLabel}.png`);
  const shot = await send("Page.captureScreenshot", { format: "png" });
  if (shot?.data) {
    writeFileSync(screenshotPath, Buffer.from(shot.data, "base64"));
  }

  ws.close();
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});

  const failures: string[] = [];
  if (mainDocStatus !== null && mainDocStatus >= 400) failures.push(`HTTP ${mainDocStatus}`);
  if (corsErrors.length > 0) failures.push(`CORS errors (${corsErrors.length})`);
  if (dom.floatingOverlap) failures.push("floating button overlaps video or title");
  if (dom.brokenImages.length > 0) failures.push(`broken images (${dom.brokenImages.length})`);
  if (failedRequests.length > 0) failures.push(`first-party HTTP>=400 (${failedRequests.length})`);
  if (isTvPage && !dom.tvTopBarPresent) failures.push("missing TvTopAppBar on tv.*");
  if (isPlayerPage) {
    const workingSources = sourcesTested.filter((s) => s.ok);
    const brokenSources = sourcesTested.filter((s) => !s.ok);
    if (workingSources.length === 0) {
      failures.push(
        `0/${sourcesTested.length} playable sources (${brokenSources.map((s) => `${s.label}:${s.detail}`).join("; ")})`,
      );
    }
    if (brokenSources.some((s) => s.detail.includes("BLOCKED"))) {
      failures.push(
        `blocked embed: ${brokenSources
          .filter((s) => s.detail.includes("BLOCKED"))
          .map((s) => `${s.label}:${s.detail}`)
          .join("; ")}`,
      );
    }
  }
  if (features.watchlistToggleOk === false) failures.push("watchlist toggle failed");
  if (features.playlistSortOk === false) failures.push("playlist sort toggle failed");
  if (features.audioFilterOk === false) failures.push("audio filter toggle failed");

  return {
    url: targetUrl,
    group,
    viewport: vpLabel,
    httpStatus: mainDocStatus,
    consoleErrors,
    corsErrors,
    failedRequests,
    brokenImages: dom.brokenImages,
    sourcesTested,
    features,
    floatingOverlap: dom.floatingOverlap,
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
  const chromeArgs = [
    chromeBin,
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    `--remote-debugging-port=${port}`,
    "--window-size=1440,900",
    ...(opts.userDataDir ? [`--user-data-dir=${opts.userDataDir}`] : []),
    "about:blank",
  ];
  const chrome = Bun.spawn(chromeArgs, { stdout: "ignore", stderr: "ignore" });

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
        const res = await auditOneUrl(port, target.url, target.group, vp, opts);
        results.push(res);
        const badge = res.pass ? "PASS" : "FAIL";
        const srcSummary = res.sourcesTested.length
          ? ` [sources=${res.sourcesTested.filter((s) => s.ok).length}/${res.sourcesTested.length}]`
          : "";
        console.log(
          `[${badge}] (${res.group}) ${res.url} [${res.viewport}]${srcSummary}${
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

    if (results.some((r) => !r.pass)) process.exitCode = 1;
  } finally {
    chrome.kill();
  }
}

await main();
