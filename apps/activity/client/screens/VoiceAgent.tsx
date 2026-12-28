// SPDX-License-Identifier: Apache-2.0
/**
 * Living Voice Agent Sanctuary screen inside the Discord voice channel Activity.
 *
 * Unifies:
 *  - Living Dragon Ball presence orb reactive to voice speaking, thinking, ZeroClaw tool calls,
 *    and speech output;
 *  - Hands-free wake-word ("Shenron...") + Push-to-Talk + text wish input;
 *  - Synchronized voice channel speaker roster, streaming ZeroClaw tokens/tools, and Shenron canon
 *    citations.
 */
import {
  VOICE_AGENT_PERSONAS,
  type Locale,
  type VoiceAgentBackend,
  type VoiceAgentMode,
  type VoiceAgentPersona,
} from "@aphrody/shenron-activity/protocol";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { translator, type UiKey } from "../i18n";
import type { GameState } from "../state";
import { Avatar, DragonBall, Header } from "../ui";
import {
  cancelSpeech,
  createVoiceListener,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  matchWakeWord,
  speakAsPersona,
  type VoiceListener,
} from "../voice-io";

interface VoiceAgentProps {
  readonly state: GameState;
  readonly locale: Locale;
  readonly onExit: () => void;
  readonly onSummon: (persona?: VoiceAgentPersona) => void;
  readonly onDismiss: () => void;
  readonly onPersona: (persona: VoiceAgentPersona) => void;
  readonly onUtterance: (text: string, source: "voice" | "text") => void;
  readonly onSpeaking: (speaking: boolean) => void;
  readonly onInterrupt: () => void;
}

const MODE_KEYS: Readonly<Record<VoiceAgentMode, UiKey>> = {
  dormant: "agent.mode.dormant",
  summoned: "agent.mode.summoned",
  listening: "agent.mode.listening",
  thinking: "agent.mode.thinking",
  acting: "agent.mode.acting",
  speaking: "agent.mode.speaking",
};

const PERSONA_KEYS: Readonly<Record<VoiceAgentPersona, UiKey>> = {
  shenron: "agent.persona.shenron",
  whis: "agent.persona.whis",
  beerus: "agent.persona.beerus",
  grandpretre: "agent.persona.grandpretre",
  kaio: "agent.persona.kaio",
  enma: "agent.persona.enma",
};

const TOOL_KEYS: Readonly<Record<"running" | "done" | "error", UiKey>> = {
  running: "agent.tools.running",
  done: "agent.tools.done",
  error: "agent.tools.error",
};

function modeKey(mode: VoiceAgentMode): UiKey {
  return MODE_KEYS[mode];
}

function personaKey(persona: VoiceAgentPersona): UiKey {
  return PERSONA_KEYS[persona];
}

function toolKey(status: "running" | "done" | "error"): UiKey {
  return TOOL_KEYS[status];
}

function backendKey(backend: VoiceAgentBackend): UiKey {
  switch (backend) {
    case "hybrid":
      return "agent.backend.hybrid";
    case "zeroclaw":
      return "agent.backend.zeroclaw";
    case "shenron":
      return "agent.backend.llm";
    default:
      return "agent.backend.lexicon";
  }
}

export function VoiceAgentScreen({
  state,
  locale,
  onExit,
  onSummon,
  onDismiss,
  onPersona,
  onUtterance,
  onSpeaking,
  onInterrupt,
}: VoiceAgentProps) {
  const t = translator(locale);
  const agent = state.agent;
  const summoned = agent?.summoned ?? false;
  const persona: VoiceAgentPersona = agent?.persona ?? "shenron";
  const serverMode: VoiceAgentMode = agent?.mode ?? "dormant";

  const [wish, setWish] = useState("");
  const [interim, setInterim] = useState("");
  const [pttActive, setPttActive] = useState(false);
  const [wakeEnabled, setWakeEnabled] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(() => isSpeechSynthesisSupported());
  const [localSpeaking, setLocalSpeaking] = useState(false);

  const sttSupported = isSpeechRecognitionSupported();
  const pttRef = useRef<VoiceListener | null>(null);
  const wakeRef = useRef<VoiceListener | null>(null);
  const spokenTurnRef = useRef<string | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);

  const effectiveSpeaking = localSpeaking && summoned && ttsEnabled;
  const visualMode: VoiceAgentMode = effectiveSpeaking
    ? "speaking"
    : pttActive
      ? "listening"
      : serverMode;

  // Auto-speak finalized turns when TTS is enabled and the living agent is summoned.
  useEffect(() => {
    const turn = state.lastAgentTurn;
    if (!turn || !ttsEnabled || !summoned) return;
    if (spokenTurnRef.current === turn.turnId) return;
    spokenTurnRef.current = turn.turnId;
    speakAsPersona(turn.spokenText || turn.answer, turn.persona, locale, {
      onStart: () => setLocalSpeaking(true),
      onEnd: () => setLocalSpeaking(false),
    });
  }, [state.lastAgentTurn, ttsEnabled, summoned, locale]);

  // Stop speech synthesis when dismissed or muted.
  useEffect(() => {
    if (!summoned || !ttsEnabled) {
      cancelSpeech();
    }
  }, [summoned, ttsEnabled]);

  useEffect(() => {
    return () => {
      pttRef.current?.stop();
      wakeRef.current?.stop();
      cancelSpeech();
    };
  }, []);

  // Continuous wake-word listener ("Shenron...", "Whis...", "Beerus...").
  useEffect(() => {
    if (!wakeEnabled || !sttSupported) {
      wakeRef.current?.stop();
      wakeRef.current = null;
      return;
    }
    const listener = createVoiceListener({
      locale,
      continuous: true,
      onInterim: (text) => setInterim(text),
      onFinal: (transcript) => {
        const hit = matchWakeWord(transcript);
        if (!hit.matched) return;
        if (!summoned) {
          onSummon(hit.persona ?? persona);
        } else if (hit.persona && hit.persona !== persona) {
          onPersona(hit.persona);
        }
        if (hit.utterance.length >= 2) {
          onUtterance(hit.utterance, "voice");
        }
      },
    });
    wakeRef.current = listener;
    listener.start();
    return () => {
      listener.stop();
      if (wakeRef.current === listener) wakeRef.current = null;
    };
  }, [wakeEnabled, sttSupported, locale, summoned, persona, onSummon, onPersona, onUtterance]);

  // Keep conversation log scrolled to the newest turn or token.
  const streamSignature = `${agent?.turns.length ?? 0}:${agent?.activeTurn?.partialText.length ?? 0}:${agent?.activeTurn?.toolCalls.length ?? 0}`;
  useEffect(() => {
    if (streamSignature) streamEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [streamSignature]);

  const togglePtt = () => {
    if (pttActive) {
      pttRef.current?.stop();
      pttRef.current = null;
      setPttActive(false);
      onSpeaking(false);
      return;
    }
    if (!sttSupported) return;
    if (!summoned) onSummon(persona);
    cancelSpeech();
    setLocalSpeaking(false);
    const listener = createVoiceListener({
      locale,
      continuous: false,
      onInterim: (text) => setInterim(text),
      onActiveChange: (active) => {
        setPttActive(active);
        onSpeaking(active);
      },
      onFinal: (transcript) => {
        onUtterance(transcript, "voice");
      },
    });
    pttRef.current = listener;
    listener.start();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const clean = wish.trim();
    if (!clean) return;
    if (!summoned) onSummon(persona);
    onUtterance(clean, "text");
    setWish("");
  };

  const handleInterrupt = () => {
    cancelSpeech();
    setLocalSpeaking(false);
    onInterrupt();
  };

  const roomPlayers = state.room?.players ?? [];
  const speakingIds = new Set(
    (agent?.speakers ?? []).filter((s) => s.speaking).map((s) => s.userId),
  );
  const busy = Boolean(agent?.activeTurn) || effectiveSpeaking;

  return (
    <main className="screen voice-agent" tabIndex={-1} aria-labelledby="voice-agent-title">
      <Header
        locale={locale}
        aside={
          <div className="lobby__actions">
            <button type="button" className="btn btn--ghost" onClick={onExit}>
              {t("agent.backToArena")}
            </button>
          </div>
        }
      />

      <div className="voice-agent__layout">
        {/* Left column: living entity presence, invocation ritual, persona & voice roster */}
        <section className="panel voice-agent__sanctuary" aria-labelledby="voice-agent-title">
          <div className="voice-agent__heading">
            <div>
              <h2 id="voice-agent-title" className="panel__title">
                {t("agent.title")}
              </h2>
              <p className="voice-agent__sub">{t("agent.subtitle")}</p>
            </div>
            <span className={`chip voice-agent__mode voice-agent__mode--${visualMode}`}>
              {t(modeKey(visualMode))}
            </span>
          </div>

          <div
            className={`dragon-orb dragon-orb--${visualMode} dragon-orb--${persona}`}
            aria-live="polite"
          >
            <div className="dragon-orb__ring dragon-orb__ring--outer" aria-hidden="true" />
            <div className="dragon-orb__ring dragon-orb__ring--inner" aria-hidden="true" />
            <div className="dragon-orb__core">
              <DragonBall stars={summoned ? 4 : 7} size={64} />
            </div>
            <span className="dragon-orb__name">{t(personaKey(persona))}</span>
          </div>

          <div className="voice-agent__backends">
            <span className={`chip ${agent?.backends.zeroclaw ? "chip--ki" : ""}`}>
              {t("agent.backend.zeroclaw")}
            </span>
            <span className={`chip ${agent?.backends.shenronRag ? "chip--gold" : ""}`}>
              {t("agent.backend.rag")}
            </span>
            <span className={`chip ${agent?.backends.shenronLlm ? "chip--gold" : ""}`}>
              {t("agent.backend.llm")}
            </span>
          </div>

          <div className="voice-agent__ritual">
            {summoned ? (
              <button type="button" className="btn btn--ghost" onClick={onDismiss}>
                {t("agent.dismiss")}
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={() => onSummon(persona)}>
                {t("agent.summon")}
              </button>
            )}
            {busy ? (
              <button type="button" className="btn btn--ghost" onClick={handleInterrupt}>
                {t("agent.interrupt")}
              </button>
            ) : null}
          </div>

          <fieldset className="voice-agent__personas" aria-label={t("agent.persona.label")}>
            {VOICE_AGENT_PERSONAS.map((item) => (
              <button
                key={item}
                type="button"
                className={`toggle ${persona === item ? "is-on" : ""}`}
                aria-pressed={persona === item}
                onClick={() => onPersona(item)}
              >
                {t(personaKey(item))}
              </button>
            ))}
          </fieldset>

          <div className="voice-agent__roster">
            <h3 className="panel__title panel__title--sub">
              {t("agent.speakers.title", { count: String(roomPlayers.length) })}
            </h3>
            <ul className="members members--compact">
              {roomPlayers.map((member) => {
                const isSpeaking = speakingIds.has(member.userId);
                return (
                  <li
                    key={member.userId}
                    className={`member ${isSpeaking ? "voice-member--speaking" : ""}`}
                  >
                    <Avatar
                      userId={member.userId}
                      name={member.name}
                      avatar={member.avatar}
                      size={36}
                    />
                    <span className="member__name">{member.name}</span>
                    {isSpeaking ? (
                      <span className="chip chip--ki">{t("agent.speakers.speaking")}</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Right column: live dialogue stream, ZeroClaw tool telemetry, and voice/text controls */}
        <section className="panel voice-agent__console">
          <div className="voice-agent__stream" role="log" aria-live="polite">
            {!summoned && (!agent || agent.turns.length === 0) ? (
              <p className="hint">{t("agent.dormantHint")}</p>
            ) : null}

            {summoned && agent && agent.turns.length === 0 && !agent.activeTurn ? (
              <p className="hint">{t("agent.emptyHistory")}</p>
            ) : null}

            {agent?.turns.map((turn) => (
              <article key={turn.turnId} className="agent-turn">
                {turn.prompt ? (
                  <p className="agent-turn__prompt">
                    <strong>{turn.speakerName}:</strong> {turn.prompt}
                  </p>
                ) : null}
                <div className="agent-turn__answer">
                  <header className="agent-turn__meta">
                    <span className="chip chip--gold">{t(personaKey(turn.persona))}</span>
                    <span className="chip">{t(backendKey(turn.backend))}</span>
                  </header>
                  <p className="agent-turn__text">{turn.answer}</p>
                  {turn.toolCalls.length > 0 ? (
                    <ul className="agent-tools">
                      {turn.toolCalls.map((tool) => (
                        <li key={tool.id} className={`agent-tool agent-tool--${tool.status}`}>
                          {t(toolKey(tool.status), { name: tool.name })}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {turn.citations.length > 0 ? (
                    <div className="agent-citations">
                      <span className="agent-citations__label">{t("agent.sources")}:</span>
                      {turn.citations.map((cite) =>
                        cite.url ? (
                          <a
                            key={`${turn.turnId}-${cite.url}`}
                            href={cite.url}
                            target="_blank"
                            rel="noreferrer"
                            className="chip"
                          >
                            {cite.title}
                          </a>
                        ) : (
                          <span key={`${turn.turnId}-${cite.kind}-${cite.title}`} className="chip">
                            {cite.title}
                          </span>
                        ),
                      )}
                    </div>
                  ) : null}
                </div>
              </article>
            ))}

            {agent?.activeTurn ? (
              <article className="agent-turn agent-turn--live">
                <p className="agent-turn__prompt">
                  <strong>{agent.activeTurn.speakerName}:</strong> {agent.activeTurn.prompt}
                </p>
                <div className="agent-turn__answer">
                  <header className="agent-turn__meta">
                    <span className="chip chip--ki">{t(modeKey(serverMode))}</span>
                  </header>
                  {agent.activeTurn.toolCalls.length > 0 ? (
                    <ul className="agent-tools">
                      {agent.activeTurn.toolCalls.map((tool) => (
                        <li key={tool.id} className={`agent-tool agent-tool--${tool.status}`}>
                          {t(toolKey(tool.status), { name: tool.name })}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {agent.activeTurn.partialText ? (
                    <p className="agent-turn__text">{agent.activeTurn.partialText}</p>
                  ) : null}
                </div>
              </article>
            ) : null}
            <div ref={streamEndRef} />
          </div>

          <div className="voice-agent__controls">
            <div className="voice-agent__voice-bar">
              {sttSupported ? (
                <>
                  <button
                    type="button"
                    className={`btn ${pttActive ? "btn--primary" : "btn--ghost"}`}
                    onClick={togglePtt}
                  >
                    {pttActive ? t("agent.voice.pttStop") : t("agent.voice.pttStart")}
                  </button>
                  <button
                    type="button"
                    className={`toggle ${wakeEnabled ? "is-on" : ""}`}
                    aria-pressed={wakeEnabled}
                    onClick={() => setWakeEnabled((prev) => !prev)}
                  >
                    {wakeEnabled ? t("agent.voice.wakeOn") : t("agent.voice.wakeOff")}
                  </button>
                </>
              ) : (
                <p className="hint">{t("agent.voice.unsupported")}</p>
              )}
              {isSpeechSynthesisSupported() ? (
                <button
                  type="button"
                  className={`toggle ${ttsEnabled ? "is-on" : ""}`}
                  aria-pressed={ttsEnabled}
                  onClick={() => setTtsEnabled((prev) => !prev)}
                >
                  {ttsEnabled ? t("agent.voice.ttsOn") : t("agent.voice.ttsOff")}
                </button>
              ) : null}
            </div>

            {interim ? (
              <p className="voice-agent__interim">{t("agent.voice.interim", { text: interim })}</p>
            ) : null}

            <form className="voice-agent__form" onSubmit={handleSubmit}>
              <input
                type="text"
                className="voice-agent__input"
                value={wish}
                onChange={(event) => setWish(event.target.value)}
                placeholder={t("agent.input.placeholder")}
                maxLength={1500}
              />
              <button
                type="submit"
                className="btn btn--primary"
                disabled={!wish.trim() || Boolean(agent?.activeTurn)}
              >
                {t("agent.input.send")}
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
