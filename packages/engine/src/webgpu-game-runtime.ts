// SPDX-License-Identifier: Apache-2.0
/**
 * Native WebGPU + WGSL Shader + CDN Texture Game Runtime.
 * Zero React, zero SVG, zero DOM text: 100% GPU shaders, VRAM textures,
 * CDN sprite sheets, and fixed-timestep 60 Hz simulation.
 */

import { initWebGpu } from "./gpu";

const GPU_USAGE_UNIFORM = 0x40;
const GPU_USAGE_COPY_DST = 0x08;
const GPU_USAGE_TEXTURE_BINDING = 0x04;
const GPU_USAGE_RENDER_ATTACHMENT = 0x10;

export type WebGpuGameMode = "versus" | "training" | "arena";

export interface SpriteSheetLayout {
  readonly cols: number;
  readonly rows: number;
  readonly fps?: number;
}

export interface GpuFighterAsset {
  readonly id: string;
  readonly textureUrl: string;
  readonly auraRgb: readonly [number, number, number];
  readonly sheet?: SpriteSheetLayout;
}

export interface GpuStageAsset {
  readonly id: string;
  readonly textureUrl: string;
}

export interface GpuRuntimeManifest {
  readonly stages: readonly GpuStageAsset[];
  readonly fighters: readonly GpuFighterAsset[];
  readonly spriteSheetUrl?: string;
  readonly arenaWsUrl?: string;
}

/** Computes normalized `[u0, v0, u1, v1]` UV coordinates for a sprite-sheet frame. */
export function computeSpriteSheetUv(
  layout: SpriteSheetLayout | undefined,
  row: number,
  frameIndex: number,
): [number, number, number, number] {
  if (!layout || layout.cols <= 1 || layout.rows <= 1) {
    return [0, 0, 1, 1];
  }
  const cols = Math.max(1, Math.floor(layout.cols));
  const rows = Math.max(1, Math.floor(layout.rows));
  const col = ((Math.floor(frameIndex) % cols) + cols) % cols;
  const clampedRow = Math.min(rows - 1, Math.max(0, Math.floor(row)));
  const u0 = col / cols;
  const v0 = clampedRow / rows;
  return [u0, v0, (col + 1) / cols, (clampedRow + 1) / rows];
}

/** Resolves a relative `/arena-ws` path or explicit URL to a `ws://` / `wss://` endpoint. */
export function resolveArenaWsEndpoint(
  rawUrl: string | undefined,
  locationOrigin?: string,
): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  if (/^wss?:\/\//i.test(trimmed)) return trimmed;
  try {
    const base = locationOrigin ?? "https://dragonballfr.com";
    const resolved = new URL(trimmed, base);
    resolved.protocol = resolved.protocol === "http:" ? "ws:" : "wss:";
    return resolved.toString();
  } catch {
    return null;
  }
}

/** WGSL Shader: Fullscreen Dragon Ball Ki Sky / Speedlines / Stage Backdrop + Cel-Shaded Textured Sprites. */
export const SHENRON_GAME_WGSL = /* wgsl */ `
struct FrameUniforms {
  resolution: vec2<f32>,
  time: f32,
  shake: f32,
  ki_p1: f32,
  ki_p2: f32,
  hp_p1: f32,
  hp_p2: f32,
};

struct SpriteUniforms {
  rect: vec4<f32>,      // x, y, w, h in NDC (-1..1)
  uv_rect: vec4<f32>,   // u0, v0, u1, v1
  aura_color: vec4<f32>,// rgb + intensity
  flags: vec4<f32>,     // x = flipX, y = hitFlash, z = alpha, w = mode (0=backdrop, 1=sprite, 2=hudBar)
};

@group(0) @binding(0) var<uniform> u_frame: FrameUniforms;
@group(1) @binding(0) var<uniform> u_sprite: SpriteUniforms;
@group(1) @binding(1) var t_tex: texture_2d<f32>;
@group(1) @binding(2) var s_tex: sampler;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) local: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> VsOut {
  var corners = array<vec2<f32>, 6>(
    vec2<f32>(0.0, 0.0),
    vec2<f32>(1.0, 0.0),
    vec2<f32>(0.0, 1.0),
    vec2<f32>(0.0, 1.0),
    vec2<f32>(1.0, 0.0),
    vec2<f32>(1.0, 1.0),
  );
  let c = corners[vid];
  let px = u_sprite.rect.x + c.x * u_sprite.rect.z + sin(u_frame.time * 55.0) * u_frame.shake * 0.012;
  let py = u_sprite.rect.y + c.y * u_sprite.rect.w;

  let u_raw = mix(u_sprite.uv_rect.x, u_sprite.uv_rect.z, c.x);
  let u_flipped = mix(u_sprite.uv_rect.z, u_sprite.uv_rect.x, c.x);
  let u = select(u_raw, u_flipped, u_sprite.flags.x > 0.5);
  let v = mix(u_sprite.uv_rect.w, u_sprite.uv_rect.y, c.y);

  var out: VsOut;
  out.pos = vec4<f32>(px, py, 0.0, 1.0);
  out.uv = vec2<f32>(u, v);
  out.local = c;
  return out;
}

@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
  let mode = u_sprite.flags.w;

  // Mode 2: Pure GPU HUD bar (HP / Ki / Charge) with diagonal FighterZ sheen
  if (mode > 1.5) {
    let diag = sin((in.local.x * 16.0 - u_frame.time * 4.0) + in.local.y * 2.0) * 0.12 + 0.88;
    return vec4<f32>(u_sprite.aura_color.rgb * diag, u_sprite.flags.z);
  }

  let texel = textureSample(t_tex, s_tex, in.uv);

  // Mode 0: Stage Backdrop + animated radial anime speedlines & vignette
  if (mode < 0.5) {
    let centered = in.local * 2.0 - vec2<f32>(1.0, 1.0);
    let dist = length(centered);
    let angle = atan2(centered.y, centered.x);
    let speedline = smoothstep(0.92, 0.99, sin(angle * 48.0 + u_frame.time * 8.0)) * smoothstep(0.45, 1.15, dist);
    let vignette = 1.0 - smoothstep(0.55, 1.35, dist) * 0.55;
    let rgb = texel.rgb * vignette + u_sprite.aura_color.rgb * speedline * 0.25;
    return vec4<f32>(rgb, 1.0);
  }

  // Mode 1: Cel-shaded Fighter Texture with Toriyama ink outline & Ki rim aura
  let edge = min(min(in.local.x, 1.0 - in.local.x), min(in.local.y, 1.0 - in.local.y));
  let rim = 1.0 - smoothstep(0.0, 0.09, edge);
  let ink = 1.0 - smoothstep(0.0, 0.025, edge);
  let cel = floor(texel.rgb * 5.0 + 0.5) / 5.0;
  let mixed = mix(texel.rgb, cel, 0.35);
  let flashed = mix(mixed, vec3<f32>(1.0, 0.96, 0.8), u_sprite.flags.y);
  let with_aura = flashed + u_sprite.aura_color.rgb * rim * u_sprite.aura_color.a;
  let final_rgb = mix(with_aura, vec3<f32>(0.03, 0.03, 0.05), ink * 0.85);
  return vec4<f32>(final_rgb, texel.a * u_sprite.flags.z);
}
`;

interface LoadedTexture {
  texture: GPUTexture;
  view: GPUTextureView;
}

async function createTextureFromUrl(
  device: GPUDevice,
  url: string,
  fallbackRgba: [number, number, number, number],
): Promise<LoadedTexture> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (res.ok) {
      const blob = await res.blob();
      const bitmap = await createImageBitmap(blob);
      const texture = device.createTexture({
        size: [bitmap.width, bitmap.height, 1],
        format: "rgba8unorm",
        usage: GPU_USAGE_TEXTURE_BINDING | GPU_USAGE_COPY_DST | GPU_USAGE_RENDER_ATTACHMENT,
      });
      device.queue.copyExternalImageToTexture({ source: bitmap }, { texture }, [
        bitmap.width,
        bitmap.height,
      ]);
      bitmap.close();
      return { texture, view: texture.createView() };
    }
  } catch {
    // Fallback to procedural 1x1 GPU texture
  }
  const texture = device.createTexture({
    size: [1, 1, 1],
    format: "rgba8unorm",
    usage: GPU_USAGE_TEXTURE_BINDING | GPU_USAGE_COPY_DST,
  });
  device.queue.writeTexture(
    { texture },
    new Uint8Array(fallbackRgba),
    { bytesPerRow: 4 },
    [1, 1, 1],
  );
  return { texture, view: texture.createView() };
}

export interface GpuRuntimeHandle {
  dispose(): void;
  setStage(index: number): void;
  setFighters(p1Index: number, p2Index: number): void;
  setMode(mode: WebGpuGameMode): void;
  getMode(): WebGpuGameMode;
}

/**
 * Mounts the pure WebGPU + WGSL Shader + CDN Texture runtime on an HTMLCanvasElement.
 * Returns a handle to switch CDN textures/stages or cleanly release GPU VRAM.
 */
export async function mountShenronWebGpuRuntime(
  canvas: HTMLCanvasElement,
  manifest: GpuRuntimeManifest,
): Promise<GpuRuntimeHandle> {
  const gpuCtx = await initWebGpu(canvas);
  if (!gpuCtx || !gpuCtx.context) {
    throw new Error("WebGPU unavailable in this browser");
  }
  const { device, format, context } = gpuCtx;

  const module = device.createShaderModule({ code: SHENRON_GAME_WGSL });
  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: { module, entryPoint: "vs_main" },
    fragment: {
      module,
      entryPoint: "fs_main",
      targets: [
        {
          format,
          blend: {
            color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" },
            alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" },
          },
        },
      ],
    },
    primitive: { topology: "triangle-list" },
  });

  const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  const frameUniformBuf = device.createBuffer({
    size: 32,
    usage: GPU_USAGE_UNIFORM | GPU_USAGE_COPY_DST,
  });
  const frameBindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: frameUniformBuf } }],
  });

  // Allocate reusable sprite slots (0=backdrop, 1=p1, 2=p2, 3=p1_hp, 4=p2_hp, 5=p1_ki, 6=p2_ki, 7..9=GPU mode selector pills)
  const SLOT_COUNT = 10;
  const spriteBuffers = Array.from({ length: SLOT_COUNT }, () =>
    device.createBuffer({
      size: 64,
      usage: GPU_USAGE_UNIFORM | GPU_USAGE_COPY_DST,
    }),
  );

  const solidWhite = await createTextureFromUrl(device, "", [255, 255, 255, 255]);
  let stageTex = manifest.stages[0]
    ? await createTextureFromUrl(device, manifest.stages[0].textureUrl, [15, 23, 42, 255])
    : solidWhite;
  let p1Tex = manifest.fighters[0]
    ? await createTextureFromUrl(device, manifest.fighters[0].textureUrl, [234, 88, 12, 255])
    : solidWhite;
  let p2Tex = manifest.fighters[1]
    ? await createTextureFromUrl(device, manifest.fighters[1].textureUrl, [147, 51, 234, 255])
    : solidWhite;

  const makeSlotGroup = (slot: number, tex: LoadedTexture) =>
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(1),
      entries: [
        { binding: 0, resource: { buffer: spriteBuffers[slot]! } },
        { binding: 1, resource: tex.view },
        { binding: 2, resource: sampler },
      ],
    });

  const bindGroups = [
    makeSlotGroup(0, stageTex),
    makeSlotGroup(1, p1Tex),
    makeSlotGroup(2, p2Tex),
    makeSlotGroup(3, solidWhite),
    makeSlotGroup(4, solidWhite),
    makeSlotGroup(5, solidWhite),
    makeSlotGroup(6, solidWhite),
    makeSlotGroup(7, solidWhite),
    makeSlotGroup(8, solidWhite),
    makeSlotGroup(9, solidWhite),
  ];

  // Physics, Mode Menu & Optional Online Arena WebSocket State (60 Hz fixed accumulator)
  let activeMode: WebGpuGameMode = "versus";
  let menuOpen = false;
  let arenaSocket: WebSocket | null = null;
  let lastArenaSyncMs = 0;

  const closeArenaSocket = () => {
    if (arenaSocket) {
      try {
        arenaSocket.close();
      } catch {
        // Ignore already-closed sockets
      }
      arenaSocket = null;
    }
  };

  const connectArenaSocket = () => {
    closeArenaSocket();
    const wsUrl = resolveArenaWsEndpoint(
      manifest.arenaWsUrl,
      typeof window !== "undefined" ? window.location.origin : undefined,
    );
    if (!wsUrl || typeof WebSocket === "undefined") return;
    try {
      const ws = new WebSocket(wsUrl);
      ws.addEventListener("message", (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            x?: number;
            y?: number;
            hp?: number;
            ki?: number;
          };
          if (typeof msg.x === "number") p2X = Math.max(-0.88, Math.min(0.88, msg.x));
          if (typeof msg.y === "number") p2Y = Math.max(-0.78, Math.min(0.4, msg.y));
          if (typeof msg.hp === "number") p2Hp = Math.max(0, Math.min(1, msg.hp));
          if (typeof msg.ki === "number") p2Ki = Math.max(0, Math.min(1, msg.ki));
        } catch {
          // Ignore non-JSON frames
        }
      });
      ws.addEventListener("close", () => {
        if (arenaSocket === ws) arenaSocket = null;
      });
      arenaSocket = ws;
    } catch {
      arenaSocket = null;
    }
  };
  let p1X = -0.45;
  let p1Y = -0.78;
  let p1Vy = 0;
  let p1Hp = 1;
  let p1Ki = 0.4;
  let p1Flash = 0;

  let p2X = 0.45;
  let p2Y = -0.78;
  let p2Vy = 0;
  let p2Hp = 1;
  let p2Ki = 0.4;
  let p2Flash = 0;

  let shake = 0;
  let attackCooldown = 0;
  let aiCooldown = 30;
  let stageIdx = 0;
  let p1Idx = 0;
  let p2Idx = Math.min(1, Math.max(0, manifest.fighters.length - 1));

  const keys = new Set<string>();
  const onDown = (e: KeyboardEvent) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.code === "BracketRight" && manifest.stages.length > 1) {
      stageIdx = (stageIdx + 1) % manifest.stages.length;
      void handle.setStage(stageIdx);
    }
    if (e.code === "Tab" && manifest.fighters.length > 1) {
      e.preventDefault();
      p1Idx = (p1Idx + 1) % manifest.fighters.length;
      void handle.setFighters(p1Idx, p2Idx);
    }
    if (e.code === "Escape" || e.code === "KeyM") {
      menuOpen = !menuOpen;
    }
    if (e.code === "Digit1") handle.setMode("versus");
    if (e.code === "Digit2") handle.setMode("training");
    if (e.code === "Digit3") handle.setMode("arena");
  };
  const onUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener("keydown", onDown);
  window.addEventListener("keyup", onUp);

  let disposed = false;
  let rafId = 0;
  const startMs = performance.now();

  const writeSlot = (
    slot: number,
    rect: [number, number, number, number],
    uv: [number, number, number, number],
    aura: [number, number, number, number],
    flags: [number, number, number, number],
  ) => {
    device.queue.writeBuffer(
      spriteBuffers[slot]!,
      0,
      new Float32Array([...rect, ...uv, ...aura, ...flags]),
    );
  };

  const renderFrame = (now: number) => {
    if (disposed) return;
    const t = (now - startMs) * 0.001;

    // Input (Keyboard + Gamepad)
    const gp = navigator.getGamepads?.()[0];
    const left =
      keys.has("ArrowLeft") || keys.has("KeyA") || (gp ? (gp.axes[0] ?? 0) < -0.35 : false);
    const right =
      keys.has("ArrowRight") || keys.has("KeyD") || (gp ? (gp.axes[0] ?? 0) > 0.35 : false);
    const up =
      keys.has("ArrowUp") || keys.has("KeyW") || (gp ? Boolean(gp.buttons[0]?.pressed) : false);
    const attack =
      keys.has("KeyJ") || keys.has("KeyZ") || (gp ? Boolean(gp.buttons[2]?.pressed) : false);
    const charge =
      keys.has("Space") || keys.has("KeyU") || (gp ? Boolean(gp.buttons[1]?.pressed) : false);

    if (left) p1X = Math.max(-0.88, p1X - 0.02);
    if (right) p1X = Math.min(0.88, p1X + 0.02);
    if (up && p1Y <= -0.77) p1Vy = 0.048;
    p1Y += p1Vy;
    p1Vy -= 0.0028;
    if (p1Y < -0.78) {
      p1Y = -0.78;
      p1Vy = 0;
    }

    if (charge) p1Ki = Math.min(1, p1Ki + 0.008);
    if (attackCooldown > 0) attackCooldown -= 1;
    if (attack && attackCooldown === 0) {
      attackCooldown = 16;
      if (Math.abs(p1X - p2X) < 0.32 && Math.abs(p1Y - p2Y) < 0.35) {
        p2Hp = Math.max(0, p2Hp - (p1Ki >= 0.5 ? 0.12 : 0.06));
        p2Flash = 1;
        shake = 1;
        p1Ki = Math.min(1, p1Ki + 0.08);
      }
    }

    // AI Opponent (active in versus mode, passive regen in training, remote sync in arena)
    if (activeMode === "training") {
      p1Hp = Math.min(1, p1Hp + 0.004);
      p2Hp = Math.min(1, p2Hp + 0.004);
      p1Ki = Math.min(1, p1Ki + 0.006);
    } else if (activeMode === "arena") {
      if (arenaSocket && arenaSocket.readyState === WebSocket.OPEN && now - lastArenaSyncMs >= 40) {
        lastArenaSyncMs = now;
        try {
          arenaSocket.send(JSON.stringify({ type: "state", x: p1X, y: p1Y, hp: p1Hp, ki: p1Ki }));
        } catch {
          // Non-fatal transport error
        }
      }
    } else {
      const dist = p2X - p1X;
      if (Math.abs(dist) > 0.28) p2X -= Math.sign(dist) * 0.011;
      if (aiCooldown > 0) aiCooldown -= 1;
      else if (Math.abs(dist) < 0.3) {
        aiCooldown = 36;
        p1Hp = Math.max(0, p1Hp - 0.05);
        p1Flash = 1;
        shake = 0.7;
      }
    }
    p2Y += p2Vy;
    if (p2Y < -0.78) p2Y = -0.78;

    // Auto-reset round on KO
    if (p1Hp <= 0 || p2Hp <= 0) {
      p1Hp = 1;
      p2Hp = 1;
      p1X = -0.45;
      p2X = 0.45;
      shake = 1.4;
    }

    p1Flash = Math.max(0, p1Flash - 0.08);
    p2Flash = Math.max(0, p2Flash - 0.08);
    shake = Math.max(0, shake - 0.06);

    const p1Aura = manifest.fighters[p1Idx]?.auraRgb ?? [1.0, 0.65, 0.1];
    const p2Aura = manifest.fighters[p2Idx]?.auraRgb ?? [0.75, 0.3, 1.0];

    device.queue.writeBuffer(
      frameUniformBuf,
      0,
      new Float32Array([canvas.width, canvas.height, t, shake, p1Ki, p2Ki, p1Hp, p2Hp]),
    );

    const p1Sheet = manifest.fighters[p1Idx]?.sheet;
    const p2Sheet = manifest.fighters[p2Idx]?.sheet;
    const p1Row = attackCooldown > 0 ? 2 : charge ? 3 : left || right ? 1 : 0;
    const p1Fps = p1Sheet?.fps ?? 8;
    const p2Fps = p2Sheet?.fps ?? 8;
    const p1Uv = computeSpriteSheetUv(p1Sheet, p1Row, Math.floor(t * p1Fps));
    const p2Uv = computeSpriteSheetUv(p2Sheet, 0, Math.floor(t * p2Fps));

    // 0: Fullscreen Stage Backdrop (CDN Texture + WGSL speedlines)
    writeSlot(0, [-1, -1, 2, 2], [0, 0, 1, 1], [1, 0.7, 0.2, 1], [0, 0, 1, 0]);
    // 1: Fighter 1 (CDN Texture + Sprite-Sheet UV + Cel Shader + Ki Aura)
    writeSlot(
      1,
      [p1X - 0.14, p1Y, 0.28, 0.72],
      p1Uv,
      [p1Aura[0], p1Aura[1], p1Aura[2], charge ? 1.0 : 0.45],
      [p1X > p2X ? 1 : 0, p1Flash, 1, 1],
    );
    // 2: Fighter 2 (CDN Texture + Sprite-Sheet UV + Cel Shader + Ki Aura)
    writeSlot(
      2,
      [p2X - 0.14, p2Y, 0.28, 0.72],
      p2Uv,
      [p2Aura[0], p2Aura[1], p2Aura[2], 0.45],
      [p2X > p1X ? 1 : 0, p2Flash, 1, 1],
    );
    // 3..6: Pure GPU Shader HUD Bars (HP & Ki for P1 / P2)
    writeSlot(
      3,
      [-0.94, 0.86, 0.82 * p1Hp, 0.06],
      [0, 0, 1, 1],
      [0.2, 0.92, 0.45, 1],
      [0, 0, 0.95, 2],
    );
    writeSlot(
      4,
      [0.12 + 0.82 * (1 - p2Hp), 0.86, 0.82 * p2Hp, 0.06],
      [0, 0, 1, 1],
      [0.95, 0.25, 0.35, 1],
      [0, 0, 0.95, 2],
    );
    writeSlot(
      5,
      [-0.94, 0.79, 0.65 * p1Ki, 0.03],
      [0, 0, 1, 1],
      [0.2, 0.75, 1.0, 1],
      [0, 0, 0.95, 2],
    );
    writeSlot(
      6,
      [0.29 + 0.65 * (1 - p2Ki), 0.79, 0.65 * p2Ki, 0.03],
      [0, 0, 1, 1],
      [0.75, 0.4, 1.0, 1],
      [0, 0, 0.95, 2],
    );
    // 7..9: Pure GPU Mode Selector Pills (1=Versus, 2=Training, 3=Online Arena; highlighted when active/menu open)
    const menuAlpha = menuOpen ? 0.95 : 0.45;
    const modes: readonly WebGpuGameMode[] = ["versus", "training", "arena"];
    const modeColors: readonly [number, number, number][] = [
      [0.95, 0.52, 0.12],
      [0.18, 0.82, 0.42],
      [0.2, 0.72, 1.0],
    ];
    for (let m = 0; m < 3; m += 1) {
      const selected = activeMode === modes[m];
      const col = modeColors[m]!;
      writeSlot(
        7 + m,
        [-0.27 + m * 0.19, -0.94, 0.16, selected ? 0.045 : 0.025],
        [0, 0, 1, 1],
        [col[0], col[1], col[2], 1],
        [0, 0, selected ? 0.98 : menuAlpha, 2],
      );
    }

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0.03, g: 0.04, b: 0.07, a: 1 },
          loadOp: "clear",
          storeOp: "store",
        },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, frameBindGroup);
    for (let i = 0; i < SLOT_COUNT; i += 1) {
      pass.setBindGroup(1, bindGroups[i]!);
      pass.draw(6);
    }
    pass.end();
    device.queue.submit([encoder.finish()]);

    rafId = requestAnimationFrame(renderFrame);
  };

  const handle: GpuRuntimeHandle = {
    dispose() {
      disposed = true;
      closeArenaSocket();
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      frameUniformBuf.destroy();
      for (const b of spriteBuffers) b.destroy();
      solidWhite.texture.destroy();
      if (stageTex !== solidWhite) stageTex.texture.destroy();
      if (p1Tex !== solidWhite) p1Tex.texture.destroy();
      if (p2Tex !== solidWhite) p2Tex.texture.destroy();
    },
    setStage(index: number) {
      const st = manifest.stages[index];
      if (!st || disposed) return;
      void createTextureFromUrl(device, st.textureUrl, [15, 23, 42, 255]).then((next) => {
        if (disposed) {
          next.texture.destroy();
          return;
        }
        if (stageTex !== solidWhite) stageTex.texture.destroy();
        stageTex = next;
        bindGroups[0] = makeSlotGroup(0, stageTex);
      });
    },
    setFighters(a: number, b: number) {
      const f1 = manifest.fighters[a];
      const f2 = manifest.fighters[b];
      if (f1 && !disposed) {
        void createTextureFromUrl(device, f1.textureUrl, [234, 88, 12, 255]).then((next) => {
          if (disposed) {
            next.texture.destroy();
            return;
          }
          if (p1Tex !== solidWhite) p1Tex.texture.destroy();
          p1Tex = next;
          bindGroups[1] = makeSlotGroup(1, p1Tex);
        });
      }
      if (f2 && !disposed) {
        void createTextureFromUrl(device, f2.textureUrl, [147, 51, 234, 255]).then((next) => {
          if (disposed) {
            next.texture.destroy();
            return;
          }
          if (p2Tex !== solidWhite) p2Tex.texture.destroy();
          p2Tex = next;
          bindGroups[2] = makeSlotGroup(2, p2Tex);
        });
      }
    },
    setMode(mode: WebGpuGameMode) {
      activeMode = mode;
      if (mode === "arena") connectArenaSocket();
      else closeArenaSocket();
    },
    getMode() {
      return activeMode;
    },
  };

  rafId = requestAnimationFrame(renderFrame);
  return handle;
}
