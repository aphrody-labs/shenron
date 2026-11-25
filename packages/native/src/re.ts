// SPDX-License-Identifier: Apache-2.0
//
// Bun `bun:ffi` binding for the pure Rust DBXV2 reverse engineering engine (crate `shenron-re`).
// Exposes binary triage, CPK archive extraction, BAC/BDM/CUS/PUP/MSG decoders, and SAV inspection.

import { CString, dlopen, FFIType, ptr, suffix, toArrayBuffer, type Pointer } from "bun:ffi";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

export const SHENRON_RE_ABI_VERSION = 1;

export const SHENRON_RE_SYMBOLS = {
  shenron_re_abi_version: {
    args: [],
    returns: FFIType.u32,
  },
  shenron_re_version: {
    args: [],
    returns: FFIType.cstring,
  },
  shenron_re_free_string: {
    args: [FFIType.ptr],
    returns: FFIType.void,
  },
  shenron_re_free_bytes: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.void,
  },
  shenron_re_triage_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_cpk_list_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_cpk_extract: {
    args: [FFIType.ptr, FFIType.u64, FFIType.cstring, FFIType.ptr],
    returns: FFIType.ptr,
  },
  shenron_re_bac_parse_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_bdm_parse_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_cus_parse_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_pup_parse_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_msg_parse_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_sav_parse_json: {
    args: [FFIType.ptr, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_catalog_json: {
    args: [],
    returns: FFIType.ptr,
  },
  shenron_re_live_process_find: {
    args: [FFIType.cstring],
    returns: FFIType.ptr,
  },
  shenron_re_live_battle_read: {
    args: [FFIType.u32, FFIType.u64],
    returns: FFIType.ptr,
  },
  shenron_re_unified_state_json: {
    args: [
      FFIType.ptr,
      FFIType.u64,
      FFIType.ptr,
      FFIType.u64,
      FFIType.ptr,
      FFIType.u64,
      FFIType.ptr,
      FFIType.u64,
      FFIType.u32,
    ],
    returns: FFIType.ptr,
  },
} as const;

export type ShenronReLibrary = ReturnType<typeof dlopen<typeof SHENRON_RE_SYMBOLS>>;
type PointerReturn = Pointer | bigint | null;

const ENCODER = new TextEncoder();

let activeLib: ShenronReLibrary | undefined;
let activeLibPath: string | undefined;

function cstr(text: string, label: string): Uint8Array {
  if (typeof text !== "string" || text.includes("\0")) {
    throw new TypeError(`${label} must be a string without NUL characters`);
  }
  return ENCODER.encode(`${text}\0`);
}

function sliceArgs(data: Uint8Array | undefined): [Pointer | null, bigint] {
  if (!data || data.byteLength === 0) return [null, 0n];
  return [ptr(data), BigInt(data.byteLength)];
}

function toPointer(returned: PointerReturn, operation: string): Pointer | null {
  if (returned === null || returned === 0 || returned === 0n) return null;
  const address = typeof returned === "bigint" ? Number(returned) : returned;
  if (!Number.isSafeInteger(address) || address <= 0) {
    throw new Error(`${operation} returned an unrepresentable pointer`);
  }
  return address as Pointer;
}

function checkUint32(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xffff_ffff) {
    throw new RangeError(`${label} must be a uint32 integer`);
  }
  return value;
}

function checkAddress(address: bigint | number): bigint {
  if (typeof address === "bigint") {
    if (address < 0n || address > 0xffff_ffff_ffff_ffffn) {
      throw new RangeError("address must be a valid uint64");
    }
    return address;
  }
  if (!Number.isSafeInteger(address) || address < 0) {
    throw new RangeError("address must be a non-negative safe integer or bigint");
  }
  return BigInt(address);
}

/** Resolve candidate locations for libshenron_re. */
export function resolveShenronReLibraryPath(): string | undefined {
  if (process.env.SHENRON_RE_LIB && existsSync(process.env.SHENRON_RE_LIB)) {
    return process.env.SHENRON_RE_LIB;
  }

  const prefix = process.platform === "win32" ? "" : "lib";
  const libNames = [`${prefix}shenron_re.${suffix}`, `${prefix}aphrody_re.${suffix}`];
  const repoRoot = resolve(import.meta.dir, "../../..");
  const candidates: string[] = [];
  for (const libName of libNames) {
    candidates.push(
      join(repoRoot, "target/production", libName),
      join(repoRoot, "target/release", libName),
      join(repoRoot, "target/debug", libName),
      join(import.meta.dir, "../native", libName),
      join("/opt/shenron/current/native", libName),
      join("/usr/local/lib", libName),
    );
  }

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

/** Open or return the cached Bun FFI handle for shenron-re. */
export function getShenronReLibrary(): ShenronReLibrary {
  if (activeLib) return activeLib;

  const override = process.env.SHENRON_RE_LIB;
  if (override && !existsSync(override)) {
    throw new Error(`SHENRON_RE_LIB points to a missing file: ${override}`);
  }

  const libPath = resolveShenronReLibraryPath();
  if (!libPath) {
    throw new Error(
      `Could not locate libshenron_re.${suffix}. Build it with 'cargo build -p shenron-re' or set SHENRON_RE_LIB.`,
    );
  }

  let opened: ShenronReLibrary;
  try {
    opened = dlopen(libPath, SHENRON_RE_SYMBOLS);
  } catch (error) {
    throw new Error(
      `Unable to load shenron-re at ${libPath} (this process is ${process.platform}-${process.arch}): ${String(error)}`,
      { cause: error },
    );
  }

  const abi = opened.symbols.shenron_re_abi_version();
  if (abi !== SHENRON_RE_ABI_VERSION) {
    opened.close();
    throw new Error(
      `shenron-re ABI mismatch at ${libPath}: expected ${SHENRON_RE_ABI_VERSION}, found ${abi}`,
    );
  }

  activeLib = opened;
  activeLibPath = libPath;
  return activeLib;
}

export function getShenronReLibraryPath(): string | undefined {
  return activeLibPath;
}

/** Convert a raw pointer to a JSON string returned by Rust and safely free it. */
function readJsonAndFree<T>(lib: ShenronReLibrary, returned: PointerReturn, operation: string): T {
  const rawPtr = toPointer(returned, operation);
  if (!rawPtr) {
    throw new Error(`${operation} returned a null pointer`);
  }
  let text: string;
  try {
    text = new CString(rawPtr).toString();
  } finally {
    lib.symbols.shenron_re_free_string(rawPtr);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`${operation} returned invalid JSON: ${String(error)}`, { cause: error });
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "error" in parsed) {
    const errValue = (parsed as { error?: unknown }).error;
    throw new Error(`shenron-re ${operation} error: ${String(errValue)}`);
  }
  return parsed as T;
}

/** Get the ABI version of the loaded shenron-re library. */
export function reAbiVersion(): number {
  return getShenronReLibrary().symbols.shenron_re_abi_version();
}

/** Get the crate version of the loaded shenron-re library. */
export function reVersion(): string {
  const returned: unknown = getShenronReLibrary().symbols.shenron_re_version();
  if (returned === null || returned === undefined) {
    throw new Error("shenron_re_version returned a null pointer");
  }
  if (typeof returned === "object" && "ptr" in returned && !(returned as { ptr?: unknown }).ptr) {
    throw new Error("shenron_re_version returned a null pointer");
  }
  return String(returned);
}

/** Triage a binary buffer (PE headers, CPK signature, savegame detection). */
export function reTriage(data: Uint8Array): {
  size_bytes: number;
  is_pe: boolean;
  is_cpk: boolean;
  is_sav: boolean;
} {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_triage_json(dataPtr, dataLen);
  return readJsonAndFree(lib, raw, "shenron_re_triage_json");
}

export interface CpkFileEntry {
  id: number;
  name: string;
  directory?: string;
  file_size: number;
  extract_size: number;
  offset: number;
  is_compressed: boolean;
}

/** List all entries in a CRIWARE CPK archive. */
export function reListCpk(data: Uint8Array): CpkFileEntry[] {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_cpk_list_json(dataPtr, dataLen);
  return readJsonAndFree<CpkFileEntry[]>(lib, raw, "shenron_re_cpk_list_json");
}

/** Extract a single file from a CPK archive by name into an owned Uint8Array. */
export function reExtractCpkFile(archive: Uint8Array, filename: string): Uint8Array | null {
  const filenameCstr = cstr(filename, "filename");
  const [archivePtr, archiveLen] = sliceArgs(archive);
  const lib = getShenronReLibrary();
  const outLenBuf = new BigUint64Array(1);

  const outPtr = lib.symbols.shenron_re_cpk_extract(
    archivePtr,
    archiveLen,
    filenameCstr,
    ptr(outLenBuf),
  );

  const rawPtr = toPointer(outPtr, "shenron_re_cpk_extract");
  if (!rawPtr) return null;

  const rawLen = outLenBuf[0] ?? 0n;
  try {
    if (rawLen === 0n) return new Uint8Array(0);
    if (rawLen > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new RangeError("shenron_re_cpk_extract returned an unrepresentable byte length");
    }
    const len = Number(rawLen);
    const extracted = new Uint8Array(len);
    const src = new Uint8Array(toArrayBuffer(rawPtr, 0, len));
    extracted.set(src);
    return extracted;
  } finally {
    lib.symbols.shenron_re_free_bytes(rawPtr, rawLen);
  }
}

/** Parse BAC moveset binary and return moves. */
export function reParseBac(data: Uint8Array): unknown {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_bac_parse_json(dataPtr, dataLen);
  return readJsonAndFree(lib, raw, "shenron_re_bac_parse_json");
}

/** Parse BDM damage matrix binary. */
export function reParseBdm(data: Uint8Array): unknown {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_bdm_parse_json(dataPtr, dataLen);
  return readJsonAndFree(lib, raw, "shenron_re_bdm_parse_json");
}

/** Parse CUS skill table binary. */
export function reParseCus(data: Uint8Array): unknown {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_cus_parse_json(dataPtr, dataLen);
  return readJsonAndFree(lib, raw, "shenron_re_cus_parse_json");
}

/** Parse PUP transformation multipliers binary. */
export function reParsePup(data: Uint8Array): unknown {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_pup_parse_json(dataPtr, dataLen);
  return readJsonAndFree(lib, raw, "shenron_re_pup_parse_json");
}

/** Parse MSG localized text binary. */
export function reParseMsg(data: Uint8Array): unknown {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_msg_parse_json(dataPtr, dataLen);
  return readJsonAndFree(lib, raw, "shenron_re_msg_parse_json");
}

export interface Dxbv2Cac {
  slot: number;
  name: string;
  race_id: number;
  race_name: string;
  voice: number;
  body_shape: number;
  level: number;
  experience: number;
  attribute_points: number;
  health: number;
  ki: number;
  stamina: number;
  basic_atk: number;
  strike_super: number;
  blast_super: number;
}

export interface Dxbv2Save {
  is_encrypted_envelope: boolean;
  signature: string;
  zeni: number;
  tp_medals: number;
  active_cacs_count: number;
  cacs: Dxbv2Cac[];
}

/** Parse decrypted DBXV2 savegame body. */
export function reParseSave(data: Uint8Array): Dxbv2Save {
  const [dataPtr, dataLen] = sliceArgs(data);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_sav_parse_json(dataPtr, dataLen);
  return readJsonAndFree<Dxbv2Save>(lib, raw, "shenron_re_sav_parse_json");
}

/** Get the built-in Dragon Ball video game catalog. */
export function reCatalog(): unknown {
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_catalog_json();
  return readJsonAndFree(lib, raw, "shenron_re_catalog_json");
}

export interface LiveProcessFindResult {
  found: boolean;
  pid?: number;
  base_address?: string;
  regions_count?: number;
}

export interface LiveBattleCharacter {
  address: number;
  character_id: number;
  costume_id: number;
  current_hp: number;
  max_hp: number;
  current_ki: number;
  max_ki: number;
  current_stamina: number;
  max_stamina: number;
  transform_state: number;
}

export interface ResolvedSkill {
  id: number;
  name: string;
  category: string;
  ki_cost: number;
  total_hits: number;
  base_damage: number;
}

export interface UnifiedCharacterProfile {
  cac: Dxbv2Cac;
  super_skills: ResolvedSkill[];
  ultimate_skills: ResolvedSkill[];
  evasive_skills: ResolvedSkill[];
  awoken_skill?: ResolvedSkill;
  live_status?: LiveBattleCharacter;
}

export interface Dbxv2UnifiedState {
  game_title: string;
  steam_app_id: number;
  timestamp: string;
  save_overview?: {
    signature: string;
    zeni: number;
    tp_medals: number;
    total_cacs: number;
  };
  characters: UnifiedCharacterProfile[];
  binary_re?: {
    executable_path: string;
    size_bytes: number;
    is_pe: boolean;
    header_entropy: number;
    total_analyzed_functions: number;
    sample_functions: Array<{
      va: string;
      name: string;
      return_type: string;
      size: number;
    }>;
  };
  live_wine?: {
    pid: number;
    process_name: string;
    base_address: string;
    mapped_regions_count: number;
    active_combatant?: LiveBattleCharacter;
  };
}

/** Find running process (e.g. DBXV2.exe under Wine) and inspect its memory maps. */
export function reLiveProcessFind(processName: string): LiveProcessFindResult {
  const nameCstr = cstr(processName, "processName");
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_live_process_find(nameCstr);
  return readJsonAndFree<LiveProcessFindResult>(lib, raw, "shenron_re_live_process_find");
}

/** Read live combat telemetry from process memory. */
export function reLiveBattleRead(pid: number, address: bigint | number): LiveBattleCharacter {
  const safePid = checkUint32(pid, "pid");
  const safeAddress = checkAddress(address);
  const lib = getShenronReLibrary();
  const raw = lib.symbols.shenron_re_live_battle_read(safePid, safeAddress);
  return readJsonAndFree<LiveBattleCharacter>(lib, raw, "shenron_re_live_battle_read");
}

/** Synthesize unified Xenoverse 2 state across save, assets, RE and live memory. */
export function reUnifiedState(options: {
  saveData?: Uint8Array;
  cusData?: Uint8Array;
  bacData?: Uint8Array;
  bdmData?: Uint8Array;
  pid?: number;
}): Dbxv2UnifiedState {
  const pid = checkUint32(options.pid ?? 0, "pid");
  const [savePtr, saveLen] = sliceArgs(options.saveData);
  const [cusPtr, cusLen] = sliceArgs(options.cusData);
  const [bacPtr, bacLen] = sliceArgs(options.bacData);
  const [bdmPtr, bdmLen] = sliceArgs(options.bdmData);
  const lib = getShenronReLibrary();

  const raw = lib.symbols.shenron_re_unified_state_json(
    savePtr,
    saveLen,
    cusPtr,
    cusLen,
    bacPtr,
    bacLen,
    bdmPtr,
    bdmLen,
    pid,
  );
  return readJsonAndFree<Dbxv2UnifiedState>(lib, raw, "shenron_re_unified_state_json");
}
