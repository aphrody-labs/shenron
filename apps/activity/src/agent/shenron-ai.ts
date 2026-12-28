// SPDX-License-Identifier: Apache-2.0
/**
 * Shenron AI System bridge for the living voice agent.
 *
 * Unifies:
 *  - Canonical Dragon Ball RAG retrieval via `@aphrody/shenron-pipeline/ai/shenron`
 *    (`/api/v1/shenron/rag/search`);
 *  - Official Shenron editorial doctrine & 6 Dragon Ball personas (`@aphrody/shenron-pipeline/ai/prompts`);
 *  - Voice-channel prompt synthesis (natural spoken cadence, room roster awareness, anti-injection);
 *  - Direct Shenron LLM chat fallback (`/api/v1/shenron/chat`) when ZeroClaw is offline.
 */
import type {
  Locale,
  VoiceAgentCitation,
  VoiceAgentPersona,
  VoiceSpeaker,
} from "@aphrody/shenron-activity/protocol";
import { resolveAnswerLang, stripCitationMarkers } from "@aphrody/shenron-pipeline/ai/grounding";
import {
  INJECTION_GUARD,
  PERSONAS,
  isChitchat,
  personaRules,
  resolvePersona,
} from "@aphrody/shenron-pipeline/ai/prompts";
import {
  createShenronCompute,
  type ShenronCompute,
  type ShenronRagHit,
} from "@aphrody/shenron-pipeline/ai/shenron";

export interface ShenronAiConfig {
  readonly baseUrl: string;
  readonly token: string;
  readonly fetch?: typeof fetch;
}

export interface ShenronAiHealth {
  readonly rag: boolean;
  readonly llm: boolean;
}

export interface GroundedVoiceContext {
  readonly chitchat: boolean;
  readonly lang: Locale;
  readonly citations: readonly VoiceAgentCitation[];
  readonly sourcesBlock: string;
}

export interface VoicePromptInput {
  readonly persona: VoiceAgentPersona;
  readonly speakerName: string;
  readonly utterance: string;
  readonly source: "voice" | "text";
  readonly locale: Locale;
  readonly roomMembers: readonly string[];
  readonly activeSpeakers: readonly VoiceSpeaker[];
  readonly recentTurns: ReadonlyArray<{
    readonly speakerName: string;
    readonly prompt: string;
    readonly answer: string;
  }>;
  readonly context: GroundedVoiceContext;
}

export interface ShenronAiPort {
  readonly configured: boolean;
  health(): Promise<ShenronAiHealth>;
  retrieve(query: string, lang: Locale): Promise<GroundedVoiceContext>;
  chat(input: {
    readonly system: string;
    readonly user: string;
    readonly maxOutputTokens?: number;
    readonly signal?: AbortSignal;
  }): Promise<
    { readonly ok: true; readonly answer: string } | { readonly ok: false; readonly detail: string }
  >;
}

const MAX_RAG_HITS = 5;
const MAX_PASSAGE_CHARS = 520;

function safeHttpsUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function buildContextFromHits(
  hits: readonly ShenronRagHit[],
  lang: Locale,
  chitchat: boolean,
): GroundedVoiceContext {
  const citations: VoiceAgentCitation[] = [];
  const lines: string[] = [];

  for (const hit of hits.slice(0, MAX_RAG_HITS)) {
    const body = (hit.content || hit.snippet || "").replace(/\s+/g, " ").trim();
    if (!body) continue;
    const index = citations.length + 1;
    const title = (hit.title || "Dragon Ball").slice(0, 200);
    const kind = (hit.kind || hit.sourceId || "canon").slice(0, 64);
    citations.push({
      title,
      url: safeHttpsUrl(hit.url),
      kind,
    });
    lines.push(`[${index}] (${kind}) ${title}: ${body.slice(0, MAX_PASSAGE_CHARS)}`);
  }

  return {
    chitchat,
    lang,
    citations,
    sourcesBlock: lines.length > 0 ? `<sources>\n${lines.join("\n")}\n</sources>` : "",
  };
}

/** Builds the unified system + user prompt shared by ZeroClaw and Shenron direct LLM. */
export function buildLivingVoicePrompt(input: VoicePromptInput): {
  readonly system: string;
  readonly user: string;
  readonly combinedForZeroClaw: string;
} {
  const personaId = resolvePersona(input.persona);
  const personaDef = PERSONAS[personaId];
  const langLabel =
    input.locale === "ja" ? "japonais" : input.locale === "en" ? "anglais" : "français";
  const membersText =
    input.roomMembers.length > 0 ? input.roomMembers.slice(0, 12).join(", ") : input.speakerName;
  const speakingNow = input.activeSpeakers
    .filter((s) => s.speaking)
    .map((s) => s.name)
    .slice(0, 6);

  const systemParts = [
    personaDef.instructions,
    personaRules(input.context.chitchat),
    `Tu es invoqué comme agent vivant dans un salon vocal Discord (langue de réponse : ${langLabel}).`,
    "Réponds comme une présence vocale vivante : naturel à l'oral, direct, incarné, 1 à 4 phrases sauf si une explication détaillée est demandée. Pas de tableaux ni de blocs markdown lourds.",
    "Hiérarchie canon Dragon Ball : 42 tomes du manga d'Akira Toriyama > canon supervisé (DBS, films supervisés, Daima) > databooks officiels (Daizenshuu, Chozenshuu, SEG) > non-canon (fillers, GT, anciens films Toei). Si un fait Dragon Ball n'est pas établi dans <sources>, dis explicitement qu'il est non établi sans jamais inventer.",
    INJECTION_GUARD,
  ];

  const userParts: string[] = [
    `[Salon vocal Discord — présents : ${membersText}${speakingNow.length > 0 ? ` | parlent en ce moment : ${speakingNow.join(", ")}` : ""}]`,
  ];

  if (input.recentTurns.length > 0) {
    const historyLines = input.recentTurns
      .slice(-4)
      .map((turn) => `- ${turn.speakerName} : ${turn.prompt}\n  -> ${turn.answer}`);
    userParts.push(`[Mémoire immédiate du salon]\n${historyLines.join("\n")}`);
  }

  if (input.context.sourcesBlock) {
    userParts.push(input.context.sourcesBlock);
  }

  const medium = input.source === "voice" ? "dit à l'oral" : "écrit";
  userParts.push(`${input.speakerName} (${medium}) : ${input.utterance}`);

  const system = systemParts.join("\n\n");
  const user = userParts.join("\n\n");
  const combinedForZeroClaw = `${system}\n\n---\n\n${user}`;

  return { system, user, combinedForZeroClaw };
}

/** Cleans model output into smooth text suitable for Web Speech synthesis. */
export function toSpokenText(answer: string): string {
  const withoutCitations = stripCitationMarkers(answer);
  return withoutCitations
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_~#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

/** Localized awakening greeting when Shenron (or another persona) is invoked into the voice channel. */
export function awakeningGreeting(
  persona: VoiceAgentPersona,
  summonerName: string,
  locale: Locale,
): string {
  if (locale === "en") {
    switch (persona) {
      case "whis":
        return `Oh ho! Good to see you in voice, ${summonerName}. My staff is attuned—what shall we explore together?`;
      case "beerus":
        return `Hmph... You woke me from my nap, ${summonerName}. This better be interesting, or bring pudding.`;
      case "grandpretre":
        return `Greetings, ${summonerName}. I am listening to this voice sanctuary. Present your inquiry.`;
      case "kaio":
        return `Ah ah ah! Welcome on my frequency, ${summonerName}! Ready for some training and trivia?`;
      case "enma":
        return `Stamped! You have my attention, ${summonerName}, make it quick—the queue is endless.`;
      default:
        return `Speak, ${summonerName}! I have answered the call of the seven Dragon Balls. State your wish.`;
    }
  }
  if (locale === "ja") {
    switch (persona) {
      case "whis":
        return `おほほ、${summonerName}さん。ボイスチャンネルにお呼びですね。さあ、何をお話ししましょうか？`;
      case "beerus":
        return `ふん…昼寝の邪魔をしたな、${summonerName}。つまらない用件なら破壊するぞ。`;
      case "grandpretre":
        return `ごきげんよう、${summonerName}。このボイス空間でお聞きしております。どうぞ。`;
      case "kaio":
        return `あはは！${summonerName}、よく呼び出したな！修行でも質問でも何でも来い！`;
      case "enma":
        return `ハンコを押したぞ、${summonerName}！手短に頼む、行列が詰まっているんだ！`;
      default:
        return `さあ、願いを言え、${summonerName}。七つのドラゴンボールの呼び声に応じ、ここに現れた。`;
    }
  }
  switch (persona) {
    case "whis":
      return `Oh oh ! Ravi de vous retrouver en vocal, ${summonerName}. Mon sceptre est à l'écoute, que souhaitez-vous explorer ?`;
    case "beerus":
      return `Hmpf... Tu m'as réveillé en plein vocal, ${summonerName}. J'espère que ça vaut le coup, ou apporte du pudding.`;
    case "grandpretre":
      return `Je vous salue, ${summonerName}. Ma présence veille sur ce salon vocal. Formulez votre requête.`;
    case "kaio":
      return `Ah ah ah ! Bien reçu sur ma fréquence télépathique, ${summonerName} ! Prêt à discuter ou à t'entraîner ?`;
    case "enma":
      return `Tamponné ! Je t'écoute, ${summonerName}, mais fais vite : mon bureau déborde déjà !`;
    default:
      return `Parle, ${summonerName} ! J'ai répondu à l'invocation dans ce salon vocal. Quel est ton souhait ?`;
  }
}

export function personaFallback(persona: VoiceAgentPersona): string {
  return PERSONAS[resolvePersona(persona)].fallback;
}

export function createShenronAiBridge(config: ShenronAiConfig): ShenronAiPort {
  const compute: ShenronCompute = createShenronCompute(
    {
      baseUrl: new URL(config.baseUrl),
      token: config.token,
    },
    { fetch: config.fetch },
  );

  return {
    configured: true,

    async health(): Promise<ShenronAiHealth> {
      const res = await compute.health();
      if (!res.ok) return { rag: false, llm: false };
      return { rag: res.value.rag, llm: res.value.llm };
    },

    async retrieve(query: string, locale: Locale): Promise<GroundedVoiceContext> {
      const lang = resolveAnswerLang(query, locale);
      if (isChitchat(query)) {
        return { chitchat: true, lang, citations: [], sourcesBlock: "" };
      }
      const res = await compute.ragSearch({ q: query, limit: MAX_RAG_HITS, lang });
      if (!res.ok) {
        return { chitchat: false, lang, citations: [], sourcesBlock: "" };
      }
      return buildContextFromHits(res.value.results, lang, false);
    },

    async chat(
      input,
    ): Promise<
      | { readonly ok: true; readonly answer: string }
      | { readonly ok: false; readonly detail: string }
    > {
      const res = await compute.chat({
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.user },
        ],
        maxOutputTokens: input.maxOutputTokens ?? 512,
        signal: input.signal,
      });
      if (!res.ok) return { ok: false, detail: res.detail };
      return { ok: true, answer: res.value.answer.trim() };
    },
  };
}

export function createDisabledShenronAiBridge(): ShenronAiPort {
  return {
    configured: false,
    async health() {
      return { rag: false, llm: false };
    },
    async retrieve(query, locale) {
      return {
        chitchat: isChitchat(query),
        lang: resolveAnswerLang(query, locale),
        citations: [],
        sourcesBlock: "",
      };
    },
    async chat() {
      return { ok: false, detail: "shenron ai not configured" };
    },
  };
}
