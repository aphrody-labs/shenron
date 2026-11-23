/**
 * rag-answer.ts — Conversational RAG answer grounded on retrieved hits.
 */
import { generateLlmAnswer } from "./llm";
import type { RagHit } from "./rag";

/** Whis persona answer grounded on retrieved facts. */
export async function generateAnswer(query: string, hits: RagHit[]): Promise<string> {
  return generateLlmAnswer(query, hits, "whis");
}
