// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { runDragonBallWebCrawl } from "@aphrody/shenron-pipeline/dragon-ball/streams-sync";

const SITE_SRC = join(import.meta.dir, "..", "src");
const REPO_ROOT = join(import.meta.dir, "..", "..", "..");

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "admin" || entry === "node_modules") continue;
      walkTsx(full, out);
    } else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

/** Props whose value the user reads or hears. */
const VISIBLE_PROPS = new Set([
  "aria-label",
  "aria-description",
  "aria-roledescription",
  "aria-valuetext",
  "aria-placeholder",
  "title",
  "placeholder",
  "alt",
  "label",
]);

/**
 * Literal text in JSX under `paths` (tests excluded): text children and `{"…"}` / template children
 * (oxlint `react/jsx-no-literals`), string literals of the props in `VISIBLE_PROPS` (the same rule's
 * attribute spans), and string ternaries rendered as children (`{ok ? "Oui" : "Non"}`, which the rule
 * does not see). Text without a letter (symbols, numbers) and the `allowed` brand names pass.
 */
function jsxTextLiterals(paths: string[], allowed: ReadonlySet<string>): string[] {
  const configDir = mkdtempSync(join(tmpdir(), "jsx-literals-config-"));
  const config = join(configDir, "oxlintrc.json");
  writeFileSync(
    config,
    JSON.stringify({
      plugins: ["react"],
      categories: {
        correctness: "off",
        suspicious: "off",
        pedantic: "off",
        perf: "off",
        style: "off",
      },
      rules: { "react/jsx-no-literals": ["error", { noStrings: true, noAttributeStrings: true }] },
    }),
  );
  const ignored = [
    "**/test/**",
    "**/tests/**",
    "**/__tests__/**",
    "**/*.test.tsx",
    "**/*.spec.tsx",
  ];
  const lint = Bun.spawnSync(
    [
      join(REPO_ROOT, "node_modules", ".bin", "oxlint"),
      "-c",
      config,
      "-f",
      "json",
      ...ignored.flatMap((pattern) => ["--ignore-pattern", pattern]),
      ...paths,
    ],
    { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
  );
  rmSync(configDir, { recursive: true, force: true });
  const report = JSON.parse(lint.stdout.toString()) as {
    diagnostics: {
      message: string;
      filename: string;
      labels: { span: { offset: number; length: number; line: number } }[];
    }[];
  };
  const hasLetter = /\p{L}/u;
  /** Drops `${…}` substitutions (balanced braces) and HTML entities: only the literal part is text. */
  const literalPart = (text: string) => {
    let out = "";
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "$" && text[i + 1] === "{") {
        let depth = 0;
        for (i++; i < text.length; i++) {
          if (text[i] === "{") depth++;
          else if (text[i] === "}" && --depth === 0) break;
        }
        out += " ";
      } else out += text[i];
    }
    return out.replace(/&#?\w+;/g, " ");
  };
  const isText = (text: string) => {
    const literal = literalPart(text).trim();
    return hasLetter.test(literal) && !allowed.has(literal);
  };
  const hits: string[] = [];
  const sources = new Map<string, Buffer>();
  const read = (file: string) => {
    const known = sources.get(file);
    if (known) return known;
    const bytes = readFileSync(file);
    sources.set(file, bytes);
    return bytes;
  };
  for (const diagnostic of report.diagnostics) {
    const span = diagnostic.labels[0]?.span;
    if (!span) continue;
    const file = isAbsolute(diagnostic.filename)
      ? diagnostic.filename
      : join(REPO_ROOT, diagnostic.filename);
    // oxc spans are UTF-8 byte offsets.
    const raw = read(file)
      .subarray(span.offset, span.offset + span.length)
      .toString("utf8");
    if (diagnostic.message.includes("attributes")) {
      const attribute = /^([\w:-]+)\s*=\s*([\s\S]*)$/.exec(raw);
      if (!attribute || !VISIBLE_PROPS.has(attribute[1]!)) continue;
      const value = attribute[2]!
        .replace(/^\{\s*|\s*\}$/g, "")
        .replace(/^["'`]|["'`]$/g, "")
        .trim();
      if (isText(value)) hits.push(`${file}:${span.line}: ${raw}`);
    } else {
      const text = raw
        .replace(/^\{\s*["'`]?|["'`]?\s*\}$/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (isText(text)) hits.push(`${file}:${span.line}: ${text}`);
    }
  }
  // String ternaries rendered as children: `{cond ? "…" : "…"}` not preceded by `=` (a prop) or `$`.
  const ternary =
    /(?<![=$\w])\{[^{}:;]*?\?\s*(["'])((?:(?!\1).)*)\1\s*:\s*(["'])((?:(?!\3).)*)\3\s*\}/g;
  const files = new Set<string>();
  for (const path of paths) {
    if (path.endsWith(".tsx")) files.add(path);
    else
      for (const file of new Bun.Glob("**/*.tsx").scanSync({ cwd: path, absolute: true }))
        files.add(file);
  }
  for (const file of files) {
    if (/\/(test|tests|__tests__)\//.test(file) || /\.(test|spec)\.tsx$/.test(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(ternary)) {
      if (isText(match[2]!.trim()) || isText(match[4]!.trim())) {
        const line = text.slice(0, match.index).split("\n").length;
        hits.push(`${file}:${line}: ${match[0].replace(/\s+/g, " ")}`);
      }
    }
  }
  return hits.toSorted();
}

describe("Anti-slop & learned failure-mode contract (continuous self-improvement)", () => {
  it("forbids hardcoded technical prompt-regurgitation buzzwords in public UI copy", () => {
    const forbidden = [
      "Full Bun + Cloudflare Workers",
      "PostgreSQL + R2 CDN",
      "Codecs Natifs",
      "Shenron Games Framework",
    ];
    const files = [...walkTsx(join(SITE_SRC, "app")), ...walkTsx(join(SITE_SRC, "components"))];
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const phrase of forbidden) {
        if (text.includes(phrase)) {
          hits.push(`${file}: contains "${phrase}"`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("forbids hardcoded tv.dragonballfr.com/assets/ image URLs (must use cdn.dragonballfr.com)", () => {
    const files = walkTsx(join(SITE_SRC, "components"));
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (text.includes("https://tv.dragonballfr.com/assets/")) {
        hits.push(file);
      }
    }
    expect(hits).toEqual([]);
  });

  it("forbids concurrent Promise.all([db.execute(...)]) calls on single Hyperdrive pg.Client", () => {
    const files = walkTsx(SITE_SRC);
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const pattern = /Promise\.all\s*\(\s*\[([\s\S]{0,1500}?)\]\s*\)/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text)) !== null) {
        const execCount = (match[1]!.match(/\bdb\.execute\b/g) ?? []).length;
        if (execCount >= 2) {
          hits.push(`${file}: Promise.all wraps ${execCount} db.execute calls`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("forbids raw hex colors in packages/ui/src/components/*.tsx (must use --dbz-* / --color-toriyama-* tokens)", () => {
    const uiDir = join(REPO_ROOT, "packages", "ui", "src", "components");
    const hits: string[] = [];
    for (const entry of readdirSync(uiDir)) {
      if (!entry.endsWith(".tsx")) continue;
      const full = join(uiDir, entry);
      const text = readFileSync(full, "utf8");
      const matches = text.match(/#[0-9a-fA-F]{3,8}\b/g);
      if (matches?.length) {
        hits.push(`${entry}: ${matches.join(", ")}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("forbids retired aphrody-kit references and broken taiki-e/install-action hurl in workflows", () => {
    const wfDir = join(REPO_ROOT, ".github", "workflows");
    const hits: string[] = [];
    for (const entry of readdirSync(wfDir)) {
      if (!entry.endsWith(".yml") && !entry.endsWith(".yaml")) continue;
      const text = readFileSync(join(wfDir, entry), "utf8");
      if (text.includes("aphrody-labs/aphrody-kit")) {
        hits.push(`${entry}: references retired aphrody-labs/aphrody-kit`);
      }
      if (/taiki-e\/install-action[\s\S]{0,120}tool:\s*hurl\b/.test(text)) {
        hits.push(
          `${entry}: uses broken taiki-e/install-action for hurl (use ./.github/actions/setup-hurl)`,
        );
      }
    }
    expect(hits).toEqual([]);
  });

  it("keeps mobile PWA manifest shortcuts same-origin without cross-origin /wiki/episodes redirect", () => {
    const manifestRoute = readFileSync(
      join(SITE_SRC, "app", "manifest.webmanifest", "route.ts"),
      "utf8",
    );
    expect(manifestRoute).not.toContain('url: "/wiki/episodes"');
  });

  it("never sandboxes third-party video player iframes (breaks vidmoly/voembed embeds)", () => {
    for (const rel of [
      join("components", "tv", "TvPlayer.tsx"),
      join("components", "episodes", "VideoLecteurs.tsx"),
    ]) {
      const text = readFileSync(join(SITE_SRC, rel), "utf8");
      expect(text).not.toMatch(/<iframe[^>]*\bsandbox=/);
    }
  });

  it("hides floating DiscordInviteFAB on tv.dragonballfr.com and media watch routes", () => {
    const fab = readFileSync(join(SITE_SRC, "components", "DiscordInviteFAB.tsx"), "utf8");
    expect(fab).toContain("isTvHostname");
    expect(fab).toContain('"/watch"');
    expect(fab).toContain('"/movies"');
  });

  it("emits canonical TV URLs and zero dead /games/* subpaths in sitemap.ts", () => {
    const sm = readFileSync(join(SITE_SRC, "app", "sitemap.ts"), "utf8");
    expect(sm).not.toContain('"/games/dragon-pixel"');
    expect(sm).not.toContain('"/games/xenoverse-2"');
    expect(sm).not.toContain("`/wiki/episodes/${");
    expect(sm).not.toContain("`/wiki/movies/${");
    expect(sm).toContain("tvCanonicalUrl");
  });

  it("keeps TV, episodes, movies, and timeline strictly outside /wiki routes and removes missing HLS workerPath", () => {
    for (const legacyDir of ["episodes", "movies", "timeline"]) {
      expect(existsSync(join(SITE_SRC, "app", "wiki", legacyDir))).toBe(false);
    }
    const useVideo = readFileSync(
      join(SITE_SRC, "components", "episodes", "use-video-source.ts"),
      "utf8",
    );
    expect(useVideo).not.toContain("/assets/bun-video/hls.worker.js");
  });

  it("renders a real-time <video> homepage hero with canonical TV links and no colliding KintoUn or eyebrow", () => {
    const hero = readFileSync(join(SITE_SRC, "components", "home", "HomeHero.tsx"), "utf8");
    const carousel = readFileSync(
      join(SITE_SRC, "components", "home", "HomeBeerusCarousel.tsx"),
      "utf8",
    );
    expect(hero).not.toContain("KintoUnVolant");
    expect(carousel).toContain("<video");
    expect(carousel).toContain("tvCanonicalUrl");
    expect(carousel).not.toContain("/wiki/episodes/");
    expect(carousel).not.toContain("featureEyebrow");
  });

  it("keeps the unified DRAGONBALL.FR AppShell (logo, sidebar, theme switcher, PWA, footer) on tv.dragonballfr.com", () => {
    const shell = readFileSync(join(SITE_SRC, "components", "SiteShellClient.tsx"), "utf8");
    expect(shell).toContain("/brand/dragonballfr-logo.svg");
    expect(shell).not.toContain("TvTopAppBar");
  });
  it("keeps one CRIWARE CPK/UTF/CRILAYLA reader (shenron-cri, unsafe-free) and no Garage fallback in the CDN Worker", () => {
    for (const dup of ["cpk.rs", "cpk_stream.rs", "crilayla.rs", "cpk_extract.rs"]) {
      expect(existsSync(join(REPO_ROOT, "crates", "shenron-re", "src", "game", "fs", dup))).toBe(
        false,
      );
    }
    expect(
      readFileSync(join(REPO_ROOT, "crates", "shenron-cri", "src", "lib.rs"), "utf8"),
    ).toContain("#![forbid(unsafe_code)]");
    expect(readFileSync(join(REPO_ROOT, ".cloudflare", "cdn-worker.ts"), "utf8")).not.toContain(
      "GARAGE_ORIGIN",
    );
  });
  it("keeps the repository free of Python tooling (no src/py, uv/fontTools generators, py-* recipes or bun:python runtime)", () => {
    for (const path of [
      ["src", "py"],
      ["scripts", "design", "uv.ts"],
      ["scripts", "design", "build-shenron-lettering.ts"],
      ["packages", "pipeline", "src", "runtime", "python.ts"],
      ["packages", "pipeline", "src", "dragon-ball", "nightly-sync.ts"],
    ]) {
      expect(existsSync(join(REPO_ROOT, ...path))).toBe(false);
    }
    const justfile = readFileSync(join(REPO_ROOT, "justfile"), "utf8");
    expect(justfile).not.toMatch(/\bpy-check\b|\bruff\b|\buv run\b/);
    expect(
      readFileSync(join(REPO_ROOT, "crates", "shenron-cli", "src", "shenron_cmd.rs"), "utf8"),
    ).not.toContain("SHENRON_PY_ROOT");
  });
  it("deploys n3 by pull from R2 only (no ssh/scp deploy path, no remote ship/rollback/status/bot/install-garage)", () => {
    const deploy = readFileSync(
      join(REPO_ROOT, "crates", "shenron-cli", "src", "deploy_cmd.rs"),
      "utf8",
    );
    expect(deploy).not.toMatch(/Command::new\("(ssh|scp)"\)|InstallGarage|fn run_ship|fn run_bot/);
    const workflow = readFileSync(
      join(REPO_ROOT, ".github", "workflows", "deploy-prd.yml"),
      "utf8",
    );
    expect(workflow).not.toMatch(/\bscp\b|\bssh\b|N3_SSH_KEY/);
    expect(workflow).toContain("scripts/release/publish-server.ts");
    for (const unit of ["shenron-pull.service", "shenron-pull.timer"]) {
      expect(existsSync(join(REPO_ROOT, "infra", "systemd", unit))).toBe(true);
    }
    for (const script of [
      ["scripts", "release", "ship-downloads.ts"],
      ["scripts", "workflow-actions.ts"],
      ["scripts", "dev", "start-prod-dev.ts"],
      ["scripts", "dev", "session-start.ts"],
      ["scripts", "ops", "crunchyroll-sync.ts"],
      ["scripts", "ops", "web-engine.ts"],
      ["scripts", "ops", "manga-pool-handoff.ts"],
      ["scripts", "ops", "manga-publication-worker.ts"],
      ["scripts", "ops", "lib", "bun-source-delivery.ts"],
      ["packages", "db", "src", "stores", "cli.ts"],
      ["apps", "site", "scripts", "audit-wiki-articles.ts"],
    ]) {
      expect(readFileSync(join(REPO_ROOT, ...script), "utf8")).not.toMatch(
        /\[\s*"(ssh|scp|rsync)"\s*,|"infra",\s*"ssh"/,
      );
    }
  });

  it("keeps the retired desktop webview shell out of the tree (ADR 0008)", () => {
    // Spelled in two halves so this guard does not match itself.
    const retired = ["ta", "uri"].join("");
    const grep = Bun.spawnSync(
      [
        "git",
        "grep",
        "-I",
        "-i",
        "-l",
        "-w",
        "-e",
        retired,
        "--",
        ".",
        ":!docs/decisions/**",
        ":!docs/development/learned-failure-modes.md",
        // Third-party crates only: notify-rust pulls its Windows toast backend from that org.
        ":!Cargo.lock",
      ],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    // `git grep` exits 1 when nothing matches; any other status is a failed search.
    expect(grep.exitCode === 0 || grep.exitCode === 1).toBe(true);
    expect(grep.stdout.toString().split("\n").filter(Boolean)).toEqual([]);
    expect(existsSync(join(SITE_SRC, "app", "desktop", "control"))).toBe(false);
    expect(existsSync(join(REPO_ROOT, "packages", "ui", "src", "studio"))).toBe(false);
  });

  it("never calls a shenron subcommand the binary does not have", () => {
    // Spelled in pieces so this guard does not match itself.
    const missing = ["agy", "antigravity", "train", "model pull", "home"].map((sub) =>
      ["shenron", sub].join(" "),
    );
    const grep = Bun.spawnSync(
      [
        "git",
        "grep",
        "-I",
        "-n",
        "-w",
        "-F",
        ...missing.flatMap((word) => ["-e", word]),
        "--",
        ".",
        ":!docs/decisions/**",
        ":!docs/plans/**",
        ":!docs/development/learned-failure-modes.md",
      ],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    expect(grep.exitCode === 0 || grep.exitCode === 1).toBe(true);
    expect(grep.stdout.toString().split("\n").filter(Boolean)).toEqual([]);
  });

  it("keeps dead projects and sold hosts out of the tree and the Access bypass list", () => {
    // Spelled in pieces so this guard does not match itself: the retired sibling projects and the
    // addresses of the hosts sold in ADR 0013 (n1, n2), which OVH and Hostinger may hand to anyone.
    const retired = [
      ["rose", "griffon"].join(""),
      ["osten", "dis"].join(""),
      ["51", "77", "147", "152"].join("."),
      ["72", "60", "186", "43"].join("."),
    ];
    const grep = Bun.spawnSync(
      [
        "git",
        "grep",
        "-I",
        "-n",
        "-i",
        "-F",
        ...retired.flatMap((word) => ["-e", word]),
        "--",
        ".",
        ":!docs/decisions/**",
        ":!docs/development/learned-failure-modes.md",
      ],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    expect(grep.exitCode === 0 || grep.exitCode === 1).toBe(true);
    expect(grep.stdout.toString().split("\n").filter(Boolean)).toEqual([]);
  });

  it("keeps the shenron-site Worker (vinext) as the only site host", () => {
    // Spelled in pieces so this guard does not match itself.
    const retired = [
      ["next", "bun"].join("-"),
      ["next", "host"].join("-"),
      ["build", "site", "ui"].join("-"),
      ["shenron", "site.service"].join("-"),
    ];
    const environment = JSON.parse(
      readFileSync(join(REPO_ROOT, "infra", "environment.json"), "utf8"),
    );
    const retiredPaths = new Set<string>(environment.deployCheck.retiredPaths);
    const grep = Bun.spawnSync(
      [
        "git",
        "grep",
        "-I",
        "-n",
        "-F",
        ...retired.flatMap((word) => ["-e", word]),
        "--",
        ".",
        ":!docs/decisions/**",
        ":!docs/plans/**",
        ":!docs/development/learned-failure-modes.md",
      ],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    expect(grep.exitCode === 0 || grep.exitCode === 1).toBe(true);
    // Allowed: the retired paths deploy check refuses, and the pull deploy disabling the old unit on n3.
    const hits = grep.stdout
      .toString()
      .split("\n")
      .filter(Boolean)
      .filter((hit) => {
        const [file, , ...rest] = hit.split(":");
        const content = rest.join(":").trim();
        if (file === "infra/environment.json")
          return !retiredPaths.has(content.replace(/^"|",?$/g, ""));
        if (file === "scripts/release/pull-server.ts")
          return !content.includes('"disable", "--now"');
        return true;
      });
    expect(hits).toEqual([]);

    const site = JSON.parse(readFileSync(join(REPO_ROOT, "apps", "site", "package.json"), "utf8"));
    expect(Object.keys(site.scripts).filter((name) => name.includes(":vinext"))).toEqual([]);
    for (const name of ["dev", "build", "start", "deploy"]) {
      expect(site.scripts[name]).toMatch(/\b(vite|vinext-cloudflare)\b/);
    }
    const nextConfig = readFileSync(join(REPO_ROOT, "apps", "site", "next.config.ts"), "utf8");
    expect(nextConfig).not.toContain("scripts/build");
    expect(nextConfig).not.toMatch(/output:\s*"standalone"/);

    expect(environment.services.site).toBeUndefined();
    expect(environment.lanes.site.services).toEqual([]);
    expect(environment.activation.order).not.toContain("site");
    const backend = readFileSync(join(REPO_ROOT, "infra", "systemd", "shenron.service"), "utf8");
    expect(backend).not.toContain("SITE_UPSTREAM");
    const deploy = readFileSync(
      join(REPO_ROOT, "crates", "shenron-cli", "src", "deploy_cmd.rs"),
      "utf8",
    );
    expect(deploy).toContain('"run", "deploy"]');
  });

  it("serves each API value under one name: no deprecated field alias in apps/site/src/lib", () => {
    // Spelled in parts so this guard does not match itself.
    const tag = ["@", "deprecated"].join("");
    const aliasComment = new RegExp(["Former", "names?", "of"].join("\\s+"), "i");
    const hits: string[] = [];
    for (const file of new Bun.Glob("**/*.{ts,tsx}").scanSync({ cwd: join(SITE_SRC, "lib") })) {
      const lines = readFileSync(join(SITE_SRC, "lib", file), "utf8").split("\n");
      lines.forEach((line, index) => {
        if (line.includes(tag) || aliasComment.test(line)) hits.push(`lib/${file}:${index + 1}`);
      });
    }
    // Rename every consumer in the same change and delete the old name instead.
    expect(hits).toEqual([]);

    // The same holds for the code of the whole repository (vendored trees are not tracked).
    const grep = Bun.spawnSync(
      ["git", "grep", "-I", "-n", "-e", tag, "-e", `#\\[${tag.slice(1)}`, "--", ".", ":!*.d.ts"],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    expect(grep.exitCode === 0 || grep.exitCode === 1).toBe(true);
    expect(grep.stdout.toString().split("\n").filter(Boolean)).toEqual([]);
  });

  it("announces no value served twice under a former name, as a payload field or an MCP tool", () => {
    // Spelled in parts so this guard does not match itself. A payload, an MCP tool or a CLI
    // command carries each value under its English name only; the former French name goes.
    const phrases = [
      ["deprecated", "duplicate"],
      ["doublon", "déprécié"],
      ["deprecated", "alias"],
      ["alias", "déprécié"],
      ["still", "accepted", "for"],
    ].map((words) => words.join(" "));
    const grep = Bun.spawnSync(
      [
        "git",
        "grep",
        "-I",
        "-n",
        "-i",
        ...phrases.flatMap((phrase) => ["-e", phrase]),
        "--",
        "apps",
        "crates",
        "packages",
        "plugin",
        "scripts",
        "docs",
        ":!docs/development/learned-failure-modes.md",
      ],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    expect(grep.exitCode === 0 || grep.exitCode === 1).toBe(true);
    expect(grep.stdout.toString().split("\n").filter(Boolean)).toEqual([]);

    // The former French MCP tool names stay unregistered.
    const mcp = readFileSync(join(REPO_ROOT, "crates", "shenron-mcp", "src", "lib.rs"), "utf8");
    for (const name of ["chronologie", "manga_chapitre", "databooks_planches", "manga_tomes"]) {
      expect(mcp).not.toContain(`name = "dragonball.${name}"`);
    }
    expect(mcp).not.toContain("async fn dbfr_textes(");
  });

  it("syncs secrets from declared names and never from the operator shell", () => {
    const manifest = JSON.parse(readFileSync(join(REPO_ROOT, "infra", "cloudflare.json"), "utf8"));
    for (const worker of Object.values(manifest.cloudflare.workers) as { secrets?: unknown }[]) {
      expect(Array.isArray(worker.secrets)).toBe(true);
    }
    const sync = readFileSync(join(REPO_ROOT, ".cloudflare", "cli", "secrets-sync.ts"), "utf8");
    expect(sync).toContain("readEnvFile(");
    expect(sync).not.toMatch(/const value = process\.env\[/);
    const workflow = readFileSync(
      join(REPO_ROOT, ".github", "workflows", "secrets-sync.yml"),
      "utf8",
    );
    expect(workflow).toContain("toJSON(secrets)");
    expect(workflow).toMatch(
      /if: github\.event_name == 'workflow_dispatch'\n\s+run: bun \.cloudflare\/cli\/secrets-sync\.ts to-cloudflare --apply/,
    );
  });

  it("keeps one i18n stack: the Studio editor speaks the site catalogues through use-intl", () => {
    // Spelled in parts so this guard does not match itself.
    const library = ["i18", "next"].join("");
    const grep = Bun.spawnSync(
      [
        "git",
        "grep",
        "-I",
        "-n",
        "-E",
        "-e",
        `["'](react-)?${library}[-a-z/]*["']`,
        "--",
        "*.ts",
        "*.tsx",
        "*.json",
        "bun.lock",
      ],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    expect(grep.exitCode === 0 || grep.exitCode === 1).toBe(true);
    // No import, dependency or catalogue entry of the second stack.
    expect(grep.stdout.toString().split("\n").filter(Boolean)).toEqual([]);

    // The editor has no catalogue of its own: its messages are the `koharu` namespace of the
    // site catalogues, read through the host IntlProvider.
    const editor = join(REPO_ROOT, "packages", "ui", "src", "koharu");
    expect(existsSync(join(editor, "locales"))).toBe(false);
    for (const locale of ["fr", "en", "ja"]) {
      const messages = JSON.parse(
        readFileSync(join(import.meta.dir, "..", "messages", `${locale}.json`), "utf8"),
      );
      expect(typeof messages.koharu?.app?.name, locale).toBe("string");
    }
    const namespaces: string[] = [];
    for (const file of new Bun.Glob("**/*.{ts,tsx}").scanSync({ cwd: editor })) {
      const text = readFileSync(join(editor, file), "utf8");
      for (const [call] of text.matchAll(/useTranslations\([^)]*\)/g)) {
        if (call !== 'useTranslations("koharu")') namespaces.push(`${file}: ${call}`);
      }
    }
    expect(namespaces).toEqual([]);
  });

  it("keeps one catalogue per locale: messages/{fr,en,ja}.json, imported by the i18n entry points only", () => {
    // About thirty features once kept their own `messages/<feature>/{fr,en,ja}.json` with a
    // hand-written loader that imported the JSON and picked the locale itself, beside next-intl;
    // five of them had lost every consumer. Each feature is now a namespace of the site
    // catalogues, read through `useTranslations`, `getTranslations`, `<T k>` or
    // `getReferenceTranslations`.
    const messagesDir = join(import.meta.dir, "..", "messages");
    expect((readdirSync(messagesDir, { recursive: true }) as string[]).toSorted()).toEqual([
      "en.json",
      "fr.json",
      "ja.json",
    ]);

    // Only these modules import a catalogue file: next-intl's request config and the client
    // provider read the dictionaries from `src/lib/i18n`, and the global error boundary replaces
    // the root layout, so no provider exists there.
    const ENTRY_POINTS = new Set([
      "apps/site/src/lib/i18n/index.ts",
      "apps/site/src/lib/i18n/client.tsx",
      "apps/site/src/lib/i18n/reference.ts",
      "apps/site/src/app/global-error.tsx",
    ]);
    const catalogueImport = /(?:\bfrom\s*|\bimport\s*\(\s*)["'][^"']*\bmessages\/[^"']*\.json["']/;
    expect(catalogueImport.test('import fr from "../../messages/video-ui/fr.json";')).toBe(true);
    expect(catalogueImport.test('await import("../../../messages/en.json")')).toBe(true);
    expect(catalogueImport.test('import { getDictionary } from "@/lib/i18n";')).toBe(false);

    const offenders: string[] = [];
    const roots = [
      "apps/site/src",
      ...readdirSync(join(REPO_ROOT, "packages")).map((name) => `packages/${name}/src`),
    ];
    for (const root of roots) {
      const dir = join(REPO_ROOT, root);
      if (!existsSync(dir)) continue;
      for (const file of new Bun.Glob("**/*.{ts,tsx,js,mjs}").scanSync({ cwd: dir })) {
        const path = `${root}/${file.replaceAll("\\", "/")}`;
        if (ENTRY_POINTS.has(path)) continue;
        const text = readFileSync(join(dir, file), "utf8");
        text.split("\n").forEach((line, index) => {
          if (catalogueImport.test(line)) offenders.push(`${path}:${index + 1}: ${line.trim()}`);
        });
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps one primitive set in packages/ui: src/components, kebab-case, no name twice", () => {
    // Two sets once shipped the same 19 Base UI components (`components/*.tsx` and the Material 3
    // `m3-primitives/*.tsx`), plus the editor's own `koharu/internal/components`; a fix landed in
    // one copy only. Every primitive lives in `src/components`, imported as
    // `@aphrody/shenron-ui/<name>`, and its name exists nowhere else in the package.
    const uiSrc = join(REPO_ROOT, "packages", "ui", "src");
    const kit = join(uiSrc, "components");
    const normalize = (file: string) =>
      file
        .replace(/\.tsx$/, "")
        .toLowerCase()
        .replace(/[-_]/g, "");
    const kitFiles = readdirSync(kit).filter((file) => file.endsWith(".tsx"));
    expect(kitFiles.filter((file) => !/^[a-z0-9]+(-[a-z0-9]+)*\.tsx$/.test(file))).toEqual([]);
    const names = new Set(kitFiles.map(normalize));
    expect(names.size).toBe(kitFiles.length);

    const twins: string[] = [];
    for (const file of new Bun.Glob("**/*.tsx").scanSync({ cwd: uiSrc })) {
      if (file.startsWith("components/")) continue;
      const base = file.split("/").at(-1) ?? file;
      if (names.has(normalize(base))) twins.push(file);
    }
    expect(twins).toEqual([]);
    const entries = readdirSync(uiSrc, { recursive: true }) as string[];
    expect(entries.filter((entry) => /primitives/i.test(entry))).toEqual([]);

    const manifest = JSON.parse(readFileSync(join(uiSrc, "..", "package.json"), "utf8"));
    expect(Object.keys(manifest.exports).filter((key) => key.includes("primitives"))).toEqual([]);
  });

  it("formats dates and numbers in the reader's locale: no fr-FR literal in apps/site/src or packages/*/src", () => {
    // About 140 `"fr-FR"` literals pinned dates, numbers and relative times to French
    // (`toLocaleString("fr-FR")`, module-level `Intl.*Format("fr-FR")`, `formatZeni`/`formatXP`,
    // `StatTiles`, `TabNav`, pagination, « il y a 3 min » in the feed), so a visitor switched to
    // English or Japanese read `1 250` and `5 oct. 2026` inside English sentences. Dates and
    // numbers now go through next-intl (`useFormatter`, `getFormatter`, the named formats of
    // `src/i18n/formats.ts`, the `<TNumber>` / `<TDate>` / `<TRelative>` islands on cached
    // pages); packages without React take the locale from their caller. The only literals left
    // are server-to-server values (provider parameters, track tags, crawler metadata, the A2A
    // report), each marked by a comment saying it is not visitor-facing, on its line or the one
    // above.
    const literal = /(["'`])fr-FR\1/;
    const marker = /not visitor-facing/i;
    const offenders = (path: string, text: string): string[] => {
      const lines = text.split("\n");
      return lines.flatMap((line, index) =>
        literal.test(line) && !marker.test(line) && !marker.test(lines[index - 1] ?? "")
          ? [`${path}:${index + 1}: ${line.trim()}`]
          : [],
      );
    };
    expect(offenders("dummy.ts", 'const nf = new Intl.NumberFormat("fr-FR");')).toHaveLength(1);
    expect(offenders("dummy.ts", "n.toLocaleString('fr-FR')")).toHaveLength(1);
    expect(
      offenders("dummy.ts", '// Provider request parameter, not visitor-facing.\nlocale: "fr-FR",'),
    ).toEqual([]);
    expect(
      offenders("dummy.ts", 'subtitleLocales: ["fr-FR"], // track tag, not visitor-facing'),
    ).toEqual([]);

    const found: string[] = [];
    const roots = [
      "apps/site/src",
      ...readdirSync(join(REPO_ROOT, "packages")).map((name) => `packages/${name}/src`),
    ];
    for (const root of roots) {
      const dir = join(REPO_ROOT, root);
      if (!existsSync(dir)) continue;
      for (const file of new Bun.Glob("**/*.{ts,tsx,js,mjs}").scanSync({ cwd: dir })) {
        if (/(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[jt]sx?$/.test(file)) continue;
        found.push(...offenders(`${root}/${file}`, readFileSync(join(dir, file), "utf8")));
      }
    }
    expect(found).toEqual([]);
  });

  it("keeps user-facing text in the catalogues: no JSX text literal in apps/site/src or packages/ui/src", () => {
    // Thousands of French (and some English) strings were written straight into JSX and into
    // `aria-label` / `title` / `placeholder` / `alt` / `label`, so a reader who chose English or
    // Japanese kept most of the interface in French. Text goes through the catalogues
    // (`messages/{fr,en,ja}.json`); only brand and proper names, and symbols, stay literal.
    const BRANDS = [
      "Dragon Ball",
      "Shenron",
      "Discord",
      "DBFR",
      "DRAGONBALL.FR",
      "dragonballfr.com",
      "DBFR TV",
      "DB",
      "FR",
      "TV",
      "Shenron Core",
      "Shenron Discord Bot",
      "Shenron Studio",
      "Shenron Video Studio",
      "Tenkaichi Arena",
      "Akira Toriyama",
      "鳥山明",
      "鳥山 明",
      "Kazuhiko Torishima",
      "Son Goku",
      "Bandai Namco Entertainment",
      "Kanzenban",
      "Daizenshuu 2 — Story Guide",
      "Daizenshuu 7 — Daijiten",
      "Chōzenshū 1 — Story & World",
      "Chōzenshū 4 — Super Encyclopedia",
      "MAL",
      "YouTube",
      "Google Tag Manager",
      "HyperFrames Remotion",
      "Claude Code Agent",
      "Gemini / AGY / Codex",
      "YOLO Zero-HITL",
      "Bun",
      "WebGPU",
      "Canvas 2D",
      "JSON",
      "CSV",
      "Markdown",
    ];
    // Units, and protocol, format and metric abbreviations, read the same in every locale.
    const SYMBOLS = [
      "px",
      "rem",
      "HTTP",
      "GET",
      "URL",
      "API",
      "ABI",
      "FFI",
      "PNG",
      "EUR",
      "PWS",
      "RTL",
      "LTR",
      "RAG",
      "LLM",
      "OCR",
      "MRR",
      "Recall@1",
      "Recall@5",
      "nDCG@10",
    ];
    const allowed = new Set([...BRANDS, ...SYMBOLS]);

    // The guard catches a dummy literal in each form it covers, and lets brands and symbols through.
    const dummyDir = mkdtempSync(join(tmpdir(), "jsx-literals-"));
    try {
      writeFileSync(
        join(dummyDir, "Dummy.tsx"),
        [
          "export function Dummy({ ok, n }: { ok: boolean; n: number }) {",
          "  return (",
          '    <section aria-label="Section factice" className="flex gap-2" data-state="Ouvert">',
          "      <p>Texte factice</p>",
          '      <input placeholder={"Rechercher"} />',
          '      {ok ? "Oui" : "Non"}',
          '      <b>Dragon Ball</b> · {n} / 10 {" "} <abbr>HTTP</abbr> &laquo;',
          "    </section>",
          "  );",
          "}",
        ].join("\n"),
      );
      expect(
        jsxTextLiterals([dummyDir], allowed).map((hit) => hit.slice(hit.indexOf("Dummy.tsx"))),
      ).toEqual([
        'Dummy.tsx:3: aria-label="Section factice"',
        "Dummy.tsx:4: Texte factice",
        'Dummy.tsx:5: placeholder={"Rechercher"}',
        'Dummy.tsx:6: {ok ? "Oui" : "Non"}',
      ]);
    } finally {
      rmSync(dummyDir, { recursive: true, force: true });
    }

    expect(jsxTextLiterals([SITE_SRC, join(REPO_ROOT, "packages", "ui", "src")], allowed)).toEqual(
      [],
    );
  });

  it("enforces vocal tempo bans, category inheritance, all-races access, Enma isolation, orphan cleanup, and hermetic bot tests", () => {
    const vts = readFileSync(join(REPO_ROOT, "apps/bot/src/services/VocalTempoService.ts"), "utf8");
    expect(vts).toContain("listBans");
    expect(vts).toContain("permissionOverwrites.cache");
    expect(vts).toContain("RACE_ROLE_IDS");
    expect(vts).toContain("resolveTempoRaceRoleIds");
    expect(vts).toContain("clearEveryoneDenyBits");

    const vocalCmd = readFileSync(join(REPO_ROOT, "apps/bot/src/commands/vocal/Vocal.ts"), "utf8");
    expect(vocalCmd).toContain("resolveTempoRaceRoleIds");
    expect(vocalCmd).toContain("VoiceAgentService");
    expect(vocalCmd).toContain("joinAndSummon");
    expect(vocalCmd).toContain("summonVoiceSanctuary");
    expect(vocalCmd).toContain("isServerAdmin");

    const voiceSvc = readFileSync(
      join(REPO_ROOT, "apps/bot/src/services/VoiceAgentService.ts"),
      "utf8",
    );
    expect(voiceSvc).toContain("configureVoiceBinding");
    expect(voiceSvc).toContain("PermissionFlagsBits.Administrator");
    expect(voiceSvc).toContain("waitForDaveReady");
    expect(voiceSvc).toContain("parseVoiceCommand");
    expect(voiceSvc).toContain("resolveMeshUrl");
    expect(voiceSvc).toContain("generateSummonIntroFrames");
    expect(voiceSvc).toContain("splitSpeechSentences");
    expect(voiceSvc).toContain("SPEAKING_BARGEIN_RMS");

    const entryStandalone = readFileSync(
      join(REPO_ROOT, "apps/bot/src/entry-standalone.ts"),
      "utf8",
    );
    expect(entryStandalone).toContain("smokeVoice");

    const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));
    expect(rootPkg.patchedDependencies?.["@snazzah/davey@0.1.12"]).toBe(
      "patches/@snazzah%2Fdavey@0.1.12.patch",
    );

    const voiceXp = readFileSync(join(REPO_ROOT, "apps/bot/src/events/VoiceXP.ts"), "utf8");
    expect(voiceXp).toContain("sweepTempoChannels");
    expect(voiceXp).toContain('event: "channelDelete"');
    expect(voiceXp).toContain("resolveEnmaRoleId");

    const botSetup = readFileSync(join(REPO_ROOT, "apps/bot/tests/setup.ts"), "utf8");
    expect(botSetup).toContain("delete process.env.DATABASE_URL");
    expect(botSetup).toContain("delete process.env.REDIS_URL");
  });

  it("enforces fail-closed Rust API auth, JSON 404 on unknown /api/*, and safe site proxies", () => {
    const rustLib = readFileSync(join(REPO_ROOT, "crates/shenron-api/src/lib.rs"), "utf8");
    expect(rustLib).toContain('path.starts_with("/api/")');

    const rustV1 = readFileSync(join(REPO_ROOT, "crates/shenron-api/src/v1.rs"), "utf8");
    expect(rustV1).toContain(
      "handle_stats_totals(State(state): State<AppState>, headers: HeaderMap)",
    );
    expect(rustV1).toContain(
      "handle_economy_stats(State(state): State<AppState>, headers: HeaderMap)",
    );
    expect(rustV1).toContain("handle_memory_clear");

    const studioProxy = readFileSync(
      join(REPO_ROOT, "apps/site/src/app/api/studio/[...path]/route.ts"),
      "utf8",
    );
    expect(studioProxy).toContain('duplex: "half"');
    expect(studioProxy).toContain("studio_upstream_unreachable");

    const botUserProxy = readFileSync(
      join(REPO_ROOT, "apps/site/src/app/api/bot-user/[...path]/route.ts"),
      "utf8",
    );
    expect(botUserProxy).toContain("AbortSignal.timeout");
    expect(botUserProxy).toContain("bot_upstream_unreachable");

    const siteHealth = readFileSync(
      join(REPO_ROOT, "apps/site/src/app/api/health/route.ts"),
      "utf8",
    );
    expect(siteHealth).not.toContain('"0.1.0"');
  });

  it("keeps admin dashboard and services factual without legacy TCP Redis, Docker pipeline, or dead endpoints", () => {
    const dashboardLive = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "dashboard-live", "route.ts"),
      "utf8",
    );
    expect(dashboardLive).not.toContain("pingDashboardRedis");
    expect(dashboardLive).not.toContain("a2a-hub");
    expect(dashboardLive).toContain("/api/v1/health");
    expect(dashboardLive).toContain("/api/local/health");
    expect(dashboardLive).toContain("/arena-ws/health");

    const dashboardPage = readFileSync(
      join(SITE_SRC, "app", "admin", "dashboard", "page.tsx"),
      "utf8",
    );
    expect(dashboardPage).not.toContain("NativePipelinePanel");
    expect(existsSync(join(SITE_SRC, "lib", "admin-dashboard-probes.ts"))).toBe(false);
    expect(existsSync(join(SITE_SRC, "components", "admin", "NativePipelinePanel.tsx"))).toBe(
      false,
    );

    const servicesPage = readFileSync(
      join(SITE_SRC, "app", "admin", "services", "page.tsx"),
      "utf8",
    );
    expect(servicesPage).toContain("db?.connected");
    expect(servicesPage).toContain("cache?.backend");

    const statsPage = readFileSync(join(SITE_SRC, "app", "admin", "stats", "page.tsx"), "utf8");
    expect(statsPage).toContain("/v1/leaderboard");
    expect(statsPage).not.toContain("/levels/top");
  });

  it("aligns auto-audit permissions, passes Cloudflare secrets to wiki-sources-sync, and guards oxlint spread errors", async () => {
    const autoAudit = readFileSync(
      join(REPO_ROOT, ".github", "workflows", "auto-audit.yml"),
      "utf8",
    );
    expect(autoAudit).toContain("contents: write");
    expect(autoAudit).toContain("issues: write");
    expect(autoAudit).toContain("pull-requests: write");

    const wikiSync = readFileSync(
      join(REPO_ROOT, ".github", "workflows", "wiki-sources-sync.yml"),
      "utf8",
    );
    expect(wikiSync).toContain("CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}");
    expect(wikiSync).toContain("CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}");

    const withoutSecrets = await runDragonBallWebCrawl({
      discover: ["Dragon Ball Super Beerus"],
      maxPages: 10,
      env: {},
      runner: async () => ({ code: 0, stdout: "", stderr: "" }),
    });
    expect(withoutSecrets.steps).toHaveLength(3);
    expect(withoutSecrets.steps[0]!.status).toBe("executed");
    expect(withoutSecrets.steps[0]!.command).not.toContain("--publish");
    expect(withoutSecrets.steps[1]!.status).toBe("planned");
    expect(withoutSecrets.steps[2]!.status).toBe("planned");

    const withCloudflare = await runDragonBallWebCrawl({
      discover: ["Dragon Ball Super Beerus"],
      maxPages: 10,
      env: { CLOUDFLARE_API_TOKEN: "test-token", CLOUDFLARE_ACCOUNT_ID: "test-account" },
      runner: async () => ({ code: 0, stdout: "", stderr: "" }),
    });
    expect(withCloudflare.steps[0]!.command).toContain("--publish");

    const lint = Bun.spawnSync(
      [
        join(REPO_ROOT, "node_modules", ".bin", "oxlint"),
        "-c",
        join(REPO_ROOT, ".oxlintrc.json"),
        "--quiet",
        join(SITE_SRC, "lib", "community-db.ts"),
        join(SITE_SRC, "lib", "profile-card-studio-db.ts"),
      ],
      { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" },
    );
    expect(lint.exitCode).toBe(0);
    expect(lint.stdout.toString()).not.toContain("unicorn/no-useless-fallback-in-spread");
  });

  it("keeps Profile Card Studio persistence atomic, fresh, and safe from draft overwrite races", () => {
    const studioDb = readFileSync(join(SITE_SRC, "lib", "profile-card-studio-db.ts"), "utf8");
    const cardRoute = readFileSync(
      join(SITE_SRC, "app", "api", "public", "profile", "[discordId]", "card.png", "route.ts"),
      "utf8",
    );
    const customizer = readFileSync(
      join(SITE_SRC, "components", "profile", "ProfileCardCustomizer.tsx"),
      "utf8",
    );

    // Atomic JSONB merge in writeProfileCardPrefs (no read-modify-write overwrite race).
    expect(studioDb).toContain("COALESCE(public.user_preferences.prefs, '{}'::jsonb)");
    expect(studioDb).toContain("ensureBotUserRow");
    expect(studioDb).toContain("readFreshEquippedFromDb");
    // `bot.users` has NO `username` or `level` columns — ensureBotUserRow must match bot-schema.ts.
    expect(studioDb).not.toContain("INSERT INTO bot.users (id, username");
    // Mutable reads bypass Cloudflare Hyperdrive's 60s SELECT cache via volatile `clock_timestamp()`.
    expect(studioDb).toContain("clock_timestamp()");

    // Card renderer reads fresh DB equipped state sequentially (no concurrent Promise.all on Hyperdrive).
    expect(cardRoute).toContain("readFreshEquippedFromDb");
    expect(cardRoute).not.toContain("Promise.all([\n    resolveColorHexFromDb");

    // Client editor guards unsaved drafts against late initial fetches, and portals its
    // `fixed inset-0` Studio modal to `document.body` so `.profile-card-holo:hover`'s 3D
    // `transform` never traps or flickers the modal window.
    expect(customizer).toContain("userDirtyRef");
    expect(customizer).toContain("createPortal(");
    expect(customizer).toContain("document.body");
    expect(customizer).toContain("data-studio-open");

    // Profile characters persistence uses exact camelCase columns on public.user_preferences
    // and bypasses Hyperdrive SELECT caching via `clock_timestamp()` so Top 5 edits never overwrite each other.
    const charsDb = readFileSync(join(SITE_SRC, "lib", "profile-characters-db.ts"), "utf8");
    expect(charsDb).toContain(
      'INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")',
    );
    expect(charsDb).toContain('"updatedAt" = CURRENT_TIMESTAMP');
    expect(charsDb).toContain("clock_timestamp()");
    expect(charsDb).not.toContain("updated_at");

    // Profile fallback reads live active XP thresholds sequentially (no 10-level cap bug, no concurrent Hyperdrive Promise.all).
    const profileFallback = readFileSync(join(SITE_SRC, "lib", "profile-db-fallback.ts"), "utf8");
    expect(profileFallback).toContain("readActiveLevelThresholdsFromDb");
    expect(profileFallback).toContain("clock_timestamp()");
    expect(profileFallback).not.toContain("Promise.all([");

    // Curated profile loadout uses exact camelCase columns on public.user_preferences and no free-text bio.
    const loadoutDb = readFileSync(join(SITE_SRC, "lib", "profile-loadout-db.ts"), "utf8");
    expect(loadoutDb).toContain(
      'INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")',
    );
    expect(loadoutDb).toContain("clock_timestamp()");
    expect(loadoutDb).not.toContain("updated_at");

    // Dokkan box route merges JSONB atomically and game-profile bypasses Hyperdrive SELECT cache.
    const dokkanRoute = readFileSync(
      join(SITE_SRC, "app", "api", "dokkan", "box", "route.ts"),
      "utf8",
    );
    const gameProfile = readFileSync(join(SITE_SRC, "lib", "game-profile.ts"), "utf8");
    expect(dokkanRoute).toContain("COALESCE(public.user_preferences.prefs, '{}'::jsonb)");
    expect(gameProfile).toContain("clock_timestamp()");

    // Bot XP must never be clamped at Number.MAX_SAFE_INTEGER (9,007,199,254,740,991)
    // because the exponential level 1..50 curve reaches 1e29 XP; bot.users.xp must be double precision.
    const botXpLib = readFileSync(join(REPO_ROOT, "apps", "bot", "src", "lib", "xp.ts"), "utf8");
    const botPgRpc = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "lib", "bot-pg-rpc.ts"),
      "utf8",
    );
    const botSchema = readFileSync(
      join(REPO_ROOT, "packages", "db", "src", "bot-schema.ts"),
      "utf8",
    );
    expect(botXpLib).not.toContain("XP_MAX = Number.MAX_SAFE_INTEGER");
    expect(botPgRpc).not.toContain("COALESCE(xp, 0) + ${amount}), 9007199254740991");
    expect(botSchema).toContain('xp: doublePrecision("xp")');

    // Namek daily regen (+200 XP) must be added AFTER role/race multipliers, never multiplied by boost.total.
    const messageXp = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "events", "MessageXP.ts"),
      "utf8",
    );
    expect(messageXp).not.toContain("gain += regen.xp;");
    expect(messageXp).toMatch(/\+\s*regenBonusXp/);

    // AdSense publisher ID must stay aligned across public/ads.txt, production.env, and cloudflare.config.ts,
    // and PublicAdsScript must never deadlock Google's certified IAB TCF CMP behind the fallback consent banner.
    const adsTxt = readFileSync(join(REPO_ROOT, "apps", "site", "public", "ads.txt"), "utf8");
    const prodEnv = readFileSync(join(REPO_ROOT, "apps", "site", "production.env"), "utf8");
    const cfConfig = readFileSync(join(REPO_ROOT, "apps", "site", "cloudflare.config.ts"), "utf8");
    const publicAdsScript = readFileSync(
      join(SITE_SRC, "components", "ads", "PublicAdsScript.tsx"),
      "utf8",
    );
    const adsPubMatch = adsTxt.match(/google\.com,\s*(pub-\d+),\s*DIRECT,\s*f08c47fec0942fa0/);
    expect(adsPubMatch).not.toBeNull();
    const expectedClient = `ca-${adsPubMatch![1]}`;
    expect(prodEnv).toContain(`NEXT_PUBLIC_ADSENSE_CLIENT=${expectedClient}`);
    expect(cfConfig).toContain(`NEXT_PUBLIC_ADSENSE_CLIENT: bindings.text("${expectedClient}")`);
    expect(publicAdsScript).not.toContain("getConsent().analytics");

    // shenron-pull.service runs as root and supports either /etc/shenron/pull.env or
    // /etc/shenron/cloudflare/api-token; mandatory LoadCredential= aborts startup whenever the
    // token file is absent even if pull.env is configured.
    const pullService = readFileSync(
      join(REPO_ROOT, "infra", "systemd", "shenron-pull.service"),
      "utf8",
    );
    expect(pullService).not.toMatch(/^LoadCredential=/m);
    expect(pullService).toContain("EnvironmentFile=-/etc/shenron/pull.env");
    expect(pullService).toContain(
      "Environment=CLOUDFLARE_API_TOKEN_FILE=/etc/shenron/cloudflare/api-token",
    );

    // deploy-rust builds four native release crates on ubuntu-24.04; 30m timed out without cache.
    const deployPrd = readFileSync(
      join(REPO_ROOT, ".github", "workflows", "deploy-prd.yml"),
      "utf8",
    );
    const rustBlock = deployPrd.match(/deploy-rust:[\s\S]*?(?=\n  deploy-site:)/)?.[0] ?? "";
    const rustTimeout = Number(rustBlock.match(/timeout-minutes:\s*(\d+)/)?.[1] ?? "0");
    expect(rustTimeout).toBeGreaterThanOrEqual(60);
    expect(rustBlock).toContain("actions/cache@");

    // Bot games & PWS reliability guards: /gravite & /tour-karin must not drop uncached guilds
    // silently, /budokai must clear PNG attachments on update and expose AI fill, /pws must bind
    // @Bot("shenron"), and /arene must expose the in-Discord Arena Blitz quickplay action.
    const levelGames = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "commands", "games", "LevelGames.ts"),
      "utf8",
    );
    expect(levelGames).not.toMatch(/if\s*\(\s*!interaction\.inCachedGuild\(\)\s*\)\s*return;/);
    const budokai = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "commands", "games", "Budokai.ts"),
      "utf8",
    );
    expect(budokai).toContain("attachments: []");
    expect(budokai).toContain("tourn:fill:");
    const pws = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "commands", "wiki", "Pws.ts"),
      "utf8",
    );
    expect(pws).toContain('@Bot("shenron")');
    const arena = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "commands", "games", "Arena.ts"),
      "utf8",
    );
    expect(arena).toContain("arena:quickplay");

    // LogService must auto-discover server log channels by name + keep fallback chains,
    // personas must include GuildExpressions & GuildWebhooks for AuditLog structure events,
    // and InviteTracker must handle Vanity URLs and new-invite race conditions.
    const logService = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "services", "LogService.ts"),
      "utf8",
    );
    expect(logService).toContain("matchChannelByName");
    expect(logService).toContain("autoBindGuildChannels");
    const personas = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "lib", "personas.ts"),
      "utf8",
    );
    expect(personas).toContain("I.GuildExpressions");
    expect(personas).toContain("I.GuildWebhooks");
    const inviteTracker = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "services", "InviteTracker.ts"),
      "utf8",
    );
    expect(inviteTracker).toContain("fetchVanityData");

    // Mobile shell & aesthetic guards: no double bottom padding on FooterFrame (barre-nav.css handles
    // body padding-bottom), no 6-button single-row Discord 50035 crash in /race, no raw emojis in /ask,
    // and desktop 6-menu header compact breakpoint covers 1280px (80rem).
    const footerFrame = readFileSync(
      join(REPO_ROOT, "packages", "ui", "src", "navigation", "FooterFrame.tsx"),
      "utf8",
    );
    expect(footerFrame).not.toContain("pb-[calc(4.75rem+env(safe-area-inset-bottom))]");
    const siteCss = readFileSync(join(REPO_ROOT, "packages", "ui", "src", "site.css"), "utf8");
    expect(siteCss).toContain("max-width: 95.999rem");
    const raceCmd = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "commands", "race", "Race.ts"),
      "utf8",
    );
    expect(raceCmd).not.toContain("new ActionRowBuilder");
    expect(raceCmd).toContain("section({");
    const askPage = readFileSync(join(SITE_SRC, "app", "ask", "page.tsx"), "utf8");
    expect(askPage).not.toContain("🥋");
    expect(askPage).not.toContain("🐉");

    // Anti-cheat freeze regression guard: `anticheat.flag` must honor explicit `freeze: false`,
    // `XP_SPIKE` in LevelService must never freeze accounts, and `/admin unfreeze` + `users.listFrozen`
    // must exist alongside bulk delete transcripts, ignore filters, and daily log digest.
    expect(botPgRpc).toContain("d.freeze === false");
    expect(botPgRpc).toContain('case "users.listFrozen"');
    expect(botPgRpc).toContain('case "users.setFrozen"');
    const levelSvc = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "services", "LevelService.ts"),
      "utf8",
    );
    expect(levelSvc).toContain("freeze: false");
    const msgLog = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "events", "MessageLog.ts"),
      "utf8",
    );
    expect(msgLog).toContain("buildBulkDeleteTranscript");
    expect(logService).toContain("maybeSendDailyDigest");
    expect(logService).toContain("isIgnored");
    expect(logService).toContain("buildLogContainerV2");
    expect(logService).toContain("CATEGORY_VISUALS");
    expect(logService).toContain("MessageFlags.IsComponentsV2");
    expect(logService).toContain("enrichMentionsWithWrittenNames");
    expect(logService).toContain("Voir profil DBFR");
    expect(levelSvc).toContain('"levelRole"');
    const nameHistSvc = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "services", "NameHistoryService.ts"),
      "utf8",
    );
    expect(nameHistSvc).toContain("buildNameHistoryV2");
    expect(nameHistSvc).toContain("formatWrittenIdentity");
    const bioRole = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "events", "BioRole.ts"),
      "utf8",
    );
    expect(bioRole).toContain("935209498862317698");
    expect(bioRole).toContain("hasServerInviteInText");
    const autoMod = readFileSync(
      join(REPO_ROOT, "apps", "bot", "src", "events", "AutoModShield.ts"),
      "utf8",
    );
    expect(autoMod).toContain("detectExternalInvite");
    expect(autoMod).toContain("computeJoinRiskScore");
    expect(autoMod).toContain("automod:undo:");
    // Rust bot_rpc save_guild_settings must write bigint epoch ms (never timestamp `now()`),
    // and Hyperdrive admin reads must bypass stale read cache with `clock_timestamp()`.
    const botRpcRs = readFileSync(
      join(REPO_ROOT, "crates", "shenron-api", "src", "bot_rpc.rs"),
      "utf8",
    );
    expect(botRpcRs).not.toContain("VALUES ($1, $2, now())");
    expect(botRpcRs).toContain("timestamp_millis()");
    const frozenRoute = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "anticheat", "frozen", "route.ts"),
      "utf8",
    );
    expect(frozenRoute).toContain("clock_timestamp()");

    // Quiz bank anti-slop guard: forbid exact episode-title-to-number guessing, interview-participant
    // metadata prompts, DBFR library volume counts, broken scraped headers, and DB Legends attribute drills.
    const quizCoreSrc = readFileSync(join(SITE_SRC, "lib", "knowledge-quiz-bank.ts"), "utf8");
    const quizExtSrc = readFileSync(
      join(SITE_SRC, "lib", "knowledge-quiz-bank-extended.json"),
      "utf8",
    );
    const quizAllSrc = `${quizCoreSrc}\n${quizExtSrc}`;
    for (const badPattern of [
      "Quel numéro porte l'épisode",
      "Quel intervenant officiel participe",
      "bibliothèque Dragon Ball FR",
      "lignée évolutive",
      "Super-compétences",
      "Compétence ultime",
      "arc cellulaire",
      "quel est l'attribut élémentaire de",
    ]) {
      expect(quizAllSrc).not.toContain(badPattern);
    }

    // Hyperdrive 60s read-cache guard for quiz: every SQL SELECT in knowledge-quiz-db.ts must
    // include `clock_timestamp()` so rapid question-to-question writes never read a stale
    // `pendingQuestion` and falsely penalize answered questions as abandoned; and quiz entrypoints
    // must never fire concurrent Hyperdrive queries via `Promise.all`.
    const quizDbSrc = readFileSync(join(SITE_SRC, "lib", "knowledge-quiz-db.ts"), "utf8");
    const quizSelectBlocks = [...quizDbSrc.matchAll(/sql`([\s\S]*?)`/g)]
      .map((m) => m[1]!)
      .filter((q) => /\bSELECT\b/i.test(q));
    expect(quizSelectBlocks.length).toBeGreaterThanOrEqual(10);
    for (const block of quizSelectBlocks) {
      expect(block).toContain("clock_timestamp()");
    }
    expect(quizDbSrc).not.toContain("Promise.all(");
    const quizRouteSrc = readFileSync(join(SITE_SRC, "app", "api", "quiz", "route.ts"), "utf8");
    expect(quizRouteSrc).not.toContain("Promise.all(");
    const quizPageSrc = readFileSync(join(SITE_SRC, "app", "quiz", "page.tsx"), "utf8");
    expect(quizPageSrc).not.toContain("Promise.all(");

    // CDN media & manga/databook asset delivery guards:
    // (1) `proxy.ts` must never trap static media files under `/assets/*.*` behind admin-only `/assets`;
    // (2) `infra/cloudflare.json` must declare the CDN hostname and all wiki/manga/dragonballcn asset routes;
    // (3) `/api/manga/chapter/[id]/pages/[n]` must never mutate `Response.redirect()` immutable headers.
    const proxySrc = readFileSync(join(SITE_SRC, "proxy.ts"), "utf8");
    expect(proxySrc).toContain(
      'if (clean.startsWith("/assets/") && /\\.[a-z0-9]{2,5}$/i.test(clean)) return false;',
    );
    const cfManifest = JSON.parse(
      readFileSync(join(REPO_ROOT, "infra", "cloudflare.json"), "utf8"),
    );
    const cdnRoutes: string[] = cfManifest.cloudflare?.workers?.cdn?.routes ?? [];
    for (const requiredRoute of [
      "cdn.dragonballfr.com/*",
      "dragonballfr.com/assets/wiki/*",
      "dragonballfr.com/assets/dragonballcn/*",
      "dragonballfr.com/assets/manga/*",
    ]) {
      expect(cdnRoutes).toContain(requiredRoute);
    }
    const mangaPageApiSrc = readFileSync(
      join(SITE_SRC, "app", "api", "manga", "chapter", "[id]", "pages", "[n]", "route.ts"),
      "utf8",
    );
    expect(mangaPageApiSrc).not.toContain("Response.redirect(");

    // Site audit guards (title hijack, CSS %23n 404, 1280px nav wrap, right-FAB consent overlap,
    // FR/EN SSR locale drift, GIF R2 direct lookup, admin-only TV gallery tab, Rust account routes).
    const siteFooterSrc = readFileSync(join(SITE_SRC, "components", "SiteFooter.tsx"), "utf8");
    expect(siteFooterSrc).toMatch(/<DragonBall\b[^>]*decorative/);

    const uiSiteCss = readFileSync(join(REPO_ROOT, "packages", "ui", "src", "site.css"), "utf8");
    expect(uiSiteCss).not.toContain("filter='url(%23n)'");
    expect(uiSiteCss).toContain("not([data-fab-right])");
    expect(uiSiteCss).toContain("@media (min-width: 64rem) and (max-width: 95.999rem)");
    const pwaWorkerSrc = readFileSync(join(SITE_SRC, "lib", "pwa-worker.ts"), "utf8");
    expect(pwaWorkerSrc).toContain("sec-purpose");
    expect(pwaWorkerSrc).toContain("self.skipWaiting()");
    const chunkGuardSrc = readFileSync(
      join(SITE_SRC, "components", "ChunkReloadGuard.tsx"),
      "utf8",
    );
    expect(chunkGuardSrc).toContain("/_next/static/");
    expect(chunkGuardSrc).toContain('window.addEventListener("error", onError, true)');
    const rankingsHydrationSrc = readFileSync(
      join(SITE_SRC, "components", "ratings", "RankingsHubClient.tsx"),
      "utf8",
    );
    expect(rankingsHydrationSrc).toContain("useFormatter");
    expect(rankingsHydrationSrc).not.toContain(".toLocaleString()");

    const i18nRequestSrc = readFileSync(join(SITE_SRC, "i18n", "request.ts"), "utf8");
    expect(i18nRequestSrc).not.toContain("accept-language");
    const wikiCatNavSrc = readFileSync(
      join(SITE_SRC, "components", "wiki", "WikiCategoryNav.tsx"),
      "utf8",
    );
    expect(wikiCatNavSrc).not.toContain("getTranslations");

    const gifCatalogSrc = readFileSync(join(SITE_SRC, "lib", "gif-catalog.ts"), "utf8");
    expect(gifCatalogSrc).toContain("cloudflare:workers");

    const tvSubNavSrc = readFileSync(join(SITE_SRC, "components", "tv", "TvSubNav.tsx"), "utf8");
    expect(tvSubNavSrc).toContain("me?.isAdmin");

    const rustApiLibSrc = readFileSync(
      join(REPO_ROOT, "crates", "shenron-api", "src", "lib.rs"),
      "utf8",
    );
    expect(rustApiLibSrc).toContain('"/api/v1/account/favorites"');
    expect(rustApiLibSrc).toContain('"/api/v1/account/watch-progress"');
    expect(rustApiLibSrc).toContain('"/api/v1/account/watch-progress/remove"');

    for (const rel of [
      "app/quiz/page.tsx",
      "app/legends/page.tsx",
      "app/dokkan/page.tsx",
      "app/community/page.tsx",
      "app/pws/page.tsx",
    ]) {
      const pageSrc = readFileSync(join(SITE_SRC, rel), "utf8");
      expect(pageSrc).not.toMatch(
        /title:\s*"[^"]*(?:\|\s*DBFR|\|\s*Dragon Ball FR|—\s*Dragon Ball FR)"/,
      );
    }

    // DatabookReader height/virtualizer & deep-link `?page=` guards:
    // (1) `globals.css` must scan `packages/ui/src/reader` and `packages/ui/src/m3/reader` for Tailwind v4;
    // (2) `m3/reader/styles.css` must enforce `.m3-reader-container` height/overflow without raw `@source`;
    // (3) `DatabookReader` must forward `initialPage` and attach `.m3-reader-viewport`.
    const globalsCss = readFileSync(join(SITE_SRC, "app", "globals.css"), "utf8");
    expect(globalsCss).toContain('@source "../../../../packages/ui/src/reader";');
    expect(globalsCss).toContain('@source "../../../../packages/ui/src/m3/reader";');
    const globalsCssNoComments = globalsCss.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(globalsCssNoComments.lastIndexOf("@import ")).toBeLessThan(
      globalsCssNoComments.indexOf("@source "),
    );
    const readerStylesCss = readFileSync(
      join(REPO_ROOT, "packages", "ui", "src", "m3", "reader", "styles.css"),
      "utf8",
    );
    expect(readerStylesCss).not.toContain("@source");
    expect(readerStylesCss).toContain(".m3-reader-container");
    expect(readerStylesCss).toContain("height: 84svh;");
    expect(readerStylesCss).toContain("min-height: 460px;");
    const siteReaderWrapper = readFileSync(
      join(SITE_SRC, "components", "databooks", "DatabookReader.tsx"),
      "utf8",
    );
    expect(siteReaderWrapper).toContain("initialPage={initialPage}");
    const uiDatabookReader = readFileSync(
      join(REPO_ROOT, "packages", "ui", "src", "reader", "DatabookReader.tsx"),
      "utf8",
    );
    expect(uiDatabookReader).toContain("initialPage?: number");
    expect(uiDatabookReader).toContain("m3-reader-viewport");

    // External reference ratings (IMDb) guards:
    // (1) community votes always take exclusive precedence over IMDb fallbacks;
    // (2) fallback entries always keep `count: 0` (never fabricated community votes);
    // (3) RankingsHubClient interpolates `{ limit: COMMUNITY_TOP_LIMIT }` in board titles.
    const communityTopsDataSrc = readFileSync(
      join(SITE_SRC, "lib", "community-tops-data.ts"),
      "utf8",
    );
    expect(communityTopsDataSrc).toContain("if (merged.has(targetId)) continue;");
    expect(communityTopsDataSrc).toContain("count: 0,");
    const ratingsLibSrc = readFileSync(join(SITE_SRC, "lib", "ratings.ts"), "utf8");
    expect(ratingsLibSrc).toContain(
      "summary.count === 0 ? getExternalReferenceRating(targetType, targetId) : null",
    );
    const rankingsHubSrc = readFileSync(
      join(SITE_SRC, "components", "ratings", "RankingsHubClient.tsx"),
      "utf8",
    );
    expect(rankingsHubSrc).toContain(
      "tb(`${activeBoard.def.id}.title`, { limit: COMMUNITY_TOP_LIMIT })",
    );
    expect(rankingsHubSrc).toContain("/api/rankings/works?board=");
    expect(rankingsHubSrc).toContain("`${entry.subtitle.kind}:${entry.id}`");
    expect(rankingsHubSrc).toContain("communitySectionTitle");
    expect(rankingsHubSrc).toContain("imdbSectionTitle");

    // Unified /10 half-star rating scale + lossless legacy 1..5 normalization guards:
    const ratingsRulesSrc = readFileSync(join(SITE_SRC, "lib", "ratings-rules.ts"), "utf8");
    expect(ratingsRulesSrc).toContain("RATING_SCORE_MAX = 10");
    expect(ratingsRulesSrc).toContain("normalizeStoredScore");
    expect(ratingsLibSrc).toContain("NORMALIZED_SCORE_SQL");
    const starsSrc = readFileSync(
      join(REPO_ROOT, "packages", "ui", "src", "public", "Stars.tsx"),
      "utf8",
    );
    expect(starsSrc).toContain("halfScore = n * 2 - 1");
    expect(starsSrc).toContain("scoreOutOfTen");

    // Databook edge AVIF/WebP resizing, lightweight neighbor/related query & enhanced reader guards:
    const wikiAssetsRoute = readFileSync(
      join(SITE_SRC, "app", "api", "wiki-assets", "[...path]", "route.ts"),
      "utf8",
    );
    expect(wikiAssetsRoute).toContain("ALLOWED_WIDTHS");
    expect(wikiAssetsRoute).toContain("edgeCache");
    expect(wikiAssetsRoute).toContain('"image/webp"');
    expect(wikiAssetsRoute).toContain('"image/avif"');
    expect(wikiAssetsRoute).toContain('headers.set("Vary", "Accept")');
    const nextConfigSrc = readFileSync(join(SITE_SRC, "..", "next.config.ts"), "utf8");
    expect(nextConfigSrc).toContain('source: "/api/wiki-assets/:path*"');
    const databooksIndexSrc = readFileSync(
      join(SITE_SRC, "app", "wiki", "databooks", "(index)", "page.tsx"),
      "utf8",
    );
    expect(databooksIndexSrc).toContain("databookVariantUrl");
    expect(databooksIndexSrc).not.toContain("EditorialTabs");
    const databookDetailSrc = readFileSync(
      join(SITE_SRC, "app", "wiki", "databooks", "[id]", "page.tsx"),
      "utf8",
    );
    expect(databookDetailSrc).toContain("databookNeighbors");
    expect(databookDetailSrc).not.toContain("databookSummaries");
    expect(databookDetailSrc).toContain("databookVariantUrl");
    expect(databookDetailSrc).toContain("sameCollectionTitle");
    expect(siteReaderWrapper).toContain("databookVariantUrl");
    expect(siteReaderWrapper).toContain("onToggleHdMode");
    expect(uiDatabookReader).toContain("contactSheetOpen");
    expect(uiDatabookReader).toContain("wideMode");
    expect(uiDatabookReader).toContain("progressPct");

    // Double-encoded legacy JSONB string `pages` must be unwrapped in read-only SQL
    // so Daizenshuu 1-7 and all legacy databooks never report `pageCount: 0`.
    const dbUniverseSrc = readFileSync(join(SITE_SRC, "lib", "db-universe.ts"), "utf8");
    expect(dbUniverseSrc).toContain("jsonb_typeof(${botDatabooks.pages}) = 'string'");
    const databooksTranscriptionSrc = readFileSync(
      join(SITE_SRC, "lib", "databooks-transcription.ts"),
      "utf8",
    );
    expect(databooksTranscriptionSrc).toContain("jsonb_typeof(d.pages) = 'string'");
    const databookGridSrc = readFileSync(
      join(SITE_SRC, "components", "databooks", "DatabookGrid.tsx"),
      "utf8",
    );
    expect(databookGridSrc).toContain("DaizenshuuDragonFresco");
    expect(databookGridSrc).toContain("extractChozenshuVolumeNumber");

    // Card catalog guards:
    // (1) horizontal card scans auto-rotate 90deg into portrait frames (`isLandscapeDimensions`)
    //     and fill their slot edge-to-edge (`object-cover`, never `object-fill`);
    // (2) sets sort chronologically via `compareCardSetsChronologically` and `setEraRank`.
    const cardCatalogSrc = readFileSync(join(SITE_SRC, "lib", "card-catalog.ts"), "utf8");
    expect(cardCatalogSrc).toContain("compareCardSetsChronologically");
    expect(cardCatalogSrc).toContain("setEraRank");
    // Hyperdrive + Workers stability: never run Promise.all of concurrent SQL queries in card-catalog.ts,
    // cache static facets, and disable RSC prefetch storms on catalog <Link> lists.
    expect(cardCatalogSrc).not.toContain("Promise.all(");
    expect(cardCatalogSrc).toContain("getCardCatalogFacets");
    expect(cardCatalogSrc).toContain("skipFacets");
    const cardSearchBarSrc = readFileSync(
      join(SITE_SRC, "components", "wiki", "CardCatalogSearchBar.tsx"),
      "utf8",
    );
    const cardPageSrc = readFileSync(join(SITE_SRC, "app", "wiki", "cards", "page.tsx"), "utf8");
    expect(cardSearchBarSrc).toContain("prefetch={false}");
    expect(cardPageSrc).toContain("prefetch={false}");
    const cardGridSrc = readFileSync(
      join(SITE_SRC, "components", "wiki", "CardCatalogGridClient.tsx"),
      "utf8",
    );
    const cardDetailSrc = readFileSync(
      join(SITE_SRC, "components", "wiki", "CardDetailShowcase.tsx"),
      "utf8",
    );
    const cardCssSrc = readFileSync(
      join(SITE_SRC, "components", "wiki", "card-catalog.css"),
      "utf8",
    );
    expect(cardGridSrc).toContain("isLandscapeDimensions(");
    expect(cardGridSrc).toContain("object-cover");
    expect(cardGridSrc).not.toContain("object-fill");
    expect(cardDetailSrc).toContain("isLandscapeDimensions(");
    expect(cardDetailSrc).toContain("object-cover");
    expect(cardDetailSrc).not.toContain("object-fill");
    expect(cardCssSrc).toContain("object-fit: cover");
    expect(cardCssSrc).toContain("#contenu img.dbfr-card-img-rotated");
    expect(cardGridSrc).not.toContain("chapterSets.slice(0, 14)");
    // (3) /api/admin/cards R2 mirror must never advertise `image/avif` in Accept, since
    // sniffAdminImage() validates PNG/JPEG/GIF/WebP only and CDNs like Akamai auto-transcode to AVIF.
    const adminCardsRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "cards", "route.ts"),
      "utf8",
    );
    expect(adminCardsRouteSrc).toContain('Accept: "image/webp,image/png,image/jpeg,*/*;q=0.8"');
    expect(adminCardsRouteSrc).not.toContain('Accept: "image/avif');
    expect(adminCardsRouteSrc).toContain('z.literal("createCard")');
    expect(adminCardsRouteSrc).toContain("normalizeCardAssetUrl(");
    expect(adminCardsRouteSrc).toContain("DEFAULT_CARD_IMAGE_RIGHTS");
    expect(adminCardsRouteSrc).not.toContain("Promise.all(");
    const cardSlugPageSrc = readFileSync(
      join(SITE_SRC, "app", "wiki", "cards", "[slug]", "page.tsx"),
      "utf8",
    );
    expect(cardSlugPageSrc).toContain("CardDetailTranscriptionSection");
    expect(cardSlugPageSrc).toContain("CardDetailAdminEditor");

    // Workers rate-limit + apex /movies redirect + DragonBall component prop guards:
    // (1) memory-rate-limit must fall back to bounded in-isolate memory when Cloudflare Workers
    //     reports RedisClient unavailable, instead of returning 429 on every public write/telemetry route;
    // (2) apex /movies must redirect cleanly to tv.dragonballfr.com/movies;
    // (3) DragonBall takes `stars` and `size` (never `etoiles` / `taille`).
    const rateLimitSrc = readFileSync(join(SITE_SRC, "lib", "memory-rate-limit.ts"), "utf8");
    expect(rateLimitSrc).toContain("consumeInMemory");
    expect(rateLimitSrc).toContain("isWorkersNoRedisError");
    expect(proxySrc).toContain('pathname === "/movies"');
    for (const rel of [
      "app/wiki/databooks/[id]/page.tsx",
      "components/databooks/DaizenshuuDragonFresco.tsx",
      "components/databooks/DatabookGrid.tsx",
      "components/manga/MangaVolumeGrid.tsx",
    ]) {
      const src = readFileSync(join(SITE_SRC, rel), "utf8");
      expect(src).not.toMatch(/<DragonBall\b[^>]*\b(?:etoiles|taille)=/);
    }

    // Card Warriors Web Audio synth must always guard oscillator/filter AudioParam calls
    // so browsers with restricted or partially stubbed AudioContext never crash React effects.
    const cwAudioSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "audio.ts"), "utf8");
    expect(cwAudioSrc).toContain("catch {");
    expect(cwAudioSrc).toContain("exponentialRampToValueAtTime?.(");

    // Card Warriors custom profile cards must use `/api/profile-card/<discordId>` (served by the site Worker),
    // never `/api/public/profile/` which bypasses the site Worker toward the Rust API on n3 (HTTP 404).
    const cwClientSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CardWarriorsClient.tsx"),
      "utf8",
    );
    const cwArenaSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwBattleArena.tsx"),
      "utf8",
    );
    const cwCatalogSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "catalog.ts"), "utf8");
    expect(cwClientSrc).not.toContain("/api/public/profile/");
    expect(cwArenaSrc).not.toContain("/api/public/profile/");
    expect(cwCatalogSrc).toContain("/api/profile-card/");

    // Cloudflare Workers production auth guard: `cloudflare.config.ts` must bind NODE_ENV=production
    // so Better Auth emits `__Secure-` cookies and disables Drizzle debug query logging (plaintext tokens),
    // and Discord sign-in flows must pass clean `/signin` errorCallbackURL so real error codes are not shadowed.
    const cfSiteConfigSrc = readFileSync(join(SITE_SRC, "..", "cloudflare.config.ts"), "utf8");
    const signInFormSrc = readFileSync(join(SITE_SRC, "app", "signin", "SignInForm.tsx"), "utf8");
    const signInDiscordSrc = readFileSync(
      join(SITE_SRC, "components", "SignInDiscord.tsx"),
      "utf8",
    );
    expect(cfSiteConfigSrc).toContain('NODE_ENV: bindings.text("production")');
    expect(signInFormSrc).not.toContain('errorCallbackURL: "/signin?error=oauth_failed"');
    expect(signInDiscordSrc).not.toContain('errorCallbackURL: "/signin?error=oauth_failed"');

    // Leaderboard zeni/month + BOT_DEV_ID exclusion guard: both site DB query and Rust
    // /api/public/leaderboard must select/sort by `zeni` when requested, exclude `BOT_DEV_ID`
    // (281114294152724491), and `bot_rpc.rs` must bind f64 for `bot.users.xp` (double precision).
    const shenronLibSrc = readFileSync(join(SITE_SRC, "lib", "shenron.ts"), "utf8");
    expect(shenronLibSrc).toContain("COALESCE(u.zeni, 0) DESC");
    expect(shenronLibSrc).toContain("COALESCE(u.zeni, 0)::bigint AS zeni");
    expect(shenronLibSrc).toContain("281114294152724491");
    expect(shenronLibSrc).toContain("u.id <> ${LEADERBOARD_BOT_DEV_ID}");
    const rustV1Src = readFileSync(
      join(REPO_ROOT, "crates", "shenron-api", "src", "v1.rs"),
      "utf8",
    );
    expect(rustV1Src).toContain("'zeni', coalesce(u.zeni, 0)");
    expect(rustV1Src).toContain("v1:public:leaderboard:{metric}:{period}:{limit}");
    expect(rustV1Src).toContain("u.id <> $2");
    const rustBotRpcSrc = readFileSync(
      join(REPO_ROOT, "crates", "shenron-api", "src", "bot_rpc.rs"),
      "utf8",
    );
    expect(rustBotRpcSrc).toContain("&amount_f64");
    expect(rustBotRpcSrc).toContain("WHERE id <> $2");

    // Card Warriors v9 guards: card holders are Market-only (the Collection card window stays compact),
    // Suprematique cards get a dedicated showcase, and every member is guaranteed a playable starter.
    const cwCollectionSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwCollectionDeckView.tsx"),
      "utf8",
    );
    const cwMarketSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwMarketTradesView.tsx"),
      "utf8",
    );
    const cwDbCoreSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "db-core.ts"), "utf8");
    expect(cwCollectionSrc).not.toContain("ownersSectionTitle");
    expect(cwCollectionSrc).not.toContain("ownersData");
    expect(cwCollectionSrc).toContain("supremeVitrineTitle");
    expect(cwMarketSrc).toContain("CwCardOwnersModal");
    expect(cwMarketSrc).toContain('<option value="5">');
    expect(cwDbCoreSrc).toContain("applyStarterSafetyNet");
    expect(cwClientSrc).toContain("CwHowToPlayModal");
    expect(cwClientSrc).toContain("CwFirstStepsPanel");
    expect(cwArenaSrc).toContain("tutStepPickTarget");

    // Card Warriors v10 guards: PvP hidden-state redaction, server-authoritative AFK timer,
    // required expectedActionSeq, signed solo tokens, collector numbers, ability pills,
    // visual condition builder, and English DragonBall props inside the gacha shop.
    const cwDbPvpSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "db-pvp.ts"), "utf8");
    const cwRoomRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "rooms", "[code]", "route.ts"),
      "utf8",
    );
    const cwSoloRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "solo", "route.ts"),
      "utf8",
    );
    const cwCardVisualSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwCardVisual.tsx"),
      "utf8",
    );
    const cwShopSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwBoosterShopView.tsx"),
      "utf8",
    );
    const cwAdminStudioSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CardWarriorsAdminStudio.tsx"),
      "utf8",
    );
    expect(cwDbPvpSrc).toContain("redactBattleForViewer(");
    expect(cwDbPvpSrc).toContain("resolveExpiredTurn(");
    expect(cwDbPvpSrc).toContain("syncCustomCardsIntoCatalog()");
    expect(cwRoomRouteSrc).toContain("missing_action_seq");
    expect(cwSoloRouteSrc).toContain("verifySoloToken(");
    expect(cwSoloRouteSrc).toContain("claimSoloMatchNonce(");
    expect(cwCardVisualSrc).toContain("cardNumberInfo");
    expect(cwArenaSrc).toContain("CwAbilityPill");
    expect(cwAdminStudioSrc).toContain("CwConditionBuilder");
    expect(cwShopSrc).not.toMatch(/<DragonBall\b[^>]*\b(?:etoiles|taille)=/);

    // Card Warriors v11 guards: admin-only cheat route strictly checks roleAdmin,
    // dashboard card editor never uses HTML5 type="url" (blocks relative custom-art paths),
    // promo code & custom card updates use flat UPDATEs (no untyped COALESCE/CASE params),
    // and leaderboard strictly counts player-vs-player pvp_wins / pvp_losses.
    const cwDbExtrasSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "db-extras.ts"),
      "utf8",
    );
    expect(cwRoomRouteSrc).toContain('case "cheat":');
    expect(cwRoomRouteSrc).toContain("session?.user?.roleAdmin !== true");
    expect(cwAdminStudioSrc).not.toContain('type="url"');
    expect(cwDbExtrasSrc).not.toContain("COALESCE(${normalizedCode}");
    expect(cwDbExtrasSrc).not.toContain("COALESCE(${typeof input.active");
    expect(cwDbCoreSrc).toContain(
      "SELECT user_id, username, avatar, rank_points, pvp_wins, pvp_losses",
    );
    expect(cwDbPvpSrc).toContain("pvp_wins = pvp_wins + 1");
    expect(cwDbPvpSrc).toContain("pvp_losses = pvp_losses + 1");

    // Card Warriors v12 guards: graveyard recovery events exclude self (prevents #3073 infinite
    // AI loop + looping SFX), interactive tutorial pointers exist, rarity save casts integers
    // explicitly without CASE WHEN, and Ranked/Casual matchmaking queue is auth-gated.
    const cwEngineSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "engine.ts"), "utf8");
    const cwMmRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "matchmaking", "route.ts"),
      "utf8",
    );
    const cwDbSchemaSrc = readFileSync(
      join(REPO_ROOT, "packages", "db", "src", "schema.ts"),
      "utf8",
    );
    expect(cwEngineSrc).toContain("p.graveyard[p.graveyard.length - 1] === card.id");
    expect(cwArenaSrc).toContain("cw-tut-pointer");
    expect(cwDbExtrasSrc).toContain("::integer");
    expect(cwMmRouteSrc).toContain("status: 401");
    expect(cwMmRouteSrc).toContain("joinMatchmakingQueue");
    expect(cwDbSchemaSrc).toContain("card_warriors_matchmaking_queue");
    expect(cwDbPvpSrc).toContain("autoLaunchExpiredPrep(");

    // Card Warriors v13 guards: atomic daily mission claim lock (prevents double-claim exploit),
    // all core missing Event effect cases implemented, guaranteed-win tutorial AI difficulty,
    // custom PvP room rules enforced server-side, winding Saga path & mobile zero-scroll board.
    expect(cwDbExtrasSrc).toContain("const claimKey = `daily:${today}:${missionId}`;");
    expect(cwDbExtrasSrc).toContain("ON CONFLICT (code_id, user_id) DO NOTHING");
    expect(cwEngineSrc).toContain('case "Return Card To Deck":');
    expect(cwEngineSrc).toContain('case "Sacrifice Character":');
    expect(cwEngineSrc).toContain('case "Summon From Deck":');
    expect(cwEngineSrc).toContain('if (difficulty === "tutorial")');
    expect(cwEngineSrc).toContain("events_banned_in_room");
    expect(cwEngineSrc).toContain("sp_banned_in_room");
    expect(cwClientSrc).toContain("CwCampaignMap");
    expect(cwArenaSrc).toContain("cw-board-mobile-fit");

    // Card Warriors v14 guards: continuous matchmaking (900s server TTL + persistent client intent),
    // fixed-only market buy guard (cannot steal active auctions), balanced deck perks validated
    // server-side, public player profile route, and admin-only player grant/deduct API (`403`).
    const cwPvpLobbySrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwPvpLobbyAndMatch.tsx"),
      "utf8",
    );
    const cwAdminPlayersRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "card-warriors", "players", "route.ts"),
      "utf8",
    );
    const cwPublicPlayerRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "player", "[userId]", "route.ts"),
      "utf8",
    );
    expect(cwDbPvpSrc).toContain("const MM_QUEUE_ACTIVE_SECONDS = 900;");
    expect(cwPvpLobbySrc).toContain("cw-mm-queue-v1");
    expect(cwPvpLobbySrc).toContain("CwPlayerProfileModal");
    expect(cwDbCoreSrc).toContain("COALESCE(listing_type, 'fixed') = 'fixed'");
    expect(cwDbCoreSrc).toContain("sanitizeDeckPerkSelection(");
    expect(cwAdminPlayersRouteSrc).toContain("session?.user?.roleAdmin !== true");
    expect(cwAdminPlayersRouteSrc).toContain("status: 403");
    expect(cwPublicPlayerRouteSrc).toContain("getPublicPlayerProfile");
    expect(cwAdminStudioSrc).toContain("CwAdminPlayersTab");

    // Card Warriors v15 guards: exact French dictionary for every official card effect/requirement
    // (zero franglais leftovers) and accurate dual ATK/HP, Energy Limit +2, and Guard-only KO engine logic.
    const cwTranslateSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "translate-fr.ts"),
      "utf8",
    );
    expect(cwTranslateSrc).toContain("EFFECTS_EXACT_FR");
    expect(cwTranslateSrc).toContain("REQUIREMENTS_EXACT_FR");
    expect(cwEngineSrc).toContain('descLower.includes("with guard")');
    expect(cwEngineSrc).toContain("equal to your energy limit");
    expect(cwEngineSrc).toContain("consumes all yellow symbols");

    // Card Warriors v16 guards: 100-level horizontal zig-zag biome map, dynamic arena themes,
    // immediate next-level access on victory, all 50 unique achievement perks, and official
    // Profile Card level/XP scaling via @aphrody/shenron-config/xp.
    const cwMapSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwCampaignMap.tsx"),
      "utf8",
    );
    const cwCampaignSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "campaign.ts"),
      "utf8",
    );
    expect(cwCampaignSrc).toContain("{ length: 100 }");
    expect(cwCampaignSrc).toContain("computeProfileLevelLeaderHpBonus");
    expect(cwMapSrc).toContain("cw-hmap-viewport");
    expect(cwMapSrc).toContain("cw-map-zone-");
    expect(cwArenaSrc).toContain("data-arena-theme={arenaTheme}");
    expect(cwArenaSrc).toContain("onNextLevel");
    expect(cwClientSrc).toContain("localClearedLevel");
    expect(cwClientSrc).toContain("p0LevelHpBonus");
    expect(cwDbCoreSrc).toContain("calculateLevelForXP");
    expect(cwDbCoreSrc).toContain("awardMemberSiteXp");
    expect(cwDbPvpSrc).toContain("awardMemberSiteXp");

    // Card Warriors v17 guards: admins are fully exempt from anti-ragequit cooldowns/penalties
    // (including async opponent-triggered disconnect/timeout resolution), matchmaking & PvP room
    // SELECTs bypass Hyperdrive's 60s SELECT cache with clock_timestamp(), ON CONFLICT never wipes
    // matched_room_code back to NULL, active matchmade rooms recover automatically, and launchPvpMatch
    // atomically claims waiting rooms so simultaneous ready/auto-launch never double-debits escrow.
    expect(cwDbCoreSrc).toContain("export async function isUserIdAdmin(");
    expect(cwDbCoreSrc).toContain('FROM public."User"');
    expect(cwDbPvpSrc).toContain("const isRagequit = params.isRagequit && !loserIsAdmin;");
    expect(cwDbPvpSrc).toContain("WHEN ${loserIsAdmin} THEN NULL");
    expect(cwDbPvpSrc).toContain("findRecentActiveMatchmadeRoom");
    expect(cwDbPvpSrc).toContain(
      "WHERE public.card_warriors_matchmaking_queue.matched_room_code IS NULL",
    );
    expect(cwDbPvpSrc).toContain("WHERE code = ${room.code} AND status = 'waiting'");
    expect(cwDbPvpSrc).toContain(
      "SELECT mode, deck_id, joined_at, matched_room_code, clock_timestamp() AS _fresh",
    );
    expect(cwDbPvpSrc).toContain("SELECT *, clock_timestamp() AS _fresh");
    expect(cwPvpLobbySrc).toContain("mmInFlightRef");
    expect(cwPvpLobbySrc).toContain("enterMatchedRoom");
    expect(cwPvpLobbySrc).toContain("!isAdmin && pvpCooldownUntil");

    // Card Warriors v18 guards: single-target ally buffs let players pick exact allies via
    // targetSide: "ally" + Event drag-drop onto friendly units + double-click casting, and
    // "Always" effects run continuously via recomputeBoardAuras / appear / damage triggers
    // instead of firing once on deployment.
    expect(cwEngineSrc).toContain("function recomputeBoardAuras(");
    expect(cwEngineSrc).toContain("function fireOnAllyAppearTriggers(");
    expect(cwEngineSrc).toContain("function fireOnUnitDamagedTriggers(");
    expect(cwEngineSrc).toContain('targetSide: "ally"');
    expect(cwArenaSrc).toContain("handleDropOnPlayerUnit");
    expect(cwArenaSrc).toContain("cw-target-mandatory-ally");
    expect(cwArenaSrc).toContain("onDoubleClick");

    // Card Warriors v19 guards: GPU-composited combat/UI animations with reduced-motion
    // parity, phone 60fps throttling, horizontal hub nav strip, and mobile quick-inspect
    // bottom sheet so players on narrow screens can read full card stats/effects mid-duel.
    const cwCssSrc = readFileSync(
      join(SITE_SRC, "app", "card-warriors", "card-warriors.css"),
      "utf8",
    );
    const cwPvpCssSrc = readFileSync(
      join(SITE_SRC, "app", "card-warriors", "card-warriors-pvp.css"),
      "utf8",
    );
    const cwBoosterModalSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwBoosterOpeningModal.tsx"),
      "utf8",
    );
    expect(cwCssSrc).toContain("cwHorizonDrift");
    expect(cwCssSrc).toContain("cwVictoryRaysSpin");
    expect(cwCssSrc).toContain("cwModalPop");
    expect(cwCssSrc).toContain("cwSpReadyHalo");
    expect(cwCssSrc).toContain("cwSlashStreak");
    expect(cwCssSrc).toContain("prefers-reduced-motion");
    expect(cwPvpCssSrc).toContain("cw-mobile-inspect-sheet");
    expect(cwPvpCssSrc).toContain("cw-hand-scroll-track");
    expect(cwPvpCssSrc).toContain("cw-hub-nav-grid");
    expect(cwArenaSrc).toContain("mobileInspectOpen");
    expect(cwArenaSrc).toContain("cw-mobile-inspect-sheet");
    expect(cwArenaSrc).toContain("cw-victory-rays");
    expect(cwArenaSrc).toContain("cw-sp-ready-halo");
    expect(cwArenaSrc).toContain("cw-hand-scroll-track");
    expect(cwArenaSrc).toContain("cw-slash-streak");
    expect(cwBoosterModalSrc).toContain("cw-reveal-pop-rare");
    expect(cwClientSrc).toContain("cw-hub-nav-grid");

    // Card Warriors v20 guards: Event center-screen spotlight with effect text/VFX, free-zone
    // Event casting (no field slot required), persistent first-seen card discovery showcase,
    // and hardened campaign level persistence (never clamped to 8, backed by campaign_clears ledger).
    const cwSeenRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "seen", "route.ts"),
      "utf8",
    );
    expect(cwSoloRouteSrc).toContain("AI_CAMPAIGN_LEVELS.length");
    expect(cwSoloRouteSrc).not.toContain("Math.min(8,");
    expect(cwSoloRouteSrc).toContain("skipRewards");
    expect(cwDbCoreSrc).toContain("card_warriors_campaign_clears");
    expect(cwDbCoreSrc).toContain("seen_card_ids");
    expect(cwDbCoreSrc).toContain("export async function markMemberCardsSeen(");
    expect(cwDbPvpSrc).toContain("INSERT INTO public.card_warriors_campaign_clears");
    expect(cwSeenRouteSrc).toContain("markMemberCardsSeen");
    expect(cwArenaSrc).toContain("cw-event-spotlight-overlay");
    expect(cwArenaSrc).toContain("cw-event-cast-dropzone");
    expect(cwArenaSrc).toContain("cw-first-seen-overlay");
    expect(cwArenaSrc).toContain("cw-deploy-pillar");
    expect(cwArenaSrc).toContain("cw-heal-mote");
    expect(cwArenaSrc).toContain("cw-draw-streak");
    expect(cwCssSrc).toContain("cwEventSpotlightIn");
    expect(cwCssSrc).toContain("cwFirstSeenPop");
    expect(cwCssSrc).toContain("cwDeployPillar");
    expect(cwClientSrc).toContain("soloTokensByBattleRef");
    expect(cwClientSrc).toContain("/api/card-warriors/seen");

    // Card Warriors v21 guards: localized French battle log & target prompts, Bestiary
    // seen-card milestones, Match History + Replays, Arena Hazards, Daily Lethal Puzzles,
    // Solo Auto-Save/Resume, PvP Quick-Reaction Emotes (no raw emoji), Rarity 5 signature SFX.
    // Explicitly skip Idea #4 (clash sliding animations).
    const cwHistoryRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "history", "route.ts"),
      "utf8",
    );
    const cwSoloSaveRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "solo-save", "route.ts"),
      "utf8",
    );
    const cwPuzzleRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "puzzle", "route.ts"),
      "utf8",
    );
    const cwLogI18nSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "battle-log-i18n.ts"),
      "utf8",
    );
    const cwGameSettingsSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "game-settings.ts"),
      "utf8",
    );
    expect(cwArenaSrc).toContain("localizeBattleEventSummary(");
    expect(cwArenaSrc).toContain("localizePendingTargetSummary(");
    expect(cwArenaSrc).toContain("cw-hazard-pill");
    expect(cwArenaSrc).toContain("cw-emote-bubble");
    expect(cwArenaSrc).toContain("cw-puzzle-banner");
    expect(cwLogI18nSrc).toContain("SEEN_MILESTONES");
    expect(cwDbCoreSrc).toContain("card_warriors_match_history");
    expect(cwDbCoreSrc).toContain("active_solo_save");
    expect(cwHistoryRouteSrc).toContain("getMemberMatchHistory");
    expect(cwSoloSaveRouteSrc).toContain("saveActiveSoloMatch");
    expect(cwPuzzleRouteSrc).toContain("puzzle:${today}");
    expect(cwGameSettingsSrc).toContain('"signatureR5"');
    expect(cwCssSrc).not.toContain("cwClashSlide");

    // Card Warriors v22 guards: per-battle solo token map (prevents save failure when jumping
    // straight to the next level), cache-free live audio slot syncing (no Hyperdrive 60s wipe
    // when uploading sounds), 4.5MB audio limit + FLAC support, per-sound slotVolumes, and
    // in-game gear settings modal.
    const cwDbSettingsSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "db-settings.ts"),
      "utf8",
    );
    const cwAdminAudioRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "card-warriors", "audio", "route.ts"),
      "utf8",
    );
    const cwArenaSettingsSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwArenaSettingsModal.tsx"),
      "utf8",
    );
    expect(cwClientSrc).toContain("soloTokensByBattleRef");
    expect(cwClientSrc).toContain("finishedBattleIdsRef");
    expect(cwDbSettingsSrc).toContain("readLiveAudioSlots");
    expect(cwDbSettingsSrc).toContain("clock_timestamp() AS _fresh");
    expect(cwDbSettingsSrc).toContain("4_500_000");
    expect(cwAdminAudioRouteSrc).toContain("fLaC");
    expect(cwGameSettingsSrc).toContain("slotVolumes");
    expect(cwArenaSrc).toContain("CwArenaSettingsModal");
    expect(cwArenaSettingsSrc).toContain("perSoundToggle");

    // Card Warriors v23 guards: giftable Zeni Season Pass (250k, 30 tiers, God Packs), Monthly
    // League Chests, cooperative World Boss Raid, Sealed 3-pick Draft, Deck Share Codes (CW1-),
    // Faction Synergy badges, Market Wishlist alerts, and strict Surge X requirement enforcement.
    const cwPassDbSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "db-pass.ts"), "utf8");
    const cwPassRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "season-pass", "route.ts"),
      "utf8",
    );
    const cwBossRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "world-boss", "route.ts"),
      "utf8",
    );
    const cwWishRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "wishlist", "route.ts"),
      "utf8",
    );
    expect(cwPassDbSrc).toContain("purchaseSeasonPass");
    expect(cwPassDbSrc).toContain("claimMonthlyLeagueChest");
    expect(cwPassDbSrc).toContain("dealWorldBossDamage");
    expect(cwPassRouteSrc).toContain("claim_league");
    expect(cwBossRouteSrc).toContain("dealWorldBossDamage");
    expect(cwWishRouteSrc).toContain("upsertWishlistEntry");
    expect(cwEngineSrc).toContain("surge decreases by 1 for every saiyan card in your graveyard");
    expect(cwClientSrc).toContain("CwSeasonPassModal");
    expect(cwClientSrc).toContain("CwWorldBossModal");
    expect(cwClientSrc).toContain("CwDraftModal");

    // Card Warriors v24 guards: ready-to-attack button above friendly units, full hand
    // visibility (never sm:justify-center on overflow-x-auto track), End-Turn confirmation
    // when energy/plays remain, and strict targeted/conditional Draw Card deck filtering.
    expect(cwEngineSrc).toContain("function drawMatchingFromDeck(");
    expect(cwEngineSrc).toContain("function drawWithConditionalBonus(");
    expect(cwArenaSrc).toContain("cw-ready-attack-btn");
    expect(cwArenaSrc).toContain("confirmEndTurnOpen");
    expect(cwArenaSrc).toContain("handScrollRef");
    expect(cwArenaSrc).not.toContain("sm:justify-center sm:gap-1.5 sm:px-1 sm:pt-2");
    expect(cwPvpCssSrc).toContain("cw-ready-attack-btn");
    expect(cwPvpCssSrc).toContain("cw-hand-scroll-btn");
    expect(cwPvpCssSrc).toContain("cw-end-turn-confirm-overlay");

    // Card Warriors v25 guards: clickable achievement perk explainer modal, binder keyboard
    // shortcuts & side page-turn buttons, Forge duplicates-first sorting, horizontal 30-tier
    // Season Pass track, and unified text + Discord ID player search picker.
    const cwPlayerPickerSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwPlayerSearchPicker.tsx"),
      "utf8",
    );
    const cwPlayerSearchRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "players", "search", "route.ts"),
      "utf8",
    );
    const cwPassModalSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwSeasonPassModal.tsx"),
      "utf8",
    );
    expect(cwClientSrc).toContain("selectedAchId");
    expect(cwClientSrc).toContain("achievements.perkDetailHeading");
    expect(cwCollectionSrc).toContain("cw-binder-side-nav-left");
    expect(cwCollectionSrc).toContain("cw-binder-side-nav-right");
    expect(cwCollectionSrc).toContain("ArrowRight");
    expect(cwCollectionSrc).toContain("forgeSortMode");
    expect(cwCollectionSrc).toContain("forgeOnlyRecyclable");
    expect(cwPassModalSrc).toContain("cw-pass-track-scroll");
    expect(cwPassModalSrc).toContain("CwPlayerSearchPicker");
    expect(cwPlayerPickerSrc).toContain("/api/card-warriors/players/search");
    expect(cwPlayerSearchRouteSrc).toContain("searchPublicPlayers");
    expect(cwPlayerSearchRouteSrc).toContain("status: 401");
    expect(cwCssSrc).toContain("cw-binder-side-nav");
    expect(cwCssSrc).toContain("cw-pass-track-scroll");

    // Card Warriors v26 guards: global audio revision sync (so admin global volume saves
    // propagate past stale player localStorage overrides), FLAC metadata allowed in
    // sanitizeGameSettings, cache-free /state settings fetch, sticky global save bar in
    // CwAdminAudioTab, and admin-only global save button inside CwArenaSettingsModal.
    const cwAdminAudioTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminAudioTab.tsx"),
      "utf8",
    );
    const cwStateRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "state", "route.ts"),
      "utf8",
    );
    expect(cwGameSettingsSrc).toContain("flac|x-flac");
    expect(cwGameSettingsSrc).toContain("revision?: number");
    expect(cwDbSettingsSrc).toContain("nextRevision");
    expect(cwStateRouteSrc).toContain("getGameSettings(true)");
    expect(cwAudioSrc).toContain("baseRevision");
    expect(cwAdminAudioTabSrc).toContain("adminAudio.btnSaveGlobal");
    expect(cwAdminAudioTabSrc).toContain("dirtyCount");
    expect(cwArenaSettingsSrc).toContain("adminAudio.btnSaveGlobal");
    expect(cwArenaSettingsSrc).toContain("isAdmin");

    // Card Warriors v27 guards: customizable card overlay layout (ATK/HP + Energy),
    // One-Shot K.O. / Heal / ATK buff animations, Unit-or-Leader heal targeting, unified
    // clickable Leader target card with HP attached underneath, built-in Canvas image
    // cropper for AI photos & achievement icons, Flash Event banner, Discord webhook
    // announcer, battle keyboard shortcuts (1..9 / R), and audio presets.
    const cwLayoutTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminLayoutTab.tsx"),
      "utf8",
    );
    const cwAiAchTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminAiAchTab.tsx"),
      "utf8",
    );
    const cwCropperSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwImageCropperModal.tsx"),
      "utf8",
    );
    const cwMediaRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "card-warriors", "media", "route.ts"),
      "utf8",
    );
    expect(cwLayoutTabSrc).toContain("setGlobalCardOverlayLayout");
    expect(cwCardVisualSrc).toContain("resolveCardOverlayForType");
    expect(cwEngineSrc).toContain("LEADER_TARGET_ID");
    expect(cwEngineSrc).toContain("ally_or_leader");
    expect(cwEngineSrc).toContain("oneShot: true");
    expect(cwArenaSrc).toContain("cw-leader-target-card");
    expect(cwArenaSrc).toContain("cw-oneshot-banner");
    expect(cwArenaSrc).toContain("cw-damage-preview-pill");
    expect(cwCssSrc).toContain("cw-leader-hp-dock");
    expect(cwCssSrc).toContain("cwHealSurge");
    expect(cwCssSrc).toContain("cwAtkBuffSurge");
    expect(cwCropperSrc).toContain("toBlob(");
    expect(cwMediaRouteSrc).toContain("requireAdmin()");
    expect(cwAiAchTabSrc).toContain("CwImageCropperModal");
    expect(cwClientSrc).toContain("flashEvent");

    // Card Warriors v27 Wave 3-4 guards: Dojos weekly collective rankings + chest,
    // Weekly Special Rules rotation, Set Completion Albums with atomic locks, Capsule
    // Corp Fusion Contracts (5->1 higher rarity), H2H matchup record, shareable Replay
    // lookup, and 30-sale Market price sparkline.
    const cwDojoModalSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwDojoModal.tsx"),
      "utf8",
    );
    const cwAlbumsRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "albums", "route.ts"),
      "utf8",
    );
    const cwOwnersModalSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwCardOwnersModal.tsx"),
      "utf8",
    );
    expect(cwDojoModalSrc).toContain("/api/card-warriors/dojos");
    expect(cwAlbumsRouteSrc).toContain("ON CONFLICT (code_id, user_id) DO NOTHING");
    expect(cwDbExtrasSrc).toContain("fuseCardsForHigherRarity");
    expect(cwCollectionSrc).toContain("handleFuse");
    expect(cwCollectionSrc).toContain("handleClaimAlbum");
    expect(cwClientSrc).toContain("CwDojoModal");
    expect(cwClientSrc).toContain("getActiveWeeklyRule");
    expect(cwOwnersModalSrc).toContain("recentPrices");
    expect(cwHistoryRouteSrc).toContain("replayId");

    // Card Warriors v27 Wave 5 guards: webhook secret redaction from public state,
    // runtime Flash Event multipliers (pack discount, Pass XP, solo Zeni), Discord
    // webhook announcements, Foil persistence, hand readiness badges, PvP rematch,
    // replay share links, wishlist match badge + suggested price, deck win-rate stats.
    const cwPacksRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "packs", "route.ts"),
      "utf8",
    );
    expect(cwStateRouteSrc).toContain('discordWebhookUrl: ""');
    expect(cwStateRouteSrc).toContain("isAdmin ? settings : publicSettings");
    expect(cwDbCoreSrc).toContain("foil_card_ids");
    expect(cwDbCoreSrc).toContain("readActiveFlashEventDiscountPct");
    expect(cwPacksRouteSrc).toContain("sendCardWarriorsDiscordAnnouncement");
    expect(cwArenaSrc).toContain("computeHandReadiness");
    expect(cwArenaSrc).toContain("onRematch");
    expect(cwMarketSrc).toContain("btnSuggestedPrice");
    expect(cwMarketSrc).toContain("wishlistMatchCount");
    expect(cwCollectionSrc).toContain("deckWinRateTitle");
    expect(cwClientSrc).toContain("copyReplayLinkBtn");

    // Card Warriors v28 guards: 6 race Dojos derived from @aphrody/shenron-config/races
    // (synced with bot.users.race + legacy migration) and redesigned Admin Studio with
    // live telemetry overview, categorized sidebar, and quick-jump search.
    const cwDojosLibSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "dojos.ts"), "utf8");
    const cwDbDojosSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "db-dojos.ts"),
      "utf8",
    );
    const cwAdminOverviewApiSrc = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "card-warriors", "overview", "route.ts"),
      "utf8",
    );
    const cwAdminOverviewTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminOverviewTab.tsx"),
      "utf8",
    );
    expect(cwDojosLibSrc).toContain("@aphrody/shenron-config/races");
    expect(cwDojosLibSrc).toContain("normalizeDojoId");
    expect(cwDbDojosSrc).toContain("bot.users");
    expect(cwDbDojosSrc).toContain("locked_to_race_role");
    expect(cwAdminOverviewApiSrc).toContain("requireAdmin()");
    expect(cwAdminOverviewTabSrc).toContain("dojos.rankings");
    expect(cwAdminStudioSrc).toContain("CwAdminOverviewTab");
    expect(cwAdminStudioSrc).toContain("navSearch");

    // Card Warriors v29 guards: enhanced live dashboard with 7-day SVG activity chart,
    // one-click Flash Event presets, economy totals, Top 5 PvP/cards, dedicated Flash
    // sidebar entry, Ctrl+K command palette, redacted JSON settings backup export/import,
    // and cross-tab settings draft synchronization.
    const cwDbOverviewSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "db-admin-overview.ts"),
      "utf8",
    );
    expect(cwDbOverviewSrc).toContain("dailyActivity");
    expect(cwDbOverviewSrc).toContain("topPvp");
    expect(cwDbOverviewSrc).toContain("topCards");
    expect(cwAdminOverviewTabSrc).toContain("applyFlashPreset");
    expect(cwAdminOverviewTabSrc).toContain("dailyActivity.map");
    expect(cwAdminStudioSrc).toContain("paletteOpen");
    expect(cwAdminStudioSrc).toContain("handleExportSettingsJson");
    expect(cwAdminStudioSrc).toContain('defaultSub="events"');
    expect(cwAiAchTabSrc).toContain("useEffect");
    expect(cwLayoutTabSrc).toContain("useEffect");

    // Card Warriors v30 guards: Admin Moderation queue + room chat transcript,
    // audit log table, Live Ops controls (boss, tournament, rule/pack overrides, bulk
    // compensation), Settings sticky save bar + 100% rate sum + simulator, Player
    // moderation/Elo/deck/match inspector, Discord webhook test button + preview,
    // and custom card duplication/export.
    const cwOpsApiSrc = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "card-warriors", "ops", "route.ts"),
      "utf8",
    );
    const cwModTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminModerationTab.tsx"),
      "utf8",
    );
    const cwLiveOpsTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminLiveOpsTab.tsx"),
      "utf8",
    );
    const cwSettingsTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminSettingsTab.tsx"),
      "utf8",
    );
    const cwPlayersTabSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "card-warriors", "CwAdminPlayersTab.tsx"),
      "utf8",
    );
    expect(cwOpsApiSrc).toContain("requireAdmin()");
    expect(cwOpsApiSrc).toContain("logAdminAudit");
    expect(cwModTabSrc).toContain("resolve_report");
    expect(cwModTabSrc).toContain("room_chat");
    expect(cwLiveOpsTabSrc).toContain("bulk_preview");
    expect(cwLiveOpsTabSrc).toContain("boss_reset");
    expect(cwSettingsTabSrc).toContain("simulatePack");
    expect(cwSettingsTabSrc).toContain("rateSumBadge");
    expect(cwPlayersTabSrc).toContain("clear_cooldown");
    expect(cwPlayersTabSrc).toContain("adjust_rank");
    expect(cwAiAchTabSrc).toContain("test_webhook");
    expect(cwAdminStudioSrc).toContain("duplicateCustomCard");
    expect(cwAdminStudioSrc).toContain("settingsDirty");

    // Card Warriors v31 guards: strategic faction auto-builder, SP reachability diagnostics,
    // role/foil/synergy filters, deck A/B comparator, test-vs-bot duel, Live Ops runtime
    // overrides (weekly rule + max-6 season packs), booster pity guarantees, focus x2 banner,
    // Hall of Fame pull feed, tickets, weekly 5+1 bundle, fake-out animation, loot summary.
    const cwDeckStrategySrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "deck-strategy.ts"),
      "utf8",
    );
    const cwPacksLibSrc = readFileSync(join(SITE_SRC, "lib", "card-warriors", "packs.ts"), "utf8");
    const cwWeeklyRulesSrc = readFileSync(
      join(SITE_SRC, "lib", "card-warriors", "weekly-rules.ts"),
      "utf8",
    );
    const cwOpeningModalSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwBoosterOpeningModal.tsx"),
      "utf8",
    );
    expect(cwDeckStrategySrc).toContain("buildStrategicFactionDeck");
    expect(cwDeckStrategySrc).toContain("analyzeDeckSpDiagnostics");
    expect(cwCollectionSrc).toContain("TEAM_STYLE_PRESETS");
    expect(cwCollectionSrc).toContain("compareOpen");
    expect(cwCollectionSrc).toContain("onTestDeck");
    expect(cwPacksLibSrc).toContain("getWeeklyFocusCardIds");
    expect(cwPacksLibSrc).toContain("setSeasonPackIdsOverride");
    expect(cwWeeklyRulesSrc).toContain("setWeeklyRuleOverride");
    expect(cwDbCoreSrc).toContain("buyWeeklyBundle5Plus1");
    expect(cwDbCoreSrc).toContain("redeemBoosterTicket");
    expect(cwDbCoreSrc).toContain("card_warriors_pull_feed");
    expect(cwShopSrc).toContain("handleBuyBundle");
    expect(cwOpeningModalSrc).toContain("cw-fakeout-crack");
    expect(cwOpeningModalSrc).toContain("handleRecycleSurplus");
    expect(cwStateRouteSrc).toContain("applyGameSettingsRuntime(settings)");

    // Card Warriors v32 guards: login streak calendar, patch notes diff, community decks,
    // race dojo chat wall, non-P2W cosmetics shop, weekly Boss Rush, colorblind + low-FX
    // modes, Booster Ticket distribution, playable Tenkaichi bracket advance, Bo3 flag,
    // and admin card integrity diagnostic scanner.
    const cwExtrasSrc = readFileSync(
      join(SITE_SRC, "components", "card-warriors", "CwExtrasModals.tsx"),
      "utf8",
    );
    const cwTournApiSrc = readFileSync(
      join(SITE_SRC, "app", "api", "card-warriors", "tournaments", "route.ts"),
      "utf8",
    );
    expect(cwExtrasSrc).toContain("/api/card-warriors/login-streak");
    expect(cwExtrasSrc).toContain("/api/card-warriors/patch-notes");
    expect(cwExtrasSrc).toContain("/api/card-warriors/community-decks");
    expect(cwExtrasSrc).toContain("/api/card-warriors/cosmetics");
    expect(cwExtrasSrc).toContain("/api/card-warriors/boss-rush");
    expect(cwDojoModalSrc).toContain("/api/card-warriors/dojo-chat");
    expect(cwArenaSettingsSrc).toContain("cw-colorblind-v1");
    expect(cwArenaSettingsSrc).toContain("cw-lowfx-v1");
    expect(cwTournApiSrc).toContain('body.action === "advance"');
    expect(cwOpsApiSrc).toContain("runCardIntegrityDiagnostic");
    expect(cwDbDojosSrc).toContain("booster_tickets");
    expect(budokai).toContain("cw_profile");
    expect(budokai).toContain("cw_duel");
    expect(cwClientSrc).toContain('tabParam === "pvp"');
  });

  it("enforces dbmedia.fun media hub & cdn.dbmedia.fun dual-origin zero-regression contract", () => {
    const cfManifest = JSON.parse(
      readFileSync(join(REPO_ROOT, "infra", "cloudflare.json"), "utf8"),
    );
    expect(cfManifest.cloudflare.mediaZone?.name).toBe("dbmedia.fun");
    const cdnRoutes: string[] = cfManifest.cloudflare.workers?.cdn?.routes ?? [];
    expect(cdnRoutes).toContain("cdn.dbmedia.fun/*");
    expect(cdnRoutes).toContain("media.dbmedia.fun/*");
    expect(cdnRoutes).toContain("cdn.dragonballfr.com/*");
    const siteRoutes: string[] = cfManifest.cloudflare.workers?.site?.routes ?? [];
    expect(siteRoutes).toContain("dbmedia.fun/*");
    expect(siteRoutes).toContain("manga.dragonballfr.com/*");
    const bypassRoutes: string[] = cfManifest.cloudflare.workers?.site?.bypassToOriginTunnel ?? [];
    expect(bypassRoutes).toContain("dbmedia.fun/api/v1/*");

    const cdnWorker = readFileSync(join(REPO_ROOT, ".cloudflare", "cdn-worker.ts"), "utf8");
    expect(cdnWorker).toContain("https://cdn.dbmedia.fun");
    expect(cdnWorker).toContain("X-Canonical-CDN");
    expect(cdnWorker).toContain('rel="canonical"');

    const proxySrc = readFileSync(join(SITE_SRC, "proxy.ts"), "utf8");
    expect(proxySrc).toContain("https://dbmedia.fun");
    expect(proxySrc).toContain("isRscPrefetch");
    expect(proxySrc).toContain("`manga.${CANONICAL_HOSTNAME}`");

    const tvSources = readFileSync(join(SITE_SRC, "lib", "tv-sources.ts"), "utf8");
    expect(tvSources).toContain("cdn.dbmedia.fun");
    expect(tvSources).toContain("cdn.dragonballfr.com");

    const readerAssets = readFileSync(join(SITE_SRC, "lib", "reader-assets.ts"), "utf8");
    expect(readerAssets).toContain("DEFAULT_PUBLIC_ORIGINS.cdn");
    expect(readerAssets).toContain("DEFAULT_PUBLIC_ORIGINS.legacyCdn");

    const legacyRoutes = readFileSync(
      join(REPO_ROOT, "packages", "config", "src", "legacy-routes.ts"),
      "utf8",
    );
    expect(legacyRoutes).not.toContain('from: "/manga", to: "/wiki/manga"');

    // Cloudflare Workers hardening guards (placement, traces, zero external cookie-forwarding rewrite).
    const siteCfConfig = readFileSync(
      join(REPO_ROOT, "apps", "site", "cloudflare.config.ts"),
      "utf8",
    );
    expect(siteCfConfig).toContain('placement: { mode: "smart" }');
    const nextConfigSrc = readFileSync(join(REPO_ROOT, "apps", "site", "next.config.ts"), "utf8");
    expect(nextConfigSrc).not.toContain("/assets/wiki/:path*");
    expect(nextConfigSrc).toContain('destination: "/api/wiki-assets/:path*"');
    const docsWrangler = readFileSync(join(REPO_ROOT, "apps", "docs", "wrangler.jsonc"), "utf8");
    expect(docsWrangler).toContain('"traces": { "enabled": true');

    // Multi-domain SEO & Google Modern Web Guidance guards.
    expect(existsSync(join(SITE_SRC, "lib", "seo-keywords.ts"))).toBe(true);
    expect(existsSync(join(SITE_SRC, "app", "media-sitemap.xml", "route.ts"))).toBe(true);
    expect(existsSync(join(SITE_SRC, "app", "media-robots.txt", "route.ts"))).toBe(true);
    expect(proxySrc).toContain("/media-sitemap.xml");
    expect(proxySrc).toContain("/media-robots.txt");
    expect(proxySrc).toContain("X-Robots-Tag");
    const docsShell = readFileSync(join(REPO_ROOT, "apps", "docs", "src", "layout", "shell.tsx"), "utf8");
    expect(docsShell).toContain("speculationrules");
    expect(docsShell).toContain("WebAPI");
    const toriyamaPage = readFileSync(join(SITE_SRC, "app", "wiki", "toriyama", "page.tsx"), "utf8");
    expect(toriyamaPage).toContain("title:");
    expect(toriyamaPage).toContain("description:");
    const lensPage = readFileSync(join(SITE_SRC, "app", "lens", "page.tsx"), "utf8");
    expect(lensPage).toContain('mediaCanonicalUrl("/lens")');

    // Google AdSense profitability, Consent Mode v2, zero-CLS, and policy compliance guards.
    const publicAds = readFileSync(join(SITE_SRC, "lib", "public-ads.ts"), "utf8");
    expect(publicAds).toContain("isAdEligibleHost");
    const layoutSrc = readFileSync(join(SITE_SRC, "app", "layout.tsx"), "utf8");
    expect(layoutSrc).toContain("wait_for_update");
    expect(layoutSrc).toContain("ads_data_redaction");
    const adUnitSrc = readFileSync(join(SITE_SRC, "components", "ads", "AdUnit.tsx"), "utf8");
    expect(adUnitSrc).toContain("IntersectionObserver");
    expect(adUnitSrc).toContain("isAdEligibleHost");
    expect(adUnitSrc).toContain('href="/vip"');
    const notFoundSrc = readFileSync(join(SITE_SRC, "app", "not-found.tsx"), "utf8");
    expect(notFoundSrc).toContain('data-ads-blocked="true"');
    const footerSrc = readFileSync(join(SITE_SRC, "components", "SiteFooter.tsx"), "utf8");
    expect(footerSrc).toContain("CookieSettingsButton");
    expect(proxySrc).toContain("/ads.txt");

    // Competitive SERP authority guards (Google News sitemap, OpenSearch, Wikidata KG, FAQPage Position-0).
    expect(existsSync(join(SITE_SRC, "app", "news-sitemap.xml", "route.ts"))).toBe(true);
    expect(existsSync(join(SITE_SRC, "app", "opensearch.xml", "route.ts"))).toBe(true);
    const robotsSrc = readFileSync(join(SITE_SRC, "app", "robots.ts"), "utf8");
    expect(robotsSrc).toContain("/news-sitemap.xml");
    const siteJsonLdSrc = readFileSync(join(SITE_SRC, "components", "SiteJsonLd.tsx"), "utf8");
    expect(siteJsonLdSrc).toContain("Q2020");
    expect(siteJsonLdSrc).toContain("Q15051307");
    expect(siteJsonLdSrc).toContain("Q208582");
  });

  it("guards RAG chat against empty thinking completions and FTS stopword starvation", () => {
    const aiClientSrc = readFileSync(
      join(REPO_ROOT, "crates", "shenron-rag", "src", "ai_client.rs"),
      "utf8",
    );
    expect(aiClientSrc).toContain('"chat_template_kwargs"');
    expect(aiClientSrc).toContain('"enable_thinking": false');

    const ragPgSrc = readFileSync(
      join(REPO_ROOT, "crates", "shenron-api", "src", "rag_pg.rs"),
      "utf8",
    );
    expect(ragPgSrc).toContain("fn extract_fts_keywords");
    expect(ragPgSrc).toContain('keywords.join(" OR ")');
    expect(ragPgSrc).toContain("if used_vec {");

    // Databook write/read routes must unwrap double-encoded JSONB string `pages`
    // so merge deposits never replace valid string-encoded pages with `[]`.
    for (const rel of [
      ["app", "api", "databooks", "[id]", "transcription", "route.ts"],
      ["app", "api", "databooks", "[id]", "translation", "route.ts"],
      ["app", "api", "databooks", "[id]", "pages", "route.ts"],
      ["app", "api", "databooks", "[id]", "texts", "route.ts"],
    ]) {
      const src = readFileSync(join(SITE_SRC, ...rel), "utf8");
      expect(src.toLowerCase()).toContain("jsonb_typeof(d.pages) = 'string'");
    }

    // Manga OCR deposit route allocates max(id)+1 under table lock (no DB sequence on id),
    // and GPU vector backfill route enforces strict 768-dim separation.
    const mangaOcrSrc = readFileSync(
      join(SITE_SRC, "app", "api", "manga", "ocr", "route.ts"),
      "utf8",
    );
    expect(mangaOcrSrc).toContain("hasValidApiToken(req)");
    expect(mangaOcrSrc).toContain("LOCK TABLE bot.db_manga_pages IN SHARE ROW EXCLUSIVE MODE");
    const gpuVecSrc = readFileSync(
      join(SITE_SRC, "app", "api", "admin", "rag", "gpu-vectors", "route.ts"),
      "utf8",
    );
    expect(gpuVecSrc).toContain("hasValidApiToken(req)");
    expect(gpuVecSrc).toContain("EXPECTED_DIM = 768");
    expect(gpuVecSrc).toContain("clock_timestamp() AS _fresh");

    const flagsRouteSrc = readFileSync(
      join(SITE_SRC, "app", "api", "databooks", "incomplete-flags", "route.ts"),
      "utf8",
    );
    expect(flagsRouteSrc).toContain("adminUserOrToken(req)");
    expect(flagsRouteSrc).toContain("clock_timestamp() AS _fresh");
    expect(flagsRouteSrc.toLowerCase()).toContain("jsonb_typeof(d.pages) = 'string'");
    const readerSrc = readFileSync(
      join(SITE_SRC, "components", "databooks", "DatabookReader.tsx"),
      "utf8",
    );
    expect(readerSrc).toContain("FlagIncompleteButton");
    const adminDatabooksSrc = readFileSync(
      join(SITE_SRC, "app", "admin", "db-universe", "databooks", "page.tsx"),
      "utf8",
    );
    expect(adminDatabooksSrc).toContain("IncompletePagesPanel");
  });

  it("keeps refactored Dragon Ball surfaces on the mobile and Toriyama contract (44px targets, no glyph icons, no faux bevel, no 9-10px text)", () => {
    // Files already brought onto the reference design (docs/design/DESIGN.md, learned-failure-modes.md).
    // Append a file here when a page is refactored: the guard then keeps it there.
    const refactored = [
      // /wiki/cards, /wiki/databooks (ref-cards-databooks).
      ["app", "wiki", "cards", "page.tsx"],
      ["app", "wiki", "cards", "[slug]", "page.tsx"],
      ["components", "databooks", "DaizenshuuDragonFresco.tsx"],
      ["components", "databooks", "DatabookGrid.tsx"],
      ["components", "databooks", "DatabookReader.tsx"],
      ["components", "databooks", "TranscriptionTexte.tsx"],
      ["app", "wiki", "databooks", "[id]", "page.tsx"],
      ["components", "wiki", "CardCatalogGridClient.tsx"],
      ["components", "wiki", "CardCatalogSearchBar.tsx"],
      ["components", "wiki", "CardDetailShowcase.tsx"],
      ["components", "wiki", "CardDetailTranscriptionSection.tsx"],
      // /rankings, /quiz, /pws, /leaderboard, /tierlists (ref-rankings-quiz).
      ["app", "rankings", "RankingsNav.tsx"],
      ["app", "pws", "page.tsx"],
      ["app", "leaderboard", "page.tsx"],
      ["app", "tierlists", "page.tsx"],
      ["app", "tierlists", "mine", "page.tsx"],
      ["app", "tierlists", "new", "page.tsx"],
      ["app", "tierlists", "[slug]", "page.tsx"],
      ["app", "tierlists", "[slug]", "edit", "page.tsx"],
      ["components", "ratings", "RankingsHubClient.tsx"],
      ["components", "ratings", "CommunityTops.tsx"],
      ["components", "ratings", "Podium.tsx"],
      ["components", "quiz", "KnowledgeQuizClient.tsx"],
      ["components", "quiz", "QuizRadarChart.tsx"],
      ["components", "tierlist", "TierlistView.tsx"],
      ["components", "tierlist", "TierlistEditor.tsx"],
      ["components", "tierlist", "MyTierlistManager.tsx"],
      ["components", "tierlist", "TierlistByline.tsx"],
      ["components", "tierlist", "TierlistExportButton.tsx"],
      ["components", "tierlist", "TierlistLike.tsx"],
      ["components", "tierlist", "TierlistOwnerEditButton.tsx"],
      ["components", "faq", "PowerConsensusSection.tsx"],
      ["components", "faq", "PowerConsensusStudioTools.tsx"],
      // /faq, /sources, /lens, /ask, /publications, /wiki/gifs|music|power-levels, /timeline (ref-editorial-tools).
      ["app", "faq", "FaqHubClient.tsx"],
      ["app", "faq", "[slug]", "page.tsx"],
      ["components", "faq", "FaqArticleContent.tsx"],
      ["components", "faq", "FaqAdminEditButton.tsx"],
      ["app", "sources", "dragon-ball", "page.tsx"],
      ["app", "sources", "dragon-ball", "SourcesSearchForm.tsx"],
      ["app", "sources", "dragon-ball", "[sourceId]", "page.tsx"],
      ["app", "lens", "page.tsx"],
      ["components", "lens", "LensDropzone.tsx"],
      ["components", "lens", "LensWorkbench.tsx"],
      ["components", "lens", "LensCropOverlay.tsx"],
      ["app", "ask", "page.tsx"],
      ["app", "publications", "[slug]", "page.tsx"],
      ["app", "wiki", "gifs", "page.tsx"],
      ["components", "gifs", "GifLibrary.tsx"],
      ["app", "wiki", "music", "page.tsx"],
      ["components", "wiki", "SoundtracksGrid.tsx"],
      ["app", "wiki", "power-levels", "page.tsx"],
      ["components", "wiki", "PowerLevelsHubClient.tsx"],
      ["components", "wiki", "PowerLevelsTable.tsx"],
      ["components", "wiki", "PowerMultiplierSimulator.tsx"],
      ["components", "wiki", "PowerScouterOverlays.tsx"],
      ["components", "wiki", "KiFoundationsHub.tsx"],
      ["components", "wiki", "KiComponentDiagram.tsx"],
      ["components", "wiki", "KiSoulDeathSection.tsx"],
      ["components", "wiki", "EnergyFormsExplorer.tsx"],
      ["components", "wiki", "CanonicalEscalationChart.tsx"],
      ["components", "wiki", "ChronologieTabs.tsx"],
      ["components", "wiki", "AgeTimeline.tsx"],
      // /card-warriors (ref-card-warriors).
      ...[
        "CardWarriorsClient",
        "CwBattleArena",
        "CwBoosterOpeningModal",
        "CwBoosterShopView",
        "CwCampaignMap",
        "CwCardOwnersModal",
        "CwCardVisual",
        "CwCollectionDeckView",
        "CwDojoModal",
        "CwInfoGuideModal",
        "CwMarketTradesView",
        "CwOnboarding",
        "CwPlayerProfileModal",
        "CwPvpLobbyAndMatch",
        "CwSeasonPassModal",
        "CwWorldBossModal",
      ].map((file) => ["components", "card-warriors", `${file}.tsx`]),
      // /community, /shop, /vip, /donations, /profile (ref-community-shop).
      ["components", "community", "CommunityHubClient.tsx"],
      ["components", "community", "DragonBallHunterWidget.tsx"],
      ["components", "community", "ProfileSocialBar.tsx"],
      ["components", "community", "ShopGiftModal.tsx"],
      ["app", "shop", "page.tsx"],
      ["app", "shop", "ShopGrid.tsx"],
      ["components", "stripe", "VipExperience.tsx"],
      ["components", "stripe", "VipPricingCards.tsx"],
      ["components", "stripe", "DonationsClientView.tsx"],
      ["app", "profile", "[id]", "page.tsx"],
      ["components", "profile", "ProfileCardCustomizer.tsx"],
      ["components", "profile", "ProfileCuratedLoadout.tsx"],
      ["components", "profile", "ProfileDokkanBox.tsx"],
      ["components", "profile", "ProfileFavoriteCharacters.tsx"],
      ["components", "profile", "ProfileTabsHub.tsx"],
      // /games, /wiki/games, /dokkan, /legends, /catalog (ref-games-catalog).
      ["app", "catalog", "page.tsx"],
      ["app", "catalog", "error.tsx"],
      ["app", "catalog", "assets", "page.tsx"],
      ["app", "catalog", "[category]", "page.tsx"],
      ["app", "catalog", "[category]", "[id]", "page.tsx"],
      ["app", "wiki", "games", "[slug]", "page.tsx"],
      ["components", "catalog", "CatalogAssetsNavigation.tsx"],
      ["components", "catalog", "CatalogCards.tsx"],
      ["components", "catalog", "CatalogControls.tsx"],
      ["components", "catalog", "CatalogRecordContent.tsx"],
      ["components", "games", "DokkanHubClient.tsx"],
      ["components", "games", "DragonBallArenaGame.tsx"],
      ["components", "games", "GameArtworkCropModal.tsx"],
      ["components", "games", "GameExtrasPanels.tsx"],
      ["components", "games", "GameProTools.tsx"],
      ["components", "games", "GameUnitInspectorModal.tsx"],
      ["components", "games", "LegendsHubClient.tsx"],
      ["components", "wiki", "GameMediaGallery.tsx"],
      ["components", "wiki", "GameRosterSection.tsx"],
      ["components", "wiki", "GamesExplorer.tsx"],
    ];
    const hits: string[] = [];
    for (const rel of refactored) {
      const text = readFileSync(join(SITE_SRC, ...rel), "utf8");
      const name = rel.join("/");
      // A bare `min-h-8|9|10` (no responsive prefix) is below the 44px mobile touch target.
      if (/(?<![:\w-])min-h-(?:8|9|10)\b/.test(text)) hits.push(`${name}: bare min-h-8/9/10`);
      // Sentences and labels never go under 11px; the fresco floor is text-xs.
      if (/text-\[(?:9|10)px\]/.test(text)) hits.push(`${name}: text-[9px|10px]`);
      // A typographic arrow rendered as text is a glyph used as an icon: use a lucide icon with
      // aria-hidden. Comments may keep the arrow.
      const rendered = text
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      if (rendered.includes("→")) hits.push(`${name}: arrow glyph`);
      // Faux bevel on cover spines: a solid 2px bg-dbz-border strip replaces it.
      if (/from-black\/50 via-white/.test(text)) hits.push(`${name}: faux-bevel spine`);
      // Purple/fuchsia/violet palette is the AI default, not the Dragon Ball palette.
      if (/(?:from|via|to)-(?:purple|violet|fuchsia|indigo)-\d{3}/.test(text)) {
        hits.push(`${name}: purple gradient`);
      }
      // Never animate every property indiscriminately (`transition-all`).
      if (/\btransition-all\b/.test(rendered)) hits.push(`${name}: transition-all`);
    }
    expect(hits).toEqual([]);

    // Refactored domain stylesheets keep zero `transition: all`, zero `background-clip: text`
    // (gradient-text H1 slop), and zero thick 6px top accent bars on rounded panels.
    const refactoredCss = [
      ["components", "wiki", "card-catalog.css"],
      ["components", "databooks", "databook-reader-overrides.css"],
      ["app", "quiz", "quiz.css"],
      ["app", "pws", "pws.css"],
      ["app", "faq", "faq.css"],
      ["app", "card-warriors", "card-warriors.css"],
      ["app", "card-warriors", "card-warriors-pvp.css"],
      ["app", "card-warriors", "card-warriors-shop.css"],
      ["app", "community", "community-sanctuary.css"],
      ["app", "shop", "shop.css"],
      ["app", "vip", "vip.css"],
      ["app", "legends", "legends-dokkan.css"],
      ["components", "wiki", "games-catalogue.module.css"],
    ];
    const cssHits: string[] = [];
    for (const rel of refactoredCss) {
      const css = readFileSync(join(SITE_SRC, ...rel), "utf8");
      const name = rel.join("/");
      if (/transition\s*:\s*all\b/.test(css)) cssHits.push(`${name}: transition: all`);
      if (/background-clip\s*:\s*text\b/.test(css)) cssHits.push(`${name}: background-clip: text`);
      if (/border-top\s*:\s*6px\b/.test(css)) cssHits.push(`${name}: border-top: 6px`);
    }
    expect(cssHits).toEqual([]);

    // Targeted cross-domain regression guards from the 6-domain audit:
    // - /shop passes deterministic `initialDayKey` to prevent React hydration error #418;
    // - /pws owns its scoped `./pws.css` instead of coupling to `../faq/faq.css`;
    // - DragonBallHunterWidget clears `--barre-nav-total`, avoids `100vw`, and renders decorative SVG.
    const shopPage = readFileSync(join(SITE_SRC, "app", "shop", "page.tsx"), "utf8");
    const shopGrid = readFileSync(join(SITE_SRC, "app", "shop", "ShopGrid.tsx"), "utf8");
    expect(shopPage).toContain("initialDayKey={initialDayKey}");
    expect(shopGrid).toContain("initialDayKey");

    const pwsPage = readFileSync(join(SITE_SRC, "app", "pws", "page.tsx"), "utf8");
    expect(pwsPage).toContain('import "./pws.css"');
    expect(pwsPage).not.toContain("faq.css");

    const hunterWidget = readFileSync(
      join(SITE_SRC, "components", "community", "DragonBallHunterWidget.tsx"),
      "utf8",
    );
    expect(hunterWidget).not.toContain("100vw");
    expect(hunterWidget).toContain("--barre-nav-total");
    expect(hunterWidget).toContain("DragonBallSphere");

    // The databook reader keeps its 44px toolbar override and its `?page=N` entry point.
    const overrides = readFileSync(
      join(SITE_SRC, "components", "databooks", "databook-reader-overrides.css"),
      "utf8",
    );
    expect(overrides).toContain("min-height: 44px");
    expect(overrides).toContain("min-width: 44px");
    const reader = readFileSync(join(SITE_SRC, "components", "databooks", "DatabookReader.tsx"), "utf8");
    expect(reader).toContain("databook-reader-overrides.css");
    expect(reader).toContain("initialPage");

    // The mobile tab bar already reserves its own height on <body>: no page or footer adds a second reserve.
    const barreNav = readFileSync(
      join(REPO_ROOT, "packages", "ui", "src", "barre-nav.css"),
      "utf8",
    );
    expect(barreNav).toContain("padding-bottom: var(--barre-nav-total)");
    expect(barreNav).toContain("--barre-nav-total: calc(var(--barre-nav-h) + env(safe-area-inset-bottom))");
  });
});
