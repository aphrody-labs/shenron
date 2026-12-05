// SPDX-License-Identifier: Apache-2.0
/**
 * Visual hierarchy chart and absorption flow schema comparing all Majin Buu
 * forms for the "Puissance & Formes" rubric on Kid Buu & Majin Buu pages.
 */

interface BuuFormTier {
  rank: number;
  name: string;
  nameJa: string;
  barWidthPct: number;
  accent: "red" | "orange" | "purple" | "cyan" | "zinc";
  roleTag: string;
  explanation: string;
  sourceLabel: string;
}

const BUU_FORM_TIERS: readonly BuuFormTier[] = [
  {
    rank: 1,
    name: "Majin Buu Pur (Kid Buu)",
    nameJa: "魔人ブウ（純粋）",
    barWidthPct: 100,
    accent: "red",
    roleTag: "Sommet absolu · Aucune entrave",
    explanation:
      "Forme originelle libérée du bridage moral et énergétique du Grand Kaïōshin. Détruit la Terre instantanément, épuise Goku SSJ3 avec une endurance infinie et nécessite le Super Genkidama universel (Terre + Namek + Au-delà) + vœu de Porunga.",
    sourceLabel:
      "Manga Tome 42, chap. 508–517 · Daizenshuu 2 · Chōzenshū 2 & 4 · Dragon Box Vol. 2 · Dragon Ball Forever · DBS Tome 6 & 15",
  },
  {
    rank: 2,
    name: "Ultra Buu (Kaïōshin du Sud absorbé)",
    nameJa: "魔人ブウ（南の界王神吸収）",
    barWidthPct: 92,
    accent: "orange",
    roleTag: "Pic transitoire · Chap. 508",
    explanation:
      "Lorsque Vegeta arrache le cocon du Gros Buu, Super Buu régresse brièvement vers cette forme musculeuse : Goku et Vegeta constatent immédiatement que sa puissance augmente encore par rapport à Super Buu avant l'aboutissement vers Kid Buu.",
    sourceLabel: "Manga Tome 42, chap. 508",
  },
  {
    rank: 3,
    name: "Super Buu (Gohan Ultime absorbé · Buuhan)",
    nameJa: "魔人ブウ（アルティメット悟飯吸収）",
    barWidthPct: 86,
    accent: "purple",
    roleTag: "Sommet des absorptions multiples",
    explanation:
      "Combine Super Buu, Piccolo, Goten, Trunks et Gohan Ultime. Surclasse largement Goku et Vegeta séparés, mais reste contraint par l'empreinte du Grand Kaïōshin héritée du Gros Buu jusqu'à la rupture des cocons.",
    sourceLabel: "Manga Tome 42, chap. 502–507",
  },
  {
    rank: 4,
    name: "Super Buu (Gotenks SSJ3 absorbé · Buutenks)",
    nameJa: "魔人ブウ（ゴテンクス吸収）",
    barWidthPct: 76,
    accent: "purple",
    roleTag: "Fusion SSJ3 assimilée",
    explanation:
      "Domine nettement Gohan Ultime grâce à la puissance et aux techniques de Gotenks SSJ3, mais dépend de la limite temporelle de la fusion Metamol à l'intérieur de son corps.",
    sourceLabel: "Manga Tome 41–42, chap. 499–502",
  },
  {
    rank: 5,
    name: "Super Buu (Piccolo absorbé · Buucolo)",
    nameJa: "魔人ブウ（ピッコロ吸収）",
    barWidthPct: 60,
    accent: "cyan",
    roleTag: "Stratégie & intellect",
    explanation:
      "Résultat de l'expiration de la fusion de Gotenks : conserve l'intelligence tactique de Piccolo et les enfants, mais retombe sous le niveau de Gohan Ultime.",
    sourceLabel: "Manga Tome 42, chap. 502",
  },
  {
    rank: 6,
    name: "Super Buu (Mal)",
    nameJa: "魔人ブウ（悪）",
    barWidthPct: 56,
    accent: "cyan",
    roleTag: "Corps combatif",
    explanation:
      "Né quand Buu Maléfique absorbe le Gros Buu. Son corps est mieux adapté au combat que celui du Gros Buu, mais le cœur du Grand Kaïōshin continue d'entraver sa nature originelle.",
    sourceLabel: "Manga Tome 41, chap. 485",
  },
  {
    rank: 7,
    name: "Buu Maléfique (Gris)",
    nameJa: "魔人ブウ（純粋悪）",
    barWidthPct: 40,
    accent: "zinc",
    roleTag: "Part sombre expulsée",
    explanation:
      "Incarnation de la colère pure expulsée par le Gros Buu après l'agression contre Bee et Mr. Satan ; emporte la majorité du ki lors de la scission et domine facilement le Gros Buu.",
    sourceLabel: "Manga Tome 41, chap. 485",
  },
  {
    rank: 8,
    name: "Gros Buu / Mr. Buu (Innocent · Bon)",
    nameJa: "魔人ブウ（善）",
    barWidthPct: 32,
    accent: "zinc",
    roleTag: "Bridé par le Grand Kaïōshin",
    explanation:
      "L'absorption du Grand Kaïōshin lui donne un cœur enfantin qui réduit sa férocité et sa puissance brute par rapport à sa forme originelle (chap. 508, Daizenshuu 7). Rivalise avec Goku SSJ3 puis protège Mr. Satan contre Kid Buu.",
    sourceLabel: "Manga Tome 39–42, chap. 460, 484, 508 · Daizenshuu 7",
  },
];

const ACCENT_CLASSES: Record<
  BuuFormTier["accent"],
  { card: string; badge: string; bar: string; rank: string }
> = {
  red: {
    card: "border-dbz-red/45 bg-gradient-to-r from-dbz-red/[0.14] via-dbz-orange/[0.06] to-black/30",
    badge: "border-dbz-red/40 bg-dbz-red/15 text-dbz-red",
    bar: "bg-gradient-to-r from-dbz-orange via-dbz-red to-rose-400 shadow-[0_0_16px_rgba(239,68,68,0.45)]",
    rank: "bg-dbz-red text-white",
  },
  orange: {
    card: "border-dbz-orange/35 bg-dbz-orange/[0.07]",
    badge: "border-dbz-orange/35 bg-dbz-orange/15 text-dbz-orange",
    bar: "bg-gradient-to-r from-amber-500 to-dbz-orange",
    rank: "bg-dbz-orange text-black",
  },
  purple: {
    card: "border-dbz-purple/30 bg-dbz-purple/[0.07]",
    badge: "border-dbz-purple/35 bg-dbz-purple/15 text-dbz-purple",
    bar: "bg-gradient-to-r from-purple-600 to-dbz-purple",
    rank: "bg-dbz-purple/80 text-white",
  },
  cyan: {
    card: "border-dbz-blue-light/25 bg-dbz-blue-light/[0.05]",
    badge: "border-dbz-blue-light/30 bg-dbz-blue-light/10 text-dbz-blue-light",
    bar: "bg-gradient-to-r from-cyan-600 to-dbz-blue-light",
    rank: "bg-dbz-blue-light/80 text-black",
  },
  zinc: {
    card: "border-white/15 bg-white/[0.03]",
    badge: "border-white/20 bg-white/[0.06] text-white/75",
    bar: "bg-gradient-to-r from-zinc-500 to-zinc-300",
    rank: "bg-white/20 text-white",
  },
};

export function BuuFormsHierarchyChart() {
  return (
    <section
      id="schema-formes-majin-buu"
      className="dbz-panel space-y-6 border-dbz-red/30 bg-gradient-to-br from-dbz-red/[0.08] via-black/35 to-dbz-purple/[0.08] p-4 sm:p-6"
    >
      <header className="space-y-2 border-b border-white/10 pb-4">
        <p className="text-[11px] font-bold uppercase tracking-widest text-dbz-orange">
          Schéma comparatif · Échelle narrative sans BP chiffré
        </p>
        <h3 className="font-saiyan text-xl text-white sm:text-2xl">
          Classement complet des formes et absorptions de Majin Buu
        </h3>
        <p className="text-xs leading-relaxed text-white/70 sm:text-sm">
          Contrairement à une montée linéaire classique, l&apos;absorption des{" "}
          <strong className="text-white">Kaïōshin</strong> (notamment le Grand Kaïōshin) a{" "}
          <strong className="text-dbz-orange">bridé et réduit</strong> la puissance brute originelle
          de Majin Buu (Manga, Tome 42, chap. 508). Lorsque chaque absorption est retirée,{" "}
          <strong className="text-dbz-red">Kid Buu (Majin Buu Pur)</strong> retrouve
          l&apos;intégralité de sa puissance originelle et de sa dangerosité absolue.
        </p>
      </header>

      {/* Cycle d'évolution des absorptions */}
      <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 sm:p-4">
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
          Cycle des absorptions (du bridage au retour à l&apos;état pur)
        </p>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="rounded-lg border border-dbz-red/40 bg-dbz-red/15 px-2.5 py-1 text-dbz-red">
            Kid Buu (Pur · 100%)
          </span>
          <span className="text-white/40">→</span>
          <span className="rounded-lg border border-dbz-orange/30 bg-dbz-orange/10 px-2.5 py-1 text-dbz-orange">
            + Kaïōshin du Sud (Ultra Buu)
          </span>
          <span className="text-white/40">→</span>
          <span className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-white/80">
            + Grand Kaïōshin (Bridage = Gros Buu)
          </span>
          <span className="text-white/40">→</span>
          <span className="rounded-lg border border-dbz-purple/30 bg-dbz-purple/10 px-2.5 py-1 text-purple-200">
            Super Buu / Buutenks / Buuhan
          </span>
          <span className="text-white/40">→</span>
          <span className="rounded-lg border border-dbz-red/50 bg-dbz-red/20 px-2.5 py-1 text-white">
            Retrait des cocons = Retour à Kid Buu #1
          </span>
        </div>
      </div>

      {/* Barres comparatives des 8 formes */}
      <ol className="space-y-3">
        {BUU_FORM_TIERS.map((tier) => {
          const cls = ACCENT_CLASSES[tier.accent];
          return (
            <li key={tier.rank} className={`rounded-2xl border p-3.5 sm:p-4 ${cls.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-lg text-xs font-extrabold ${cls.rank}`}
                  >
                    #{tier.rank}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-white sm:text-base">{tier.name}</h4>
                    <p lang="ja" className="font-jp text-[11px] text-white/50">
                      {tier.nameJa}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${cls.badge}`}
                >
                  {tier.roleTag}
                </span>
              </div>

              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-black/50">
                <div
                  className={`h-full rounded-full transition-all ${cls.bar}`}
                  style={{ width: `${tier.barWidthPct}%` }}
                  aria-hidden="true"
                />
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-white/75">{tier.explanation}</p>
              <p className="mt-1.5 font-mono text-[10px] text-white/45">{tier.sourceLabel}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
