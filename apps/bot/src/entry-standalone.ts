if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(`Shenron Discord Gateway Bot`);
  console.log(`Usage: shenron-bot [options]\n`);
  console.log(`Options:`);
  console.log(`  -h, --help     Show this help message`);
  console.log(`  -v, --version  Show version and runtime info`);
  console.log(`  --dry-run      Validate environment and exit without Discord login`);
  console.log(
    `  --smoke        Render a native PNG and load commands/events without Discord login`,
  );
  process.exit(0);
}

if (process.argv.includes("--version") || process.argv.includes("-v")) {
  const { getBotRuntimeInfo } = await import("@aphrody/shenron-discord-kit");
  const { version } = await import("../package.json");
  const info = getBotRuntimeInfo();
  console.log(
    `@aphrody/shenron-bot v${version} (Bun ${info.bunVersion}, ${info.platform}-${info.arch}, ${info.isCompiled ? "compiled" : "source"})`,
  );
  process.exit(0);
}

if (process.argv.includes("--smoke")) {
  const fixture: Record<string, string> = {
    GUILD_ID: "100000000000000001",
    OWNER_ID: "100000000000000002",
    DISCORD_TOKEN_SHENRON: "smoke-fixture-not-a-token",
  };
  const fixtured = Object.keys(fixture).filter((name) => !process.env[name]);
  for (const name of fixtured) process.env[name] = fixture[name];
  const started = performance.now();
  await import("./lib/preload");
  const { smokeCanvas } = await import("./lib/canvas-smoke");
  const canvasPngBytes = await smokeCanvas();
  const { smokeVoice } = await import("./lib/voice-binding");
  const voiceSmoke = await smokeVoice();
  await import("reflect-metadata");
  const { MetadataStorage } = await import("discordx");
  const { getBotRuntimeInfo } = await import("@aphrody/shenron-discord-kit");
  const runtime = getBotRuntimeInfo();
  await import("./_entries");
  const storage = MetadataStorage.instance;
  await storage.build();
  const { GlobalFonts } = await import("@napi-rs/canvas");
  const { CANVAS_FONT_FILES } = await import("./lib/canvas-fonts");
  const families = new Set(GlobalFonts.families.map((entry) => entry.family));
  const canvasFontsMissing = CANVAS_FONT_FILES.map(([, family]) => family).filter(
    (family) => !families.has(family),
  );
  const emojiFont = ["Noto Color Emoji", "Segoe UI Emoji"].find((family) => families.has(family));
  if (runtime.isCompiled && (canvasFontsMissing.length > 0 || !emojiFont))
    throw new Error(
      `Canvas fonts missing: ${[...canvasFontsMissing, ...(emojiFont ? [] : ["colour emoji"])].join(", ")}`,
    );
  const { RENDER_ASSET_FILES } = await import("./render/assets");
  const { botFile } = await import("./lib/asset-files");
  const renderAssetsMissing: string[] = [];
  for (const file of RENDER_ASSET_FILES) {
    if (!(await Bun.file(botFile(file)).exists())) renderAssetsMissing.push(file);
  }
  if (runtime.isCompiled && renderAssetsMissing.length > 0)
    throw new Error(`Render assets missing: ${renderAssetsMissing.join(", ")}`);
  console.log(
    JSON.stringify({
      smoke: "ok",
      canvasPngBytes,
      voice: voiceSmoke,
      canvasFonts: CANVAS_FONT_FILES.length - canvasFontsMissing.length,
      canvasFontsMissing,
      renderAssetsMissing,
      emojiFont: emojiFont ?? null,
      runtime: `Bun ${runtime.bunVersion}`,
      platform: `${runtime.platform}-${runtime.arch}`,
      compiled: runtime.isCompiled,
      slashCommands: storage.applicationCommandSlashesFlat.length,
      contextMenus:
        storage.applicationCommandMessages.length + storage.applicationCommandUsers.length,
      events: storage.events.length,
      discordClasses: storage.discords.length,
      fixtureEnv: fixtured,
      loadMs: Math.round(performance.now() - started),
    }),
  );
  process.exit(0);
}

if (process.argv.includes("--dry-run")) {
  await import("./lib/env");
  console.log("Configuration valid. No services or Discord login started.");
  process.exit(0);
}

await import("reflect-metadata");
await import("./lib/preload");
await import("./index");
