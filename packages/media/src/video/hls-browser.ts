// SPDX-License-Identifier: Apache-2.0
import type Hls from "hls.js";
import type { HlsConfig } from "hls.js";
import { attachHlsPlayback, type HlsPlaybackOptions } from "./hls-playback";

export async function attachVideoHlsPlayback(
  video: HTMLVideoElement,
  options: HlsPlaybackOptions<Partial<HlsConfig>, Hls> & { decoder?: typeof Hls },
) {
  const view = video.ownerDocument?.defaultView;
  if (!view || !(video instanceof view.HTMLVideoElement))
    throw new Error("HLS playback requires a browser video element.");
  const { decoder, ...playbackOptions } = options;
  const Decoder = decoder ?? (await import("hls.js")).default;
  return attachHlsPlayback(video, Decoder, {
    ...playbackOptions,
    config: { enableWorker: false, ...options.config },
  });
}
