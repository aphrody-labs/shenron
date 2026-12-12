// SPDX-License-Identifier: Apache-2.0
/**
 * Curated dossiers for *Dragon Ball Super* (manga & anime) and iconic movie
 * techniques (e.g. Gogeta's Soul Punisher / Stardust Breaker, Beerus's Hakai,
 * Hit's Time-Skip, Vegeta's Forced Spirit Fission & Gamma Burst Flash,
 * Ultra Instinct, God Bind, Final Kamehameha, Supernova, Death Beam, etc.).
 *
 * Pure & client-safe: merged into `TECHNIQUE_DOSSIER_PROFILES` in
 * `technique-citations.ts` with zero-duplicate invariants verified by tests.
 */
import type { TechniqueDossierProfile } from "./technique-citations";

export const DBS_AND_MOVIE_TECHNIQUE_PROFILES: readonly TechniqueDossierProfile[] = [
  // ======================== FILM TECHNIQUES ========================
  {
    slugs: ["soul-punisher", "stardust-breaker", "brise-etoiles"],
    jaHeadwords: ["ソウルパニッシャー", "スターダストブレイカー"],
    searchTerms: ["ソウルパニッシャー", "スターダストブレイカー", "Soul Punisher", "Stardust Breaker"],
    school: "Fusion Métamol (Gogeta — Film DBZ n° 12 & DBS: Broly)",
    segClassification: "Technique de ki prismatique ☆ (Films & Supervisé)",
    segCategory: "ki-basic",
    mechanics:
      "Attaque finale emblématique de Gogeta apparue dans *DBZ Film 12 : Fusions* (où elle n'est pas nommée à l'écran, puis baptisée *Soul Punisher* / *Stardust Breaker* dans les jeux officiels et reprise dans le film supervisé *Dragon Ball Super: Broly*). Gogeta condense dans sa paume une sphère de ki arc-en-ciel qui explose de l'intérieur : contre Janemba, elle pulvérise le mal pur en rendant son corps au jeune ogre Psyché.",
    execution:
      "Gogeta lève une main paume ouverte pour matérialiser l'orbe prismatique scintillant, la compresse d'un geste vif puis la projette droit sur sa cible, déclenchant une implosion de particules lumineuses.",
    strengthsAndLimits:
      "Détruit instantanément Janemba dans *Fusions* (confirmé par *Daizenshuu 6* p. 34). Dans *Dragon Ball Super: Broly*, Gogeta Super Saiyan Blue la lance contre Broly, qui survit à l'impact — démontrant que l'attaque inflige des dégâts massifs mais n'efface pas automatiquement un adversaire au cœur non maléfique.",
    citations: [
      {
        key: "soulpunisher-d6-34",
        title: "Victoire instantanée de Gogeta sur Janemba — Daizenshuu 6",
        tier: "databook",
        animeOnly: true,
        quoteJa:
          "◆フュージョン：悟空とベジータがあの世でフュージョンして誕生したゴジータ。ジャネンバを瞬く間に撃破。",
        romaji:
          "Fyūjon: Gokū to Bejīta ga ano yo de fyūjon shite tanjō shita Gojīta. Janenba o matataku ma ni gekiha.",
        translationFr:
          "« Fusion : Gogeta, né de la fusion entre Son Goku et Vegeta dans l'au-delà, terrasse Janemba en un instant. » (La technique finale n'est pas nommée dans le film ; ses noms *Soul Punisher* / *Stardust Breaker* proviennent des encyclopédies de jeux officiels.)",
        sourceLabel: "Daizenshuu 6 — Movies & TV Specials, p. 34 & p. 138",
        sourceHref: "/wiki/databooks/12#planche-34",
      },
      {
        key: "soulpunisher-movie12",
        title: "Sentence de Gogeta avant l'attaque finale ☆",
        tier: "anime",
        animeOnly: true,
        speaker: "Gogeta — Film DBZ n° 12 (Fusions / Fukkatsu no Fusion!!)",
        quoteJa: "オレは悟空でもベジータでもない… オレは貴様を倒す者だ！",
        romaji: "Ore wa Gokū demo Bejīta demo nai… Ore wa kisama o taosu mono da!",
        translationFr:
          "« Je ne suis ni Goku ni Vegeta… Je suis celui qui va te vaincre ! » — Réplique prononcée juste avant de purifier Janemba avec la sphère multicolore.",
        sourceLabel: "Transcription Film ☆ — DBZ Film 12 (Fusions)",
        sourceHref: "/wiki/movies",
      },
      {
        key: "soulpunisher-dbs-broly",
        title: "Réapparition canon supervisé dans Dragon Ball Super: Broly",
        tier: "supervised",
        speaker: "Gogeta Super Saiyan Blue — Film Dragon Ball Super: Broly (2018)",
        quoteJa: "これで決めるぜ！！",
        romaji: "Kore de kimeru ze!!",
        translationFr:
          "Dans *Dragon Ball Super: Broly* (scénario d'Akira Toriyama), Gogeta Blue réutilise la sphère irisée contre Broly en pleine fureur, provoquant une déflagration multicolore spectaculaire.",
        sourceLabel: "Film supervisé — Dragon Ball Super: Broly (2018)",
        sourceHref: "/wiki/movies",
      },
    ],
  },
  {
    slugs: ["rayon-mortel", "death-beam"],
    ids: [215],
    jaHeadwords: ["デスビーム"],
    searchTerms: ["デスビーム", "Rayon mortel", "Death Beam", "Rayon de la mort"],
    school: "Lignée Impériale de Freezer (Clan Cold)",
    segClassification: "Technique de ki — Type concentré (気功技 5 集中型)",
    segCategory: "ki-focused",
    mechanics:
      "Attaque signature de Freezer (utilisée aussi par Cooler et Cell). En pointant son index, Freezer projette un rayon de ki extrêmement fin à une vitesse fulgurante, conçu pour transpercer instantanément le cœur ou les organes vitaux de sa victime.",
    execution:
      "Un simple geste de l'index tendu sans incantation ni temps de charge ; Freezer peut également l'enchaîner en rafale (*Crazy Finger Beam*).",
    strengthsAndLimits:
      "Sa vitesse stupéfie même Vegeta sur Namek (qui n'en voit même pas la trajectoire lorsque Freezer transperce Dende et Piccolo). Son Goku revenu de sa cuve de régénération parvient toutefois à les dévier à main nue.",
    citations: [
      {
        key: "deathbeam-d7-120",
        title: "Répertoire officiel de Freezer — Daizenshuu 7",
        tier: "databook",
        quoteJa: "【フリーザ】指先からの気功波／連続〜／デスビーム。",
        romaji: "Furīza: Yubisaki kara no kikōha / Renzoku / Desu Bīmu.",
        translationFr:
          "Répertoriée dans *Daizenshuu 7* parmi les tirs de ki du bout des doigts propres à Freezer (baptisée *Death Beam* dans les guides ultérieurs et jeux officiels).",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 120 · Manga Tome 26, chap. 304",
        sourceHref: "/wiki/databooks/4#planche-120",
      },
      {
        key: "deathbeam-anime-dbz84",
        title: "Exécution de Dende et de Vegeta sur Namek",
        tier: "anime",
        speaker: "Freezer — Dragon Ball Z, épisode 84 / DB Kai, ép. 41",
        quoteJa: "ほら、見えましたか？今の閃光が… これがわたしの本気のスピードです。",
        romaji: "Hora, miemashita ka? Ima no senkō ga… Kore ga watashi no honki no supīdo desu.",
        translationFr:
          "« Alors, l'avez-vous vu ? Cet éclair à l'instant… Voici ma véritable vitesse. » — Freezer démontre la rapidité foudroyante de son rayon du bout du doigt.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 84 · Manga Tome 26, chap. 304",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["supernova"],
    jaHeadwords: ["スーパーノヴァ"],
    searchTerms: ["スーパーノヴァ", "Supernova"],
    school: "Lignée Impériale de Freezer & Cooler",
    segClassification: "Technique de ki sphérique destructrice de planète (気功)",
    segCategory: "ki-basic",
    mechanics:
      "Sphère d'énergie gigantesque semblable à une étoile incandescente formée au bout d'un seul doigt par Freezer (pour détruire la planète Vegeta dans le TV Special *Bardock* et le manga *Dragon Ball Minus* / *DBS: Broly*) et par Cooler dans le film *La Revanche de Cooler*.",
    execution:
      "L'utilisateur lève l'index pour générer une étincelle de ki qui enfle jusqu'à atteindre la taille d'un petit soleil, puis l'abat vers la planète ciblée.",
    strengthsAndLimits:
      "Capable d'anéantir une planète entière et toute une civilisation en un seul tir. Dans le film n° 5, Son Goku Super Saiyan parvient toutefois à repousser la Supernova de Cooler jusqu'au Soleil grâce à un Kamehameha à pleine puissance.",
    citations: [
      {
        key: "supernova-d6-cool",
        title: "Destruction planétaire — Daizenshuu 6 & TV Special Bardock",
        tier: "databook",
        animeOnly: true,
        quoteJa:
          "フリーザは指先ひとつで巨大なエネルギー球を生み出し、惑星ベジータをサイヤ人ごと木っ端微塵に破壊した。",
        romaji:
          "Furīza wa yubisaki hitotsu de kyodai na enerugī-dama o umidashi, Wakusei Bejīta o Saiya-jin-goto koppamijin ni hakai shita.",
        translationFr:
          "« D'un seul doigt, Freezer engendre une gigantesque sphère d'énergie et pulvérise la planète Vegeta avec les Saiyans. » (Reprise par Cooler sous le nom de *Supernova* dans le film n° 5.)",
        sourceLabel: "Daizenshuu 6 — Movies & TV Specials · DBZ TV Special Bardock",
        sourceHref: "/wiki/databooks/12",
      },
      {
        key: "supernova-anime-bardock",
        title: "Destruction de la planète Vegeta par Freezer",
        tier: "anime",
        speaker: "Freezer — TV Special Bardock / DBS: Broly",
        quoteJa: "ほっほっほ… きれいな花火ですよ！ご覧なさい、ザーボンさん、ドドリアさん！",
        romaji: "Hohhohho… Kirei na hanabi desu yo! Goran nasai, Zābon-san, Dodoria-san!",
        translationFr:
          "« Hohoho… Quel magnifique feu d'artifice ! Regardez donc, Zabon, Dodoria ! » — Freezer anéantit la planète Vegeta et Bardock d'une seule sphère incandescente.",
        sourceLabel: "Transcription TV Special & Film — Bardock / DBS: Broly",
        sourceHref: "/wiki/movies",
      },
    ],
  },
  {
    slugs: ["creation-d-espace-parallele", "dimension-hole"],
    jaHeadwords: ["異空間を発生"],
    searchTerms: ["異空間を発生", "Création d'espace parallèle"],
    school: "Janemba (Film DBZ n° 12 : Fusions ☆)",
    segClassification: "Capacité dimensionnelle ☆ (能力)",
    segCategory: "special",
    animeOnly: true,
    mechanics:
      "Capacité spatiale propre à Super Janemba dans le film *Fusions* : il ouvre un petit portail interdimensionnel entre ses mains pour absorber une attaque énergétique ennemie et la renvoyer instantanément depuis un autre point de l'espace.",
    execution:
      "Janemba écarte ses mains face au tir adverse, crée une faille spatiale qui avale la vague d'énergie et ouvre une seconde brèche dans le dos de son adversaire.",
    strengthsAndLimits:
      "Retourne les attaques de Son Goku Super Saiyan 3 contre lui-même ; associée à ses poings/pieds à téléportation spatiale (*空間転移パンチ＆キック*), elle rend son style presque impossible à lire avant l'arrivée de Gogeta.",
    citations: [
      {
        key: "janemba-space-d7-123",
        title: "Notice officielle (☆ Film 12) — Daizenshuu 7",
        tier: "databook",
        animeOnly: true,
        quoteJa:
          "相手のエネルギー弾を手の間に作り出した小さな異空間に吸収し、別の場所から撃ち返してしまう技。劇場版『復活のフュージョン!!悟空とベジータ』で、変身後のジャネンバが使用した。",
        romaji:
          "Aite no enerugī-dan o te no aida ni tsukuridashita chiisana ikūkan ni kyūshū shi, betsu no basho kara uchikaeshite shimau waza.",
        translationFr:
          "« Technique absorbant une boule d'énergie ennemie dans un petit espace parallèle créé entre ses mains pour la renvoyer depuis un autre endroit. Utilisée par Janemba après sa transformation dans *Fusions*. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 123 · Daizenshuu 6, p. 142",
        sourceHref: "/wiki/databooks/4#planche-123",
      },
    ],
  },
  {
    slugs: ["burning-attack"],
    jaHeadwords: ["バーニングアタック"],
    searchTerms: ["バーニングアタック", "Burning Attack"],
    school: "Trunks du Futur (Saga Cyborgs)",
    segClassification: "Technique de ki — Type basique (気功技)",
    segCategory: "ki-basic",
    mechanics:
      "Sphère de ki rapide projetée par Trunks du Futur contre Mecha-Freezer sur Terre, précédée d'une série ultra-rapide de mouvements de bras destinés à brouiller l'anticipation de l'adversaire.",
    execution:
      "Trunks enchaîne plusieurs gestes rapides des deux bras devant son torse, joint ses pouces et index en losange paumes vers l'avant et projette une sphère lumineuse aveuglante pour masquer son assaut à l'épée.",
    strengthsAndLimits:
      "Sert autant de diversion tactique que d'attaque frontale : Freezer esquive la sphère en l'air, tombant directement dans la lame de Trunks.",
    citations: [
      {
        key: "burning-anime-dbz120",
        title: "Affrontement contre Mecha-Freezer sur Terre",
        tier: "anime",
        speaker: "Trunks du Futur — Dragon Ball Z, épisode 120 / DB Kai, ép. 56",
        quoteJa: "フリーザ！！お前を倒すのは、孫悟空だけじゃない！！",
        romaji: "Furīza!! Omae o taosu no wa, Son Gokū dake ja nai!!",
        translationFr:
          "« Freezer !! Son Goku n'est pas le seul capable de te vaincre !! » — Trunks déclenche son enchaînement de mains suivi de sa sphère d'énergie avant de trancher Mecha-Freezer (nommée *Burning Attack* dans les jeux et guides ultérieurs).",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 120 · Manga Tome 28, chap. 331",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["grenade-infernale", "gekiretsu-kodan", "light-grenade"],
    jaHeadwords: ["激烈光弾"],
    searchTerms: ["激烈光弾", "Grenade infernale", "Gekiretsu Kōdan", "Light Grenade"],
    school: "Piccolo (fusionné avec Kami-sama)",
    segClassification: "Technique de ki concentrée (気功)",
    segCategory: "ki-basic",
    mechanics:
      "Puissante sphère de ki doré concentrée devant la poitrine par Piccolo après sa réassimilation avec Kami-sama, lancée à pleine puissance contre Cell 1re forme pour tenter de l'anéantir avant qu'il n'absorbe C-17.",
    execution:
      "Piccolo rassemble ses deux mains devant son torse pour former une boule lumineuse incandescente puis pousse ses paumes vers l'avant pour déclencher une déflagration titanesque.",
    strengthsAndLimits:
      "D'une puissance colossale qui rase l'île où se déroule le combat, mais Cell 1re forme — déjà renforcé par l'absorption de centaines de milliers d'humains — en ressort indemne.",
    citations: [
      {
        key: "gekiretsu-d5-152",
        title: "Mention officielle — Daizenshuu 5 (TV Animation Part 2)",
        tier: "databook",
        quoteJa: "天を裂く激烈光弾!! ピッコロvs人造人間17号。",
        romaji: "Ten o saku Gekiretsu Kōdan!! Pikkoro vs Jinzōningen Jūnana-gō.",
        translationFr:
          "« Rafales foudroyantes à fendre le ciel (Gekiretsu Kōdan) !! Piccolo contre le Cyborg C-17. » — Titre officiel de l'épisode 148 de *Dragon Ball Z* répertorié dans *Daizenshuu 5*.",
        sourceLabel: "Daizenshuu 5 — TV Animation Part 2, p. 152 · DBZ ép. 148 & 150",
        sourceHref: "/wiki/databooks/11#planche-152",
      },
      {
        key: "gekiretsu-anime-dbz150",
        title: "Tir à pleine puissance contre Cell 1re forme",
        tier: "anime",
        speaker: "Piccolo — Dragon Ball Z, épisode 150 / DB Kai, ép. 73",
        quoteJa: "これで終わりだ、セル！！くらえ、激烈光弾！！",
        romaji: "Kore de owari da, Seru!! Kurae, Gekiretsu Kōdan!!",
        translationFr:
          "« C'est fini pour toi, Cell !! Prends ça, Gekiretsu Kōdan !! »",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 150 · Manga Tome 31, chap. 370",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  // ======================== DRAGON BALL SUPER (MANGA & ANIME) ========================
  {
    slugs: ["hakai", "destruction"],
    jaHeadwords: ["破壊"],
    searchTerms: ["破壊", "Hakai", "Destruction"],
    school: "Art divin des Dieux de la Destruction (Beerus, Toppo, Son Goku manga DBS)",
    segClassification: "Technique divine d'effacement (破壊神の技)",
    segCategory: "special",
    mechanics:
      "Technique suprême des Dieux de la Destruction consistant à effacer totalement l'existence d'une cible — matière, âme ou même fantôme — en la réduisant en néant pur. Dans le manga *Dragon Ball Super* (Tome 5, chap. 25), Son Goku parvient à en exécuter une version imparfaite en Super Saiyan Blue Maîtrisé contre Fusion Zamasu.",
    execution:
      "Le Dieu de la Destruction tend une paume ouverte devant sa cible et prononce calmement « Hakai » (Destruction), désintégrant instantanément l'objet ou l'être visé en poussière lumineuse violette.",
    strengthsAndLimits:
      "Beerus précise explicitement (manga DBS & anime DBS) que le Hakai ne peut pas tuer un être véritablement immortel (comme Zamasu rendu immortel par Super Shenron). La version improvisée de Goku dans le manga consomme tout son ki et reste plus lente que celle de Beerus.",
    citations: [
      {
        key: "hakai-dbs-anime59",
        title: "Effacement de Zamasu du présent par Beerus",
        tier: "supervised",
        speaker: "Beerus — Dragon Ball Super, épisode 59",
        quoteJa: "神をなめるなよ… 破壊。",
        romaji: "Kami o nameru na yo… Hakai.",
        translationFr:
          "« Ne sous-estime pas un dieu… Destruction. » — D'une main tendue, Beerus efface totalement Zamasu de l'existence dans la chronologie présente après avoir prouvé sa tentative d'assassinat sur Gowasu.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 59",
        sourceHref: "/wiki/episodes",
      },
      {
        key: "hakai-dbs-manga25",
        title: "Tentative de Hakai par Son Goku (Manga DBS)",
        tier: "supervised",
        speaker: "Son Goku — Manga Dragon Ball Super, Tome 5, chap. 25",
        quoteJa: "破壊…！！ ビルス様のマネをしてみたけど、やっぱり完璧にはいかねえな。",
        romaji: "Hakai…!! Birusu-sama no mane o shite mita kedo, yappari kanpeki ni wa ikanē na.",
        translationFr:
          "« Destruction… !! J'ai essayé d'imiter Beerus-sama, mais ce n'est pas encore parfait. » — Goku efface la moitié de Fusion Zamasu avant que ce dernier n'utilise Mai comme bouclier humain.",
        sourceLabel: "Manga Dragon Ball Super, Tome 5, chap. 25",
        sourceHref: "/wiki/manga",
      },
      {
        key: "hakai-vjump-2026",
        title: "Mention dans V-Jump (Beerus & Toppo — Pouvoir de Destruction)",
        tier: "databook",
        quoteJa: "ビルスと同じく破壊神の力を持つトッポも、「破壊の刻印」の付与が可能。",
        romaji: "Birusu to onajiku Hakaishin no chikara o motsu Toppo mo, « Hakai no kokuin » no fuyo ga kanō.",
        translationFr:
          "Les publications officielles *V-Jump* (2026) confirment le partage du pouvoir de Destruction entre Beerus et le candidat Dieu de la Destruction Toppo.",
        sourceLabel: "V-Jump Septembre 2026, p. 13 (pl. 091)",
        sourceHref: "/wiki/databooks/468#planche-13",
      },
    ],
  },
  {
    slugs: ["saut-temporel", "tokitobashi", "time-skip"],
    jaHeadwords: ["時とばし"],
    searchTerms: ["時とばし", "Saut temporel", "Tokitobashi", "Time-Skip"],
    school: "Assassin légendaire de l'Univers 6 (Hit)",
    segClassification: "Technique temporelle spéciale (特殊 · 時間操作)",
    segCategory: "special",
    mechanics:
      "Technique signature de Hit consistant à sauter brièvement dans le temps (0,1 seconde au début, puis 0,2 s, 0,5 s et davantage au fil de sa progression) afin d'agir librement pendant que son adversaire reste figé dans l'instant sauté.",
    execution:
      "Hit déclenche le saut temporel sans geste apparent pour frapper les points vitaux de sa cible avant qu'elle ne perçoive le moindre mouvement.",
    strengthsAndLimits:
      "Dans le manga *Dragon Ball Super* (chap. 13), Whis révèle une limite capitale : le Saut temporel ne fonctionne pleinement que sur des adversaires de niveau inférieur ou égal à Hit — un guerrier beaucoup plus puissant (comme Goku Super Saiyan Blue ou Jiren) peut briser ou anticiper le décalage temporel.",
    citations: [
      {
        key: "tokitobashi-dbs-ep38",
        title: "Explication du Saut temporel au Tournoi Univers 6 vs 7",
        tier: "supervised",
        speaker: "Jaco / Roi Galactique & Hit — Dragon Ball Super, épisode 38–39",
        quoteJa: "時を0.1秒だけとばしているんだ！ — 今は0.2秒… いや、0.5秒まで成長したぞ。",
        romaji: "Toki o reiten-ichibyō dake tobashite irun da! — Ima wa reiten-nibyō… Iya, reiten-gobyō made seichō shita zo.",
        translationFr:
          "« Il saute 0,1 seconde dans le temps ! — Je suis passé à 0,2 seconde… puis 0,5 seconde en plein combat. » — Hit améliore sa technique face à Son Goku Super Saiyan Blue Kaiō-ken.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 38–39",
        sourceHref: "/wiki/episodes",
      },
      {
        key: "tokitobashi-dbs-manga13",
        title: "Limite face à une puissance supérieure (Manga DBS)",
        tier: "supervised",
        speaker: "Whis — Manga Dragon Ball Super, Tome 2, chap. 13",
        quoteJa: "ヒットの時とばしは、自分と同等かそれ以下の相手にしか完全には効かないのです。",
        romaji: "Hitto no Tokitobashi wa, jibun to dōtō ka sore ika no aite ni shika kanzen ni wa kikanai no desu.",
        translationFr:
          "« Le Saut temporel de Hit ne fonctionne pleinement que contre un adversaire de niveau équivalent ou inférieur au sien. »",
        sourceLabel: "Manga Dragon Ball Super, Tome 2, chap. 13",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["scission-forcee-de-l-esprit", "forced-spirit-fission", "spirit-fission"],
    jaHeadwords: ["スピリットの強制分離"],
    searchTerms: ["スピリットの強制分離", "Scission forcée de l'esprit", "Forced Spirit Fission"],
    school: "Arts avancés de la planète Yardrat (Pybara → Vegeta)",
    segClassification: "Technique spirituelle de Yardrat (特殊 · スピリット制御)",
    segCategory: "special",
    mechanics:
      "Technique de haut niveau apprise par Vegeta sur la planète Yardrat auprès du maître Pybara (manga *Dragon Ball Super*, Arc Moro). À chaque coup porté, elle arrache et sépare toute énergie ou entité obtenue par absorption, fusion ou assimilation, permettant même de restituer le ki volé à ses propriétaires d'origine.",
    execution:
      "Vegeta doit infliger des impacts directs à sa cible : chaque frappe extrait de force les esprits ou l'énergie absorbés (Moro perd ainsi toute la puissance volée aux planètes, et Vegeta peut même scinder une fusion Potara ou une assimilation Namek).",
    strengthsAndLimits:
      "Contre absolu contre les absorbeurs et fusions (Moro, Cell, Majin Boo, fusions Potara/Métamol), mais inopérante si Vegeta ne parvient pas à toucher physiquement son adversaire.",
    citations: [
      {
        key: "fission-dbs-manga61",
        title: "Révélation de la Scission forcée de l'esprit face à Moro",
        tier: "supervised",
        speaker: "Vegeta — Manga Dragon Ball Super, Tome 14, chap. 61",
        quoteJa:
          "スピリットの強制分離だ！貴様が奪ったエネルギーも、合体や吸収で手に入れた力も、すべて元の持ち主に返してやる！！",
        romaji:
          "Supiritto no Kyōsei Bunri da! Kisama ga ubatta enerugī mo, gattai ya kyūshū de te ni ireta chikara mo, subete moto no mochinushi ni kaeshite yaru!!",
        translationFr:
          "« C'est la Scission forcée de l'esprit ! Toute l'énergie que tu as volée, ainsi que toute force obtenue par fusion ou absorption, je vais la rendre à ses légitimes propriétaires !! »",
        sourceLabel: "Manga Dragon Ball Super, Tome 14, chap. 61",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["gamma-burst-flash"],
    jaHeadwords: ["ガンマバーストフラッシュ"],
    searchTerms: ["ガンマバーストフラッシュ", "Gamma Burst Flash"],
    school: "Lignée Royale Saiyan (Vegeta — Manga Dragon Ball Super)",
    segClassification: "Technique de ki à dispersion maximale (気功)",
    segCategory: "ki-basic",
    mechanics:
      "Technique offensive inédite de Vegeta dans le manga *Dragon Ball Super* (Arc Trunks du Futur, puis Tournoi du Pouvoir). Elle libère une immense vague d'énergie blanche à très large cône capable de balayer simultanément des dizaines d'ennemis ou de faire reculer Jiren.",
    execution:
      "Vegeta ramène ses deux mains croisées devant son torse puis les projette largement ouvertes vers l'avant, déclenchant une décharge lumineuse massive.",
    strengthsAndLimits:
      "Couvre une zone bien plus large que le Final Flash et pulvérise instantanément une armée de clones de Fusion Zamasu, au prix d'une dépense de ki qui épuise rapidement Vegeta.",
    citations: [
      {
        key: "gbf-dbs-manga26",
        title: "Première utilisation contre les clones de Zamasu",
        tier: "supervised",
        speaker: "Vegeta — Manga Dragon Ball Super, Tome 5, chap. 26",
        quoteJa: "まとめて消し飛べ！！ガンマバーストフラッシュ！！",
        romaji: "Matomete keshitobe!! Ganma Bāsuto Furasshu!!",
        translationFr:
          "« Disparaissez tous ensemble !! Gamma Burst Flash !! » — Vegeta balaie d'un seul tir une vague entière de Fusion Zamasu dans le manga *Dragon Ball Super*.",
        sourceLabel: "Manga Dragon Ball Super, Tome 5, chap. 26",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["final-kamehameha"],
    jaHeadwords: ["ファイナルかめはめ波"],
    searchTerms: ["ファイナルかめはめ波", "Final Kamehameha"],
    school: "Fusion Potara (Vegetto Blue)",
    segClassification: "Technique combinée suprême (合体技 · 気功)",
    segCategory: "ki-basic",
    mechanics:
      "Fusion des deux techniques ultimes de Vegeta (Final Flash) et de Son Goku (Kamehameha) exécutée par Vegetto Super Saiyan Blue contre Fusion Zamasu dans *Dragon Ball Super* (ép. 66 et manga chap. 23).",
    execution:
      "Vegetto écarte les bras pour accumuler la charge électrique du Final Flash, puis ramène ses paumes en coupe sur le côté comme un Kamehameha avant de libérer un rayon bleu-or gigantesque.",
    strengthsAndLimits:
      "Puissance énergétique si extrême qu'elle consomme immédiatement la réserve de la fusion Potara (réduisant drastiquement la limite d'une heure et provoquant la défusion juste après l'impact).",
    citations: [
      {
        key: "finalkame-dbs-ep66",
        title: "Déclenchement par Vegetto Blue contre Fusion Zamasu",
        tier: "supervised",
        speaker: "Vegetto Blue — Dragon Ball Super, épisode 66",
        quoteJa: "これで終わりだ！！ファイナルかめはめ波――っ！！",
        romaji: "Kore de owari da!! Fainaru Kamehameha!!",
        translationFr:
          "« C'est la fin !! Final Kamehameha !! » — Vegetto Blue combine les attaques ultimes de Goku et Vegeta à pleine puissance.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 66 · Manga DBS, chap. 23",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["god-bind"],
    jaHeadwords: ["ゴッドバインド"],
    searchTerms: ["ゴッドバインド", "God Bind"],
    school: "Ki divin (Son Goku Super Saiyan God — DBS: Broly)",
    segClassification: "Technique de ki d'immobilisation (気功 · 拘束)",
    segCategory: "ki-support",
    mechanics:
      "Technique de contention par ki divin utilisée par Son Goku en Super Saiyan God dans le film *Dragon Ball Super: Broly* : elle projette un aura rouge qui enveloppe et fige Broly en plein assaut afin de tenter de le calmer par le dialogue.",
    execution:
      "Goku tend les deux mains ouvertes vers l'adversaire pour projeter un champ de ki divin qui verrouille ses membres dans les airs.",
    strengthsAndLimits:
      "Immobilise temporairement Broly Ikari, mais la montée fulgurante de puissance de ce dernier finit par inverser l'emprise et briser la technique.",
    citations: [
      {
        key: "godbind-dbs-broly",
        title: "Tentative d'apaisement face à Broly",
        tier: "supervised",
        speaker: "Son Goku SSG — Film Dragon Ball Super: Broly (2018)",
        quoteJa: "おめえ、本当は悪いヤツじゃねえんだろ？落ち着けって！！",
        romaji: "Omē, hontō wa warui yatsu ja nēn daro? Ochitsukette!!",
        translationFr:
          "« Au fond, t'es pas un mauvais gars, pas vrai ? Calme-toi !! » — Goku tente de raisonner Broly tout en le maintenant figé grâce au God Bind.",
        sourceLabel: "Film supervisé — Dragon Ball Super: Broly (2018)",
        sourceHref: "/wiki/movies",
      },
    ],
  },
  {
    slugs: ["ultra-instinct-technique", "migatte-no-gokui-technique"],
    jaHeadwords: ["身勝手の極意（技）"],
    searchTerms: ["身勝手の極意", "Ultra Instinct", "Migatte no Gokui"],
    school: "Doctrine des Anges (Whis → Son Goku)",
    segClassification: "Technique divine d'esquive et d'attaque réflexes (天使の技)",
    segCategory: "special",
    mechanics:
      "Avant même d'être une transformation chez Son Goku, *Migatte no Gokui* (l'Ultra Instinct) est une technique divine pratiquée en permanence par les Anges (Whis, Grand Prêtre) : chaque partie du corps réagit, esquive et frappe de manière totalement autonome sans passer par la pensée consciente du cerveau.",
    execution:
      "Vider l'esprit de toute hésitation, colère ou calcul conscient afin que les réflexes du corps répondent instantanément à chaque menace.",
    strengthsAndLimits:
      "Whis explique dans le manga *Dragon Ball Super* (chap. 71) que Goku doit dissocier la technique (utilisable dans toutes ses formes, même en Super Saiyan ou Blue) de sa transformation aux cheveux argentés qui consomme énormément d'endurance.",
    citations: [
      {
        key: "ui-dbs-ep110",
        title: "Explication de Whis au Tournoi du Pouvoir",
        tier: "supervised",
        speaker: "Whis — Dragon Ball Super, épisode 110 & 129",
        quoteJa:
          "頭で考えることなく、体の各部位が勝手に判断して動く… それが神々ですら容易には到達できない境地、身勝手の極意です。",
        romaji:
          "Atama de kangaeru koto naku, karada no kaku bui ga katte ni handan shite ugoku… Sore ga kamigami de sura yōi ni wa tōtatsu dekinai kyōchi, Migatte no Gokui desu.",
        translationFr:
          "« Sans que le cerveau n'ait à réfléchir, chaque partie du corps juge et bouge d'elle-même… C'est un état que même les dieux peinent à atteindre : l'Ultra Instinct. »",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 110 & 129",
        sourceHref: "/wiki/episodes",
      },
      {
        key: "ui-dbs-manga71",
        title: "Distinction entre technique et transformation (Manga DBS)",
        tier: "supervised",
        speaker: "Whis — Manga Dragon Ball Super, Tome 16, chap. 71",
        quoteJa:
          "あなたは身勝手の極意を変身と結びつけて考えてしまっています。本来は技なのですから、普段の状態でも使えるようにすべきです。",
        romaji:
          "Anata wa Migatte no Gokui o henshin to musubitsukete kangaete shimatte imasu. Honrai wa waza nano desu kara, fudan no jōtai demo tsukaeru yō ni subeki desu.",
        translationFr:
          "« Tu associes l'Ultra Instinct à une transformation. À l'origine c'est une technique : tu dois apprendre à l'utiliser même sous ta forme normale. »",
        sourceLabel: "Manga Dragon Ball Super, Tome 16, chap. 71",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["lame-de-ki-divine", "kamiretsuzan", "azure-dragon-sword"],
    jaHeadwords: ["神裂斬"],
    searchTerms: ["神裂斬", "Kamiretsuzan", "Lame divine", "Faux de ki"],
    school: "Goku Black (Super Saiyan Rosé) & Zamasu",
    segClassification: "Technique de ki — Type métamorphose (気功 · 変化型)",
    segCategory: "ki-morph",
    mechanics:
      "Façonnage du ki divin en lame tranchante (épée de ki rose puis faux dimensionnelle dans l'animé) employé par Goku Black en Super Saiyan Rosé dans *Dragon Ball Super*.",
    execution:
      "Goku Black enveloppe son avant-bras d'un ki divin acéré pour trancher au corps-à-corps, projeter des lames explosives ou, sous forme de faux, fendre l'espace-temps lui-même.",
    strengthsAndLimits:
      "Transperce Vegeta Super Saiyan Blue dès le premier affrontement ; la variante en faux ouvre une faille dimensionnelle générant des clones de fumée de Black.",
    citations: [
      {
        key: "kamiretsu-dbs-ep56",
        title: "Dévoilement de la lame de ki en Super Saiyan Rosé",
        tier: "supervised",
        speaker: "Goku Black — Dragon Ball Super, épisode 56",
        quoteJa: "見よ、この美しき刃を！神の気をもって貴様を貫いてやろう！",
        romaji: "Miyo, kono utsukushiki yaiba o! Kami no ki o motte kisama o tsuranuite yarō!",
        translationFr:
          "« Contemple cette lame magnifique ! Je vais te transpercer avec le ki d'un dieu ! » — Goku Black transperce Vegeta Super Saiyan Blue d'un seul coup.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 56 · Manga DBS, chap. 20",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
];
