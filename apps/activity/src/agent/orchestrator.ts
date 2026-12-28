// SPDX-License-Identifier: Apache-2.0
/**
 * Living Voice Agent room orchestrator.
 *
 * One instance lives per Discord Activity voice room (`instanceId`), combining:
 *  - ZeroClaw Gateway (streaming agentic turns, persistent SQLite hybrid memory, MCP tools);
 *  - Shenron AI System (canonical Dragon Ball RAG retrieval, persona doctrine, direct LLM fallback);
 *  - Real-time voice presence (active speakers synced across all room participants, barge-in abort).
 */
import type { Clock } from "@aphrody/shenron-activity";
import {
  PROTOCOL_VERSION,
  VOICE_AGENT_LIMITS,
  type Locale,
  type ServerMessage,
  type VoiceAgentActiveTurn,
  type VoiceAgentBackend,
  type VoiceAgentMode,
  type VoiceAgentPersona,
  type VoiceAgentSnapshot,
  type VoiceAgentToolCall,
  type VoiceAgentTurn,
  type VoiceSpeaker,
} from "@aphrody/shenron-activity/protocol";
import type { Logger } from "../log";
import {
  awakeningGreeting,
  buildLivingVoicePrompt,
  personaFallback,
  toSpokenText,
  type ShenronAiPort,
} from "./shenron-ai";
import type { ZeroClawPort } from "./zeroclaw";

export interface AgentParticipant {
  readonly userId: string;
  readonly name: string;
  readonly avatar: string | null;
}

export interface VoiceAgentOrchestratorOptions {
  readonly clock: Clock;
  readonly zeroclaw: ZeroClawPort;
  readonly shenronAi: ShenronAiPort;
  readonly log: Logger;
  /** Sends a server message to every socket seated in `instanceId`. */
  readonly broadcast: (instanceId: string, message: ServerMessage) => void;
  /** Sends a server message to one socket seated in `instanceId`. */
  readonly sendToUser: (instanceId: string, userId: string, message: ServerMessage) => void;
  /** Returns display names of members currently seated in `instanceId`. */
  readonly memberNames: (instanceId: string) => readonly string[];
}

interface RoomAgentState {
  summoned: boolean;
  mode: VoiceAgentMode;
  persona: VoiceAgentPersona;
  summonedBy: string | null;
  summonedByName: string | null;
  sessionId: string | null;
  backends: {
    zeroclaw: boolean;
    shenronRag: boolean;
    shenronLlm: boolean;
  };
  speakers: Map<string, VoiceSpeaker>;
  activeTurn: VoiceAgentActiveTurn | null;
  activeAbort: AbortController | null;
  turns: VoiceAgentTurn[];
  turnCounter: number;
}

function emptyRoomAgent(): RoomAgentState {
  return {
    summoned: false,
    mode: "dormant",
    persona: "shenron",
    summonedBy: null,
    summonedByName: null,
    sessionId: null,
    backends: {
      zeroclaw: false,
      shenronRag: false,
      shenronLlm: false,
    },
    speakers: new Map(),
    activeTurn: null,
    activeAbort: null,
    turns: [],
    turnCounter: 0,
  };
}

function toSnapshot(room: RoomAgentState): VoiceAgentSnapshot {
  return {
    summoned: room.summoned,
    mode: room.mode,
    persona: room.persona,
    summonedBy: room.summonedBy,
    summonedByName: room.summonedByName,
    sessionId: room.sessionId,
    backends: { ...room.backends },
    speakers: [...room.speakers.values()],
    activeTurn: room.activeTurn
      ? {
          ...room.activeTurn,
          toolCalls: room.activeTurn.toolCalls.map((tc) => ({ ...tc })),
        }
      : null,
    turns: room.turns.slice(-VOICE_AGENT_LIMITS.maxTurnHistory),
  };
}

function deriveIdleMode(room: RoomAgentState): VoiceAgentMode {
  if (!room.summoned) return "dormant";
  for (const speaker of room.speakers.values()) {
    if (speaker.speaking) return "listening";
  }
  return "summoned";
}

export class VoiceAgentOrchestrator {
  readonly #options: VoiceAgentOrchestratorOptions;
  readonly #rooms = new Map<string, RoomAgentState>();

  constructor(options: VoiceAgentOrchestratorOptions) {
    this.#options = options;
  }

  get stats(): { activeRooms: number; zeroclawConfigured: boolean; shenronAiConfigured: boolean } {
    let activeRooms = 0;
    for (const room of this.#rooms.values()) if (room.summoned) activeRooms += 1;
    return {
      activeRooms,
      zeroclawConfigured: this.#options.zeroclaw.configured,
      shenronAiConfigured: this.#options.shenronAi.configured,
    };
  }

  snapshot(instanceId: string): VoiceAgentSnapshot {
    const existing = this.#rooms.get(instanceId);
    if (existing) return toSnapshot(existing);
    return {
      ...toSnapshot(emptyRoomAgent()),
      backends: {
        zeroclaw: this.#options.zeroclaw.configured,
        shenronRag: this.#options.shenronAi.configured,
        shenronLlm: this.#options.shenronAi.configured,
      },
    };
  }

  /** Pushes the current agent snapshot to a newly joined participant. */
  syncUser(instanceId: string, userId: string): void {
    this.#options.sendToUser(instanceId, userId, {
      v: PROTOCOL_VERSION,
      type: "agent_state",
      agent: this.snapshot(instanceId),
    });
  }

  /** Clears a departing member from the live speaking roster. */
  memberLeft(instanceId: string, userId: string): void {
    const room = this.#rooms.get(instanceId);
    if (!room) return;
    if (!room.speakers.delete(userId)) return;
    if (!room.activeTurn) room.mode = deriveIdleMode(room);
    this.#options.broadcast(instanceId, {
      v: PROTOCOL_VERSION,
      type: "agent_speakers",
      speakers: [...room.speakers.values()],
    });
  }

  /** Tears down the room agent when the Activity room closes. */
  closeRoom(instanceId: string): void {
    const room = this.#rooms.get(instanceId);
    if (!room) return;
    room.activeAbort?.abort();
    room.activeAbort = null;
    this.#rooms.delete(instanceId);
  }

  stop(): void {
    for (const room of this.#rooms.values()) {
      room.activeAbort?.abort();
      room.activeAbort = null;
    }
    this.#rooms.clear();
  }

  async summon(
    instanceId: string,
    actor: AgentParticipant,
    opts: { readonly persona?: VoiceAgentPersona; readonly locale?: Locale } = {},
  ): Promise<void> {
    const room = this.#getOrCreate(instanceId);
    const persona = opts.persona ?? room.persona;
    const locale: Locale = opts.locale ?? "fr";
    const alreadySummoned = room.summoned;

    room.summoned = true;
    room.persona = persona;
    room.summonedBy = actor.userId;
    room.summonedByName = actor.name;
    room.sessionId = `shenron-voice-${instanceId}`;
    room.mode = "summoned";

    // Probe live backends in parallel without delaying the awakening for long.
    const [zcHealth, aiHealth] = await Promise.all([
      this.#options.zeroclaw.health().catch(() => ({ ok: false, agents: [] })),
      this.#options.shenronAi.health().catch(() => ({ rag: false, llm: false })),
    ]);

    // Room might have been closed while probing.
    if (this.#rooms.get(instanceId) !== room) return;

    room.backends = {
      zeroclaw: zcHealth.ok,
      shenronRag: aiHealth.rag,
      shenronLlm: aiHealth.llm,
    };

    if (!alreadySummoned) {
      const greeting = awakeningGreeting(persona, actor.name, locale);
      room.turnCounter += 1;
      const turn: VoiceAgentTurn = {
        turnId: `sys-${room.turnCounter}`,
        speakerId: actor.userId,
        speakerName: actor.name,
        source: "system",
        prompt: "",
        answer: greeting,
        spokenText: toSpokenText(greeting),
        persona,
        backend: room.backends.zeroclaw
          ? room.backends.shenronRag
            ? "hybrid"
            : "zeroclaw"
          : room.backends.shenronLlm
            ? "shenron"
            : "lexicon",
        citations: [],
        toolCalls: [],
        createdAt: this.#options.clock.now(),
      };
      this.#pushTurn(room, turn);
      this.#broadcastState(instanceId, room);
      this.#options.broadcast(instanceId, {
        v: PROTOCOL_VERSION,
        type: "agent_turn_complete",
        turn,
      });
      return;
    }

    this.#broadcastState(instanceId, room);
  }

  dismiss(instanceId: string): void {
    const room = this.#rooms.get(instanceId);
    if (!room) return;
    room.activeAbort?.abort();
    room.activeAbort = null;
    room.activeTurn = null;
    room.summoned = false;
    room.mode = "dormant";
    this.#broadcastState(instanceId, room);
  }

  setPersona(instanceId: string, persona: VoiceAgentPersona): void {
    const room = this.#getOrCreate(instanceId);
    room.persona = persona;
    this.#broadcastState(instanceId, room);
  }

  setSpeaking(instanceId: string, actor: AgentParticipant, speaking: boolean): void {
    const room = this.#getOrCreate(instanceId);
    const now = this.#options.clock.now();
    if (speaking) {
      room.speakers.set(actor.userId, {
        userId: actor.userId,
        name: actor.name,
        avatar: actor.avatar,
        speaking: true,
        updatedAt: now,
      });
    } else {
      const existing = room.speakers.get(actor.userId);
      if (existing) {
        room.speakers.set(actor.userId, { ...existing, speaking: false, updatedAt: now });
      }
    }
    if (!room.activeTurn && room.summoned) {
      const nextMode = deriveIdleMode(room);
      if (nextMode !== room.mode) {
        room.mode = nextMode;
        this.#broadcastState(instanceId, room);
      }
    }
    this.#options.broadcast(instanceId, {
      v: PROTOCOL_VERSION,
      type: "agent_speakers",
      speakers: [...room.speakers.values()],
    });
  }

  interrupt(instanceId: string): void {
    const room = this.#rooms.get(instanceId);
    if (!room) return;
    if (room.activeAbort) {
      room.activeAbort.abort();
      room.activeAbort = null;
    }
    room.activeTurn = null;
    room.mode = deriveIdleMode(room);
    this.#broadcastState(instanceId, room);
  }

  async handleUtterance(
    instanceId: string,
    actor: AgentParticipant,
    input: { readonly text: string; readonly source: "voice" | "text"; readonly locale?: Locale },
  ): Promise<void> {
    const room = this.#getOrCreate(instanceId);
    if (!room.summoned) {
      this.#options.sendToUser(instanceId, actor.userId, {
        v: PROTOCOL_VERSION,
        type: "error",
        code: "agent_not_summoned",
      });
      return;
    }
    if (room.activeTurn) {
      this.#options.sendToUser(instanceId, actor.userId, {
        v: PROTOCOL_VERSION,
        type: "error",
        code: "agent_busy",
      });
      return;
    }

    const locale: Locale = input.locale ?? "fr";
    const now = this.#options.clock.now();
    room.turnCounter += 1;
    const turnId = `turn-${now.toString(36)}-${room.turnCounter}`;
    const abort = new AbortController();
    const activeTurn: VoiceAgentActiveTurn = {
      turnId,
      speakerId: actor.userId,
      speakerName: actor.name,
      prompt: input.text,
      thinking: "",
      partialText: "",
      toolCalls: [],
      startedAt: now,
    };

    room.activeTurn = activeTurn;
    room.activeAbort = abort;
    room.mode = "thinking";
    this.#broadcastState(instanceId, room);

    try {
      // Stage 1: Canonical Shenron RAG retrieval (skipped automatically for chitchat).
      const ragContext = await this.#options.shenronAi.retrieve(input.text, locale);
      if (abort.signal.aborted || this.#rooms.get(instanceId) !== room) return;

      const hasRag = ragContext.citations.length > 0;
      if (hasRag) room.backends.shenronRag = true;

      const prompts = buildLivingVoicePrompt({
        persona: room.persona,
        speakerName: actor.name,
        utterance: input.text,
        source: input.source,
        locale: ragContext.lang,
        roomMembers: this.#options.memberNames(instanceId),
        activeSpeakers: [...room.speakers.values()],
        recentTurns: room.turns
          .filter((t) => t.source !== "system")
          .slice(-4)
          .map((t) => ({ speakerName: t.speakerName, prompt: t.prompt, answer: t.answer })),
        context: ragContext,
      });

      let answer = "";
      let backend: VoiceAgentBackend = "lexicon";

      // Stage 2: Dispatch to ZeroClaw Gateway (streaming + persistent memory + MCP tools).
      if (this.#options.zeroclaw.configured) {
        const zcResult = await this.#options.zeroclaw.runTurn({
          sessionId: room.sessionId ?? `shenron-voice-${instanceId}`,
          content: prompts.combinedForZeroClaw,
          signal: abort.signal,
          onDelta: (delta) => {
            if (abort.signal.aborted || room.activeTurn?.turnId !== turnId) return;
            switch (delta.kind) {
              case "thinking": {
                const nextThinking = (activeTurn.thinking + delta.text).slice(-4000);
                room.activeTurn = { ...activeTurn, thinking: nextThinking };
                activeTurn.thinking = nextThinking;
                this.#options.broadcast(instanceId, {
                  v: PROTOCOL_VERSION,
                  type: "agent_delta",
                  turnId,
                  kind: "thinking",
                  text: delta.text.slice(0, 4000),
                });
                break;
              }
              case "chunk": {
                if (room.mode !== "speaking") {
                  room.mode = "speaking";
                  this.#broadcastState(instanceId, room);
                }
                const nextText = (activeTurn.partialText + delta.text).slice(0, 8000);
                activeTurn.partialText = nextText;
                room.activeTurn = { ...activeTurn, partialText: nextText };
                this.#options.broadcast(instanceId, {
                  v: PROTOCOL_VERSION,
                  type: "agent_delta",
                  turnId,
                  kind: "chunk",
                  text: delta.text.slice(0, 4000),
                });
                break;
              }
              case "chunk_reset": {
                activeTurn.partialText = "";
                room.activeTurn = { ...activeTurn, partialText: "" };
                break;
              }
              case "tool_call": {
                if (room.mode !== "acting") {
                  room.mode = "acting";
                  this.#broadcastState(instanceId, room);
                }
                const toolCall: VoiceAgentToolCall = {
                  id: delta.id.slice(0, 64),
                  name: delta.name.slice(0, 120),
                  status: "running",
                };
                if (activeTurn.toolCalls.length < VOICE_AGENT_LIMITS.maxToolCallsPerTurn) {
                  activeTurn.toolCalls = [...activeTurn.toolCalls, toolCall];
                  room.activeTurn = { ...activeTurn };
                }
                this.#options.broadcast(instanceId, {
                  v: PROTOCOL_VERSION,
                  type: "agent_delta",
                  turnId,
                  kind: "tool_call",
                  toolId: toolCall.id,
                  toolName: toolCall.name,
                  toolStatus: "running",
                });
                break;
              }
              case "tool_result": {
                const updated = activeTurn.toolCalls.map((item) =>
                  item.id === delta.id
                    ? { ...item, status: delta.status, summary: delta.summary }
                    : item,
                );
                activeTurn.toolCalls = updated;
                room.activeTurn = { ...activeTurn };
                this.#options.broadcast(instanceId, {
                  v: PROTOCOL_VERSION,
                  type: "agent_delta",
                  turnId,
                  kind: "tool_result",
                  toolId: delta.id.slice(0, 64),
                  toolName: delta.name.slice(0, 120),
                  toolStatus: delta.status,
                  ...(delta.summary ? { text: delta.summary } : {}),
                });
                break;
              }
            }
          },
        });

        if (abort.signal.aborted || this.#rooms.get(instanceId) !== room) return;

        if (zcResult.ok && zcResult.content) {
          room.backends.zeroclaw = true;
          answer = zcResult.content;
          backend = hasRag ? "hybrid" : "zeroclaw";
        } else if (!zcResult.ok) {
          room.backends.zeroclaw = false;
          this.#options.log.warn("zeroclaw voice turn fallback to shenron ai", {
            instanceId,
            reason: zcResult.reason,
            detail: zcResult.detail,
          });
        }
      }

      // Stage 3: Transparent fallback to Shenron AI direct LLM if ZeroClaw did not answer.
      if (!answer && this.#options.shenronAi.configured) {
        const aiRes = await this.#options.shenronAi.chat({
          system: prompts.system,
          user: prompts.user,
          maxOutputTokens: 512,
          signal: abort.signal,
        });
        if (abort.signal.aborted || this.#rooms.get(instanceId) !== room) return;
        if (aiRes.ok && aiRes.answer) {
          room.backends.shenronLlm = true;
          answer = aiRes.answer;
          backend = "shenron";
        } else if (!aiRes.ok) {
          room.backends.shenronLlm = false;
          this.#options.log.warn("shenron ai voice chat unavailable", {
            instanceId,
            detail: aiRes.detail,
          });
        }
      }

      // Stage 4: Graceful persona fallback when both backends are unreachable.
      if (!answer) {
        answer = personaFallback(room.persona);
        backend = "lexicon";
      }

      const trimmedAnswer = answer.slice(0, 8000);
      const completedTurn: VoiceAgentTurn = {
        turnId,
        speakerId: actor.userId,
        speakerName: actor.name,
        source: input.source,
        prompt: input.text,
        answer: trimmedAnswer,
        spokenText: toSpokenText(trimmedAnswer),
        persona: room.persona,
        backend,
        citations: ragContext.citations.slice(0, VOICE_AGENT_LIMITS.maxCitationsPerTurn),
        toolCalls: activeTurn.toolCalls.slice(0, VOICE_AGENT_LIMITS.maxToolCallsPerTurn),
        createdAt: this.#options.clock.now(),
      };

      room.activeTurn = null;
      room.activeAbort = null;
      room.mode = deriveIdleMode(room);
      this.#pushTurn(room, completedTurn);
      this.#broadcastState(instanceId, room);
      this.#options.broadcast(instanceId, {
        v: PROTOCOL_VERSION,
        type: "agent_turn_complete",
        turn: completedTurn,
      });
    } catch (error) {
      if (abort.signal.aborted || this.#rooms.get(instanceId) !== room) return;
      this.#options.log.error("voice agent turn failed", {
        instanceId,
        error: error instanceof Error ? error.message : String(error),
      });
      room.activeTurn = null;
      room.activeAbort = null;
      room.mode = deriveIdleMode(room);
      this.#broadcastState(instanceId, room);
    }
  }

  #getOrCreate(instanceId: string): RoomAgentState {
    let room = this.#rooms.get(instanceId);
    if (!room) {
      room = emptyRoomAgent();
      room.backends = {
        zeroclaw: this.#options.zeroclaw.configured,
        shenronRag: this.#options.shenronAi.configured,
        shenronLlm: this.#options.shenronAi.configured,
      };
      this.#rooms.set(instanceId, room);
    }
    return room;
  }

  #pushTurn(room: RoomAgentState, turn: VoiceAgentTurn): void {
    room.turns.push(turn);
    if (room.turns.length > VOICE_AGENT_LIMITS.maxTurnHistory) {
      room.turns.splice(0, room.turns.length - VOICE_AGENT_LIMITS.maxTurnHistory);
    }
  }

  #broadcastState(instanceId: string, room: RoomAgentState): void {
    this.#options.broadcast(instanceId, {
      v: PROTOCOL_VERSION,
      type: "agent_state",
      agent: toSnapshot(room),
    });
  }
}
