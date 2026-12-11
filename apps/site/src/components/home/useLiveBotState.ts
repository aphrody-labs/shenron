"use client";

// État LIVE du bot pour la home : poll des stats publiques + personas en ligne
// toutes les 25 s (gelé quand l'onglet est masqué) + flux SSE `a2a/events` pour
// la pulsation temps réel. Tout est défensif (try/catch, fallback sur l'état SSR
// initial) : la home reflète l'état réel mais ne casse jamais si l'API hoquette.
import { useEffect, useState } from "react";

const API_BASE = "";

export interface BotStats {
  users: number;
  totalXp: number;
  totalZeni: number;
  achievementsUnlocked: number;
  shopItems: number;
  inventoryItems: number;
}

export interface PersonaLive {
  id: string;
  name: string;
  avatar: string | null;
  avatarUrl?: string | null;
  online: boolean;
}

export interface TopMember {
  rank: number;
  discordId: string;
  username: string | null;
  avatarUrl: string | null;
  xp: number;
  level: number;
}

interface PresenceMember {
  id: string;
  username: string;
  avatarUrl: string;
  status: string;
}
export interface PresenceState {
  total: number;
  online: number;
  members: PresenceMember[];
}

interface LiveEvent {
  key: number;
  type: string;
  label: string;
}

export interface LiveState {
  stats: BotStats;
  personas: PersonaLive[];
  topMembers: TopMember[];
  topMembersAvailable: boolean;
  presence: PresenceState;
  onlineCount: number;
  connected: boolean;
  events: LiveEvent[];
}

/** Sondage des stats et de la présence publiques. */
const PERIODE_SANS_FLUX = 25_000;
const EMPTY_EVENTS: LiveEvent[] = [];

export function useLiveBotState(initial: {
  stats: BotStats;
  personas: PersonaLive[];
  topMembers?: TopMember[];
  topMembersAvailable?: boolean;
  presence?: PresenceState;
}): LiveState {
  const [stats, setStats] = useState<BotStats>(initial.stats);
  const [personas, setPersonas] = useState<PersonaLive[]>(initial.personas);
  const [topMembers, setTopMembers] = useState<TopMember[]>(initial.topMembers ?? []);
  const [topMembersAvailable, setTopMembersAvailable] = useState(
    initial.topMembersAvailable ?? (initial.topMembers?.length ?? 0) > 0,
  );
  const [presence, setPresence] = useState<PresenceState>(
    initial.presence ?? { total: 0, online: 0, members: [] },
  );

  // ── Poll stats + personas ───────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    const ac = new AbortController();

    // Un sondage plus lent ne doit pas doubler le précédent ni, en arrivant
    // après, écraser des chiffres plus récents : un seul vol à la fois, et
    // chaque source échoue seule (une API en erreur ne fige pas les autres).
    let inFlight = false;
    const get = (path: string) =>
      fetch(`${API_BASE}${path}`, {
        signal: AbortSignal.any([ac.signal, AbortSignal.timeout(10_000)]),
        cache: "no-store",
      }).then((r) => (r.ok ? r.json() : null));
    async function pull() {
      if (typeof document !== "undefined" && document.hidden) return;
      if (inFlight) return;
      inFlight = true;
      try {
        const [s, p, lb, pr] = (
          await Promise.allSettled([
            get("/api/public/stats"),
            get("/api/public/personas"),
            get("/api/public/leaderboard?enrich=1&limit=12"),
            get("/api/public/presence"),
          ])
        ).map((r) => (r.status === "fulfilled" ? r.value : null));
        if (!alive) return;
        if (s && typeof s.users === "number") setStats((prev) => ({ ...prev, ...s }));
        // Liste vide valide = plus aucune persona en ligne : on l'applique.
        if (Array.isArray(p?.personas)) setPersonas(p.personas);
        if (Array.isArray(lb?.leaderboard)) {
          setTopMembers(lb.leaderboard);
          setTopMembersAvailable(true);
        }
        if (pr && typeof pr.online === "number") setPresence(pr);
      } finally {
        inFlight = false;
      }
    }

    // Cadence adaptée à ce que le flux temps réel apporte déjà.
    //
    // Le SSE pousse les changements dès qu'ils surviennent : continuer à
    // tirer quatre requêtes toutes les 25 s par-dessus, c'est 576 requêtes
    // par heure et par onglet ouvert vers l'API du bot, pour redemander ce
    // qu'on vient de recevoir. Le sondage garde alors un rôle de filet — il
    // rattrape ce qu'un événement manqué aurait laissé passer — mais à une
    // cadence de filet.
    const id = setInterval(pull, PERIODE_SANS_FLUX);

    const onVis = () => {
      if (!document.hidden) pull();
    };
    document.addEventListener("visibilitychange", onVis);
    pull();
    return () => {
      alive = false;
      ac.abort();
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Live SSE `/api/a2a/events` was retired; polling above refreshes live bot stats & presence cleanly.

  const onlineCount = personas.reduce((n, p) => n + (p.online ? 1 : 0), 0);
  return {
    stats,
    personas,
    topMembers,
    topMembersAvailable,
    presence,
    onlineCount,
    connected: false,
    events: EMPTY_EVENTS,
  };
}
