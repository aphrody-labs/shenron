// SPDX-License-Identifier: Apache-2.0
/**
 * Voice wake-word detection and command parser for the Discord live voice agent.
 *
 * Ensures the agent never interrupts casual voice chat unless addressed by:
 *  - the active entity's name (or any of the 5 Dragon Ball entities, which also switches persona),
 *  - an optional custom wake word configured via `voice.wake_word`, or
 *  - a short follow-up utterance inside the armed window after a standalone wake word ("Hey Shenron").
 */
import type { VoiceSanctuaryPersona } from "./voice-sanctuary";

export type VoiceWakeResult =
  | { readonly kind: "ignored" }
  | { readonly kind: "arm"; readonly persona: VoiceSanctuaryPersona; readonly switchedPersona: boolean }
  | { readonly kind: "stop"; readonly persona: VoiceSanctuaryPersona }
  | { readonly kind: "leave"; readonly persona: VoiceSanctuaryPersona }
  | { readonly kind: "repeat"; readonly persona: VoiceSanctuaryPersona }
  | {
      readonly kind: "mode";
      readonly persona: VoiceSanctuaryPersona;
      readonly wakeWordRequired: boolean;
    }
  | { readonly kind: "switch"; readonly persona: VoiceSanctuaryPersona }
  | {
      readonly kind: "command";
      readonly persona: VoiceSanctuaryPersona;
      readonly query: string;
      readonly switchedPersona: boolean;
    };

/** Phonetic STT aliases per persona (absorbs common French Whisper/Gemma4 transcription quirks). */
export const PERSONA_WAKE_ALIASES: Readonly<Record<VoiceSanctuaryPersona, readonly string[]>> = {
  shenron: [
    "shenron",
    "shenrone",
    "shen ron",
    "chenron",
    "chen ron",
    "shenlong",
    "shen long",
    "chainron",
    "shanron",
    "shenrone",
  ],
  whis: ["whis", "wiss", "whiss", "wice", "wisse", "ouiss"],
  beerus: ["beerus", "birus", "berrus", "berusse", "berus", "birusse", "birusu"],
  grandpretre: ["grand pretre", "grandpretre", "daishinkan", "daichinkan"],
  kaio: ["maitre kaio", "kaio sama", "kaio", "kayo"],
};

const WAKE_GREETINGS = [
  "hey",
  "he",
  "eh",
  "ok",
  "okay",
  "dis",
  "dites",
  "ecoute",
  "salut",
  "bonjour",
  "bonsoir",
  "coucou",
  "yo",
  "oh",
  "o",
  "allo",
  "s il te plait",
];

const STOP_PATTERNS = [
  /^(?:stop|arrete|arrete toi|tais toi|silence|chut|coupe|ferme la|ca suffit|stoppe)$/,
];

const LEAVE_PATTERNS = [
  /^(?:quitte|quitte le vocal|pars|disparais|au revoir|deconnecte|deconnecte toi|degage|tu peux partir|bonne nuit|a plus)$/,
];

const REPEAT_PATTERNS = [
  /^(?:repete|repete ca|repete s il te plait|redis|redis ca|j ai pas entendu|tu peux repeter|pardon)$/,
];

const FREE_MODE_PATTERNS = [
  /^(?:mode libre|ecoute libre|sans mot cle|sans mot d activation|desactive le mot cle|parle librement)$/,
];

const WAKE_MODE_PATTERNS = [
  /^(?:mode mot cle|mode normal|avec mot cle|active le mot cle|mot d activation)$/,
];

const SWITCH_PREFIX_RE =
  /^(?:appelle|passe a|passe en|change en|change de voix pour|deviens|invoque)\s+(?:le\s+)?(.+)$/;

/** Normalizes text for accent-free, punctuation-free wake-word matching. */
export function normalizeVoiceText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’\-_,.;:!?()[\]"«»]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripLeadingGreetings(normalized: string): string {
  let out = normalized;
  let changed = true;
  while (changed) {
    changed = false;
    for (const g of WAKE_GREETINGS) {
      const re = new RegExp(`^${escapeRegExp(g)}(?:\\s+|$)`);
      if (re.test(out)) {
        out = out.replace(re, "").trim();
        changed = true;
        break;
      }
    }
  }
  return out;
}

function matchPersonaAlias(normalized: string): VoiceSanctuaryPersona | null {
  for (const [persona, aliases] of Object.entries(PERSONA_WAKE_ALIASES) as Array<
    [VoiceSanctuaryPersona, readonly string[]]
  >) {
    if (aliases.includes(normalized)) return persona;
  }
  return null;
}

function classifyControlCommand(
  normalizedRemainder: string,
  persona: VoiceSanctuaryPersona,
): VoiceWakeResult | null {
  if (!normalizedRemainder) return null;
  if (STOP_PATTERNS.some((re) => re.test(normalizedRemainder))) {
    return { kind: "stop", persona };
  }
  if (LEAVE_PATTERNS.some((re) => re.test(normalizedRemainder))) {
    return { kind: "leave", persona };
  }
  if (REPEAT_PATTERNS.some((re) => re.test(normalizedRemainder))) {
    return { kind: "repeat", persona };
  }
  if (FREE_MODE_PATTERNS.some((re) => re.test(normalizedRemainder))) {
    return { kind: "mode", persona, wakeWordRequired: false };
  }
  if (WAKE_MODE_PATTERNS.some((re) => re.test(normalizedRemainder))) {
    return { kind: "mode", persona, wakeWordRequired: true };
  }
  const sw = normalizedRemainder.match(SWITCH_PREFIX_RE);
  if (sw?.[1]) {
    const target = matchPersonaAlias(sw[1].trim());
    if (target) return { kind: "switch", persona: target };
  }
  return null;
}

function parseCustomWakeWords(customWakeWord?: string): string[] {
  if (!customWakeWord) return [];
  return customWakeWord
    .split(/[,;|]+/)
    .map((w) => normalizeVoiceText(w))
    .filter((w) => w.length >= 2);
}

/**
 * Matches a spoken transcript against persona names and optional custom wake words.
 * Supports:
 *  - Prefix activation: "Hey Shenron, quelle est la force de Freezer ?"
 *  - Suffix activation: "C'est qui Broly, Shenron ?"
 *  - Standalone arming: "Hey Shenron !" -> returns `{ kind: "arm" }`
 *  - Direct voice control: "Shenron, stop" / "Shenron, quitte le vocal"
 */
export function parseVoiceCommand(
  transcript: string,
  opts: {
    readonly activePersona: VoiceSanctuaryPersona;
    readonly customWakeWord?: string;
    readonly armed?: boolean;
  },
): VoiceWakeResult {
  const trimmed = transcript.trim();
  const normalized = normalizeVoiceText(trimmed);
  if (!normalized) return { kind: "ignored" };

  // Build candidate wake entries: custom words map to activePersona; persona aliases switch persona.
  const entries: Array<{ alias: string; persona: VoiceSanctuaryPersona }> = [];
  for (const custom of parseCustomWakeWords(opts.customWakeWord)) {
    entries.push({ alias: custom, persona: opts.activePersona });
  }
  for (const [persona, aliases] of Object.entries(PERSONA_WAKE_ALIASES) as Array<
    [VoiceSanctuaryPersona, readonly string[]]
  >) {
    for (const alias of aliases) {
      entries.push({ alias, persona });
    }
  }
  // Match longest aliases first ("maitre kaio" before "kaio", "grand pretre" before shorter terms).
  entries.sort((a, b) => b.alias.length - a.alias.length);

  const afterGreeting = stripLeadingGreetings(normalized);

  // 1. Prefix match: "[Hey] <wake word> [remainder]"
  for (const { alias, persona } of entries) {
    const prefixRe = new RegExp(`^${escapeRegExp(alias)}(?:\\s+(.*))?$`);
    const match = afterGreeting.match(prefixRe);
    if (!match) continue;
    const remainderNorm = (match[1] ?? "").trim();
    const control = classifyControlCommand(remainderNorm, persona);
    if (control) return control;
    if (remainderNorm.length < 2) {
      return { kind: "arm", persona, switchedPersona: persona !== opts.activePersona };
    }
    // Extract clean query preserving original casing/accents where possible.
    const query = stripWakePrefixFromOriginal(trimmed, alias) || remainderNorm;
    return {
      kind: "command",
      persona,
      query,
      switchedPersona: persona !== opts.activePersona,
    };
  }

  // 2. Suffix match: "<question>, <wake word> ?"
  for (const { alias, persona } of entries) {
    const suffixRe = new RegExp(`^(.*?)\\s+${escapeRegExp(alias)}$`);
    const match = normalized.match(suffixRe);
    if (!match) continue;
    const headNorm = stripLeadingGreetings((match[1] ?? "").trim());
    const control = classifyControlCommand(headNorm, persona);
    if (control) return control;
    if (headNorm.length < 2) {
      return { kind: "arm", persona, switchedPersona: persona !== opts.activePersona };
    }
    const query = stripWakeSuffixFromOriginal(trimmed, alias) || headNorm;
    return {
      kind: "command",
      persona,
      query,
      switchedPersona: persona !== opts.activePersona,
    };
  }

  // 3. Armed window fallback: user already said "Hey Shenron" within the last 12 seconds.
  if (opts.armed) {
    const control = classifyControlCommand(afterGreeting, opts.activePersona);
    if (control) return control;
    if (normalized.length >= 2) {
      return {
        kind: "command",
        persona: opts.activePersona,
        query: trimmed,
        switchedPersona: false,
      };
    }
  }

  return { kind: "ignored" };
}

function stripWakePrefixFromOriginal(original: string, normalizedAlias: string): string {
  const words = normalizedAlias.split(" ").map((w) => escapeRegExp(w));
  // Match accented/case-insensitive words by folding both strings to token arrays.
  const origTokens = original.trim().split(/\s+/);
  const fold = (tok: string) => normalizeVoiceText(tok);
  for (let i = 0; i <= origTokens.length - words.length; i += 1) {
    const slice = origTokens
      .slice(i, i + words.length)
      .map(fold)
      .join(" ");
    if (slice === normalizedAlias) {
      const rest = origTokens
        .slice(i + words.length)
        .join(" ")
        .replace(/^[\s,.:;!?–—-]+/, "")
        .trim();
      return rest;
    }
  }
  return original;
}

function stripWakeSuffixFromOriginal(original: string, normalizedAlias: string): string {
  const aliasLen = normalizedAlias.split(" ").length;
  const origTokens = original.trim().split(/\s+/);
  // Drop trailing punctuation-only tokens (French typography puts a space before `?` / `!`).
  let end = origTokens.length;
  while (end > 0 && normalizeVoiceText(origTokens[end - 1] ?? "") === "") {
    end -= 1;
  }
  if (end <= aliasLen) return "";
  const tail = origTokens
    .slice(end - aliasLen, end)
    .map(normalizeVoiceText)
    .join(" ");
  if (tail === normalizedAlias) {
    return origTokens
      .slice(0, end - aliasLen)
      .join(" ")
      .replace(/[\s,.:;!?–—-]+$/, "")
      .trim();
  }
  return original;
}
