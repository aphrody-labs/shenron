// SPDX-License-Identifier: Apache-2.0
/**
 * Living voice-channel sanctuary state & AI bridge for Discord voice channels.
 *
 * When a member invokes Shenron inside a voice channel (`/voc action:invoquer`), this registry
 * keeps the agent awake in that channel's text chat until dismissed (or after idle expiry),
 * combining Shenron's canonical RAG with ZeroClaw Gateway (when `SHENRON_ZEROCLAW_URL` is set)
 * and falling back transparently to Shenron's grounded LLM (`generateLlmAnswer`).
 */
import type { PersonaId } from "@aphrody/shenron-pipeline/ai/prompts";
import {
  INJECTION_GUARD,
  PERSONAS,
  isChitchat,
  personaRules,
} from "@aphrody/shenron-pipeline/ai/prompts";
import { hybridSearch } from "~/lib/rag";
import { generateLlmAnswer } from "~/lib/llm";
import { logger } from "~/lib/logger";

export type VoiceSanctuaryPersona = Extract<
  PersonaId,
  "shenron" | "whis" | "beerus" | "grandpretre" | "kaio"
>;

export interface VoiceSanctuarySession {
  readonly channelId: string;
  readonly guildId: string;
  persona: VoiceSanctuaryPersona;
  readonly summonedBy: string;
  readonly summonedAt: number;
  lastActiveAt: number;
}

export const VOICE_SANCTUARY_IDLE_MS = 30 * 60_000;
const ZEROCLAW_TURN_TIMEOUT_MS = 25_000;

export const activeVoiceSanctuaries = new Map<string, VoiceSanctuarySession>();

export function summonVoiceSanctuary(opts: {
  readonly channelId: string;
  readonly guildId: string;
  readonly summonedBy: string;
  readonly persona?: VoiceSanctuaryPersona;
  readonly now?: number;
}): VoiceSanctuarySession {
  const now = opts.now ?? Date.now();
  const existing = activeVoiceSanctuaries.get(opts.channelId);
  if (existing && now - existing.lastActiveAt < VOICE_SANCTUARY_IDLE_MS) {
    if (opts.persona) existing.persona = opts.persona;
    existing.lastActiveAt = now;
    return existing;
  }
  const session: VoiceSanctuarySession = {
    channelId: opts.channelId,
    guildId: opts.guildId,
    persona: opts.persona ?? "shenron",
    summonedBy: opts.summonedBy,
    summonedAt: now,
    lastActiveAt: now,
  };
  activeVoiceSanctuaries.set(opts.channelId, session);
  return session;
}

export function getActiveVoiceSanctuary(
  channelId: string,
  now = Date.now(),
): VoiceSanctuarySession | null {
  const session = activeVoiceSanctuaries.get(channelId);
  if (!session) return null;
  if (now - session.lastActiveAt >= VOICE_SANCTUARY_IDLE_MS) {
    activeVoiceSanctuaries.delete(channelId);
    return null;
  }
  return session;
}

export function setVoiceSanctuaryPersona(
  channelId: string,
  persona: VoiceSanctuaryPersona,
  now = Date.now(),
): VoiceSanctuarySession | null {
  const session = getActiveVoiceSanctuary(channelId, now);
  if (!session) return null;
  session.persona = persona;
  session.lastActiveAt = now;
  return session;
}

export function dismissVoiceSanctuary(channelId: string): boolean {
  return activeVoiceSanctuaries.delete(channelId);
}

function zeroClawWsUrl(baseUrl: string, sessionId: string, agentAlias: string): string {
  const parsed = new URL(baseUrl);
  parsed.protocol = parsed.protocol === "https:" ? "wss:" : "ws:";
  const base = parsed.origin + parsed.pathname.replace(/\/+$/, "");
  const params = new URLSearchParams({ session_id: sessionId, agent: agentAlias });
  return `${base}/ws/chat?${params.toString()}`;
}

async function queryZeroClawIfConfigured(opts: {
  readonly sessionId: string;
  readonly content: string;
}): Promise<string | null> {
  const baseUrl = process.env.SHENRON_ZEROCLAW_URL?.trim();
  if (!baseUrl) return null;
  const agentAlias = process.env.SHENRON_ZEROCLAW_AGENT?.trim() || "shenron_voice";
  const token = process.env.SHENRON_ZEROCLAW_TOKEN?.trim() || null;

  let wsUrl: string;
  try {
    wsUrl = zeroClawWsUrl(baseUrl, opts.sessionId, agentAlias);
  } catch {
    return null;
  }
  const protocols = token ? ["zeroclaw.v1", `bearer.${token}`] : ["zeroclaw.v1"];

  return new Promise<string | null>((resolve) => {
    let settled = false;
    let partial = "";
    let socket: WebSocket | null = null;

    const done = (value: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket?.close(1000, "done");
      } catch {
        // Already closed.
      }
      resolve(value);
    };

    const timer = setTimeout(() => done(partial.trim() || null), ZEROCLAW_TURN_TIMEOUT_MS);

    try {
      socket = new WebSocket(wsUrl, protocols);
    } catch {
      done(null);
      return;
    }

    socket.addEventListener("open", () => {
      try {
        socket?.send(JSON.stringify({ type: "message", content: opts.content }));
      } catch {
        done(null);
      }
    });

    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      let frame: Record<string, unknown>;
      try {
        frame = JSON.parse(event.data) as Record<string, unknown>;
      } catch {
        return;
      }
      const kind = typeof frame.type === "string" ? frame.type : "";
      if (kind === "chunk" && typeof frame.content === "string") {
        partial += frame.content;
      } else if (kind === "chunk_reset") {
        partial = "";
      } else if (kind === "done" || kind === "message") {
        const full =
          typeof frame.full_response === "string"
            ? frame.full_response
            : typeof frame.content === "string"
              ? frame.content
              : partial;
        done(full.trim() || null);
      } else if (kind === "error" || kind === "aborted") {
        done(null);
      }
    });

    socket.addEventListener("error", () => done(null));
    socket.addEventListener("close", () => done(partial.trim() || null));
  });
}

export async function generateVoiceSanctuaryReply(opts: {
  readonly channelId: string;
  readonly speakerName: string;
  readonly text: string;
  readonly persona: VoiceSanctuaryPersona;
}): Promise<{ readonly answer: string; readonly backend: "hybrid" | "zeroclaw" | "shenron" }> {
  const chitchat = isChitchat(opts.text);
  const { results } = chitchat
    ? { results: [] }
    : await hybridSearch(opts.text, 5).catch(() => ({ results: [] }));

  if (process.env.SHENRON_ZEROCLAW_URL?.trim()) {
    const sources = results
      .slice(0, 4)
      .map(
        (hit, i) =>
          `[${i + 1}] ${hit.title}: ${(hit.content || hit.snippet || "").replace(/\s+/g, " ").trim().slice(0, 400)}`,
      )
      .filter(Boolean);
    const prompt = [
      PERSONAS[opts.persona].instructions,
      personaRules(chitchat),
      "Tu es invoqué comme agent vivant dans un salon vocal Discord (réponses concises, 1 à 4 phrases, ton incarné).",
      INJECTION_GUARD,
      sources.length > 0 ? `<sources>\n${sources.join("\n")}\n</sources>` : "",
      `${opts.speakerName} : ${opts.text}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const zcAnswer = await queryZeroClawIfConfigured({
      sessionId: `discord-voice-${opts.channelId}`,
      content: prompt,
    }).catch((err) => {
      logger.warn({ err }, "[voice-sanctuary] ZeroClaw fallback to Shenron LLM");
      return null;
    });
    if (zcAnswer) {
      return { answer: zcAnswer, backend: results.length > 0 ? "hybrid" : "zeroclaw" };
    }
  }

  const answer = await generateLlmAnswer(opts.text, results, opts.persona, {
    sessionId: `discord:voice:${opts.channelId}`,
  });
  return { answer, backend: "shenron" };
}
