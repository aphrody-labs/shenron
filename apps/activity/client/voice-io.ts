// SPDX-License-Identifier: Apache-2.0
/**
 * Browser-safe voice input (Web Speech API STT + wake-word matching) and voice output
 * (SpeechSynthesis tuned per Dragon Ball persona) for the living voice agent.
 */
import type { Locale, VoiceAgentPersona } from "@aphrody/shenron-activity/protocol";

interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: {
      readonly isFinal: boolean;
      readonly 0?: { readonly transcript?: string };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  addEventListener(
    type: "start" | "end" | "error" | "result",
    listener: (ev: unknown) => void,
  ): void;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface PersonaVoiceProfile {
  readonly pitch: number;
  readonly rate: number;
}

const PERSONA_VOICES: Readonly<Record<VoiceAgentPersona, PersonaVoiceProfile>> = {
  shenron: { pitch: 0.68, rate: 0.94 },
  whis: { pitch: 1.15, rate: 0.98 },
  beerus: { pitch: 0.85, rate: 1.06 },
  grandpretre: { pitch: 0.96, rate: 0.92 },
  kaio: { pitch: 1.12, rate: 1.08 },
  enma: { pitch: 0.72, rate: 1.12 },
};

const WAKE_PATTERNS: ReadonlyArray<{
  readonly persona?: VoiceAgentPersona;
  readonly re: RegExp;
}> = [
  { persona: "shenron", re: /\b(?:shenron|sheron|ch[eé]nron|神龍|シェンロン)\b[\s,:;!?-]*/i },
  { persona: "whis", re: /\b(?:whis|wiss|ウイス)\b[\s,:;!?-]*/i },
  { persona: "beerus", re: /\b(?:beerus|birus|ビルス)\b[\s,:;!?-]*/i },
  {
    persona: "grandpretre",
    re: /\b(?:grand\s+pr[eê]tre|grand\s+priest|daishinkan|大神官)\b[\s,:;!?-]*/i,
  },
  { persona: "kaio", re: /\b(?:ma[iî]tre\s+ka[iï]o|king\s+kai|ka[iï]o|界王)\b[\s,:;!?-]*/i },
  { persona: "enma", re: /\b(?:enma|yemma|閻魔)\b[\s,:;!?-]*/i },
];

export function recognitionLang(locale: Locale): string {
  if (locale === "ja") return "ja-JP";
  if (locale === "en") return "en-US";
  return "fr-FR";
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined";
}

export interface WakeMatch {
  readonly matched: boolean;
  readonly persona?: VoiceAgentPersona;
  readonly utterance: string;
}

/**
 * Checks whether a continuous transcript invokes the living voice agent by name.
 * Strips the leading wake word when followed by a full wish; keeps the invocation intact if short.
 */
export function matchWakeWord(transcript: string): WakeMatch {
  const clean = transcript.trim();
  if (!clean) return { matched: false, utterance: "" };
  for (const entry of WAKE_PATTERNS) {
    const match = entry.re.exec(clean);
    if (!match) continue;
    const after = clean.slice(match.index + match[0].length).trim();
    return {
      matched: true,
      persona: entry.persona,
      utterance: after.length >= 2 ? after : clean,
    };
  }
  return { matched: false, utterance: clean };
}

export interface VoiceListenerOptions {
  readonly locale: Locale;
  readonly continuous: boolean;
  readonly onInterim?: (text: string) => void;
  readonly onFinal: (text: string) => void;
  readonly onActiveChange?: (active: boolean) => void;
  readonly onError?: (code: string) => void;
}

export interface VoiceListener {
  start(): boolean;
  stop(): void;
}

export function createVoiceListener(options: VoiceListenerOptions): VoiceListener {
  let recognition: BrowserSpeechRecognition | null = null;
  let desired = false;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;

  const clearRestart = () => {
    if (restartTimer !== null) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const launch = (): boolean => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return false;
    const instance = new Ctor();
    instance.lang = recognitionLang(options.locale);
    instance.continuous = options.continuous;
    instance.interimResults = true;
    instance.maxAlternatives = 1;

    instance.addEventListener("start", () => {
      options.onActiveChange?.(true);
    });

    instance.addEventListener("result", (rawEvent) => {
      const event = rawEvent as BrowserSpeechRecognitionEvent;
      let interim = "";
      let finalText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result?.[0]?.transcript ?? "";
        if (!piece) continue;
        if (result?.isFinal) finalText += piece;
        else interim += piece;
      }
      options.onInterim?.(interim.trim());
      if (finalText.trim()) {
        options.onInterim?.("");
        options.onFinal(finalText.trim());
      }
    });

    instance.addEventListener("error", (rawEvent) => {
      const code = (rawEvent as { readonly error?: string })?.error ?? "unknown";
      if (code !== "no-speech" && code !== "aborted") options.onError?.(code);
    });

    instance.addEventListener("end", () => {
      options.onActiveChange?.(false);
      options.onInterim?.("");
      if (desired && options.continuous) {
        clearRestart();
        restartTimer = setTimeout(() => {
          if (desired) launch();
        }, 350);
      } else {
        desired = false;
      }
    });

    recognition = instance;
    try {
      instance.start();
      return true;
    } catch {
      desired = false;
      options.onActiveChange?.(false);
      return false;
    }
  };

  return {
    start() {
      if (desired) return true;
      desired = true;
      return launch();
    },
    stop() {
      desired = false;
      clearRestart();
      try {
        recognition?.stop();
      } catch {
        // Ignore already-stopped recognition instances.
      }
      recognition = null;
      options.onActiveChange?.(false);
      options.onInterim?.("");
    },
  };
}

export function cancelSpeech(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis cancellation failures.
  }
}

export function speakAsPersona(
  text: string,
  persona: VoiceAgentPersona,
  locale: Locale,
  callbacks?: { readonly onStart?: () => void; readonly onEnd?: () => void },
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const clean = text.trim();
  if (!clean) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    const targetLang = recognitionLang(locale);
    utterance.lang = targetLang;
    const profile = PERSONA_VOICES[persona];
    utterance.pitch = profile.pitch;
    utterance.rate = profile.rate;

    const voices = window.speechSynthesis.getVoices();
    const prefix = targetLang.slice(0, 2).toLowerCase();
    const match =
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) utterance.voice = match;

    utterance.addEventListener("start", () => callbacks?.onStart?.());
    utterance.addEventListener("end", () => callbacks?.onEnd?.());
    utterance.addEventListener("error", () => callbacks?.onEnd?.());
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onEnd?.();
    return false;
  }
}
