// SPDX-License-Identifier: Apache-2.0
import { GatedLink } from "@/components/GatedLink";
import { T } from "@/components/T";
import { AdminInlineEditButton } from "@/components/wiki/AdminInlineEditButton";
import type { Location } from "@/lib/db-universe";

interface StratumSpec {
  id: string;
  accentBorder: string;
  accentBadge: string;
  accentDot: string;
  kickerKey: string;
  titleKey: string;
  titleJa: string;
  summaryKey: string;
  guideHref: string;
  guideLabel: string;
  slugs: Array<{ slug: string; fallbackLabel: string }>;
}

const COSMIC_STRATA: readonly StratumSpec[] = [
  {
    id: "multiverse",
    accentBorder: "border-purple-500/35 bg-purple-950/[0.12]",
    accentBadge: "border-purple-400/40 bg-purple-500/15 text-purple-300",
    accentDot: "bg-purple-400",
    kickerKey: "wiki.locationsHub.strata.multiverseKicker",
    titleKey: "wiki.locationsHub.strata.multiverseTitle",
    titleJa: "全12宇宙・全王の領域・無の界",
    summaryKey: "wiki.locationsHub.strata.multiverseSummary",
    guideHref: "/wiki/databooks/30?page=2",
    guideLabel: "DB Super Start Guide, p. 2",
    slugs: [
      { slug: "palais-zeno", fallbackLabel: "Palais du Roi Zeno" },
      { slug: "arene-monde-du-vide", fallbackLabel: "Monde du Vide" },
      { slug: "macrocosme-univers-7", fallbackLabel: "Macrocosme (Univers 7)" },
    ],
  },
  {
    id: "sovereign-gods",
    accentBorder: "border-amber-500/35 bg-amber-950/[0.12]",
    accentBadge: "border-amber-400/40 bg-amber-500/15 text-amber-300",
    accentDot: "bg-amber-400",
    kickerKey: "wiki.locationsHub.strata.sovereignKicker",
    titleKey: "wiki.locationsHub.strata.sovereignTitle",
    titleJa: "界王神界・界芯星 ＆ ビルスの星",
    summaryKey: "wiki.locationsHub.strata.sovereignSummary",
    guideHref: "/wiki/databooks/16?page=18",
    guideLabel: "Chōzenshū 1, p. 18",
    slugs: [
      { slug: "domaine-kaioshin", fallbackLabel: "Domaine Sacré des Kaiōshin" },
      { slug: "planete-beerus", fallbackLabel: "Planète de Beerus" },
    ],
  },
  {
    id: "other-world",
    accentBorder: "border-sky-500/35 bg-sky-950/[0.12]",
    accentBadge: "border-sky-400/40 bg-sky-500/15 text-sky-300",
    accentDot: "bg-sky-400",
    kickerKey: "wiki.locationsHub.strata.otherWorldKicker",
    titleKey: "wiki.locationsHub.strata.otherWorldTitle",
    titleJa: "あの世（天国・大界王星・界王星・蛇の道・閻魔界・地獄）",
    summaryKey: "wiki.locationsHub.strata.otherWorldSummary",
    guideHref: "/wiki/databooks/3?page=71",
    guideLabel: "Daizenshuu 4, p. 71–72",
    slugs: [
      { slug: "autre-monde", fallbackLabel: "Autre Monde (Ano Yo)" },
      { slug: "paradis-et-planete-grand-kaio", fallbackLabel: "Paradis & Grand Kaiō" },
      { slug: "palais-enma", fallbackLabel: "Palais du Roi Enma" },
      { slug: "chemin-du-serpent", fallbackLabel: "Route du Serpent" },
      { slug: "planete-kaio", fallbackLabel: "Planète de Kaiō du Nord" },
      { slug: "enfer", fallbackLabel: "Enfer (Jigoku)" },
    ],
  },
  {
    id: "living-world",
    accentBorder: "border-emerald-500/35 bg-emerald-950/[0.12]",
    accentBadge: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
    accentDot: "bg-emerald-400",
    kickerKey: "wiki.locationsHub.strata.livingWorldKicker",
    titleKey: "wiki.locationsHub.strata.livingWorldTitle",
    titleJa: "この世・宇宙（北・南・東・西の四銀河）",
    summaryKey: "wiki.locationsHub.strata.livingWorldSummary",
    guideHref: "/wiki/databooks/3?page=19",
    guideLabel: "Daizenshuu 4, p. 19–20",
    slugs: [
      { slug: "monde-des-vivants", fallbackLabel: "Monde des Vivants (4 Galaxies)" },
      { slug: "planete-namek", fallbackLabel: "Planète Namek" },
      { slug: "nouvelle-planete-namek", fallbackLabel: "Nouvelle Namek" },
      { slug: "planete-vegeta", fallbackLabel: "Planète Vegeta" },
      { slug: "planete-yardrat", fallbackLabel: "Planète Yardrat" },
      { slug: "sanctuaire-de-dieu", fallbackLabel: "Sanctuaire de Dieu (Terre)" },
    ],
  },
  {
    id: "demon-dimensions",
    accentBorder: "border-rose-500/35 bg-rose-950/[0.12]",
    accentBadge: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    accentDot: "bg-rose-400",
    kickerKey: "wiki.locationsHub.strata.demonKicker",
    titleKey: "wiki.locationsHub.strata.demonTitle",
    titleJa: "大魔界（暗黒魔界）＆ 異空間・精神と時の部屋",
    summaryKey: "wiki.locationsHub.strata.demonSummary",
    guideHref: "/wiki/databooks/19?page=35",
    guideLabel: "Chōzenshū 4, p. 35 & D4, p. 80",
    slugs: [
      { slug: "royaume-des-demons", fallbackLabel: "Royaume des Démons (Makai)" },
      { slug: "salle-esprit-temps", fallbackLabel: "Salle de l'Esprit et du Temps" },
    ],
  },
];

const COSMIC_LAWS = [
  {
    key: "infinity",
    titleKey: "wiki.locationsHub.laws.infinityTitle",
    bodyKey: "wiki.locationsHub.laws.infinityBody",
    sourceHref: "/wiki/databooks/4?page=42",
    sourceLabel: "Daizenshuu 7, p. 42 · DBZ #269",
  },
  {
    key: "dimensions",
    titleKey: "wiki.locationsHub.laws.dimensionsTitle",
    bodyKey: "wiki.locationsHub.laws.dimensionsBody",
    sourceHref: "/wiki/databooks/3?page=17",
    sourceLabel: "Daizenshuu 4, p. 17 · SEG, p. 59",
  },
  {
    key: "time",
    titleKey: "wiki.locationsHub.laws.timeTitle",
    bodyKey: "wiki.locationsHub.laws.timeBody",
    sourceHref: "/wiki/databooks/3?page=80",
    sourceLabel: "Daizenshuu 4, p. 80",
  },
  {
    key: "souls",
    titleKey: "wiki.locationsHub.laws.soulsTitle",
    bodyKey: "wiki.locationsHub.laws.soulsBody",
    sourceHref: "/wiki/databooks/19?page=36",
    sourceLabel: "Chōzenshū 4, p. 36",
  },
  {
    key: "travel",
    titleKey: "wiki.locationsHub.laws.travelTitle",
    bodyKey: "wiki.locationsHub.laws.travelBody",
    sourceHref: "/wiki/databooks/3?page=54",
    sourceLabel: "Daizenshuu 4, p. 54",
  },
  {
    key: "balance",
    titleKey: "wiki.locationsHub.laws.balanceTitle",
    bodyKey: "wiki.locationsHub.laws.balanceBody",
    sourceHref: "/wiki/databooks/16?page=18",
    sourceLabel: "Chōzenshū 1, p. 18 & 31",
  },
] as const;

interface InfinityEvidenceItem {
  key: string;
  titleKey: string;
  bodyKey: string;
  quoteJa: string;
  sourceHref?: string;
  sourceLabel: string;
}

const INFINITY_FOR_SOURCES: readonly InfinityEvidenceItem[] = [
  {
    key: "d4-prologue",
    titleKey: "wiki.locationsHub.infinityDossier.for1Title",
    bodyKey: "wiki.locationsHub.infinityDossier.for1Body",
    quoteJa: "未知なるものが息づく光と闇の無限空間 · 無限に広がる闇",
    sourceHref: "/wiki/databooks/3?page=19",
    sourceLabel: "Daizenshuu 4, p. 20–21 (pl. 19–20)",
  },
  {
    key: "d4-kaio",
    titleKey: "wiki.locationsHub.infinityDossier.for2Title",
    bodyKey: "wiki.locationsHub.infinityDossier.for2Body",
    quoteJa: "無限に広がる宇宙を、それぞれの界王達が管理をしている。",
    sourceHref: "/wiki/databooks/3?page=53",
    sourceLabel: "Daizenshuu 4, p. 54 (pl. 53)",
  },
  {
    key: "d7-universe",
    titleKey: "wiki.locationsHub.infinityDossier.for3Title",
    bodyKey: "wiki.locationsHub.infinityDossier.for3Body",
    quoteJa: "この世に存在するすべての天体を包み込んだ、果てしなく広がる空間。",
    sourceHref: "/wiki/databooks/4?page=40",
    sourceLabel: "Daizenshuu 7, p. 44 (pl. 40) · Chōzenshū 4, pl. 47",
  },
  {
    key: "d7-galaxies",
    titleKey: "wiki.locationsHub.infinityDossier.for4Title",
    bodyKey: "wiki.locationsHub.infinityDossier.for4Body",
    quoteJa: "宇宙空間に無限に存在する銀河を統括するために、業務上使いだした単位である。",
    sourceHref: "/wiki/databooks/4?page=42",
    sourceLabel: "Daizenshuu 7, p. 46 (pl. 42) · Chōzenshū 4, pl. 49",
  },
];

const INFINITY_NUANCES: readonly InfinityEvidenceItem[] = [
  {
    key: "toriyama-sphere",
    titleKey: "wiki.locationsHub.infinityDossier.nuance1Title",
    bodyKey: "wiki.locationsHub.infinityDossier.nuance1Body",
    quoteJa: "自分にも読者にも、雰囲気が掴みやすいように考えたもの",
    sourceHref: "/wiki/databooks/4?page=40",
    sourceLabel: "SEG: Character Vol., p. 92 · Daizenshuu 7, pl. 40",
  },
  {
    key: "dbs-edge-center",
    titleKey: "wiki.locationsHub.infinityDossier.nuance2Title",
    bodyKey: "wiki.locationsHub.infinityDossier.nuance2Body",
    quoteJa: "ここは宇宙の端っこだから全域を探れないのよ。宇宙の中心に行く…",
    sourceLabel: "Dragon Ball Super, ch. 6 / ép. 29 · D7, pl. 40",
  },
  {
    key: "kaioshinkai-ratio",
    titleKey: "wiki.locationsHub.infinityDossier.nuance3Title",
    bodyKey: "wiki.locationsHub.infinityDossier.nuance3Body",
    quoteJa: "規模は、あの世とこの世を合わせた空間の10分の1程度。",
    sourceHref: "/wiki/databooks/4?page=41",
    sourceLabel: "Daizenshuu 7, p. 45 (pl. 41) · Chōzenshū 4, pl. 48",
  },
  {
    key: "idiom-heaven-anime",
    titleKey: "wiki.locationsHub.infinityDossier.nuance4Title",
    bodyKey: "wiki.locationsHub.infinityDossier.nuance4Body",
    quoteJa: "【ア】宇宙と同じくらいの広さがあり、一面お花畑である。",
    sourceHref: "/wiki/databooks/4?page=222",
    sourceLabel: "Daizenshuu 7, pl. 222 (【ア】) · Chōzenshū 4, pl. 239",
  },
];

export function CosmologyAtlas({ locations }: { locations: readonly Location[] }) {
  const bySlug = new Map(locations.map((l) => [l.slug, l]));

  return (
    <section id="cosmologie" className="space-y-8">
      {/* Architecture du Macrocosme & des 5 Strates */}
      <div className="dbz-panel space-y-6 border-t-4 border-t-dbz-orange p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-dbz-orange/40 bg-dbz-orange/10 px-3 py-1 font-scouter text-[10px] uppercase tracking-[0.2em] text-dbz-orange">
              <T k="wiki.locationsHub.cosmologyBadge" />
            </span>
            <h2 className="font-saiyan text-3xl uppercase tracking-wider text-white sm:text-4xl">
              <T k="wiki.locationsHub.cosmologyHeading" />
            </h2>
            <p className="text-sm leading-relaxed text-white/75 sm:text-base">
              <T k="wiki.locationsHub.cosmologyLead" />
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <GatedLink
              href="/wiki/databooks/3?page=71"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-dbz-orange/40 bg-dbz-orange/15 px-3.5 py-2 font-mono text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black"
            >
              <span>
                <T k="wikiUi.citation.pages" values={{ title: "Daizenshuu 4", from: 71, to: 72 }} />
              </span>
              <span aria-hidden>→</span>
            </GatedLink>
            <GatedLink
              href="/wiki/databooks/3?page=10"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3.5 py-2 font-mono text-xs text-white/80 transition-colors hover:border-dbz-blue/50 hover:text-white"
            >
              <span>
                <T k="wiki.locationsHub.sourceSketches" />
              </span>
              <span aria-hidden>→</span>
            </GatedLink>
          </div>
        </div>

        {/* Diagramme vertical des 5 strates cosmologiques */}
        <div className="space-y-3">
          {COSMIC_STRATA.map((stratum, index) => {
            const linked = stratum.slugs.map((s) => ({
              slug: s.slug,
              loc: bySlug.get(s.slug),
              fallbackLabel: s.fallbackLabel,
            }));

            return (
              <div
                key={stratum.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${stratum.accentBorder}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${stratum.accentDot}`} aria-hidden />
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider border ${stratum.accentBadge}`}
                      >
                        {String(index + 1).padStart(2, "0")} · <T k={stratum.kickerKey} />
                      </span>
                      <span lang="ja" className="font-jp text-xs text-white/50">
                        {stratum.titleJa}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-white sm:text-lg">
                      <T k={stratum.titleKey} />
                    </h3>
                  </div>
                  <GatedLink
                    href={stratum.guideHref}
                    className="shrink-0 rounded-md border border-white/12 bg-black/40 px-2.5 py-1 font-mono text-[11px] text-dbz-blue-light transition-colors hover:border-dbz-orange/50 hover:text-dbz-orange"
                  >
                    {stratum.guideLabel} →
                  </GatedLink>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-white/75 sm:text-sm">
                  <T k={stratum.summaryKey} />
                </p>

                <div className="mt-3.5 flex flex-wrap gap-2">
                  {linked.map(({ slug, loc, fallbackLabel }) =>
                    loc ? (
                      <div key={slug} className="inline-flex items-center gap-1">
                        <GatedLink
                          href={`/wiki/locations/${loc.slug}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3.5 py-1.5 text-xs font-semibold text-white/90 transition-all hover:border-dbz-orange hover:bg-dbz-orange/15 hover:text-white"
                        >
                          <span>{loc.name}</span>
                          <span className="text-dbz-orange" aria-hidden>
                            →
                          </span>
                        </GatedLink>
                        <AdminInlineEditButton
                          href={`/admin/wiki/studio/db_locations/${loc.id}`}
                          labelKey="wikiAdminUi.editShort"
                          drawer={{
                            table: "db_locations",
                            id: loc.id,
                            title: `Cosmologie · ${loc.name}`,
                            fields: [
                              "name",
                              "nameJa",
                              "nameRomaji",
                              "realmType",
                              "planet",
                              "image",
                              "description",
                              "article",
                              "visible",
                            ],
                          }}
                        />
                      </div>
                    ) : (
                      <span
                        key={slug}
                        className="inline-flex min-h-9 items-center rounded-full border border-white/10 bg-black/30 px-3 py-1 text-xs text-white/55"
                      >
                        {fallbackLabel}
                      </span>
                    ),
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Lois spatiales, temporelles et spirituelles */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-dbz-orange">
              <T k="wiki.locationsHub.lawsHeading" />
            </h3>
            <div className="h-px flex-1 bg-gradient-to-r from-dbz-orange/35 to-transparent" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {COSMIC_LAWS.map((law) => (
              <div
                key={law.key}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3"
              >
                <div className="space-y-1.5">
                  <h4 className="text-sm font-bold text-white">
                    <T k={law.titleKey} />
                  </h4>
                  <p className="text-xs leading-relaxed text-white/70">
                    <T k={law.bodyKey} />
                  </p>
                </div>
                <GatedLink
                  href={law.sourceHref}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline transition-colors"
                >
                  <span>{law.sourceLabel}</span>
                  <span aria-hidden>→</span>
                </GatedLink>
              </div>
            ))}
          </div>
        </div>

        {/* Dossier sourcé : l'univers de Dragon Ball est-il infini ? */}
        <div
          id="univers-infini"
          className="space-y-5 rounded-2xl border border-emerald-500/25 bg-black/35 p-5 sm:p-6"
        >
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">
              <T k="wiki.locationsHub.infinityDossier.kicker" />
            </span>
            <h3 className="text-lg font-extrabold text-white sm:text-xl">
              <T k="wiki.locationsHub.infinityDossier.heading" />
            </h3>
            <p className="text-xs leading-relaxed text-white/75 sm:text-sm">
              <T k="wiki.locationsHub.infinityDossier.lead" />
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <h4 className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
                <T k="wiki.locationsHub.infinityDossier.forHeading" />
              </h4>
              <div className="space-y-3">
                {INFINITY_FOR_SOURCES.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-emerald-500/20 bg-emerald-950/[0.15] p-4 space-y-2"
                  >
                    <h5 className="text-sm font-bold text-white">
                      <T k={item.titleKey} />
                    </h5>
                    <p
                      lang="ja"
                      className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-jp text-xs text-emerald-200/90"
                    >
                      「{item.quoteJa}」
                    </p>
                    <p className="text-xs leading-relaxed text-white/75">
                      <T k={item.bodyKey} />
                    </p>
                    {item.sourceHref ? (
                      <GatedLink
                        href={item.sourceHref}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline transition-colors"
                      >
                        <span>{item.sourceLabel}</span>
                        <span aria-hidden>→</span>
                      </GatedLink>
                    ) : (
                      <span className="inline-block font-mono text-[11px] text-white/55">
                        {item.sourceLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
                <T k="wiki.locationsHub.infinityDossier.againstHeading" />
              </h4>
              <div className="space-y-3">
                {INFINITY_NUANCES.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-amber-500/20 bg-amber-950/[0.12] p-4 space-y-2"
                  >
                    <h5 className="text-sm font-bold text-white">
                      <T k={item.titleKey} />
                    </h5>
                    <p
                      lang="ja"
                      className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-jp text-xs text-amber-200/90"
                    >
                      「{item.quoteJa}」
                    </p>
                    <p className="text-xs leading-relaxed text-white/75">
                      <T k={item.bodyKey} />
                    </p>
                    {item.sourceHref ? (
                      <GatedLink
                        href={item.sourceHref}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-dbz-blue-light hover:text-dbz-orange hover:underline transition-colors"
                      >
                        <span>{item.sourceLabel}</span>
                        <span aria-hidden>→</span>
                      </GatedLink>
                    ) : (
                      <span className="inline-block font-mono text-[11px] text-white/55">
                        {item.sourceLabel}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-dbz-orange/30 bg-dbz-orange/[0.08] p-4 space-y-1.5">
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-dbz-orange">
              <T k="wiki.locationsHub.infinityDossier.verdictLabel" />
            </div>
            <p className="text-xs leading-relaxed text-white/85 sm:text-sm">
              <T k="wiki.locationsHub.infinityDossier.verdictBody" />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
