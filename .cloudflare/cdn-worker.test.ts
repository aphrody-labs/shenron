// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  clearManifestShardCache,
  handleCdn,
  manifestKey,
  resolveCacheControl,
  type CdnBucket,
  type ManifestEntry,
  type StoredObject,
  type OriginFetch,
} from "./cdn-worker";

const bytes = new TextEncoder().encode("verified-font");
const sha256 = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
const entry: ManifestEntry = {
  sha256,
  size: bytes.length,
  contentType: "font/woff2",
  cacheControl: "public, max-age=31536000, immutable",
};

class Bucket implements CdnBucket {
  entries: Record<string, ManifestEntry> = { "/fonts/a.woff2": entry, "/fonts/alias.woff2": entry };
  objects = new Map<string, Uint8Array>();
  puts = 0;
  reads: string[] = [];
  missingManifest = false;
  metadata(data: Uint8Array): StoredObject {
    return {
      size: data.length,
      customMetadata: { sha256: new Bun.CryptoHasher("sha256").update(data).digest("hex") },
      json: async <T>() => this.entries as T,
    };
  }
  async head(key: string) {
    const data = this.objects.get(key);
    return data ? this.metadata(data) : null;
  }
  async get(key: string, options?: { range?: { offset: number; length: number } }) {
    this.reads.push(key);
    if (key.startsWith("_migration/")) {
      const stored = this.objects.get(key);
      if (stored)
        return {
          ...this.metadata(stored),
          json: async <T>() => JSON.parse(new TextDecoder().decode(stored)) as T,
        };
      return this.missingManifest ? null : this.metadata(bytes);
    }
    const data = this.objects.get(key);
    if (!data) return null;
    const range = options?.range;
    const result = range ? data.slice(range.offset, range.offset + range.length) : data;
    return { ...this.metadata(data), body: new Blob([new Uint8Array(result).buffer]).stream() };
  }
  async put(
    key: string,
    body: ReadableStream<Uint8Array>,
    options: {
      sha256: string;
      httpMetadata: { contentType: string; cacheControl: string };
      customMetadata: { sha256: string };
    },
  ) {
    this.puts++;
    const data = new Uint8Array(await new Response(body).arrayBuffer());
    // Emulate R2's mandatory checksum validation before committing any object.
    if (new Bun.CryptoHasher("sha256").update(data).digest("hex") !== options.sha256)
      throw new Error("checksum mismatch");
    expect(options.httpMetadata).toEqual(
      key.startsWith("_migration/")
        ? { contentType: "application/json", cacheControl: "private, no-store" }
        : { contentType: entry.contentType, cacheControl: entry.cacheControl },
    );
    expect(options.customMetadata).toEqual({ sha256: options.sha256 });
    this.objects.set(key, data);
    return this.metadata(data);
  }
}

function request(path = "/fonts/a.woff2", method = "GET", headers?: HeadersInit) {
  return new Request(`https://cdn.example${path}`, { method, headers });
}

describe("CDN manifest and import", () => {
  test("CDN root, liveness and robots retain their public behavior without origin access", async () => {
    const env = { CDN: new Bucket() };
    const offline: OriginFetch = async () => {
      throw new Error("must not fetch");
    };
    const root = await handleCdn(request("/"), env, offline);
    expect(root.status).toBe(302);
    expect(root.headers.get("Location")).toBe("https://dragonballfr.com/");
    const health = await handleCdn(request("/health"), env, offline);
    expect(await health.text()).toBe("cdn ok\n");
    expect(health.headers.get("Cache-Control")).toBe("no-store");
    expect(await (await handleCdn(request("/health", "HEAD"), env, offline)).text()).toBe("");
    const robots = await handleCdn(request("/robots.txt"), env, offline);
    expect(robots.headers.get("X-Robots-Tag")).toBeNull();
    const robotsText = await robots.text();
    expect(robotsText).toContain("User-agent: *");
    for (const allowed of [
      "Allow: /assets/",
      "Allow: /media/",
      "Allow: /publications/*/objects/",
      "Allow: /episodes/",
      "Allow: /dragonball-super/",
      "Allow: /games/",
      "Allow: /wiki/",
      "Allow: /wiki-diorama/",
    ]) {
      expect(robotsText).toContain(allowed);
    }
    for (const disallowed of [
      "Disallow: /_migration/",
      "Disallow: /_objects/",
      "Disallow: /private/",
      "Disallow: /manifests/",
      "Disallow: /api/",
      "Disallow: /health",
      "Disallow: /health.json",
      "Disallow: /releases/",
      "Disallow: /wasm/",
      "Disallow: /_next/image",
      "Disallow: /publications/*.json",
      "Disallow: /*/index.json",
      "Disallow: /catalog/",
    ]) {
      expect(robotsText).toContain(disallowed);
    }
  });
  test("dynamic routes use only the fixed tunnel origin and never forward credentials", async () => {
    const env = { CDN: new Bucket(), DYNAMIC_ORIGIN: "https://origin-cdn.dragonballfr.com" };
    const seen: Array<{ url: string; init: RequestInit }> = [];
    const origin: OriginFetch = async (url, init) => {
      seen.push({ url, init });
      return new Response("public", {
        headers: { "Content-Type": "image/webp", "Set-Cookie": "private" },
      });
    };
    const r = await handleCdn(
      request("/_next/image?url=%2Fwiki%2Fa.png&w=384&q=70", "GET", {
        Cookie: "private",
        Authorization: "Bearer private",
        Accept: "image/webp",
      }),
      env,
      origin,
    );
    expect(await r.text()).toBe("public");
    expect(r.headers.has("Set-Cookie")).toBe(false);
    expect(seen[0]!.url).toBe(
      "https://origin-cdn.dragonballfr.com/_next/image?url=%2Fwiki%2Fa.png&w=384&q=70",
    );
    expect(seen[0]!.init.redirect).toBe("manual");
    expect(new Headers(seen[0]!.init.headers).has("Cookie")).toBe(false);
    expect(new Headers(seen[0]!.init.headers).has("Authorization")).toBe(false);
    expect(new Headers(seen[0]!.init.headers).has("Host")).toBe(false);
    expect(
      (
        await handleCdn(
          request("/api/health"),
          { ...env, DYNAMIC_ORIGIN: "https://evil.example" },
          origin,
        )
      ).status,
    ).toBe(503);
    expect(seen).toHaveLength(1);
  });
  test("origin failures preserve the health fallback and invalid image requests never reach it", async () => {
    const env = { CDN: new Bucket(), DYNAMIC_ORIGIN: "https://origin-cdn.dragonballfr.com" };
    let calls = 0;
    const origin: OriginFetch = async () => {
      calls++;
      throw new Error("network");
    };
    const down = await handleCdn(request("/api/health"), env, origin);
    expect(down.status).toBe(503);
    expect(await down.text()).toBe('{"status":"down","cdn":"ok"}\n');
    const image = await handleCdn(
      request("/_next/image?url=%2Fwiki%2Fa.png&w=384&q=70"),
      env,
      origin,
    );
    expect(image.status).toBe(302);
    expect(image.headers.get("Location")).toBe("https://cdn.dragonballfr.com/wiki/a.png");
    for (const query of [
      "url=http%3A%2F%2F127.0.0.1%2Fsecret&w=384&q=70",
      "url=%2F_objects%2Fsecret&w=384&q=70",
      "url=%2Fa.png&w=384&q=70&token=secret",
      "url=%2Fa.png&w=384&w=384&q=70",
      "url=%2Fa.png&w=0&q=70",
    ])
      expect((await handleCdn(request("/_next/image?" + query), env, origin)).status).toBe(400);
    expect((await handleCdn(request("/api/private"), env, origin)).status).toBe(404);
    expect(calls).toBe(2);
  });
  test("image fallback redirects only to the requested public source", async () => {
    const env = { CDN: new Bucket(), DYNAMIC_ORIGIN: "https://origin-cdn.dragonballfr.com" };
    const input = request("/_next/image?url=%2Fwiki%2Fa.png&w=384&q=70");
    const okay = await handleCdn(
      input,
      env,
      async () => new Response(null, { status: 302, headers: { Location: "/wiki/a.png" } }),
    );
    expect(okay.status).toBe(302);
    expect(okay.headers.get("Location")).toBe("https://cdn.dragonballfr.com/wiki/a.png");
    const wrong = await handleCdn(
      input,
      env,
      async () =>
        new Response(null, { status: 302, headers: { Location: "https://evil.example/" } }),
    );
    expect(wrong.status).toBe(503);
  });
  test("REST uploads are checksum-verified before attaching serving metadata", async () => {
    class UploadedBucket extends Bucket {
      attached = false;
      override metadata(data: Uint8Array): StoredObject {
        const value = super.metadata(data);
        return this.attached ? value : { ...value, customMetadata: undefined };
      }
      override async put(...args: Parameters<Bucket["put"]>) {
        await super.put(...args);
        this.attached = true;
        return this.metadata(this.objects.get(args[0])!);
      }
    }
    const key = `_objects/${sha256}`;
    const bucket = new UploadedBucket();
    bucket.objects.set(key, bytes);
    expect((await handleCdn(request(), { CDN: bucket, VERIFY_UPLOADS: "true" })).status).toBe(503);
    expect((await handleCdn(request(undefined, "HEAD"), { CDN: bucket })).status).toBe(503);
    expect(bucket.puts).toBe(0);
    const verified = await handleCdn(request(undefined, "HEAD"), {
      CDN: bucket,
      VERIFY_UPLOADS: "true",
    });
    expect(verified.status).toBe(200);
    expect(verified.headers.get("X-Content-SHA256")).toBe(sha256);
    expect(verified.headers.get("X-Content-Size")).toBe(String(bytes.length));
    expect(bucket.puts).toBe(1);
    expect(await (await handleCdn(request(), { CDN: bucket })).text()).toBe("verified-font");
    const wrong = new UploadedBucket();
    wrong.objects.set(key, new Uint8Array(bytes.length));
    expect(
      (await handleCdn(request(undefined, "HEAD"), { CDN: wrong, VERIFY_UPLOADS: "true" })).status,
    ).toBe(503);
    expect(wrong.attached).toBe(false);
    expect(wrong.objects.get(key)).toEqual(new Uint8Array(bytes.length));
  });
  test("bootstrap imports a pinned manifest shard without serving its private URL", async () => {
    const bucket = new Bucket();
    bucket.missingManifest = true;
    const key = await manifestKey("/fonts/a.woff2");
    const shard = key.slice(-7, -5);
    const text = JSON.stringify(bucket.entries);
    const hash = new Bun.CryptoHasher("sha256").update(text).digest("hex");
    let fetches = 0;
    const origin: OriginFetch = async (input, init) => {
      fetches++;
      expect(input).toBe(
        `https://cdn.dragonballfr.com/assets/ext/cf-migrate-20261011/manifests/${shard}.json`,
      );
      expect(init).toEqual({
        method: "GET",
        redirect: "manual",
        headers: { "Accept-Encoding": "identity" },
      });
      return new Response(text);
    };
    const env = {
      CDN: bucket,
      IMPORT_ENABLED: "true",
      ["MANIFEST_SHARD_HASHES_" + Math.floor(Number.parseInt(shard, 16) / 64)]: { [shard]: hash },
    };
    expect((await handleCdn(request(), env, origin)).status).toBe(503);
    expect(bucket.puts).toBe(1);
    expect(bucket.objects.has(key)).toBe(true);
    expect(bucket.objects.has(`_objects/${sha256}`)).toBe(false);
    bucket.objects.set(`_objects/${sha256}`, bytes);
    expect((await handleCdn(request(), env, origin)).status).toBe(200);
    expect(fetches).toBe(1);
    expect(
      (
        await handleCdn(
          request(`/assets/ext/cf-migrate-20261011/manifests/${shard}.json`),
          env,
          origin,
        )
      ).status,
    ).toBe(404);
  });

  test("bootstrap rejects hash mismatch, over-limit bodies and disabled import", async () => {
    const key = await manifestKey("/fonts/a.woff2");
    const shard = key.slice(-7, -5);
    for (const source of [
      new Response("wrong"),
      new Response(new Uint8Array(2 * 1024 * 1024 + 1)),
      new Response("{}", { headers: { "Content-Length": "2097153" } }),
    ]) {
      const bucket = new Bucket();
      bucket.missingManifest = true;
      const origin: OriginFetch = async () => source;
      expect(
        (
          await handleCdn(
            request(),
            { CDN: bucket, IMPORT_ENABLED: "true", MANIFEST_SHARD_HASHES: { [shard]: sha256 } },
            origin,
          )
        ).status,
      ).toBe(503);
      expect(bucket.puts).toBe(0);
    }
    const bucket = new Bucket();
    bucket.missingManifest = true;
    let fetches = 0;
    const origin: OriginFetch = async () => {
      fetches++;
      return new Response("{}");
    };
    expect(
      (
        await handleCdn(
          request(),
          { CDN: bucket, MANIFEST_SHARD_HASHES: { [shard]: sha256 } },
          origin,
        )
      ).status,
    ).toBe(503);
    expect(
      (await handleCdn(request(), { CDN: bucket, IMPORT_ENABLED: "true" }, origin)).status,
    ).toBe(503);
    expect(fetches).toBe(0);
  });
  test("public Next assets and well-known agent cards remain manifest-gated", async () => {
    const bucket = new Bucket();
    bucket.entries["/_next/static/chunks/artifact.js"] = {
      ...entry,
      contentType: "application/javascript",
    };
    bucket.entries["/.well-known/agent-card.json"] = { ...entry, contentType: "application/json" };
    bucket.entries["/_next/static/build/_buildManifest.js"] = {
      ...entry,
      contentType: "application/javascript",
    };
    bucket.entries["/games/covers/_QA.png"] = {
      ...entry,
      contentType: "image/png",
    };
    bucket.objects.set(`_objects/${sha256}`, bytes);
    for (const path of [
      "/_next/static/chunks/artifact.js",
      "/.well-known/agent-card.json",
      "/_next/static/build/_buildManifest.js",
      "/games/covers/_QA.png",
    ]) {
      const response = await handleCdn(request(path), { CDN: bucket });
      expect(response.status).toBe(200);
      expect(response.headers.get("X-Content-SHA256")).toBe(sha256);
      expect(await response.text()).toBe("verified-font");
    }
    for (const path of [
      "/_next/server/private.js",
      "/_other/static/file.js",
      "/.other/card.json",
      "/.well-known/.env",
      "/_next/static/_private/file.js",
      "/.well-known/unmapped.json",
    ]) {
      expect((await handleCdn(request(path), { CDN: bucket })).status).toBe(404);
    }
  });
  test("uses the decoded leading-slash path hash and never exposes unknown/private paths", async () => {
    const bucket = new Bucket();
    const env = { CDN: bucket, IMPORT_ENABLED: "true" };
    const expected = new Bun.CryptoHasher("sha256")
      .update("/fonts/a.woff2")
      .digest("hex")
      .slice(0, 2);
    expect(await manifestKey("/fonts/a.woff2")).toBe(`_migration/manifests/${expected}.json`);
    for (const path of [
      "/unknown.png",
      "/.env",
      "/db.sql",
      "/_migration/manifests/ab.json",
      "/private/photo.jpg",
      "/manifests/public.json",
      "/%ZZ",
      "/foo/%00bar",
    ]) {
      expect((await handleCdn(request(path), env)).status).toBe(404);
    }
    expect((await handleCdn(request("/fonts/a.woff2", "POST"), env)).status).toBe(405);
    expect(bucket.puts).toBe(0);
    bucket.missingManifest = true;
    expect((await handleCdn(request(), env)).status).toBe(503);
  });

  test("GET never imports, HEAD imports with checksum and aliases reuse the same object", async () => {
    const bucket = new Bucket();
    const env = { CDN: bucket, IMPORT_ENABLED: "true" };
    let fetches = 0;
    const origin = (async (input, init) => {
      fetches++;
      expect(input).toBe("https://cdn.dragonballfr.com/fonts/a.woff2");
      expect(init).toEqual({
        method: "GET",
        redirect: "manual",
        headers: { "Accept-Encoding": "identity" },
      });
      return new Response(bytes, { headers: { "Content-Length": String(bytes.length) } });
    }) as OriginFetch;
    expect((await handleCdn(request(), env, origin)).status).toBe(503);
    expect(fetches).toBe(0);
    const head = await handleCdn(
      request("/fonts/a.woff2", "HEAD", {
        Authorization: "must-not-forward",
        Cookie: "private",
        Range: "bytes=0-1",
      }),
      env,
      origin,
    );
    expect(head.status).toBe(200);
    expect(head.headers.get("Content-Length")).toBe(String(bytes.length));
    expect(head.headers.get("Content-Range")).toBeNull();
    expect(head.headers.get("X-Content-SHA256")).toBe(sha256);
    expect(await head.text()).toBe("");
    const alias = await handleCdn(request("/fonts/alias.woff2", "HEAD"), env, origin);
    expect(alias.status).toBe(200);
    expect(fetches).toBe(1);
    expect(bucket.puts).toBe(1);
    expect(await (await handleCdn(request(), env)).text()).toBe("verified-font");
  });

  test("checksum mismatch cannot become a stored object", async () => {
    const bucket = new Bucket();
    const origin = (async () =>
      new Response("tampered-font", {
        headers: { "Content-Length": String(bytes.length) },
      })) as OriginFetch;
    expect(
      (
        await handleCdn(
          request("/fonts/a.woff2", "HEAD"),
          { CDN: bucket, IMPORT_ENABLED: "true" },
          origin,
        )
      ).status,
    ).toBe(503);
    expect(bucket.objects.size).toBe(0);
  });

  test("redirects, wrong length, encoding and disabled import cannot copy", async () => {
    for (const [status, headers] of [
      [302, { Location: "https://evil.example" }],
      [200, { "Content-Length": "99" }],
      [200, { "Content-Length": String(bytes.length), "Content-Encoding": "gzip" }],
    ] as const) {
      const bucket = new Bucket();
      const origin = (async () => new Response(bytes, { status, headers })) as OriginFetch;
      expect(
        (
          await handleCdn(
            request("/fonts/a.woff2", "HEAD"),
            { CDN: bucket, IMPORT_ENABLED: "true" },
            origin,
          )
        ).status,
      ).toBe(503);
      expect(bucket.puts).toBe(0);
    }
    const bucket = new Bucket();
    const origin = (async () => {
      throw new Error("must not fetch");
    }) as OriginFetch;
    expect(
      (await handleCdn(request("/fonts/a.woff2", "HEAD"), { CDN: bucket }, origin)).status,
    ).toBe(503);
    expect(bucket.puts).toBe(0);
  });

  test("ranges, conditional GET and public font CORS", async () => {
    const bucket = new Bucket();
    bucket.objects.set(`_objects/${sha256}`, bytes);
    const env = { CDN: bucket };
    const partial = await handleCdn(request(undefined, "GET", { Range: "bytes=0-7" }), env);
    expect(partial.status).toBe(206);
    expect(partial.headers.get("Content-Range")).toBe(`bytes 0-7/${bytes.length}`);
    expect(partial.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await partial.text()).toBe("verified");
    expect(
      await (await handleCdn(request(undefined, "GET", { Range: "bytes=-4" }), env)).text(),
    ).toBe("font");
    const conditional = await handleCdn(
      request(undefined, "GET", { "If-None-Match": `W/"${sha256}"` }),
      env,
    );
    expect(conditional.status).toBe(304);
    expect(await conditional.text()).toBe("");
    expect(
      (await handleCdn(request(undefined, "GET", { Range: "bytes=99-100" }), env)).status,
    ).toBe(416);
    expect(
      (await handleCdn(request(undefined, "GET", { Range: "bytes=0-1,3-4" }), env)).status,
    ).toBe(416);
    expect(
      (
        await handleCdn(
          request(undefined, "GET", { Range: "bytes=0-1", "If-Range": '"different"' }),
          env,
        )
      ).status,
    ).toBe(200);
  });

  test("HEAD ignores every Range and If-Range while retaining full metadata without a body", async () => {
    const bucket = new Bucket();
    bucket.objects.set(`_objects/${sha256}`, bytes);
    for (const range of ["bytes=0-7", "bytes=999999999-", "bytes=0-1,3-4", "not-a-range"]) {
      const response = await handleCdn(
        request(undefined, "HEAD", { Range: range, "If-Range": '"different"' }),
        {
          CDN: bucket,
        },
      );
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Length")).toBe(String(bytes.length));
      expect(response.headers.get("Content-Range")).toBeNull();
      expect(response.body).toBeNull();
    }
    const conditional = await handleCdn(
      request(undefined, "HEAD", {
        Range: "bytes=0-7",
        "If-None-Match": `"${sha256}"`,
      }),
      { CDN: bucket },
    );
    expect(conditional.status).toBe(304);
    expect(conditional.body).toBeNull();
  });

  test("content-addressed paths are immutable, scans and non-hash names keep the entry value", () => {
    const entryValue = "public, max-age=86400, stale-while-revalidate=604800";
    const immutable = "public, max-age=31536000, immutable";
    const digest = "a".repeat(32) + "0123456789abcdef".repeat(2);
    expect(digest).toHaveLength(64);
    expect(resolveCacheControl(`/dragonball-super/${digest}.png`, entryValue)).toBe(immutable);
    expect(resolveCacheControl(`/publications/x/objects/${digest}.png`, entryValue)).toBe(
      immutable,
    );
    expect(resolveCacheControl(`/assets/app-${digest.slice(0, 12)}.js`, entryValue)).toBe(
      immutable,
    );
    // 63 hex digits and an 8-digit page number are not content addresses.
    expect(resolveCacheControl(`/dragonball-super/${digest.slice(1)}.png`, entryValue)).toBe(
      entryValue,
    );
    expect(resolveCacheControl("/assets/manga/DBFC/ch1/12345678.jpg", entryValue)).toBe(entryValue);
    expect(resolveCacheControl("/assets/manga/DBFC/ch1/023.jpg", entryValue)).toBe(entryValue);
    expect(resolveCacheControl(`/dragonball-super/${digest}.png`, "no-store")).toBe("no-store");
  });

  test("maximal immutable cache control, Zero-Trust headers and isolate shard caching", async () => {
    clearManifestShardCache();
    expect(resolveCacheControl("/_next/static/chunks/app.js", "public, max-age=86400")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(resolveCacheControl("/catalog/assets/index.json", "no-store")).toBe("no-store");

    const bucket = new Bucket();
    const prefix = "_migration/manifests/site-triad/";
    const keyManifest = await manifestKey("/fonts/a.woff2", prefix);
    bucket.objects.set(keyManifest, new TextEncoder().encode(JSON.stringify(bucket.entries)));
    bucket.objects.set(`_objects/${sha256}`, bytes);
    const env = { CDN: bucket, MANIFEST_PREFIX: prefix };

    const first = await handleCdn(request("/fonts/a.woff2"), env);
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(first.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(first.headers.get("X-Frame-Options")).toBe("DENY");
    expect(first.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(first.headers.get("Cross-Origin-Resource-Policy")).toBe("cross-origin");
    expect(first.headers.get("Strict-Transport-Security")).toContain("max-age=63072000");
    expect(await first.text()).toBe("verified-font");

    // Second request hits the isolate shard cache (only reads the object key, not the manifest shard again).
    bucket.reads.length = 0;
    const second = await handleCdn(request("/fonts/a.woff2"), env);
    expect(second.status).toBe(200);
    expect(bucket.reads).toEqual([`_objects/${sha256}`]);
  });

  test("CORS preflight, WASM/crawl/diorama routes and .glb/.wasm MIME + ACAO headers", async () => {
    const bucket = new Bucket();
    bucket.entries["/wasm/shenron_re_bg.3208a6f03287612b.wasm"] = {
      ...entry,
      contentType: "application/octet-stream",
    };
    bucket.entries["/wiki-diorama/kame-house.glb"] = {
      ...entry,
      contentType: "application/octet-stream",
      cacheControl: "public, max-age=86400",
    };
    bucket.entries["/assets/crawl/dbs-beerus/hero.webp"] = {
      ...entry,
      contentType: "image/webp",
      cacheControl: "public, max-age=86400",
    };
    bucket.objects.set(`_objects/${sha256}`, bytes);

    const preflight = await handleCdn(
      request("/wasm/shenron_re_bg.3208a6f03287612b.wasm", "OPTIONS"),
      { CDN: bucket },
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(preflight.headers.get("Access-Control-Allow-Methods")).toBe("GET, HEAD, OPTIONS");

    const wasmResp = await handleCdn(request("/wasm/shenron_re_bg.3208a6f03287612b.wasm"), {
      CDN: bucket,
    });
    expect(wasmResp.status).toBe(200);
    expect(wasmResp.headers.get("Content-Type")).toBe("application/wasm");
    expect(wasmResp.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(wasmResp.headers.get("Cross-Origin-Resource-Policy")).toBe("cross-origin");
    expect(wasmResp.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");

    const glbResp = await handleCdn(request("/wiki-diorama/kame-house.glb"), { CDN: bucket });
    expect(glbResp.status).toBe(200);
    expect(glbResp.headers.get("Content-Type")).toBe("model/gltf-binary");
    expect(glbResp.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const crawlResp = await handleCdn(request("/assets/crawl/dbs-beerus/hero.webp"), {
      CDN: bucket,
    });
    expect(crawlResp.status).toBe(200);
    expect(crawlResp.headers.get("Access-Control-Allow-Origin")).toBe("*");

    // Unmanifested /wasm/*, /assets/crawl/*, /wiki-diorama/* fall back to DYNAMIC_ORIGIN without credentials.
    const seen: Array<{ url: string; headers: Headers }> = [];
    const origin: OriginFetch = async (url, init) => {
      seen.push({ url, headers: new Headers(init.headers) });
      return new Response("origin-asset", {
        status: 200,
        headers: { "Content-Type": "application/octet-stream", "Content-Length": "12" },
      });
    };
    const envWithOrigin = { CDN: bucket, DYNAMIC_ORIGIN: "https://dragonballfr.com" };
    for (const [assetPath, expectedMime] of [
      ["/wasm/shenron_re_bg.a1b2c3d4e5f67890.wasm", "application/wasm"],
      ["/wiki-diorama/namek-island.glb", "model/gltf-binary"],
      ["/assets/crawl/official/banner.png", "application/octet-stream"],
    ] as const) {
      const resp = await handleCdn(
        request(assetPath, "GET", { Cookie: "secret", Authorization: "Bearer secret" }),
        envWithOrigin,
        origin,
      );
      expect(resp.status).toBe(200);
      expect(resp.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(resp.headers.get("Content-Type")).toBe(expectedMime);
      expect(await resp.text()).toBe("origin-asset");
    }
    expect(seen).toHaveLength(3);
    for (const call of seen) {
      expect(call.headers.has("Cookie")).toBe(false);
      expect(call.headers.has("Authorization")).toBe(false);
    }
  });

  test("serves direct R2 uploads under assets/gallery/public/* and unmanifested assets/wiki/*", async () => {
    class DirectUploadBucket extends Bucket {
      metaByKey = new Map<
        string,
        {
          etag?: string;
          httpMetadata?: { contentType?: string; cacheControl?: string };
          customMetadata?: Record<string, string>;
        }
      >();
      override async head(key: string) {
        const data = this.objects.get(key);
        if (!data) return null;
        const extra = this.metaByKey.get(key);
        return { ...this.metadata(data), ...extra };
      }
      override async get(key: string, options?: { range?: { offset: number; length: number } }) {
        const obj = await super.get(key, options);
        if (!obj) return null;
        const extra = this.metaByKey.get(key);
        return extra ? { ...obj, ...extra } : obj;
      }
    }

    const bucket = new DirectUploadBucket();
    const galleryBytes = new TextEncoder().encode("community-gallery-webp");
    const galleryKey = "assets/gallery/public/550e8400-e29b-41d4-a716-446655440000.webp";
    bucket.objects.set(galleryKey, galleryBytes);
    bucket.metaByKey.set(galleryKey, {
      etag: "etag-gallery-1",
      httpMetadata: {
        contentType: "image/webp",
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    const wikiUploadBytes = new TextEncoder().encode("admin-wiki-upload-png");
    const wikiUploadKey = "assets/wiki/uploads/11111111-2222-4333-8444-555555555555.png";
    bucket.objects.set(wikiUploadKey, wikiUploadBytes);
    bucket.metaByKey.set(wikiUploadKey, {
      etag: "etag-wiki-1",
    });

    const env = { CDN: bucket };

    // Public TV gallery upload: GET, HEAD, OPTIONS, Range, 416, 304, missing 404.
    const galleryGet = await handleCdn(request(`/${galleryKey}`), env);
    expect(galleryGet.status).toBe(200);
    expect(galleryGet.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(galleryGet.headers.get("Accept-Ranges")).toBe("bytes");
    expect(galleryGet.headers.get("ETag")).toBe('"etag-gallery-1"');
    expect(galleryGet.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(galleryGet.headers.get("Content-Type")).toBe("image/webp");
    expect(galleryGet.headers.get("Cross-Origin-Resource-Policy")).toBe("cross-origin");
    expect(await galleryGet.text()).toBe("community-gallery-webp");

    const galleryHead = await handleCdn(request(`/${galleryKey}`, "HEAD"), env);
    expect(galleryHead.status).toBe(200);
    expect(galleryHead.headers.get("Content-Length")).toBe(String(galleryBytes.length));
    expect(galleryHead.headers.get("ETag")).toBe('"etag-gallery-1"');
    expect(galleryHead.body).toBeNull();

    const galleryOpt = await handleCdn(request(`/${galleryKey}`, "OPTIONS"), env);
    expect(galleryOpt.status).toBe(204);
    expect(galleryOpt.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const galleryRange = await handleCdn(
      request(`/${galleryKey}`, "GET", { Range: "bytes=0-8" }),
      env,
    );
    expect(galleryRange.status).toBe(206);
    expect(galleryRange.headers.get("Content-Range")).toBe(`bytes 0-8/${galleryBytes.length}`);
    expect(await galleryRange.text()).toBe("community");

    const galleryBadRange = await handleCdn(
      request(`/${galleryKey}`, "GET", { Range: "bytes=999-1000" }),
      env,
    );
    expect(galleryBadRange.status).toBe(416);

    const gallery304 = await handleCdn(
      request(`/${galleryKey}`, "GET", { "If-None-Match": '"etag-gallery-1"' }),
      env,
    );
    expect(gallery304.status).toBe(304);

    const galleryMissing = await handleCdn(
      request("/assets/gallery/public/does-not-exist.webp"),
      env,
    );
    expect(galleryMissing.status).toBe(404);

    // Unmanifested admin upload under assets/wiki/* falls back to direct R2 object.
    const wikiGet = await handleCdn(request(`/${wikiUploadKey}`), env);
    expect(wikiGet.status).toBe(200);
    expect(wikiGet.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(wikiGet.headers.get("Accept-Ranges")).toBe("bytes");
    expect(wikiGet.headers.get("ETag")).toBe('"etag-wiki-1"');
    expect(wikiGet.headers.get("Content-Type")).toBe("image/png");
    expect(wikiGet.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(await wikiGet.text()).toBe("admin-wiki-upload-png");

    // Non-UUID unmanifested wiki upload keeps the mutable SWR default cache-control.
    const mutableWikiKey = "assets/wiki/uploads/hero-banner.png";
    bucket.objects.set(mutableWikiKey, wikiUploadBytes);
    const mutableWikiGet = await handleCdn(request(`/${mutableWikiKey}`), env);
    expect(mutableWikiGet.status).toBe(200);
    expect(mutableWikiGet.headers.get("Cache-Control")).toBe(
      "public, max-age=86400, stale-while-revalidate=604800",
    );

    const wikiHead = await handleCdn(request(`/${wikiUploadKey}`, "HEAD"), env);
    expect(wikiHead.status).toBe(200);
    expect(wikiHead.headers.get("Content-Length")).toBe(String(wikiUploadBytes.length));

    const wikiMissing = await handleCdn(request("/assets/wiki/uploads/missing.png"), env);
    expect(wikiMissing.status).toBe(404);

    // Unmanifested fluxdown cards under assets/fluxdown/* fall back to direct R2 object.
    const fluxdownBytes = new TextEncoder().encode("fluxdown-card-jpg");
    const fluxdownKey = "assets/fluxdown/cards/goku-ssj.jpg";
    bucket.objects.set(fluxdownKey, fluxdownBytes);
    bucket.metaByKey.set(fluxdownKey, { etag: "etag-fluxdown-1" });

    const fluxdownGet = await handleCdn(request(`/${fluxdownKey}`), env);
    expect(fluxdownGet.status).toBe(200);
    expect(fluxdownGet.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(fluxdownGet.headers.get("ETag")).toBe('"etag-fluxdown-1"');
    expect(fluxdownGet.headers.get("Content-Type")).toBe("image/jpeg");
    expect(await fluxdownGet.text()).toBe("fluxdown-card-jpg");

    const fluxdownHead = await handleCdn(request(`/${fluxdownKey}`, "HEAD"), env);
    expect(fluxdownHead.status).toBe(200);
    expect(fluxdownHead.headers.get("Content-Length")).toBe(String(fluxdownBytes.length));

    const fluxdownMissing = await handleCdn(request("/assets/fluxdown/cards/missing.jpg"), env);
    expect(fluxdownMissing.status).toBe(404);

    // Content-addressed fluxdown cards stored in R2 under _objects/<sha256>.
    const casBytes = new TextEncoder().encode("fluxdown-cas-webp");
    const casSha = "25afacf0af3af0753b9daecaf0d763f76aa328d8ffe563c1b97e9af2b272f9ca";
    bucket.objects.set(`_objects/${casSha}`, casBytes);
    bucket.metaByKey.set(`_objects/${casSha}`, {
      etag: "etag-cas-1",
      httpMetadata: {
        contentType: "image/webp",
        cacheControl: "public, max-age=31536000, immutable",
      },
      customMetadata: { sha256: casSha },
    });

    const casGet = await handleCdn(request(`/assets/fluxdown/cards/${casSha}.webp`), env);
    expect(casGet.status).toBe(200);
    expect(casGet.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(casGet.headers.get("Content-Type")).toBe("image/webp");
    expect(casGet.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(casGet.headers.get("ETag")).toBe(`"${casSha}"`);
    expect(casGet.headers.get("X-Content-SHA256")).toBe(casSha);
    expect(await casGet.text()).toBe("fluxdown-cas-webp");

    const casHead = await handleCdn(request(`/assets/fluxdown/cards/${casSha}.webp`, "HEAD"), env);
    expect(casHead.status).toBe(200);
    expect(casHead.headers.get("Content-Length")).toBe(String(casBytes.length));

    // Reject _objects/<sha256> when customMetadata.sha256 does not match the requested hash.
    const badSha = "a".repeat(64);
    bucket.objects.set(`_objects/${badSha}`, casBytes);
    bucket.metaByKey.set(`_objects/${badSha}`, {
      customMetadata: { sha256: "b".repeat(64) },
    });
    const casBad = await handleCdn(request(`/assets/fluxdown/cards/${badSha}.webp`), env);
    expect(casBad.status).toBe(404);
  });

  test("dual-origin dbmedia.fun serving, canonical headers on legacy aliases, root redirects, health.json and dynamic origins", async () => {
    const bucket = new Bucket();
    bucket.entries["/media/episodes/1/thumb.webp"] = {
      ...entry,
      contentType: "image/webp",
      cacheControl: "public, max-age=86400",
    };
    bucket.objects.set(`_objects/${sha256}`, bytes);
    const env = { CDN: bucket };
    const offline: OriginFetch = async () => {
      throw new Error("must not fetch");
    };

    // Root redirects per hostname.
    for (const [host, expectedLocation] of [
      ["cdn.dbmedia.fun", "https://dbmedia.fun/"],
      ["media.dbmedia.fun", "https://dbmedia.fun/"],
      ["cdn.dragonballfr.com", "https://dragonballfr.com/"],
    ] as const) {
      const root = await handleCdn(new Request(`https://${host}/`), env, offline);
      expect(root.status).toBe(302);
      expect(root.headers.get("Location")).toBe(expectedLocation);
    }

    // /health.json exposes canonical origin and legacy/alias list.
    const healthJson = await handleCdn(new Request("https://cdn.dbmedia.fun/health.json"), env);
    expect(healthJson.status).toBe(200);
    const payload = (await healthJson.json()) as {
      ok: boolean;
      service: string;
      origin: string;
      aliases: string[];
      features: string[];
    };
    expect(payload.ok).toBe(true);
    expect(payload.service).toBe("shenron-cdn");
    expect(payload.origin).toBe("https://cdn.dbmedia.fun");
    expect(payload.aliases).toEqual(["https://cdn.dragonballfr.com", "https://media.dbmedia.fun"]);
    expect(payload.features).toContain("range");

    // Canonical host cdn.dbmedia.fun serves 200 directly from R2 without alias Link/X-Canonical-CDN headers.
    const canonicalResp = await handleCdn(
      new Request("https://cdn.dbmedia.fun/media/episodes/1/thumb.webp"),
      env,
      offline,
    );
    expect(canonicalResp.status).toBe(200);
    expect(canonicalResp.headers.get("Link")).toBeNull();
    expect(canonicalResp.headers.get("X-Canonical-CDN")).toBeNull();
    expect(await canonicalResp.text()).toBe("verified-font");

    // Legacy and alias hosts serve 200 directly from R2 (no redirect) with canonical Link + X-Canonical-CDN headers.
    for (const host of [
      "cdn.dragonballfr.com",
      "media.dbmedia.fun",
      "dbmedia.fun",
      "dragonballfr.com",
    ]) {
      const aliasResp = await handleCdn(
        new Request(`https://${host}/media/episodes/1/thumb.webp`),
        env,
        offline,
      );
      expect(aliasResp.status).toBe(200);
      expect(aliasResp.headers.get("Link")).toBe(
        '<https://cdn.dbmedia.fun/media/episodes/1/thumb.webp>; rel="canonical"',
      );
      expect(aliasResp.headers.get("X-Canonical-CDN")).toBe("https://cdn.dbmedia.fun");
      expect(await aliasResp.text()).toBe("verified-font");
    }

    // Alias 206 Range and 304 Not Modified responses also include canonical headers.
    const aliasRange = await handleCdn(
      new Request("https://cdn.dragonballfr.com/fonts/a.woff2", {
        headers: { Range: "bytes=0-7" },
      }),
      env,
    );
    expect(aliasRange.status).toBe(206);
    expect(aliasRange.headers.get("Link")).toBe(
      '<https://cdn.dbmedia.fun/fonts/a.woff2>; rel="canonical"',
    );
    expect(aliasRange.headers.get("X-Canonical-CDN")).toBe("https://cdn.dbmedia.fun");

    const aliasNotMod = await handleCdn(
      new Request("https://media.dbmedia.fun/fonts/a.woff2", {
        headers: { "If-None-Match": `"${sha256}"` },
      }),
      env,
    );
    expect(aliasNotMod.status).toBe(304);
    expect(aliasNotMod.headers.get("Link")).toBe(
      '<https://cdn.dbmedia.fun/fonts/a.woff2>; rel="canonical"',
    );
    expect(aliasNotMod.headers.get("X-Canonical-CDN")).toBe("https://cdn.dbmedia.fun");

    // dbmedia.fun dynamic origins are allowed for dynamic routes and relative /_next/image resolves against cdn.dbmedia.fun.
    for (const dynamicOrigin of [
      "https://dbmedia.fun",
      "https://www.dbmedia.fun",
      "https://cdn.dbmedia.fun",
      "https://media.dbmedia.fun",
      "https://tv.dbmedia.fun",
    ]) {
      const seen: string[] = [];
      const okOrigin: OriginFetch = async (url) => {
        seen.push(url);
        return new Response('{"status":"ok"}', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      };
      const health = await handleCdn(
        new Request("https://cdn.dbmedia.fun/api/health"),
        { CDN: bucket, DYNAMIC_ORIGIN: dynamicOrigin },
        okOrigin,
      );
      expect(health.status).toBe(200);
      expect(seen).toEqual([`${dynamicOrigin}/api/health`]);
    }

    const dbmediaImageFallback = await handleCdn(
      new Request("https://cdn.dbmedia.fun/_next/image?url=%2Fwiki%2Fa.png&w=384&q=70"),
      { CDN: bucket, DYNAMIC_ORIGIN: "https://dbmedia.fun" },
      async () => {
        throw new Error("origin down");
      },
    );
    expect(dbmediaImageFallback.status).toBe(302);
    expect(dbmediaImageFallback.headers.get("Location")).toBe("https://cdn.dbmedia.fun/wiki/a.png");
    expect(dbmediaImageFallback.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(dbmediaImageFallback.headers.get("Link")).toBe(
      '<https://cdn.dbmedia.fun/wiki/a.png>; rel="canonical"',
    );
  });

  test("X-Robots-Tag and /_next/image canonical headers protect crawl budget while keeping public media indexable", async () => {
    const bucket = new Bucket();
    bucket.entries["/media/episodes/1/video.mp4"] = {
      ...entry,
      contentType: "video/mp4",
      cacheControl: "public, max-age=86400",
    };
    bucket.entries["/media/episodes/1/subs.vtt"] = {
      ...entry,
      contentType: "text/vtt; charset=utf-8",
      cacheControl: "public, max-age=86400",
    };
    bucket.entries["/media/episodes/1/stream.m3u8"] = {
      ...entry,
      contentType: "application/vnd.apple.mpegurl",
      cacheControl: "public, max-age=60",
    };
    bucket.entries["/media/audio/theme.mp3"] = {
      ...entry,
      contentType: "audio/mpeg",
      cacheControl: "public, max-age=86400",
    };
    bucket.entries["/wiki-diorama/kame-house.glb"] = {
      ...entry,
      contentType: "model/gltf-binary",
      cacheControl: "public, max-age=86400",
    };
    bucket.entries["/assets/wiki/goku.webp"] = {
      ...entry,
      contentType: "image/webp",
      cacheControl: "public, max-age=86400",
    };
    bucket.entries["/catalog/assets/index.json"] = {
      ...entry,
      contentType: "application/json",
      cacheControl: "no-store",
    };
    bucket.entries["/_next/static/chunks/main.js"] = {
      ...entry,
      contentType: "application/javascript",
      cacheControl: "public, max-age=31536000, immutable",
    };
    bucket.entries["/wasm/engine.wasm"] = {
      ...entry,
      contentType: "application/wasm",
      cacheControl: "public, max-age=31536000, immutable",
    };
    bucket.entries["/.well-known/agent-card.json"] = {
      ...entry,
      contentType: "application/json",
      cacheControl: "no-store",
    };
    bucket.objects.set(`_objects/${sha256}`, bytes);
    bucket.objects.set("releases/shenron/latest.json", bytes);
    const env = { CDN: bucket, DYNAMIC_ORIGIN: "https://origin-cdn.dragonballfr.com" };

    // Strict noindex, nofollow on health, releases, and .well-known endpoints.
    for (const path of ["/health", "/health.json", "/releases/shenron/latest.json", "/.well-known/agent-card.json"]) {
      const resp = await handleCdn(new Request(`https://cdn.dbmedia.fun${path}`), env);
      expect(resp.status).toBe(200);
      expect(resp.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    }
    const apiHealthDown = await handleCdn(
      new Request("https://cdn.dbmedia.fun/api/health"),
      env,
      async () => {
        throw new Error("down");
      },
    );
    expect(apiHealthDown.status).toBe(503);
    expect(apiHealthDown.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

    // noindex on non-media payloads, fonts, wasm, and _next/static.
    for (const path of [
      "/fonts/a.woff2",
      "/wasm/engine.wasm",
      "/_next/static/chunks/main.js",
      "/catalog/assets/index.json",
    ]) {
      const resp = await handleCdn(new Request(`https://cdn.dbmedia.fun${path}`), env);
      expect(resp.status).toBe(200);
      expect(resp.headers.get("X-Robots-Tag")).toBe("noindex");
    }

    // Never add noindex on public indexable media.
    for (const path of [
      "/assets/wiki/goku.webp",
      "/media/episodes/1/video.mp4",
      "/media/episodes/1/subs.vtt",
      "/media/episodes/1/stream.m3u8",
      "/media/audio/theme.mp3",
      "/wiki-diorama/kame-house.glb",
    ]) {
      const resp = await handleCdn(new Request(`https://cdn.dbmedia.fun${path}`), env);
      expect(resp.status).toBe(200);
      expect(resp.headers.get("X-Robots-Tag")).toBeNull();
    }

    // /_next/image emits X-Robots-Tag: noindex and canonical Link when source is our CDN.
    const nextImgCdn = await handleCdn(
      new Request("https://cdn.dbmedia.fun/_next/image?url=%2Fwiki%2Fa.png&w=384&q=70"),
      env,
      async () => new Response("webp", { headers: { "Content-Type": "image/webp" } }),
    );
    expect(nextImgCdn.status).toBe(200);
    expect(nextImgCdn.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(nextImgCdn.headers.get("Link")).toBe(
      '<https://cdn.dbmedia.fun/wiki/a.png>; rel="canonical"',
    );

    const nextImgExternal = await handleCdn(
      new Request(
        "https://cdn.dbmedia.fun/_next/image?url=https%3A%2F%2Fupload.wikimedia.org%2Fimg.png&w=384&q=70",
      ),
      env,
      async () => new Response("webp", { headers: { "Content-Type": "image/webp" } }),
    );
    expect(nextImgExternal.status).toBe(200);
    expect(nextImgExternal.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(nextImgExternal.headers.get("Link")).toBeNull();
  });
});
