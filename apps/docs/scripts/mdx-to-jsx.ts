// SPDX-License-Identifier: Apache-2.0
/**
 * Multilingual MDX -> JSX -> static HTML builder for `docs.dragonballfr.com`.
 *
 * Compiles every `.mdx` file under `src/content/docs/{fr,en,ja}/` to `.jsx`:
 * - Uses Rust `mdxjs-rs` (`mdxrs`) when `SHENRON_MDXRS_BIN` is configured.
 * - Falls back cleanly to `@mdx-js/mdx` (`compile(..., { jsx: true })`) in pure Bun.
 * Renders full localized trees (`/fr/`, `/en/`, `/ja/`) + root French `/` + `/openapi.json`,
 * `/assets/docs.css`, `/assets/docs.js`, `/assets/search-index.{fr,en,ja}.json`,
 * `/assets/fonts/*.woff2`, `/icon.svg`, `/sitemap.xml`, `/llms.txt`, and `404.html`.
 */
import { compile } from "@mdx-js/mdx";
import { Glob } from "bun";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DOCS_CLIENT_JS } from "../src/assets/docs-client";
import {
  createMdxComponents,
  slugifyHeading,
  type OpenApiOperationRow,
} from "../src/components/mdx";
import {
  DEFAULT_DOCS_LOCALE,
  DOCS_LOCALES,
  DOCS_STRINGS,
  SECTION_ORDER,
  localizedHref,
  type DocsLocale,
  type SectionKey,
} from "../src/i18n";
import { DOCS_CSS, DocsShell, type NavSection, type TocHeading } from "../src/layout/shell";

const ROOT = resolve(import.meta.dir, "..");
const REPO_ROOT = resolve(ROOT, "..", "..");
const CONTENT_DIR = join(ROOT, "src", "content", "docs");
const GENERATED_JSX_DIR = join(ROOT, ".generated", "mdx");
const DIST_DIR = join(ROOT, "dist");
const OPENAPI_SOURCE = join(REPO_ROOT, "packages", "api", "openapi", "public.json");
const KINTO_ICON_SOURCE = join(
  REPO_ROOT,
  "docs",
  "design",
  "themes",
  "dragon-ball",
  "assets",
  "logo",
  "kinto-un-mark.svg",
);
const SITE_FONTS_DIR = join(REPO_ROOT, "apps", "site", "public", "fonts");

interface Frontmatter {
  title: string;
  description: string;
  section: SectionKey;
  order: number;
  keywords?: string[];
}

interface CompiledPage {
  locale: DocsLocale;
  slugPath: string;
  relPath: string;
  href: string;
  jsxPath: string;
  frontmatter: Frontmatter;
  headings: TocHeading[];
  plainText: string;
}

const VALID_SECTIONS = new Set<string>(SECTION_ORDER);

function normalizeSection(raw?: string): SectionKey {
  if (raw && VALID_SECTIONS.has(raw)) return raw as SectionKey;
  return "getting-started";
}

function parseKeywords(raw?: string): string[] | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const inner =
    trimmed.startsWith("[") && trimmed.endsWith("]") ? trimmed.slice(1, -1) : trimmed;
  const items = inner
    .split(",")
    .map((item) => item.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
}

function parseFrontmatter(raw: string): { frontmatter: Frontmatter; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  const meta: Record<string, string> = {};
  const body = match ? match[2]! : raw;
  if (match) {
    for (const line of match[1]!.split(/\r?\n/)) {
      const idx = line.indexOf(":");
      if (idx <= 0) continue;
      const key = line.slice(0, idx).trim();
      const value = line
        .slice(idx + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      meta[key] = value;
    }
  }
  return {
    frontmatter: {
      title: meta.title || "Shenron Docs",
      description: meta.description || "",
      section: normalizeSection(meta.section),
      order: Number.parseInt(meta.order || "50", 10) || 50,
      keywords: parseKeywords(meta.keywords),
    },
    body,
  };
}

function extractHeadings(markdown: string): TocHeading[] {
  const headings: TocHeading[] = [];
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(##|###)\s+(.+)$/.exec(trimmed);
    if (!m) continue;
    const text = m[2]!.replace(/`/g, "").trim();
    headings.push({
      depth: m[1]!.length,
      text,
      id: slugifyHeading(text),
    });
  }
  return headings;
}

function stripForSearch(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_`[\]()>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

function slugPathFromLocaleRel(relPosix: string): string {
  const withoutExt = relPosix.replace(/\.mdx$/, "");
  if (withoutExt === "index") return "";
  if (withoutExt.endsWith("/index")) return withoutExt.slice(0, -"/index".length);
  return withoutExt;
}

function outHtmlPath(href: string): string {
  if (href === "/") return join(DIST_DIR, "index.html");
  const trimmed = href.replace(/^\/|\/$/g, "");
  return join(DIST_DIR, trimmed, "index.html");
}

function loadOpenApiOperations(openApiRaw: string): OpenApiOperationRow[] {
  const spec = JSON.parse(openApiRaw) as {
    paths?: Record<
      string,
      Record<
        string,
        {
          operationId?: string;
          summary?: string;
          security?: Array<Record<string, unknown>>;
        }
      >
    >;
  };
  const rows: OpenApiOperationRow[] = [];
  const methods = ["get", "post", "put", "patch", "delete"] as const;
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const m of methods) {
      const op = item[m];
      if (!op) continue;
      const auth =
        Array.isArray(op.security) && op.security.length > 0
          ? path.includes("/admin/") || path.includes("/site/")
            ? "admin"
            : "owner"
          : "public";
      rows.push({
        method: m.toUpperCase(),
        path,
        operationId: op.operationId ?? `${m}_${path}`,
        summary: op.summary ?? op.operationId ?? "",
        auth,
      });
    }
  }
  return rows;
}

async function compileMdxToJsx(source: string): Promise<string> {
  const mdxrsBin = process.env.SHENRON_MDXRS_BIN;
  if (mdxrsBin) {
    const proc = Bun.spawnSync([mdxrsBin, "--jsx"], {
      stdin: new TextEncoder().encode(source),
      stdout: "pipe",
      stderr: "pipe",
    });
    if (proc.exitCode === 0) {
      return new TextDecoder().decode(proc.stdout);
    }
  }
  const vfile = await compile(source, {
    jsx: true,
    jsxImportSource: "react",
    development: false,
  });
  return String(vfile);
}

function copyBrandAssets(): void {
  const fontsDest = join(DIST_DIR, "assets", "fonts");
  mkdirSync(fontsDest, { recursive: true });

  const fontMap: Array<[string, string]> = [
    ["google-sans-flex/7e93aa08665b6bd5.woff2", "google-sans-flex-latin.woff2"],
    ["google-sans-flex/ba44afad26587de4.woff2", "google-sans-flex-latin-ext.woff2"],
    ["jetbrains-mono/83c005d49d8a6a50.woff2", "jetbrains-mono-latin.woff2"],
    ["newsreader/6e4f2958c3a7c4a8.woff2", "newsreader-latin.woff2"],
  ];
  for (const [srcRel, destName] of fontMap) {
    const srcAbs = join(SITE_FONTS_DIR, srcRel);
    if (existsSync(srcAbs)) {
      copyFileSync(srcAbs, join(fontsDest, destName));
    }
  }

  if (existsSync(KINTO_ICON_SOURCE)) {
    copyFileSync(KINTO_ICON_SOURCE, join(DIST_DIR, "icon.svg"));
    copyFileSync(KINTO_ICON_SOURCE, join(DIST_DIR, "assets", "kinto-un-mark.svg"));
  }
}

export async function buildDocs(): Promise<{
  pages: number;
  jsxFiles: number;
  locales: readonly DocsLocale[];
}> {
  rmSync(GENERATED_JSX_DIR, { recursive: true, force: true });
  rmSync(DIST_DIR, { recursive: true, force: true });
  mkdirSync(GENERATED_JSX_DIR, { recursive: true });
  mkdirSync(join(DIST_DIR, "assets"), { recursive: true });

  const openApiRaw = readFileSync(OPENAPI_SOURCE, "utf8");
  const openApiOps = loadOpenApiOperations(openApiRaw);

  writeFileSync(join(DIST_DIR, "assets", "docs.css"), DOCS_CSS.trim() + "\n", "utf8");
  writeFileSync(join(DIST_DIR, "assets", "docs.js"), DOCS_CLIENT_JS.trim() + "\n", "utf8");
  writeFileSync(join(DIST_DIR, "openapi.json"), openApiRaw, "utf8");
  copyBrandAssets();

  const buildDate = new Date().toISOString().slice(0, 10);

  writeFileSync(
    join(DIST_DIR, "_headers"),
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  X-Frame-Options: DENY",
      "/assets/fonts/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "/assets/search-index.*",
      "  X-Robots-Tag: noindex",
      "/404.html",
      "  X-Robots-Tag: noindex",
      "",
    ].join("\n"),
    "utf8",
  );

  const allPages: CompiledPage[] = [];
  const pagesByLocale = new Map<DocsLocale, CompiledPage[]>();
  const sectionsByLocale = new Map<DocsLocale, NavSection[]>();

  for (const locale of DOCS_LOCALES) {
    const localeDir = join(CONTENT_DIR, locale);
    const localePages: CompiledPage[] = [];

    for (const file of new Glob("**/*.mdx").scanSync(localeDir)) {
      const absPath = join(localeDir, file);
      const relPosix = file.replace(/\\/g, "/");
      const raw = readFileSync(absPath, "utf8");
      const { frontmatter, body } = parseFrontmatter(raw);
      const headings = extractHeadings(body);
      const jsxCode = await compileMdxToJsx(body);

      const jsxPath = join(GENERATED_JSX_DIR, locale, relPosix.replace(/\.mdx$/, ".jsx"));
      mkdirSync(dirname(jsxPath), { recursive: true });
      writeFileSync(jsxPath, jsxCode, "utf8");

      const slugPath = slugPathFromLocaleRel(relPosix);
      const page: CompiledPage = {
        locale,
        slugPath,
        relPath: relative(REPO_ROOT, absPath).replace(/\\/g, "/"),
        href: localizedHref(locale, slugPath),
        jsxPath,
        frontmatter,
        headings,
        plainText: stripForSearch(body),
      };
      localePages.push(page);
      allPages.push(page);
    }

    const strings = DOCS_STRINGS[locale];
    const sectionMap = new Map<SectionKey, NavSection>();
    for (const page of localePages) {
      const secKey = page.frontmatter.section;
      const sec = sectionMap.get(secKey) ?? {
        key: secKey,
        title: strings.sections[secKey],
        items: [],
      };
      sec.items.push({
        title: page.frontmatter.title,
        href: page.href,
        order: page.frontmatter.order,
      });
      sectionMap.set(secKey, sec);
    }

    const sections = SECTION_ORDER.filter((key) => sectionMap.has(key)).map((key) => {
      const sec = sectionMap.get(key)!;
      return {
        key: sec.key,
        title: sec.title,
        items: sec.items.toSorted((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
      };
    });

    const orderedLocalePages = sections.flatMap((sec) =>
      sec.items
        .map((item) => localePages.find((p) => p.href === item.href))
        .filter((p): p is CompiledPage => Boolean(p)),
    );

    pagesByLocale.set(locale, orderedLocalePages);
    sectionsByLocale.set(locale, sections);

    const mdxComponents = createMdxComponents(locale, openApiOps);
    for (let i = 0; i < orderedLocalePages.length; i++) {
      const page = orderedLocalePages[i]!;
      const prevPage = orderedLocalePages[i - 1];
      const nextPage = orderedLocalePages[i + 1];

      const mod = (await import(`${page.jsxPath}?t=${Date.now()}`)) as {
        default: (props: { components: typeof mdxComponents }) => ReturnType<typeof createElement>;
      };
      const contentEl = createElement(mod.default, { components: mdxComponents });
      const html =
        "<!doctype html>\n" +
        renderToStaticMarkup(
          createElement(
            DocsShell,
            {
              locale,
              slugPath: page.slugPath,
              title: page.frontmatter.title,
              description: page.frontmatter.description,
              sectionKey: page.frontmatter.section,
              sectionTitle: strings.sections[page.frontmatter.section],
              currentHref: page.href,
              sections,
              headings: page.headings,
              prev: prevPage
                ? { title: prevPage.frontmatter.title, href: prevPage.href }
                : undefined,
              next: nextPage
                ? { title: nextPage.frontmatter.title, href: nextPage.href }
                : undefined,
              githubPath: page.relPath,
              keywords: page.frontmatter.keywords,
              dateModified: buildDate,
            },
            contentEl,
          ),
        );

      const dest = outHtmlPath(page.href);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, html, "utf8");

      // Root `/` mirrors the default French home page statically for zero-redirect crawlers & curls.
      if (locale === DEFAULT_DOCS_LOCALE && page.slugPath === "") {
        writeFileSync(join(DIST_DIR, "index.html"), html, "utf8");
      }
    }

    // Emit localized client search index
    const searchIndex = orderedLocalePages.map((p) => ({
      title: p.frontmatter.title,
      description: p.frontmatter.description,
      section: strings.sections[p.frontmatter.section],
      href: p.href,
      text: `${p.headings.map((h) => h.text).join(" ")} ${p.plainText}`,
    }));
    writeFileSync(
      join(DIST_DIR, "assets", `search-index.${locale}.json`),
      JSON.stringify(searchIndex),
      "utf8",
    );
  }

  // Emit 404.html (default French with links to FR/EN/JA)
  const defaultSections = sectionsByLocale.get(DEFAULT_DOCS_LOCALE) ?? [];
  const nf = DOCS_STRINGS[DEFAULT_DOCS_LOCALE].notFound;
  const notFoundHtml =
    "<!doctype html>\n" +
    renderToStaticMarkup(
      createElement(
        DocsShell,
        {
          locale: DEFAULT_DOCS_LOCALE,
          slugPath: "",
          title: nf.title,
          description: nf.description,
          sectionTitle: "",
          currentHref: "/404",
          sections: defaultSections,
          headings: [],
          isNotFound: true,
        },
        createElement(
          "p",
          null,
          nf.bodyPrefix,
          createElement("a", { href: "/fr/" }, nf.bodyLink),
          " · ",
          createElement("a", { href: "/en/" }, "English Docs"),
          " · ",
          createElement("a", { href: "/ja/" }, "日本語ドキュメント"),
        ),
      ),
    );
  writeFileSync(join(DIST_DIR, "404.html"), notFoundHtml, "utf8");

  // Emit robots.txt
  writeFileSync(
    join(DIST_DIR, "robots.txt"),
    [
      "User-agent: *",
      "Allow: /",
      "Disallow: /assets/search-index.",
      "",
      "Sitemap: https://docs.dragonballfr.com/sitemap.xml",
      "",
    ].join("\n"),
    "utf8",
  );

  // Emit sitemap.xml (canonical localized URLs only; root `/` is mirrored from `/fr/`)
  const localesBySlug = new Map<string, Set<DocsLocale>>();
  for (const p of allPages) {
    const set = localesBySlug.get(p.slugPath) ?? new Set<DocsLocale>();
    set.add(p.locale);
    localesBySlug.set(p.slugPath, set);
  }
  const sitemapEntries = allPages.map((p) => {
    const available = localesBySlug.get(p.slugPath) ?? new Set<DocsLocale>([p.locale]);
    const alternates = DOCS_LOCALES.filter((loc) => available.has(loc)).map(
      (loc) =>
        `    <xhtml:link rel="alternate" hreflang="${loc}" href="https://docs.dragonballfr.com${localizedHref(loc, p.slugPath)}" />`,
    );
    const defaultLoc: DocsLocale = available.has(DEFAULT_DOCS_LOCALE)
      ? DEFAULT_DOCS_LOCALE
      : p.locale;
    alternates.push(
      `    <xhtml:link rel="alternate" hreflang="x-default" href="https://docs.dragonballfr.com${localizedHref(defaultLoc, p.slugPath)}" />`,
    );
    return [
      "  <url>",
      `    <loc>https://docs.dragonballfr.com${p.href}</loc>`,
      `    <lastmod>${buildDate}</lastmod>`,
      ...alternates,
      "  </url>",
    ].join("\n");
  });
  const sitemapXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    sitemapEntries.join("\n") +
    `\n</urlset>\n`;
  writeFileSync(join(DIST_DIR, "sitemap.xml"), sitemapXml, "utf8");

  // Emit llms.txt for AI agents
  const llmsLines = [
    "# Shenron Docs — dragonballfr.com",
    "",
    "> Complete multilingual documentation (FR / EN / JA) for the Shenron platform, REST API, OpenAPI 3.1, public Streamable HTTP MCP server, @aphrody/shenron-client TypeScript SDK, Open & Dev AI Plugins, and verified Dragon Ball universe corpus.",
    "",
    "## Key Endpoints",
    "- Docs Home (FR): https://docs.dragonballfr.com/fr/",
    "- Docs Home (EN): https://docs.dragonballfr.com/en/",
    "- Docs Home (JA): https://docs.dragonballfr.com/ja/",
    "- Docs Sitemap: https://docs.dragonballfr.com/sitemap.xml",
    "- OpenAPI 3.1 JSON: https://docs.dragonballfr.com/openapi.json",
    "- Public MCP Server: https://dragonballfr.com/mcp",
    "- MCP Discovery Card: https://dragonballfr.com/.well-known/mcp.json",
    "- Canonical Media CDN: https://cdn.dbmedia.fun",
    "- Public TV Gallery: https://tv.dragonballfr.com/gallery",
    "- Public Assets & Open Data: https://dragonballfr.com/assets",
    "- Public Gallery API: https://dragonballfr.com/api/gallery",
    "- Public DB Catalog API: https://dragonballfr.com/api/catalog/db",
    "- Live Protocol Discovery API: https://api.dragonballfr.com/api/v1/protocols",
    "- Open Zero-Dependency Plugin: https://github.com/aphrody-labs/shenron-plugin",
    "",
    "## Turnkey Bun Setup for Agents",
    "- macOS / Linux: `curl -fsSL https://bun.sh/install | bash`",
    '- Windows PowerShell: `powershell -c "irm bun.sh/install.ps1 | iex"`',
    "",
  ];
  for (const locale of DOCS_LOCALES) {
    llmsLines.push(`## Pages (${locale.toUpperCase()})`);
    for (const p of pagesByLocale.get(locale) ?? []) {
      llmsLines.push(
        `- [${p.frontmatter.title}](https://docs.dragonballfr.com${p.href}): ${p.frontmatter.description}`,
      );
    }
    llmsLines.push("");
  }
  writeFileSync(join(DIST_DIR, "llms.txt"), llmsLines.join("\n"), "utf8");

  return { pages: allPages.length, jsxFiles: allPages.length, locales: DOCS_LOCALES };
}

if (import.meta.main) {
  const result = await buildDocs();
  console.log(
    `[shenron-docs] compiled ${result.jsxFiles} MDX -> JSX files across [${result.locales.join(", ")}] and rendered ${result.pages} pages into dist/`,
  );
}
