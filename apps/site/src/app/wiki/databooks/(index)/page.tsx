// Keep the index loader scoped to the catalogue, not streamed detail routes.
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { GatedLink } from "@/components/GatedLink";
import { PageBanner } from "@/components/media/PageBanner";
import { EditorialTabs } from "@/components/databooks/EditorialTabs";
import { T } from "@/components/T";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import type { Metadata } from "next";
import { dbUniverse } from "@/lib/db-universe";
import { pageHero } from "@/lib/banner-config";
import { DatabookGrid } from "@/components/databooks/DatabookGrid";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { ContinueRail } from "@/components/history/ContinueRail";
import { progressionTranscription } from "@/lib/databooks-transcription";
import { DomainBar, StatTiles, ContributeRail } from "@/components/kit";

import { ogMeta } from "@/lib/og";
import { LibraryNav } from "@/components/library/LibraryNav";
import { publicDatabookImage } from "@/lib/databook-media";
import { isToriyamaInterviewBook } from "@/lib/toriyama-words";

/** Part arrondie à l'entier, « — » quand le dénominateur est nul. */
const pourcentage = (part: number, total: number): string =>
  total > 0 ? `${Math.round((part / total) * 100)} %` : "—";

export const revalidate = 3600;

const title = "Databooks Dragon Ball";
const description =
  "Guides officiels, artbooks et daizenshuu Dragon Ball, séparés des interviews et des paroles d'Akira Toriyama.";

export const metadata: Metadata = {
  title,
  description,
  ...ogMeta({
    title: "Databooks Dragon Ball — DBFR",
    description,
    type: "website",
    canonical: "/wiki/databooks",
  }),
};

export default async function DatabooksIndexPage() {
  // `access` : la grille est un composant client et ne peut pas lire la
  // configuration de lancement ; on la résout ici et on la lui passe.
  const [data, access, progression] = await Promise.all([
    dbUniverse.databooks({ order: "desc" }),
    getLaunchConfig().catch(() => null),
    // La couverture de transcription vient du MÊME calcul que l'écran
    // d'administration : un seul chiffre, pas deux versions qui divergent.
    // En échec (base indisponible), la page s'affiche sans les compteurs.
    progressionTranscription().catch(() => null),
  ]);
  const items = (data?.items ?? [])
    .filter((d) => {
      if (d.kind === "interview") return false;
      if (d.category === "Interview") return false;
      if (isToriyamaInterviewBook(d)) return false;
      return true;
    })
    .map((d) => ({
      id: d.id,
      kind: d.kind,
      category: d.category ?? null,
      title: d.title,
      titleJa: d.title_ja,
      author: d.author,
      publishedAt: d.published_at,
      // Chemin brut : DatabookGrid / WikiImg résolvent via assetUrl (évite
      // double-préfixe et permet le repli placeholder si cover 404).
      cover: publicDatabookImage(d.cover),
      pageCount: d.pages.filter((page) =>
        Boolean(publicDatabookImage(page.image) || page.text?.trim()),
      ).length,
      hasDescription: Boolean(d.description?.trim()),
      description: d.description?.trim() ? d.description.trim().slice(0, 280) : null,
    }));

  // Bannière fixe plutôt que la couverture du dernier ouvrage entré : une
  // jaquette portrait étirée sur 1920 px de large sortait floue, et le hero
  // changeait de visage à chaque nouveau V-Jump ingéré.
  const heroImage = await pageHero("databooks");

  return (
    <PageShell rhythm="tight">
      {/* Pont staff → pilotage des campagnes de traduction, sans repasser par la sidebar
          d’administration. Invisible pour les visiteurs. */}
      <DomainBar
        domain="databooks"
        className="mb-6"
        actions={[
          { href: "/workshop/transcription", label: "Transcription & arbitrage" },
          { href: "/workshop/translation", label: "Traduction & campagnes" },
        ]}
      />
      <Breadcrumbs
        className="mb-4"
        items={[{ label: "Databooks", display: <T k="wiki.databooks.breadcrumb" /> }]}
      />
      <PageHeader
        art="ki"
        className="mb-6"
        eyebrow={<T k="wiki.databooks.eyebrow" />}
        title={<T k="wiki.databooks.title" />}
        subtitle={
          // Un nombre vérifiable plutôt qu’une promesse d’ambiance (règle 18) ;
          // catalogue vide, le compteur disparaît au lieu d’afficher un zéro.
          items.length > 0 ? (
            <T
              k="wiki.databooks.leadCount"
              values={{ count: items.length.toLocaleString("fr-FR") }}
            />
          ) : (
            <T k="wiki.databooks.lead" />
          )
        }
      />
      <LibraryNav className="mb-3" />
      <EditorialTabs active="/wiki/databooks" className="mb-6" />

      <section className="relative mb-8 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-dbz-card/90 via-zinc-950/95 to-black p-4 shadow-2xl shadow-black/50 sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-dbz-orange/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-dbz-yellow/10 blur-3xl"
        />
        <div className="relative space-y-5">
          <div className="overflow-hidden rounded-xl border border-white/10">
            <PageBanner src={heroImage} alt="Databooks Dragon Ball" />
          </div>

          {progression && (
            <StatTiles
              items={[
                { label: <T k="wiki.databooks.statWorks" />, value: progression.total.fiches },
                {
                  label: <T k="wiki.databooks.statPlates" />,
                  value: progression.total.planches,
                  hint: <T k="wiki.databooks.statPlatesHint" />,
                },
                {
                  label: <T k="wiki.databooks.statTranscribed" />,
                  value: progression.total.transcrites,
                  hint: (
                    <T
                      k="wiki.databooks.statTranscribedHint"
                      values={{
                        percent: pourcentage(
                          progression.total.transcrites,
                          progression.total.planches,
                        ),
                      }}
                    />
                  ),
                },
                {
                  label: <T k="wiki.databooks.statTranslated" />,
                  value: progression.total.traduites,
                  hint: (
                    <T
                      k="wiki.databooks.statTranslatedHint"
                      values={{
                        percent: pourcentage(
                          progression.total.traduites,
                          progression.total.planches,
                        ),
                      }}
                    />
                  ),
                },
              ]}
            />
          )}

          {/* Les ouvrages restent séparés des interviews et de la page auteur. */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-[13px] text-white/65">
            <span>
              <T k="wiki.databooks.toriyamaAfter" />
            </span>
            <GatedLink
              href="/wiki/interviews"
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-dbz-orange/35 bg-dbz-orange/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-dbz-orange transition-colors hover:bg-dbz-orange/20"
            >
              <T k="wiki.databooks.toriyamaLink" /> →
            </GatedLink>
          </div>
        </div>
      </section>

      <ContinueRail kinds={["databook"]} titleKey="history.resumeBook" />
      <DatabookGrid items={items} access={access} />
      <ContributeRail className="mt-14" quoiKey="kit.contribute.what.databookPlate" />
    </PageShell>
  );
}
