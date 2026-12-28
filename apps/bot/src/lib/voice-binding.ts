// SPDX-License-Identifier: Apache-2.0
import { getCiphers } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { isCompiledBinary } from "@aphrody/shenron-discord-kit";
import { decodeOpusToWav16k, pcmToDiscordOpusFrames } from "./voice-audio";

/**
 * Configures `SHENRON_DAVEY_LIBRARY_PATH` so `@snazzah/davey` loads its native
 * DAVE E2EE addon from disk in compiled Bun binaries without colliding with
 * `@napi-rs/canvas`'s `NAPI_RS_NATIVE_LIBRARY_PATH`.
 */
export function configureVoiceBinding(
  env: Record<string, string | undefined> = process.env,
  options: { compiled?: boolean; execPath?: string; platform?: string; arch?: string } = {},
): string | null {
  if (env.SHENRON_DAVEY_LIBRARY_PATH?.trim()) return env.SHENRON_DAVEY_LIBRARY_PATH;
  if (!(options.compiled ?? isCompiledBinary())) return null;
  const platform = options.platform ?? process.platform;
  const arch = options.arch ?? process.arch;
  const target =
    platform === "win32" ? `win32-${arch}-msvc` : platform === "linux" ? `linux-${arch}-gnu` : null;
  if (!target) return null;

  const execPath = options.execPath ?? process.execPath;
  const candidates = [dirname(execPath)];
  try {
    const realDir = dirname(realpathSync(execPath));
    if (!candidates.includes(realDir)) candidates.push(realDir);
  } catch {
    // Ignore virtual execPath resolution errors.
  }
  if (platform === "linux" && !candidates.includes("/opt/shenron/current")) {
    candidates.push("/opt/shenron/current");
  }

  const daveyPath = candidates
    .map((dir) => join(dir, `davey.${target}.node`))
    .find((path) => existsSync(path));
  if (!daveyPath) return null;
  env.SHENRON_DAVEY_LIBRARY_PATH = daveyPath;
  return daveyPath;
}

export interface VoiceSmokeResult {
  readonly daveProtocolVersion: number;
  readonly aes256Gcm: boolean;
  readonly opusFrames: number;
  readonly decodedWavBytes: number;
  readonly daveyLibraryPath: string | null;
}

/**
 * Verifies the entire Discord voice stack (DAVE native E2EE addon, `@discordjs/voice`,
 * native AES-256-GCM transport cipher, and pure-TS `opusscript` encode/decode) inside
 * `shenron-bot --smoke` so a broken native binding can never reach production.
 */
export async function smokeVoice(): Promise<VoiceSmokeResult> {
  const daveyLibraryPath = configureVoiceBinding();
  const voice = await import("@discordjs/voice");
  if (typeof voice.joinVoiceChannel !== "function") {
    throw new Error("@discordjs/voice failed to export joinVoiceChannel");
  }
  const davey = await import("@snazzah/davey");
  const session = new davey.DAVESession(1, "100000000000000001", "100000000000000002");
  if (!session || typeof session.reinit !== "function") {
    throw new Error("@snazzah/davey failed to instantiate DAVESession");
  }
  const aes256Gcm = getCiphers().includes("aes-256-gcm");
  if (!aes256Gcm) {
    throw new Error("node:crypto lacks aes-256-gcm required for Discord voice");
  }

  // Pure-TS Opus encode + decode round-trip (100 ms 440 Hz tone).
  const pcm = new Int16Array(4800);
  for (let i = 0; i < pcm.length; i += 1) {
    pcm[i] = Math.round(Math.sin((2 * Math.PI * 440 * i) / 48_000) * 10_000);
  }
  const opusFrames = pcmToDiscordOpusFrames(pcm, 48_000, 1);
  if (opusFrames.length === 0) {
    throw new Error("opusscript produced zero Opus frames");
  }
  const decoded = decodeOpusToWav16k(opusFrames);
  if (!decoded || decoded.wav.byteLength <= 44) {
    throw new Error("opusscript failed to decode Opus frames back to WAV");
  }

  return {
    daveProtocolVersion: davey.DAVE_PROTOCOL_VERSION,
    aes256Gcm,
    opusFrames: opusFrames.length,
    decodedWavBytes: decoded.wav.byteLength,
    daveyLibraryPath,
  };
}
