// SPDX-License-Identifier: Apache-2.0
import "server-only";
import type { QuizQuestion } from "./knowledge-quiz-bank";
import extendedJson from "./knowledge-quiz-bank-extended.json";

/**
 * Extended verified Dragon Ball knowledge quiz bank (800 curated questions).
 * Covers DB, DBZ, DBS, DBGT, Daima, Dr. Slump/Jaco/Neko Majin, Games/SDBH, Interviews & Databooks/WSJ/V-Jump.
 */
export const KNOWLEDGE_QUIZ_BANK_EXTENDED: readonly QuizQuestion[] =
  extendedJson as unknown as readonly QuizQuestion[];
