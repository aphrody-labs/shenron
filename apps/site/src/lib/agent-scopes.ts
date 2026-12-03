/**
 * agent-scopes — le vocabulaire des portées d'agent, **client-safe**.
 *
 * Séparé de `lib/agent-keys.ts` (marqué `server-only`, il touche la base et le
 * hachage des jetons) parce que trois surfaces en ont besoin hors serveur :
 * l'écran d'administration qui coche les portées, la page de documentation
 * publique qui les explique, et les tests qui vérifient qu'une portée inventée
 * ne peut pas entrer en base.
 */
import { parseScopes as parseScopesIn } from "@aphrody/shenron-auth/agent-keys";
import { AGENT_SCOPES, type AgentScope } from "@/db/schema";
import type { Dictionary } from "@/lib/i18n";

export type ScopeMessageKey = keyof Dictionary["agentScopes"];

/**
 * Clé de la description courte d'une portée dans le catalogue `agentScopes`
 * (`write:articles` → `writeArticles`). Le catalogue est la seule source du texte :
 * l'écran d'administration le traduit, le schéma OpenAPI en reprend la version française.
 */
export function scopeMessageKey(scope: AgentScope): ScopeMessageKey {
  // Every scope has its key: `tests/agent-api.test.ts` checks it in each catalogue.
  return scope.replace(/:([a-z])/g, (_, letter: string) => letter.toUpperCase()) as ScopeMessageKey;
}

/**
 * Normalise une liste de portées venue d'un formulaire ou d'un appel d'API.
 *
 * Dédoublonnée et bornée au vocabulaire connu : une portée inventée ne doit
 * jamais atteindre la base, sinon un contrôle `includes()` plus loin laisserait
 * passer ce que personne n'a relu. `parseScopes` de `@aphrody/shenron-auth/agent-keys`
 * lié à `AGENT_SCOPES` ; une entrée qui n'est pas un tableau donne `[]`.
 */
export function parseScopes(input: unknown): AgentScope[] {
  return parseScopesIn(AGENT_SCOPES, input) ?? [];
}
