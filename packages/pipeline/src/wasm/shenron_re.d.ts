/* tslint:disable */
/* eslint-disable */

/**
 * Decompress a CRILAYLA compressed buffer into raw uncompressed bytes.
 */
export function wasm_decompress_crilayla(compressed: Uint8Array | number[], uncompressed_size: number): Uint8Array;

/**
 * Decrypt an Easy Anti-Cheat (EAC) module payload buffer using the pure-Rust chain cipher.
 */
export function wasm_decrypt_eac_payload(encrypted: Uint8Array | number[]): Uint8Array;

/**
 * Extract a single file from a CPK archive by name (transparently decompressing CRILAYLA if needed).
 */
export function wasm_extract_cpk_file(archive_bytes: Uint8Array | number[], filename: string): Uint8Array;

/**
 * Extract printable UTF-16LE text runs from one MSG buffer without parsing its table layout.
 */
export function wasm_extract_msg_text(file_name: string, msg_bytes: Uint8Array | number[]): any;

/**
 * Retrieve the full Dragon Ball game catalog (Steam + Android) as a JavaScript object.
 */
export function wasm_get_dragon_ball_catalog(): any;

/**
 * Retrieve the source-attributed Xenoverse 3 prototype world map as JavaScript data.
 * Announced places and original prototype geometry are distinguished in each record.
 */
export function wasm_get_xenoverse3_prototype_map(): any;

/**
 * Parse a DBXV2 BAC (Battle Action Code) moveset binary file and return all moves.
 */
export function wasm_parse_bac(bac_bytes: Uint8Array | number[]): any;

/**
 * Parse a DBXV2 BDM (Battle Damage Matrix) binary file and return all damage definitions.
 */
export function wasm_parse_bdm(bdm_bytes: Uint8Array | number[]): any;

/**
 * Parse the DBXV2 CMS (Character Model Spec) roster file and return every character entry.
 */
export function wasm_parse_cms(cms_bytes: Uint8Array | number[]): any;

/**
 * Parse a DBXV2 CUS (Character Ultimate Skill) binary file and return all skills.
 */
export function wasm_parse_cus(cus_bytes: Uint8Array | number[]): any;

/**
 * Parse a DBXV2 EMA (Effect Motion Animation) binary file and return its animations and node skeleton.
 */
export function wasm_parse_ema(ema_bytes: Uint8Array | number[]): any;

/**
 * Validate a DBXV2 EMB texture archive and return its entry names and byte ranges.
 */
export function wasm_parse_emb(emb_bytes: Uint8Array | number[]): any;

/**
 * Parse a DBXV2 EMO (Effect Model Object) binary file and return its parts, EMG meshes, and node tree.
 */
export function wasm_parse_emo(emo_bytes: Uint8Array | number[]): any;

/**
 * Parse a DBXV2 MSG (Message) binary file and return localized text strings.
 */
export function wasm_parse_msg(msg_bytes: Uint8Array | number[]): any;

/**
 * Parse a DBXV2 PUP (Power-Up Parameters) binary file and return transformation multipliers.
 */
export function wasm_parse_pup(pup_bytes: Uint8Array | number[]): any;

/**
 * Scan a buffer for an Array-of-Bytes (AOB) pattern with wildcards (e.g. "48 89 5C 24 ??").
 */
export function wasm_scan_aob(data: Uint8Array | number[], pattern: string): Uint32Array;

/**
 * Scan an executable or binary buffer for Easy Anti-Cheat (EAC) check-site signatures without mutation.
 */
export function wasm_scan_eac(data: Uint8Array | number[]): any;

/**
 * Analyze a CRIWARE CPK archive in-memory and return its file table and metadata.
 */
export function wasm_triage_cpk(bytes: Uint8Array | number[]): any;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly nie_dbxv2_re_abi_version: () => number;
    readonly nie_dbxv2_re_bac_parse_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_bdm_parse_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_catalog_json: () => number;
    readonly nie_dbxv2_re_cpk_extract: (a: number, b: number, c: number, d: number) => number;
    readonly nie_dbxv2_re_cpk_list_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_cus_parse_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_free_bytes: (a: number, b: number) => void;
    readonly nie_dbxv2_re_free_string: (a: number) => void;
    readonly nie_dbxv2_re_live_battle_read: (a: number, b: bigint) => number;
    readonly nie_dbxv2_re_live_process_find: (a: number) => number;
    readonly nie_dbxv2_re_msg_parse_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_pup_parse_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_sav_parse_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_triage_json: (a: number, b: number) => number;
    readonly nie_dbxv2_re_unified_state_json: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly nie_dbxv2_re_version: () => number;
    readonly shenron_re_bac_parse_json: (a: number, b: number) => number;
    readonly shenron_re_bdm_parse_json: (a: number, b: number) => number;
    readonly shenron_re_catalog_json: () => number;
    readonly shenron_re_cpk_extract: (a: number, b: number, c: number, d: number) => number;
    readonly shenron_re_cpk_list_json: (a: number, b: number) => number;
    readonly shenron_re_cus_parse_json: (a: number, b: number) => number;
    readonly shenron_re_free_bytes: (a: number, b: number) => void;
    readonly shenron_re_free_string: (a: number) => void;
    readonly shenron_re_live_battle_read: (a: number, b: bigint) => number;
    readonly shenron_re_live_process_find: (a: number) => number;
    readonly shenron_re_msg_parse_json: (a: number, b: number) => number;
    readonly shenron_re_pup_parse_json: (a: number, b: number) => number;
    readonly shenron_re_sav_parse_json: (a: number, b: number) => number;
    readonly shenron_re_triage_json: (a: number, b: number) => number;
    readonly shenron_re_unified_state_json: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly wasm_decompress_crilayla: (a: number, b: number, c: number, d: number) => void;
    readonly wasm_decrypt_eac_payload: (a: number, b: number, c: number) => void;
    readonly wasm_extract_cpk_file: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly wasm_extract_msg_text: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly wasm_get_dragon_ball_catalog: (a: number) => void;
    readonly wasm_get_xenoverse3_prototype_map: (a: number) => void;
    readonly wasm_parse_bac: (a: number, b: number, c: number) => void;
    readonly wasm_parse_bdm: (a: number, b: number, c: number) => void;
    readonly wasm_parse_cms: (a: number, b: number, c: number) => void;
    readonly wasm_parse_cus: (a: number, b: number, c: number) => void;
    readonly wasm_parse_ema: (a: number, b: number, c: number) => void;
    readonly wasm_parse_emb: (a: number, b: number, c: number) => void;
    readonly wasm_parse_emo: (a: number, b: number, c: number) => void;
    readonly wasm_parse_msg: (a: number, b: number, c: number) => void;
    readonly wasm_parse_pup: (a: number, b: number, c: number) => void;
    readonly wasm_scan_aob: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly wasm_scan_eac: (a: number, b: number, c: number) => void;
    readonly wasm_triage_cpk: (a: number, b: number, c: number) => void;
    readonly shenron_re_abi_version: () => number;
    readonly shenron_re_version: () => number;
    readonly rust_zstd_wasm_shim_calloc: (a: number, b: number) => number;
    readonly rust_zstd_wasm_shim_free: (a: number) => void;
    readonly rust_zstd_wasm_shim_malloc: (a: number) => number;
    readonly rust_zstd_wasm_shim_memcmp: (a: number, b: number, c: number) => number;
    readonly rust_zstd_wasm_shim_memcpy: (a: number, b: number, c: number) => number;
    readonly rust_zstd_wasm_shim_memmove: (a: number, b: number, c: number) => number;
    readonly rust_zstd_wasm_shim_memset: (a: number, b: number, c: number) => number;
    readonly rust_zstd_wasm_shim_qsort: (a: number, b: number, c: number, d: number) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
