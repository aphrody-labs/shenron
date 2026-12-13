// SPDX-License-Identifier: Apache-2.0
/**
 * Extended curated technique dossiers covering all remaining canonical and
 * anime/movie-original (`☆`) techniques attested in Dragon Ball FR's official
 * guides (*Daizenshuu 7*, *Chōzenshū 4*, *Super Exciting Guide*).
 *
 * Pure & client-safe: merged into `TECHNIQUE_DOSSIER_PROFILES` in
 * `technique-citations.ts` with strict zero-duplicate invariants enforced by
 * `tests/technique-dossier.test.ts`.
 */
import type { TechniqueDossierProfile } from "./technique-citations";

export const EXTENDED_TECHNIQUE_PROFILES: readonly TechniqueDossierProfile[] = [
  {
    slugs: ["kamekameha"],
    ids: [144],
    jaHeadwords: ["かめかめ波"],
    searchTerms: ["かめかめ波", "Kamekameha"],
    school: "École Tortue (interprétation enfantine de Son Goten)",
    segClassification: "Technique de ki — Type basique (気功技 1 基本型)",
    segCategory: "ki-basic",
    mechanics:
      "Strictement identique dans son principe au Kamehameha de Son Goku : la différence de nom provient uniquement d'une erreur de prononciation de Son Goten au 25e Tenkaichi Budokai, immédiatement relevée par Trunks.",
    execution:
      "Même posture que le Kamehameha classique, exécutée par Goten pour contrer la vague d'énergie de Trunks lors de la finale junior.",
    strengthsAndLimits:
      "Dotée d'une puissance considérable pour un enfant de sept ans, mais le contrôle encore imparfait du ki de Goten lui fait détruire une partie du bâtiment principal du temple du tournoi.",
    citations: [
      {
        key: "kamekame-d7-126",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "孫悟天が第25回天下一武道会で使用した技。トランクスの気功波に対抗して発射した。悟空達が使うかめはめ波と同一の技であるが、名前の違いは、単なる悟天の勘違い、または言い間違いから発生したものである。この時そのことをトランクスより注意されている。悟天は、まだ気功波のコントロールが上手くできなかったため、この技で武道寺本殿の一部を破壊してしまうことになった。",
        romaji:
          "Son Goten ga dai nijūgo-kai Tenkaichi Budōkai de shiyō shita waza… Gokū-tachi ga tsukau Kamehameha to dōitsu no waza de aru ga, namae no chigai wa, tan naru Goten no kanchigai, mata wa iimachigai kara hassei shita mono de aru.",
        translationFr:
          "« Technique utilisée par Son Goten au 25e Tenkaichi Budokai pour contrer le kikoha de Trunks. Identique au Kamehameha de Son Goku, son nom vient d'une simple erreur de prononciation de Goten, que Trunks corrigea aussitôt. Maîtrisant encore mal son ki, Goten détruisit une partie du bâtiment principal du temple. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 126 · Chōzenshū 4, p. 141",
        sourceHref: "/wiki/databooks/4#planche-126",
      },
      {
        key: "kamekame-anime-dbz212",
        title: "Lapsus de Goten en finale junior",
        tier: "anime",
        speaker: "Son Goten & Trunks — Dragon Ball Z, épisode 212",
        quoteJa: "か…め…か…め…波――っ！！ — かめ「は」め波だろ！",
        romaji: "Ka… me… ka… me… Ha!! — Kame-« ha »-meha daro!",
        translationFr:
          "« Ka… me… ka… me… Ha !! — On dit Kame-HA-meha ! » — Trunks reprend Goten en plein combat du 25e Tenkaichi Budokai.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 212 · Manga Tome 37, chap. 434",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["kamehameha-x10", "10x-kamehameha"],
    ids: [136],
    jaHeadwords: ["10倍かめはめ波"],
    searchTerms: ["10倍かめはめ波", "Kamehameha x10"],
    school: "École Tortue — Variante Super Saiyan 4 ☆ (DBGT)",
    segClassification: "Technique dérivée du Kamehameha ☆ (DBGT)",
    segCategory: "ki-basic",
    animeOnly: true,
    mechanics:
      "Variante décuplée du Kamehameha employée par Son Goku en Super Saiyan 4 dans *Dragon Ball GT* (marquée ☆ dans *Chōzenshū 4*). Il concentre l'énergie dans ses deux paumes séparément avant de les unir pour projeter un rayon cramoisi d'une puissance dix fois supérieure au Kamehameha standard.",
    execution:
      "Goku forme deux sphères de ki distinctes dans chaque main, les fusionne au creux de ses paumes puis libère un faisceau rouge incandescent.",
    strengthsAndLimits:
      "Capable d'anéantir la plupart des adversaires de *DBGT*, mais Ū Shinron (le dragon aux 5 étoiles) parvient à le renvoyer grâce à son corps élastique de slime électrique.",
    citations: [
      {
        key: "kame10-c4-142",
        title: "Notice officielle (☆ DBGT) — Chōzenshū 4",
        tier: "databook",
        animeOnly: true,
        quoteJa:
          "10倍かめはめ波☆ かめはめ波 派生技。超サイヤ人4の悟空が放つ強化版かめはめ波。五星龍の柔らかいボディは超サイヤ人4悟空の10倍かめはめ波をもはね返す。",
        romaji:
          "Jūbai Kamehameha ☆ Kamehameha hasei-waza. Chō Saiya-jin 4 no Gokū ga hanatsu kyōka-ban Kamehameha.",
        translationFr:
          "« Kamehameha x10 ☆ — Technique dérivée du Kamehameha utilisée par Son Goku en Super Saiyan 4 dans *Dragon Ball GT*. *Chōzenshū 4* note que le corps souple de Ū Shinron parvient même à renvoyer ce Kamehameha x10. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 140 & p. 142",
        sourceHref: "/wiki/databooks/19#planche-142",
      },
    ],
  },
  {
    slugs: ["big-bang-kamehameha"],
    ids: [286],
    jaHeadwords: ["ビッグバンかめはめ波"],
    searchTerms: ["ビッグバンかめはめ波", "Big Bang Kamehameha"],
    school: "Fusion Métamol (Gogeta Super Saiyan 4 ☆)",
    segClassification: "Technique combinée ☆ (DBGT)",
    segCategory: "ki-basic",
    animeOnly: true,
    mechanics:
      "Technique combinée ultime de Gogeta Super Saiyan 4 fusionnant le Big Bang Attack de Vegeta et le Kamehameha de Son Goku en une vague d'énergie explosive dévastatrice.",
    execution:
      "Gogeta tend ses deux mains jointes vers l'avant (à la manière du Big Bang Attack) tout en concentrant la charge du Kamehameha, puis libère un torrent d'énergie concentrée.",
    strengthsAndLimits:
      "Inflige des dégâts catastrophiques à Yi Shinron (Li Shenron), mais la consommation colossale d'énergie accélère la fin de la fusion en Super Saiyan 4.",
    citations: [
      {
        key: "bbkame-c4-167",
        title: "Notice officielle (☆ DBGT) — Chōzenshū 4",
        tier: "databook",
        animeOnly: true,
        quoteJa: "ビッグバンかめはめ波☆ 系：気功 人：ゴジータ。",
        romaji: "Biggu Ban Kamehameha ☆ Kei: Kikō, Jin: Gojīta.",
        translationFr:
          "« Big Bang Kamehameha ☆ — Catégorie : Kikō — Utilisateur : Gogeta (*Dragon Ball GT*). Fusion des attaques signatures de Vegeta et Son Goku. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 167",
        sourceHref: "/wiki/databooks/19#planche-167",
      },
    ],
  },
  {
    slugs: ["neo-technique-du-loup", "shin-roga-fufuken"],
    ids: [337],
    jaHeadwords: ["新狼牙風風拳"],
    searchTerms: ["新狼牙風風拳", "Néo-technique du loup", "Nouveau Roga Fufu Ken"],
    school: "Style personnel de Yamcha — Perfectionnement École Tortue",
    segClassification: "Technique martiale — Type enchaînement (体術技 2 複合型)",
    segCategory: "martial-combo",
    mechanics:
      "Version perfectionnée de la Technique du loup développée par Yamcha après son rude entraînement auprès de Tortue Géniale. Sa vitesse et la netteté de ses frappes sont doublées (estimées à 10 coups par seconde contre 5 pour la version initiale).",
    execution:
      "Enchaînement ultra-rapide de coups de poing et de pied à la cadence doublée, conclu par une projection des deux paumes chargées de ki.",
    strengthsAndLimits:
      "Dévoilée au 22e Tenkaichi Budokai face à Tenshinhan ; malgré son gain de vitesse spectaculaire, elle ne suffit pas à percer la garde du disciple de l'École de la Grue.",
    citations: [
      {
        key: "neoroga-c4-175",
        title: "Notice officielle — Chōzenshū 4 & Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "亀仙人との厳しい修業により、狼牙風風拳がパワーアップ。技の切れやスピードが前にも増して数段鋭くなった。第22回天下一武道会の天津飯との試合で出した技だが、あまり有効ではなかった。新狼牙風風拳：1秒間に10発（推定）。",
        romaji:
          "Kame Sennin to no kibishii shugyō ni yori, Rōga Fūfūken ga pawā appu. Waza no kire ya supīdo ga mae ni mo mashite sūdan surudoku natta.",
        translationFr:
          "« Grâce au rude entraînement de Tortue Géniale, la Technique du loup gagna en puissance, devenant nettement plus acérée et rapide (estimée à 10 coups/seconde dans le *Super Exciting Guide*). Utilisée contre Tenshinhan au 22e Tenkaichi Budokai, elle ne fut guère efficace. »",
        sourceLabel: "Chōzenshū 4, p. 175 · Super Exciting Guide, p. 84",
        sourceHref: "/wiki/databooks/19#planche-175",
      },
    ],
  },
  {
    slugs: ["recoom-eraser-gun"],
    ids: [201],
    jaHeadwords: ["リクームイレイザーガン"],
    searchTerms: ["リクームイレイザーガン", "Recoom Eraser Gun"],
    school: "Commando Ginyū (Recoom)",
    segClassification: "Technique de ki — Type concentré (気功技 5 集中型)",
    segCategory: "ki-focused",
    mechanics:
      "Attaque signature de Recoom consistant à inspirer profondément tout en concentrant le ki de son corps entier, puis à cracher par la bouche une masse gigantesque d'énergie capable de remodeler la surface d'une planète.",
    execution:
      "Recoom prend systématiquement une pose théâtrale, crie « Recoom Eraser Gun !! » et ouvre grand la bouche pour libérer un rayon massif à large diamètre.",
    strengthsAndLimits:
      "Puissance destructrice énorme (elle ravage le relief de Namek et pulvérise presque Vegeta), mais la pose et l'inspiration créent une grande ouverture que Son Goku exploite pour contre-attaquer d'un seul coup au ventre.",
    citations: [
      {
        key: "recoom-eg-c4-174",
        title: "Notice officielle — Chōzenshū 4 & Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "全身の気を体内にためながら息を吸い込み、かっこいいポージングを決めて、「リクームイレイザーガン!!」と叫び、口から気の塊を一気に吐き出す技。地面が消し飛んでしまい、星の形が変わるほどの絶大な破壊力を持つ。だが、技を出す際に大きなスキが生じるため、反撃をくらってしまうこともある。",
        romaji:
          "Zenshin no ki o tainai ni tamenagara iki o suikomi… kuchi kara ki no katamari o ikki ni hakidasu waza. Jimen ga keshitonde shimai, hoshi no katachi ga kawaru hodo no zetsudai na hakairyoku o motsu.",
        translationFr:
          "« Il inspire en concentrant le ki de tout son corps, prend une pose spectaculaire, crie « Recoom Eraser Gun !! » et crache d'un coup une masse de ki par la bouche. Sa puissance destructrice peut souffler le sol jusqu'à modifier la forme d'une planète, mais laisse une grande ouverture aux contre-attaques. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 174 · Super Exciting Guide, p. 79",
        sourceHref: "/wiki/databooks/19#planche-174",
      },
    ],
  },
  {
    slugs: ["recoom-kick"],
    ids: [202],
    jaHeadwords: ["リクームキック"],
    searchTerms: ["リクームキック", "Recoom Kick", "Kick Reacum"],
    school: "Commando Ginyū (Recoom)",
    segClassification: "Technique martiale (体術)",
    segCategory: "martial-combo",
    mechanics:
      "Charge fulgurante au corps-à-corps de Recoom délivrant un violent coup de genou lancé à pleine vitesse contre Vegeta sur Namek.",
    execution:
      "Recoom adopte obligatoirement sa pose de combat et crie « Recoom Kick !! » avant de foncer droit sur l'adversaire genou en avant.",
    strengthsAndLimits:
      "Impact physique brutal qui brise la garde de Vegeta, mais la mise en scène vocale annonce clairement l'assaut.",
    citations: [
      {
        key: "recoom-kick-c4-175",
        title: "Notice officielle — Chōzenshū 4 & Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "必ずポーズをして「リクームキック」と叫んでから攻撃する。超スピードでダッシュして、強烈なヒザげりを相手に食らわす。ベジータに放った技。",
        romaji:
          "Kanarazu pōzu o shite « Rikūmu Kikku » to sakende kara kōgeki suru. Chō-supīdo de dasshu shite, kyōretsu na hizageri o aite ni kurawasu.",
        translationFr:
          "« Il prend systématiquement une pose et crie « Recoom Kick » avant d'attaquer. Il fonce à toute vitesse et assène un violent coup de genou à l'adversaire. Technique utilisée contre Vegeta. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 175 · Daizenshuu 7, p. 159",
        sourceHref: "/wiki/databooks/19#planche-175",
      },
    ],
  },
  {
    slugs: ["attaque-volley-ball", "haikyuken"],
    ids: [175],
    jaHeadwords: ["排球拳"],
    searchTerms: ["排球拳", "Attaque volley-ball", "Haikyūken"],
    school: "École de la Grue (Tenshinhan)",
    segClassification: "Technique martiale — Enchaînement (体術)",
    segCategory: "martial-combo",
    mechanics:
      "Enchaînement acrobatique en trois temps mis au point par Tenshinhan pour achever un adversaire déjà affaibli, imitant les trois touches du volley-ball : réception, passe montante puis smash plongeant vers le sol.",
    execution:
      "Tenshinhan projette l'adversaire en l'air, le frappe en réception lorsqu'il redescend, le renvoie très haut d'une double frappe ascendante puis saute pour le smasher violemment au sol.",
    strengthsAndLimits:
      "Dévastatrice contre un adversaire sonné lors de la finale du 22e Tenkaichi Budokai, mais Son Goku parvient à encaisser l'impact et à contre-attaquer.",
    citations: [
      {
        key: "haikyu-d7-150",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "相当のダメージを食らった相手にとどめをさすとっておきの技。名前の由来の通り、バレーボールを模倣した3段階の攻撃を相手に仕掛ける。相手を空高く上げ、戻ってくるところをパンチングしてレシーブ。次に強烈な拳打を両手でお見舞いする下から突き上げるトス。最後にジャンプしてスナップをきかせたアタックをして相手を地面にたたきつける恐ろしい連続技。",
        romaji:
          "Sōtō no damēji o kuratta aite ni todome o sasu totteoki no waza. Barēbōru o mohō shita sandankai no kōgeki o aite ni shikakeru.",
        translationFr:
          "« Technique secrète destinée à achever un adversaire déjà affaibli. Elle imite le volley-ball en trois temps : projection dans les airs suivie d'une réception frappée, passe montante des deux mains puis smash final qui plaque violemment l'ennemi au sol. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 150 · Chōzenshū 4, p. 164",
        sourceHref: "/wiki/databooks/4#planche-150",
      },
    ],
  },
  {
    slugs: ["power-ball"],
    ids: [56],
    jaHeadwords: ["パワーボール"],
    searchTerms: ["パワーボール", "Power Ball"],
    school: "Technique Saiyan d'élite (Vegeta / Bardock)",
    segClassification: "Capacité spéciale Saiyan (能力)",
    segCategory: "special",
    mechanics:
      "Sphère lumineuse artificielle créée en mêlant son ki à l'oxygène atmosphérique pour émettre plus de 17 millions de zenos d'ondes Blutz, reproduisant l'effet d'une pleine lune afin de déclencher la transformation en Singe géant (Oozaru) sur n'importe quelle planète.",
    execution:
      "Le Saiyan forme une petite boule de ki dans sa paume, la projette haut dans le ciel et crie « Éclate et mêle-toi ! » pour illuminer le ciel de radiations Blutz.",
    strengthsAndLimits:
      "Multiplie par 10 la force de combat du Saiyan via la transformation Oozaru, mais créer la sphère consomme sensiblement son ki de base.",
    citations: [
      {
        key: "pball-d7-124",
        title: "Ondes Blutz & transformation Oozaru — Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "パワーボール【初】其之二百三十一【系】能力【人】ベジータ。ブルーツ波が1700万ゼノを越える時だけ尾が反応し、大猿へと変身する。戦闘力は人間のときに比べて10倍にも跳ね上がる。",
        romaji:
          "Pawā Bōru [Hatsu] Sono nihyaku-sanjūichi [Kei] Nōryoku [Jin] Bejīta. Burūtsu-ha ga sen-nanahyaku-man zeno o koeru toki dake o ga hannō shi, Ōzaru e to henshin suru.",
        translationFr:
          "« Power Ball [1re app.] Chap. 231 [Cat.] Capacité [Util.] Vegeta. Reproduit le seuil des 17 millions de zenos d'ondes Blutz faisant réagir la queue Saiyan pour déclencher la transformation en Oozaru (force de combat ×10). »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 124 & p. 152",
        sourceHref: "/wiki/databooks/4#planche-152",
      },
      {
        key: "pball-anime-dbz32",
        title: "Création de la lune artificielle face à Son Goku",
        tier: "anime",
        speaker: "Vegeta — Dragon Ball Z, épisode 32 / DB Kai, ép. 15",
        quoteJa: "はじけて混ざれ！！これでいつでも大猿になれるんだ！",
        romaji: "Hajikete mazare!! Kore de itsudemo Ōzaru ni narerun da!",
        translationFr:
          "« Éclate et mêle-toi !! Grâce à ça, je peux devenir un Singe géant n'importe quand ! »",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 32 · Manga Tome 20, chap. 231",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["barriere", "barrier"],
    jaHeadwords: ["バリヤー"],
    searchTerms: ["バリヤー", "Barrière", "Barrier"],
    school: "Technique défensive universelle (C-17, Cell, Vegetto)",
    segClassification: "Technique de ki — Type soutien offensif (気功技 7 攻撃サポート型)",
    segCategory: "ki-support",
    mechanics:
      "Mur sphérique de ki déployé tout autour du corps pour bloquer totalement les vagues d'énergie, les explosions ou les capacités d'absorption adverses.",
    execution:
      "L'utilisateur projette un champ de ki continu autour de lui ; C-17 l'utilise pour résister à la Grenade Infernale de Piccolo, et Vegetto s'en sert pour éviter d'être digéré lors de son absorption volontaire par Super Boo.",
    strengthsAndLimits:
      "Offre une défense intégrale à 360° mais ne possède pas de puissance offensive directe et cède si l'attaque adverse dépasse largement le ki engagé dans le bouclier.",
    citations: [
      {
        key: "barrier-seg-81",
        title: "Notice officielle — Super Exciting Guide & Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "バリヤー【初】其之三百六十七【系】気功【人】人造人間17号、セル、ベジット。気の壁を形成する攻撃サポート技。",
        romaji:
          "Bariyā [Hatsu] Sono sanbyaku-rokujūshichi [Kei] Kikō [Jin] Jinzōningen jūnana-gō, Seru, Bejitto. Ki no kabe o keisei suru kōgeki sapōto-waza.",
        translationFr:
          "« Barrière [1re app.] Chap. 367 [Util.] C-17, Cell, Vegetto. Technique de soutien consistant à former un mur de ki protecteur autour de soi. »",
        sourceLabel: "Daizenshuu 7, p. 151 · Super Exciting Guide, p. 81",
        sourceHref: "/wiki/databooks/6#planche-81",
      },
    ],
  },
  {
    slugs: ["epee-de-ki", "ki-no-ken", "spirit-sword"],
    jaHeadwords: ["気の剣"],
    searchTerms: ["気の剣", "Épée de ki", "Spirit Sword", "Lame de ki"],
    school: "Fusion Potara (Vegetto)",
    segClassification: "Technique de ki — Type métamorphose (気功技 3 変化型)",
    segCategory: "ki-morph",
    mechanics:
      "Technique de façonnage du ki propre à Vegetto qui allonge son énergie en une lame tranchante extensible depuis sa main, capable de transpercer et soulever Super Boo-Gohan à distance.",
    execution:
      "Vegetto concentre son ki autour de sa main tendue et l'étire instantanément en un sabre lumineux doré pour empaler ou trancher sa cible.",
    strengthsAndLimits:
      "Allonge surprenante et pouvoir perforant redoutable ; classée par le *Super Exciting Guide* aux côtés du Kienzan et du Galactica Donut parmi les techniques de type métamorphose du ki.",
    citations: [
      {
        key: "kisword-seg-77",
        title: "Notice officielle — Super Exciting Guide (Type métamorphose)",
        tier: "databook",
        quoteJa:
          "気の剣 初登場：34巻 其之五百四 使用者：ベジット。刀剣：先端で相手を刺す。鋭利な気で串刺し！",
        romaji:
          "Ki no Ken — Hatsu tōjō: 34-kan Sono gohyaku-yon, Shiyōsha: Bejitto. Tōken: sentan de aite o sasu. Eiri na ki de kushizashi!",
        translationFr:
          "« Épée de ki — 1re app. : chap. 504 — Utilisateur : Vegetto. Forme d'épée : transperce l'adversaire avec la pointe ; embroche d'un ki acéré ! »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 77",
        sourceHref: "/wiki/databooks/6#planche-77",
      },
    ],
  },
  {
    slugs: ["canon-de-ki", "kiai-ho", "kiaihou"],
    jaHeadwords: ["気合い砲"],
    searchTerms: ["気合い砲", "Canon de ki", "Canon de Kiai", "Kiai-hō"],
    school: "Maîtrise avancée du Kiai (Son Goku, Cell)",
    segClassification: "Technique de ki — Type kiai (気功技 2 気合い型)",
    segCategory: "ki-kiai",
    mechanics:
      "Projection d'une immense masse de ki invisible à très haute vitesse qui frappe et balaye l'adversaire sans qu'il puisse en voir la trajectoire.",
    execution:
      "Un geste sec de la main ou du poing projette une onde de pression invisible ; Son Goku l'emploie contre Freezer sur Namek.",
    strengthsAndLimits:
      "Quasi impossible à anticiper visuellement grâce à son invisibilité totale.",
    citations: [
      {
        key: "kiaiho-d7-128",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "目に見えない巨大な気の塊を発して相手を攻撃する。超スピードの気の塊が相手を襲い、吹き飛ばす技。悟空はナメック星で、フリーザと死闘をした際に使用した。",
        romaji:
          "Me ni mienai kyodai na ki no katamari o hasshite aite o kōgeki suru. Chō-supīdo no ki no katamari ga aite o osoi, fukitobasu waza.",
        translationFr:
          "« Projette une immense masse de ki invisible à très grande vitesse pour balayer l'adversaire. Utilisée par Son Goku lors de son combat acharné contre Freezer sur Namek. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 128 · Chōzenshū 4, p. 143",
        sourceHref: "/wiki/databooks/4#planche-128",
      },
    ],
  },
  {
    slugs: ["annulation-par-le-ki", "kiai-keshi"],
    jaHeadwords: ["気合い消し"],
    searchTerms: ["気合い消し", "Annulation par le ki", "Annulation par Kiai"],
    school: "Maîtrise du Kiai (Tenshinhan, Son Goku)",
    segClassification: "Technique de ki — Type kiai (気功技 2 気合い型)",
    segCategory: "ki-kiai",
    mechanics:
      "Technique défensive dissipant instantanément une vague d'énergie adverse par la seule émission d'un kiai supérieur.",
    execution:
      "Un cri bref accompagné d'une libération de ki balaie et fait disparaître le rayon ennemi avant l'impact : Tenshinhan dissipe ainsi le Super Dodompa de Tao Pai Pai, et Goku annule le kikoha de Nappa.",
    strengthsAndLimits:
      "Exige un niveau de ki nettement supérieur à celui investi dans le tir adverse.",
    citations: [
      {
        key: "kiaikeshi-d7-128",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "気功系の技を、気合いを発するだけでかき消す技。天津飯は第23回天下一武道会で桃白白の放ったスーパーどどん波を、悟空はナッパの放った気功波を一瞬のうちに消した。",
        romaji:
          "Kikō-kei no waza o, kiai o hassuru dake de kakikesu waza. Tenshinhan wa dai nijūsan-kai Tenkaichi Budōkai de Taopaipai no hanatta Sūpā Dodonpa o, Gokū wa Nappa no hanatta kikōha o isshun no uchi ni keshita.",
        translationFr:
          "« Technique dissipant une attaque énergétique par la seule force du kiai. Tenshinhan annula ainsi le Super Dodompa de Tao Pai Pai au 23e Tenkaichi Budokai, et Son Goku le kikoha de Nappa en un instant. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 128 · Chōzenshū 4, p. 143",
        sourceHref: "/wiki/databooks/4#planche-128",
      },
    ],
  },
  {
    slugs: ["regard-de-ki", "kiai-gan"],
    jaHeadwords: ["気合い眼"],
    searchTerms: ["気合い眼", "Regard de ki", "Kiai oculaire"],
    school: "Kaïōshin de l'Est (imitée par Majin Boo)",
    segClassification: "Technique de ki — Type kiai (気功技 2 気合い型)",
    segCategory: "ki-kiai",
    mechanics:
      "Attaque invisible qui projette violemment l'adversaire d'un simple regard perçant chargé de kiai, sans aucun mouvement de bras.",
    execution:
      "Kaïōshin fixe sa cible d'un regard aigu pour déclencher une onde de choc invisible à distance ; Majin Boo (Bon) l'assimile instantanément après l'avoir subie une seule fois.",
    strengthsAndLimits:
      "Effet de surprise total, mais inefficace pour infliger des dégâts durables à un adversaire beaucoup plus puissant comme Majin Boo.",
    citations: [
      {
        key: "kiaigan-d7-128",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "鋭い眼光で相手を睨みつけることにより相手を吹き飛ばす技。目に見えない攻撃で、相手に不意打ちを喰らわすことができる。界王神の放った技を受けた魔人ブウ（善）は瞬時に体得し、まねして放ってみせた。",
        romaji:
          "Surudoi gankō de aite o niramitsukeru koto ni yori aite o fukitobasu waza… Kaiōshin no hanatta waza o uketa Majin Bū (Zen) wa shunji ni taitoku shi, mane shite hanatte miseta.",
        translationFr:
          "« Attaque invisible projetant l'adversaire d'un simple regard perçant, idéale pour surprendre. Après l'avoir subie de la part de Kaïōshin, Majin Boo (Bon) l'assimila instantanément et la reproduisit. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 128 · Chōzenshū 4, p. 143",
        sourceHref: "/wiki/databooks/4#planche-128",
      },
    ],
  },
  {
    slugs: ["rayon-oculaire", "rayons-oculaires", "kosengan"],
    ids: [354],
    jaHeadwords: ["光線眼"],
    searchTerms: ["光線眼", "Rayon oculaire", "Rayons oculaires", "Eye Beams"],
    school: "Capacité innée (Piccolo Daimaō, Piccolo, Tenshinhan, Freezer)",
    segClassification: "Capacité énergétique oculaire (能力)",
    segCategory: "ki-focused",
    mechanics:
      "Tir de fins rayons destructeurs directement depuis les pupilles en écarquillant les yeux. La puissance du faisceau est strictement proportionnelle à la force de l'utilisateur.",
    execution:
      "Sans geste des mains, le combattant fixe sa cible et projette deux rayons instantanés depuis ses yeux.",
    strengthsAndLimits:
      "Extrêmement rapide et difficile à anticiper car elle ne requiert aucune posture préalable.",
    notableVariants: [
      "Kōsengan classique (Piccolo Daimaō, Piccolo, Tenshinhan, Freezer)",
      "Frappe Oculaire Invisible / Glare (不可視の眼撃, Jiren — DBS ép. 109–111)",
    ],
    variantGuideQuotes: [
      {
        key: "var-kosengan-jiren-glare",
        variantName: "Frappe Oculaire Invisible (Jiren — DBS)",
        variantNameJa: "不可視の眼撃",
        quoteJa: "目だけで元気玉を押し返しているだと！？",
        translationFr:
          "« Il repousse le Genkidama rien qu'avec son regard !? » — Évolution cinétique invisible du rayon oculaire déployée par Jiren au Tournoi du Pouvoir pour repousser le Genkidama de l'Univers 7 et parer des assauts sans bouger un muscle.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 109–111",
        sourceHref: "/wiki/episodes",
      },
    ],
    citations: [
      {
        key: "kosengan-d7-136",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "目を見開き、鋭い眼光とともに瞳から破壊光線を発射して相手を攻撃する。威力は、使用者のパワーに比例する。生まれ持った能力をいかした攻撃。",
        romaji:
          "Me o mihiraki, surudoi gankō to tomo ni hitomi kara hakai kōsen o hassha shite aite o kōgeki suru. Iryoku wa, shiyōsha no pawā ni hirei suru.",
        translationFr:
          "« En écarquillant les yeux, l'utilisateur lance un rayon destructeur depuis ses pupilles avec un regard perçant. Sa puissance est proportionnelle à la force du pratiquant. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 136 · Chōzenshū 4, p. 149",
        sourceHref: "/wiki/databooks/4#planche-136",
      },
    ],
  },
  {
    slugs: ["arret-du-temps", "time-stop"],
    jaHeadwords: ["タイムストップ"],
    searchTerms: ["タイムストップ", "Arrêt du temps", "Time Stop"],
    school: "Commando Ginyū (Guldo)",
    segClassification: "Technique psychique spéciale (特殊)",
    segCategory: "special",
    mechanics:
      "Pouvoir psychique unique de Guldo lui permettant de figer totalement l'écoulement du temps pendant qu'il retient sa respiration, immobilisant ses adversaires en pleine attaque.",
    execution:
      "Guldo bloque son souffle et active sa télékinésie temporelle pour esquiver, se cacher ou préparer une attaque pendant que le monde entier reste figé.",
    strengthsAndLimits:
      "Les databooks soulignent deux faiblesses majeures : la durée d'arrêt reste brève (limitée par le souffle) et la dépense d'endurance est si forte qu'enchaîner la technique épuise Guldo avant ses adversaires.",
    citations: [
      {
        key: "timestop-d7-145",
        title: "Notice officielle & limites — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "グルドの特殊技。彼は自分の超能力で、時間を止めることができる。これにより、相手が攻撃を出したときに動きを止め、攻撃を避けたり、どこかに隠れ、敵の目をくらませたりできる。しかし、この技にも弱点があり、まず、あまり長い間止めていることができない。また、体力の消耗が激しく、連発すると先に力尽きてしまう。",
        romaji:
          "Gurudo no tokushu-waza. Kare wa jibun no chōnōryoku de, jikan o tomeru koto ga dekiru… Shikashi, amari nagai aida tomete iru koto ga dekinai. Mata, tairyoku no shōmō ga hageshiku, renpatsu suru to saki ni chikaratsukite shimau.",
        translationFr:
          "« Technique spéciale de Guldo qui arrête le temps grâce à ses pouvoirs psychiques. Elle comporte toutefois des faiblesses : il ne peut maintenir l'arrêt longtemps, et la dépense d'endurance est si forte qu'il s'épuise le premier s'il l'enchaîne. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 145 · Chōzenshū 4, p. 159",
        sourceHref: "/wiki/databooks/4#planche-145",
      },
    ],
  },
  {
    slugs: ["bakurikimaha"],
    jaHeadwords: ["爆力魔波"],
    searchTerms: ["爆力魔波", "Bakurikimaha"],
    school: "Clan Démon (Roi démon Piccolo)",
    segClassification: "Technique de ki démoniaque (気功)",
    segCategory: "ki-basic",
    mechanics:
      "Attaque dévastatrice du Roi démon Piccolo concentrant tout le ki de son corps dans ses poings serrés. La friction de son aura avec l'air environnant provoque des décharges électriques avant de projeter une vague capable de creuser un cratère abyssal.",
    execution:
      "Piccolo Daimaō serre les poings, accumule son aura crépitante puis libère l'explosion énergétique vers sa cible (infligeant de lourds dégâts à Son Goku).",
    strengthsAndLimits:
      "Puissance destructrice colossale, mais la phase d'accumulation rend l'utilisateur totalement sans défense et expose à une contre-attaque rapide.",
    citations: [
      {
        key: "bakuriki-d7-150",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "拳を握り、全身の気を両手に集め、相手めがけて放つ技。気を集積している間中、全身から闘気を発するため、まわりの大気と摩擦が生じ放電状態が起きる。その間、無防備状態になり大きな隙ができてしまい、相手に攻められやすい。この技は地中に巨大な穴を空けると同時に、食らった者をその奥深くまで飛ばしてしまうほどの威力をもつ。",
        romaji:
          "Kobushi o nigiri, zenshin no ki o ryōte ni atsume, aite megakete hanatsu waza… Sono aida, mubōbi jōtai ni nari ōkina suki ga dekite shimai, aite ni semerareyasui.",
        translationFr:
          "« Il serre les poings pour concentrer tout son ki dans ses deux mains ; la friction de son aura provoque des décharges électriques dans l'air. Bien qu'elle laisse une grande ouverture pendant la charge, sa puissance creuse un gouffre immense dans le sol et y projette sa cible. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 150 · Chōzenshū 4, p. 165",
        sourceHref: "/wiki/databooks/4#planche-150",
      },
    ],
  },
  {
    slugs: ["missiles-creve-creve", "renzoku-shine-shine-missile"],
    jaHeadwords: ["連続死ね死ねミサイル"],
    searchTerms: ["連続死ね死ねミサイル", "Missiles Crève-Crève", "Renzoku Shine Shine"],
    school: "Création originale de Gotenks Super Saiyan 3",
    segClassification: "Technique de ki en rafale (気功)",
    segCategory: "ki-basic",
    mechanics:
      "Salve continue de vagues d'énergie tirées par Gotenks en Super Saiyan 3 vers Majin Boo (Mal) au sol, avec une violence jugée capable de détruire la Terre elle-même.",
    execution:
      "En lévitation au-dessus de son adversaire, Gotenks mitraille sans interruption des rafales de kikoha qui creusent un cratère gigantesque.",
    strengthsAndLimits:
      "Couvre une zone immense à une cadence infernale, mais reste impuissante à éliminer définitivement Majin Boo grâce à sa régénération.",
    citations: [
      {
        key: "missile-d7-160",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "超サイヤ人3の状態で、連続して気功波を放つ攻撃。地球を壊しかねない勢いで、地面にある魔人ブウ(悪)に向けて放ち、巨大な穴まで開けた技。",
        romaji:
          "Chō Saiya-jin Surī no jōtai de, renzoku shite kikōha o hanatsu kōgeki. Chikyū o kowashikanenai ikioi de, jimen ni aru Majin Bū (Aku) ni mukete hanachi, kyodai na ana made aketa waza.",
        translationFr:
          "« Attaque consistant à tirer une salve continue de vagues de ki en Super Saiyan 3. Lancée avec une intensité capable de détruire la Terre vers Majin Boo (Mal) au sol, elle y creusa un immense cratère. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 160 · Chōzenshū 4, p. 175",
        sourceHref: "/wiki/databooks/4#planche-160",
      },
    ],
  },
  {
    slugs: ["gekitotsu-ultra-booboo-volleyball", "ultra-booboo-volleyball"],
    jaHeadwords: ["激突ウルトラブウブウバレーボール"],
    searchTerms: ["激突ウルトラブウブウバレーボール", "Ultra Booboo Volleyball"],
    school: "Technique combinée (Gotenks & Piccolo)",
    segClassification: "Technique martiale combinée (体術)",
    segCategory: "martial-combo",
    mechanics:
      "Attaque en duo exécutée par Gotenks et Piccolo contre Majin Boo (Mal) : le premier emprisonne l'ennemi en boule avec des Super Donuts en rafale et fait la passe, le second effectue la remise, et le premier smashe vers le sol.",
    execution:
      "Gotenks compresse Super Boo dans une sphère de ki de la taille d'un ballon de volley, l'envoie à Piccolo qui lui remet une passe parfaite, avant de l'écraser sur Terre d'un smash surpuissant.",
    strengthsAndLimits:
      "Projette violemment Majin Boo hors du Sanctuaire céleste ; *Daizenshuu 7* note avec humour que Piccolo s'est toutefois demandé s'il avait vraiment besoin de prêter main-forte à cette mise en scène.",
    citations: [
      {
        key: "booboo-volley-d7-135",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "ゴテンクスが魔人ブウ戦で出した技。ふたりの人間により出される。まずはひとり目が連続スーパードーナツで敵を封じ込めてパス、もうひとりがトスで返して、最後にひとり目の人がアタックする。ゴテンクスは、この技をピッコロと協力して出した。だが、ピッコロの心には、わざわざ自分が手を貸す必要があったのかという疑問が残った。",
        romaji:
          "Gotenkusu ga Majin Bū-sen de dashita waza. Futari no ningen ni yori dasareru… Daga, Pikkoro no kokoro ni wa, wazawaza jibun ga te o kasu hitsuyō ga atta no ka to iu gimon ga nokotta.",
        translationFr:
          "« Technique exécutée à deux contre Majin Boo : le premier enferme l'ennemi dans une rafale de Super Donuts et fait la passe, le second effectue la remise et le premier smashe. Gotenks l'exécuta avec Piccolo, lequel se demanda toutefois s'il avait vraiment besoin de lui prêter main-forte. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 135",
        sourceHref: "/wiki/databooks/4#planche-135",
      },
    ],
  },
  {
    slugs: ["dynamite-kick"],
    ids: [288],
    jaHeadwords: ["ダイナマイトキック"],
    searchTerms: ["ダイナマイトキック", "Dynamite Kick", "Dynamite Kiiick"],
    school: "Mr. Satan (reprise par Gotenks)",
    segClassification: "Technique martiale (体術)",
    segCategory: "martial-combo",
    mechanics:
      "Coup de pied sauté lancé après un sprint, censé posséder selon Mr. Satan une puissance comparable à une explosion de dynamite. Gotenks reprend exactement le même nom avec une puissance incomparablement supérieure.",
    execution:
      "Course d'élan suivie d'un coup de pied sauté direct vers le visage ou le torse de l'adversaire.",
    strengthsAndLimits:
      "Sans effet sur Cell sous le pied de Mr. Satan, mais redoutable lorsque Gotenks l'exécute contre Majin Boo.",
    citations: [
      {
        key: "dynamite-d7-145",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "ダッシュして強烈なジャンプキックを相手に食らわす技。ダイナマイトの爆発並の威力があるらしい。同じ名でも威力はゴテンクスの方がはるかに上。",
        romaji:
          "Dasshu shite kyōretsu na janpu kikku o aite ni kurawasu waza. Dainamaito no bakuhatsu nami no iryoku ga aru rashii. Onaji na demo iryoku wa Gotenkusu no hō ga haruka ni ue.",
        translationFr:
          "« Technique consistant à sprinter pour asséner un puissant coup de pied sauté. Elle aurait une puissance comparable à une explosion de dynamite ; bien qu'elle porte le même nom, celle de Gotenks est infiniment supérieure. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 145 · Chōzenshū 4, p. 158",
        sourceHref: "/wiki/databooks/4#planche-145",
      },
    ],
  },
  {
    slugs: ["final-shine-attack"],
    jaHeadwords: ["ファイナルシャインアタック"],
    searchTerms: ["ファイナルシャインアタック", "Final Shine Attack"],
    school: "Lignée Royale Saiyan (Vegeta ☆ DBGT)",
    segClassification: "Technique de ki ☆ (DBGT)",
    segCategory: "ki-basic",
    animeOnly: true,
    mechanics:
      "Nouvelle technique spéciale de Vegeta apparue dans *Dragon Ball GT* (marquée ☆ dans *Chōzenshū 4*), dotée d'un pouvoir destructeur officiellement supérieur au Final Flash.",
    execution:
      "Vegeta accumule son énergie verte dans une main (ou dans ses deux mains pour la version maximale) avant de projeter un rayon concentré.",
    strengthsAndLimits:
      "Bien que plus puissante que le Final Flash, elle reste sans effet contre Super C-17 qui absorbe l'énergie.",
    citations: [
      {
        key: "fshine-c4-168",
        title: "Notice officielle (☆ DBGT) — Chōzenshū 4",
        tier: "databook",
        animeOnly: true,
        quoteJa:
          "『ドラゴンボールGT』に登場したベジータの新必殺技。エネルギーを溜めて片手、あるいは両手から放つ光線。ファイナルフラッシュ以上の破壊力があるものの、超17号には通用しなかった。",
        romaji:
          "« Doragon Bōru Jītī » ni tōjō shita Bejīta no shin-hissatsuwaza… Fainaru Furasshu ijō no hakairyoku ga aru mono no, Chō-jūnana-gō ni wa tsūyō shinakatta.",
        translationFr:
          "« Nouvelle technique spéciale de Vegeta apparue dans *Dragon Ball GT*. Rayon projeté d'une ou deux mains après accumulation d'énergie : bien que dotée d'un pouvoir destructeur supérieur au Final Flash, elle resta sans effet sur Super C-17. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 168",
        sourceHref: "/wiki/databooks/19#planche-168",
      },
    ],
  },
  {
    slugs: ["attaque-d-extermination-de-l-humanite", "human-extinction-attack"],
    jaHeadwords: ["人類絶滅攻撃"],
    searchTerms: ["人類絶滅攻撃", "Attaque d'extermination de l'humanité"],
    school: "Majin Boo (Maléfique / Super Boo)",
    segClassification: "Technique de ki à tête chercheuse multiple (気功)",
    segCategory: "ki-guided",
    mechanics:
      "Pluie d'innombrables rayons de ki incurvés tirés d'une seule main depuis le Sanctuaire céleste par Super Boo pour traquer et exterminer chaque habitant de la Terre individuellement.",
    execution:
      "Super Boo lève un bras, recense la population terrestre par perception du ki et projette des milliards de faisceaux courbes qui s'abattent simultanément sur la planète.",
    strengthsAndLimits:
      "Anéantit la quasi-totalité de l'humanité en quelques secondes ; seuls Tenshinhan, Chaozu (par esquive), Mr. Satan et Bee (épargnés volontairement) y survivent sur Terre.",
    citations: [
      {
        key: "extinction-d7-141",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "ピッコロ達の気を追い、神の神殿に来た魔人ブウが出した技。片手より湾曲する気功波を無数に撃ちながら地上にいる人間を一掃した。この攻撃から逃れたのは、天津飯と餃子、そしてミスター・サターンとベエだけである。",
        romaji:
          "Pikkoro-tachi no ki o oi, Kami no Shinden ni kita Majin Bū ga dashita waza. Katate yori wankyoku suru kikōha o musū ni uchinagara chijō ni iru ningen o issō shita.",
        translationFr:
          "« Technique lancée par Majin Boo au Sanctuaire de Dieu : d'une seule main, il tira d'innombrables kikoha incurvés qui exterminèrent les humains sur Terre. Seuls Tenshinhan, Chaozu, Mr. Satan et Bee y échappèrent. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 141 · Chōzenshū 4, p. 154",
        sourceHref: "/wiki/databooks/4#planche-141",
      },
    ],
  },
  {
    slugs: ["regeneration", "saisei"],
    jaHeadwords: ["再生"],
    searchTerms: ["再生", "Régénération"],
    school: "Capacité biologique Namek / Cell / Majin Boo",
    segClassification: "Capacité de régénération (能力)",
    segCategory: "special",
    mechanics:
      "Faculté de reconstituer des membres ou organes détruits. *Daizenshuu 7* distingue clairement ses trois niveaux : les Nameks (Piccolo, Nail) se régénèrent tant que la tête reste intacte ; Cell se régénère tant que son noyau cérébral subsiste ; Majin Boo se reforme intégralement à partir d'un unique fragment tant qu'il n'est pas totalement désintégré.",
    execution:
      "Concentration intense de ki (accompagnée d'une dépense d'endurance notable chez Piccolo et Cell, mais quasi instantanée et sans fatigue chez Majin Boo).",
    strengthsAndLimits:
      "Chez Piccolo, la régénération consomme beaucoup d'énergie ; chez Cell, la destruction totale jusqu'à la dernière cellule (Kamehameha Père-Fils) ou pour Boo (Super Genkidama) l'empêche définitivement.",
    citations: [
      {
        key: "regen-d7-137",
        title: "Les trois niveaux de régénération — Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "自らの肉体を再生させる技。ナメック星人の特徴的な能力。頭部さえ残っていれば、どんな状態でも再生することが可能。セルにも継承されており、頭の核さえ残っていれば、いつでも再生することができる。それに対して魔人ブウは完全に消滅しない限り、たとえ肉片ひとつであろうと、完全に回復することができるのである。",
        romaji:
          "Mizukara no nikutai o saisei saseru waza. Namekku-seijin no tokuchōteki na nōryoku. Tōbu sae nokotte ireba… Seru ni mo keishō sarete ori, atama no kaku sae nokotte ireba… Majin Bū wa kanzen ni shōmetsu shinai kagiri, tatoe nikuhen hitotsu de arō to, kanzen ni kaifuku suru koto ga dekiru.",
        translationFr:
          "« Capacité caractéristique des Nameks permettant de se régénérer tant que la tête reste intacte. Héritée par Cell tant que son noyau crânien subsiste. Majin Boo, lui, peut se reconstituer totalement à partir d'un seul fragment de chair tant qu'il n'est pas entièrement annihilé. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 137",
        sourceHref: "/wiki/databooks/4#planche-137",
      },
    ],
  },
  {
    slugs: ["technique-de-paralysie", "kanashibari-no-jutsu"],
    jaHeadwords: ["金縛りの術"],
    searchTerms: ["金縛りの術", "Technique de paralysie", "Kanashibari"],
    school: "Techniques d'immobilisation (Général Blue, Chaozu, Jackie Chun, Guldo, Kaïōshin)",
    segClassification: "Technique spéciale (特殊)",
    segCategory: "special",
    mechanics:
      "Terme générique regroupant les techniques d'immobilisation dont le déclenchement varie selon chaque utilisateur : regard hypnotique (Général Blue), crampes abdominales télékinésiques (Chaozu), pression d'un point vital du front (Jackie Chun), télékinésie palmaire multiple (Guldo) ou emprise divine capable de figer Son Gohan Super Saiyan (Kaïōshin).",
    execution:
      "Dépend du praticien — contact visuel, mains tendues vers la cible ou frappe d'un point nerveux précis.",
    strengthsAndLimits:
      "Permet d'immobiliser même un adversaire plus fort (comme Gohan SSJ face à Kaïōshin), mais reste vulnérable à une distraction ou à une intervention extérieure.",
    citations: [
      {
        key: "kanashibari-c4-141",
        title: "Typologie par utilisateur — Chōzenshū 4 & Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "相手の身動きを封じる技。使用者により、出し方と効果がまったく違っている。ブルー将軍のものは、敵単体にのみ有効。相手に自分の目を見つめさせることで発動する。餃子は両手を前に突き出し、目標人物に腹痛を起こさせ、動きを止める。ジャッキー・チュンの技は、額の秘孔を突き、相手の運動神経をマヒさせてしまうというもの。グルドは、両手の先から発する念力でクリリンと孫悟飯の動きを止めた。また、界王神の技は、超サイヤ人になった悟飯でさえ、完全に身動きを取れなくさせてしまう強力な技であった。",
        romaji:
          "Aite no miugoki o fūjiru waza. Shiyōsha ni yori, dashikata to kōka ga mattaku chigatte iru…",
        translationFr:
          "« Technique bloquant les mouvements adverses, dont le mode opératoire diffère totalement selon l'utilisateur : regard (Général Blue), maux de ventre (Chaozu), point vital sur le front (Jackie Chun), télékinésie multiple (Guldo), ou emprise de Kaïōshin figeant même Son Gohan Super Saiyan. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 141 · Daizenshuu 7, p. 126",
        sourceHref: "/wiki/databooks/19#planche-141",
      },
    ],
  },
  {
    slugs: ["boxe-de-l-homme-ivre", "suiken"],
    jaHeadwords: ["酔拳"],
    searchTerms: ["酔拳", "Boxe de l'homme ivre", "Suiken"],
    school: "Arts martiaux classiques (Jackie Chun)",
    segClassification: "Technique martiale (体術)",
    segCategory: "martial-combo",
    mechanics:
      "Art martial consistant à simuler l'ivresse pour rendre chaque esquive et chaque frappe totalement imprévisible, privant l'adversaire de tout repère rythmique.",
    execution:
      "Jackie Chun titube, chancelle et esquive les coups de Son Goku par des mouvements désarticulés avant de contre-attaquer sous des angles inattendus.",
    strengthsAndLimits:
      "Neutralise le style classique de Goku au 21e Tenkaichi Budokai jusqu'à ce que ce dernier improvise le *Kyōken* (Poing du chien enragé) pour répondre à l'imprévisibilité par la férocité.",
    knownCounters: [
      {
        counterName: "Kyōken — Poing du chien enragé (狂拳)",
        howItWorks:
          "Technique improvisée sur place par Son Goku en finale du 21e Tenkaichi Budokai pour briser le rythme de la Boxe de l'homme ivre.",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 134",
        sourceHref: "/wiki/databooks/4#planche-134",
      },
    ],
    citations: [
      {
        key: "suiken-d7-141",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "酒に酔ったふりをして相手を攻撃する拳法。予想がつかない動きに、相手は攻撃チャンスを逃してしまった。第21回天下一武道会で悟空に出した技。",
        romaji:
          "Sake ni yotta furi o shite aite o kōgeki suru kenpō. Yosō ga tsukanai ugoki ni, aite wa kōgeki chansu o nogashite shimatta.",
        translationFr:
          "« Art martial consistant à feindre l'ivresse pour attaquer l'adversaire. Ses mouvements imprévisibles privèrent son opposant de toute occasion d'attaquer. Technique utilisée contre Goku au 21e Tenkaichi Budokai. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 141",
        sourceHref: "/wiki/databooks/4#planche-141",
      },
    ],
  },
  {
    slugs: ["technique-de-la-croix-celeste", "tenku-pekeji-ken"],
    jaHeadwords: ["天空×字拳"],
    searchTerms: ["天空×字拳", "Tenku Pekeji Ken", "Croix céleste"],
    school: "Style personnel de Nam",
    segClassification: "Technique martiale aérienne (体術)",
    segCategory: "martial-combo",
    mechanics:
      "Technique secrète de Nam consistant à bondir très haut dans les airs puis à plonger en piqué bras croisés en X : la vitesse de chute multiplie son poids par plusieurs dizaines pour délivrer un coup tranchant à la gorge.",
    execution:
      "Nam ferme les yeux au sommet de son saut pour faire le vide et endurcir son cœur, puis fond sans ralentir sur sa cible bras en croix.",
    strengthsAndLimits:
      "Quiconque encaisse l'impact reste inconscient pendant dix jours selon *Daizenshuu 7* ; Son Goku y échappe de justesse au 21e Tenkaichi Budokai.",
    citations: [
      {
        key: "tenku-d7-147",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "ナムが編み出した必殺技。空高くジャンプして腕を十字に組んで相手に向けて急降下突撃をする。落下速度により体重が数十倍にも増し、減速することなく相手の喉元にクロスチョップ。この技を喰らったものは、10日間は目を覚まさない。",
        romaji:
          "Namu ga amidashita hissatsuwaza. Sora takaku janpu shite ude o jūji ni kunde aite ni mukete kyūkōka totsugeki o suru… Kono waza o kuratta mono wa, tōkakan wa me o samasanai.",
        translationFr:
          "« Technique secrète inventée par Nam : il saute haut dans le ciel, croise les bras en X et plonge en piqué. La vitesse de chute multiplie son poids par plusieurs dizaines pour frapper la gorge ; quiconque l'encaisse ne se réveille pas avant dix jours. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 147 · Chōzenshū 4, p. 161",
        sourceHref: "/wiki/databooks/4#planche-147",
      },
    ],
  },
  {
    slugs: ["berceuse-du-bon-enfant", "yoiko-minminken"],
    jaHeadwords: ["よいこ眠眠拳"],
    searchTerms: ["よいこ眠眠拳", "Yoiko Minminken", "Berceuse du bon enfant"],
    school: "École Tortue (Jackie Chun)",
    segClassification: "Technique hypnotique spéciale (特殊)",
    segCategory: "special",
    mechanics:
      "Technique d'hypnose de Jackie Chun qui fixe l'adversaire du regard tout en chantonnant une berceuse pour le plonger dans un profond sommeil en plein combat.",
    execution:
      "Jackie Chun capte l'attention de Son Goku en finale du 21e Tenkaichi Budokai et l'endort avant le compte de dix ; seule la voix de Bulma criant « À table ! » réveille Goku in extremis.",
    strengthsAndLimits:
      "Redoutable contre les esprits naïfs, mais facilement rompue par un stimulus extérieur fort (comme la perspective d'un repas pour Goku).",
    citations: [
      {
        key: "yoiko-c4-174",
        title: "Notice officielle — Chōzenshū 4 (技事典)",
        tier: "databook",
        quoteJa:
          "眼力で相手を釘づけにして、歌を唄って眠りにつかせる技。第21回天下一武道会の決勝戦で、悟空を眠りにつかせ優勝しようとした。",
        romaji:
          "Ganriki de aite o kugizuke ni shite, uta o utatte nemuri ni tsukaseru waza. Dai nijūikkai Tenkaichi Budōkai no kesshōsen de, Gokū o nemuri ni tsukase yūshō shiyō to shita.",
        translationFr:
          "« Technique consistant à fixer l'adversaire du regard tout en chantant une berceuse pour l'endormir. Utilisée en finale du 21e Tenkaichi Budokai pour endormir Son Goku et remporter le tournoi. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 174",
        sourceHref: "/wiki/databooks/19#planche-174",
      },
    ],
  },
  {
    slugs: ["rayon-de-transformation", "henka-beam"],
    jaHeadwords: ["変化ビーム"],
    searchTerms: ["変化ビーム", "Rayon de transformation", "Henka Beam"],
    school: "Magie de Majin Boo",
    segClassification: "Technique magique spéciale (特殊)",
    segCategory: "special",
    mechanics:
      "Rayon magique projeté depuis la crête céphalique de Majin Boo permettant de transformer n'importe quel objet ou adversaire en friandise (chocolat, bonbon, biscuit) ou en argile.",
    execution:
      "Majin Boo incline sa corne vers sa cible et libère un éclair rose ; même transformé en bonbon au café, Vegetto conserve cependant tout son ki et sa vitesse de combat.",
    strengthsAndLimits:
      "Capable de neutraliser Dâbra et la plupart des combattants, mais peut être renvoyé par un puissant souffle (comme Majin Boo Purement Mauvais contre Majin Boo Bon).",
    knownCounters: [
      {
        counterName: "Renvoi par souffle (ブレスによる変化ビーム返し)",
        howItWorks:
          "Majin Boo (Purement Mauvais) souffle vigoureusement sur le rayon de Majin Boo (Bon) pour le lui renvoyer et le transformer en chocolat.",
        sourceLabel: "Daizenshuu 7, p. 154 · Chōzenshū 4, p. 169",
        sourceHref: "/wiki/databooks/4#planche-154",
      },
    ],
    citations: [
      {
        key: "henka-d7-154",
        title: "Notice officielle & renvoi — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "魔人ブウ(善)の角から放たれた変化ビームに息を勢いよく吹きかけて跳ね返した技。魔人ブウ(善)は自分の放った技でチョコになり、食べられてしまった。",
        romaji:
          "Majin Bū (Zen) no tsuno kara hanatareta Henka Bīmu ni iki o ikioi yoku fukikakete hanekaeshita waza.",
        translationFr:
          "« Technique consistant à souffler vigoureusement sur le rayon transformateur tiré par l'antenne de Majin Boo (Bon) pour le lui renvoyer : il fut ainsi transformé en chocolat par sa propre attaque et dévoré. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 154 · Chōzenshū 4, p. 169",
        sourceHref: "/wiki/databooks/4#planche-154",
      },
    ],
  },
  {
    slugs: ["gigantisme", "kyodaika"],
    jaHeadwords: ["巨大化"],
    searchTerms: ["巨大化", "Gigantisme"],
    school: "Capacité raciale Namek (Piccolo / Slug)",
    segClassification: "Capacité physique raciale (能力)",
    segCategory: "special",
    mechanics:
      "Capacité raciale Namek activant les cellules de tout le corps par concentration nerveuse pour atteindre une taille gigantesque. *Daizenshuu 7* souligne un point capital : la vitesse de Piccolo reste totalement inchangée malgré son gigantisme.",
    execution:
      "Piccolo concentre ses nerfs au prix d'une tension douloureuse pour dilater son corps, augmentant la force de chaque coup au prix d'une cible beaucoup plus facile à atteindre.",
    strengthsAndLimits:
      "Conserve intégralement sa vitesse malgré sa masse colossale, mais expose son corps géant aux assauts ciblés (Son Goku s'engouffre même dans sa bouche pour libérer Kami-sama au 23e Tenkaichi Budokai).",
    citations: [
      {
        key: "kyodaika-d7-146",
        title: "Vitesse conservée & compromis tactique — Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "種族がもつ能力をいかし、全神経を集中させ、体中の細胞を活発化させることで可能な技。巨大化する際、体中に無理な負担がかかるため苦痛の叫びを上げてしまう。この技が優れているのは、巨大化したにもかかわらずスピードが変わらない点である。ただ、一発の攻撃力は大きいが、的が大きくなるために攻撃されやすい。",
        romaji:
          "Shuzoku ga motsu nōryoku o ikashi… Kono waza ga sugurete iru no wa, kyodaika shita ni mo kakawarazu supīdo ga kawaranai ten de aru. Tada, ippatsu no kōgekiryoku wa ōkii ga, mato ga ōkiku naru tame ni kōgeki sareyasui.",
        translationFr:
          "« Capacité raciale activant les cellules du corps par concentration nerveuse. Son point fort est que la vitesse reste inchangée malgré le gigantisme ; toutefois, si la puissance d'un coup est énorme, sa grande taille en fait une cible plus facile à toucher. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 146",
        sourceHref: "/wiki/databooks/4#planche-146",
      },
    ],
  },
];
