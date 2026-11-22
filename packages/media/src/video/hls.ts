// SPDX-License-Identifier: Apache-2.0
export * from "./hls-playback";
export { attachVideoHlsPlayback } from "./hls-browser";

export function getHlsBrowserAssetPath(): string {
  return Bun.resolveSync("hls.js", import.meta.dir).replace(/[\\/][^\\/]+$/, "/hls.min.js");
}

export async function getHlsPublicAssets() {
  const browser = getHlsBrowserAssetPath();
  const directory = browser.replace(/[\\/][^\\/]+$/, "");
  const root = directory.replace(/[\\/][^\\/]+$/, "");
  const metadata = await Bun.file(`${root}/package.json`).json();
  const owner = await Bun.file(new URL("../../package.json", import.meta.url)).json();
  if (metadata.name !== "hls.js" || metadata.version !== owner.dependencies["hls.js"])
    throw new Error("The HLS decoder differs from its pinned dependency");
  return {
    version: metadata.version as string,
    worker: `${directory}/hls.worker.js`,
    license: `${root}/LICENSE`,
  };
}
