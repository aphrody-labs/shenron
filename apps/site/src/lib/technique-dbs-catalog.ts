// SPDX-License-Identifier: Apache-2.0
/**
 * Catalogue éditorial canonique des techniques de *Dragon Ball Super* (Animé,
 * Manga & Films supervisés par Akira Toriyama) absentes des guides historiques
 * publiés avant 2013 (Daizenshuu, Super Exciting Guide, Chōzenshū).
 *
 * Chaque entrée est sourcée directement sur les épisodes de l'animé DBS,
 * les chapitres du manga DBS et les films supervisés. Lorsqu'une fiche est
 * créée en base (`bot.db_techniques`) avec le même `slug`, la ligne PostgreSQL
 * prime automatiquement.
 */
import type { WikiSource } from "@/lib/shenron";

export interface DbsCanonicalTechniqueEntry {
  id: number;
  slug: string;
  aliases?: readonly string[];
  name: string;
  nameJa: string;
  nameRomaji: string;
  type: string;
  creatorName: string;
  practitionerNames: readonly string[];
  description: string;
  article: string;
  articleSources: readonly WikiSource[];
}

export const DBS_CANONICAL_TECHNIQUES: readonly DbsCanonicalTechniqueEntry[] = [
  {
    id: 90001,
    slug: "hakai",
    aliases: ["destruction"],
    name: "Hakai (Destruction)",
    nameJa: "破壊",
    nameRomaji: "Hakai",
    type: "Technique divine",
    creatorName: "Beerus",
    practitionerNames: ["Beerus", "Toppo", "Vegeta", "Son Goku", "Sidra"],
    description:
      "Technique suprême des Dieux de la Destruction réduisant instantanément la matière, l'énergie ou une âme au néant absolu, libérant une quantité colossale d'énergie lors de l'effacement.",
    article: `## Présentation

Le **Hakai** (破壊, littéralement « Destruction ») est la technique signature des Dieux de la Destruction dans *Dragon Ball Super*. Contrairement aux attaques de ki classiques qui détruisent par impact ou chaleur, le Hakai efface directement l'existence de sa cible — corps physique comme âme — en la convertissant en néant pur.

## Origine et principe divin

Selon l'enseignement de Beerus à Vegeta dans le manga *Dragon Ball Super* (chapitre 69), l'essence de la Destruction consiste à ramener une cible à zéro afin de libérer l'énergie latente de son annihilation. Cette maîtrise exige un esprit entièrement tourné vers la destruction, sans culpabilité ni hésitation.

## Apparitions majeures (Animé & Manga DBS)

- **Animé DBS, épisode 59** : Beerus intercepte l'assassinat de Gowasu et efface Zamasu du présent d'un seul mot — *« Hakai »* — paume tendue.
- **Manga DBS, chapitre 25** : Son Goku tente une version imparfaite du Hakai en Super Saiyan Blue maîtrisé contre Zamasu Fusionné, parvenant à désintégrer la moitié de son corps avant que Zamasu n'utilise Mai comme bouclier.
- **Animé DBS, épisodes 125–126** : Toppo, candidat Dieu de la Destruction de l'Univers 11, s'entoure d'une aura d'Énergie de la Destruction qui efface tout projectile avant que Vegeta ne la surpasse par sa *Final Explosion*.
- **Manga DBS, chapitres 69 à 76** : Beerus entraîne Vegeta au Hakai, qui l'intègre à sa doctrine *Ultra Ego* face à Granola puis Gas.

## Limites documentées

- **Immortalité absolue** : Whis précise dans l'animé (ép. 60) et Beerus confirme dans le manga (ch. 26) que le Hakai ne peut pas tuer un être rendu véritablement immortel par les Super Dragon Balls.
- **Écart de puissance** : Freezer (ép. 95) puis Vegeta (ép. 126) parviennent à contenir ou briser une sphère de Destruction lorsqu'ils dépassent ou égalent la puissance investie par son lanceur.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisode 59 (Beerus efface Zamasu)",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitre 25 (Hakai de Goku)",
      },
      {
        n: 3,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 125–126 (Toppo)",
      },
      {
        n: 4,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 69–76 (Entraînement de Vegeta)",
      },
    ],
  },
  {
    id: 90002,
    slug: "ultra-instinct-technique",
    aliases: ["migatte-no-gokui-technique", "ultra-instinct"],
    name: "Ultra Instinct (Technique divine)",
    nameJa: "身勝手の極意",
    nameRomaji: "Migatte no Gokui",
    type: "Technique divine",
    creatorName: "Whis",
    practitionerNames: ["Whis", "Son Goku", "Merus", "Grand Prêtre"],
    description:
      "Discipline martiale divine des Anges permettant au corps de réagir, d'esquiver et de contre-attaquer de manière autonome sans passer par la pensée consciente.",
    article: `## Présentation

L'**Ultra Instinct** (身勝手の極意, *Migatte no Gokui*) est avant tout une **technique et un état d'esprit martial** propres aux Anges, bien avant d'être la transformation aux cheveux argentés que Son Goku utilise comme levier. Whis l'introduit dès le début de *Dragon Ball Super* (épisode 18 / film *La Résurrection de 'F'*).

## Mécanique du corps autonome

Dans un combat ordinaire, l'information sensorielle doit voyager jusqu'au cerveau avant qu'un ordre moteur ne soit envoyé aux membres — un délai infinitésimal mais décisif à très haut niveau. L'Ultra Instinct supprime ce goulot d'étranglement : chaque partie du corps perçoit le danger et réagit par elle-même avec une précision optimale, tout en gardant un cœur parfaitement calme.

## Évolution dans l'animé et le manga DBS

- **Signe / Prémices (兆, *Kizashi*)** : atteint par Goku lors du Tournoi du Pouvoir (ép. 110, 116 ; manga ch. 39), où l'esquive est déjà instinctive mais l'attaque reste encore parasitée par la réflexion.
- **Maîtrise complète** : éveillée face à Jiren (ép. 129–130 ; manga ch. 41), unifiant défense et offensive réflexes.
- **Application en formes de base et Super Saiyan** : dans l'arc Granola (manga ch. 71–73), Whis enseigne à Goku à dissocier la technique Ultra Instinct de la transformation argentée afin de la pratiquer en permanence, puis Goku développe son propre *Vrai Ultra Instinct* (ch. 85) compatible avec ses émotions saiyennes.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 18, 110, 116, 129–130",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 39, 41, 64–66, 71–85",
      },
    ],
  },
  {
    id: 90003,
    slug: "ultra-ego",
    aliases: ["wagamama-no-gokui"],
    name: "Ultra Ego (Doctrine de la Destruction)",
    nameJa: "我儘の極意",
    nameRomaji: "Wagamama no Gokui",
    type: "Technique divine",
    creatorName: "Vegeta",
    practitionerNames: ["Vegeta", "Beerus"],
    description:
      "Technique et état divin forgé par Vegeta auprès de Beerus, opposé philosophique de l'Ultra Instinct : plus son esprit s'embrase pour le combat et encaisse de dégâts, plus sa puissance de Destruction croît.",
    article: `## Présentation

L'**Ultra Ego** (我儘の極意, *Wagamama no Gokui*, littéralement « Doctrine de l'Égoïsme / de la Volonté Propre ») est le fruit de l'entraînement de Vegeta à la technique de la Destruction auprès de Beerus. Vegeta baptise lui-même cette voie face à Granola dans le manga *Dragon Ball Super* (chapitre 74).

## Principe et fonctionnement

Là où l'Ultra Instinct exige la sérénité absolue et l'esquive sans pensée, l'Ultra Ego repose sur l'instinct de destruction pur et l'ardeur du combat. Chaque coup encaissé nourrit la flamme combative de Vegeta et accroît directement sa puissance et son aura destructrice, lui permettant de projeter des sphères et des ondes de *Hakai* en plein corps-à-corps.

## Forces et contreparties

- **Montée en puissance exponentielle** : Vegeta comble rapidement l'écart face à Granola (ch. 74–75) puis rivalise avec Gas (ch. 84–85).
- **Usure physique réelle** : la technique convertit la douleur et l'ardeur en puissance mais **ne guérit pas les blessures**. Si le corps atteint sa limite structurelle, Vegeta s'effondre avant de pouvoir exploiter son pic de force.`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 74–76 (Éveil face à Granola)",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 84–85 (Combat contre Gas)",
      },
    ],
  },
  {
    id: 90004,
    slug: "saut-temporel",
    aliases: ["tokitobashi", "time-skip"],
    name: "Saut Temporel (Tokitobashi)",
    nameJa: "時とばし",
    nameRomaji: "Tokitobashi",
    type: "Technique temporelle",
    creatorName: "Hit",
    practitionerNames: ["Hit"],
    description:
      "Technique signature de l'assassin Hit de l'Univers 6 lui permettant de sauter une fraction de seconde dans le temps (0,1 s à plus de 0,5 s) pour frapper ses adversaires avant qu'ils ne puissent percevoir le mouvement.",
    article: `## Présentation

Le **Saut Temporel** (時とばし, *Tokitobashi*) est la technique signature de Hit, le tueur à gages légendaire de l'Univers 6. Introduite lors du tournoi Univers 6 contre Univers 7 (animé DBS ép. 38–40 ; manga DBS ch. 12–13), elle neutralise Vegeta Super Saiyan Blue avant même qu'il ne comprenne la nature de l'attaque.

## Mécanique et évolution

- **Durée initiale** : 0,1 seconde, largement suffisante pour frapper les points vitaux d'un adversaire de niveau divin.
- **Progression en combat (Animé)** : face à Goku Super Saiyan Blue Kaïōken ×10 (ép. 39–40), Hit pousse son saut à 0,2 s, puis 0,5 s et au-delà, tout en développant le stockage du temps sauté pour créer une poche dimensionnelle parallèle (ép. 71–72).
- **Contre-mesure dans le manga** : Whis explique (ch. 13) que la durée et l'efficacité du *Tokitobashi* diminuent lorsque l'adversaire possède une puissance nettement supérieure à celle de Hit — ce que confirment Goku Blue puis Jiren (ép. 111 / ch. 35).`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 38–40, 71–72, 111",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 12–13, 35",
      },
    ],
  },
  {
    id: 90005,
    slug: "cage-temporelle",
    aliases: ["time-cage", "toki-no-rogoku"],
    name: "Cage Temporelle (Time Cage)",
    nameJa: "時の牢獄",
    nameRomaji: "Toki no Rōgoku",
    type: "Technique temporelle",
    creatorName: "Hit",
    practitionerNames: ["Hit"],
    description:
      "Technique ultime de confinement temporel utilisée par Hit lors du Tournoi du Pouvoir pour figer Jiren dans une boucle de temps suspendu continue.",
    article: `## Présentation

La **Cage Temporelle** (時の牢獄, *Toki no Rōgoku*) est l'atout ultime révélé par Hit face à Jiren lors du Tournoi du Pouvoir (animé *Dragon Ball Super*, épisode 111).

## Exécution et effet

Après avoir encaissé volontairement plusieurs assauts pour analyser le rythme de Jiren, Hit place une frappe directe sur son torse qui projette une onde temporelle continue autour de la cible. Tant que Hit maintient sa concentration, le temps de l'adversaire est suspendu, l'immobilisant totalement pour permettre aux alliés de l'Univers 6 de l'éjecter de l'arène.

## Limite face à Jiren

Vados et les dieux soulignent l'exploit, mais Jiren brise la Cage Temporelle par sa seule puissance brute : comme le commente Vados dans la transcription de l'épisode 111, *« la puissance de Jiren transcende le temps lui-même »*.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisode 111 (Hit vs Jiren)",
      },
    ],
  },
  {
    id: 90006,
    slug: "scission-forcee-de-l-esprit",
    aliases: ["forced-spirit-fission", "spirit-fission"],
    name: "Scission Forcée de l'Esprit",
    nameJa: "スピリットの強制分離",
    nameRomaji: "Supiritto no Kyōsei Bunri",
    type: "Technique spirituelle",
    creatorName: "Vegeta",
    practitionerNames: ["Vegeta", "Pybara"],
    description:
      "Art avancé du contrôle du Spirit enseigné sur Yardrat permettant à Vegeta de détacher de force toute énergie absorbée, fusionnée ou assimilée par un adversaire à chaque coup porté.",
    article: `## Présentation

La **Scission Forcée de l'Esprit** (スピリットの強制分離, *Supiritto no Kyōsei Bunri*) est une technique supérieure de contrôle du *Spirit* que Vegeta maîtrise sur la planète Yardrat sous la direction de l'Ancien Pybara (manga *Dragon Ball Super*, chapitres 60–61).

## Mécanique et portées tactiques

À chaque impact physique infligé à sa cible, Vegeta libère les énergies qui ne lui appartiennent pas à l'origine :
- **Contre Moro** (ch. 61) : il extrait l'énergie vitale volée aux planètes et aux victimes, rajeunissant et affaiblissant drastiquement le sorcier tout en restituant la vie aux Nameks défunts.
- **Contre les fusions et absorptions** : Vegeta et Piccolo confirment (ch. 61) que la technique peut défaire les fusions (Potalas ou Métamol) ainsi que les assimilations Nameks (comme Kami et Nail en Piccolo).
- **Usage inverse (Collecte)** : dans le chapitre 66, Vegeta inverse le procédé pour rassembler le ki de tous les alliés et l'envoyer à Son Goku contre Moro-Terre.

## Limite principale

La Scission exige d'infliger des **coups directs** : contre un adversaire trop rapide ou intouchable (comme Moro après avoir absorbé Seven-Three, ch. 62), la technique ne peut pas s'activer.`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 60–61 (Vegeta vs Moro)",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitre 66 (Inversion pour Goku)",
      },
    ],
  },
  {
    id: 90007,
    slug: "gamma-burst-flash",
    name: "Gamma Burst Flash",
    nameJa: "ガンマバーストフラッシュ",
    nameRomaji: "Ganma Bāsuto Furasshu",
    type: "Technique de Ki",
    creatorName: "Vegeta",
    practitionerNames: ["Vegeta"],
    description:
      "Vague d'énergie surconcentrée exclusive au manga Dragon Ball Super développée par Vegeta, projetant un torrent de ki blanc-doré d'une puissance supérieure au Final Flash.",
    article: `## Présentation

Le **Gamma Burst Flash** (ガンマバーストフラッシュ) est l'une des techniques de ki les plus puissantes créées par Vegeta dans le manga *Dragon Ball Super*.

## Exécution et apparitions

Vegeta joint ses deux mains côte à côte paumes vers l'avant (dans une posture plus compacte que le *Final Flash*) pour compresser une quantité extrême de ki divin avant de la relâcher en un torrent massif.
- **Chapitre 24 (Arc Trunks du Futur)** : Vegeta l'emploie en Super Saiyan Blue contre les clones de Zamasu Fusionné, les pulvérisant instantanément malgré l'épuisement qu'elle entraîne.
- **Chapitre 40 (Tournoi du Pouvoir)** : Vegeta la relâche à nouveau face à Jiren dans un assaut combiné.`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitre 24 (Arc Zamasu)",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitre 40 (Tournoi du Pouvoir)",
      },
    ],
  },
  {
    id: 90008,
    slug: "final-kamehameha",
    name: "Final Kamehameha",
    nameJa: "ファイナルかめはめ波",
    nameRomaji: "Fainaru Kamehameha",
    type: "Technique de Ki",
    creatorName: "Vegetto",
    practitionerNames: ["Vegetto"],
    description:
      "Fusion des attaques signatures de Vegeta (Final Flash) et Son Goku (Kamehameha) exécutée par Vegetto Super Saiyan Blue contre Zamasu Fusionné.",
    article: `## Présentation

Le **Final Kamehameha** (ファイナルかめはめ波) combine la concentration énergétique du *Final Flash* de Vegeta et la projection concentrée du *Kamehameha* de Son Goku. D'abord apparue dans les jeux vidéo, la technique devient pleinement canonique dans *Dragon Ball Super* lors du combat de Vegetto Super Saiyan Blue contre Zamasu Fusionné.

## Exécution et contrepartie

Vegetto ouvre grand les bras comme pour un *Final Flash*, rassemble la sphère dorée et bleue au creux de ses poignets joints comme pour un *Kamehameha*, puis projette un faisceau spiralé titanesque (animé DBS ép. 66 ; manga DBS ch. 23). La dépense de ki divin est telle qu'elle accélère brutalement la fin de la fusion Potalas des mortels, séparant Goku et Vegeta bien avant l'heure prévue.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisode 66 (Vegetto Blue vs Zamasu)",
      },
      { n: 2, kind: "manga", url: "/wiki/manga", label: "Manga Dragon Ball Super — Chapitre 23" },
    ],
  },
  {
    id: 90009,
    slug: "god-bind",
    aliases: ["lien-divin"],
    name: "God Bind (Lien Divin)",
    nameJa: "ゴッドバインド",
    nameRomaji: "Goddo Baindo",
    type: "Technique divine",
    creatorName: "Son Goku",
    practitionerNames: ["Son Goku"],
    description:
      "Technique d'immobilisation au ki divin utilisée par Son Goku Super Saiyan God dans Dragon Ball Super: Broly pour paralyser son adversaire à distance.",
    article: `## Présentation

Le **God Bind** (ゴッドバインド, « Lien Divin ») est une technique télékinétique de ki divin inaugurée par Son Goku en Super Saiyan God dans le film supervisé *Dragon Ball Super: Broly* (2018).

## Exécution et effet

Goku entoure ses mains d'un halo rouge-orangé ardent puis projette une cage d'énergie invisible qui enserre et paralyse Broly en plein élan, permettant à Goku de lui parler calmement. Toutefois, lorsque la rage de Broly décuple sa puissance, il finit par briser l'emprise et même la retourner temporairement contre Goku.`,
    articleSources: [
      {
        n: 1,
        kind: "movie",
        url: "/wiki/movies",
        label: "Film supervisé — Dragon Ball Super: Broly (2018)",
      },
    ],
  },
  {
    id: 90010,
    slug: "lame-de-ki-divine",
    aliases: ["kamiretsuzan", "azure-dragon-sword"],
    name: "Lame de Ki Divine (Kamiretsuzan)",
    nameJa: "神裂斬",
    nameRomaji: "Kamiretsuzan",
    type: "Technique divine",
    creatorName: "Goku Black",
    practitionerNames: ["Goku Black", "Zamasu", "Zamasu Fusionné"],
    description:
      "Lame d'énergie tranchante matérialisée autour de la main par Zamasu et Goku Black, déclinée en lasso d'aiguilles explosives (Divine Lasso) et en épée longue en Super Saiyan Rosé.",
    article: `## Présentation

La **Lame de Ki Divine** (神裂斬, *Kamiretsuzan*) est la technique de combat rapproché emblématique de Zamasu et de Goku Black. En concentrant leur ki divin autour de leur avant-bras, ils forment une lame violette ou rose vif capable de transpercer la garde d'un Super Saiyan Blue.

## Variantes dans l'animé et le manga DBS

- **Lame simple** : employée par Zamasu (ép. 53) et Goku Black Super Saiyan Rosé (ép. 56, ch. 19) pour transpercer Vegeta.
- **Lasso Divin (Divine Lasso)** : Goku Black projette une salve d'aiguilles de ki rose qui se plantent dans le corps de l'adversaire avant d'exploser simultanément (ép. 56, 61).`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 53, 56, 61",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 19–22",
      },
    ],
  },
  {
    id: 90011,
    slug: "faux-de-ki-rose",
    aliases: ["faux-du-chagrin", "sickle-of-sorrow"],
    name: "Faux de Ki Rosé (Faux du Chagrin)",
    nameJa: "神裂斬・鎌",
    nameRomaji: "Kamiretsuzan · Kama",
    type: "Technique divine",
    creatorName: "Goku Black",
    practitionerNames: ["Goku Black"],
    description:
      "Évolution de la Lame de Ki Divine en une gigantesque faux d'énergie rose capable de déchirer l'espace-temps et de générer une armée de clones de ki.",
    article: `## Présentation

Dans l'épisode 63 de l'animé *Dragon Ball Super*, Goku Black canalise sa colère en Super Saiyan Rosé pour transformer sa lame de ki en une **faux gigantesque** d'énergie rose incandescente.

## Faille dimensionnelle et clones

D'un seul coup de faux dans le vide, Goku Black fend littéralement le tissu de l'espace-temps, ouvrant une déchirure pourpre dans le ciel d'où émergent des clones de lui-même qui se reforment en fumée rose dès qu'ils sont frappés, submergeant Goku et Vegeta jusqu'à la fusion de Black et Zamasu.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 63–64 (Faille dimensionnelle)",
      },
    ],
  },
  {
    id: 90012,
    slug: "epee-de-l-espoir",
    aliases: ["genkidama-sword", "kibo-no-tsurugi"],
    name: "Épée de l'Espoir",
    nameJa: "希望の剣",
    nameRomaji: "Kibō no Tsurugi",
    type: "Technique spirituelle",
    creatorName: "Trunks du Futur",
    practitionerNames: ["Trunks du Futur"],
    description:
      "Lame d'énergie gigantesque forgée inconsciemment par Trunks du Futur à la manière d'un Genkidama, concentrant le ki de tous les survivants de la Terre, de Goku et de Vegeta autour de son épée brisée.",
    article: `## Présentation

L'**Épée de l'Espoir** (希望の剣, *Kibō no Tsurugi*) apparaît au climax de l'arc Trunks du Futur dans l'animé *Dragon Ball Super* (épisode 66).

## Mécanique

Alors que son épée physique est brisée face à Zamasu Fusionné, Trunks rassemble inconsciemment l'énergie vitale de tous les survivants de la Terre, de la faune restante, ainsi que le ki résiduel de Goku et Vegeta. Une sphère lumineuse semblable à un *Genkidama* se forme au-dessus de lui avant de s'absorber directement dans la garde de son épée, formant une lame de lumière colossale capable de trancher en deux le corps corrompu de Zamasu Fusionné.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisode 66 (Climax de l'arc Zamasu)",
      },
    ],
  },
  {
    id: 90013,
    slug: "foudre-d-absolution",
    aliases: ["lightning-of-absolution", "zettai-no-ikazuchi"],
    name: "Foudre d'Absolution",
    nameJa: "絶対の雷",
    nameRomaji: "Zettai no Ikazuchi",
    type: "Technique divine",
    creatorName: "Zamasu Fusionné",
    practitionerNames: ["Zamasu Fusionné"],
    description:
      "Décharge d'éclairs divins projetée depuis le Halo de Lumière blanche dans le dos de Zamasu Fusionné, foudroyant le champ de bataille et réduisant ses cibles en cendres.",
    article: `## Présentation

La **Foudre d'Absolution** (絶対の雷, *Zettai no Ikazuchi*) est l'une des attaques divines majeures de Zamasu Fusionné dans l'animé *Dragon Ball Super* (épisode 65).

## Exécution

Zamasu Fusionné invoque le pouvoir de son Halo de Lumière (*Mur de Lumière*) qui tourne derrière son dos pour libérer un torrent d'éclairs violets et blancs s'abattant en pluie sur ses ennemis. L'attaque est suffisamment puissante pour percer la garde combinée de Goku et Vegeta avant d'être finalement repoussée par un *Kamehameha* à pleine puissance qui brise le halo.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisode 65 (Zamasu Fusionné)",
      },
    ],
  },
  {
    id: 90014,
    slug: "colere-divine",
    aliases: ["holy-wrath", "seinaru-gekirin"],
    name: "Colère Divine (Holy Wrath)",
    nameJa: "聖なる逆鱗",
    nameRomaji: "Seinaru Gekirin",
    type: "Technique divine",
    creatorName: "Zamasu Fusionné",
    practitionerNames: ["Zamasu Fusionné"],
    description:
      "Sphère incandescente d'énergie divine orangée et solaire formée d'une seule main par Zamasu Fusionné et lancée pour annihiler la Terre et ses défenseurs.",
    article: `## Présentation

La **Colère Divine** (聖なる逆鱗, *Seinaru Gekirin*) est l'attaque sphérique destructrice de Zamasu Fusionné (animé *Dragon Ball Super*, épisodes 65–66).

## Déroulement

Zamasu lève un doigt puis la paume pour condenser une immense boule de feu divin semblable à un soleil miniature. Dans l'épisode 65, Vegeta et Trunks du Futur doivent combiner leur *Canon Garric Père-Fils* pour la repousser, puis Zamasu en produit une version encore plus colossale face à Vegetto Super Saiyan Blue dans l'épisode 66.`,
    articleSources: [
      { n: 1, kind: "anime", url: "/wiki/episodes", label: "Dragon Ball Super — Épisodes 65–66" },
    ],
  },
  {
    id: 90015,
    slug: "rembobinage-temporel",
    aliases: ["temporal-do-over", "jikan-modoshi"],
    name: "Rembobinage Temporel",
    nameJa: "時間戻し",
    nameRomaji: "Jikan Modoshi",
    type: "Technique temporelle",
    creatorName: "Whis",
    practitionerNames: ["Whis"],
    description:
      "Capacité angélique de Whis lui permettant de remonter le cours du temps jusqu'à trois minutes en arrière dans son univers afin d'annuler une catastrophe.",
    article: `## Présentation

Le **Rembobinage Temporel** (時間戻し, *Jikan Modoshi*) est une capacité réservée aux Anges guides, utilisée par Whis à deux reprises décisives dans *Dragon Ball Super*.

## Règles et utilisations canoniques

- **Limite de 3 minutes** : Whis ne peut revenir qu'au maximum trois minutes en arrière, et il précise qu'il ne peut pas enchaîner deux rembobinages rapprochés.
- **La Résurrection de 'F' / Animé DBS ép. 27** : après que Freezer détruit la Terre en dernier recours, Whis remonte le temps de trois minutes afin que Son Goku puisse achever Freezer avant son geste fatal.
- **Arc Trunks du Futur (Animé DBS ép. 59)** : Whis rembobine le temps juste après que Zamasu tue Gowasu afin de fournir à Beerus la preuve irréfutable du crime et sauver le Kaiōshin de l'Univers 10.`,
    articleSources: [
      {
        n: 1,
        kind: "movie",
        url: "/wiki/movies",
        label: "Film supervisé — Dragon Ball Z : La Résurrection de 'F' (2015)",
      },
      { n: 2, kind: "anime", url: "/wiki/episodes", label: "Dragon Ball Super — Épisodes 27 & 59" },
    ],
  },
  {
    id: 90016,
    slug: "absorption-planetaire-moro",
    aliases: ["planet-energy-absorption", "magie-de-moro"],
    name: "Absorption d'Énergie Planétaire (Magie de Moro)",
    nameJa: "星のエネルギー吸収",
    nameRomaji: "Hoshi no Enerugī Kyūshū",
    type: "Magie & Absorption",
    creatorName: "Moro",
    practitionerNames: ["Moro"],
    description:
      "Sortilège ancien du sorcier Moro aspirant passivement et activement le ki de ses adversaires ainsi que l'énergie vitale de planètes entières pour rajeunir et accroître sa puissance.",
    article: `## Présentation

L'**Absorption d'Énergie Planétaire** est le cœur de la magie millénaire de Moro, antagoniste principal de l'arc *Prisonnier de la Patrouille Galactique* dans le manga *Dragon Ball Super* (chapitres 45 à 63).

## Mécanique

Contrairement aux absorptions technologiques (C-19/C-20) qui nécessitent un contact physique, la magie de Moro draine **à distance et en continu** le ki des êtres vivants et de la planète sur laquelle il se trouve, les condamnant à l'épuisement (empêchant même Goku et Vegeta de se transformer en Super Saiyan sur Nouvelle Namek, ch. 45–46). Moro condense ensuite cette énergie planétaire en sphère qu'il ingère directement pour restaurer sa jeunesse et démultiplier sa force.

## Contre-mesure

Seule la **Scission Forcée de l'Esprit** maîtrisée par Vegeta sur Yardrat (ch. 60–61) permet de lui arracher l'énergie volée et de la restituer aux planètes victimes.`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 45–47, 50, 58, 61",
      },
    ],
  },
  {
    id: 90017,
    slug: "copie-de-capacites-seven-three",
    aliases: ["copy-ability", "seven-three-copy"],
    name: "Copie de Capacités (Seven-Three)",
    nameJa: "能力コピー",
    nameRomaji: "Nōryoku Kopī",
    type: "Magie & Absorption",
    creatorName: "OG73-i (Seven-Three)",
    practitionerNames: ["OG73-i (Seven-Three)", "Moro"],
    description:
      "Capacité biomécanique de l'androïde OG73-i lui permettant de copier intégralement les techniques et la puissance d'une cible pendant 30 minutes en saisissant sa nuque.",
    article: `## Présentation

La **Copie de Capacités** est la fonction centrale d'OG73-i (surnommé *Seven-Three*) dans l'arc Moro du manga *Dragon Ball Super* (chapitres 53–54 et 62–63).

## Règles de fonctionnement

- **Déclencheur** : saisir l'arrière du cou (la nuque) de la cible.
- **Durée et emplacements** : jusqu'à **trois ensembles de capacités** stockés simultanément, chacun actif pendant **30 minutes** (avec un seul ensemble utilisable à la fois). Seven-Three copie ainsi le *Makankōsappō* et la régénération de Piccolo, puis la magie de Moro.
- **Usage par Moro** : après avoir dévoré Seven-Three (ch. 62), Moro hérite de cette faculté sans limite de temps sur sa propre sauvegarde, puis copie même les pouvoirs d'Ange de Merus (ch. 65) — ce qui finit par faire imploser son corps incapable de supporter un tel pouvoir.`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 53–54, 62–65",
      },
    ],
  },
  {
    id: 90018,
    slug: "avatar-de-ki-geant",
    aliases: ["giant-ki-avatar", "susanoo-goku"],
    name: "Avatar de Ki Géant (Ultra Instinct)",
    nameJa: "巨大気アバター",
    nameRomaji: "Kyodai Ki Abatā",
    type: "Technique divine",
    creatorName: "Son Goku",
    practitionerNames: ["Son Goku"],
    description:
      "Projection colossale d'un avatar de ki divin à l'image de Son Goku, déployée en Ultra Instinct pour immobiliser Moro fusionné à la Terre puis projeter Gas hors de la planète Cereal.",
    article: `## Présentation

L'**Avatar de Ki Géant** est une manifestation spectaculaire du contrôle du ki divin développée par Son Goku en Ultra Instinct dans le manga *Dragon Ball Super* (chapitres 66 et 86).

## Apparitions majeures

- **Chapitre 66 (Arc Moro)** : alors que Moro fusionne avec la planète Terre, Goku matérialise un géant de ki translucide à son effigie pour soulever et immobiliser le corps titanesque de Moro, ouvrant la brèche qui lui permet de détruire le cristal frontal du sorcier.
- **Chapitre 86 (Arc Granola)** : Goku réinvoque l'Avatar de Ki Géant face à Gas, saisissant le guerrier Heeter pour le projeter jusque dans l'espace.`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitre 66 (Goku vs Moro-Terre)",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitre 86 (Goku vs Gas)",
      },
    ],
  },
  {
    id: 90019,
    slug: "impact-de-puissance",
    aliases: ["power-impact"],
    name: "Impact de Puissance (Power Impact)",
    nameJa: "パワーインパクト",
    nameRomaji: "Pawā Inpakuto",
    type: "Technique de Ki",
    creatorName: "Jiren",
    practitionerNames: ["Jiren"],
    description:
      "Sphère de ki incandescent rouge-orangé concentrée par Jiren qui explose en une déflagration colossale au moment précis où il referme le poing.",
    article: `## Présentation

L'**Impact de Puissance** (パワーインパクト, *Power Impact*) est la technique de ki signature de Jiren le Gris, le guerrier le plus puissant de l'Univers 11, déployée durant le Tournoi du Pouvoir.

## Exécution et effet

Jiren rassemble un orbe de feu écarlate dense et compact, puis le projette d'un geste sec vers sa cible (ép. 109–110, 129–130 ; manga ch. 35, 41). À l'impact, la sphère entraîne l'adversaire sur une courte distance avant que Jiren ne déclenche une détonation titanesque d'une simple fermeture de poing — suffisant pour neutraliser Kale Berserker en un seul tir (ép. 100) ou repousser des combattants de niveau divin.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 100, 109–110, 129–130",
      },
      {
        n: 2,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 35, 41",
      },
    ],
  },
  {
    id: 90020,
    slug: "frappe-oculaire-invisible",
    aliases: ["invisible-eye-blast", "jiren-glare"],
    name: "Frappe Oculaire Invisible",
    nameJa: "不可視の眼撃",
    nameRomaji: "Fukashi no Gangeki",
    type: "Technique de Ki",
    creatorName: "Jiren",
    practitionerNames: ["Jiren"],
    description:
      "Onde de choc invisible déclenchée par le simple regard de Jiren, capable de repousser le Genkidama de l'Univers 7 et de parer des attaques simultanées sans bouger un muscle.",
    article: `## Présentation

La **Frappe Oculaire Invisible** est la démonstration la plus saisissante de la supériorité brute de Jiren dans le Tournoi du Pouvoir (animé *Dragon Ball Super*, épisodes 109–110).

## Effet observé

D'un simple éclair dans ses yeux — sans même lever les bras — Jiren projette une vague de pression cinétique invisible qui :
- repousse le *Genkidama* de Son Goku alimenté par l'équipe de l'Univers 7 (ép. 109–110) ;
- stoppe net les assauts de Goku Super Saiyan Blue et de Hit (ép. 111) ;
- inflige des rafales d'impacts invisibles à distance sans aucun temps de préparation.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 109–111 (Tournoi du Pouvoir)",
      },
    ],
  },
  {
    id: 90021,
    slug: "vitesse-de-la-lumiere-dyspo",
    aliases: ["super-maximum-light-speed-mode", "cho-saikosoku-mode"],
    name: "Mode Vitesse Lumière Ultime",
    nameJa: "超最高速モード",
    nameRomaji: "Chō Saikōsoku Mōdo",
    type: "Technique de Ki",
    creatorName: "Dyspo",
    practitionerNames: ["Dyspo"],
    description:
      "Technique d'accélération extrême de Dyspo des Pride Troopers lui permettant de dépasser la vitesse de la lumière et du son au point d'échapper au Saut Temporel de Hit et au suivi visuel des dieux.",
    article: `## Présentation

Le **Mode Vitesse Lumière Ultime** (超最高速モード, *Super Maximum Light Speed Mode*) est l'atout suprême de Dyspo de l'Univers 11 lors du Tournoi du Pouvoir (animé *Dragon Ball Super*, épisode 124).

## Mécanique et contre-mesure

Déjà capable d'entendre les contractions musculaires de Hit pour contrer son *Saut Temporel* (ép. 104), Dyspo s'entoure d'une aura violette flamboyante qui multiplie sa vitesse au-delà même de ce que le GodPad de Zeno peut suivre au ralenti. Son principal défaut réside dans sa trajectoire essentiellement linéaire : Freezer et Son Gohan l'enferment dans une cage de rayons laser (*Cage de Lumière*, ép. 124) qui supprime son espace d'accélération et permet son élimination.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisodes 104 & 124 (Tournoi du Pouvoir)",
      },
    ],
  },
  {
    id: 90022,
    slug: "rayon-gigantesque-kefla",
    aliases: ["gigantic-burst", "kefla-ray"],
    name: "Rayon Gigantesque (Gigantic Burst)",
    nameJa: "ギガンティックバースト",
    nameRomaji: "Gigantikku Bāsuto",
    type: "Technique de Ki",
    creatorName: "Kefla",
    practitionerNames: ["Kefla"],
    description:
      "Tempête de faisceaux laser rouge et vert déclenchée par Kefla Super Saiyan 2 lors du Tournoi du Pouvoir, suivie d'un tir massif capable d'annihiler une zone entière de l'arène.",
    article: `## Présentation

Le **Rayon Gigantesque** (ギガンティックバースト, *Gigantic Burst*) est l'attaque de dernier recours de Kefla Super Saiyan 2 face à Son Goku Ultra Instinct Signe dans l'épisode 116 de l'animé *Dragon Ball Super*.

## Déroulement

Submergée par l'esquive réflexe de Goku, Kefla sature l'espace autour d'elle d'un filet tourbillonnant de rayons d'énergie rouge et émeraude avant de concentrer toute sa puissance en un tir frontal dévastateur. Goku parvient alors à glisser sur le faisceau lui-même grâce à son *Kamehameha* chargé, le franchissant en un saut acrobatique pour éliminer Kefla à bout portant.`,
    articleSources: [
      {
        n: 1,
        kind: "anime",
        url: "/wiki/episodes",
        label: "Dragon Ball Super — Épisode 116 (Goku UI Signe vs Kefla)",
      },
    ],
  },
  {
    id: 90023,
    slug: "sniping-des-points-vitaux",
    aliases: ["vital-point-sniping", "cereal-eye-sniping"],
    name: "Tir Précis sur Points Vitaux (Œil Céréalien)",
    nameJa: "急所狙撃",
    nameRomaji: "Kyūsho Sogeki",
    type: "Technique de Ki",
    creatorName: "Granola",
    practitionerNames: ["Granola"],
    description:
      "Technique de tir chirurgical propre au peuple Céréalien : grâce à son œil droit évolué, Granola lit le flux sanguin et les points vitaux adverses pour tirer des rayons fins neutralisant instantanément un guerrier de niveau divin.",
    article: `## Présentation

Le **Tir Précis sur Points Vitaux** exploite l'acuité optique exceptionnelle du peuple Céréalien, poussée à son paroxysme par Granola dans le manga *Dragon Ball Super* (chapitres 72 à 76).

## Mécanique

L'œil droit évolué de Granola lui permet d'observer la circulation sanguine, les contractions musculaires et la moindre faille de la garde ennemie, même à très grande distance. En concentrant un rayon de ki ultrafin du bout des doigts, il frappe exactement les points vitaux — mettant hors combat Son Goku Ultra Instinct dès qu'une infime baisse de précision apparaît dans sa garde (ch. 73).`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 72–76 (Arc Granola)",
      },
    ],
  },
  {
    id: 90024,
    slug: "creation-d-armes-de-ki-gas",
    aliases: ["ki-weapon-creation", "gas-weapons"],
    name: "Matérialisation d'Armes de Ki",
    nameJa: "気の武器具現化",
    nameRomaji: "Ki no Buki Gugenga",
    type: "Technique de Ki",
    creatorName: "Gas",
    practitionerNames: ["Gas"],
    description:
      "Art martial signature de Gas des Heeters consistant à solidifier son ki en un arsenal complet d'armes blanches et contondantes (lances, boucliers, fléau, chaînes, marteau) modulables en plein combat.",
    article: `## Présentation

La **Matérialisation d'Armes de Ki** est la spécialité martiale de Gas, le guerrier des Heeters, dans le manga *Dragon Ball Super* (chapitres 78 à 86).

## Arsenal et polyvalence

Bien avant même le vœu des Dragon Balls de Cereal, Gas excelle dans la création instantanée d'armes de ki solide :
- **Défense** : boucliers de ki capables de dévier des rafales d'énergie à bout portant.
- **Contrôle et entrave** : chaînes et carcans d'énergie pour immobiliser Granola, Goku ou Vegeta.
- **Offensive** : lances de jet, épées doubles, fléau d'armes et marteau géant, utilisés à des vitesses supersoniques jusque dans ses combats face à l'Ultra Instinct et à l'Ultra Ego.`,
    articleSources: [
      {
        n: 1,
        kind: "manga",
        url: "/wiki/manga",
        label: "Manga Dragon Ball Super — Chapitres 78–86 (Arc Granola / Heeters)",
      },
    ],
  },
];

const BY_SLUG = new Map<string, DbsCanonicalTechniqueEntry>();
for (const entry of DBS_CANONICAL_TECHNIQUES) {
  BY_SLUG.set(entry.slug, entry);
  for (const alias of entry.aliases ?? []) {
    BY_SLUG.set(alias, entry);
  }
}

export function findDbsCanonicalTechnique(slug: string): DbsCanonicalTechniqueEntry | null {
  return BY_SLUG.get(slug) ?? null;
}
