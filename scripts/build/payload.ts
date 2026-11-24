// SPDX-License-Identifier: Apache-2.0
/**
 * Self-contained zstd payload packer and public VFS validator shared by release build scripts.
 *
 * Format (before zstd): "SHENRONPAK1\n", u32 LE manifest length, manifest JSON
 * `{ entries: [{ path, size, mode }] }`, then the file bytes in manifest order.
 */
import { Database } from "bun:sqlite";
import {
  closeSync,
  openSync,
  readdirSync,
  readSync,
  statSync,
} from "node:fs";
import { join, relative, sep } from "node:path";

const MAGIC = "SHENRONPAK1\n";

export interface PackEntry {
  path: string;
  size: number;
  mode: number;
}

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile() || entry.isSymbolicLink()) yield full;
  }
}

/** Pack `sources` (archive prefix -> directory or file) into a zstd-compressed payload. */
export function pack(sources: Record<string, string>, level = 12): Uint8Array {
  const entries: PackEntry[] = [];
  const files: string[] = [];
  for (const [prefix, source] of Object.entries(sources)) {
    const isDirectory = statSync(source).isDirectory();
    for (const file of (isDirectory ? [...walk(source)] : [source]).toSorted()) {
      const stat = statSync(file);
      const rel = isDirectory ? relative(source, file).split(sep).join("/") : "";
      entries.push({
        path: [prefix, rel].filter(Boolean).join("/"),
        size: stat.size,
        mode: stat.mode & 0o777,
      });
      files.push(file);
    }
  }
  const manifest = new TextEncoder().encode(JSON.stringify({ entries }));
  const header = new Uint8Array(MAGIC.length + 4);
  header.set(new TextEncoder().encode(MAGIC));
  new DataView(header.buffer).setUint32(MAGIC.length, manifest.byteLength, true);
  const prefix = header.byteLength + manifest.byteLength;
  const raw = new Uint8Array(entries.reduce((n, entry) => n + entry.size, prefix));
  raw.set(header, 0);
  raw.set(manifest, header.byteLength);
  let offset = prefix;
  for (const [index, file] of files.entries()) {
    const size = entries[index]!.size;
    const fd = openSync(file, "r");
    try {
      let filled = 0;
      while (filled < size) {
        const n = readSync(fd, raw, offset + filled, size - filled, filled);
        if (n === 0) break;
        filled += n;
      }
      if (filled !== size || readSync(fd, new Uint8Array(1), 0, 1, size) !== 0)
        throw new Error(`${file} changed size while packing`);
    } finally {
      closeSync(fd);
    }
    offset += size;
  }
  return Bun.zstdCompressSync(raw, { level });
}

/**
 * Why a VFS database may not ship in a public payload (empty when it may): only a `public`
 * build (`scripts/data/build-vfs.ts --profile public`), without private nodes or passages, without
 * the conversations corpus, and without nodes whose bytes live outside the database.
 */
export function publicVfsProblems(path: string): string[] {
  const problems: string[] = [];
  let db: Database;
  try {
    db = new Database(path, { readonly: true });
  } catch (error) {
    return [`unreadable VFS: ${String(error)}`];
  }
  try {
    const count = (sql: string) => (db.query(sql).get() as { n: number }).n;
    const profile = (
      db.query("SELECT value FROM vfs_meta WHERE key = 'profile'").get() as { value: string } | null
    )?.value;
    if (profile !== "public") problems.push(`VFS profile is ${profile ?? "unset"}, not public`);
    const privateNodes = count("SELECT COUNT(*) AS n FROM vfs_nodes WHERE visibility <> 'public'");
    if (privateNodes) problems.push(`${privateNodes} private VFS nodes`);
    const privateDocs = count(
      "SELECT COUNT(*) AS n FROM rag_doc_attrs WHERE visibility <> 'public'",
    );
    if (privateDocs) problems.push(`${privateDocs} private RAG documents`);
    const conversations = count(
      "SELECT COUNT(*) AS n FROM rag_doc_attrs WHERE corpus = 'conversations'",
    );
    if (conversations) problems.push(`${conversations} conversation documents`);
    const embedded = count("SELECT COUNT(*) AS n FROM vfs_nodes WHERE storage = 'embedded'");
    if (embedded)
      problems.push(`${embedded} embedded nodes (rebuild the VFS without --embed-assets)`);
  } catch (error) {
    problems.push(`not a Shenron VFS: ${String(error)}`);
  } finally {
    db.close();
  }
  return problems;
}
