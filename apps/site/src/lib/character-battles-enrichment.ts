// SPDX-License-Identifier: Apache-2.0
/**
 * Complete canonical, databook, and anime battle coverage per saga for
 * Son Goku so no key confrontation (e.g. Goku vs Yakon, Goku & Vegeta vs
 * Super Buu & mental copies inside Buu, Goku vs Cell, etc.) is ever omitted.
 *
 * Merged cleanly with DB `character_variant_battles` (deduplicated).
 */
import type { CharacterBattle } from "@/lib/shenron";

interface BattleSeed {
  slug: string;
  title: string;
  titleJa: string | null;
  series: string;
  winnerName: string;
  climaxSummary: string;
  location: string;
  opponentTokens: readonly string[];
}

const GOKU_BATTLES_BY_SAGA: Record<string, readonly BattleSeed[]> = {
  pilaf: [
    {
      slug: "goku-vs-yamcha-desert",
      title: "Son Goku vs Yamcha (Désert du Diable)",
      titleJa: "孫悟空 VS ヤムチャ",
      series: "DB",
      winnerName: "Match nul (fuite de Yamcha)",
      climaxSummary:
        "Yamcha surprend Goku affamé avec son Rōgafūfūken, puis bat en retraite en apercevant Bulma (Manga, Tome 1, chap. 8–9).",
      location: "Désert du Diable",
      opponentTokens: ["yamcha"],
    },
    {
      slug: "goku-vs-toninjinka",
      title: "Son Goku vs Toninjinka (Chef des Lapins)",
      titleJa: "孫悟空 VS 兎人参化",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Goku neutralise la bande de Toninjinka grâce au Nyoibō sans se laisser toucher et les envoie sur la Lune (Manga, Tome 2, chap. 17).",
      location: "Village isolé",
      opponentTokens: ["toninjinka", "lapin"],
    },
    {
      slug: "goku-oozaru-vs-pilaf",
      title: "Son Goku (Ōzaru) vs Bande de Pilaf",
      titleJa: "大猿孫悟空 VS ピラフ一味",
      series: "DB",
      winnerName: "Son Goku (Ōzaru)",
      climaxSummary:
        "Enfermé avec ses amis dans le château de Pilaf, Goku regarde la pleine lune, se transforme en Ōzaru et rase la forteresse (Manga, Tome 2, chap. 21–22).",
      location: "Château de Pilaf",
      opponentTokens: ["pilaf"],
    },
  ],
  "tournament-21": [
    {
      slug: "goku-vs-giran-21e",
      title: "Son Goku vs Giran (Quart de finale)",
      titleJa: "孫悟空 VS ギラン",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Piégé dans la gomme élastique de Giran, Goku brise ses liens après la repousse soudaine de sa queue (Manga, Tome 4, chap. 41–42).",
      location: "Île Papaya — 21e Tenkaichi Budōkai",
      opponentTokens: ["giran"],
    },
    {
      slug: "goku-vs-nam-21e",
      title: "Son Goku vs Nam (Demi-finale)",
      titleJa: "孫悟空 VS ナム",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Goku survit au Tenkū Pekeji-ken de Nam et l'éjecte hors du ring par une contre-attaque aérienne (Manga, Tome 4, chap. 46–47).",
      location: "Île Papaya — 21e Tenkaichi Budōkai",
      opponentTokens: ["nam"],
    },
    {
      slug: "goku-vs-jackie-chun-21e",
      title: "Son Goku vs Jackie Chun (Finale du 21e Tournoi)",
      titleJa: "孫悟空 VS ジャッキー・チュン",
      series: "DB",
      winnerName: "Jackie Chun (Tortue Géniale)",
      climaxSummary:
        "Après une transformation en Ōzaru interrompue par le Kaméhaméha lunaire de Jackie Chun, les deux combattants s'écroulent et Jackie remporte la finale d'un cheveu (Manga, Tome 5, chap. 48–54).",
      location: "Île Papaya — 21e Tenkaichi Budōkai",
      opponentTokens: ["jackiechun", "tortuegeniale", "kamesennin"],
    },
  ],
  "red-ribbon": [
    {
      slug: "goku-vs-colonel-silver",
      title: "Son Goku vs Colonel Silver",
      titleJa: "孫悟空 VS シルバー大佐",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Premier duel contre l'armée du Red Ribbon : Goku balaye sans effort le Colonel Silver dans la forêt (Manga, Tome 5, chap. 56–57).",
      location: "Zone enneigée",
      opponentTokens: ["silver"],
    },
    {
      slug: "goku-vs-muscle-tower",
      title: "Son Goku vs Sergent Metallic, Ninja Murasaki & Buyon (Muscle Tower)",
      titleJa: "孫悟空 VS マッスルタワー",
      series: "DB",
      winnerName: "Son Goku & C-8",
      climaxSummary:
        "Goku gravit la tour du Général White, vainc Metallic, Murasaki puis gèle Buyon avant que C-8 n'éjecte White (Manga, Tome 5–6, chap. 59–66).",
      location: "Muscle Tower",
      opponentTokens: ["metallic", "murasaki", "buyon", "white"],
    },
    {
      slug: "goku-vs-general-blue",
      title: "Son Goku vs Général Blue",
      titleJa: "孫悟空 VS ブルー将軍",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Paralysé par les pouvoirs psychiques de Blue dans la grotte des Pirates, Goku est sauvé par une souris puis le bat au Village Pingouin avec Arale (Manga, Tome 7, chap. 75–83).",
      location: "Grotte des Pirates & Village Pingouin",
      opponentTokens: ["blue"],
    },
    {
      slug: "goku-vs-taopaipai-r1",
      title: "Son Goku vs Taopaïpaï (Round 1)",
      titleJa: "孫悟空 VS 桃白白（1戦目）",
      series: "DB",
      winnerName: "Taopaïpaï",
      climaxSummary:
        "Taopaïpaï écrase Goku avec le Dodonpa, mais la Dragon Ball à 4 étoiles dévie le coup mortel (Manga, Tome 8, chap. 85–86).",
      location: "Terre Sacrée de Karin",
      opponentTokens: ["taopaipai", "round1"],
    },
    {
      slug: "goku-vs-taopaipai-r2",
      title: "Son Goku vs Taopaïpaï (Round 2)",
      titleJa: "孫悟空 VS 桃白白（再戦）",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Renforcé par l'ascension de la Tour Karin, Goku domine totalement Taopaïpaï et lui renvoie sa propre grenade (Manga, Tome 8, chap. 91–92).",
      location: "Terre Sacrée de Karin",
      opponentTokens: ["taopaipai", "round2"],
    },
    {
      slug: "goku-vs-qg-red-ribbon",
      title: "Son Goku vs QG du Red Ribbon & Officier Black",
      titleJa: "孫悟空 VS レッドリボン軍本部",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Goku assaille seul la base du Red Ribbon et détruit le Battle Jacket de l'Officier Black d'un coup de poing perforant (Manga, Tome 8–9, chap. 93–96).",
      location: "Quartier Général du Red Ribbon",
      opponentTokens: ["black", "redribbon", "commandantred"],
    },
  ],
  "uranai-baba": [
    {
      slug: "goku-vs-mummy-akkuman",
      title: "Son Goku vs Mummy-kun & Akkuman",
      titleJa: "孫悟空 VS ミイラくん・アックマン",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Goku met K.O. Mummy-kun en un coup puis résiste à l'Akumaito Kōsen grâce à la pureté absolue de son cœur (Manga, Tome 9, chap. 102–104).",
      location: "Palais d'Uranai Baba",
      opponentTokens: ["mummy", "akkuman"],
    },
    {
      slug: "goku-vs-grand-pere-gohan",
      title: "Son Goku vs Grand-père Son Gohan",
      titleJa: "孫悟空 VS 孫悟飯（じっちゃん）",
      series: "DB",
      winnerName: "Son Goku (abandon volontaire de Gohan)",
      climaxSummary:
        "Face au mystérieux combattant masqué au Kaméhaméha, Goku découvre qu'il s'agit de son grand-père Son Gohan revenu pour un jour (Manga, Tome 9, chap. 105–108).",
      location: "Palais d'Uranai Baba",
      opponentTokens: ["gohan", "masque"],
    },
  ],
  "tournament-22b": [
    {
      slug: "goku-vs-roi-chapa-panputto",
      title: "Son Goku vs Roi Chapa & Panputto",
      titleJa: "孫悟空 VS チャパ王・パンプット",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Goku surclasse aisément le redouté Roi Chapa aux éliminatoires puis met Panputto hors combat en trois coups rapides en quart de finale (Manga, Tome 10, chap. 114–118).",
      location: "Île Papaya — 22e Tenkaichi Budōkai",
      opponentTokens: ["chapa", "panputto"],
    },
    {
      slug: "goku-vs-krilin-22e",
      title: "Son Goku vs Krilin (Demi-finale du 22e Tournoi)",
      titleJa: "孫悟空 VS クリリン",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Duel fraternel entre disciples de Tortue Géniale : Goku résiste à la saisie de sa queue qu'il a entraînée et élimine Krilin à grande vitesse (Manga, Tome 11, chap. 125–127).",
      location: "Île Papaya — 22e Tenkaichi Budōkai",
      opponentTokens: ["krilin"],
    },
    {
      slug: "goku-vs-tenshinhan-22e",
      title: "Son Goku vs Ten Shin Han (Finale du 22e Tournoi)",
      titleJa: "孫悟空 VS 天津飯",
      series: "DB",
      winnerName: "Ten Shin Han",
      climaxSummary:
        "Après le Kikōhō destructeur de Ten Shin Han, les deux combattants chutent hors du ring ; Goku heurte une camionnette une fraction de seconde avant son rival (Manga, Tome 11–12, chap. 128–134).",
      location: "Île Papaya — 22e Tenkaichi Budōkai",
      opponentTokens: ["tenshinhan"],
    },
  ],
  "piccolo-daimao": [
    {
      slug: "goku-vs-tambourine",
      title: "Son Goku vs Tambourine (Round 1 & Revanche)",
      titleJa: "孫悟空 VS タンバリン",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Vaincu affamé lors de sa première poursuite après la mort de Krilin, Goku retrouve ensuite Tambourine et le désintègre d'un Kaméhaméha (Manga, Tome 12, chap. 136–142).",
      location: "Forêt / Château royal",
      opponentTokens: ["tambourine"],
    },
    {
      slug: "goku-vs-piccolo-daimao-r1",
      title: "Son Goku vs Piccolo Daimaō (Round 1)",
      titleJa: "孫悟空 VS ピッコロ大魔王（1戦目）",
      series: "DB",
      winnerName: "Piccolo Daimaō",
      climaxSummary:
        "Le vieux Roi Démon arrête net le Kaméhaméha de Goku et le laisse pour mort avant d'obtenir la jeunesse éternelle (Manga, Tome 12–13, chap. 143–145).",
      location: "Plaine du Nord",
      opponentTokens: ["piccolodaimao", "round1"],
    },
    {
      slug: "goku-vs-drum-et-piccolo-daimao-r2",
      title: "Son Goku vs Drum & Piccolo Daimaō (Round 2)",
      titleJa: "孫悟空 VS ドラム・ピッコロ大魔王（決戦）",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Après avoir bu la Chōshinsui chez Karin, Goku pulvérise Drum en un coup puis transperce Piccolo Daimaō avec son dernier bras valide (Manga, Tome 14, chap. 154–161).",
      location: "Château Central",
      opponentTokens: ["drum", "piccolodaimao"],
    },
  ],
  "tournament-23": [
    {
      slug: "goku-vs-chichi-23e",
      title: "Son Goku vs Chichi (Quart de finale)",
      titleJa: "孫悟空 VS チチ",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Goku éjecte la jeune femme par l'onde de choc de son poing, découvre qu'elle est Chichi et accepte de l'épouser (Manga, Tome 15, chap. 171).",
      location: "Île Papaya — 23e Tenkaichi Budōkai",
      opponentTokens: ["chichi"],
    },
    {
      slug: "goku-vs-tenshinhan-23e",
      title: "Son Goku vs Ten Shin Han (Demi-finale)",
      titleJa: "孫悟空 VS 天津飯",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "En retirant ses vêtements lestés, Goku révèle sa véritable vitesse et contre le Shishin no Ken par le Taiyōken (Manga, Tome 15, chap. 176–179).",
      location: "Île Papaya — 23e Tenkaichi Budōkai",
      opponentTokens: ["tenshinhan"],
    },
    {
      slug: "goku-vs-piccolo-jr-23e",
      title: "Son Goku vs Piccolo Jr. / Ma Junior (Finale)",
      titleJa: "孫悟空 VS マジュニア（ピッコロ）",
      series: "DB",
      winnerName: "Son Goku",
      climaxSummary:
        "Au terme d'un duel apocalyptique où il dévoile le Super Kaméhaméha et le Bukūjutsu, Goku projette Piccolo hors du ring et remporte enfin le Tenkaichi Budōkai (Manga, Tome 16, chap. 182–194).",
      location: "Île Papaya — 23e Tenkaichi Budōkai",
      opponentTokens: ["piccolo", "majunior"],
    },
  ],
  saiyan: [
    {
      slug: "goku-piccolo-vs-raditz",
      title: "Son Goku & Piccolo vs Raditz",
      titleJa: "孫悟空・ピッコロ VS ラディッツ",
      series: "DBZ",
      winnerName: "Piccolo & Son Goku (sacrifice)",
      climaxSummary:
        "Goku immobilise son frère Raditz par derrière pour permettre au Makankōsappō de Piccolo de les transpercer tous les deux (Manga, Tome 17, chap. 199–203).",
      location: "Plaine rocheuse",
      opponentTokens: ["raditz"],
    },
    {
      slug: "goku-vs-nappa",
      title: "Son Goku vs Nappa (« Plus de 8 000 ! »)",
      titleJa: "孫悟空 VS ナッパ",
      series: "DBZ",
      winnerName: "Son Goku",
      climaxSummary:
        "De retour du monde de Kaiō avec plus de 8 000 de puissance, Goku humilie Nappa et brise son élan avec son premier Kaiōken (Manga, Tome 19, chap. 224–226).",
      location: "Terre — Plaine dévastée",
      opponentTokens: ["nappa"],
    },
    {
      slug: "goku-vs-vegeta-terre",
      title: "Son Goku vs Vegeta (Duel des Saiyans)",
      titleJa: "孫悟空 VS ベジータ",
      series: "DBZ",
      winnerName: "Terriens (Goku, Gohan, Krilin, Yajirobe)",
      climaxSummary:
        "Goku repousse le Canon Garric de Vegeta grâce au Kaiōken ×4, résiste ensuite à Vegeta Ōzaru puis confie le Genkidama à Krilin et Gohan (Manga, Tome 19–20, chap. 227–240).",
      location: "Terres rocheuses",
      opponentTokens: ["vegeta"],
    },
  ],
  namek: [
    {
      slug: "goku-vs-recoom-burter-jeice",
      title: "Son Goku vs Recoom, Burter & Jeice",
      titleJa: "孫悟空 VS リクーム・バータ・ジース",
      series: "DBZ",
      winnerName: "Son Goku",
      climaxSummary:
        "À peine posé sur Namek après son entraînement à 100 G, Goku met K.O. Recoom d'un seul coup au ventre puis surclasse Burter et Jeice (Manga, Tome 24, chap. 279–282).",
      location: "Planète Namek",
      opponentTokens: ["recoom", "burter", "jeice", "commando"],
    },
    {
      slug: "goku-vs-ginyu",
      title: "Son Goku vs Capitaine Ginyu (Échange de corps)",
      titleJa: "孫悟空 VS ギニュー隊長",
      series: "DBZ",
      winnerName: "Son Goku (corps récupéré)",
      climaxSummary:
        "Ginyu utilise le Body Change pour voler le corps de Goku à 180 000, mais ne parvient pas à l'exploiter et finit piégé dans une grenouille namek (Manga, Tome 24–25, chap. 283–289).",
      location: "Planète Namek",
      opponentTokens: ["ginyu"],
    },
  ],
  saga_freezer: [
    {
      slug: "goku-kaioken-vs-freezer",
      title: "Son Goku (Kaiōken ×20 & Genkidama) vs Freezer",
      titleJa: "孫悟空 VS フリーザ（最終形態）",
      series: "DBZ",
      winnerName: "Indécis (prélude au Super Saiyan)",
      climaxSummary:
        "Goku tente le tout pour le tout avec le Kaiōken ×20 puis un Genkidama planétaire, mais Freezer survit et assassine Krilin (Manga, Tome 26–27, chap. 307–317).",
      location: "Planète Namek",
      opponentTokens: ["freezer", "kaioken", "genkidama"],
    },
    {
      slug: "goku-ssj-vs-freezer-100",
      title: "Son Goku (Super Saiyan) vs Freezer (100 %)",
      titleJa: "超サイヤ人孫悟空 VS フルパワーフリーザ",
      series: "DBZ",
      winnerName: "Son Goku (Super Saiyan)",
      climaxSummary:
        "Éveillé en Super Saiyan légendaire, Goku domine Freezer à 100 % sur Namek agonisante et le tranche involontairement par ses propres disques (Manga, Tome 27–28, chap. 317–328).",
      location: "Planète Namek en fusion",
      opponentTokens: ["freezer", "supersaiyan", "100"],
    },
  ],
  retour_sur_terre: [
    {
      slug: "goku-vs-trunks-futur",
      title: "Son Goku vs Trunks du Futur (Test à l'épée)",
      titleJa: "孫悟空 VS 未来トランクス",
      series: "DBZ",
      winnerName: "Match amical (avantage Goku)",
      climaxSummary:
        "De retour de Yardrat, Goku pare tous les coups d'épée de Trunks Super Saiyan avec un seul doigt imprégné de ki et démontre le Shunkan Idō (Manga, Tome 28, chap. 334–336).",
      location: "Plaine du Nord",
      opponentTokens: ["trunks"],
    },
  ],
  androids: [
    {
      slug: "goku-vs-c19",
      title: "Son Goku vs C-19 (Crise cardiaque)",
      titleJa: "孫悟空 VS 人造人間19号",
      series: "DBZ",
      winnerName: "C-19 (interruption par maladie)",
      climaxSummary:
        "Affaibli par le virus cardiaque qui frappe en plein combat, Goku s'effondre face à C-19 jusqu'à l'arrivée de Vegeta Super Saiyan (Manga, Tome 29, chap. 341–343).",
      location: "Île d'Amenbo / Canyons",
      opponentTokens: ["c19", "19"],
    },
  ],
  cell: [
    {
      slug: "goku-vs-cell-parfait",
      title: "Son Goku (SSJ Full Power) vs Cell Parfait (Cell Games)",
      titleJa: "孫悟空 VS 完全体セル",
      series: "DBZ",
      winnerName: "Abandon tactique de Goku (passage à Gohan)",
      climaxSummary:
        "Goku livre un duel d'une intensité maximale contre Cell Parfait et pulvérise le haut de son corps grâce au Kaméhaméha Instantané avant de céder sa place à Gohan (Manga, Tome 34, chap. 398–403).",
      location: "Arène des Cell Games",
      opponentTokens: ["cell"],
    },
  ],
  "great-saiyaman": [
    {
      slug: "goku-vs-paikuhan",
      title: "Son Goku vs Paikuhan (Finale du Tournoi de l'Au-delà)",
      titleJa: "孫悟空 VS パイクーハン",
      series: "DBZ",
      winnerName: "Son Goku (ex-aequo hors-limite)",
      climaxSummary:
        "Dans l'anime DBZ (ép. 198–199), Goku déploie le Super Kaiōken et éjecte Paikuhan avec un Kaméhaméha téléporté après avoir percé la faille de la Thunder Flash.",
      location: "Planète du Grand Kaïō",
      opponentTokens: ["paikuhan"],
    },
  ],
  buu: [
    {
      slug: "goku-vs-yakon",
      title: "Son Goku vs Yakon (Vaisseau de Babidi — Niveau 2)",
      titleJa: "孫悟空 VS ヤコン",
      series: "DBZ",
      winnerName: "Son Goku",
      climaxSummary:
        "Attiré dans les ténèbres sur la planète des Ténèbres par Babidi, Goku détecte Yakon grâce aux déplacements d'air, puis passe brièvement en Super Saiyan pour gaver le monstre de lumière jusqu'à le faire exploser (Manga, Tome 38, chap. 451 · DBZ ép. 223).",
      location: "Vaisseau de Babidi — Niveau 2",
      opponentTokens: ["yakon"],
    },
    {
      slug: "goku-vs-majin-vegeta",
      title: "Son Goku (SSJ2) vs Majin Vegeta (SSJ2)",
      titleJa: "孫悟空 VS 魔人ベジータ",
      series: "DBZ",
      winnerName: "Match interrompu (assaut traître de Vegeta)",
      climaxSummary:
        "Envahi par la marque de Babidi, Vegeta provoque Goku à un duel à pleine puissance en Super Saiyan 2 qui libère l'énergie nécessaire au réveil de Majin Buu (Manga, Tome 38–39, chap. 458–463 · DBZ ép. 229–232).",
      location: "Plateau rocheux",
      opponentTokens: ["majinvegeta"],
    },
    {
      slug: "goku-ssj3-vs-majin-buu",
      title: "Son Goku (Super Saiyan 3) vs Majin Buu (Gros Buu)",
      titleJa: "超サイヤ人3孫悟空 VS 魔人ブウ",
      series: "DBZ",
      winnerName: "Match nul (repli stratégique de Goku)",
      climaxSummary:
        "Pour laisser à Trunks le temps de récupérer le Dragon Radar, Goku révèle pour la première fois le Super Saiyan 3 sur Terre et tient tête à Majin Buu au prix d'un raccourcissement brutal de son séjour terrestre (Manga, Tome 40, chap. 474–476 · DBZ ép. 245).",
      location: "Ciel au-dessus de la Capitale de l'Ouest",
      opponentTokens: ["grosbuu", "majinboo"],
    },
    {
      slug: "goku-vs-super-buu-anneau",
      title: "Son Goku vs Super Buu (Gotenks / Gohan absorbé)",
      titleJa: "孫悟空 VS 悪の魔人ブウ",
      series: "DBZ",
      winnerName: "Fusion en Vegetto",
      climaxSummary:
        "Ressuscité par le doyen des Kaïōshin, Goku tranche Super Buu (Gotenks) à distance avec un Kienzan puis affronte brièvement Super Buu dans l'attente de convaincre Vegeta d'utiliser les Potara (Manga, Tome 42, chap. 502–503).",
      location: "Plaines dévastées",
      opponentTokens: ["superbuugotenks"],
    },
    {
      slug: "vegetto-vs-super-buu-gohan",
      title: "Vegetto (Super Vegetto) vs Super Buu (Gohan absorbé)",
      titleJa: "ベジット VS アルティメット悟飯吸収ブウ",
      series: "DBZ",
      winnerName: "Vegetto (absorption volontaire)",
      climaxSummary:
        "Né de la fusion Potara entre Goku et Vegeta, Vegetto ridiculise Super Buu (Gohan absorbé) et se laisse volontairement absorber avec une barrière de ki pour secourir ses proches (Manga, Tome 42, chap. 504–507).",
      location: "Terres rocheuses",
      opponentTokens: ["vegetto"],
    },
    {
      slug: "goku-vegeta-vs-copies-gohan-gotenks-piccolo",
      title: "Son Goku & Vegeta vs Copies de Gohan Ultime, Gotenks SSJ3 & Piccolo",
      titleJa: "悟空・ベジータ VS ブウ体内の偽悟飯・ゴテンクス・ピッコロ",
      series: "DBZ (Anime)",
      winnerName: "Son Goku & Vegeta",
      climaxSummary:
        "À l'intérieur du corps de Majin Buu (DBZ ép. 274–275), Goku et Vegeta affrontent les répliques mentales de Gohan Ultime, Gotenks SSJ3 et Piccolo avant de découvrir les véritables alliés prisonniers dans les cocons.",
      location: "Organisme interne de Majin Buu",
      opponentTokens: ["copies", "gohanultime"],
    },
    {
      slug: "goku-vegeta-vs-super-buu-interne",
      title: "Son Goku & Vegeta vs Super Buu (Dans son corps)",
      titleJa: "悟空・ベジータ VS ブウ（体内決戦）",
      series: "DBZ",
      winnerName: "Son Goku & Vegeta (évasion réussie)",
      climaxSummary:
        "Super Buu se matérialise dans son propre organisme pour écraser Goku et Vegeta ; Vegeta arrache alors le cocon du Gros Buu, déclenchant la régression vers Kid Buu (Manga, Tome 42, chap. 507 · DBZ ép. 276).",
      location: "Tête / Organisme de Majin Buu",
      opponentTokens: ["danssoncorps", "superbuuinterne"],
    },
    {
      slug: "goku-vegeta-vs-kid-buu",
      title: "Son Goku (SSJ3), Vegeta & Mr. Buu vs Kid Buu",
      titleJa: "孫悟空・ベジータ VS 魔人ブウ（純粋）",
      series: "DBZ",
      winnerName: "Son Goku (Super Genkidama)",
      climaxSummary:
        "Au Kaiōshinkai, Goku SSJ3 livre son ultime combat contre le Buu originel, puis réunit l'énergie de la Terre, de Namek et de l'Autre Monde dans le Super Genkidama pour le désintégrer (Manga, Tome 42, chap. 509–517).",
      location: "Kaiōshinkai (Planète des Kaïōshin)",
      opponentTokens: ["kidbuu", "buupur"],
    },
  ],
  "end-of-z": [
    {
      slug: "goku-vs-oob-28e-tenkaichi",
      title: "Son Goku vs Oob (28e Tenkaichi Budōkai — End of Z)",
      titleJa: "孫悟空 VS ウーブ（第28回天下一武道会）",
      series: "DBZ",
      winnerName: "Match interrompu (départ pour l'entraînement d'Oob)",
      climaxSummary:
        "Dix ans après Majin Buu (An 784), Goku provoque volontairement Oob pour réveiller le ki dormant du réincarné de Kid Buu, échange des coups à jeu égal puis quitte le tournoi avec lui pour devenir son maître (Manga, Tome 42, chap. 518–519 · DBZ ép. 289–291).",
      location: "Île Papaya — 28e Tenkaichi Budōkai",
      opponentTokens: ["oob", "uub"],
    },
  ],
  god: [
    {
      slug: "goku-vs-beerus-bog",
      title: "Son Goku (SSJ3 puis Super Saiyan God) vs Beerus",
      titleJa: "孫悟空 VS 破壊神ビルス",
      series: "DBS",
      winnerName: "Beerus",
      climaxSummary:
        "Écrasé en SSJ3 chez Kaiō, Goku accède au Super Saiyan God grâce au rituel des cinq autres Saiyans et tient tête au Dieu de la Destruction jusqu'en orbite avant de s'avouer vaincu (Film BoG / DBS ép. 5–14).",
      location: "Planète de Kaiō & Orbite terrestre",
      opponentTokens: ["beerus"],
    },
  ],
  "golden-frieza": [
    {
      slug: "goku-ssb-vs-golden-freezer",
      title: "Son Goku (Super Saiyan Blue) vs Golden Freezer",
      titleJa: "超サイヤ人ブルー孫悟空 VS ゴールデンフリーザ",
      series: "DBS",
      winnerName: "Son Goku",
      climaxSummary:
        "Goku SSB survit au pic initial de Golden Freezer dont l'endurance s'effondre ; après le tir traître de Sorbet et la destruction de la Terre, Whis remonte le temps de 3 minutes pour laisser Goku anéantir Freezer (Film FnF / DBS ép. 24–27).",
      location: "Canyon côtier",
      opponentTokens: ["freezer", "golden"],
    },
  ],
  champa: [
    {
      slug: "goku-vs-botamo-frost-hit",
      title: "Son Goku vs Botamo, Frost & Hit (Tournoi U6 vs U7)",
      titleJa: "孫悟空 VS ボタモ・フロスト・ヒット",
      series: "DBS",
      winnerName: "Hit (abandon tactique de Goku)",
      climaxSummary:
        "Goku éjecte Botamo, se fait piéger par l'aiguille empoisonnée de Frost puis revient affronter Hit avec le Super Saiyan Blue Kaiōken ×10 pour contrer le Tokitobashi (DBS chap. 7–13 / ép. 32–40).",
      location: "Planète Sans Nom",
      opponentTokens: ["botamo", "frost", "hit"],
    },
  ],
  "future-trunks": [
    {
      slug: "goku-vs-goku-black-zamasu",
      title: "Son Goku & Vegeta vs Goku Black & Zamasu (et Vegetto Blue)",
      titleJa: "孫悟空 VS ゴクウブラック・ザマス",
      series: "DBS",
      winnerName: "Trunks / Zeno (timeline effacée)",
      climaxSummary:
        "Goku affronte Goku Black dès son irruption dans le présent, puis retourne dans le futur où il emploie le Mafūba (anime), le Hakai imparfait (manga) et fusionne en Vegetto Blue contre Fusion Zamasu (DBS ép. 50–67).",
      location: "Capitale de l'Ouest du Futur",
      opponentTokens: ["black", "zamasu", "vegetto"],
    },
  ],
  "tournament-of-power": [
    {
      slug: "goku-vs-caulifla-kale-kefla",
      title: "Son Goku (SSJ2 / SSJG / UI Sign) vs Caulifla, Kale & Kefla",
      titleJa: "孫悟空 VS カリフラ・ケール・ケフラ",
      series: "DBS",
      winnerName: "Son Goku (Anime) / Gohan vs Kefla (Manga)",
      climaxSummary:
        "Dans l'anime DBS (ép. 113–116), Goku affronte Caulifla et Kale puis déclenche l'Ultra Instinct Sign contre Kefla SSJ2 et la sort d'un Kaméhaméha glissé sur son rayon.",
      location: "Arène du Monde du Vide",
      opponentTokens: ["kefla", "caulifla", "kale"],
    },
    {
      slug: "goku-freezer-c17-vs-jiren",
      title: "Son Goku (Ultra Instinct / MUI) & Alliés vs Jiren",
      titleJa: "孫悟空（身勝手の極意）VS ジレン",
      series: "DBS",
      winnerName: "Univers 7 (Goku, Freezer & C-17)",
      climaxSummary:
        "Poussé dans ses derniers retranchements, Goku éveille l'Ultra Instinct Sign puis l'Ultra Instinct Maîtrisé contre Jiren, avant une double charge finale avec Golden Freezer sous le regard de C-17 (DBS ép. 109–131).",
      location: "Arène du Monde du Vide",
      opponentTokens: ["jiren"],
    },
  ],
  broly: [
    {
      slug: "goku-gogeta-vs-broly",
      title: "Son Goku, Vegeta puis Gogeta (SSB) vs Broly",
      titleJa: "孫悟空・ゴジータ VS ブロリー",
      series: "DBS",
      winnerName: "Gogeta (vœu de Cheelai)",
      climaxSummary:
        "Goku utilise le God Bind en SSJG puis lutte en Blue avant de fuir avec Vegeta pour réaliser la fusion Metamol (Gogeta) et submerger Broly Full Power (Film DBS: Broly).",
      location: "Continent glacé",
      opponentTokens: ["broly", "gogeta"],
    },
  ],
  moro: [
    {
      slug: "goku-vs-moro-73",
      title: "Son Goku (Ultra Instinct Maîtrisé) vs Moro-73",
      titleJa: "孫悟空（身勝手の極意）VS モロ",
      series: "DBS (Manga)",
      winnerName: "Son Goku",
      climaxSummary:
        "Sur Nouvelle Namek puis sur Terre après le sacrifice de Merus, Goku active l'Ultra Instinct Maîtrisé à volonté et déploie un avatar de ki géant pour briser le cristal de Moro (DBS Manga, chap. 44–66).",
      location: "Nouvelle Namek & Terre",
      opponentTokens: ["moro"],
    },
  ],
  granolah: [
    {
      slug: "goku-vs-granolah-gas",
      title: "Son Goku (True UI) vs Granolah & Gas",
      titleJa: "孫悟空 VS グラノラ・ガス",
      series: "DBS (Manga)",
      winnerName: "Interrompu par Black Freezer",
      climaxSummary:
        "Goku affronte Granolah sur la planète Céréale, découvre la voix de Bardock dans son scouter et forge son Véritable Ultra Instinct contre Gas avant l'arrivée soudaine de Black Freezer (DBS Manga, chap. 72–87).",
      location: "Planète Céréale",
      opponentTokens: ["granolah", "gas", "blackfreezer"],
    },
  ],
  "super-hero": [
    {
      slug: "goku-vs-vegeta-et-gohan-beast",
      title: "Son Goku vs Vegeta (Planète de Beerus) & Gohan Beast",
      titleJa: "孫悟空 VS ベジータ・孫悟飯ビースト",
      series: "DBS (Manga)",
      winnerName: "Vegeta (base) / Match amical vs Gohan",
      climaxSummary:
        "Goku s'incline face à Vegeta en combat pur sans transformations sur la planète de Beerus, puis teste la forme Beast de Gohan sur Terre en Ultra Instinct Maîtrisé (DBS Manga, chap. 90–103).",
      location: "Planète de Beerus",
      opponentTokens: ["vegeta", "gohan", "beast"],
    },
  ],
  "gt-black-star": [
    {
      slug: "goku-gt-vs-ledgic-rild",
      title: "Son Goku (Mini) vs Ledgic & Général Rild (Hyper Méga Rild)",
      titleJa: "孫悟空 VS レジック・リルド将軍",
      series: "DBGT",
      winnerName: "Son Goku",
      climaxSummary:
        "Rajeuni par Pilaf, Goku parcourt la galaxie pour réunir les Black Star Dragon Balls, vainc le mercenaire Ledgic puis affronte les trois formes du Général Rild sur la planète M-2 (DBGT, ép. 4–22).",
      location: "Planète Imegga & Planète M-2",
      opponentTokens: ["ledgic", "rild"],
    },
  ],
  "gt-baby": [
    {
      slug: "goku-ssj4-vs-baby-vegeta",
      title: "Son Goku (Super Saiyan 4) vs Baby Vegeta (Golden Ōzaru)",
      titleJa: "超サイヤ人4孫悟空 VS ベビーベジータ",
      series: "DBGT",
      winnerName: "Son Goku (Super Saiyan 4)",
      climaxSummary:
        "Éveillé en Golden Ōzaru puis en Super Saiyan 4 grâce aux larmes de Pan devant la Terre pleine, Goku domine Baby Vegeta et le pulvérise d'un 10x Kaméhaméha jusque dans le Soleil (DBGT, ép. 29–39).",
      location: "Planète Tsuful",
      opponentTokens: ["baby"],
    },
  ],
  "gt-super-17": [
    {
      slug: "goku-gt-vs-super-c17",
      title: "Son Goku (SSJ4) & C-18 vs Super C-17",
      titleJa: "孫悟空・18号 VS 超17号",
      series: "DBGT",
      winnerName: "Son Goku & C-18",
      climaxSummary:
        "Super C-17 absorbe toutes les attaques énergétiques de Goku SSJ4 ; avec l'aide de C-18 qui le distrait, Goku profite de sa vulnérabilité pendant l'absorption pour le transpercer du Ryūken et du Kaméhaméha (DBGT, ép. 44–47).",
      location: "Terre",
      opponentTokens: ["superc17", "c17"],
    },
  ],
  "gt-shadow-dragons": [
    {
      slug: "goku-ssj4-vs-dragons-malefiques",
      title: "Son Goku (SSJ4) & Gogeta SSJ4 vs Suu, San & Omega Shenron",
      titleJa: "超サイヤ人4孫悟空・ゴジータ VS 邪悪龍・一星龍",
      series: "DBGT",
      winnerName: "Son Goku (Genkidama Universel)",
      climaxSummary:
        "Après ses duels contre Suu et San Shenron, Goku fusionne avec Vegeta en Gogeta SSJ4, puis rassemble le ki de tout l'univers dans un ultime Genkidama pour détruire Omega Shenron (DBGT, ép. 55–64).",
      location: "Cratère d'une métropole terrestre",
      opponentTokens: ["shenron", "omega", "suu", "san", "gogeta"],
    },
  ],
  daima: [
    {
      slug: "goku-daima-vs-glorio-tamagami-3",
      title: "Son Goku (Mini) vs Glorio & Tamagami Numéro Trois",
      titleJa: "孫悟空（ミニ）VS グロリオ・タマガミ・ナンバー・スリー",
      series: "DB Daima",
      winnerName: "Son Goku (Mini)",
      climaxSummary:
        "Rajeuni par le vœu de Gomah, Goku utilise le Nyoibō pour tester Glorio puis bat Tamagami Numéro Trois en Super Saiyan afin de remporter la Dragon Ball à 3 étoiles (Dragon Ball Daima).",
      location: "Troisième Monde des Démons",
      opponentTokens: ["glorio", "tamagami"],
    },
    {
      slug: "goku-ssj4-daima-vs-gomah",
      title: "Son Goku (SSJ4) & Alliés vs Roi Gomah (Troisième Œil)",
      titleJa: "超サイヤ人4孫悟空 VS ゴマー大王",
      series: "DB Daima",
      winnerName: "Son Goku & Majin Kuu",
      climaxSummary:
        "Grâce à la magie de Neva puis au retour à sa taille adulte par Porunga, Goku débloque le Super Saiyan 4 et repousse Gomah d'un Kaméhaméha pendant que Majin Kuu retire le Troisième Œil Maléfique (Dragon Ball Daima).",
      location: "Premier Monde des Démons",
      opponentTokens: ["gomah"],
    },
  ],
};

function normalizeToken(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Merges DB `variantBattles` with missing canonical/anime/databook Goku battles
 * for the selected saga so no major confrontation is missing from the History rail.
 */
export function mergeGokuSagaBattles({
  characterSlug,
  sagaSlug,
  existingBattles,
}: {
  characterSlug: string;
  sagaSlug: string | null | undefined;
  existingBattles: readonly CharacterBattle[];
}): CharacterBattle[] {
  const s = (sagaSlug ?? "").toLowerCase();
  if (!s) return [...existingBattles];

  const isMainGoku =
    characterSlug === "son-goku" ||
    characterSlug === "son-goku-dragon-ball-super" ||
    characterSlug === "son-goku-dragon-ball-gt" ||
    characterSlug === "son-goku-dragon-ball-daima";
  if (!isMainGoku) return [...existingBattles];

  const seeds = GOKU_BATTLES_BY_SAGA[s] ?? [];
  if (seeds.length === 0) return [...existingBattles];

  const existingNormalized = existingBattles.map((b) => normalizeToken(`${b.slug} ${b.title}`));

  const merged: CharacterBattle[] = [...existingBattles];
  seeds.forEach((seed, idx) => {
    const seedNorm = normalizeToken(`${seed.slug} ${seed.title}`);
    const alreadyPresent = existingNormalized.some((norm) => {
      if (norm === seedNorm || norm.includes(normalizeToken(seed.slug))) return true;
      // Match when an existing DB battle explicitly covers the exact same opponent(s)
      return (
        seed.opponentTokens.length > 0 &&
        seed.opponentTokens.some((token) => norm.includes(normalizeToken(token)))
      );
    });
    if (alreadyPresent) return;

    merged.push({
      id: -(9700 + idx),
      slug: seed.slug,
      title: seed.title,
      titleJa: seed.titleJa,
      image: null,
      imageAlt: null,
      series: seed.series,
      winnerName: seed.winnerName,
      climaxSummary: seed.climaxSummary,
      location: seed.location,
    });
  });

  return merged;
}
