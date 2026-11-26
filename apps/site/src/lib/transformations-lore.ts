// SPDX-License-Identifier: Apache-2.0
/**
 * Canonical classification, display normalization and databook supplements
 * for `/wiki/transformations` ("Transformations & Formes").
 *
 * Pure & client-safe: no database or server imports.
 */

export type TransformationCanonStatus = "canon" | "supervised" | "anime_filler" | "non_canon";

export type TransformationFamily =
  | "saiyan"
  | "divine"
  | "size_shape"
  | "fusion_absorption"
  | "other";

export interface TransformationSubForm {
  name: string;
  nameJa?: string;
  tag: string;
  canon: TransformationCanonStatus;
  multiplier?: string;
  source: string;
  summary: string;
  users?: string[];
}

export interface TransformationSupplement {
  title: string;
  subtitle: string;
  items: TransformationSubForm[];
}

export const CANON_BADGE_META: Record<
  TransformationCanonStatus,
  { label: string; shortLabel: string; className: string }
> = {
  canon: {
    label: "Canon Manga",
    shortLabel: "Canon",
    className: "border-amber-500/40 bg-amber-950/70 text-amber-300",
  },
  supervised: {
    label: "Canon Supervisé",
    shortLabel: "Supervisé",
    className: "border-cyan-500/40 bg-cyan-950/70 text-cyan-300",
  },
  anime_filler: {
    label: "Anime / Filler",
    shortLabel: "Anime",
    className: "border-emerald-500/40 bg-emerald-950/70 text-emerald-300",
  },
  non_canon: {
    label: "Dérivé / GT & Jeux",
    shortLabel: "Dérivé",
    className: "border-purple-500/40 bg-purple-950/70 text-purple-300",
  },
};

export const FAMILY_LABELS: Record<TransformationFamily, string> = {
  saiyan: "Lignée Saiyan",
  divine: "Ki Divin & Suprême",
  size_shape: "Formes & Tailles",
  fusion_absorption: "Fusions & Absorptions",
  other: "Autres races & Dérivés",
};

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const DISPLAY_OVERRIDES: Record<string, string> = {
  "super saiyan rose": "Super Saiyan Rosé",
  "super saiyan rose 3": "Super Saiyan Rosé 3",
  "forme geante": "Forme Géante & Rapetissée",
  "namek au yeux rouge": "Namek aux Yeux Rouges",
  "forme ultra super villain": "Ultra Super Villain",
  "water vegeta": "Water Vegeta",
  "forme 100% / full power": "Forme 100 % (Full Power)",
  "forme finale/superieur": "Forme Finale / Supérieure",
};

export interface AuraThemeStyle {
  border: string;
  glow: string;
  gradient: string;
  chip: string;
  bar: string;
}

export const AURA_THEMES: Record<string, AuraThemeStyle> = {
  gold: {
    border: "border-amber-400/40",
    glow: "shadow-[0_0_45px_rgba(251,191,36,0.18)]",
    gradient: "from-amber-500/20 via-yellow-500/5 to-transparent",
    chip: "border-amber-400/40 bg-amber-500/15 text-amber-300",
    bar: "bg-amber-400",
  },
  orange: {
    border: "border-dbz-orange/40",
    glow: "shadow-[0_0_45px_rgba(255,140,0,0.18)]",
    gradient: "from-orange-500/20 via-amber-500/5 to-transparent",
    chip: "border-dbz-orange/40 bg-dbz-orange/15 text-dbz-orange",
    bar: "bg-dbz-orange",
  },
  cyan: {
    border: "border-cyan-400/40",
    glow: "shadow-[0_0_45px_rgba(34,211,238,0.18)]",
    gradient: "from-cyan-500/20 via-sky-500/5 to-transparent",
    chip: "border-cyan-400/40 bg-cyan-500/15 text-cyan-300",
    bar: "bg-cyan-400",
  },
  blue: {
    border: "border-sky-300/40",
    glow: "shadow-[0_0_45px_rgba(125,211,252,0.18)]",
    gradient: "from-sky-400/20 via-blue-500/5 to-transparent",
    chip: "border-sky-300/40 bg-sky-400/15 text-sky-200",
    bar: "bg-sky-300",
  },
  red: {
    border: "border-rose-500/40",
    glow: "shadow-[0_0_45px_rgba(244,63,94,0.18)]",
    gradient: "from-rose-600/20 via-red-500/5 to-transparent",
    chip: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    bar: "bg-rose-500",
  },
  pink: {
    border: "border-pink-400/40",
    glow: "shadow-[0_0_45px_rgba(244,114,182,0.18)]",
    gradient: "from-pink-500/20 via-fuchsia-500/5 to-transparent",
    chip: "border-pink-400/40 bg-pink-500/15 text-pink-300",
    bar: "bg-pink-400",
  },
  purple: {
    border: "border-purple-400/40",
    glow: "shadow-[0_0_45px_rgba(168,85,247,0.18)]",
    gradient: "from-purple-600/20 via-violet-500/5 to-transparent",
    chip: "border-purple-400/40 bg-purple-500/15 text-purple-300",
    bar: "bg-purple-400",
  },
  green: {
    border: "border-emerald-400/40",
    glow: "shadow-[0_0_45px_rgba(52,211,153,0.18)]",
    gradient: "from-emerald-500/20 via-teal-500/5 to-transparent",
    chip: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
    bar: "bg-emerald-400",
  },
};

export function getAuraTheme(accent?: string | null): AuraThemeStyle {
  return (accent && AURA_THEMES[accent]) || AURA_THEMES.orange!;
}

/** Infers the natural aura accent key from a transformation name (used on catalogue cards & fallback). */
export function inferTransformationAccent(rawName: string): string {
  const key = norm(rawName);
  if (key.includes("rose")) return "pink";
  if (key.includes("blue")) return "cyan";
  if (key.includes("ultra instinct")) return "blue";
  if (
    key.includes("ultra ego") ||
    key.includes("black freezer") ||
    key.includes("absorption") ||
    key.includes("villain") ||
    key.includes("malefique")
  )
    return "purple";
  if (
    key.includes("god") ||
    key.includes("super saiyan 4") ||
    key.includes("yeux rouge") ||
    key.includes("beast")
  )
    return "red";
  if (key.includes("piccolo") || key.includes("geante")) return "green";
  if (key.includes("super saiyan") || key.includes("golden") || key.includes("100%")) return "gold";
  return "orange";
}

export function formatTransformationDisplayName(rawName: string): string {
  const key = norm(rawName);
  return DISPLAY_OVERRIDES[key] ?? rawName.trim();
}

export function classifyTransformation(rawName: string): {
  canon: TransformationCanonStatus;
  family: TransformationFamily;
} {
  const key = norm(rawName);

  // Non-canon / GT / SDBH / Games
  if (
    key.includes("super saiyan 4") ||
    key.includes("rose 3") ||
    key.includes("arbre universel") ||
    key.includes("saiyan malefique") ||
    key.includes("ultra super villain") ||
    key.includes("yeux rouge")
  ) {
    return {
      canon: "non_canon",
      family: key.includes("saiyan") ? "saiyan" : "other",
    };
  }

  // Anime filler
  if (key.includes("water vegeta")) {
    return { canon: "anime_filler", family: "other" };
  }

  // Supervised canon (DBS, Movies, Daima)
  if (
    key.includes("god") ||
    key.includes("blue") ||
    key.includes("rose") ||
    key.includes("ultra instinct") ||
    key.includes("ultra ego") ||
    key.includes("beast") ||
    key.includes("orange piccolo") ||
    key.includes("golden freezer") ||
    key.includes("black freezer")
  ) {
    const family: TransformationFamily =
      key.includes("ultra") || key.includes("god") || key.includes("blue") || key.includes("rose")
        ? "divine"
        : key.includes("piccolo") || key.includes("beast")
          ? "other"
          : "other";
    return { canon: "supervised", family };
  }

  // Fusions & Absorptions
  if (key.includes("fusion") || key.includes("absorption")) {
    return { canon: "canon", family: "fusion_absorption" };
  }

  // Size & Morphological forms
  if (
    key.includes("geante") ||
    key.includes("regressive") ||
    key.includes("finale") ||
    key.includes("100%") ||
    key.includes("metamorphose")
  ) {
    return { canon: "canon", family: "size_shape" };
  }

  // Classic Saiyan lineage (SSJ1, SSJ2, SSJ3, Ozaru)
  if (key.includes("super saiyan") || key.includes("ozaru")) {
    return { canon: "canon", family: "saiyan" };
  }

  if (key.includes("potentiel")) {
    return { canon: "canon", family: "other" };
  }

  return { canon: "canon", family: "other" };
}

/**
 * Databook & manga sub-forms / grades / combinations attached directly to their
 * parent transformation sheet (no separate duplicate pages).
 */
export function getTransformationSupplement(rawName: string): TransformationSupplement | null {
  const key = norm(rawName);

  if (key === "super saiyan") {
    return {
      title: "Grades officiels (Dankai 1 à 4) & Combinaisons",
      subtitle:
        "Classification issue du Daizenshuu 2 (p. 92-93), du Daizenshuu 7 (p. 82-84) et du Super Exciting Guide : Story Volume (p. 62).",
      items: [
        {
          name: "Grade 1 — Premier Stade",
          nameJa: "超サイヤ人（第１段階 / Dai-Ichi Dankai）",
          tag: "Grade 1",
          canon: "canon",
          multiplier: "× 50",
          source: "Manga T.27 Ch. 317-318 ; Daizenshuu 7 p. 83",
          summary:
            "Éveil originel déclenché par la colère (cheveux dorés, yeux turquoise). Maintient une agressivité latente et entraîne une fuite continue de Ki.",
          users: ["Goku", "Future Trunks", "Vegeta", "Gohan"],
        },
        {
          name: "Grade 2 — Deuxième Stade (« Super Vegeta »)",
          nameJa: "超サイヤ人第２段階（Dai-Ni Dankai）",
          tag: "Grade 2",
          canon: "canon",
          multiplier: "Non chiffré (> Grade 1)",
          source: "Manga T.32 Ch. 377-378 ; Daizenshuu 2 p. 92",
          summary:
            "Concentration du Ki dans les fibres musculaires : gonflement modéré augmentant conjointement force et vitesse sans entraver les appuis, au prix d'une dépense d'énergie accrue.",
          users: ["Vegeta", "Future Trunks", "Goku"],
        },
        {
          name: "Grade 3 — Troisième Stade (« Super Trunks »)",
          nameJa: "超サイヤ人第３段階（Dai-San Dankai）",
          tag: "Grade 3",
          canon: "canon",
          multiplier: "Non chiffré (vitesse effondrée)",
          source: "Manga T.32-33 Ch. 386-388 ; Daizenshuu 7 p. 84",
          summary:
            "Hypertrophie musculaire extrême (volume presque triplé). La force brute dépasse celle de Cell forme parfaite, mais la masse excessive fait s'effondrer la vitesse (Ch. 387).",
          users: ["Future Trunks", "Goku", "Cell (imitation)", "Caulifla (DBS)"],
        },
        {
          name: "Grade 4 — Pleine Puissance (Full Power)",
          nameJa: "超サイヤ人第４段階（Dai-Shi Dankai / Full Power）",
          tag: "Grade 4",
          canon: "canon",
          multiplier: "× 50 optimisé (sans fuite de Ki)",
          source: "Manga T.33 Ch. 389-391 ; Daizenshuu 2 p. 93",
          summary:
            "Assimilation de l'état Super Saiyan au quotidien pour supprimer tension nerveuse et déperdition de Ki. Permet de mobiliser 100 % du potentiel du SSJ1 sans épuisement prématuré.",
          users: ["Goku", "Gohan"],
        },
        {
          name: "Combinaison : Super Kaiōken (SSJ + Kaiōken)",
          nameJa: "超サイヤ人＋界王拳",
          tag: "Combinaison",
          canon: "anime_filler",
          source: "Anime DBZ ép. 199 (Tournoi de l'Au-delà)",
          summary:
            "Superposition exceptionnelle du Kaiōken sur le Super Saiyan Pleine Puissance face à Paikūhan. Impossible en temps normal sur un corps vivant à cause du risque d'autodestruction.",
          users: ["Goku (mort, dans l'Au-delà)"],
        },
        {
          name: "Variante : Super Saiyan Rage (Colère)",
          nameJa: "超サイヤ人怒り（Ikari）",
          tag: "Variante DBS",
          canon: "supervised",
          source: "Anime Dragon Ball Super ép. 61-66",
          summary:
            "Éveil furieux de Future Trunks face à Goku Black et Zamasu : aura dorée doublée d'un cœur bleu rappelant le Ki divin, sans rituel ni entraînement divin préalable.",
          users: ["Future Trunks"],
        },
      ],
    };
  }

  if (key === "super saiyan 2") {
    return {
      title: "Grade 5 originel & Variante Majin",
      subtitle:
        "Avant son baptême officiel par Goku au chapitre 474, les guides classaient cette forme comme le 5e stade du Super Saiyan.",
      items: [
        {
          name: "« Grade 5 » → Super Saiyan 2",
          nameJa: "超サイヤ人第５段階 → 超サイヤ人2",
          tag: "Grade 5 / SSJ2",
          canon: "canon",
          multiplier: "× 2 le SSJ1 (× 100 la base)",
          source: "Manga T.34 Ch. 408 & T.39 Ch. 474 ; Daizenshuu 2 p. 93 ; SEG p. 62",
          summary:
            "Dépassement du mur du Super Saiyan éveillé par Gohan au Cell Game. Cheveux plus acérés, aura parcourue d'éclairs bio-électriques continus.",
          users: ["Gohan", "Goku", "Vegeta", "Future Trunks", "Cabba", "Caulifla"],
        },
        {
          name: "Combinaison : Majin Vegeta (Prince de la Destruction)",
          nameJa: "破壊王子ベジータ（魔人ベジータ）",
          tag: "Possession Babidi",
          canon: "canon",
          source: "Manga T.38 Ch. 456-464",
          summary:
            "Vegeta se laisse volontairement marquer du sceau « M » de Babidi pour réveiller sa part sombre et hisser son Super Saiyan 2 au même niveau que celui de Goku.",
          users: ["Vegeta"],
        },
      ],
    };
  }

  if (key === "super saiyan blue") {
    return {
      title: "Maîtrises & Combinaisons du Super Saiyan Blue",
      subtitle:
        "Évolutions et superpositions du SSGSS entre le manga de Toyotarō et l'anime Dragon Ball Super.",
      items: [
        {
          name: "Super Saiyan Blue + Kaiōken (×10 / ×20)",
          nameJa: "超サイヤ人ゴッド超サイヤ人＋界王拳",
          tag: "Combinaison",
          canon: "supervised",
          multiplier: "Jusqu'à × 20 le SSJB",
          source: "Anime DBS ép. 39 (vs Hit) & ép. 109-123 (Tournoi du Pouvoir)",
          summary:
            "Rendu possible par le contrôle calme et précis du Ki propre au Super Saiyan Blue, contrairement au SSJ classique trop instable.",
          users: ["Goku"],
        },
        {
          name: "Super Saiyan Blue Parfait (Maîtrisé)",
          nameJa: "完成型超サイヤ人ゴッド超サイヤ人",
          tag: "Maîtrise Manga",
          canon: "supervised",
          source: "Manga DBS T.4 Ch. 24-25 (vs Zamasu fusionné)",
          summary:
            "Goku (puis Vegeta) confine 100 % du Ki divin à l'intérieur de son corps sans laisser échapper d'aura, maintenant la puissance maximale sans perte d'endurance.",
          users: ["Goku", "Vegeta"],
        },
        {
          name: "Super Saiyan Blue Évolution (SSJBE)",
          nameJa: "超サイヤ人ゴッド超サイヤ人・進化",
          tag: "Dépassement",
          canon: "supervised",
          source: "Anime DBS ép. 123 ; Manga DBS Ch. 40",
          summary:
            "Brisure des limites propre à Vegeta : aura bleu roi scintillante, musculature accrue et puissance rivalisant avec le SSJB Kaiōken ×20.",
          users: ["Vegeta"],
        },
      ],
    };
  }

  if (key === "ultra instinct") {
    return {
      title: "Stades & Variations de l'Ultra Instinct",
      subtitle: "Progression de la doctrine angélique (Migatte no Gokui) dans Dragon Ball Super.",
      items: [
        {
          name: "Ultra Instinct — Signes (Kizashi / Omen)",
          nameJa: "身勝手の極意“兆”",
          tag: "Stade 1",
          canon: "supervised",
          source: "Anime DBS ép. 110 ; Manga DBS Ch. 39",
          summary:
            "Cheveux noirs aux reflets argentés et yeux gris. L'esquive est autonome mais l'attaque reste freinée par la réflexion consciente.",
          users: ["Goku"],
        },
        {
          name: "Ultra Instinct Maîtrisé (Argenté)",
          nameJa: "身勝手の極意（極）",
          tag: "Stade Complet",
          canon: "supervised",
          source: "Anime DBS ép. 129-130 ; Manga DBS Ch. 41 & 64-66",
          summary:
            "Cheveux et yeux argentés. Corps et esprit totalement dissociés des commandes cérébrales, atteignant la sérénité des Anges.",
          users: ["Goku"],
        },
        {
          name: "True Ultra Instinct (Signes + Émotions)",
          nameJa: "真の身勝手の極意",
          tag: "Variante Manga",
          canon: "supervised",
          source: "Manga DBS Arc Granola, Ch. 85-87",
          summary:
            "Goku adapte la forme Signes à son tempérament humain : il conserve ses émotions au combat plutôt que d'imiter la neutralité angélique.",
          users: ["Goku"],
        },
      ],
    };
  }

  if (key === "forme geante") {
    return {
      title: "Variations de Taille : Gigantification & Forme Rapetissée",
      subtitle:
        "Altérations extrêmes d'échelle corporelle documentées dans le manga et les databooks (Chōzenshū / Daizenshuu).",
      items: [
        {
          name: "Forme Géante (Gigantification / Kyōdaika)",
          nameJa: "巨大化（Kyōdaika）",
          tag: "Agrandissement",
          canon: "canon",
          source:
            "Manga T.16 Ch. 187 (Piccolo) ; DBS: Super Hero (Orange Piccolo) ; Manga DBS Ch. 55",
          summary:
            "Capacité biologique notamment maîtrisée par les Nameks et les Yardratiens. La force physique augmente avec la masse, sans multiplier le Ki total — ce qui crée une cible plus large, mais redoutable pour écraser un adversaire colossal (ex. Cell Max).",
          users: ["Piccolo", "Orange Piccolo", "Slug (film)", "Yardratiens"],
        },
        {
          name: "Forme Rapetissée (Corps de Majin Buu — 1/100e)",
          nameJa: "ミクロ化 / 体内の縮小状態",
          tag: "Rétrécissement",
          canon: "canon",
          multiplier: "≈ 1/100e de la puissance normale",
          source: "Manga T.42 Ch. 506-507 ; Guides officiels (Daizenshuu / Chōzenshuu)",
          summary:
            "En pénétrant dans l'organisme de Majin Buu après la séparation de Vegetto, Goku et Vegeta sont réduits à une taille microscopique. Selon les guides officiels et le récit (Ch. 507), même transformés en Super Saiyan, leur puissance effective chute à environ 1/100e de leur niveau normal, rendant même les parasites internes et l'avatar mental de Super Buu dangereux.",
          users: ["Goku", "Vegeta"],
        },
      ],
    };
  }

  if (key === "forme 100% / full power" || key === "forme finale/superieur") {
    return {
      title: "Paliers de Puissance & Formes Maximales",
      subtitle: "Distinction entre forme véritable contenue et libération musculaire maximale.",
      items: [
        {
          name: "Forme Finale (Véritable apparence)",
          nameJa: "最終形態（真の姿）",
          tag: "Base réelle",
          canon: "canon",
          source: "Manga T.26 Ch. 304-316",
          summary:
            "Contrairement aux transformations qui augmentent la puissance, la 4e forme de Freezer est son corps natal réel ; les trois précédentes étaient des enveloppes de contention.",
          users: ["Freezer", "Cooler (film)"],
        },
        {
          name: "Forme 100 % (Full Power)",
          nameJa: "100%フルパワー",
          tag: "Maximum",
          canon: "canon",
          multiplier: "120 000 000 (Freezer, Daizenshuu 7)",
          source: "Manga T.27 Ch. 320-324 ; Daizenshuu 7 p. 83",
          summary:
            "Libération intégrale du Ki provoquant une forte hypertrophie musculaire. Confère une puissance de pointe maximale mais consomme l'endurance très rapidement.",
          users: ["Freezer", "Tortue Géniale (Max Power, T.2 Ch. 14)"],
        },
      ],
    };
  }

  return null;
}
