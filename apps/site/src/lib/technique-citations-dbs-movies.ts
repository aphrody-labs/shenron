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
    searchTerms: [
      "ソウルパニッシャー",
      "スターダストブレイカー",
      "Soul Punisher",
      "Stardust Breaker",
    ],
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
        translationFr: "« C'est fini pour toi, Cell !! Prends ça, Gekiretsu Kōdan !! »",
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
        romaji:
          "Birusu to onajiku Hakaishin no chikara o motsu Toppo mo, « Hakai no kokuin » no fuyo ga kanō.",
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
        romaji:
          "Toki o reiten-ichibyō dake tobashite irun da! — Ima wa reiten-nibyō… Iya, reiten-gobyō made seichō shita zo.",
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
        romaji:
          "Hitto no Tokitobashi wa, jibun to dōtō ka sore ika no aite ni shika kanzen ni wa kikanai no desu.",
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
  {
    slugs: ["ultra-ego", "wagamama-no-gokui"],
    jaHeadwords: ["我儘の極意"],
    searchTerms: ["我儘の極意", "Ultra Ego", "Wagamama no Gokui", "Doctrine de la Destruction"],
    school: "Voie des Dieux de la Destruction (Beerus → Vegeta)",
    segClassification: "Technique divine — État de Destruction (破壊神の技)",
    segCategory: "ki-support",
    mechanics:
      "État martial et technique divine élaborée par Vegeta à partir de l'enseignement de Beerus. Contrairement à l'Ultra Instinct qui exige l'absence de pensée, l'Ultra Ego alimente le ki destructeur par la soif de combat et chaque dégât encaissé.",
    execution:
      "Vegeta libère une aura violette de Destruction tout en renonçant à la prudence défensive : plus son esprit s'embrase dans l'affrontement, plus sa puissance brute et ses projectiles de *Hakai* s'intensifient.",
    strengthsAndLimits:
      "Permet une escalade de puissance fulgurante face à Granola puis Gas, mais ne soigne pas les blessures physiques : un excès de dégâts accumulés finit par épuiser le corps avant la victoire.",
    citations: [
      {
        key: "ultra-ego-dbs-ch74",
        title: "Vegeta baptise l'Ultra Ego face à Granola",
        tier: "supervised",
        speaker: "Vegeta — Manga Dragon Ball Super, chapitre 74",
        quoteJa: "我儘の極意… とでも呼んでおこうか。",
        romaji: "Wagamama no Gokui… to demo yonde okō ka.",
        translationFr:
          "« Appelons cela… l'Ultra Ego (la Doctrine de la Volonté Propre). » — Vegeta dévoile la voie enseignée par Beerus, symétrique opposé de l'Ultra Instinct de Goku.",
        sourceLabel: "Manga Dragon Ball Super, Tome 17, chap. 74",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["cage-temporelle", "time-cage", "toki-no-rogoku"],
    jaHeadwords: ["時の牢獄"],
    searchTerms: ["時の牢獄", "Cage Temporelle", "Time Cage", "Toki no Rōgoku"],
    school: "Arts d'assassinat temporel — Hit (Univers 6)",
    segClassification: "Technique temporelle — Confinement (時空操作)",
    segCategory: "special",
    mechanics:
      "Évolution défensive et immobilisatrice du *Saut Temporel* : Hit enferme la cible dans une boucle continue de temps figé qui suspend tout mouvement tant qu'il maintient sa concentration.",
    execution:
      "Hit absorbe d'abord le rythme de son adversaire puis délivre une frappe précise au torse projetant un champ violet concentrique autour de la cible.",
    strengthsAndLimits:
      "Immobilise même Jiren pendant plusieurs instants au Tournoi du Pouvoir, mais demande à Hit de rester statique ; un adversaire dont la force brute transcende le temps finit par briser la cage.",
    citations: [
      {
        key: "timecage-dbs-ep111",
        title: "Vados commente la Cage Temporelle brisée par Jiren",
        tier: "supervised",
        speaker: "Vados — Dragon Ball Super, épisode 111",
        quoteJa: "ジレンの力は、時さえも超越しているのです。",
        romaji: "Jiren no chikara wa, toki sae mo chōetsu shite iru no desu.",
        translationFr:
          "« La puissance de Jiren transcende le temps lui-même. » — Verdict de Vados lorsque Jiren brise la Cage Temporelle de Hit.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 111",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["faux-de-ki-rose", "faux-du-chagrin", "sickle-of-sorrow"],
    jaHeadwords: ["神裂斬・鎌"],
    searchTerms: ["神裂斬・鎌", "Faux de Ki", "Faux du Chagrin", "Sickle of Sorrow"],
    school: "Goku Black (Super Saiyan Rosé)",
    segClassification: "Technique divine — Arme de ki & Faille dimensionnelle",
    segCategory: "ki-morph",
    mechanics:
      "Extension de la Lame de Ki Divine en une faux incandescente nourrie par la colère de Goku Black. Un seul arc dans le vide déchire l'espace-temps et génère des clones de ki autonomes.",
    execution:
      "Goku Black traverse sa propre paume de ki rose pour matérialiser la hampe et la lame courbée de la faux, puis fend l'air pour ouvrir une brèche pourpre.",
    strengthsAndLimits:
      "Submerge Goku et Vegeta par une nuée de clones qui se reforment dès qu'ils sont frappés ; Goku Black lui-même admet ignorer jusqu'où mène la faille qu'il vient d'ouvrir.",
    citations: [
      {
        key: "sickle-dbs-ep63",
        title: "Ouverture de la faille dimensionnelle",
        tier: "supervised",
        speaker: "Goku Black — Dragon Ball Super, épisode 63",
        quoteJa: "この怒りが、私にさらなる力を与えてくれた！",
        romaji: "Kono ikari ga, watashi ni saranaru chikara o ataete kureta!",
        translationFr:
          "« Cette colère m'a conféré un pouvoir encore supérieur ! » — Goku Black forge sa faux rose et fend le ciel en deux.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 63",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["epee-de-l-espoir", "genkidama-sword", "kibo-no-tsurugi"],
    jaHeadwords: ["希望の剣"],
    searchTerms: ["希望の剣", "Épée de l'Espoir", "Genkidama Sword", "Kibō no Tsurugi"],
    school: "Trunks du Futur (Énergie collective de la Terre)",
    segClassification: "Technique spirituelle — Lame de Genki",
    segCategory: "ki-morph",
    mechanics:
      "Collecte inconsciente du *genki* de tous les survivants de la Terre, de Goku et de Vegeta, condensé autour de la lame brisée de Trunks du Futur en une épée de lumière colossale.",
    execution:
      "L'énergie se rassemble en sphère au-dessus de Trunks avant de s'absorber dans son corps puis de jaillir le long de sa garde brisée pour porter une estocade décisive.",
    strengthsAndLimits:
      "Parvient à trancher en deux le corps corrompu de Zamasu Fusionné, mais ne peut détruire son esprit immortel qui finit par contaminer le ciel de l'univers.",
    citations: [
      {
        key: "hopesword-dbs-ep66",
        title: "Trunks concentre l'espoir des mortels",
        tier: "supervised",
        speaker: "Trunks du Futur — Dragon Ball Super, épisode 66",
        quoteJa: "みんなの力が… オレの剣に集まってくる！！",
        romaji: "Minna no chikara ga… ore no ken ni atsumatte kuru!!",
        translationFr:
          "« La force de tout le monde… se rassemble dans mon épée !! » — Trunks tranche Zamasu Fusionné d'un coup ascendant.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 66",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["foudre-d-absolution", "lightning-of-absolution", "zettai-no-ikazuchi"],
    jaHeadwords: ["絶対の雷"],
    searchTerms: ["絶対の雷", "Foudre d'Absolution", "Lightning of Absolution"],
    school: "Zamasu Fusionné (Halo de Lumière)",
    segClassification: "Technique divine — Décharge de ki",
    segCategory: "ki-basic",
    mechanics:
      "Attaque de zone invoquée depuis le Halo de Lumière blanche derrière le dos de Zamasu Fusionné, libérant une pluie d'éclairs divins violets.",
    execution:
      "Zamasu écarte les bras tandis que son halo incandescent pivote et projette des arcs électriques massifs sur tout le champ de bataille.",
    strengthsAndLimits:
      "Sature le terrain et met en difficulté Goku, Vegeta et Trunks ; la destruction du Halo par le *Kamehameha* à pleine puissance de Goku prive Zamasu de cette offensive.",
    citations: [
      {
        key: "absolution-dbs-ep65",
        title: "Invocation de la Foudre d'Absolution",
        tier: "supervised",
        speaker: "Zamasu Fusionné — Dragon Ball Super, épisode 65",
        quoteJa: "絶対の雷よ、罪深き人間どもを滅ぼせ！",
        romaji: "Zettai no ikazuchi yo, tsumibukaki ningen-domo o horobose!",
        translationFr:
          "« Foudre d'Absolution, anéantis ces humains pécheurs ! » — Déchaînement du Halo de Lumière sur la capitale en ruines.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 65",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["colere-divine", "holy-wrath", "seinaru-gekirin"],
    jaHeadwords: ["聖なる逆鱗"],
    searchTerms: ["聖なる逆鱗", "Colère Divine", "Holy Wrath", "Seinaru Gekirin"],
    school: "Zamasu Fusionné",
    segClassification: "Technique divine — Sphère d'énergie massive",
    segCategory: "ki-basic",
    mechanics:
      "Condensation d'une sphère de ki divin orangé semblable à un soleil miniature, lancée par Zamasu Fusionné pour purifier le monde des mortels.",
    execution:
      "Formée du bout d'un seul doigt levé puis projetée d'un geste descendant de la paume.",
    strengthsAndLimits:
      "Exige un *Canon Garric Père-Fils* de Vegeta et Trunks pour être contenue (ép. 65), puis est aisément dissipée par Vegetto Super Saiyan Blue (ép. 66).",
    citations: [
      {
        key: "holywrath-dbs-ep65",
        title: "Lancement de la Colère Divine",
        tier: "supervised",
        speaker: "Zamasu Fusionné — Dragon Ball Super, épisode 65",
        quoteJa: "聖なる逆鱗！神の裁きを受けるがいい！",
        romaji: "Seinaru Gekirin! Kami no sabaki o ukeru ga ii!",
        translationFr:
          "« Colère Divine ! Recevez le jugement d'un dieu ! » — Zamasu projette son soleil ardent sur Vegeta et Trunks.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 65–66",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["rembobinage-temporel", "temporal-do-over", "jikan-modoshi"],
    jaHeadwords: ["時間戻し"],
    searchTerms: ["時間戻し", "Rembobinage Temporel", "Temporal Do-Over", "3 minutes"],
    school: "Art des Anges guides (Whis)",
    segClassification: "Technique temporelle — Inversion limitée (天使の技)",
    segCategory: "special",
    mechanics:
      "Pouvoir angélique inversant le flux temporel de l'univers jusqu'à trois minutes en arrière afin d'empêcher un événement irréversible.",
    execution:
      "Whis frappe le sol de son sceptre ou décrit un arc lumineux, ramenant l'ensemble des êtres (sauf ceux protégés par sa bulle) trois minutes dans le passé.",
    strengthsAndLimits:
      "Plafonnée strictement à trois minutes et inutilisable deux fois d'affilée : Whis avertit que manipuler le temps à la légère brise l'équilibre cosmique.",
    citations: [
      {
        key: "rewind-dbs-ep27",
        title: "Whis explique la limite des trois minutes",
        tier: "supervised",
        speaker: "Whis — Dragon Ball Super, épisode 27 / Film La Résurrection de 'F'",
        quoteJa: "戻せるのは、せいぜい三分前までですよ。",
        romaji: "Modoseru no wa, seizei sanpun-mae made desu yo.",
        translationFr:
          "« Je ne peux remonter le temps que de trois minutes au maximum. » — Whis offre une seconde chance à Goku pour éliminer Freezer avant la destruction de la Terre.",
        sourceLabel: "Film supervisé La Résurrection de 'F' · Animé DBS, ép. 27 & 59",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["absorption-planetaire-moro", "planet-energy-absorption", "magie-de-moro"],
    jaHeadwords: ["星のエネルギー吸収"],
    searchTerms: ["星のエネルギー吸収", "Absorption Planétaire", "Magie de Moro"],
    school: "Sorcellerie ancienne — Moro (Dévoreur de Planètes)",
    segClassification: "Magie & Absorption — Drain de ki à distance",
    segCategory: "special",
    mechanics:
      "Sortilège permettant à Moro de drainer à distance le ki des combattants et la vitalité de planètes entières pour la condenser en sphère comestible.",
    execution:
      "Moro lève les mains pour aspirer la force vitale environnante en flux lumineux, vidant ses ennemis de leur transformation avant d'ingérer l'énergie accumulée.",
    strengthsAndLimits:
      "Rend inutilisables les transformations gourmandes en ki (SSJ Blue) sur Nouvelle Namek ; intégralement contrée par la *Scission Forcée de l'Esprit* de Vegeta.",
    citations: [
      {
        key: "moro-absorb-ch46",
        title: "Moro dévore l'énergie de Nouvelle Namek",
        tier: "supervised",
        speaker: "Moro — Manga Dragon Ball Super, chapitre 46",
        quoteJa: "この星の命も、貴様らの気も、すべて我が糧となる！",
        romaji: "Kono hoshi no inochi mo, kisama-ra no ki mo, subete waga kate to naru!",
        translationFr:
          "« La vie de cette planète comme votre ki deviendront tous ma nourriture ! » — Moro draine Goku et Vegeta jusqu'à les ramener à leur forme de base.",
        sourceLabel: "Manga Dragon Ball Super, Tome 10, chap. 45–46",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["copie-de-capacites-seven-three", "copy-ability", "seven-three-copy"],
    jaHeadwords: ["能力コピー"],
    searchTerms: ["能力コピー", "Seven-Three", "OG73-i", "Copie de capacités"],
    school: "Technologie biomécanique — OG73-i (Seven-Three) & Moro",
    segClassification: "Capacité spéciale — Mimétisme intégral",
    segCategory: "special",
    mechanics:
      "En saisissant la nuque d'un adversaire, Seven-Three enregistre ses techniques, sa race et son niveau de puissance dans l'un de ses trois emplacements mémoire pendant 30 minutes.",
    execution:
      "Une saisie rapide de l'arrière du cou déclenche l'illumination des gemmes frontales de l'androïde ; un seul profil copié peut être activé à la fois.",
    strengthsAndLimits:
      "Moro supprime la limite des 30 minutes sur sa propre sauvegarde après avoir absorbé Seven-Three, mais copier le pouvoir divin de l'Ange Merus dépasse la résistance de son propre corps (ch. 65).",
    citations: [
      {
        key: "73copy-dbs-ch53",
        title: "Règle des 30 minutes expliquée contre Piccolo",
        tier: "supervised",
        speaker: "Shimorekka — Manga Dragon Ball Super, chapitre 53",
        quoteJa: "首の後ろを掴めば、三十分間その相手の能力を完全にコピーできる。",
        romaji:
          "Kubi no ushiro o tsukameba, sanjippunkan sono aite no nōryoku o kanzen ni kopī dekiru.",
        translationFr:
          "« S'il saisit la nuque, il peut copier intégralement les capacités de sa cible pendant trente minutes. » — Présentation du système de copie d'OG73-i.",
        sourceLabel: "Manga Dragon Ball Super, Tome 12, chap. 53–54 · Tome 14, chap. 62",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["avatar-de-ki-geant", "giant-ki-avatar", "susanoo-goku"],
    jaHeadwords: ["巨大気アバター"],
    searchTerms: ["巨大気アバター", "Avatar de Ki Géant", "Giant Ki Avatar"],
    school: "Ultra Instinct — Maîtrise avancée du ki divin (Son Goku)",
    segClassification: "Technique divine — Projection astrale de ki",
    segCategory: "ki-morph",
    mechanics:
      "Projection d'un corps de ki translucide gigantesque à l'effigie de Son Goku, lui permettant de rivaliser physiquement avec un ennemi à l'échelle planétaire ou de saisir un adversaire à distance.",
    execution:
      "En concentrant un afflux massif de ki divin en Ultra Instinct, Goku déploie autour de lui une silhouette colossale qui reproduit fidèlement chacun de ses gestes.",
    strengthsAndLimits:
      "Neutralise Moro fusionné à la Terre (ch. 66) puis projette Gas dans l'espace (ch. 86) ; exige une concentration et une réserve de ki divin exceptionnelles.",
    citations: [
      {
        key: "kiavatar-dbs-ch66",
        title: "Goku déploie son avatar géant contre Moro-Terre",
        tier: "supervised",
        speaker: "Manga Dragon Ball Super, chapitre 66",
        quoteJa: "悟空の気が巨大な姿となってモロを受け止めた！",
        romaji: "Gokū no ki ga kyodai na sugata to natte Moro o uketometa!",
        translationFr:
          "Le ki divin de Son Goku prend la forme d'un géant lumineux pour bloquer l'assaut de Moro fusionné à la Terre et exposer son cristal frontal.",
        sourceLabel: "Manga Dragon Ball Super, Tome 15, chap. 66 · Tome 20, chap. 86",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["impact-de-puissance", "power-impact"],
    jaHeadwords: ["パワーインパクト"],
    searchTerms: ["パワーインパクト", "Power Impact", "Impact de Puissance"],
    school: "Pride Troopers — Jiren (Univers 11)",
    segClassification: "Technique de ki — Sphère explosive retardée",
    segCategory: "ki-basic",
    mechanics:
      "Sphère de ki incandescent écarlate lancée par Jiren qui entraîne l'adversaire avant d'exploser en une déflagration colossale au signal de son poing refermé.",
    execution:
      "Jiren projette l'orbe d'une main puis referme lentement le poing pour déclencher la détonation finale.",
    strengthsAndLimits:
      "Assomme Kale Berserker en un coup (ép. 100) et repousse Goku Super Saiyan Blue ; finit par être contrée par Goku Ultra Instinct maîtrisé (ép. 130).",
    citations: [
      {
        key: "powerimpact-dbs-ep100",
        title: "Sentence de Jiren après l'Impact de Puissance",
        tier: "supervised",
        speaker: "Jiren — Dragon Ball Super, épisode 100 & 110",
        quoteJa: "終わりだ。",
        romaji: "Owari da.",
        translationFr:
          "« C'est terminé. » — Réplique glaciale de Jiren au moment où il referme le poing pour faire exploser son Impact de Puissance.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 100, 109–110, 129–130",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["frappe-oculaire-invisible", "invisible-eye-blast", "jiren-glare"],
    jaHeadwords: ["不可視の眼撃"],
    searchTerms: ["不可視の眼撃", "Frappe Oculaire Invisible", "Glare", "Regard de Jiren"],
    school: "Jiren (Univers 11)",
    segClassification: "Technique de ki — Onde cinétique oculaire",
    segCategory: "ki-focused",
    mechanics:
      "Projection d'une onde de choc cinétique invisible par le simple regard de Jiren, sans mouvement des bras ni incantation.",
    execution:
      "Un bref éclair rougeâtre dans les yeux de Jiren libère une pression invisible capable de repousser des attaques titanesques ou de frapper à répétition.",
    strengthsAndLimits:
      "Repousse le *Genkidama* de l'Univers 7 (ép. 109–110) et neutralise Hit ; perd son effet de surprise face à l'esquive instinctive de l'Ultra Instinct.",
    citations: [
      {
        key: "jirenglare-dbs-ep109",
        title: "Jiren repousse le Genkidama d'un seul regard",
        tier: "supervised",
        speaker: "Krillin & Ten Shin Han — Dragon Ball Super, épisode 109–110",
        quoteJa: "目だけで元気玉を押し返しているだと！？",
        romaji: "Me dake de Genkidama o oshikaeshite iru da to!?",
        translationFr:
          "« Il repousse le Genkidama rien qu'avec son regard !? » — Stupéfaction des gradins de l'Univers 7 devant la pression oculaire de Jiren.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 109–111",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["vitesse-de-la-lumiere-dyspo", "super-maximum-light-speed-mode", "cho-saikosoku-mode"],
    jaHeadwords: ["超最高速モード"],
    searchTerms: ["超最高速モード", "Vitesse Lumière Ultime", "Light Speed Mode", "Dyspo"],
    school: "Pride Troopers — Dyspo (Univers 11)",
    segClassification: "Technique de déplacement — Accélération extrême",
    segCategory: "ki-movement",
    mechanics:
      "Technique d'accélération fulgurante enveloppant Dyspo d'une aura violette qui dépasse la vitesse de la lumière et échappe au suivi optique du GodPad de Zeno.",
    execution:
      "Dyspo concentre son ki dans ses jambes et son aura pour enchaîner des accélérations linéaires quasi instantanées.",
    strengthsAndLimits:
      "Prend de vitesse Golden Freezer et Hit ; sa trajectoire linéaire le rend vulnérable au confinement dans une cage laser (Freezer & Gohan, ép. 124).",
    citations: [
      {
        key: "dyspospeed-dbs-ep124",
        title: "Déclenchement du Mode Vitesse Lumière Ultime",
        tier: "supervised",
        speaker: "Dyspo — Dragon Ball Super, épisode 124",
        quoteJa: "見せてやるぜ！オレの超最高速モードをな！！",
        romaji: "Misete yaru ze! Ore no Chō Saikōsoku Mōdo o na!!",
        translationFr:
          "« Je vais te montrer mon Mode Vitesse Lumière Ultime !! » — Dyspo surpasse Golden Freezer en vitesse pure avant le piège combiné avec Gohan.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 104 & 124",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["rayon-gigantesque-kefla", "gigantic-burst", "kefla-ray"],
    jaHeadwords: ["ギガンティックバースト"],
    searchTerms: ["ギガンティックバースト", "Gigantic Burst", "Rayon Gigantesque", "Kefla"],
    school: "Fusion Potalas — Kefla (Univers 6)",
    segClassification: "Technique de ki — Barrage omnidirectionnel & Rayon final",
    segCategory: "ki-basic",
    mechanics:
      "Déferlement simultané de lasers rouge et émeraude couvrant tout le champ de bataille, culminant en un faisceau massif à pleine puissance en Super Saiyan 2.",
    execution:
      "Kefla libère une spirale de rayons autour d'elle puis concentre son énergie résiduelle en un tir frontal direct.",
    strengthsAndLimits:
      "Dotée d'une puissance capable de pulvériser une large portion de l'arène, mais contournée par l'esquive acrobatique et le *Kamehameha* glissé de Goku Ultra Instinct Signe (ép. 116).",
    citations: [
      {
        key: "keflaburst-dbs-ep116",
        title: "Assaut final de Kefla face à l'Ultra Instinct Signe",
        tier: "supervised",
        speaker: "Kefla — Dragon Ball Super, épisode 116",
        quoteJa: "これでも避けられるもんなら避けてみな！！",
        romaji: "Kore demo yokerareru mon nara yokete mina!!",
        translationFr:
          "« Essaie donc d'esquiver ça si tu le peux !! » — Kefla déchaîne ses rayons avant d'être éliminée par le Kamehameha glissé de Goku.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 116",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["sniping-des-points-vitaux", "vital-point-sniping", "cereal-eye-sniping"],
    jaHeadwords: ["急所狙撃"],
    searchTerms: ["急所狙撃", "Points Vitaux", "Vital Point Sniping", "Granola"],
    school: "Peuple Céréalien — Granola",
    segClassification: "Technique de ki — Tir chirurgical de précision",
    segCategory: "ki-focused",
    mechanics:
      "Exploitation de l'œil droit évolué des Céréaliens pour visualiser le flux sanguin et les points vitaux adverses, puis frapper exactement ces failles à distance par un rayon fin.",
    execution:
      "Granola verrouille visuellement le point faible de la garde ennemie et décoche une impulsion de ki ultrarapide du bout des doigts.",
    strengthsAndLimits:
      "Neutralise Goku Ultra Instinct dès qu'une infime baisse de précision survient (ch. 73) ; perd son efficacité lorsque l'adversaire déplace ses organes ou esquive de façon totalement imprévisible.",
    citations: [
      {
        key: "granolasnipe-dbs-ch73",
        title: "Granola repère la faille de l'Ultra Instinct",
        tier: "supervised",
        speaker: "Granola — Manga Dragon Ball Super, chapitre 73",
        quoteJa: "見えたぞ… わずかな隙と急所が！",
        romaji: "Mieta zo… wazuka na suki to kyūsho ga!",
        translationFr:
          "« Je l'ai vu… cette infime ouverture et ton point vital ! » — Granola met hors combat Goku d'un seul tir chirurgical.",
        sourceLabel: "Manga Dragon Ball Super, Tome 17, chap. 72–76",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["creation-d-armes-de-ki-gas", "ki-weapon-creation", "gas-weapons"],
    jaHeadwords: ["気の武器具現化"],
    searchTerms: ["気の武器具現化", "Armes de Ki", "Ki Weapon Creation", "Gas"],
    school: "Famille Heeter — Gas",
    segClassification: "Technique de ki — Matérialisation d'arsenal",
    segCategory: "ki-morph",
    mechanics:
      "Solidification instantanée du ki en armes variées (boucliers, lances, chaînes, fléau, marteau géant) adaptées en temps réel à la distance et au style de l'adversaire.",
    execution:
      "Gas façonne son ki dans ses mains ou dans l'air autour de sa cible, alternant instantanément entre entrave (chaînes) et impact lourd (marteau/lances).",
    strengthsAndLimits:
      "Offre une polyvalence redoutable contre Granola, Goku et Vegeta tout au long de l'arc Granola, mais reste tributaire de l'endurance vitale décroissante de Gas.",
    citations: [
      {
        key: "gasweapons-dbs-ch78",
        title: "Arsenal de ki matérialisé par Gas",
        tier: "supervised",
        speaker: "Elec & Gas — Manga Dragon Ball Super, chapitre 78–79",
        quoteJa: "ガスは昔から気の武器を自在に作り出す達人だ。",
        romaji: "Gasu wa mukashi kara ki no buki o jizai ni tsukuridasu tatsujin da.",
        translationFr:
          "« Depuis toujours, Gas est un maître dans l'art de matérialiser librement des armes de ki. » — Démonstration de l'arsenal solide de Gas face à Granola.",
        sourceLabel: "Manga Dragon Ball Super, Tome 18–20, chap. 78–86",
        sourceHref: "/wiki/manga",
      },
    ],
  },
];
