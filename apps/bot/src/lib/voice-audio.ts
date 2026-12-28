// SPDX-License-Identifier: Apache-2.0
/**
 * Pure TypeScript + OpusScript audio codec/resampler for Discord voice channels.
 *
 * Runs with ZERO ffmpeg subprocess dependency inside the compiled Linux x64 `shenron-bot` binary:
 *  - Inbound user speech: Discord 48 kHz stereo Opus packets -> 16 kHz mono 16-bit WAV + RMS gate;
 *  - Outbound agent speech: WAV or raw PCM (any sample rate / mono or stereo) -> 48 kHz stereo
 *    20 ms Opus frames streamed straight to `@discordjs/voice` (`StreamType.Opus`).
 */
import { Readable } from "node:stream";
import OpusScript from "opusscript";

export const DISCORD_SAMPLE_RATE = 48_000;
export const DISCORD_CHANNELS = 2;
export const DISCORD_FRAME_SAMPLES = 960; // 20 ms at 48 kHz
export const STT_SAMPLE_RATE = 16_000;

export interface ParsedWav {
  readonly pcm: Int16Array;
  readonly sampleRate: number;
  readonly channels: number;
}

export interface DecodedSpeechWav {
  readonly wav: Uint8Array;
  readonly durationMs: number;
  readonly rms: number;
}

/** Wraps mono or stereo 16-bit little-endian PCM in a standard 44-byte RIFF/WAVE header. */
export function encodeWavPcm16(pcm: Int16Array, sampleRate: number, channels: number): Uint8Array {
  const dataBytes = pcm.length * 2;
  const out = new Uint8Array(44 + dataBytes);
  const view = new DataView(out.buffer);
  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) out[offset + i] = str.charCodeAt(i);
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM fmt chunk
  view.setUint16(20, 1, true); // PCM format = 1
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < pcm.length; i += 1) {
    view.setInt16(44 + i * 2, pcm[i] ?? 0, true);
  }
  return out;
}

/** Parses standard 16-bit PCM RIFF/WAVE bytes (handles arbitrary extra chunks before `data`). */
export function parseWavPcm(bytes: Uint8Array): ParsedWav | null {
  if (bytes.byteLength < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (off: number) =>
    String.fromCharCode(
      bytes[off] ?? 0,
      bytes[off + 1] ?? 0,
      bytes[off + 2] ?? 0,
      bytes[off + 3] ?? 0,
    );
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;

  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bitsPerSample = 0;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.byteLength) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    if (id === "fmt " && chunkStart + 16 <= bytes.byteLength) {
      const audioFormat = view.getUint16(chunkStart, true);
      if (audioFormat !== 1) return null;
      channels = view.getUint16(chunkStart + 2, true);
      sampleRate = view.getUint32(chunkStart + 4, true);
      bitsPerSample = view.getUint16(chunkStart + 14, true);
    } else if (id === "data") {
      dataStart = chunkStart;
      dataSize = Math.min(size, bytes.byteLength - chunkStart);
      break;
    }
    offset = chunkStart + size + (size % 2);
  }

  if (!sampleRate || !channels || bitsPerSample !== 16 || dataStart < 0 || dataSize < 2) {
    return null;
  }
  const sampleCount = Math.floor(dataSize / 2);
  const pcm = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    pcm[i] = view.getInt16(dataStart + i * 2, true);
  }
  return { pcm, sampleRate, channels };
}

/**
 * Decodes Discord 48 kHz stereo Opus packets into a 16 kHz mono 16-bit WAV buffer suitable for
 * Gemma 4 / Whisper STT, returning duration and normalized RMS loudness [0..1].
 */
export function decodeOpusToWav16k(packets: readonly Uint8Array[]): DecodedSpeechWav | null {
  if (packets.length === 0) return null;
  const decoder = new OpusScript(
    DISCORD_SAMPLE_RATE,
    DISCORD_CHANNELS,
    OpusScript.Application.VOIP,
  );
  const mono16kChunks: Int16Array[] = [];
  let totalSamples16k = 0;
  let sumSq = 0;

  try {
    for (const pkt of packets) {
      if (pkt.byteLength === 0) continue;
      let decoded: Buffer;
      try {
        decoded = decoder.decode(Buffer.from(pkt.buffer, pkt.byteOffset, pkt.byteLength));
      } catch {
        continue;
      }
      const stereoFrames = Math.floor(decoded.byteLength / 4);
      if (stereoFrames < 3) continue;
      // 48 kHz stereo -> 16 kHz mono via 3-frame boxcar average (anti-aliasing decimation).
      const outLen = Math.floor(stereoFrames / 3);
      const out = new Int16Array(outLen);
      for (let i = 0; i < outLen; i += 1) {
        let acc = 0;
        for (let k = 0; k < 3; k += 1) {
          const byteIdx = (i * 3 + k) * 4;
          const l = decoded.readInt16LE(byteIdx);
          const r = decoded.readInt16LE(byteIdx + 2);
          acc += (l + r) * 0.5;
        }
        const sample = Math.max(-32768, Math.min(32767, Math.round(acc / 3)));
        out[i] = sample;
        const norm = sample / 32768;
        sumSq += norm * norm;
      }
      mono16kChunks.push(out);
      totalSamples16k += outLen;
    }
  } finally {
    decoder.delete();
  }

  if (totalSamples16k === 0) return null;
  const merged = new Int16Array(totalSamples16k);
  let cursor = 0;
  for (const chunk of mono16kChunks) {
    merged.set(chunk, cursor);
    cursor += chunk.length;
  }

  return {
    wav: encodeWavPcm16(merged, STT_SAMPLE_RATE, 1),
    durationMs: Math.round((totalSamples16k / STT_SAMPLE_RATE) * 1000),
    rms: Math.sqrt(sumSq / totalSamples16k),
  };
}

/** Resamples 16-bit mono/stereo PCM to 48 kHz interleaved stereo 16-bit PCM. */
export function resampleToDiscordStereo48k(
  pcm: Int16Array,
  sampleRate: number,
  channels: number,
): Int16Array {
  const srcFrames = Math.floor(pcm.length / channels);
  if (srcFrames === 0) return new Int16Array(0);
  if (sampleRate === DISCORD_SAMPLE_RATE && channels === DISCORD_CHANNELS) {
    return pcm;
  }
  const ratio = sampleRate / DISCORD_SAMPLE_RATE;
  const dstFrames = Math.max(1, Math.floor(srcFrames / ratio));
  const out = new Int16Array(dstFrames * DISCORD_CHANNELS);

  for (let i = 0; i < dstFrames; i += 1) {
    const pos = i * ratio;
    const idx0 = Math.min(srcFrames - 1, Math.floor(pos));
    const idx1 = Math.min(srcFrames - 1, idx0 + 1);
    const frac = pos - idx0;

    if (channels === 1) {
      const s = Math.round((pcm[idx0] ?? 0) * (1 - frac) + (pcm[idx1] ?? 0) * frac);
      out[i * 2] = s;
      out[i * 2 + 1] = s;
    } else {
      const l = Math.round(
        (pcm[idx0 * channels] ?? 0) * (1 - frac) + (pcm[idx1 * channels] ?? 0) * frac,
      );
      const r = Math.round(
        (pcm[idx0 * channels + 1] ?? 0) * (1 - frac) + (pcm[idx1 * channels + 1] ?? 0) * frac,
      );
      out[i * 2] = l;
      out[i * 2 + 1] = r;
    }
  }
  return out;
}

/** Encodes 16-bit PCM (any rate/channels) into 20 ms Discord Opus packets ready for StreamType.Opus. */
export function pcmToDiscordOpusFrames(
  pcm: Int16Array,
  sampleRate: number,
  channels: number,
): Uint8Array[] {
  const stereo = resampleToDiscordStereo48k(pcm, sampleRate, channels);
  const frameInts = DISCORD_FRAME_SAMPLES * DISCORD_CHANNELS;
  const encoder = new OpusScript(
    DISCORD_SAMPLE_RATE,
    DISCORD_CHANNELS,
    OpusScript.Application.AUDIO,
  );
  const frames: Uint8Array[] = [];
  const frameBuf = Buffer.allocUnsafe(frameInts * 2);

  try {
    for (let offset = 0; offset < stereo.length; offset += frameInts) {
      frameBuf.fill(0);
      const count = Math.min(frameInts, stereo.length - offset);
      for (let i = 0; i < count; i += 1) {
        frameBuf.writeInt16LE(stereo[offset + i] ?? 0, i * 2);
      }
      const encoded = encoder.encode(frameBuf, DISCORD_FRAME_SAMPLES);
      frames.push(new Uint8Array(encoded));
    }
    // Append 2 silent frames so Discord cleanly closes the speaking indicator.
    frameBuf.fill(0);
    for (let i = 0; i < 2; i += 1) {
      frames.push(new Uint8Array(encoder.encode(frameBuf, DISCORD_FRAME_SAMPLES)));
    }
  } finally {
    encoder.delete();
  }
  return frames;
}

/** Converts WAV bytes directly into Discord 20 ms Opus packets. */
export function wavToDiscordOpusFrames(wavBytes: Uint8Array): Uint8Array[] | null {
  const parsed = parseWavPcm(wavBytes);
  if (!parsed) return null;
  return pcmToDiscordOpusFrames(parsed.pcm, parsed.sampleRate, parsed.channels);
}

/** Creates an object-mode Readable yielding Opus packets for `createAudioResource(..., { inputType: StreamType.Opus })`. */
export function createOpusPacketStream(frames: readonly Uint8Array[]): Readable {
  let index = 0;
  return new Readable({
    objectMode: true,
    read() {
      if (index >= frames.length) {
        this.push(null);
        return;
      }
      this.push(Buffer.from(frames[index]!));
      index += 1;
    },
  });
}

/**
 * Splits a multi-sentence reply into natural spoken chunks so sentence 1 starts playing
 * immediately while subsequent sentences synthesize in parallel.
 */
export function splitSpeechSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= 130) return [clean];
  const raw = clean.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? [clean];
  const chunks: string[] = [];
  for (const part of raw) {
    const piece = part.trim();
    if (!piece) continue;
    if (chunks.length > 0 && chunks[chunks.length - 1]!.length + piece.length + 1 <= 150) {
      // Keep the first chunk snappy (<120 chars) for minimum time-to-first-audio.
      if (chunks.length > 1 || chunks[0]!.length < 60) {
        chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${piece}`;
        continue;
      }
    }
    chunks.push(piece);
  }
  return chunks.slice(0, 6);
}

let cachedSummonIntro: Uint8Array[] | null = null;
let cachedWakeChime: Uint8Array[] | null = null;
let cachedDismissShimmer: Uint8Array[] | null = null;

/**
 * Procedural 0.90s dark-sky dragon rumble + rising golden crystalline triad (48 kHz stereo Opus).
 * Prepended to Shenron's awakening greeting with zero network cost.
 */
export function generateSummonIntroFrames(): readonly Uint8Array[] {
  if (cachedSummonIntro) return cachedSummonIntro;
  const durationSec = 0.9;
  const totalFrames = Math.floor(DISCORD_SAMPLE_RATE * durationSec);
  const stereo = new Int16Array(totalFrames * DISCORD_CHANNELS);
  const notes = [293.66, 440.0, 587.33, 739.99]; // D4, A4, D5, F#5 golden triad
  for (let i = 0; i < totalFrames; i += 1) {
    const t = i / DISCORD_SAMPLE_RATE;
    const rumbleEnv = Math.sin((Math.PI * t) / durationSec) * 0.36;
    const rumble =
      (Math.sin(2 * Math.PI * 48 * t) * 0.65 +
        Math.sin(2 * Math.PI * 72 * t + 0.4) * 0.35 +
        Math.sin(2 * Math.PI * 96 * t) * 0.18) *
      rumbleEnv;

    let chimeL = 0;
    let chimeR = 0;
    for (let n = 0; n < notes.length; n += 1) {
      const onset = 0.18 + n * 0.11;
      if (t < onset) continue;
      const dt = t - onset;
      const env = Math.min(1, dt / 0.015) * Math.exp(-dt * 4.8) * 0.16;
      const freq = notes[n]!;
      const pan = n % 2 === 0 ? 0.62 : 0.38;
      const tone = Math.sin(2 * Math.PI * freq * dt) + 0.3 * Math.sin(2 * Math.PI * freq * 2 * dt);
      chimeL += tone * env * pan;
      chimeR += tone * env * (1 - pan);
    }

    const fadeOut = t > 0.76 ? Math.max(0, (durationSec - t) / 0.14) : 1;
    const l = Math.max(-0.92, Math.min(0.92, (rumble + chimeL) * fadeOut));
    const r = Math.max(-0.92, Math.min(0.92, (rumble + chimeR) * fadeOut));
    stereo[i * 2] = Math.round(l * 24_000);
    stereo[i * 2 + 1] = Math.round(r * 24_000);
  }
  cachedSummonIntro = pcmToDiscordOpusFrames(stereo, DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);
  return cachedSummonIntro;
}

/** Procedural 0.18s mystical 2-note Dragon Ball wake chime (0 ms latency). */
export function generateWakeChimeFrames(): readonly Uint8Array[] {
  if (cachedWakeChime) return cachedWakeChime;
  const durationSec = 0.18;
  const totalFrames = Math.floor(DISCORD_SAMPLE_RATE * durationSec);
  const stereo = new Int16Array(totalFrames * DISCORD_CHANNELS);
  for (let i = 0; i < totalFrames; i += 1) {
    const t = i / DISCORD_SAMPLE_RATE;
    const env1 = Math.min(1, t / 0.008) * Math.exp(-t * 22);
    const n1 = Math.sin(2 * Math.PI * 880 * t) * env1 * 0.25;
    let n2 = 0;
    if (t >= 0.055) {
      const dt = t - 0.055;
      const env2 = Math.min(1, dt / 0.008) * Math.exp(-dt * 18);
      n2 = Math.sin(2 * Math.PI * 1318.51 * dt) * env2 * 0.28;
    }
    const sample = Math.round(Math.max(-0.85, Math.min(0.85, n1 + n2)) * 22_000);
    stereo[i * 2] = sample;
    stereo[i * 2 + 1] = sample;
  }
  cachedWakeChime = pcmToDiscordOpusFrames(stereo, DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);
  return cachedWakeChime;
}

/** Procedural 0.45s descending golden shimmer when dispersing the Dragon Balls. */
export function generateDismissFrames(): readonly Uint8Array[] {
  if (cachedDismissShimmer) return cachedDismissShimmer;
  const durationSec = 0.45;
  const totalFrames = Math.floor(DISCORD_SAMPLE_RATE * durationSec);
  const stereo = new Int16Array(totalFrames * DISCORD_CHANNELS);
  const notes = [659.25, 493.88, 329.63]; // E5 -> B4 -> E4
  for (let i = 0; i < totalFrames; i += 1) {
    const t = i / DISCORD_SAMPLE_RATE;
    let sig = 0;
    for (let n = 0; n < notes.length; n += 1) {
      const onset = n * 0.09;
      if (t < onset) continue;
      const dt = t - onset;
      const env = Math.min(1, dt / 0.01) * Math.exp(-dt * 8.5) * 0.22;
      sig += Math.sin(2 * Math.PI * notes[n]! * dt) * env;
    }
    const sample = Math.round(Math.max(-0.85, Math.min(0.85, sig)) * 22_000);
    stereo[i * 2] = sample;
    stereo[i * 2 + 1] = sample;
  }
  cachedDismissShimmer = pcmToDiscordOpusFrames(stereo, DISCORD_SAMPLE_RATE, DISCORD_CHANNELS);
  return cachedDismissShimmer;
}
