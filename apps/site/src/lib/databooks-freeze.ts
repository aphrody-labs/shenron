// SPDX-License-Identifier: Apache-2.0
/**
 * Garde-fou synchrone partagé par les writers HTTP et les scripts databooks.
 * Façade de `createDatabooksFreezeGate` (@aphrody/shenron-db/guards, S11) :
 * - `DATABOOKS_FREEZE_FILE` défini : ce fichier fait foi ;
 * - sinon, en production, `DATABOOKS_FROZEN=false` libère explicitement les
 *   écritures sur les runtimes sans système de fichiers (Cloudflare Workers) ;
 *   `DATABOOKS_FROZEN=true` ou toute autre valeur / absence reste gelé (fail closed) ;
 * - sinon, hors production : chemin dérivé historique (`<dépôt>/.coord/FREEZE-databooks.json`).
 * Un fichier contenant `{"frozen": false}` libère explicitement les écritures.
 */
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { resolveDataPath } from "@aphrody/shenron-config/paths";
import {
  createDatabooksFreezeGate,
  DatabooksFrozenError,
  DATABOOKS_FREEZE_EXIT_CODE,
} from "@aphrody/shenron-db/guards";

export { DATABOOKS_FREEZE_EXIT_CODE, DatabooksFrozenError };

function defaultFreezeFile(): string {
  try {
    // `public` est lié vers le dépôt dans chaque release bleu/vert. Son chemin
    // réel permet donc de retrouver la racine sans l'API Bun `import.meta.dir`,
    // qui vaut `undefined` dans un bundle serveur Webpack.
    const publicDir = realpathSync(join(process.cwd(), "public"));
    return join(publicDir, "..", "..", "..", ".coord", "FREEZE-databooks.json");
  } catch {
    return join(process.cwd(), "..", "..", ".coord", "FREEZE-databooks.json");
  }
}

const production = process.env.NODE_ENV === "production";

function resolveFreezeFile(): string | null {
  const configured = process.env.DATABOOKS_FREEZE_FILE?.trim();
  if (configured) return configured;
  if (production) return null;
  return resolveDataPath("databooksFreezeFile", {
    env: process.env,
    legacyDefault: defaultFreezeFile(),
  }).path;
}

/** Fichier de gel effectif ; `null` en production sans variable (gel imposé). */
export const DATABOOKS_FREEZE_FILE: string | null = resolveFreezeFile();

const gate = createDatabooksFreezeGate({ freezeFile: DATABOOKS_FREEZE_FILE, production });

function workersEnvFreezeOverride(): { frozen: boolean; reason: string } | null {
  if (!production || DATABOOKS_FREEZE_FILE !== null) return null;
  const raw = process.env.DATABOOKS_FROZEN?.trim().toLowerCase();
  if (raw === "false") return { frozen: false, reason: "" };
  if (raw === "true") return { frozen: true, reason: "DATABOOKS_FROZEN=true" };
  return null;
}

export function databooksFreeze(): { reason: string; path: string | null } | null {
  const override = workersEnvFreezeOverride();
  if (override !== null) {
    return override.frozen ? { reason: override.reason, path: null } : null;
  }
  const state = gate.state();
  return state.frozen ? { reason: state.reason, path: state.path } : null;
}

export function assertDatabooksWritable(): void {
  const override = workersEnvFreezeOverride();
  if (override !== null) {
    if (override.frozen) {
      throw new DatabooksFrozenError({ frozen: true, reason: override.reason, path: null });
    }
    return;
  }
  gate.assertWritable();
}
