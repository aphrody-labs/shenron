import { PageShell } from "@/components/kit";
import { JsonLd } from "@/components/JsonLd";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { getShenronPersonas } from "@/lib/shenron";
import Link from "next/link";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { T, TUnit } from "@/components/T";

const PERSONAS_TITLE = "Les six personas Discord Dragon Ball";
const PERSONAS_DESCRIPTION =
  "Shenron, Beerus, Whis, le Grand Prêtre, Enma et Kaïo — les six bots Discord de Dragon Ball France, leurs rôles et leurs commandes.";

export const metadata: Metadata = {
  title: PERSONAS_TITLE,
  description: PERSONAS_DESCRIPTION,
  keywords: mergeKeywords(
    ["personas Discord Dragon Ball", "Shenron bot", "Beerus bot", "Whis bot", "Kaio bot"],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: "Les six personas Discord Dragon Ball — DBFR",
    description:
      "Shenron, Beerus, Whis, le Grand Prêtre, Enma et Kaïo : six bots Discord, six rôles distincts.",
    type: "website",
    canonical: "/personas",
  }),
};

export const revalidate = 30;

/** Personas whose role line exists under `personas.roles`. */
const PERSONA_ROLES = new Set(["shenron", "beerus", "whis", "grandPretre", "enma", "kaio"]);

export default async function PersonasPage() {
  const personas = await getShenronPersonas();

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: PERSONAS_TITLE,
    description: PERSONAS_DESCRIPTION,
    url: `${SITE_URL}/personas`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="default">
      <JsonLd data={collectionLd} />
      <PageHeader
        eyebrow={<T k="personas.eyebrow" />}
        title={<T k="personas.title" />}
        subtitle={<T k="personas.subtitle" />}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {personas.map((p) => {
          return (
            <article
              key={p.id}
              className="dbz-panel p-6 flex flex-col group hover:border-dbz-orange transition-colors"
            >
              <div className="flex items-center gap-4 mb-4">
                {p.avatar && (
                  <img
                    src={p.avatar}
                    alt={p.name}
                    className="w-20 h-20 border-4 border-dbz-border group-hover:border-dbz-orange transition-colors"
                  />
                )}
                <div className="flex-1">
                  <h2 className="text-3xl font-saiyan text-dbz-yellow">{p.name}</h2>
                  <p className="text-xs font-bold text-dbz-blue-light uppercase tracking-widest mt-1">
                    {PERSONA_ROLES.has(p.id) ? <T k={`personas.roles.${p.id}`} /> : null}
                  </p>
                </div>
                <div
                  className={`w-4 h-4 rounded-full ${p.online ? "bg-green-500" : "bg-red-500"} shadow-[0_0_8px_currentColor]`}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs border-t-2 border-dbz-border pt-3">
                {/* Le Grand Prêtre n'expose AUCUNE commande : il ne fait que journaliser
								    (messages, interactions, audit). Afficher « 0 cmds » donnait à lire
								    une donnée manquante là où c'est le rôle du persona ; on écrit donc
								    ce rôle. */}
                <div>
                  <div className="font-saiyan text-2xl text-dbz-orange">
                    {p.commandCount > 0 ? p.commandCount : "—"}
                  </div>
                  <div className="text-gray-500 uppercase">
                    {p.commandCount > 0 ? (
                      <T k="personas.statCommands" />
                    ) : (
                      <T k="personas.statObservation" />
                    )}
                  </div>
                </div>
                <div>
                  <div className="font-saiyan text-2xl text-dbz-yellow">
                    <TUnit value={p.wsPing} unit="millisecond" />
                  </div>
                  <div className="text-gray-500 uppercase">
                    <T k="personas.statPing" />
                  </div>
                </div>
                <div>
                  <div className="font-saiyan text-2xl text-dbz-blue-light">{p.guildCount}</div>
                  <div className="text-gray-500 uppercase">
                    <T k="personas.statGuilds" />
                  </div>
                </div>
              </div>

              <Link href={`/commands?persona=${p.id}`} className="mt-4 dbz-button text-center">
                <T k="personas.discover" />
              </Link>
            </article>
          );
        })}
      </div>
    </PageShell>
  );
}
