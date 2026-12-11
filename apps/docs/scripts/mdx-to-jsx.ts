// SPDX-License-Identifier: Apache-2.0
/**
 * MDX -> JSX -> static HTML builder for `docs.dragonballfr.com`.
 *
 * Compiles every `.mdx` file under `src/content/docs/` to `.jsx`:
 * - Uses the Rust `mdxjs-rs` (`mdxrs`) binary when `SHENRON_MDXRS_BIN` is configured.
 * - Falls back cleanly to `@mdx-js/mdx` (`compile(..., { jsx: true })`) when running in pure Bun.
 * Then imports each compiled `.jsx` module natively in Bun, renders it with React 19
 * `renderToStaticMarkup` inside the sober 3-column Cloudflare-docs shell, and emits `dist/`.
 */
import { compile } from "@mdx-js/mdx";
import { Glob } from "bun";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mdxComponents, slugifyHeading } from "../src/components/mdx";
import { DOCS_CSS, DocsShell, type NavSection, type TocHeading } from "../src/layout/shell";

const ROOT = resolve(import.meta.dir, "..");
const CONTENT_DIR = join(ROOT, "src", "content", "docs");
const GENERATED_JSX_DIR = join(ROOT, ".generated", "mdx");
const DIST_DIR = join(ROOT, "dist");
const OPENAPI_SOURCE = resolve(ROOT, "..", "..", "packages", "api", "openapi", "public.json");

interface Frontmatter {
  title: string;
  description: string;
  section: string;
  order: number;
}

interface CompiledPage {
  relPath: string;
  href: string;
  jsxPath: string;
  frontmatter: Frontmatter;
  headings: TocHeading[];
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
      section: meta.section || "Overview",
      order: Number.parseInt(meta.order || "50", 10) || 50,
    },
    body,
  };
}

function extractHeadings(markdown: string): TocHeading[] {
  const headings: TocHeading[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const m = /^(##|###)\s+(.+)$/.exec(line.trim());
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

function hrefForRelPath(relPath: string): string {
  const posix = relPath.replace(/\\/g, "/").replace(/\.mdx$/, "");
  if (posix === "index") return "/";
  if (posix.endsWith("/index")) return `/${posix.slice(0, -"/index".length)}/`;
  return `/${posix}/`;
}

function outHtmlPath(href: string): string {
  if (href === "/") return join(DIST_DIR, "index.html");
  const trimmed = href.replace(/^\/|\/$/g, "");
  return join(DIST_DIR, trimmed, "index.html");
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

const SECTION_ORDER = ["Getting Started", "API Reference", "Client SDK", "Server & Runtime"];

export async function buildDocs(): Promise<{ pages: number; jsxFiles: number }> {
  rmSync(GENERATED_JSX_DIR, { recursive: true, force: true });
  rmSync(DIST_DIR, { recursive: true, force: true });
  mkdirSync(GENERATED_JSX_DIR, { recursive: true });
  mkdirSync(join(DIST_DIR, "assets"), { recursive: true });

  writeFileSync(join(DIST_DIR, "assets", "docs.css"), DOCS_CSS.trim() + "\n", "utf8");
  writeFileSync(join(DIST_DIR, "openapi.json"), readFileSync(OPENAPI_SOURCE, "utf8"), "utf8");
  writeFileSync(
    join(DIST_DIR, "_headers"),
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  X-Frame-Options: DENY",
      "",
    ].join("\n"),
    "utf8",
  );

  const pages: CompiledPage[] = [];
  for (const file of new Glob("**/*.mdx").scanSync(CONTENT_DIR)) {
    const absPath = join(CONTENT_DIR, file);
    const raw = readFileSync(absPath, "utf8");
    const { frontmatter, body } = parseFrontmatter(raw);
    const headings = extractHeadings(body);
    const jsxCode = await compileMdxToJsx(body);

    const jsxPath = join(GENERATED_JSX_DIR, file.replace(/\.mdx$/, ".jsx"));
    mkdirSync(dirname(jsxPath), { recursive: true });
    writeFileSync(jsxPath, jsxCode, "utf8");

    pages.push({
      relPath: relative(CONTENT_DIR, absPath),
      href: hrefForRelPath(file),
      jsxPath,
      frontmatter,
      headings,
    });
  }

  const sectionMap = new Map<string, NavSection>();
  for (const page of pages) {
    const sec = sectionMap.get(page.frontmatter.section) ?? {
      title: page.frontmatter.section,
      items: [],
    };
    sec.items.push({
      title: page.frontmatter.title,
      href: page.href,
      order: page.frontmatter.order,
    });
    sectionMap.set(page.frontmatter.section, sec);
  }
  const sections = [...sectionMap.values()]
    .map((sec) => ({
      ...sec,
      items: sec.items.toSorted((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
    }))
    .toSorted((a, b) => {
      const ia = SECTION_ORDER.indexOf(a.title);
      const ib = SECTION_ORDER.indexOf(b.title);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  for (const page of pages) {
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
            title: page.frontmatter.title,
            description: page.frontmatter.description,
            currentHref: page.href,
            sections,
            headings: page.headings,
          },
          contentEl,
        ),
      );
    const dest = outHtmlPath(page.href);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, html, "utf8");
  }

  // Emit sober 404.html for Cloudflare Workers Static Assets `not_found_handling: "404-page"`.
  const notFoundHtml =
    "<!doctype html>\n" +
    renderToStaticMarkup(
      createElement(
        DocsShell,
        {
          title: "Page not found",
          description: "The documentation page you requested does not exist.",
          currentHref: "/404",
          sections,
          headings: [],
        },
        createElement(
          "p",
          null,
          "Return to ",
          createElement("a", { href: "/" }, "Shenron Docs"),
          ".",
        ),
      ),
    );
  writeFileSync(join(DIST_DIR, "404.html"), notFoundHtml, "utf8");

  return { pages: pages.length, jsxFiles: pages.length };
}

if (import.meta.main) {
  const result = await buildDocs();
  console.log(
    `[shenron-docs] compiled ${result.jsxFiles} MDX -> JSX files and rendered ${result.pages} pages into dist/`,
  );
}
