// SPDX-License-Identifier: Apache-2.0
/**
 * Curated Cosmology-style primary citations (Japanese original + romaji +
 * French translation + direct internal site links) for Son Goku (all eras,
 * sagas, and versions) and Majin Buu (Majin Boo, Super Buu, Kid Buu).
 *
 * Pure & client-safe: no database or server imports.
 */
import type { WikiCitationItem } from "@/components/wiki/WikiCitationsDossier";
import { normalizeCharacterVersionLabel } from "@/lib/character-page-helpers";

const GOKU_CITATIONS_BY_GROUP: Record<string, readonly WikiCitationItem[]> = {
  db_early: [
    {
      key: "goku-ch1-paozu",
      title: "Origines au Mont Paozu (Chapitre 1)",
      quoteJa: "オラ悟空！よろしくな！",
      romaji: "Ora Gokū! Yoroshiku na!",
      translationFr:
        "« Moi c'est Goku ! Enchanté ! » — Première présentation du jeune Saiyan élevé par Grand-Père Son Gohan sur le Mont Paozu, avant son départ avec Bulma à la recherche des Dragon Balls.",
      tier: "canon",
      bucket: "history",
      sourceLabel: "Manga Dragon Ball, Tome 1, chap. 1",
      sourceHref: "/wiki/manga/20001",
    },
    {
      key: "goku-ch15-kamehameha",
      title: "Maîtrise instantanée du Kamehameha",
      quoteJa: "オラにもできるかな… か・め・は・め・波――っ！！",
      romaji: "Ora ni mo dekiru ka na… Ka-me-ha-me-Ha!!",
      translationFr:
        "Après cinquante ans d'entraînement nécessaires à Tortue Géniale pour créer la technique, Goku la reproduit du premier coup en observant une seule exécution au Mont Frypan.",
      tier: "canon",
      bucket: "powers",
      sourceLabel: "Manga Dragon Ball, Tome 2, chap. 15",
      sourceHref: "/wiki/techniques/kamehameha",
    },
    {
      key: "goku-seg-heart",
      title: "Portrait officiel du Super Exciting Guide",
      quoteJa: "純粋な心と正義感、そして強い相手と戦うことを何より愛する野生児。",
      romaji:
        "Junsui na kokoro to seigikan, soshite tsuyoi aite to tatakau koto o nani yori aisuru yaseiji.",
      translationFr:
        "« Un enfant sauvage au cœur pur, animé par un sens profond de la justice et qui aime par-dessus tout affronter des adversaires puissants. »",
      tier: "databook",
      bucket: "additional",
      sourceLabel: "Super Exciting Guide — Character Volume, pl. 6–7",
      sourceHref: "/wiki/databooks/6",
    },
    {
      key: "goku-ch161-daimao",
      title: "Victoire contre Piccolo Daimaō",
      quoteJa: "オラの全エネルギーをこの拳に…！！",
      romaji: "Ora no zen enerugī o kono kobushi ni…!!",
      translationFr:
        "Avec deux jambes et un bras brisés, Goku concentre toute son énergie restante dans un Kamehameha à une main pour se propulser et transpercer Piccolo Daimaō.",
      tier: "canon",
      bucket: "history",
      sourceLabel: "Manga Dragon Ball, Tome 14, chap. 161",
      sourceHref: "/wiki/sagas/piccolo-daimao",
    },
  ],
  dbz_saiyan_namek: [
    {
      key: "goku-ch195-kakarot",
      title: "Révélation du nom Saiyan « Kakarot »",
      quoteJa: "おまえの名はカカロット！誇り高き戦闘民族サイヤ人だ！！",
      romaji: "Omae no na wa Kakarotto! Hokori takaki sentō minzoku Saiya-jin da!!",
      translationFr:
        "Raditz révèle à Goku son nom de naissance, Kakarot, et sa véritable origine sur la planète Vegeta — point de bascule de toute l'œuvre.",
      tier: "canon",
      bucket: "history",
      sourceLabel: "Manga Dragon Ball, Tome 17, chap. 195",
      sourceHref: "/wiki/sagas/saiyan",
    },
    {
      key: "goku-ch224-over8000",
      title: "Lecture scouter officielle face à Vegeta & Nappa",
      quoteJa: "８０００以上だ…！！",
      romaji: "Hassen ijō da…!!",
      translationFr:
        "« Plus de 8 000… !! » — Vegeta brise son scouter en découvrant le ki calme de Goku revenu de chez Kaïō du Nord (souvent traduit « over 9000 » dans certains doublages, mais 8 000+ dans le manga original).",
      tier: "canon",
      bucket: "powers",
      sourceLabel: "Manga Dragon Ball, Tome 19, chap. 224",
      sourceHref: "/wiki/power-levels",
    },
    {
      key: "goku-ch317-ssj",
      title: "Éveil du Super Saiyan sur Namek",
      quoteJa: "クリリンのことか――――っ！！！！！",
      romaji: "Kuririn no koto ka――――ッ!!!!!",
      translationFr:
        "Submergé par une colère pure après la mort de Krilin, Goku devient le Super Saiyan légendaire (150 000 000 BP selon le Daizenshuu 7) et surclasse Freezer 100 %.",
      tier: "canon",
      bucket: "powers",
      sourceLabel: "Manga Dragon Ball, Tome 27, chap. 317 · Daizenshuu 7, p. 83",
      sourceHref: "/wiki/databooks/4",
    },
    {
      key: "goku-d7-bp",
      title: "Relevés officiels du Daizenshuu 7 (Namek)",
      quoteJa: "超サイヤ人になった悟空の戦闘力は１億５０００万に達した。",
      romaji: "Chō Saiya-jin ni natta Gokū no sentōryoku wa ichi-oku gosen-man ni tasshita.",
      translationFr:
        "« La force de combat de Goku devenu Super Saiyan a atteint 150 millions » (contre 3 millions en forme de base après le caisson de régénération).",
      tier: "databook",
      bucket: "powers",
      sourceLabel: "Daizenshuu 7 — Daijiten, pl. 78 & p. 83",
      sourceHref: "/wiki/databooks/4",
    },
  ],
  dbz_cell_buu: [
    {
      key: "goku-ch401-shunkan",
      title: "Shunkan Idō Kamehameha au Cell Games",
      quoteJa: "瞬間移動かめはめ波…！！",
      romaji: "Shunkan Idō Kamehameha…!!",
      translationFr:
        "Goku feinte Cell en chargeant un Kamehameha dans les airs puis en se téléportant instantanément à bout portant, désintégrant la moitié supérieure du corps de Cell.",
      tier: "canon",
      bucket: "powers",
      sourceLabel: "Manga Dragon Ball, Tome 34, chap. 401",
      sourceHref: "/wiki/sagas/cell",
    },
    {
      key: "goku-ch474-ssj3",
      title: "Dévoilement du Super Saiyan 3",
      quoteJa: "そしてこれが… 超サイヤ人３だ。",
      romaji: "Soshite kore ga… Chō Saiya-jin Surī da.",
      translationFr:
        "« Et voici… le Super Saiyan 3. » — Goku révèle la transformation débloquée durant ses sept années d'entraînement dans l'Au-delà pour retenir Majin Boo et Babidi.",
      tier: "canon",
      bucket: "powers",
      sourceLabel: "Manga Dragon Ball, Tome 40, chap. 474",
      sourceHref: "/wiki/transformations/super-saiyan-3",
    },
    {
      key: "goku-ch517-matana",
      title: "Vœu de réincarnation face à Kid Buu",
      quoteJa: "おめえはすげえよ… 今度はいいヤツに生まれ変われよ… またな！",
      romaji: "Omē wa sugē yo… Kondo wa ii yatsu ni umarekaware yo… Mata na!",
      translationFr:
        "« Tu es incroyable… La prochaine fois, réincarne-toi en quelqu'un de bien… À plus tard ! » — Derniers mots adressés à Kid Buu avant de l'anéantir avec le Super Genkidama.",
      tier: "canon",
      bucket: "history",
      sourceLabel: "Manga Dragon Ball, Tome 42, chap. 516–517",
      sourceHref: "/wiki/sagas/buu",
    },
    {
      key: "goku-seg-battle-record",
      title: "Bilan martial officiel (Super Exciting Guide)",
      quoteJa: "孫悟空の通算戦績：５６勝１１敗８分け。",
      romaji: "Son Gokū no tsūsan senseki: gojūroku-shō jūichi-hai hachi-wake.",
      translationFr:
        "Le tableau récapitulatif du *Super Exciting Guide — Story Volume* recense 56 victoires, 11 défaites et 8 matchs nuls sur l'ensemble du manga original.",
      tier: "databook",
      bucket: "additional",
      sourceLabel: "Super Exciting Guide — Story Volume, pl. 42",
      sourceHref: "/wiki/databooks/9",
    },
  ],
  dbs: [
    {
      key: "goku-dbs-ssjg",
      title: "Éveil au Super Saiyan God (Ki Divin)",
      quoteJa: "これが神の世界か… オラだけの力じゃ辿り着けなかった。",
      romaji: "Kore ga kami no sekai ka… Ora dake no chikara ja tadoritsukenakatta.",
      translationFr:
        "« C'est donc ça, le monde des dieux… Je n'aurais jamais pu l'atteindre par ma seule force. » — Goku accède au ki divin face au Dieu de la Destruction Beerus.",
      tier: "supervised",
      bucket: "powers",
      sourceLabel: "Dragon Ball Super · Saga Battle of Gods",
      sourceHref: "/wiki/sagas/god",
    },
    {
      key: "goku-dbs-ui",
      title: "L'Ultra Instinct (Migatte no Gokui)",
      quoteJa: "身勝手の極意… 体が勝手に反応してやがる！",
      romaji: "Migatte no Gokui… Karada ga katte ni hannō shite yagaru!",
      translationFr:
        "Lors du Tournoi du Pouvoir, Goku dépasse ses limites et atteint l'état divin autonome où chaque partie du corps esquive et attaque sans passer par la pensée consciente.",
      tier: "supervised",
      bucket: "powers",
      sourceLabel: "Dragon Ball Super · Saga Survie de l'Univers",
      sourceHref: "/wiki/sagas/tournament-of-power",
    },
    {
      key: "goku-dbs-moro-ui",
      title: "Maîtrise complète de l'Ultra Instinct (Arc Moro)",
      quoteJa: "ここからは地球人・孫悟空として戦う。",
      romaji: "Koko kara wa Chikyū-jin Son Gokū toshite tatakau.",
      translationFr:
        "Après l'entraînement avec Merus et le sacrifice de ce dernier, Goku active l'Ultra Instinct Maîtrisé à volonté et terrasse Moro-73.",
      tier: "supervised",
      bucket: "powers",
      sourceLabel: "Dragon Ball Super Manga · Saga Moro, chap. 65–66",
      sourceHref: "/wiki/sagas/moro",
    },
    {
      key: "goku-dbs-granolah",
      title: "Fierté Saiyan retrouvée (Arc Granolah)",
      quoteJa: "オラは悟空で、カカロットだ！",
      romaji: "Ora wa Gokū de, Kakarotto da!",
      translationFr:
        "En découvrant l'enregistrement de son père Bardock, Goku assume pleinement son double héritage — Terrien d'adoption et Saiyan de naissance — et forge son Véritable Ultra Instinct.",
      tier: "supervised",
      bucket: "history",
      sourceLabel: "Dragon Ball Super Manga · Saga Granolah",
      sourceHref: "/wiki/sagas/granolah",
    },
  ],
  gt: [
    {
      key: "goku-gt-ssj4",
      title: "Éveil du Super Saiyan 4 (Dragon Ball GT)",
      quoteJa: "黄金の大猿から理性を取り戻した姿… それが超サイヤ人４だ！",
      romaji: "Ōgon no Ōzaru kara risei o torimodoshita sugata… Sore ga Chō Saiya-jin Fō da!",
      translationFr:
        "En maîtrisant la rage du Golden Ōzaru grâce aux larmes de Pan devant la Terre pleine, Goku fusionne le pouvoir du Grand Singe et du Super Saiyan en Super Saiyan 4.",
      tier: "derived",
      bucket: "powers",
      sourceLabel: "Dragon Ball GT · Saga Baby, ép. 34–35",
      sourceHref: "/wiki/sagas/gt-baby",
    },
    {
      key: "goku-gt-genkidama",
      title: "Super Genkidama universel (Épisode final)",
      quoteJa: "全宇宙のみんな！オラに元気を分けてくれ！！",
      romaji: "Zen-uchū no minna! Ora ni genki o wakete kure!!",
      translationFr:
        "« Habitants de tout l'univers ! Donnez-moi votre énergie !! » — Goku rassemble le ki de la galaxie entière pour anéantir Omega Shenron avant de partir avec Shenron.",
      tier: "derived",
      bucket: "powers",
      sourceLabel: "Dragon Ball GT · Saga Dragons Maléfiques, ép. 63–64",
      sourceHref: "/wiki/sagas/gt-shadow-dragons",
    },
  ],
  daima: [
    {
      key: "goku-daima-nyoibo",
      title: "Retour du Nyoibō et exploration du Royaume des Démons",
      quoteJa: "体が小さくなっちまったなら、また如意棒の出番だな！",
      romaji: "Karada ga chiisakunatchimatta nara, mata Nyoibō no deban da na!",
      translationFr:
        "Rajeuni par le vœu de Gomah peu après la défaite de Majin Buu, Goku reprend le bâton magique Nyoibō pour compenser sa petite allonge à travers les trois strates du Royaume des Démons.",
      tier: "supervised",
      bucket: "history",
      sourceLabel: "Dragon Ball Daima · Saga Daima",
      sourceHref: "/wiki/sagas/daima",
    },
    {
      key: "goku-daima-ssj4",
      title: "Éveil du Super Saiyan 4 dans le Royaume des Démons",
      quoteJa: "ネバの力で引き出された新たな変身――超サイヤ人４！",
      romaji: "Neba no chikara de hikidasareta arata na henshin — Chō Saiya-jin Fō!",
      translationFr:
        "Grâce à l'impulsion magique du Namek Neva, Goku débloque le Super Saiyan 4 contre le roi Gomah porteur du Troisième Œil Maléfique.",
      tier: "supervised",
      bucket: "powers",
      sourceLabel: "Dragon Ball Daima · Premier Monde des Démons",
      sourceHref: "/wiki/sagas/daima",
    },
  ],
  alternate: [
    {
      key: "goku-sdbh-xeno",
      title: "Protocole de la Patrouille du Temps (Xeno Goku)",
      quoteJa: "時の界王神様から超サイヤ人４は禁じられてるんだが… 仕方ねえ！",
      romaji: "Toki no Kaiōshin-sama kara Chō Saiya-jin Fō wa kinjirareteru nda ga… Shikatane!",
      translationFr:
        "La puissance du Super Saiyan 4 de Xeno Goku est si instable qu'elle menace les lignes temporelles ; Chronoa lui en interdit l'usage sauf urgence absolue.",
      tier: "derived",
      bucket: "powers",
      sourceLabel: "Super Dragon Ball Heroes · Planète Prison",
      sourceHref: "/wiki/sagas/prison-planet",
    },
    {
      key: "goku-sdbh-cc",
      title: "Goku Capsule Corp & Arbre Universel",
      quoteJa: "限界を超えた先で、もう一人の自分と手を取り合う！",
      romaji: "Genkai o koeta saki de, mō hitori no jibun to te o toriau!",
      translationFr:
        "Issu de la continuité Super dans SDBH, Goku CC maîtrise le Super Saiyan Blue, l'Ultra Instinct et canalise l'énergie de l'Arbre Universel aux côtés de Xeno Goku.",
      tier: "derived",
      bucket: "powers",
      sourceLabel: "Super Dragon Ball Heroes · Big Bang Mission",
      sourceHref: "/wiki/sagas/big-bang-mission",
    },
  ],
  end_of_z: [
    {
      key: "goku-eoz-oob",
      title: "Rencontre avec Oob au 28e Tenkaichi Budōkai (Chap. 518–519)",
      quoteJa: "おめえ… やっぱ すげえや！！ これから オラと修業しねえか！！",
      romaji: "Omē… yappa sugee ya!! Kore kara ora to shugyō shinē ka!!",
      translationFr:
        "« T'es vraiment incroyable !! Tu veux pas venir t'entraîner avec moi à partir de maintenant ?! » — Goku reconnaît la réincarnation de Kid Buu et quitte le 28e Tenkaichi Budōkai pour former Oob.",
      tier: "canon",
      bucket: "history",
      sourceLabel: "Manga Dragon Ball, Tome 42, chap. 518–519 · DBZ ép. 291",
      sourceHref: "/wiki/sagas/buu",
    },
    {
      key: "goku-eoz-farewell",
      title: "La relève des protecteurs de la Terre (An 784)",
      quoteJa: "地球を守る強えヤツを育ててえんだ。",
      romaji: "Chikyū o mamoru tsuyee yatsu o sodatete enda.",
      translationFr:
        "« Je veux élever quelqu'un de fort pour protéger la Terre. » — Goku confie son objectif à Vegeta et ses proches avant de s'envoler avec Oob.",
      tier: "canon",
      bucket: "relations",
      sourceLabel: "Manga Dragon Ball, Tome 42, chap. 519",
      sourceHref: "/wiki/characters/uub",
    },
  ],
};

const MAJIIN_BOO_CITATIONS: readonly WikiCitationItem[] = [
  {
    key: "buu-ch460-awakening",
    title: "Réveil du cocon scellé par Bibidi",
    quoteJa: "ブウ… 復活…！！",
    romaji: "Bū… Fukkatsu…!!",
    translationFr:
      "Libéré du cocon de Babidi grâce à l'énergie du combat entre Goku et Majin Vegeta, Majin Boo apparaît d'abord sous une forme enfantine et imprévisible avant de déployer une puissance colossale.",
    tier: "canon",
    bucket: "history",
    sourceLabel: "Manga Dragon Ball, Tome 39, chap. 460",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "buu-ch484-satan",
    title: "Amitié avec Mr Satan et le chien Bee",
    quoteJa: "サタン… おまえは友達だ。殺さない。",
    romaji: "Satan… Omae wa tomodachi da. Korosanai.",
    translationFr:
      "Sous l'influence de Mr Satan et de l'affection pour le petit chien Bee, le Gros Buu renonce à détruire pour le plaisir — révélant l'empreinte bienveillante du Grand Kaïōshin.",
    tier: "canon",
    bucket: "relations",
    sourceLabel: "Manga Dragon Ball, Tome 40, chap. 484",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "buu-ch485-split",
    title: "Scission entre le Bien et le Mal",
    quoteJa: "怒りが限界を超え、純粋な悪の魔人ブウが分離した！",
    romaji: "Ikari ga genkai o koe, junsui na aku no Majin Bū ga bunri shita!",
    translationFr:
      "Après l'agression contre Bee et Mr Satan, la colère expulse la part maléfique de Majin Boo (Buu gris), qui absorbe ensuite le Gros Buu pour devenir Super Buu.",
    tier: "canon",
    bucket: "history",
    sourceLabel: "Manga Dragon Ball, Tome 41, chap. 485",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "buu-daizenshuu7",
    title: "Notice officielle du Daizenshuu 7",
    quoteJa: "大界王神を吸収したことで、無邪気で扱いやすい性格に変化した魔人ブウ。",
    romaji:
      "Dai Kaiōshin o kyūshū shita koto de, mujaki de atsukaiyasui seikaku ni henka shita Majin Bū.",
    translationFr:
      "« En absorbant le Grand Kaïōshin, Majin Boo a vu sa personnalité changer pour devenir innocente et plus docile » — réduisant paradoxalement sa dangerosité originelle.",
    tier: "databook",
    bucket: "additional",
    sourceLabel: "Daizenshuu 7 — Daijiten · Fiche Majin Boo",
    sourceHref: "/wiki/databooks/4",
  },
];

const KID_BUU_CITATIONS: readonly WikiCitationItem[] = [
  {
    key: "kidbuu-ch508-power-drop",
    title: "L'absorption du Grand Kaïōshin avait réduit sa puissance (Chap. 508)",
    quoteJa:
      "……こうして吸収によってパワーが減り… 魔人ブウはやっと少し制御できるようになったんです…！",
    romaji:
      "……Kō shite kyūshū ni yotte pawā ga heri… Majin Bū wa yatto sukoshi seigyo dekiru yō ni natta ndesu…!",
    translationFr:
      "« …Ainsi, par ces absorptions, sa puissance a diminué… et Majin Buu est enfin devenu un peu contrôlable… ! » — Kaïōshin explique que le retrait du Grand Kaïōshin libère la puissance brute originelle de Kid Buu.",
    tier: "canon",
    bucket: "powers",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 508",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "kidbuu-ch508-original",
    title: "Retour à la forme originelle la plus dangereuse (Chap. 508)",
    quoteJa: "最初の…… 一番厄介な魔人ブウに…… 戻っちまった……！！",
    romaji: "Saisho no…… Ichiban yakkai na Majin Bū ni…… Modotchimatta……!!",
    translationFr:
      "« Il est revenu à sa forme originelle… le Majin Buu le plus redoutable et incontrôlable de tous… !! » — Constat de Kaïōshin lorsque toutes les absorptions sont retirées.",
    tier: "canon",
    bucket: "history",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 508",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "kidbuu-ch508-earth",
    title: "Destruction immédiate de la Terre (Chap. 508)",
    quoteJa: "ギャハハハハ！！ 地球ごと消えちまえ！！",
    romaji: "Gyahahaha!! Chikyū goto kiechimae!!",
    translationFr:
      "Sans aucune hésitation ni discours, Kid Buu forme une sphère de ki colossale (Planet Burst) et pulvérise la Terre dès les premières secondes de son apparition.",
    tier: "canon",
    bucket: "history",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 508",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "kidbuu-ch510-vegeta-ack",
    title: "Hommage de Vegeta devant le combat contre Kid Buu (Chap. 510)",
    quoteJa: "がんばれカカロット… おまえがナンバー1だ！！",
    romaji: "Ganbare Kakarotto… Omae ga Nanbā Wan da!!",
    translationFr:
      "« Courage Kakarot… c'est toi le numéro 1 !! » — Témoin de l'intensité du duel face à l'adversaire ultime, Vegeta reconnaît la supériorité de Goku.",
    tier: "canon",
    bucket: "relations",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 510",
    sourceHref: "/wiki/characters/vegeta",
  },
  {
    key: "kidbuu-d2-strongest",
    title: "« L'ennemi le plus fort de l'univers » (Daizenshuu 2 & Chōzenshū 4)",
    quoteJa: "純粋な悪の塊となった魔人ブウ（純粋）――宇宙最強の敵との最終決戦。",
    romaji:
      "Junsui na aku no katamari to natta Majin Bū (Junsui) — Uchū saikyō no teki to no saishū kessen.",
    translationFr:
      "Le *Daizenshuu 2 : Story Guide* et le *Chōzenshū 4* (pl. 24) désignent Majin Buu Pur (Kid Buu) comme « l'ennemi le plus fort de l'univers » et l'ultime adversaire de *Dragon Ball Z*.",
    tier: "databook",
    bucket: "additional",
    sourceLabel: "Daizenshuu 2 : Story Guide · Chōzenshū 4, pl. 24",
    sourceHref: "/wiki/databooks/19",
  },
  {
    key: "kidbuu-ch516-genkidama",
    title: "Désintégration par le Super Genkidama (Chap. 516)",
    quoteJa: "地球、ナメック星、あの世のすべての元気を集めた超元気玉！！",
    romaji: "Chikyū, Namekku-sei, Ano Yo no subete no genki o atsumeta Chō Genkidama!!",
    translationFr:
      "Seul le Super Genkidama alimenté par la Terre, Namek et l'Autre Monde — avec la restauration de la force de Goku par Porunga — parvient à désintégrer intégralement Kid Buu.",
    tier: "canon",
    bucket: "powers",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 516–517",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "kidbuu-fullcolor-toriyama",
    title: "Pourquoi Goku a combattu en 1 contre 1 (Full Color Vol. 6)",
    quoteJa: "どんな敵でも、悟空は一対一で戦いたかったんだ。",
    romaji: "Donna teki demo, Gokū wa ittai-ichi de tatakaitakatta nda.",
    translationFr:
      "« Quel que soit l'adversaire, Goku voulait se battre en tête-à-tête. » — Akira Toriyama explique que le refus des Potara relève du souhait de duel loyal face à un ennemi redevenu seul, et non d'une faiblesse de Kid Buu.",
    tier: "supervised",
    bucket: "powers",
    sourceLabel: "Dragon Ball Full Color : Majin Boo Arc Vol. 6 (2014)",
    sourceHref: "/wiki/interviews/db-full-color-majin-buu-arc-06",
  },
  {
    key: "kidbuu-dbforever-powerup",
    title: "« Power-up Majin Boo » sans les Potaras (Dragon Ball Forever)",
    quoteJa:
      "ポタラを使わずに戦うことを決意した悟空。超サイヤ人３がパワーアップした魔人ブウに立ち向かう！",
    romaji:
      "Potara o tsukawazu ni tatakau koto o ketsui shita Gokū. Chō Saiya-jin Surī ga pawāappu shita Majin Bū ni tachimukau!",
    translationFr:
      "« Goku décide de se battre sans utiliser les Potalas. Le Super Saiyan 3 est face à un power-up (パワーアップ) Majin Boo ! »",
    tier: "databook",
    bucket: "powers",
    sourceLabel: "Dragon Ball Forever (Shueisha)",
    sourceHref: "/wiki/databooks",
  },
  {
    key: "kidbuu-dragonbox-vol2",
    title: "Plus petit, mais puissance et habileté maximales (Dragon Box Vol. 2)",
    quoteJa: "吸収する前の本来の姿。小柄で子供のようだが、最大のパワーと能力を持つ。",
    romaji:
      "Kyūshū suru mae no honrai no sugata. Kogara de kodomo no yō da ga, saidai no pawā to nōryoku o motsu.",
    translationFr:
      "« C'est sa forme sans absorption. Il est plus petit et ressemble à un enfant, mais il possède la plus grande puissance et habileté. »",
    tier: "databook",
    bucket: "additional",
    sourceLabel: "Dragon Box Vol. 2 · Dragon Book Z Vol. 7",
    sourceHref: "/wiki/databooks",
  },
  {
    key: "kidbuu-dbz-ep279-285",
    title: "Transcriptions officielles de l'Anime (DBZ ép. 278–280)",
    quoteJa:
      "「元のいちばん厄介で、パワーのある魔人ブウ……」「パワーもスピードも回復力も凄い。今までのブウとは段違いだ」「魔人ブウは強い。オラが今まで戦ってきた中の誰よりも強い」",
    romaji:
      "« Moto no ichiban yakkai de, pawā no aru Majin Bū…… » « Pawā mo supīdo mo kaifukuryoku mo sugoi. Imamade no Bū to wa danchigai da. » « Majin Bū wa tsuyoi. Ora ga imamade tatakatte kita naka no dare yori mo tsuyoi. »",
    translationFr:
      "Répliques japonaises exactes de Kibito-Shin (ép. 278) et de Son Goku (ép. 279–280) : « Le Majin Buu originel le plus redoutable et le plus puissant… » / « Sa puissance, sa vitesse et sa régénération sont incroyables. Il est d'un tout autre niveau que tous les Buu jusqu'à présent ! » / « Majin Buu est fort. Plus fort que quiconque que j'aie jamais affronté. »",
    tier: "derived",
    bucket: "history",
    sourceLabel: "Anime Dragon Ball Z, ép. 278–280",
    sourceHref: "/wiki/episodes",
  },
  {
    key: "kidbuu-chozenshu2-faster-stronger",
    title: "« Buu est plus puissant et plus rapide !! » (Chōzenshū 2)",
    quoteJa: "パワーもスピードもブウが上だ！！",
    romaji: "Pawā mo supīdo mo Bū ga ue da!!",
    translationFr:
      "« Buu est supérieur en puissance comme en vitesse !! » — Légende officielle accompagnant l'affrontement face à Goku Super Saiyan 3 dans le Chōzenshū Tome 2.",
    tier: "databook",
    bucket: "powers",
    sourceLabel: "Chōzenshū Tome 2 (Shueisha)",
    sourceHref: "/wiki/databooks",
  },
  {
    key: "kidbuu-wsj1995-strongest-foe",
    title: "« Le combat ultime contre l'ennemi le plus puissant » (Jump 1995)",
    quoteJa: "最強の敵・魔人ブウとの究極バトル！！ 最後に勝つのは……！？",
    romaji: "Saikyō no teki, Majin Bū to no kyūkyoku batoru!! Saigo ni katsu no wa……!?",
    translationFr:
      "« Le combat ultime contre l'ennemi le plus puissant, Majin Buu !! Qui l'emportera à la fin… !? » — Encart promotionnel du Weekly Shōnen Jump (1995 n°21–22) lors de la parution du combat final.",
    tier: "canon",
    bucket: "additional",
    sourceLabel: "Weekly Shōnen Jump, 1995 n°21–22",
    sourceHref: "/wiki/sagas/buu",
  },
  {
    key: "kidbuu-daizenshuu-battle184",
    title: "« L'ennemi le plus puissant de l'univers » (Daizenshuu · Battle 184)",
    quoteJa: "宇宙最強の敵を消し去って、静かな平和が訪れた。",
    romaji: "Uchū saikyō no teki o keshisatte, shizuka na heiwa ga otozureta.",
    translationFr:
      "« En effaçant l'ennemi le plus puissant de l'univers, une paix silencieuse s'est installée. » — Fiche Battle 184 (*Goku vs Majin Buu (Mal)*, Tome 42, chap. 516) du Daizenshuu.",
    tier: "databook",
    bucket: "additional",
    sourceLabel: "Daizenshuu · Battle 184 (Tome 42, chap. 516)",
    sourceHref: "/wiki/databooks/2",
  },
  {
    key: "kidbuu-dbs-vol6-strongest",
    title: "Confirmation dans Dragon Ball Super (Tome 6)",
    quoteJa: "おまえの一番強い敵だった魔人ブウの悪い魂が、人間に生まれ変わったんだ。",
    romaji:
      "Omae no ichiban tsuyoi teki datta Majin Bū no warui tamashii ga, ningen ni umarekawatta nda.",
    translationFr:
      "« L'âme de la partie maléfique de Majin Boo, qui était ton plus fort adversaire, a été purifiée pour renaître en tant qu'humain. »",
    tier: "supervised",
    bucket: "powers",
    sourceLabel: "Dragon Ball Super Manga, Tome 6",
    sourceHref: "/wiki/sagas/tournament-of-power",
  },
  {
    key: "kidbuu-toriyama-sj2003",
    title: "Principe d'escalade des ennemis (Akira Toriyama, Shōnen Jump 2003)",
    quoteJa: "バトル漫画を描くときは、どんどん強い敵が出てこないと読者が満足しないんです。",
    romaji:
      "Batoru manga o kaku toki wa, dondon tsuyoi teki ga dete konai to dokusha ga manzoku shinai ndesu.",
    translationFr:
      "« Quand vous dessinez un manga de combat, des ennemis de plus en plus forts continuent d'apparaître. Si un nouvel ennemi est plus faible que le précédent, les lecteurs ne seront pas satisfaits. »",
    tier: "canon",
    bucket: "additional",
    sourceLabel: "Akira Toriyama · Shōnen Jump, janvier 2003",
    sourceHref: "/wiki/interviews",
  },
];

/**
 * Resolves Cosmology-style Japanese+French citations for Son Goku (scoped to
 * the active saga or version) and Majin Buu / Super Buu / Kid Buu.
 */
export function resolveCharacterCitations({
  characterSlug,
  characterName,
  variantSagaSlug,
  variantSeries,
}: {
  characterSlug: string;
  characterName: string;
  variantSagaSlug?: string | null;
  variantSeries?: string | null;
}): readonly WikiCitationItem[] {
  const token = normalizeCharacterVersionLabel(`${characterSlug} ${characterName}`);

  if (token.includes("kidbuu") || token.includes("majinbuupur") || token.includes("boopur")) {
    return KID_BUU_CITATIONS;
  }
  if (token.includes("majinboo") || token.includes("majinbuu") || token.includes("superbuu")) {
    return [
      ...MAJIIN_BOO_CITATIONS,
      ...KID_BUU_CITATIONS.filter(
        (c) =>
          c.bucket === "powers" ||
          c.key === "kidbuu-dbz-ep279-285" ||
          c.key === "kidbuu-dragonbox-vol2" ||
          c.key === "kidbuu-daizenshuu-battle184",
      ),
    ];
  }

  if (
    characterSlug === "son-goku-xeno" ||
    characterSlug === "son-goku-cc" ||
    characterSlug === "son-goku-god-fusion" ||
    characterSlug === "son-goku-jump-force"
  ) {
    return GOKU_CITATIONS_BY_GROUP.alternate!;
  }

  if (token === "songoku" || characterSlug === "son-goku") {
    const series = (variantSeries ?? "").toUpperCase();
    const saga = normalizeCharacterVersionLabel(variantSagaSlug ?? "");
    if (saga === "endofz") {
      return GOKU_CITATIONS_BY_GROUP.end_of_z!;
    }
    if (series === "DB" || /pilaf|tournament2|redribbon|uranai|piccolodaimao/.test(saga)) {
      return GOKU_CITATIONS_BY_GROUP.db_early!;
    }
    if (series === "DBGT" || saga.startsWith("gt")) {
      return GOKU_CITATIONS_BY_GROUP.gt!;
    }
    if (series === "DB_DAIMA" || saga.includes("daima")) {
      return GOKU_CITATIONS_BY_GROUP.daima!;
    }
    if (
      series.startsWith("DBS") ||
      /god|goldenfrieza|champa|futuretrunks|tournamentofpower|broly|moro|granolah|blackfrieza|superhero/.test(
        saga,
      )
    ) {
      return GOKU_CITATIONS_BY_GROUP.dbs!;
    }
    if (/cell|greatsaiyaman|buu|oav2008/.test(saga)) {
      return GOKU_CITATIONS_BY_GROUP.dbz_cell_buu!;
    }
    if (/bardock|saiyan|namek|freezer|retoursurterre|android/.test(saga)) {
      return GOKU_CITATIONS_BY_GROUP.dbz_saiyan_namek!;
    }
    return [
      ...GOKU_CITATIONS_BY_GROUP.db_early!.slice(0, 2),
      ...GOKU_CITATIONS_BY_GROUP.dbz_saiyan_namek!.slice(1, 3),
    ];
  }

  return [];
}
