/* oxlint-disable react/exhaustive-effect-dependencies, react/no-array-index-key, react/set-state-in-effect -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { useState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { PageShell } from "@/components/kit";
import dynamic from "next/dynamic";
import { SITE_URL } from "@/lib/config";
import {
  Send,
  Sparkles,
  BookOpen,
  HelpCircle,
  RefreshCw,
  ChevronRight,
  Compass,
} from "lucide-react";
import { nowMs, randomId } from "@/lib/clock";

const KiCanvas = dynamic(() => import("@/components/site/KiCanvas").then((m) => m.KiCanvas), {
  ssr: false,
});

/**
 * Un extrait de source renvoyé par le RAG (`/api/chat`). Le champ `url` peut
 * manquer sur un chunk sans page d'atterrissage : il est donc optionnel ici, et
 * le rendu ne fabrique de lien que lorsqu'il est présent.
 */
interface SourceRag {
  kind?: string;
  url?: string | null;
  title?: string;
  snippet?: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  hits?: SourceRag[];
  mode?: string;
}

const PERSONAS = {
  whis: {
    id: "whis",
    name: "Whis",
    avatar: "/assets/personas/whis.png",
    sigil: "天",
    accentColor: "from-cyan-400 to-amber-300",
    shadowColor: "shadow-cyan-500/10",
    glowBg: "rgba(34, 211, 238, 0.12)",
    borderColor: "border-cyan-500/20",
    bubbleBg: "bg-cyan-500/10 border-cyan-500/20 text-cyan-100",
    textColor: "text-cyan-300",
    kiColor: 0x22d3ee,
    kiAccent: 0xfcd34d,
    density: 0.8,
  },
  beerus: {
    id: "beerus",
    name: "Beerus",
    avatar: "/assets/personas/beerus.png",
    sigil: "破",
    accentColor: "from-violet-600 to-amber-400",
    shadowColor: "shadow-violet-500/10",
    glowBg: "rgba(139, 92, 246, 0.12)",
    borderColor: "border-violet-500/25",
    bubbleBg: "bg-violet-500/10 border-violet-500/20 text-violet-100",
    textColor: "text-violet-300",
    kiColor: 0xa855f7,
    kiAccent: 0xec4899,
    density: 1.2,
  },
  shenron: {
    id: "shenron",
    name: "Shenron",
    avatar: "/assets/personas/shenron.png",
    sigil: "龍",
    accentColor: "from-emerald-500 to-amber-400",
    shadowColor: "shadow-emerald-500/10",
    glowBg: "rgba(16, 185, 129, 0.12)",
    borderColor: "border-emerald-500/20",
    bubbleBg: "bg-emerald-500/10 border-emerald-500/20 text-emerald-200",
    textColor: "text-emerald-300",
    kiColor: 0x10b981,
    kiAccent: 0xf59e0b,
    density: 0.9,
  },
  grandpretre: {
    id: "grandpretre",
    name: "Grand Prêtre",
    avatar: "/assets/personas/grandpretre.png",
    sigil: "神",
    accentColor: "from-sky-300 to-blue-600",
    shadowColor: "shadow-sky-500/10",
    glowBg: "rgba(125, 211, 252, 0.12)",
    borderColor: "border-sky-500/20",
    bubbleBg: "bg-sky-500/10 border-sky-500/20 text-sky-100",
    textColor: "text-sky-300",
    kiColor: 0x7dd3fc,
    kiAccent: 0x2563eb,
    density: 0.7,
  },
  kaio: {
    id: "kaio",
    name: "Maître Kaïo",
    avatar: "/assets/personas/kaio.png",
    sigil: "界",
    accentColor: "from-emerald-400 to-sky-400",
    shadowColor: "shadow-emerald-500/10",
    glowBg: "rgba(52, 211, 153, 0.12)",
    borderColor: "border-emerald-500/20",
    bubbleBg: "bg-emerald-500/10 border-emerald-500/20 text-emerald-100",
    textColor: "text-emerald-300",
    kiColor: 0x34d399,
    kiAccent: 0x38bdf8,
    density: 0.9,
  },
  enma: {
    id: "enma",
    name: "Enma Daïō",
    avatar: "/assets/personas/enma.png",
    sigil: "閻",
    accentColor: "from-red-500 to-amber-600",
    shadowColor: "shadow-red-500/10",
    glowBg: "rgba(239, 68, 68, 0.12)",
    borderColor: "border-red-500/20",
    bubbleBg: "bg-red-500/10 border-red-500/20 text-red-100",
    textColor: "text-red-300",
    kiColor: 0xef4444,
    kiAccent: 0xd97706,
    density: 1.1,
  },
};

type PersonaId = keyof typeof PERSONAS;

/** Suggested questions per oracle: `ask.personas.<id>.suggestion1..3`. */
const SUGGESTION_KEYS = ["suggestion1", "suggestion2", "suggestion3"] as const;

export default function AskPage() {
  const t = useTranslations("ask");
  const [persona, setPersona] = useState<PersonaId>("whis");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeSources, setActiveSources] = useState<SourceRag[]>([]);
  const [searchMode, setSearchMode] = useState<string>("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatTheme = PERSONAS[persona];
  const personaRole = t(`personas.${persona}.role`);
  // The welcome message is stored without text and translated at render time,
  // so switching language does not wipe the conversation.
  const welcomeText = t(`personas.${persona}.welcome`);

  /**
   * Numéro de la conversation en cours. Changer d'oracle (ou réinitialiser)
   * l'incrémente : une réponse encore en vol quand on change d'interlocuteur
   * était sinon recollée sous le nouveau message d'accueil, attribuée au
   * mauvais persona.
   */
  const conversation = useRef(0);

  // Initialisation des messages et de la session
  useEffect(() => {
    conversation.current += 1;
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: "",
      },
    ]);
    setActiveSources([]);
    setSearchMode("");
  }, [persona]);

  // Question passée en URL (`/ask?q=…`) — c'est la sortie « poser la question »
  // de la palette ⌘K. Elle est REPORTÉE dans le champ de saisie, une seule fois ;
  // c'est l'utilisateur qui l'envoie. Sans ce relais, la question tapée dans la
  // recherche était perdue à la navigation et il fallait la retaper. L'envoi
  // automatique est volontairement écarté : la question partirait sur la simple
  // ouverture d'un lien, sans que son auteur puisse la relire ni choisir son
  // oracle — et chaque appel coûte une recherche hybride plus un appel au modèle.
  const questionUrlReportee = useRef(false);
  useEffect(() => {
    if (questionUrlReportee.current) return;
    const q = new URLSearchParams(window.location.search).get("q")?.trim();
    if (!q) return;
    questionUrlReportee.current = true;
    setInput(q);
  }, []);

  // Scroll automatique — jamais au premier rendu : le seul message présent est
  // alors l'accueil, et faire défiler la page vers le bas de la colonne de chat
  // dès l'arrivée sur `/ask` masquait le titre et le sélecteur d'oracle.
  useEffect(() => {
    if (messages.length <= 1 && !isLoading) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, isLoading]);

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMsg = textToSend.trim();
    const userMsgId = randomId();
    const conversationEnvoi = conversation.current;

    setInput("");
    setMessages((prev) => [...prev, { id: userMsgId, role: "user", content: userMsg }]);
    setIsLoading(true);

    try {
      let sid = "";
      if (typeof window !== "undefined") {
        sid = localStorage.getItem("dbfr_chat_session") || "";
        if (!sid) {
          sid = randomId() + nowMs().toString(36);
          localStorage.setItem("dbfr_chat_session", sid);
        }
      }

      const url = `/api/chat?q=${encodeURIComponent(userMsg)}&persona=${persona}${sid ? `&session=${encodeURIComponent(sid)}` : ""}`;
      const res = await fetch(url);

      if (!res.ok) {
        throw new Error("Perturbation de l'autre monde détectée");
      }

      const data = await res.json();
      // La conversation a changé pendant l'attente → la réponse ne concerne
      // plus l'oracle affiché : on la jette au lieu de l'afficher sous lui.
      if (conversation.current !== conversationEnvoi) return;
      const botResponse = data.answer || t("noAnswer");

      // La colonne « Sources consultées » décrit la DERNIÈRE réponse. Ne la
      // remplir que lorsqu'il y a des extraits laissait ceux de la question
      // précédente affichés à côté d'un texte auquel ils n'avaient pas servi —
      // des sources attribuées à tort. Une réponse sans extrait la vide.
      const extraits: SourceRag[] = Array.isArray(data.hits) ? data.hits : [];
      setActiveSources(extraits);
      setSearchMode(extraits.length > 0 ? data.mode || "hybrid" : "");

      const botMsgId = randomId();
      setMessages((prev) => [
        ...prev,
        {
          id: botMsgId,
          role: "assistant",
          content: botResponse,
          hits: extraits,
          mode: data.mode,
        },
      ]);
    } catch (err) {
      console.error(err);
      if (conversation.current !== conversationEnvoi) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: t("error"),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearHistory = () => {
    conversation.current += 1;
    try {
      // Safari en navigation privée refuse l'accès au stockage : la remise à
      // zéro de l'affichage ne doit pas dépendre de sa réussite.
      localStorage.removeItem("dbfr_chat_session");
    } catch {
      /* stockage indisponible — sans conséquence ici */
    }
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: "",
      },
    ]);
    setActiveSources([]);
    setSearchMode("");
  };

  return (
    <div className="flex-1 w-full min-h-[calc(100vh-4rem)] flex flex-col bg-dbz-bg relative overflow-hidden">
      {/* Arrière-plan thématique dynamique */}
      <div
        className="absolute inset-0 z-0 pointer-events-none transition-all duration-1000 ease-in-out opacity-20"
        style={{
          background: `radial-gradient(circle at 50% 30%, ${chatTheme.glowBg}, transparent 65%)`,
        }}
      />

      {/* WebGPU Ki canvas background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-20 transition-all duration-1000">
        <KiCanvas
          key={persona} // Force re-mount on swap to reset system preference resizing correctly
          color={chatTheme.kiColor}
          colorAccent={chatTheme.kiAccent}
          density={chatTheme.density}
          className="w-full h-full"
        />
      </div>

      {/* Même colonne et même gouttière que le reste du site ; les classes de
			    disposition (deux colonnes à partir de `lg`) restent propres à cette
			    page, le shell ne porte que la largeur et le rythme. */}
      <PageShell
        width="wide"
        rhythm="tight"
        className="relative z-10 flex flex-1 flex-col gap-6 lg:flex-row"
      >
        {/* Colonne de Gauche : Sélecteur de Persona + Suggestions */}
        <div className="w-full lg:w-80 flex flex-col gap-3 sm:gap-5 shrink-0">
          {/* Titre */}
          <div className="dbz-panel rounded-2xl p-4 sm:p-5 bg-dbz-card/60 border border-white/10">
            <div className="flex items-center gap-2 mb-1.5 sm:mb-2.5">
              <Sparkles className="w-4 h-4 text-dbz-orange animate-pulse" />
              <span className="scouter-text text-xs text-dbz-orange font-bold">
                {t("connected")}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-saiyan tracking-widest text-white mb-1.5">
              {t("title")}
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed font-sans">{t("intro")}</p>
          </div>

          {/* Sélecteur (rail horizontal sur mobile pour afficher le chat dès le premier écran) */}
          <div className="dbz-panel rounded-2xl p-3 sm:p-4 bg-dbz-card/60 border border-white/10">
            <h2 className="text-xs uppercase tracking-[0.2em] text-zinc-400 font-bold mb-2.5 px-1 font-display">
              {t("chooseOracle")}
            </h2>
            <div className="mobile-scroll-x flex flex-nowrap gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {(Object.keys(PERSONAS) as PersonaId[]).map((pId) => {
                const p = PERSONAS[pId];
                const isSelected = persona === pId;
                return (
                  <button
                    key={pId}
                    type="button"
                    onClick={() => setPersona(pId)}
                    aria-pressed={isSelected}
                    className={`min-h-11 shrink-0 lg:w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-all duration-200 ${
                      isSelected
                        ? `bg-gradient-to-r ${p.accentColor} text-black font-semibold border-transparent shadow-lg ${p.shadowColor}`
                        : "bg-black/35 border-white/10 text-zinc-300 hover:bg-white/5 hover:border-white/20"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`grid size-8 shrink-0 place-items-center rounded-full border font-jp text-sm font-black ${
                        isSelected
                          ? "border-black/25 bg-black/15 text-black"
                          : "border-white/15 bg-black/50 text-white"
                      }`}
                    >
                      {p.sigil}
                    </span>
                    <div className="min-w-0 lg:flex-1">
                      <p
                        className={`whitespace-nowrap text-sm font-display font-bold leading-tight ${isSelected ? "text-black" : "text-white"}`}
                      >
                        {p.name}
                      </p>
                      <p
                        className={`hidden lg:block text-[11px] truncate uppercase tracking-wider ${isSelected ? "text-black/75" : "text-zinc-400"}`}
                      >
                        {t(`personas.${pId}.role`)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Suggestions */}
          <div className="dbz-panel p-5 bg-dbz-card/40 border border-white/5 backdrop-blur-md flex-1 hidden lg:flex flex-col">
            <div className="flex items-center gap-2 mb-4">
              <HelpCircle className="w-4 h-4 text-dbz-orange" />
              <h3 className="text-xs uppercase tracking-[0.2em] text-zinc-300 font-bold font-display">
                {t("suggested")}
              </h3>
            </div>
            <div className="flex flex-col gap-3 flex-1">
              {SUGGESTION_KEYS.map((k) => t(`personas.${persona}.${k}`)).map((sug, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(sug)}
                  disabled={isLoading}
                  className="group text-left p-3 rounded-xl bg-black/25 border border-white/5 hover:border-dbz-orange/40 text-xs text-zinc-300 hover:text-white transition-all duration-300 flex items-start gap-2 disabled:opacity-50 disabled:pointer-events-none"
                >
                  <ChevronRight className="w-3.5 h-3.5 mt-0.5 shrink-0 text-dbz-orange/70 group-hover:text-dbz-orange transition-colors" />
                  <span className="font-sans leading-relaxed">{sug}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Colonne du Milieu : Chat principal */}
        <div className="flex-1 flex flex-col min-h-[500px] dbz-panel bg-black/40 border border-white/5 backdrop-blur-md overflow-hidden relative">
          {/* Sub-Header Chat */}
          <div className="p-4 border-b border-white/5 bg-white/[0.02] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                aria-hidden
                className={`w-10 h-10 rounded-full bg-gradient-to-br ${chatTheme.accentColor} p-0.5 relative shrink-0`}
              >
                <span className="grid h-full w-full place-items-center rounded-full bg-black/85 font-jp text-base font-black text-white">
                  {chatTheme.sigil}
                </span>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-black" />
              </div>
              <div>
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-1.5">
                  {chatTheme.name}
                </h2>
                <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                  {personaRole}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={clearHistory}
              // Le libellé disparaît sous 640 px : sans `aria-label`, le bouton
              // n'avait plus aucun nom accessible sur mobile. `cible-44` porte
              // la zone tactile à 44 px sans grossir le dessin.
              aria-label={t("clear")}
              className="cible-44 p-2 rounded-lg bg-white/5 border border-white/5 hover:border-white/10 text-zinc-400 hover:text-white transition-all text-xs flex items-center gap-1.5 font-display"
              title={t("clear")}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t("reset")}</span>
            </button>
          </div>

          {/* Corps des messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 max-h-[600px] scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 max-w-[85%] ${
                  msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
                }`}
              >
                {msg.role === "assistant" && (
                  <div
                    aria-hidden
                    className="w-8 h-8 rounded-full bg-black/60 border border-white/15 flex items-center justify-center font-jp text-xs font-black text-white shrink-0 mt-0.5 select-none"
                  >
                    {chatTheme.sigil}
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <div
                    className={`p-3.5 sm:p-4 rounded-2xl text-sm leading-relaxed font-sans shadow-md ${
                      msg.role === "user"
                        ? "bg-gradient-to-r from-amber-500 to-orange-600 text-black font-semibold rounded-tr-none"
                        : `${chatTheme.bubbleBg} border rounded-tl-none`
                    }`}
                  >
                    {msg.id === "welcome" ? welcomeText : msg.content}
                  </div>
                  {msg.hits && msg.hits.length > 0 && (
                    <div className="flex items-center gap-1 px-1 mt-1 text-[11px] text-zinc-400">
                      <BookOpen className="w-3 h-3 text-dbz-orange/70" />
                      <span>
                        {t(msg.mode === "hybrid+rerank" ? "ragHybrid" : "ragLexical", {
                          count: msg.hits.length,
                        })}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start gap-3 mr-auto max-w-[85%]">
                <div
                  aria-hidden
                  className="w-8 h-8 rounded-full bg-black/60 border border-white/15 flex items-center justify-center font-jp text-xs font-black text-white shrink-0 select-none"
                >
                  {chatTheme.sigil}
                </div>
                <output
                  aria-label={t("typing")}
                  className={`p-4 rounded-2xl border rounded-tl-none ${chatTheme.bubbleBg} flex items-center gap-1.5`}
                >
                  <span
                    className="w-2 h-2 rounded-full bg-current opacity-70 animate-pulse motion-reduce:animate-none"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-current opacity-70 animate-pulse motion-reduce:animate-none"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-current opacity-70 animate-pulse motion-reduce:animate-none"
                    style={{ animationDelay: "300ms" }}
                  />
                </output>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Mobile quick prompt suggestions */}
          <div className="mobile-scroll-x flex flex-nowrap gap-2 overflow-x-auto border-t border-white/5 px-3 py-2 lg:hidden">
            {SUGGESTION_KEYS.map((k) => t(`personas.${persona}.${k}`)).map((sug, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSend(sug)}
                disabled={isLoading}
                className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-white/12 bg-white/[0.04] px-3.5 text-xs text-zinc-200 transition hover:border-dbz-orange/50 hover:text-white disabled:opacity-50"
              >
                {sug}
              </button>
            ))}
          </div>

          {/* Formulaire d'envoi */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="p-4 border-t border-white/5 bg-white/[0.01] flex gap-3 items-center relative z-20"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label={t("inputLabel")}
              placeholder={t(`personas.${persona}.placeholder`)}
              disabled={isLoading}
              className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-dbz-orange/50 transition-all font-sans"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className={`h-11 px-5 rounded-xl bg-gradient-to-r ${chatTheme.accentColor} text-black font-bold text-sm flex items-center gap-2 hover:scale-[1.03] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none shadow-lg`}
            >
              <span className="hidden sm:inline">{t("send")}</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Colonne de Droite : Sources / RAG Hits */}
        <div className="w-full lg:w-80 shrink-0">
          <div className="dbz-panel p-6 bg-dbz-card/40 border border-white/5 backdrop-blur-md h-full flex flex-col">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-5 h-5 text-dbz-orange" />
              <h3 className="text-xs uppercase tracking-[0.2em] text-zinc-300 font-bold font-display">
                {t("sourcesTitle")}
              </h3>
            </div>

            {activeSources.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border border-dashed border-white/5 rounded-2xl bg-black/20">
                <Compass className="w-8 h-8 text-zinc-600 mb-3" />
                <p className="text-xs text-zinc-500 font-sans">{t("sourcesEmpty")}</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 flex-1 overflow-y-auto max-h-[520px] scrollbar-thin">
                <div className="flex items-center justify-between text-[10px] text-zinc-500 border-b border-white/5 pb-2">
                  <span>{t("mode", { mode: searchMode.toUpperCase() })}</span>
                  <span>
                    {t("documents", {
                      count: activeSources.filter((s) => s.kind !== "page_context").length,
                    })}
                  </span>
                </div>

                {activeSources
                  .filter((s) => s.kind !== "page_context")
                  .map((src, i) => {
                    // Résolution en URL absolue. `src.url` peut manquer (chunk sans
                    // page d'atterrissage) : lire `.startsWith` dessus faisait
                    // tomber TOUTE la page sur une seule source mal formée. Le
                    // domaine vient de `@/lib/config`, jamais réécrit en dur.
                    const chemin = typeof src.url === "string" ? src.url.trim() : "";
                    const fullUrl = !chemin
                      ? null
                      : chemin.startsWith("http")
                        ? chemin
                        : `${SITE_URL}${chemin.startsWith("/") ? "" : "/"}${chemin}`;
                    // Sans URL exploitable, la carte reste affichée mais n'est plus
                    // un lien : un `<a>` sans `href` n'est ni cliquable ni focusable.
                    return (
                      <a
                        key={`${chemin || "sans-lien"}-${i}`}
                        {...(fullUrl
                          ? { href: fullUrl, target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                        className="block p-3 rounded-xl bg-black/25 border border-white/5 hover:border-dbz-orange/40 transition-all duration-300 group"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[9px] uppercase tracking-wider text-dbz-orange font-bold font-display bg-dbz-orange/10 px-2 py-0.5 rounded border border-dbz-orange/20">
                            {src.kind === "character" ? t("kindCharacter") : src.kind}
                          </span>
                          <span className="text-[9px] text-zinc-500 font-sans">
                            {t("sourceNumber", { n: i + 1 })}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-white group-hover:text-dbz-orange transition-colors truncate">
                          {src.title}
                        </h4>
                        <p className="text-[10px] text-zinc-400 mt-1 line-clamp-2 font-sans leading-relaxed">
                          {src.snippet}
                        </p>
                      </a>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </PageShell>
    </div>
  );
}
