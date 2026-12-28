/* oxlint-disable react/no-array-index-key -- legacy UI kept as-is (behavior-preserving lint pass) */
import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { getShenronCommands, getShenronPersonas } from "@/lib/shenron";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { T } from "@/components/T";
import { CommandSearch, CommandsEmpty } from "./CommandsClient";

const COMMANDS_TITLE = "Commandes Discord Dragon Ball";
const COMMANDS_DESCRIPTION =
  "La liste complète des commandes Discord de Dragon Ball France, persona par persona : économie, niveaux, wiki, modération et mini-jeux.";

export const metadata: Metadata = {
  title: COMMANDS_TITLE,
  description: COMMANDS_DESCRIPTION,
  keywords: mergeKeywords(
    ["commandes Discord Dragon Ball", "bot Shenron", "bot Discord Dragon Ball"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: "Commandes du bot Dragon Ball — DBFR",
    description: "Toutes les commandes Discord de Dragon Ball France, persona par persona.",
    type: "website",
    canonical: "/commands",
  }),
};

// Le catalogue est servi par l'API publique du bot : une courte revalidation
// évite que le site affiche des commandes supprimées ou nouvellement ajoutées
// pendant une heure.
export const revalidate = 300;

const PERSONA_LABELS: Record<string, string> = {
  shenron: "Shenron",
  beerus: "Beerus",
  whis: "Whis",
  grandPretre: "Grand Prêtre",
  enma: "Enma",
  kaio: "Kaïo",
};

const PERSONA_COLORS: Record<string, string> = {
  shenron: "text-dbz-yellow border-dbz-yellow",
  beerus: "text-purple-400 border-purple-400",
  whis: "text-cyan-400 border-cyan-400",
  grandPretre: "text-pink-400 border-pink-400",
  enma: "text-red-400 border-red-400",
  kaio: "text-dbz-orange border-dbz-orange",
};

export default async function CommandsPage({
  searchParams,
}: {
  searchParams: Promise<{ persona?: string; q?: string }>;
}) {
  const params = await searchParams;
  const [commands, personas] = await Promise.all([getShenronCommands(), getShenronPersonas()]);

  const filterPersona = params.persona;
  const query = params.q?.toLowerCase() ?? "";

  const total = Object.values(commands).reduce((s, c) => s + c.length, 0);

  // Les sections qui rendront réellement quelque chose, une fois filtre de
  // persona et recherche appliqués. Sert à décider de l'état vide, qui manquait.
  const sections = Object.entries(commands)
    .filter(([pid]) => !filterPersona || pid === filterPersona)
    .filter(([, cmds]) =>
      query
        ? cmds.some(
            (c) =>
              c.name.toLowerCase().includes(query) || c.description.toLowerCase().includes(query),
          )
        : cmds.length > 0,
    );

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: COMMANDS_TITLE,
    description: COMMANDS_DESCRIPTION,
    url: `${SITE_URL}/commands`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="default">
      <JsonLd data={collectionLd} />
      <PageHeader
        eyebrow={<T k="commands.eyebrow" />}
        title={<T k="commands.title" />}
        className="mb-10"
        subtitle={<T k="commands.subtitle" values={{ total, personas: personas.length }} />}
      />
      <p className="mx-auto -mt-6 mb-8 max-w-xl text-center text-xs text-white/40">
        <T k="commands.syncNote" />
      </p>

      {/* Persona filter pills (horizontal scroll rail on mobile) */}
      <div className="mobile-scroll-x mb-8 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center">
        <a
          href="/commands"
          className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 font-display text-xs font-bold uppercase tracking-wider transition-all ${
            !filterPersona
              ? "border-dbz-orange bg-gradient-to-r from-dbz-orange to-amber-400 text-black shadow-[0_4px_14px_-4px_rgba(231,130,32,0.55)]"
              : "border-dbz-border bg-dbz-card/80 text-dbz-blue-light hover:border-dbz-orange hover:text-white"
          }`}
        >
          <T k="commands.all" values={{ total }} />
        </a>
        {personas.map((p) => (
          <a
            key={p.id}
            href={`/commands?persona=${p.id}`}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 font-display text-xs font-bold uppercase tracking-wider transition-all ${
              filterPersona === p.id
                ? "border-dbz-orange bg-gradient-to-r from-dbz-orange to-amber-400 text-black shadow-[0_4px_14px_-4px_rgba(231,130,32,0.55)]"
                : `${PERSONA_COLORS[p.id] ?? "border-dbz-border"} bg-dbz-card/80 hover:bg-dbz-bg`
            }`}
          >
            {p.avatar && (
              <img
                src={p.avatar}
                alt=""
                width={20}
                height={20}
                className="h-5 w-5 rounded-full border border-current"
              />
            )}
            {PERSONA_LABELS[p.id] ?? p.id} ({p.commandCount})
          </a>
        ))}
      </div>

      {/* Search */}
      <CommandSearch persona={filterPersona} query={query} />

      {/* Commands grid */}
      <div className="space-y-12">
        {sections.length === 0 && (
          // La page rendait un vide TOTAL — ni liste, ni explication — dans deux
          // cas : une recherche sans résultat, et le filtre « Grand Prêtre »,
          // dont le persona n'expose aucune commande (il ne fait que
          // journaliser). Or c'est précisément là que le bouton « Découvrir »
          // de /personas envoie le visiteur.
          <p className="dbz-panel px-6 py-12 text-center text-white/60">
            <CommandsEmpty
              personaLabel={
                filterPersona && !query ? (PERSONA_LABELS[filterPersona] ?? filterPersona) : null
              }
            />
          </p>
        )}
        {Object.entries(commands)
          .filter(([pid]) => !filterPersona || pid === filterPersona)
          .map(([pid, cmds]) => {
            const filtered = query
              ? cmds.filter(
                  (c) =>
                    c.name.toLowerCase().includes(query) ||
                    c.description.toLowerCase().includes(query),
                )
              : cmds;
            if (filtered.length === 0) return null;
            const colorClass = PERSONA_COLORS[pid] ?? "";
            return (
              <section key={pid}>
                <h2 className={`text-3xl font-saiyan uppercase mb-4 border-b-4 pb-2 ${colorClass}`}>
                  {PERSONA_LABELS[pid] ?? pid} ({filtered.length})
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((c) => (
                    <div
                      key={`${pid}-${c.name}`}
                      className="dbz-panel rounded-xl p-4 transition-colors hover:border-dbz-orange"
                    >
                      <div className="mb-1.5 flex items-baseline justify-between gap-2">
                        <code className="rounded-md bg-dbz-orange/12 px-2 py-0.5 font-mono text-sm font-bold text-dbz-orange">
                          /{c.name}
                        </code>
                        {c.options && c.options.length > 0 && (
                          <span className="text-[11px] uppercase text-white/55">
                            <T k="commands.optionCount" values={{ count: c.options.length }} />
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-gray-300">
                        {c.description || (
                          <span className="italic text-gray-500">
                            <T k="commands.noDescription" />
                          </span>
                        )}
                      </p>
                      {c.options && c.options.length > 0 && (
                        <details className="mt-2">
                          <summary className="inline-flex min-h-11 cursor-pointer items-center text-xs font-semibold uppercase tracking-wider text-dbz-blue-light hover:text-dbz-orange">
                            <T k="commands.options" />
                          </summary>
                          <ul className="mt-1 space-y-1.5 border-t border-white/8 pt-2">
                            {c.options.slice(0, 8).map((o, i) => (
                              <li key={i} className="font-mono text-xs text-gray-300">
                                <span className="text-dbz-yellow">{o.name}</span>
                                {o.required && <span className="ml-1 text-red-400">*</span>}
                                {o.description && (
                                  <span className="text-white/55"> — {o.description}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
      </div>
    </PageShell>
  );
}
