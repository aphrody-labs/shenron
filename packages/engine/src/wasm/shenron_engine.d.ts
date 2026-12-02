/* tslint:disable */
/* eslint-disable */

/**
 * WebAssembly wrapper around the 2D vector canvas.
 */
export class CanvasEngineWasm {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Clears the canvas with an RGBA color.
     */
    clear(r: number, g: number, b: number, a: number): void;
    /**
     * Draws a procedural manga speech bubble.
     */
    draw_speech_bubble(x: number, y: number, w: number, h: number, kind_str: string, tip_x: number, tip_y: number): void;
    /**
     * Draws text with horizontal or vertical typesetting.
     */
    draw_text(text: string, x: number, y: number, font_size: number, vertical: boolean): void;
    /**
     * Fills an axis-aligned rectangle.
     */
    fill_rect(x: number, y: number, w: number, h: number, r: number, g: number, b: number, a: number): void;
    /**
     * Returns a copy of the RGBA pixel buffer.
     */
    get_pixel_data(): Uint8Array;
    /**
     * Creates a new WASM canvas surface.
     */
    static new(width: number, height: number): CanvasEngineWasm;
}

/**
 * A real indexed, textured GLB mesh rendered through the shared cel-shading pipeline.
 */
export class GlbModelWasm {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Explicit camera controls: azimuth/elevation in radians and a bounded zoom factor.
     */
    camera(azimuth: number, elevation: number, zoom: number): void;
    frame(_time: number, _tilt_x: number, _tilt_y: number): boolean;
    resize(width: number, height: number): void;
}

/**
 * Browser WebGPU renderer of a manga page staged in 3D (`render::manga_scene`).
 */
export class MangaSceneWasm {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Draws one frame at `time` seconds with the pointer `tilt`; `false` once the device is lost.
     */
    frame(time: number, tilt_x: number, tilt_y: number): boolean;
    /**
     * Whether the WebGPU device was lost.
     */
    isLost(): boolean;
    /**
     * Detected panels, flat `x, y, w, h` in page uv, in reading order.
     */
    panels(): Float32Array;
    /**
     * Reconfigures the surface after the canvas backing size changed.
     */
    resize(width: number, height: number): void;
}

/**
 * Browser WebGPU renderer of a Toriyama 3D model (`render::toriyama3d`).
 *
 * JavaScript owns the frame loop (visibility, reduced motion, pointer); each `frame` call
 * draws one image. Without WebGPU, `createToriyamaModel` rejects and the caller keeps its SVG.
 */
export class ToriyamaModelWasm {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Draws one frame at `time` seconds with the pointer `tilt`. Returns `false` once the
     * device is lost: the caller then falls back.
     */
    frame(time: number, tilt_x: number, tilt_y: number): boolean;
    /**
     * Whether the WebGPU device was lost.
     */
    isLost(): boolean;
    /**
     * Reconfigures the surface after the canvas backing size changed.
     */
    resize(width: number, height: number): void;
}

/**
 * A posed, animated DBXV2 character on a WebGPU canvas. JavaScript owns the frame loop.
 */
export class Xv2CharacterWasm {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Names of the animations, in slot order of [`Self::play`].
     */
    animations(): string[];
    /**
     * Azimuth/elevation in radians and a zoom factor in `[0.5, 3]`.
     */
    camera(azimuth: number, elevation: number, zoom: number): void;
    /**
     * Draws the pose at `time` seconds. `false` when the surface is unusable.
     */
    frame(time: number): boolean;
    /**
     * Loads the character's `.bac`; returns the ids of the actions it can play.
     */
    loadActions(bytes: Uint8Array | number[]): Uint32Array;
    /**
     * Plays a `.bac` action once, then returns to the looping animation.
     */
    playAction(id: number): boolean;
    /**
     * Loops the animation at `index` of [`Self::animations`].
     */
    play(index: number): boolean;
    resize(width: number, height: number): void;
}

/**
 * Two real fighters facing each other; their `.bac` actions land through their `.bdm`.
 */
export class Xv2DuelWasm {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Playable `.bac` action ids of `player` (0 or 1).
     */
    actions(player: number): Uint32Array;
    /**
     * Starts action `id` for `player`; refused while stunned or mid-action/skill.
     */
    attack(player: number, id: number): boolean;
    camera(azimuth: number, elevation: number, zoom: number): void;
    /**
     * Distance between the fighters, in metres.
     */
    distance(): number;
    /**
     * Advances the duel to `time` seconds and draws it.
     */
    frame(time: number): boolean;
    /**
     * Hits landed since the duel started.
     */
    hits(): number;
    hp(player: number): number;
    /**
     * Loads a skill's own `.ean` and `.bac` (e.g. `data/skill/SPA/004_GOK_GKD/
     * 004_GOK_GKD.{ean,bac}`, a Kamehameha) for `player`; returns its playable action ids.
     */
    loadSkill(player: number, ean_bytes: Uint8Array | number[], bac_bytes: Uint8Array | number[]): Uint32Array;
    /**
     * Plays action `id` of `player`'s loaded skill once, animated from the skill's own
     * `.ean` rather than the character's. The skill's own hitboxes, if any, are not yet
     * resolved (see [`crate::xv2_fighter::Fighter::start_skill`]).
     */
    playSkill(player: number, id: number): boolean;
    /**
     * Whether `player` can act (not stunned, no action in progress).
     */
    ready(player: number): boolean;
    resize(width: number, height: number): void;
    /**
     * Moves `player` toward (positive) or away from (negative) the opponent.
     */
    walk(player: number, metres: number): void;
}

/**
 * An original DBXV2 stage, uploaded without recentering individual NSK pieces.
 */
export class Xv2WorldWasm {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    actorActions(): Uint32Array;
    actorAttack(id: number): boolean;
    actorCanWalk(): boolean;
    actorInput(forward: number, strafe: number, yaw: number): boolean;
    actorPlace(x: number, y: number, z: number, yaw: number): boolean;
    actorPosition(): Float32Array;
    /**
     * Bounds in the stage's original coordinate system, min then max.
     */
    bounds(): Float32Array;
    /**
     * A free camera, not an orbit around an auto-normalized model.
     */
    camera(x: number, y: number, z: number, yaw: number, pitch: number): void;
    clearActor(): void;
    /**
     * CPU durations and submitted work only; no GPU completion or display-rate claim.
     */
    frameStats(): any;
    frame(time: number): boolean;
    resize(width: number, height: number): void;
    setActor(files: any, idle_name: string, walk_name: string | null | undefined, speed: number): void;
    textureProfile(): any;
}

export function createGlbModel(canvas: HTMLCanvasElement, bytes: Uint8Array | number[]): Promise<GlbModelWasm>;

/**
 * Segments the page (`rgba`, `width × height`, an authorised scan, full resolution) into panels,
 * box-filters its texture to `texture_side` pixels and opens its 3D scene on `canvas`. Without
 * WebGPU it rejects and the caller keeps the flat page.
 */
export function createMangaScene(canvas: HTMLCanvasElement, rgba: Uint8Array | number[], width: number, height: number, texture_side: number): Promise<MangaSceneWasm>;

/**
 * Opens a WebGPU device on `canvas` and prepares `model` (`dragon-ball` or `kinto-un`) from its
 * flat measured `params` (see `DragonBallUniforms::from_params`, `KintoUnUniforms::from_params`).
 */
export function createToriyamaModel(canvas: HTMLCanvasElement, model: string, params: Float32Array | number[]): Promise<ToriyamaModelWasm>;

/**
 * Parses every file, decodes textures and uploads the character. `parts` is an array of
 * `{ emd, emb?, emm?, dyt? }` byte arrays.
 */
export function createXv2Character(canvas: HTMLCanvasElement, esk: Uint8Array | number[], ean: Uint8Array | number[], parts: Array<any>): Promise<Xv2CharacterWasm>;

/**
 * `a` and `b` are `{ esk, ean, parts, bac?, bdm? }` (parts as for `createXv2Character`).
 */
export function createXv2Duel(canvas: HTMLCanvasElement, a: any, b: any): Promise<Xv2DuelWasm>;

export function createXv2World(canvas: HTMLCanvasElement, parts: Array<any>): Promise<Xv2WorldWasm>;

/**
 * Inspect original animation names without creating GPU resources.
 */
export function inspectXv2Animations(bytes: Uint8Array): any;

/**
 * Parse and compose original FMP layout placements without allocating a GPU.
 */
export function inspectXv2StageLayout(bytes: Uint8Array, lod_index?: number | null): any;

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
    readonly __wbg_canvasenginewasm_free: (a: number, b: number) => void;
    readonly __wbg_glbmodelwasm_free: (a: number, b: number) => void;
    readonly __wbg_mangascenewasm_free: (a: number, b: number) => void;
    readonly __wbg_toriyamamodelwasm_free: (a: number, b: number) => void;
    readonly __wbg_xv2characterwasm_free: (a: number, b: number) => void;
    readonly __wbg_xv2duelwasm_free: (a: number, b: number) => void;
    readonly __wbg_xv2worldwasm_free: (a: number, b: number) => void;
    readonly canvasenginewasm_clear: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly canvasenginewasm_draw_speech_bubble: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => void;
    readonly canvasenginewasm_draw_text: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly canvasenginewasm_fill_rect: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => void;
    readonly canvasenginewasm_get_pixel_data: (a: number) => [number, number];
    readonly canvasenginewasm_new: (a: number, b: number) => number;
    readonly createGlbModel: (a: any, b: number, c: number) => any;
    readonly createMangaScene: (a: any, b: number, c: number, d: number, e: number, f: number) => any;
    readonly createToriyamaModel: (a: any, b: number, c: number, d: number, e: number) => any;
    readonly createXv2Character: (a: any, b: number, c: number, d: number, e: number, f: any) => any;
    readonly createXv2Duel: (a: any, b: any, c: any) => any;
    readonly createXv2World: (a: any, b: any) => any;
    readonly glbmodelwasm_camera: (a: number, b: number, c: number, d: number) => void;
    readonly glbmodelwasm_frame: (a: number, b: number, c: number, d: number) => number;
    readonly glbmodelwasm_resize: (a: number, b: number, c: number) => void;
    readonly inspectXv2Animations: (a: any) => [number, number, number];
    readonly inspectXv2StageLayout: (a: any, b: number) => [number, number, number];
    readonly mangascenewasm_frame: (a: number, b: number, c: number, d: number) => number;
    readonly mangascenewasm_isLost: (a: number) => number;
    readonly mangascenewasm_panels: (a: number) => [number, number];
    readonly mangascenewasm_resize: (a: number, b: number, c: number) => void;
    readonly toriyamamodelwasm_frame: (a: number, b: number, c: number, d: number) => number;
    readonly toriyamamodelwasm_isLost: (a: number) => number;
    readonly toriyamamodelwasm_resize: (a: number, b: number, c: number) => void;
    readonly wasm_decompress_crilayla: (a: number, b: number, c: number) => [number, number, number, number];
    readonly wasm_decrypt_eac_payload: (a: number, b: number) => [number, number];
    readonly wasm_extract_cpk_file: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly wasm_extract_msg_text: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly wasm_get_dragon_ball_catalog: () => [number, number, number];
    readonly wasm_get_xenoverse3_prototype_map: () => [number, number, number];
    readonly wasm_parse_bac: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_bdm: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_cms: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_cus: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_ema: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_emb: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_emo: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_msg: (a: number, b: number) => [number, number, number];
    readonly wasm_parse_pup: (a: number, b: number) => [number, number, number];
    readonly wasm_scan_aob: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly wasm_scan_eac: (a: number, b: number) => [number, number, number];
    readonly wasm_triage_cpk: (a: number, b: number) => [number, number, number];
    readonly xv2characterwasm_animations: (a: number) => [number, number];
    readonly xv2characterwasm_camera: (a: number, b: number, c: number, d: number) => void;
    readonly xv2characterwasm_frame: (a: number, b: number) => number;
    readonly xv2characterwasm_loadActions: (a: number, b: number, c: number) => [number, number, number, number];
    readonly xv2characterwasm_play: (a: number, b: number) => number;
    readonly xv2characterwasm_playAction: (a: number, b: number) => number;
    readonly xv2characterwasm_resize: (a: number, b: number, c: number) => void;
    readonly xv2duelwasm_actions: (a: number, b: number) => [number, number];
    readonly xv2duelwasm_attack: (a: number, b: number, c: number) => number;
    readonly xv2duelwasm_camera: (a: number, b: number, c: number, d: number) => void;
    readonly xv2duelwasm_distance: (a: number) => number;
    readonly xv2duelwasm_frame: (a: number, b: number) => number;
    readonly xv2duelwasm_hits: (a: number) => number;
    readonly xv2duelwasm_hp: (a: number, b: number) => number;
    readonly xv2duelwasm_loadSkill: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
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
    readonly shenron_re_live_battle_read: (a: number, b: bigint) => number;
    readonly shenron_re_live_process_find: (a: number) => number;
    readonly shenron_re_msg_parse_json: (a: number, b: number) => number;
    readonly shenron_re_pup_parse_json: (a: number, b: number) => number;
    readonly shenron_re_sav_parse_json: (a: number, b: number) => number;
    readonly shenron_re_triage_json: (a: number, b: number) => number;
    readonly shenron_re_unified_state_json: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly xv2duelwasm_playSkill: (a: number, b: number, c: number) => number;
    readonly xv2duelwasm_ready: (a: number, b: number) => number;
    readonly xv2duelwasm_resize: (a: number, b: number, c: number) => void;
    readonly xv2duelwasm_walk: (a: number, b: number, c: number) => void;
    readonly xv2worldwasm_actorActions: (a: number) => [number, number];
    readonly xv2worldwasm_actorAttack: (a: number, b: number) => number;
    readonly xv2worldwasm_actorCanWalk: (a: number) => number;
    readonly xv2worldwasm_actorInput: (a: number, b: number, c: number, d: number) => number;
    readonly xv2worldwasm_actorPlace: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly xv2worldwasm_actorPosition: (a: number) => [number, number];
    readonly xv2worldwasm_bounds: (a: number) => [number, number];
    readonly xv2worldwasm_camera: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly xv2worldwasm_clearActor: (a: number) => void;
    readonly xv2worldwasm_frame: (a: number, b: number) => number;
    readonly xv2worldwasm_frameStats: (a: number) => [number, number, number];
    readonly xv2worldwasm_resize: (a: number, b: number, c: number) => void;
    readonly xv2worldwasm_setActor: (a: number, b: any, c: number, d: number, e: number, f: number, g: number) => [number, number];
    readonly xv2worldwasm_textureProfile: (a: number) => [number, number, number];
    readonly shenron_re_free_bytes: (a: number, b: number) => void;
    readonly shenron_re_free_string: (a: number) => void;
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
    readonly wasm_bindgen_50ee00c546abba67___convert__closures_____invoke___js_sys_687ddba6e34c15b___Function_fn_wasm_bindgen_50ee00c546abba67___JsValue_____wasm_bindgen_50ee00c546abba67___sys__Undefined___js_sys_687ddba6e34c15b___Function_fn_wasm_bindgen_50ee00c546abba67___JsValue_____wasm_bindgen_50ee00c546abba67___sys__Undefined_______true_: (a: number, b: number, c: any, d: any) => void;
    readonly wasm_bindgen_50ee00c546abba67___convert__closures_____invoke___wasm_bindgen_50ee00c546abba67___JsValue__core_d941ad8722425d2e___result__Result_____wasm_bindgen_50ee00c546abba67___JsError___true_: (a: number, b: number, c: any) => [number, number];
    readonly wasm_bindgen_50ee00c546abba67___convert__closures_____invoke___wasm_bindgen_50ee00c546abba67___sys__JsNullable_wgpu_64c482ef119caad4___backend__webgpu__webgpu_sys__gen_GpuError__GpuError___core_d941ad8722425d2e___result__Result_____wasm_bindgen_50ee00c546abba67___JsError___true_: (a: number, b: number, c: any) => [number, number];
    readonly wasm_bindgen_50ee00c546abba67___convert__closures_____invoke___wasm_bindgen_50ee00c546abba67___sys__JsNullable_wgpu_64c482ef119caad4___backend__webgpu__webgpu_sys__gen_GpuError__GpuError___core_d941ad8722425d2e___result__Result_____wasm_bindgen_50ee00c546abba67___JsError___true__79: (a: number, b: number, c: any) => [number, number];
    readonly wasm_bindgen_50ee00c546abba67___convert__closures_____invoke___wasm_bindgen_50ee00c546abba67___sys__JsNullable_wgpu_64c482ef119caad4___backend__webgpu__webgpu_sys__gen_GpuError__GpuError___core_d941ad8722425d2e___result__Result_____wasm_bindgen_50ee00c546abba67___JsError___true__80: (a: number, b: number, c: any) => [number, number];
    readonly wasm_bindgen_50ee00c546abba67___convert__closures_____invoke___wgpu_64c482ef119caad4___backend__webgpu__webgpu_sys__gen_GpuDeviceLostInfo__GpuDeviceLostInfo______true_: (a: number, b: number, c: any) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_destroy_closure: (a: number, b: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __externref_drop_slice: (a: number, b: number) => void;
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
