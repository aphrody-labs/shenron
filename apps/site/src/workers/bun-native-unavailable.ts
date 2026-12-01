// SPDX-License-Identifier: Apache-2.0
/**
 * Stands in for `bun:sqlite` and `bun:ffi` in the Cloudflare Workers bundle.
 *
 * These reach a local file system and a native shared library; neither exists in a Worker. The
 * features behind them (the SQLite conversation replica, the `shenron_ffi` engine) stay on the
 * kept VPS, so reaching them from the Worker is a routing mistake, not a missing polyfill.
 * Importing this module is harmless; calling into it fails with the reason.
 */
const REASON =
  "native Bun modules (bun:sqlite, bun:ffi) are unavailable on Cloudflare Workers: this workload belongs on the n3 VPS";

function unavailable(): never {
  throw new Error(REASON);
}

export class Database {
  constructor() {
    unavailable();
  }
}

export const dlopen = unavailable;
export const CString = unavailable;
export const ptr = unavailable;
export const toArrayBuffer = unavailable;
export const suffix = "";
export const FFIType = new Proxy({}, { get: () => 0 });
export default { Database, dlopen, CString, ptr, toArrayBuffer, suffix, FFIType };
