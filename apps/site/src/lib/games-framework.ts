// SPDX-License-Identifier: Apache-2.0
/**
 * Unified Shenron Games Framework — Full Bun + Cloudflare Workers + PostgreSQL/Hyperdrive + CDN + Binary Codecs.
 * Single source of truth unifying game catalogue, CDN archive bank, Dragon Crystal profiles,
 * card vault, and zero-copy binary format/codec inspection.
 */

export interface GameCodecSpec {
  readonly id: string;
  readonly label: string;
  readonly extensions: readonly string[];
  readonly category: "archive" | "model" | "texture" | "audio" | "container";
  readonly games: readonly string[];
  readonly magicHex: string;
  readonly description: string;
}

export interface BinaryInspectionResult {
  readonly fileName: string;
  readonly byteLength: number;
  readonly codecId: string;
  readonly codecLabel: string;
  readonly category: GameCodecSpec["category"] | "unknown";
  readonly magicAscii: string;
  readonly magicHex: string;
  readonly details: Readonly<Record<string, string | number>>;
}

export interface GamesArchiveEntry {
  readonly slug: string;
  readonly steamAppId: number | null;
  readonly title: string;
  readonly archiveFormat: string;
  readonly cdnPrefix: string;
  readonly cdnUrl: string;
  readonly fileCount: number;
  readonly totalBytes: number;
  readonly status: string;
}

export interface GamesLeaderboardProfile {
  readonly discordId: string;
  readonly username: string;
  readonly level: number;
  readonly wins: number;
  readonly losses: number;
  readonly zeni: number;
}

export interface GamesCardEntry {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly cardNumber: string;
  readonly rarity: string;
  readonly frontImageUrl: string;
  readonly power: number;
}

export interface GamesFrameworkSnapshot {
  readonly generatedAt: string;
  readonly runtime: "bun+cloudflare-workers";
  readonly storage: {
    readonly postgres: boolean;
    readonly cdnOrigin: string;
    readonly edgeCacheTtlSeconds: number;
  };
  readonly totals: {
    readonly archives: number;
    readonly indexedFiles: number;
    readonly indexedBytes: number;
    readonly cardCount: number;
    readonly cardSeriesCount: number;
    readonly playerProfiles: number;
    readonly codecs: number;
  };
  readonly archives: readonly GamesArchiveEntry[];
  readonly profiles: readonly GamesLeaderboardProfile[];
  readonly cards: readonly GamesCardEntry[];
  readonly codecs: readonly GameCodecSpec[];
}

export function computeCardPower(rarity: string, cardNumber: string): number {
  const r = rarity.toUpperCase();
  const base =
    r.includes("SCR") || r.includes("GDR")
      ? 9500
      : r.includes("SEC") || r.includes("UR") || r.includes("LR")
        ? 8200
        : r.includes("SPR") || r.includes("SR")
          ? 6800
          : r.includes("R")
            ? 4900
            : 3200;
  let hash = 0;
  for (let i = 0; i < cardNumber.length; i += 1) {
    hash = (hash * 31 + cardNumber.charCodeAt(i)) % 1500;
  }
  return base + hash;
}

export const SHENRON_GAMES_CDN_ORIGIN = "https://cdn.dragonballfr.com";

export const SHENRON_GAME_CODECS: readonly GameCodecSpec[] = [
  {
    id: "cri-cpk",
    label: "CriWare CPK Archive",
    extensions: [".cpk"],
    category: "archive",
    games: ["Dragon Ball Xenoverse", "Dragon Ball Xenoverse 2", "The Breakers"],
    magicHex: "43 50 4B 20",
    description:
      "Archive UTF/TOC CriWare (Dimps) avec décompression CRILAYLA et indexation zero-copy.",
  },
  {
    id: "ue-pak",
    label: "Unreal Engine 4/5 PAK",
    extensions: [".pak", ".utoc", ".ucas"],
    category: "archive",
    games: ["Dragon Ball FighterZ", "DBZ: Kakarot", "Sparking! ZERO", "Gekishin Squadra"],
    magicHex: "E1 12 6F 5A",
    description: "Conteneur Unreal Engine (ArcSys, CC2, Spike Chunsoft) — assets, meshes et audio.",
  },
  {
    id: "dimps-emb",
    label: "Dimps EMB Texture Pack",
    extensions: [".emb"],
    category: "texture",
    games: ["Dragon Ball Xenoverse", "Dragon Ball Xenoverse 2"],
    magicHex: "23 45 4D 42",
    description:
      "Pack de textures embarquées Dimps (DDS/BCn) utilisées par les personnages et effets Ki.",
  },
  {
    id: "dimps-emd",
    label: "Dimps EMD 3D Mesh",
    extensions: [".emd", ".esk", ".ean"],
    category: "model",
    games: ["Dragon Ball Xenoverse", "Dragon Ball Xenoverse 2"],
    magicHex: "23 45 4D 44",
    description: "Géométrie 3D squelettique Dimps convertible vers glTF/GLB pour le rendu WebGPU.",
  },
  {
    id: "gltf-glb",
    label: "glTF 2.0 Binary (GLB)",
    extensions: [".glb"],
    category: "model",
    games: ["Shenron WebGPU Viewer", "Dragon Pixel 3D"],
    magicHex: "67 6C 54 46",
    description: "Format 3D natif WebGPU streaming depuis R2 / cdn.dragonballfr.com.",
  },
  {
    id: "dds-texture",
    label: "DirectDraw Surface (DDS)",
    extensions: [".dds"],
    category: "texture",
    games: ["DBXV2", "DBFZ", "Kakarot", "Sparking! ZERO"],
    magicHex: "44 44 53 20",
    description: "Textures compressées BC1/BC3/BC7 GPU-ready avec mipmaps.",
  },
  {
    id: "cri-audio",
    label: "CriWare HCA / AWB / ACB",
    extensions: [".hca", ".awb", ".acb"],
    category: "audio",
    games: ["DBXV2", "Budokai Tenkaichi 3", "Sparking! ZERO"],
    magicHex: "41 46 53 32",
    description: "Banques audio ADX2/HCA (voix JP/FR, OST, SFX) décodables vers WebAudio/Opus.",
  },
  {
    id: "webp-sprite",
    label: "WebP / RIFF Sprite Sheet",
    extensions: [".webp"],
    category: "texture",
    games: ["Dragon Pixel", "Dragon Crystal", "Shenron CDN"],
    magicHex: "52 49 46 46",
    description: "Planches de sprites et cartes haute densité servies via Cloudflare R2.",
  },
] as const;

/** Normalize legacy/LAN CDN origins (e.g. 10.200.77.1:8800) to the public Shenron Cloudflare CDN. */
export function normalizeGameCdnUrl(origin: string | null | undefined, cdnPrefix: string): string {
  const cleanPrefix = cdnPrefix.startsWith("/") ? cdnPrefix : `/${cdnPrefix}`;
  if (!origin || /^https?:\/\/(10\.|127\.|192\.168\.|localhost)/i.test(origin.trim())) {
    return `${SHENRON_GAMES_CDN_ORIGIN}${cleanPrefix}`;
  }
  return `${origin.trim().replace(/\/+$/, "")}${cleanPrefix}`;
}

function bytesToHex(bytes: Uint8Array, max = 8): string {
  return Array.from(bytes.subarray(0, max))
    .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
    .join(" ");
}

function bytesToAscii(bytes: Uint8Array, max = 8): string {
  return Array.from(bytes.subarray(0, max))
    .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : "."))
    .join("");
}

/**
 * Zero-copy binary magic-header & codec inspector (runs identically in Bun, Cloudflare Workers, and Browser).
 */
export function inspectGameBinary(
  fileName: string,
  buffer: ArrayBuffer | Uint8Array,
): BinaryInspectionResult {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magicHex = bytesToHex(bytes, 8);
  const magicAscii = bytesToAscii(bytes, 8);
  const head4 = bytes.byteLength >= 4 ? bytesToAscii(bytes, 4) : "";
  const details: Record<string, string | number> = {};

  if (head4 === "CPK ") {
    if (bytes.byteLength >= 16) {
      details.tocFlags = view.getUint32(4, true);
      details.headerSize = view.getUint32(8, true);
    }
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "cri-cpk",
      codecLabel: "CriWare CPK Archive",
      category: "archive",
      magicAscii,
      magicHex,
      details,
    };
  }

  if (head4 === "#EMB") {
    if (bytes.byteLength >= 16) {
      details.fileCount = view.getUint32(12, true);
    }
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "dimps-emb",
      codecLabel: "Dimps EMB Texture Pack",
      category: "texture",
      magicAscii,
      magicHex,
      details,
    };
  }

  if (head4 === "#EMD") {
    if (bytes.byteLength >= 12) {
      details.endianFlag = view.getUint16(4, true);
      details.headerSize = view.getUint16(6, true);
    }
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "dimps-emd",
      codecLabel: "Dimps EMD 3D Mesh",
      category: "model",
      magicAscii,
      magicHex,
      details,
    };
  }

  if (head4 === "glTF") {
    if (bytes.byteLength >= 12) {
      details.version = view.getUint32(4, true);
      details.declaredLength = view.getUint32(8, true);
    }
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "gltf-glb",
      codecLabel: "glTF 2.0 Binary (GLB)",
      category: "model",
      magicAscii,
      magicHex,
      details,
    };
  }

  if (head4 === "DDS ") {
    if (bytes.byteLength >= 20) {
      details.height = view.getUint32(12, true);
      details.width = view.getUint32(16, true);
    }
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "dds-texture",
      codecLabel: "DirectDraw Surface (DDS)",
      category: "texture",
      magicAscii,
      magicHex,
      details,
    };
  }

  if (head4 === "AFS2" || head4.startsWith("HCA") || head4 === "@UTF") {
    if (head4 === "AFS2" && bytes.byteLength >= 12) {
      details.cueCount = view.getUint32(8, true);
    }
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "cri-audio",
      codecLabel: "CriWare HCA / AWB / ACB",
      category: "audio",
      magicAscii,
      magicHex,
      details,
    };
  }

  if (
    head4 === "RIFF" &&
    bytes.byteLength >= 12 &&
    bytesToAscii(bytes.subarray(8, 12), 4) === "WEBP"
  ) {
    details.riffSize = view.getUint32(4, true);
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "webp-sprite",
      codecLabel: "WebP / RIFF Sprite Sheet",
      category: "texture",
      magicAscii,
      magicHex,
      details,
    };
  }

  // Unreal Engine PAK magic (0x5A6F12E1) can appear in footer or header
  if (bytes.byteLength >= 4 && view.getUint32(0, true) === 0x5a6f12e1) {
    return {
      fileName,
      byteLength: bytes.byteLength,
      codecId: "ue-pak",
      codecLabel: "Unreal Engine 4/5 PAK",
      category: "archive",
      magicAscii,
      magicHex,
      details: { magic: "0x5A6F12E1" },
    };
  }

  return {
    fileName,
    byteLength: bytes.byteLength,
    codecId: "unknown",
    codecLabel: "Format binaire générique",
    category: "unknown",
    magicAscii,
    magicHex,
    details,
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 o";
  const units = ["o", "Ko", "Mo", "Go", "To"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 10 || idx === 0 ? Math.round(value) : value.toFixed(1)} ${units[idx]}`;
}
