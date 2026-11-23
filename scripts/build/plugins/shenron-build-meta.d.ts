// SPDX-License-Identifier: Apache-2.0
declare module "shenron:build-meta" {
  import type { ShenronBuildMeta } from "./shenron-aot-plugin";

  export const version: ShenronBuildMeta["version"];
  export const sha: ShenronBuildMeta["sha"];
  export const mode: ShenronBuildMeta["mode"];
  export const target: ShenronBuildMeta["target"];
  export const builtAt: ShenronBuildMeta["builtAt"];
  export const buildMeta: ShenronBuildMeta;
  export default buildMeta;
}
