// SPDX-License-Identifier: Apache-2.0
/**
 * Curated infobox metadata, FR/JP capabilities, and Manga/Anime/Guide notes
 * for flagship Dragon Ball characters.
 *
 * Strictly grounded in SOUL.md (Manga original 42 tomes > Anime DB/DBZ/DBS/Daima/GT
 * > Daizenshuu / Chōzenshū / Super Exciting Guide).
 */
import type {
  CharacterFicheCapabilityItem,
  CharacterFicheDifference,
  CharacterFicheInfobox,
} from "../../src/lib/character-fiches-enrichment";

export interface MajorCharacterOverride {
  infobox?: Partial<CharacterFicheInfobox>;
  techniques?: CharacterFicheCapabilityItem[];
  transformations?: CharacterFicheCapabilityItem[];
  equipment?: string[];
  traits?: string[];
  differencesAndGuides?: CharacterFicheDifference[];
}

export const MAJOR_CHARACTER_OVERRIDES: Record<number, MajorCharacterOverride> = {
  1: {
    // Son Goku
    infobox: {
      nicknames: ["Kakarot (カカロット)", "Le Saiyan élevé sur Terre", "Son-kun"],
      genderFr: "Masculin",
      birthYear: "An 737 (Planète Vegeta — Daizenshuu 7)",
      deathYear: "An 761 (contre Raditz) · An 767 (contre Cell)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 1, Chapitre 1",
        anime: "Dragon Ball, épisode 1",
        guide: "Daizenshuu 7 ; Super Exciting Guide",
      },
    },
    equipment: ["Nyoibō (Bâton magique)", "Kinto-un (Nuage magique)", "Dogi de l'école Kame-Sen"],
    traits: [
      "Cœur pur (peut monter sur le Kinto-un)",
      "Zenkai (progression après frôlement de la mort)",
      "Queue de Saiyan (retirée définitivement par Dieu/Kami)",
    ],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Origine et nom (Akira Toriyama & Daizenshuu 7)",
        detail:
          "Son Goku (孫悟空) reprend la lecture japonaise de Sun Wukong, le Roi des Singes de La Pérégrination vers l'Ouest. Akira Toriyama a conçu sa naissance sur la planète Vegeta en An 737 avec une puissance initiale de 2 BP (Daizenshuu 7, pl. 76).",
      },
      {
        category: "manga-vs-anime",
        title: "Super Saiyan Kaiōken et scènes de l'Au-delà",
        detail:
          "Dans le manga original, Goku n'utilise pas le Kaiōken combiné au Super Saiyan (le Super Kaiōken contre Paikuhan relève de l'arc filler du Tournoi de l'Au-delà dans l'anime DBZ, avant que le Super Saiyan Blue Kaiōken n'apparaisse dans l'anime DBS).",
      },
      {
        category: "guide",
        title: "Continuité temporelle (SOUL.md)",
        detail:
          "Selon SOUL.md, le parcours de Son Goku couvre les 42 tomes du manga, Dragon Ball Daima (~1 an après Majin Buu), Dragon Ball Super (~6 ans après Buu) puis Dragon Ball GT (après End of Z).",
      },
    ],
  },
  2: {
    // Vegeta
    infobox: {
      nicknames: ["Prince des Saiyans", "Prince Vegeta (ベジータ王子)", "Majin Vegeta"],
      genderFr: "Masculin",
      birthYear: "An 732 (Planète Vegeta — Daizenshuu 7)",
      deathYear: "An 762 (tué par Freezer sur Namek) · An 774 (sacrifice contre Majin Buu)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 17, Chapitre 204",
        anime: "Dragon Ball Z, épisode 5 (caméo anime dès l'ép. 5)",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Canon Garric",
        nameJa: "ギャリック砲 (Gyarikku Hō)",
        description:
          "Vague d'énergie violette concentrée à deux mains, technique signature face au Kamehameha de Goku.",
      },
      {
        nameFr: "Big Bang Attack",
        nameJa: "ビッグバンアタック",
        description: "Sphère d'énergie concentrée tirée d'une main en Super Saiyan contre C-19.",
      },
      {
        nameFr: "Final Flash",
        nameJa: "ファイナルフラッシュ",
        description: "Rayon dévastateur chargé à deux mains utilisé contre Cell forme parfaite.",
      },
      {
        nameFr: "Final Explosion",
        nameJa: "ファイナルエクスプロージョン",
        description:
          "Auto-destruction libérant toute l'énergie vitale (Majin Vegeta contre Majin Buu).",
      },
      {
        nameFr: "Lune artificielle (Power Ball)",
        nameJa: "パワーボール",
        description:
          "Boule d'énergie émettant des ondes Brutz pour déclencher la transformation en Ōzaru.",
      },
    ],
    equipment: ["Armure de combat Saiyan (modèles successifs)", "Scouter (détruit sur Terre)"],
    traits: [
      "Fierté royale Saiyan",
      "Génie tactique au combat",
      "Résistance mentale exceptionnelle (brise l'emprise de Babidi)",
    ],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Première apparition animée",
        detail:
          "Dans le manga, Vegeta apparaît pour la première fois au chapitre 204 assis sur une planète conquise avec Nappa. Dans l'anime DBZ, Toei Animation introduit un filler sur la planète Arlia (épisode 11) où ses couleurs d'armure sont temporairement vertes/oranges avant la correction officielle.",
      },
      {
        category: "guide",
        title: "Étymologie (Interview Akira Toriyama)",
        detail:
          "Son nom provient de l'anglais « Vegetable » (légume), en écho à la thématique alimentaire des Saiyans (Kakarot = carotte, Raditz = radis).",
      },
    ],
  },
  3: {
    // Piccolo
    infobox: {
      nicknames: ["Piccolo Junior", "Ma Junior (マジュニア)", "Le Guerrier Namek"],
      genderFr: "Asexué (reproduction par ponte des Nameks)",
      birthYear: "An 753 (pondu par Piccolo Daimaō)",
      deathYear: "An 762 (sacrifice pour Gohan face à Nappa) · An 774 (destruction de la Terre)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 14, Chapitre 161",
        anime: "Dragon Ball, épisode 122",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Makankōsappō",
        nameJa: "魔貫光殺砲",
        description: "Rayon perforant en spirale concentré au bout de deux doigts sur le front.",
      },
      {
        nameFr: "Bakurikimaha",
        nameJa: "爆力魔波",
        description: "Onde de choc explosive lancée d'une main soutenue par l'autre.",
      },
      {
        nameFr: "Gekiretsu Kōdan (Hellzone Grenade)",
        nameJa: "激烈光弾",
        description: "Multiples sphères d'énergie encerclant l'adversaire (contre C-17).",
      },
      {
        nameFr: "Kyodaika (Gigantification)",
        nameJa: "巨大化",
        description:
          "Technique Namek permettant d'accroître sa taille de façon colossale (23e Tenkaichi Budōkai, DBS: Super Hero).",
      },
      {
        nameFr: "Régénération",
        nameJa: "再生",
        description:
          "Capacité biologique Namek à régénérer ses membres tant que la tête reste intacte.",
      },
    ],
    transformations: [
      {
        nameFr: "Fusion avec Nail",
        nameJa: "同化 (ネイル)",
        description: "Assimilation volontaire sur Namek en An 762.",
      },
      {
        nameFr: "Fusion avec Dieu (Kami)",
        nameJa: "同化 (神様)",
        description: "Réunification du Fils de Katats en An 767.",
      },
      {
        nameFr: "Potentiel Éveillé & Orange Piccolo",
        nameJa: "オレンジピッコロ",
        description: "Éveil débloqué par Shenron dans Dragon Ball Super: Super Hero.",
      },
    ],
    equipment: ["Cape et turban lestés", "Vêtements matérialisés par magie"],
    traits: [
      "Ouïe surdéveloppée (sensible aux sifflements)",
      "Assimilation Namek",
      "Mentor de Son Gohan",
    ],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Origine et nom (Daizenshuu / Interview Toriyama)",
        detail:
          "Le nom Piccolo désigne une petite flûte traversière ; dans la langue Namek révélée sur Namek, « Piccolo » signifie aussi « autre monde ». Akira Toriyama a déclaré à plusieurs reprises que Piccolo figurait parmi ses personnages préférés.",
      },
      {
        category: "manga-vs-anime",
        title: "Nombre de doigts",
        detail:
          "Dans le manga original, Piccolo et les Nameks possèdent quatre doigts par main ; l'adaptation animée DBZ leur en attribue cinq pour se conformer aux standards de diffusion télévisuelle.",
      },
    ],
  },
  4: {
    // Bulma
    infobox: {
      nicknames: ["Bulma Brief", "Héritière de Capsule Corporation"],
      genderFr: "Féminin",
      birthYear: "An 733 (Daizenshuu 7)",
      deathYear: "An 774 (tuée par Super Buu puis ressuscitée)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 1, Chapitre 1",
        anime: "Dragon Ball, épisode 1",
        guide: "Daizenshuu 7",
      },
    },
    equipment: ["Dragon Radar", "Hoi-Poi Capsules", "Machine à remonter le temps (version Futur)"],
    traits: [
      "Génie scientifique de Capsule Corporation",
      "Initiatrice de la quête des Dragon Balls avec Son Goku",
    ],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Rôle fondateur (Daizenshuu 7 & Interviews)",
        detail:
          "Bulma apparaît dès le premier chapitre aux côtés de Son Goku et invente le Dragon Radar. Son nom vient des sous-vêtements de sport féminins (« bloomers »), suivant le thème vestimentaire de sa famille (Brief, Trunks, Bra).",
      },
    ],
  },
  5: {
    // Freezer
    infobox: {
      nicknames: ["Empereur de l'Univers", "Seigneur Freezer (フリーザ様)"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 764 (tué par Trunks du Futur) · An 779 (tué par Goku en Résurrection de F)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 21, Chapitre 247",
        anime: "Dragon Ball Z, épisode 44",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Death Beam",
        nameJa: "デスビーム",
        description: "Rayon laser fin et ultrarapide tiré depuis l'index.",
      },
      {
        nameFr: "Death Ball / Supernova",
        nameJa: "デスボール",
        description:
          "Sphère d'énergie cataclysmique capable de détruire une planète (utilisée sur Vegeta et Namek).",
      },
      {
        nameFr: "Tsuibi Kienzan (Disques téléguidés)",
        nameJa: "追尾気円斬",
        description: "Deux disques d'énergie tranchants téléguidés sur Namek.",
      },
    ],
    transformations: [
      { nameFr: "1re Forme (inhibée)", description: "Forme de contention à cornes courtes." },
      { nameFr: "2e Forme", description: "Forme géante à grande puissance physique." },
      { nameFr: "3e Forme", description: "Forme allongée intermédiaire." },
      {
        nameFr: "Forme Finale (véritable forme)",
        nameJa: "最終形態",
        description: "Forme originelle de Freezer.",
      },
      {
        nameFr: "100 % Pleine Puissance",
        nameJa: "フルパワー",
        description: "Libération maximale de son ki sur Namek.",
      },
      {
        nameFr: "Mecha Freezer",
        nameJa: "メカフリーザ",
        description: "Reconstruction cybernétique après Namek.",
      },
      {
        nameFr: "Golden Freezer",
        nameJa: "ゴールデンフリーザ",
        description: "Évolution dorée obtenue par entraînement (Résurrection de F).",
      },
      {
        nameFr: "Black Freezer",
        nameJa: "ブラックフリーザ",
        description: "Forme supérieure révélée dans le manga DBS (Arc Granola).",
      },
    ],
    traits: [
      "Survie dans le vide spatial et même sectionné",
      "Prodigieux potentiel inné (jamais entraîné avant DBS)",
    ],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Création et inspiration (Akira Toriyama)",
        detail:
          "Toriyama a expliqué avoir créé Freezer en s'inspirant des spéculateurs immobiliers de la bulle japonaise (« les pires personnes qui soient ») et des monstres de son enfance pour ses transformations successives.",
      },
    ],
  },
  9: {
    // Cell
    infobox: {
      nicknames: ["Bio-Androïde de Gero", "Cell Parfait", "Mr. Perfect Cell"],
      genderFr: "Masculin",
      birthYear: "An 786 (futur) / An 767 (présent détruit)",
      deathYear: "An 767 (désintégré par le Kamehameha père-fils de Gohan)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 30, Chapitre 361",
        anime: "Dragon Ball Z, épisode 141",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Kamehameha",
        nameJa: "かめはめ波",
        description: "Hérité des cellules de Son Goku.",
      },
      {
        nameFr: "Makankōsappō & Régénération",
        nameJa: "魔貫光殺砲 / 再生",
        description: "Hérités des cellules de Piccolo.",
      },
      {
        nameFr: "Taiyōken",
        nameJa: "太陽拳",
        description: "Éblouissement utilisé pour fuir ou absorber C-17/C-18.",
      },
      {
        nameFr: "Cell Juniors",
        nameJa: "セルジュニア",
        description: "Engendre des répliques miniatures par la queue.",
      },
    ],
    transformations: [
      { nameFr: "Forme Larvaire", description: "Stade initial issu de la machine temporelle." },
      {
        nameFr: "Forme Imperfecte (1re forme)",
        nameJa: "第一形態",
        description: "Absorbe l'énergie vitale humaine via son dard caudal.",
      },
      {
        nameFr: "Forme Semi-Parfaite (2e forme)",
        nameJa: "第二形態",
        description: "Atteinte après absorption de C-17.",
      },
      {
        nameFr: "Forme Parfaite",
        nameJa: "完全体",
        description: "Atteinte après absorption de C-18.",
      },
      {
        nameFr: "Cell Parfait (Super Perfect Cell)",
        nameJa: "パーフェクトセル",
        description: "Forme à éclairs après régénération nucléaire et Zenkai.",
      },
    ],
    traits: [
      "Cellules de Goku, Vegeta, Piccolo, Freezer et Roi Cold",
      "Noyau cellulaire dans la tête",
    ],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Appellations officielles & Cell Parfait",
        detail:
          "Après son auto-destruction et sa régénération grâce à son noyau et au Zenkai Saiyan, Cell revient sous sa forme à éclairs (« Cell Parfait ») sans avoir besoin de C-18.",
      },
    ],
  },
  10: {
    // Son Gohan
    infobox: {
      nicknames: ["Great Saiyaman", "Guerrier Doré", "Gohan Ultime"],
      genderFr: "Masculin",
      birthYear: "An 757 (Daizenshuu 7)",
      deathYear: "An 774 (destruction de la Terre, puis ressuscité)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 17, Chapitre 196",
        anime: "Dragon Ball Z, épisode 1",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Masenko",
        nameJa: "魔閃光",
        description: "Vague d'énergie enseignée par Piccolo, mains croisées au-dessus du front.",
      },
      {
        nameFr: "Kamehameha",
        nameJa: "かめはめ波",
        description: "Utilisé notamment à une main contre Cell Parfait.",
      },
      {
        nameFr: "Makankōsappō",
        nameJa: "魔貫光殺砲",
        description: "Utilisé en forme Beast dans Dragon Ball Super: Super Hero.",
      },
    ],
    transformations: [
      { nameFr: "Ōzaru", nameJa: "大猿", description: "Transformation Saiyan à la pleine lune." },
      {
        nameFr: "Super Saiyan",
        nameJa: "超サイヤ人",
        description: "Éveillé dans la Salle de l'Esprit et du Temps.",
      },
      {
        nameFr: "Super Saiyan 2",
        nameJa: "超サイヤ人2",
        description: "Premier Saiyan à l'atteindre face à Cell.",
      },
      {
        nameFr: "Potentiel Libéré (Gohan Ultime)",
        nameJa: "アルティメット悟飯",
        description: "Éveil complet par le Doyen Kaïōshin.",
      },
      {
        nameFr: "Son Gohan Beast",
        nameJa: "孫悟飯ビースト",
        description: "Évolution ultime révélée dans Dragon Ball Super: Super Hero.",
      },
    ],
    equipment: ["Costume de Great Saiyaman", "Épée Z (temporaire)"],
    traits: ["Hybride Saiyan/Terrien au potentiel latent explosif sous le coup de la colère"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Rôle prévu par Toriyama",
        detail:
          "Akira Toriyama avait envisagé de faire de Son Gohan le protagoniste principal après le Cell Game, avant de conclure au fil de l'arc Buu que Goku convenait mieux au rôle de héros central.",
      },
    ],
  },
  11: {
    // Krilin
    infobox: {
      nicknames: ["Kuririn (クリリン)", "Le plus fort des Terriens"],
      genderFr: "Masculin",
      birthYear: "An 736 (Daizenshuu 7)",
      deathYear: "An 753 (Tambourine) · An 762 (Freezer) · An 774 (Super Buu)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 3, Chapitre 25",
        anime: "Dragon Ball, épisode 14",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Kienzan",
        nameJa: "気円斬",
        description:
          "Disque d'énergie tranchant capable de découper des adversaires bien plus forts.",
      },
      {
        nameFr: "Kamehameha",
        nameJa: "かめはめ波",
        description: "Appris auprès de Tortue Géniale.",
      },
      {
        nameFr: "Taiyōken",
        nameJa: "太陽拳",
        description: "Flash aveuglant utilisé à plusieurs reprises sur Namek.",
      },
      {
        nameFr: "Kakusan Energy Ha",
        nameJa: "拡散エネルギー波",
        description: "Tir dispersé à tête chercheuse éliminant plusieurs Saibamen.",
      },
    ],
    traits: [
      "Terrien le plus puissant (confirmé par Toriyama et Daizenshuu)",
      "Absence de nez (utilisée comiquement contre Bacterian)",
    ],
  },
  12: {
    // Tenshinhan
    infobox: {
      nicknames: ["Ten", "L'homme aux trois yeux"],
      genderFr: "Masculin",
      birthYear: "An 733 (Daizenshuu 7)",
      deathYear: "An 762 (contre Nappa) · An 774 (Super Buu)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 10, Chapitre 113",
        anime: "Dragon Ball, épisode 82",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Kikōhō / Shin Kikōhō",
        nameJa: "気功砲 / 新気功砲",
        description: "Canon d'énergie vitale dévastateur capable de contenir Cell 2e forme.",
      },
      {
        nameFr: "Taiyōken",
        nameJa: "太陽拳",
        description: "Technique originale de l'école Tsuru-Sen.",
      },
      {
        nameFr: "Dodonpa",
        nameJa: "どどん波",
        description: "Rayon perçant de l'école de Tsuru Sennin.",
      },
      {
        nameFr: "Shiyōken",
        nameJa: "四妖拳",
        description: "Fait pousser deux bras supplémentaires dans le dos.",
      },
      { nameFr: "Shishin no Ken", nameJa: "四身の拳", description: "Division en quatre corps." },
    ],
    traits: ["Descendant du clan des Trois-Yeux (Daizenshuu 4/7)"],
  },
  13: {
    // Yamcha
    infobox: {
      nicknames: ["Le Bandit du Désert"],
      genderFr: "Masculin",
      birthYear: "An 733 (Daizenshuu 7)",
      deathYear: "An 762 (Saibaman) · An 774 (Super Buu)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 1, Chapitre 7",
        anime: "Dragon Ball, épisode 5",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Rōgafūfūken (Coup du Loup)",
        nameJa: "狼牙風風拳",
        description: "Enchaînement fulgurant imitant les crocs du loup.",
      },
      {
        nameFr: "Sōkidan",
        nameJa: "繰気弾",
        description: "Sphère d'énergie téléguidée à distance par les doigts.",
      },
      { nameFr: "Kamehameha", nameJa: "かめはめ波", description: "Appris à l'école Kame-Sen." },
    ],
    traits: ["Ancien bandit phobique des femmes au début de la série"],
  },
  90: {
    // Kid Buu
    infobox: {
      nicknames: ["Majin Buu (Pur)", "魔人ブウ（純粋）", "Forme originelle de Majin Buu"],
      genderFr: "Asexué",
      birthYear: "Temps immémoriaux (existant depuis des temps anciens — interview Toriyama)",
      deathYear: "An 774 (désintégré par le Super Genki Dama de Son Goku)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 42, Chapitre 508",
        anime: "Dragon Ball Z, épisode 276",
        guide: "Daizenshuu 7 ; Chōzenshū 4 ; V-Jump",
      },
    },
    differencesAndGuides: [
      {
        category: "guide",
        title: "Forme originelle et dangerosité maximale (SOUL.md & Guides)",
        detail:
          "Kid Buu (魔人ブウ（純粋）) est la forme pure et originelle de Majin Buu, dépourvue de toute entrave morale ou émotionnelle issue des Kaïōshin absorbés. Dénué de retenue, il détruit la Terre dès son retour.",
      },
    ],
    techniques: [
      {
        nameFr: "Planet Burst",
        nameJa: "プラネットバースト",
        description: "Sphère de ki gigantesque utilisée pour détruire la Terre en un instant.",
      },
      {
        nameFr: "Kai Kai",
        nameJa: "カイカイ",
        description:
          "Téléportation instantanée copiée sur Kibitoshin, permettant de voyager jusqu'au Kaiōshinkai.",
      },
      {
        nameFr: "Kamehameha",
        nameJa: "かめはめ波",
        description: "Reproduit instantanément après l'avoir observé face à Son Goku.",
      },
      {
        nameFr: "Régénération cellulaire",
        nameJa: "再生",
        description:
          "Capacité à se reconstituer intégralement à partir d'une infime particule de matière.",
      },
    ],
  },
  16: {
    // Trunks (présent)
    infobox: {
      nicknames: ["Trunks Brief"],
      genderFr: "Masculin",
      birthYear: "An 766",
      deathYear: "An 774 (explosion de la Terre par Majin Buu, ressuscité par Porunga)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 28, Chapitre 337",
        anime: "Dragon Ball Z, épisode 126",
        guide: "Daizenshuu 7 ; Super Exciting Guide",
      },
    },
    transformations: [
      {
        nameFr: "Super Saiyan",
        nameJa: "超サイヤ人",
        description:
          "Maîtrisé dès l'enfance à la surprise de Vegeta lors de l'entraînement dans la salle de gravité.",
      },
      {
        nameFr: "Gotenks",
        nameJa: "ゴテンクス",
        description: "Fusion métamole avec Son Goten, capable d'atteindre le Super Saiyan 3.",
      },
    ],
    techniques: [
      {
        nameFr: "Fusion",
        nameJa: "フュージョン",
        description: "Danse métamole exécutée avec Son Goten pour former Gotenks.",
      },
      {
        nameFr: "Finish Buster",
        nameJa: "フィニッシュバスター",
        description: "Sphère d'énergie concentrée au-dessus de la tête.",
      },
    ],
  },
  17: {
    // Tortue Géniale / Kamé Sennin
    infobox: {
      nicknames: ["Kamé Sennin", "Maître des Tortues", "Jackie Chun"],
      genderFr: "Masculin",
      birthYear: "An 430",
      deathYear:
        "An 753 (Mafūba contre Piccolo Daimaō, ressuscité par Shenron) ; An 774 (ressuscité)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 1, Chapitre 3",
        anime: "Dragon Ball, épisode 3",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    transformations: [
      {
        nameFr: "Puissance maximale (Max Power)",
        nameJa: "MAXパワー",
        description:
          "Hypertrophie musculaire permettant de déchaîner le Kamehameha originel à pleine puissance.",
      },
    ],
    techniques: [
      {
        nameFr: "Kamehameha",
        nameJa: "かめはめ波",
        description:
          "Créateur de la technique emblématique de l'école des Tortues (50 ans d'entraînement).",
      },
      {
        nameFr: "Mafūba",
        nameJa: "魔封波",
        description: "Technique de scellement apprise auprès de Maître Mutaito au péril de sa vie.",
      },
      {
        nameFr: "Bankoku Bikkuri Shō",
        nameJa: "萬國驚天掌",
        description: "Décharge électrique immobilisant l'adversaire entre deux paumes.",
      },
    ],
  },
  18: {
    // Bardock
    infobox: {
      nicknames: ["Baddack"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 737 (destruction de la planète Vegeta par Freezer)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 26, Chapitre 307 (caméo) ; Dragon Ball Minus",
        anime: "TV Special DBZ : Le Père de Son Goku (1990)",
        guide: "Daizenshuu 6 ; Chōzenshū 4",
      },
    },
    techniques: [
      {
        nameFr: "Final Spirit Cannon",
        nameJa: "ファイナルスピリッツキャノン",
        description: "Vague d'énergie ultime lancée en solitaire contre le vaisseau de Freezer.",
      },
    ],
  },
  20: {
    // Mr. Satan
    infobox: {
      nicknames: ["Mark", "Champion du monde", "Héros de la Terre"],
      genderFr: "Masculin",
      birthYear: "An 736",
      deathYear: "Vivant (sauvé lors de l'explosion de la Terre en An 774)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 33, Chapitre 393",
        anime: "Dragon Ball Z, épisode 173",
        guide: "Daizenshuu 7 ; Super Exciting Guide",
      },
    },
    techniques: [
      {
        nameFr: "Dynamite Kick",
        nameJa: "ダイナマイトキック",
        description: "Coup de pied sauté signature de Mr. Satan lors des tournois.",
      },
      {
        nameFr: "Satan Miracle Special Ultra Super Megaton Punch",
        nameJa: "サタンミラクルスペシャルウルトラスーパーメガトンパンチ",
        description: "Enchaînement théâtral destiné à impressionner le public.",
      },
    ],
  },
  34: {
    // Whis
    infobox: {
      nicknames: ["Ange de l'Univers 7"],
      genderFr: "Masculin",
      birthYear: "Temps immémoriaux",
      deathYear: "Vivant",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 1",
        anime: "Film Dragon Ball Z : Battle of Gods (2013) ; DBS épisode 1",
        guide: "Chōzenshū 4",
      },
    },
    techniques: [
      {
        nameFr: "Ultra Instinct (état naturel)",
        nameJa: "身勝手の極意",
        description:
          "Maîtrise permanente de la séparation entre la conscience et le mouvement du corps.",
      },
      {
        nameFr: "Retour temporel (3 minutes)",
        nameJa: "時間の巻き戻し",
        description: "Capacité angélique de remonter le temps sur une fenêtre de trois minutes.",
      },
    ],
  },
  38: {
    // Jiren
    infobox: {
      nicknames: ["Jiren le Gris", "灰色のジレン"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Vivant (effacé puis restauré au Tournoi du Pouvoir)",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 30",
        anime: "Dragon Ball Super, épisode 85",
        guide: "V-Jump ; Dragon Ball Super",
      },
    },
    techniques: [
      {
        nameFr: "Power Impact",
        nameJa: "パワーインパクト",
        description: "Sphère d'énergie compressive déclenchée d'un simple mouvement de main.",
      },
      {
        nameFr: "Regard de pression (Eye Glare)",
        nameJa: "衝撃波",
        description: "Onde de choc invisible générée par le seul regard de Jiren.",
      },
    ],
  },
  79: {
    // Son Goten
    infobox: {
      nicknames: ["Goten"],
      genderFr: "Masculin",
      birthYear: "An 767",
      deathYear: "An 774 (explosion de la Terre par Majin Buu, ressuscité par Porunga)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 36, Chapitre 424",
        anime: "Dragon Ball Z, épisode 201",
        guide: "Daizenshuu 7 ; Super Exciting Guide",
      },
    },
    transformations: [
      {
        nameFr: "Super Saiyan",
        nameJa: "超サイヤ人",
        description: "Éveillé dès le plus jeune âge lors des entraînements avec Chichi.",
      },
      {
        nameFr: "Gotenks",
        nameJa: "ゴテンクス",
        description: "Fusion métamole réalisée avec Trunks.",
      },
    ],
    techniques: [
      {
        nameFr: "Kamehameha",
        nameJa: "かめはめ波",
        description: "Appris auprès de Son Gohan et exécuté dès le 25e Tenkaichi Budōkai.",
      },
      {
        nameFr: "Fusion",
        nameJa: "フュージョン",
        description: "Danse métamole enseignée par Son Goku et Piccolo.",
      },
    ],
  },
  106: {
    // Hit
    infobox: {
      nicknames: ["L'assassin infaillible", "Hit l'assassin de l'Univers 6"],
      genderFr: "Masculin",
      birthYear: "Plus de 1 000 ans avant l'An 779",
      deathYear: "Vivant (effacé puis restauré au Tournoi du Pouvoir)",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 7",
        anime: "Dragon Ball Super, épisode 32",
        guide: "V-Jump ; Dragon Ball Super",
      },
    },
    techniques: [
      {
        nameFr: "Saut temporel (Tokitobashi)",
        nameJa: "時とばし",
        description:
          "Technique emblématique permettant de sauter 0,1 seconde (puis davantage) dans le temps.",
      },
    ],
  },
  109: {
    // Trunks du Futur
    infobox: {
      nicknames: ["Trunks (futur alternatif)"],
      genderFr: "Masculin",
      birthYear: "An 766 (ligne temporelle future)",
      deathYear:
        "An 767 de sa timeline (version tuée par Cell) ; survivant dans sa ligne temporelle",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 28, Chapitre 331",
        anime: "Dragon Ball Z, épisode 119",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    transformations: [
      {
        nameFr: "Super Saiyan",
        nameJa: "超サイヤ人",
        description: "Utilisé pour abattre Mecha Freezer et le Roi Cold.",
      },
      {
        nameFr: "Super Saiyan (3e stade / Dai San Dankai)",
        nameJa: "超サイヤ人第3段階",
        description: "Forme à masse musculaire extrême sacrifiant la vitesse face à Cell.",
      },
      {
        nameFr: "Super Saiyan 2",
        nameJa: "超サイヤ人2",
        description: "Atteint pour vaincre Dabra et Babidi dans sa ligne temporelle (DBS).",
      },
    ],
    techniques: [
      {
        nameFr: "Burning Attack",
        nameJa: "バーニングアタック",
        description: "Série de gestes rapides suivie d'une sphère d'énergie lancée contre Freezer.",
      },
      {
        nameFr: "Épée de Trunks",
        nameJa: "トランクスの剣",
        description: "Arme blanche tranchante maniée avec du ki contre Freezer et Zamasu.",
      },
    ],
  },
  114: {
    // Zamasu
    infobox: {
      nicknames: ["Apprenti Kaïōshin de l'Univers 10"],
      genderFr: "Masculin (Kaïōshin)",
      birthYear: "Non établi",
      deathYear: "Effacé par Beerus (présent) et Zen'ō (futur)",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 16",
        anime: "Dragon Ball Super, épisode 52",
        guide: "Dragon Ball Super",
      },
    },
    transformations: [
      {
        nameFr: "Zamasu fusionné",
        nameJa: "合体ザマス",
        description: "Fusion par Potara entre Goku Black et Zamasu du futur.",
      },
    ],
    techniques: [
      {
        nameFr: "Lame de ki (Shinsō / Lame divine)",
        nameJa: "神裂斬",
        description: "Épée d'énergie formée autour de la main droite.",
      },
    ],
  },
  280: {
    // C-18
    infobox: {
      nicknames: ["Lazuli", "N°18", "人造人間18号"],
      genderFr: "Féminin",
      birthYear: "Non établi (humaine modifiée par le Dr. Gero)",
      deathYear: "An 774 (transformée en chocolat par Super Buu, ressuscitée par Porunga)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 29, Chapitre 349",
        anime: "Dragon Ball Z, épisode 133",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    techniques: [
      {
        nameFr: "Énergie infinie",
        nameJa: "永久エネルギー炉",
        description: "Réacteur interne offrant une endurance inépuisable et un ki indétectable.",
      },
      {
        nameFr: "Kienzan",
        nameJa: "気円斬",
        description: "Disque d'énergie tranchant maîtrisé aux côtés de Krilin.",
      },
    ],
  },
  6: {
    // Zabon
    infobox: {
      nicknames: ["Zarbon"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 762 (tué par Vegeta sur Namek)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 21, Chapitre 247",
        anime: "Dragon Ball Z, épisode 44",
        guide: "Daizenshuu 7 ; Super Exciting Guide",
      },
    },
    transformations: [
      {
        nameFr: "Forme monstrueuse",
        nameJa: "変身形態",
        description:
          "Transformation dissimulée libérant une puissance brute bien supérieure à sa forme élégante.",
      },
    ],
    techniques: [
      {
        nameFr: "Elegant Blaster",
        nameJa: "エレガントブラスター",
        description: "Vague d'énergie dévastatrice exécutée d'une seule main.",
      },
    ],
  },
  25: {
    // Dr. Gero (C-20)
    infobox: {
      nicknames: ["C-20", "Docteur Gero", "人造人間20号"],
      genderFr: "Masculin (humain cybernétisé)",
      birthYear: "Non établi",
      deathYear: "An 767 (tué par C-17 dans son laboratoire)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 28, Chapitre 337",
        anime: "Dragon Ball Z, épisode 126",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    techniques: [
      {
        nameFr: "Absorption d'énergie",
        nameJa: "エネルギー吸収",
        description:
          "Dispositifs logés dans les paumes absorbant directement le ki et les attaques adverses.",
      },
      {
        nameFr: "Rayons oculaires",
        nameJa: "怪光線",
        description: "Faisceaux laser tirés depuis les yeux.",
      },
    ],
  },
  29: {
    // Nail
    infobox: {
      nicknames: ["ネイル", "Guerrier protecteur du Grand Chef"],
      genderFr: "Asexué (Namek)",
      birthYear: "Non établi",
      deathYear: "An 762 (assimilé volontairement par Piccolo sur Namek)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 23, Chapitre 265",
        anime: "Dragon Ball Z, épisode 53",
        guide: "Daizenshuu 7",
      },
    },
    techniques: [
      {
        nameFr: "Mystic Flasher",
        nameJa: "ミスティックフラッシャー",
        description: "Décharge d'énergie lancée à bout portant depuis la main.",
      },
      {
        nameFr: "Assimilation Namek",
        nameJa: "同化",
        description: "Fusion permanente avec Piccolo pour multiplier sa puissance face à Freezer.",
      },
    ],
  },
  32: {
    // Majin Buu
    infobox: {
      nicknames: ["Boo", "Gros Buu", "Mr. Buu", "魔人ブウ"],
      genderFr: "Asexué",
      birthYear: "Temps immémoriaux (scellé par Bibidi, réveillé en An 774)",
      deathYear: "Vivant (Mr. Buu vit auprès de Mr. Satan sur Terre)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 39, Chapitre 460",
        anime: "Dragon Ball Z, épisode 232",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    transformations: [
      {
        nameFr: "Majin Buu (Gros Buu / Innocent)",
        nameJa: "魔人ブウ（無邪気）",
        description: "Forme issue de l'absorption du Grand Kaïōshin.",
      },
      {
        nameFr: "Evil Buu (Purement mauvais)",
        nameJa: "魔人ブウ（純粋悪）",
        description: "Incarnation grise de sa colère expulsée hors de son corps.",
      },
      {
        nameFr: "Super Buu",
        nameJa: "魔人ブウ（悪）",
        description: "Forme longiligne et combative absorbant Gotenks, Piccolo puis Son Gohan.",
      },
    ],
    techniques: [
      {
        nameFr: "Rayon chocolat (Transmutation)",
        nameJa: "お菓子光線",
        description: "Faisceau émis depuis son antenne transformant ses cibles en friandises.",
      },
      {
        nameFr: "Régénération cellulaire",
        nameJa: "再生",
        description: "Reconstitution quasi instantanée à partir de la moindre particule.",
      },
      {
        nameFr: "Kamehameha",
        nameJa: "かめはめ波",
        description: "Appris instantanément par simple observation face à Son Goku.",
      },
    ],
  },
  33: {
    // Beerus
    infobox: {
      nicknames: ["Dieu de la Destruction de l'Univers 7", "ビルス"],
      genderFr: "Masculin",
      birthYear: "Plusieurs dizaines de millions d'années avant l'An 778",
      deathYear: "Vivant (lié vitalement au Kaïōshin de l'Est)",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 1",
        anime: "Film Dragon Ball Z : Battle of Gods (2013) ; DBS épisode 1",
        guide: "Chōzenshū 4",
      },
    },
    techniques: [
      {
        nameFr: "Hakai (Destruction)",
        nameJa: "破壊",
        description: "Pouvoir absolu des Dieux de la Destruction effaçant matière et âme.",
      },
      {
        nameFr: "Sphère de Destruction",
        nameJa: "破壊玉",
        description: "Astre d'énergie destructrice capable d'anéantir des planètes.",
      },
      {
        nameFr: "Ultra Instinct (maîtrise partielle)",
        nameJa: "身勝手の極意",
        description: "Mouvement réflexe divin enseigné par Whis.",
      },
    ],
  },
  35: {
    // Zen'ō
    infobox: {
      nicknames: ["Roi de Tout", "全王"],
      genderFr: "Non établi",
      birthYear: "Temps immémoriaux",
      deathYear: "Vivant",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 13",
        anime: "Dragon Ball Super, épisode 40",
        guide: "V-Jump ; Dragon Ball Super",
      },
    },
    techniques: [
      {
        nameFr: "Effacement universel",
        nameJa: "消滅",
        description:
          "Capacité instantanée à effacer des univers entiers ou une ligne temporelle complète.",
      },
    ],
  },
  44: {
    // Grand Prêtre
    infobox: {
      nicknames: ["Daishinkan", "大神官"],
      genderFr: "Masculin (Ange)",
      birthYear: "Temps immémoriaux",
      deathYear: "Vivant",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 18",
        anime: "Dragon Ball Super, épisode 55",
        guide: "Dragon Ball Super",
      },
    },
    techniques: [
      {
        nameFr: "Manipulation spatiale et matérielle",
        nameJa: "空間創造",
        description:
          "Matérialisation instantanée de l'arène en Kachi Katchin dans le Monde du Néant.",
      },
    ],
  },
  68: {
    // Broly
    infobox: {
      nicknames: ["Super Saiyan Légendaire", "ブロリー"],
      genderFr: "Masculin",
      birthYear: "An 737",
      deathYear: "Vivant (DBS) / Tué en An 767 (films DBZ non-canon)",
      firstAppearance: {
        manga: "Manga Dragon Ball Super (mention Ch. 42) ; adaptation DBS Broly",
        anime: "Film DBZ 8 (1993, non-canon) ; Film DBS : Broly (2018, canon supervisé)",
        guide: "Daizenshuu 6 ; DBS Broly Official Guide",
      },
    },
    transformations: [
      {
        nameFr: "État Ikari (Colère / Ôzaru maîtrisé)",
        nameJa: "怒り",
        description: "Canalisation de la puissance de l'Ôzaru sous forme humanoïde.",
      },
      {
        nameFr: "Super Saiyan (Pleine Puissance)",
        nameJa: "超サイヤ人フルパワー",
        description: "Stade ultime à la croissance de ki explosive face à Gogeta.",
      },
    ],
    techniques: [
      {
        nameFr: "Gigantic Meteor / Eraser Cannon",
        nameJa: "ギガンティック・ミーティア",
        description: "Salves et sphères de ki vertes surpuissantes.",
      },
    ],
  },
  101: {
    // Jaco
    infobox: {
      nicknames: ["Jaco Teirimentenpibosshi", "Super Élite de la Patrouille Galactique"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Vivant",
      firstAppearance: {
        manga: "Jaco the Galactic Patrolman, Chapitre 1 (2013)",
        anime: "Film DBZ : La Résurrection de 'F' (2015) ; DBS épisode 20",
        guide: "Chōzenshū 4",
      },
    },
    techniques: [
      {
        nameFr: "Elite Beam",
        nameJa: "エリートビーム",
        description: "Tir de son pistolet réglementaire de la Patrouille Galactique.",
      },
    ],
  },
  124: {
    // Paikuhan
    infobox: {
      nicknames: ["Paulkuhan", "Guerrier de la Galaxie Ouest"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Décédé (résident de l'Au-delà, exclusif anime/films)",
      firstAppearance: {
        anime: "Dragon Ball Z, épisode 195 (filler de l'Au-delà)",
        guide: "Daizenshuu 5 ; Daizenshuu 6",
      },
    },
    techniques: [
      {
        nameFr: "Thunder Flash",
        nameJa: "サンダーフラッシュ",
        description: "Vague d'énergie ardente concentrée entre les deux poings.",
      },
      {
        nameFr: "Hyper Tornado",
        nameJa: "ハイパートルネード",
        description: "Tourbillon piégeant l'adversaire par rotation ultrarapide.",
      },
    ],
  },
  125: {
    // Gamma 1
    infobox: {
      nicknames: ["ガンマ1号", "Super-héros de l'Armée du Ruban Rouge"],
      genderFr: "Asexué (cyborg artificiel créé par le Dr. Hedo)",
      birthYear: "An 783",
      deathYear: "Vivant (rejoint Capsule Corporation à la fin de Super Hero)",
      firstAppearance: {
        manga: "Manga Dragon Ball Super, Chapitre 91",
        anime: "Film Dragon Ball Super : Super Hero (2022)",
        guide: "DBS Super Hero Pamphlet",
      },
    },
    techniques: [
      {
        nameFr: "Gamma Blaster",
        nameJa: "ガンマブラスター",
        description: "Pistolet laser de précision manié avec un style de super-héros.",
      },
    ],
  },
};
