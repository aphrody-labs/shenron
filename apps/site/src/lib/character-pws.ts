// SPDX-License-Identifier: Apache-2.0
/**
 * Saga- and version-scoped 9-category Power Scaling (PWS) profiles for
 * Son Goku (all continuities and sagas) and Kid Buu / Majin Buu Pur.
 *
 * Pure & client-safe: no database or server imports.
 * Every citation follows Shenron's canonical hierarchy (Manga > Supervised
 * Canon > Official Databooks > Derived media). No invented BP figures.
 */
import type { SectionAccent } from "@/lib/wiki-section-accents";
import { normalizeCharacterVersionLabel } from "@/lib/character-page-helpers";

export interface PwsCategoryEntry {
  key:
    | "force-de-frappe"
    | "force"
    | "force-de-soulever"
    | "portee"
    | "vitesse"
    | "durabilite"
    | "vitesse-de-deplacement"
    | "intelligence"
    | "faiblesse";
  label: string;
  accent: SectionAccent;
  body: string;
}

export interface PwsProfile {
  /** Short banner summary for this saga/version's scaling tier. */
  tierSummary: string;
  entries: PwsCategoryEntry[];
}

type PwsFields = {
  tierSummary: string;
  puissancePotentiel: string;
  forceDeFrappe: string;
  forceDeSoulever: string;
  portee: string;
  vitesseCombat: string;
  durabilite: string;
  vitesseDeplacement: string;
  intelligence: string;
  faiblesse: string;
};

function buildEntries(f: PwsFields): PwsProfile {
  return {
    tierSummary: f.tierSummary,
    entries: [
      { key: "force", label: "Puissance Potentiel", accent: "red", body: f.puissancePotentiel },
      { key: "force-de-frappe", label: "Force de Frappe", accent: "red", body: f.forceDeFrappe },
      {
        key: "force-de-soulever",
        label: "Force de Soulever",
        accent: "red",
        body: f.forceDeSoulever,
      },
      { key: "portee", label: "Portée d'Attaque", accent: "blue", body: f.portee },
      { key: "vitesse", label: "Vitesse de Combat", accent: "orange", body: f.vitesseCombat },
      { key: "durabilite", label: "Durabilité", accent: "gold", body: f.durabilite },
      {
        key: "vitesse-de-deplacement",
        label: "Vitesse de Déplacement",
        accent: "orange",
        body: f.vitesseDeplacement,
      },
      { key: "intelligence", label: "Intelligence", accent: "cyan", body: f.intelligence },
      { key: "faiblesse", label: "Faiblesse", accent: "purple", body: f.faiblesse },
    ],
  };
}

function canonicalToken(raw: string | null | undefined): string {
  return normalizeCharacterVersionLabel(raw ?? "");
}

const GOKU_SAGA_PWS: Record<string, PwsFields> = {
  // ── Dragon Ball ────────────────────────────────────────────────────────────
  pilaf: {
    tierSummary: "10 BP (Base) → 100 BP (Ōzaru, x10) · Daizenshuu 7 / Chōzenshū 4",
    puissancePotentiel:
      "10 BP en forme de base au début du voyage, multipliés par 10 en Ōzaru (100 BP) à la pleine lune (Daizenshuu 7, pl. 78 ; Chōzenshū 4, pl. 30). Force brute très supérieure à celle d'un humain adulte dès l'enfance.",
    forceDeFrappe:
      "Brise des rochers massifs à mains nues, fend des troncs d'arbres et détruit un mur du château de Pilaf avec un premier Kamehameha imité instantanément après avoir vu Tortue Géniale l'exécuter (Manga, Tome 2, chap. 15).",
    forceDeSoulever:
      "Soulève et projette la voiture de Bulma dès le chapitre 1 (Manga, Tome 1, chap. 1) et porte sans peine des poissons ou monstres géants du Mont Paozu.",
    portee:
      "Corps-à-corps martial complété par le Nyoibō (bâton magique à allongement variable) et un premier Kamehameha à courte portée.",
    vitesseCombat:
      "Surhumaine : esquive des tirs d'armes à feu à bout portant et surpasse les combattants humains ordinaires ainsi que Yamcha lors de leur premier duel (Manga, Tome 1).",
    durabilite:
      "Pare-balles natif : encaisse une balle de pistolet de Bulma en pleine tête dès le chapitre 1 avec une simple bosse (Manga, Tome 1, chap. 1), puis résiste à la hache de Gyūmaō.",
    vitesseDeplacement:
      "Course très rapide en forêt et déplacements aériens grâce au Nuage Magique (Kinto-un), don de Tortue Géniale réservé aux cœurs purs (Manga, Tome 1, chap. 4).",
    intelligence:
      "Naïf sur le monde moderne mais instinct martial déjà remarquable : reproduit le Kamehameha en une seule observation alors que Tortue Géniale a mis cinquante ans à le maîtriser.",
    faiblesse:
      "Perd toute sa force lorsqu'on lui saisit la queue de singe (Manga, Tome 2) ; la faim réduit drastiquement son endurance ; perte totale de contrôle en Ōzaru.",
  },
  tournament21: {
    tierSummary: "Enfant entraîné par Tortue Géniale · Finaliste du 21e Tenkaichi Budōkai",
    puissancePotentiel:
      "Progression majeure après huit mois d'entraînement intensif sous carapace de tortue de 20 puis 40 kg (Manga, Tomes 3-4). Capable de rivaliser avec Jackie Chun en finale jusqu'à l'épuisement mutuel.",
    forceDeFrappe:
      "Envoie Namu et Guilan hors du ring ; égalise le Kamehameha de Jackie Chun en finale du 21e Tenkaichi Budōkai ; en Ōzaru, ravage l'enceinte du tournoi avant que la Lune ne soit détruite (Manga, Tome 4).",
    forceDeSoulever:
      "Déplace d'énormes rochers à mains nues pendant l'entraînement de Tortue Géniale (Manga, Tome 3, chap. 30) et combat avec des carapaces de 40 kg sur le dos.",
    portee:
      "Corps-à-corps, coups de queue utilisés comme hélices ou ressorts, Jan-Ken (Pierre-Feuille-Ciseaux) et Kamehameha à moyenne portée.",
    vitesseCombat:
      "Hypersonique à l'échelle du tournoi : exécute le Zanzōken (image rémanente) multiple et suit les mouvements quasi invisibles de Jackie Chun (Manga, Tome 4).",
    durabilite:
      "Résiste à la gomme tortillon de Guilan, aux attaques électriques (Bankoku Bikkuri Shō) de Jackie Chun et à un duel d'endurance prolongé.",
    vitesseDeplacement:
      "Sauts prodigieux et vitesse de course nettement accrue après le retrait de la carapace de 40 kg (Manga, Tome 3).",
    intelligence:
      "Sens tactique en plein combat : imite puis contre le Zanzōken par un double leurre et s'adapte à la technique du Drunken Fist (Suiken) de Jackie Chun.",
    faiblesse:
      "Sensibilité persistante de la queue de singe ; courte allonge due à sa petite taille, décisive lors du coup de pied final simultané face à Jackie Chun.",
  },
  redribbon: {
    tierSummary: "Assaut solo contre l'Armée du Red Ribbon · Entraînement à la Tour Karin",
    puissancePotentiel:
      "Croissance spectaculaire au fil de la campagne : d'abord vaincu par Tao Pai Pai, Goku multiplie sa force en trois jours en grimpant la Tour Karin et en disputant l'Eau Sacrée à Maître Karin (Manga, Tomes 7-8).",
    forceDeFrappe:
      "Détruit le Muscle Tower, terrasse le Général Blue, le Commandant Silver et le Ninja Murasaki, puis pulvérise seul le QG du Red Ribbon et vainc nettement Tao Pai Pai lors de leur revanche (Manga, Tome 8).",
    forceDeSoulever:
      "Gravit la Tour Karin à la seule force des bras sans aide (Manga, Tome 8) et repousse des véhicules blindés et robots de l'armée.",
    portee:
      "Corps-à-corps, Nyoibō et Kamehameha capable de détruire des engins blindés et des tourelles à longue distance.",
    vitesseCombat:
      "Assez rapide pour esquiver les tirs d'armes automatiques, de bazookas et suivre la vitesse meurtrière de Tao Pai Pai après l'entraînement chez Karin.",
    durabilite:
      "Survie directe à la Dodompa de Tao Pai Pai grâce au Dragon Ball à quatre étoiles sur sa poitrine, puis encaisse une grenade à bout portant (Manga, Tome 8).",
    vitesseDeplacement:
      "Déplacements fulgurants au sol et utilisation du Kinto-un sur de longues distances à travers les continents.",
    intelligence:
      "Anticipation accrue des mouvements adverses enseignée par Maître Karin : lit le souffle et les intentions plutôt que de réagir à vue.",
    faiblesse:
      "Queue toujours sensible face aux adversaires qui connaissent ce point faible (jusqu'au tournoi de Baba la Voyante).",
  },
  uranai: {
    tierSummary: "Tournoi de Baba la Voyante · Queue renforcée & Retrouvailles avec Son Gohan",
    puissancePotentiel:
      "Niveau supérieur à celui de sa victoire contre Tao Pai Pai ; balaie les guerriers de Baba la Voyante (Diableman, Momie) et livre un duel serré contre son grand-père adoptif Son Gohan (Manga, Tome 9).",
    forceDeFrappe:
      "Met hors combat la Momie en un coup et résiste à la puissance de Son Gohan, lui-même élève de Tortue Géniale.",
    forceDeSoulever:
      "Force physique suffisante pour briser les bandages de la Momie et soutenir les assauts de Son Gohan sans arme.",
    portee: "Corps-à-corps, Kamehameha et propulsion par Kamehameha (Manga, Tome 9).",
    vitesseCombat:
      "Vitesse de réaction suffisante pour esquiver le Rayon Akumaito et tenir le rythme rapide de Son Gohan.",
    durabilite:
      "Encaisse le Rayon Akumaito (qui fait exploser toute trace de mal) sans aucun dégât grâce à la pureté totale de son cœur (Manga, Tome 9, chap. 103).",
    vitesseDeplacement:
      "Agilité acrobatique élevée dans l'arène des toilettes du Diable et déplacements par Kinto-un.",
    intelligence:
      "Comprend comment contrer les techniques spéciales et utilise son environnement (propulsion par Kamehameha).",
    faiblesse:
      "Sa queue est arrachée par Son Gohan pendant le duel, supprimant définitivement ce point faible jusqu'à sa repousse ultérieure (Manga, Tome 9).",
  },
  tournament22b: {
    tierSummary: "180 BP · 22e Tenkaichi Budōkai (Daizenshuu 7, pl. 78 · Chōzenshū 4, pl. 30)",
    puissancePotentiel:
      "180 BP officiels (Daizenshuu 7, pl. 78 ; Chōzenshū 4, pl. 30). Après trois ans d'entraînement libre autour du monde (Manga, Tome 10), Goku passe à un niveau de maîtrise martiale supérieur, distinguant « force d'entraînement » et « force de combat réelle ».",
    forceDeFrappe:
      "Élimine le Roi Chapa en quelques secondes, bat Krilin en demi-finale et rivalise coup pour coup avec Tenshinhan dans une finale destructrice qui pulvérise le ring via le Kikōhō (Manga, Tomes 11-12).",
    forceDeSoulever:
      "Force physique démultipliée après trois ans de survie en conditions extrêmes.",
    portee:
      "Corps-à-corps, Kamehameha (y compris en propulsion aérienne pour esquiver la chute hors ring) et Zanzōken.",
    vitesseCombat:
      "Atteint une vitesse telle qu'il disparaît complètement à l'œil nu pendant de longues secondes face à Krilin et Tenshinhan.",
    durabilite:
      "Résiste aux coups de Tenshinhan, à sa technique des quatre bras (Shiyōken) et à l'onde du Dodompa.",
    vitesseDeplacement:
      "Vitesse de pointe au sol capable d'effacer son image ; utilise le Kamehameha comme propulseur en l'air.",
    intelligence:
      "Prend les lunettes de soleil de Tortue Géniale en une fraction de seconde pour contrer le Taiyōken de Tenshinhan (Manga, Tome 11).",
    faiblesse:
      "Défaite par pure malchance hors du ring : percute un camion juste avant Tenshinhan lors de la chute finale (Manga, Tome 12).",
  },
  piccolodaimao: {
    tierSummary: "260 BP après l'Eau Divine (Daizenshuu 7, pl. 78 · Chōzenshū 4, pl. 30)",
    puissancePotentiel:
      "Surpassé et laissé pour mort par Piccolo Daimaō lors de leur premier affrontement (Manga, Tome 12), Goku libère son potentiel latent en buvant la Chōshinsui (Eau Divine) chez Karin et atteint 260 BP (Daizenshuu 7, pl. 78).",
    forceDeFrappe:
      "Détruit Tambourine en un assaut, égalise la puissance de Piccolo Daimaō rajeuni, puis traverse littéralement le torse du Roi Démon d'un poing propulsé par un Kamehameha à une main (Manga, Tome 14, chap. 161).",
    forceDeSoulever:
      "Résiste à la pression physique et aux projections de Piccolo Daimaō sur des ruines entières.",
    portee: "Corps-à-corps, Kamehameha à une main (propulsion), Kikōha et Nyoibō.",
    vitesseCombat:
      "Vitesse suffisante pour esquiver les vagues d'énergie destructrices de Piccolo Daimaō capable de raser une ville.",
    durabilite:
      "Survit au poison de la Chōshinsui puis combat avec deux jambes et un bras brisés jusqu'au coup de grâce final (Manga, Tome 14).",
    vitesseDeplacement: "Déplacements fulgurants à travers le champ de bataille et Kinto-un.",
    intelligence:
      "Détermine l'angle décisif pour porter son ultime attaque avec un seul bras valide (Manga, Tome 14).",
    faiblesse:
      "Ne maîtrise pas encore le Bukūjutsu (vol autonome) sans propulsion de ki, ce qui le contraint à des appuis ou au Kamehameha.",
  },
  tournament23: {
    tierSummary: "Jeune adulte · Entraînement chez Kami-sama · Vainqueur du 23e Tenkaichi Budōkai",
    puissancePotentiel:
      "Trois ans d'entraînement spirituel et physique au Palais de Dieu avec Mr Popo (Manga, Tomes 14-17). Apprend à sentir le ki, à économiser ses mouvements et à libérer son plein potentiel face à Piccolo Jr.",
    forceDeFrappe:
      "Met Chi-Chi hors ring d'une onde de choc sans la toucher, bat Tenshinhan sans forcer après avoir retiré ses 100 kg de vêtements lestés, puis terrasse Piccolo Jr en finale (Manga, Tomes 15-17).",
    forceDeSoulever:
      "S'entraîne et combat avec plus de 100 kg de vêtements et bottes lestés avant de les retirer face à Tenshinhan (Manga, Tome 15).",
    portee:
      "Corps-à-corps, Super Kamehameha (Chō Kamehameha) capable de menacer la planète / l'île du tournoi, Kamehameha avec les pieds.",
    vitesseCombat:
      "Perçoit les mouvements de Tenshinhan et de Piccolo sans même recourir à la vue, par la seule lecture du ki (Manga, Tome 15).",
    durabilite:
      "Encaisse l'explosion massive (Bakurikimaha) de Piccolo qui rase l'île du Papaya, ainsi qu'un rayon transperçant l'épaule droite (Manga, Tome 17).",
    vitesseDeplacement:
      "Maîtrise enfin le Bukūjutsu (vol autonome) dans les ultimes instants de la finale pour frapper Piccolo depuis le ciel (Manga, Tome 17, chap. 193).",
    intelligence:
      "Exploite la taille géante de Piccolo pour récupérer la fiole du Mafūba et libérer Kami-sama, puis feinte Piccolo par le vol.",
    faiblesse:
      "Par sens de l'honneur martial et pour préserver Kami-sama, laisse la vie sauve à Piccolo et lui donne un Senzu (Manga, Tome 17).",
  },

  // ── Dragon Ball Z ──────────────────────────────────────────────────────────
  bardock: {
    tierSummary:
      "2 BP · Nouveau-né sur la planète Vegeta (TV Special Bardock · Daizenshuu 7, pl. 76)",
    puissancePotentiel:
      "2 BP mesurés au scouter à sa naissance en An 737, classé Saiyan de basse classe (TV Special Le Père de Son Gokū ; Daizenshuu 7, pl. 76).",
    forceDeFrappe: "Force d'un nourrisson Saiyan ordinaire ; potentiel latent encore endormi.",
    forceDeSoulever: "Nourrisson.",
    portee: "Contact direct uniquement.",
    vitesseCombat: "Nourrisson.",
    durabilite:
      "Résistance biologique d'un nouveau-né Saiyan envoyé en capsule spatiale vers la Terre.",
    vitesseDeplacement:
      "Transporté en pod spatial Saiyan vers la Terre avant l'explosion de Vegeta.",
    intelligence:
      "Nourrisson ; comportement agressif naturel des Saiyans avant son choc crânien sur Terre.",
    faiblesse: "Aucune maîtrise du ki ; vulnérable comme tout nourrisson.",
  },
  saiyan: {
    tierSummary: "334 → 416 → 924 BP (vs Raditz) · >8 000 → 32 000 BP (Kaioken x4 vs Vegeta)",
    puissancePotentiel:
      "Passe de 334 BP lesté / 416 BP sans poids (924 BP au Kamehameha, Manga chap. 199-201) à plus de 8 000 BP au repos après 158 jours sous gravité x10 chez Kaïō du Nord, puis 24 000 (Kaioken x3) et 32 000 BP (Kaioken x4) (Manga chap. 224-231 ; Daizenshuu 7).",
    forceDeFrappe:
      "Met Nappa hors d'état de nuire en quelques coups, puis repousse le Garlick Hō destructeur de planète de Vegeta grâce au Kamehameha Kaioken x4 (Manga, Tome 20, chap. 231).",
    forceDeSoulever:
      "S'adapte à une gravité 10 fois supérieure à celle de la Terre sur la planète de Kaïō (Manga, Tome 18).",
    portee:
      "Corps-à-corps, Kamehameha, Genkidama (énergie collectée auprès des êtres vivants et de la planète, Manga chap. 234-237).",
    vitesseCombat: "Surpasse Nappa sans peine et devance Vegeta (18 000 BP) dès le Kaioken x2/x3.",
    durabilite:
      "Encaisse les coups de Vegeta puis survit à l'écrasement par Vegeta Ōzaru (180 000 BP selon Daizenshuu 7) malgré ses os brisés.",
    vitesseDeplacement:
      "Parcourt le Chemin du Serpent (1 million de km) au retour en environ deux jours grâce au Bukūjutsu maîtrisé.",
    intelligence:
      "Gère le risque vital du Kaioken au-delà de la limite recommandée (x2 → x3 → x4) et transmet le Genkidama à Krilin lorsqu'il ne peut plus bouger.",
    faiblesse:
      "Le Kaioken x3/x4 déchire ses propres muscles et épuise son corps ; son empathie le pousse à demander d'épargner Vegeta.",
  },
  namek: {
    tierSummary: "5 000 (dissimulé) → 90 000 → 180 000 BP (Kaioken vs Ginyu, Manga chap. 279-284)",
    puissancePotentiel:
      "Six jours d'entraînement sous gravité x100 dans le vaisseau de Brief et plusieurs Zenkai en route : dissimule son ki à 5 000 BP face à Jeice et Burter, atteint 90 000 BP en action et 180 000 BP en Kaioken devant le scouter de Ginyu (Manga, Tomes 24-25, chap. 279-284).",
    forceDeFrappe:
      "Neutralise Recoome en un seul coup au plexus et domine Jeice et Burter sans difficulté (Manga, Tome 24).",
    forceDeSoulever:
      "S'entraîne et réalise des séries d'exercices sous une gravité de 100 G (Manga, Tome 23).",
    portee: "Corps-à-corps, Kamehameha, éclats de ki par simple pression de l'aura.",
    vitesseCombat:
      "Si rapide qu'il esquive les assauts combinés de Jeice et Burter sans que leurs scouters ne suivent ses accélérations.",
    durabilite:
      "Encaisse les attaques du Commando Ginyu sans égratignure ; gravement blessé uniquement lors de l'échange de corps avec Ginyu (Manga, Tome 25).",
    vitesseDeplacement:
      "Vitesse sous 100 G : traverse le champ de bataille instantanément par rapport aux membres du Commando Ginyu.",
    intelligence:
      "Dissimule son ki entre ses coups pour économiser son énergie et tromper les scouters ; analyse rapidement la technique d'échange de Ginyu.",
    faiblesse:
      "Baisse sa garde face au Body Change de Ginyu ; son corps est ensuite lourdement endommagé par les blessures subies avant de reprendre son corps.",
  },
  sagafreezer: {
    tierSummary:
      "3 000 000 (Base) → 60 000 000 (Kaioken x20) → 150 000 000 BP (SSJ, Daizenshuu 7 p. 83)",
    puissancePotentiel:
      "Après le Zenkai du caisson de soin sur Namek : 3 000 000 BP en base, 30 000 000 (Kaioken x10), 60 000 000 (Kaioken x20), puis 150 000 000 BP lors de l'éveil du Super Saiyan (Daizenshuu 7, pl. 78 & p. 83 ; Chōzenshū 4).",
    forceDeFrappe:
      "Multi-planétaire à stellaire : domine Freezer Forme Finale 100 % (120 000 000 BP) et repousse sa Nova Strike d'un Kamehameha rageur (Manga, Tomes 27-28).",
    forceDeSoulever:
      "Stoppe et repousse à mains nues des rochers gigantesques projetés par télékinésie et les assauts de Freezer à pleine puissance.",
    portee:
      "Corps-à-corps, Kamehameha, Genkidama planétaire collectant l'énergie de Namek et des astres voisins (Manga, Tome 27).",
    vitesseCombat:
      "Massivement plus rapide que la lumière (échelle relativiste/FTL) : surclasse Freezer 100 % dans les échanges aériens au-dessus d'une Namek en train d'exploser.",
    durabilite:
      "Résiste aux rayons de Freezer 50 % puis aux assauts de Freezer 100 % et à l'environnement volcanique de Namek en implosion.",
    vitesseDeplacement:
      "Vitesse de vol extrême, capable d'échapper à la détonation finale de Namek à bord d'un pod du Commando Ginyu in extremis.",
    intelligence:
      "Tente d'abord de tromper Freezer sous l'eau avec deux boules de ki, puis maîtrise instantanément le contrôle du Super Saiyan.",
    faiblesse:
      "Laisse Freezer monter à 100 % par orgueil de combattant et lui donne même un peu de son ki pour survivre (Manga, Tome 28).",
  },
  retour: {
    tierSummary: "Post-Namek · Séjour sur Yardrat · Maîtrise du Shunkan Idō (Téléportation)",
    puissancePotentiel:
      "Plus fort encore qu'à la fin du combat sur Namek ; maîtrise désormais le passage volontaire en Super Saiyan et le contrôle parfait de son ki (Manga, Tome 28, chap. 333-336).",
    forceDeFrappe:
      "Bloque sans effort les coups d'épée de Trunks du Futur (Super Saiyan) avec un seul doigt enveloppé de ki (Manga, Tome 28, chap. 334).",
    forceDeSoulever: "Capacités physiques post-Namek accrues.",
    portee:
      "Portée interstellaire grâce au Shunkan Idō (Téléportation instantanée apprise sur Yardrat) : se déplace instantanément vers n'importe quel ki identifiable.",
    vitesseCombat: "Réflexes suffisants pour parer l'épée de Trunks SSJ d'un seul doigt.",
    durabilite:
      "Endurance renforcée ; toutefois vulnérable aux maladies biologiques (virus cardiaque contracté, Manga, Tome 28).",
    vitesseDeplacement:
      "Instantanée via Shunkan Idō sur n'importe quelle cible ressentie (Manga, Tome 28, chap. 336).",
    intelligence:
      "Apprend une technique avancée de contrôle de l'esprit et du ki sur Yardrat alors que les Yardrats eux-mêmes peinent à la maîtriser.",
    faiblesse:
      "Aucune immunité contre le virus cardiaque qui le frappe peu après au début de l'arc Cyborg.",
  },
  androids: {
    tierSummary:
      "Super Saiyan affaibli par le virus cardiaque → Entraînement Salle de l'Esprit et du Temps",
    puissancePotentiel:
      "Diminué au début de l'arc par la maladie cardiaque face à C-19, puis guéri, Goku décide de dépasser le stade de Super Saiyan dans la Salle de l'Esprit et du Temps avec Gohan (Manga, Tomes 29-32).",
    forceDeFrappe: "Domine d'abord C-19 avant que la maladie ne vide son énergie (Manga, Tome 29).",
    forceDeSoulever:
      "S'entraîne dans la Salle de l'Esprit et du Temps sous gravité x10 et températures extrêmes.",
    portee: "Corps-à-corps, Kamehameha, Shunkan Idō.",
    vitesseCombat:
      "Ralenti par le virus face à C-19 ; retrouve sa vivacité après sa convalescence.",
    durabilite:
      "L'état Super Saiyan accélère la fatigue cardiaque due au virus jusqu'à l'administration de l'antidote de Trunks.",
    vitesseDeplacement: "Vol supersonique/relativiste + Shunkan Idō.",
    intelligence:
      "Comprend que la force brute des grades intermédiaires (Dai Ni/San Dankai) sacrifie trop de vitesse et d'endurance, et choisit plutôt le Super Saiyan Full Power (Manga, Tome 32).",
    faiblesse:
      "Virus cardiaque durant la première moitié de l'arc ; surévaluation initiale face aux cyborgs sans énergie détectable.",
  },
  cell: {
    tierSummary: "Super Saiyan Full Power (Maîtrisé) · Cell Games",
    puissancePotentiel:
      "Maîtrise totale du Super Saiyan sans tension nerveuse ni perte d'énergie (Super Saiyan Full Power). Largement au-dessus de Vegeta et Trunks en Grade 2/3, et capable de tenir tête à Cell Forme Parfaite pendant le Cell Games (Manga, Tomes 32-35).",
    forceDeFrappe:
      "Désintègre toute la moitié supérieure du corps de Cell Forme Parfaite par un Shunkan Idō Kamehameha à bout portant — puissance de niveau stellaire/système solaire (Manga, Tome 34, chap. 401).",
    forceDeSoulever: "Force physique très supérieure à celle de son niveau Namek.",
    portee:
      "Portée galactique / interdimensionnelle grâce au Shunkan Idō (se téléporte jusque chez Kaïō du Nord avec Cell prêt à exploser, Manga, Tome 35, chap. 412).",
    vitesseCombat:
      "Échange à une vitesse si élevée avec Cell que les Guerriers Z (hors Gohan) peinent à suivre le combat.",
    durabilite:
      "Encaisse les coups de Cell Forme Parfaite tout au long d'un combat acharné avant de céder la place à Gohan.",
    vitesseDeplacement: "Shunkan Idō instantané + vitesse de vol extrême.",
    intelligence:
      "Comprend avant tout le monde le potentiel caché de Gohan SSJ2 ; invente la feinte du Shunkan Idō Kamehameha en plein vol (Manga, Tome 34, chap. 401).",
    faiblesse:
      "Donne un Senzu à Cell pour un combat équitable contre Gohan ; se sacrifie pour sauver la Terre lors de l'autodestruction de Cell.",
  },
  greatsaiyaman: {
    tierSummary:
      "7 ans d'entraînement dans l'Au-delà · Retour sur Terre pour le 25e Tenkaichi Budōkai",
    puissancePotentiel:
      "Sept années d'entraînement continu dans l'Autre Monde avec un corps sans limite de fatigue mortelle : atteint le Super Saiyan 2 et débloque le Super Saiyan 3 dans l'Au-delà (Manga, Tomes 36-39).",
    forceDeFrappe:
      "Surpasse largement Yakon dans le vaisseau de Babidi en le faisant exploser par surcharge d'énergie lumineuse en Super Saiyan (Manga, Tome 38, chap. 451).",
    forceDeSoulever:
      "Soulève 2 tonnes par membre en base dans l'Autre Monde, puis passe en Super Saiyan pour soulever sans effort 10 tonnes par membre (40 tonnes au total — Manga, Tome 36, chap. 428).",
    portee: "Corps-à-corps, Kamehameha, Shunkan Idō.",
    vitesseCombat:
      "Surclasse les combattants de Babidi ; capable de mesurer instantanément la force de Majin Vegeta.",
    durabilite: "Corps de défunt plus résistant à l'usure énergétique que son corps vivant.",
    vitesseDeplacement: "Vol et Shunkan Idō.",
    intelligence:
      "Exploite l'appétit de Yakon pour le faire exploser de sa propre gloutonnerie énergétique sans même combattre au corps-à-corps.",
    faiblesse:
      "Temps de présence sur Terre limité à 24 heures par Uranai Baba ; toute dépense massive (SSJ3) réduit drastiquement ce délai.",
  },
  buu: {
    tierSummary: "Super Saiyan 2 & Super Saiyan 3 · Super Genkidama Universel (Manga, Tomes 39-42)",
    puissancePotentiel:
      "Égalise Majin Vegeta en SSJ2, puis déploie le Super Saiyan 3 (x4 du SSJ2 selon SEG, soit x400 de la base) face au Gros Buu puis contre Kid Buu (Manga, Tomes 39-42).",
    forceDeFrappe:
      "En Super Saiyan 3, ses coups ébranlent la Terre et le Kaiōshinkai (monde sacré grand comme plusieurs planètes). Son Super Genkidama alimenté par l'énergie de toute la Terre, de Namek et de l'Autre Monde anéantit totalement Kid Buu (Manga, Tome 42, chap. 516).",
    forceDeSoulever:
      "Manie l'épée Z (Z-Sword) sur le Kaiōshinkai après son passage en SSJ (Manga, Tome 40).",
    portee:
      "Interdimensionnelle : le cri du SSJ3 (via Gotenks) et le Shunkan Idō relient le monde des vivants, l'Au-delà et le Kaiōshinkai.",
    vitesseCombat:
      "Échange à pleine vitesse contre Kid Buu, adversaire imprévisible et incessant sur le Kaiōshinkai.",
    durabilite:
      "Encaisse les assauts sauvages de Kid Buu en SSJ3, mais son corps ressuscité vivant subit une perte massive d'endurance qui l'empêche de maintenir le SSJ3 à pleine charge.",
    vitesseDeplacement: "Shunkan Idō reliant la Terre au Kaiōshinkai et à la planète de Kaïō.",
    intelligence:
      "Reconnaît la dangerosité de Kid Buu, conçoit le plan avec Vegeta pour utiliser les Dragon Balls de Namek et confie l'appel final à Mr Satan.",
    faiblesse:
      "Le Super Saiyan 3 draine énormément le ki d'un corps vivant : Goku perd son énergie au moment décisif et a besoin du vœu de Porunga pour retrouver sa force.",
  },
  oav2008: {
    tierSummary: "2 ans après Kid Buu · Goku post-Buu (OAV 2008)",
    puissancePotentiel:
      "Conserve la maîtrise du SSJ1, SSJ2 et SSJ3 deux ans après la défaite de Majin Buu ; s'entraîne paisiblement tout en travaillant comme agriculteur.",
    forceDeFrappe:
      "Détruit la boule d'énergie géante d'Abo et Kado (Aka) d'un seul Kamehameha en Super Saiyan, sans même recourir au SSJ2 ou SSJ3 (OAV 2008).",
    forceDeSoulever: "Force physique post-Buu intacte.",
    portee: "Corps-à-corps, Kamehameha, Shunkan Idō.",
    vitesseCombat:
      "Surclasse nettement Aka sans effort prolongé, laissant d'abord Gotenks s'amuser.",
    durabilite: "Résistance d'un Saiyan de fin DBZ maîtrisant le ki.",
    vitesseDeplacement: "Vol et Shunkan Idō.",
    intelligence:
      "Trompe Vegeta avec une ruse enfantine (« regarde là-bas ! ») pour voler le dernier radis et régler le combat d'un coup propre.",
    faiblesse: "Trop décontracté face aux menaces mineures.",
  },

  // ── Dragon Ball Super ──────────────────────────────────────────────────────
  god: {
    tierSummary: "Super Saiyan God (Ki Divin) · Choc universel contre Beerus",
    puissancePotentiel:
      "Franchit le mur des mortels en atteignant le Super Saiyan God via le rituel de cinq Saiyans au cœur pur, puis absorbe une partie de ce pouvoir divin dans sa forme de base et son Super Saiyan (DBS / Film Battle of Gods).",
    forceDeFrappe:
      "Universelle : les chocs de poings entre Goku Super Saiyan God et Beerus génèrent des ondes sismiques menaçant de détruire l'ensemble du macrocosme de l'Univers 7, y compris le Kaiōshinkai (DBS, chap. 4 / ép. 12-13).",
    forceDeSoulever:
      "S'entraîne plus tard chez Beerus avec des combinaisons extrêmement lourdes sous l'égide de Whis.",
    portee:
      "Universelle / Macrocosmique : ses ondes de choc et son Kamehameha traversent l'Univers 7 entier.",
    vitesseCombat:
      "Massively FTL+ : échange avec le Dieu de la Destruction Beerus à des vitesses cosmiques.",
    durabilite:
      "Encaisse les attaques destructrices de Beerus et survit à une attaque directe grâce à l'auto-régénération partielle du SSJ God dans l'anime.",
    vitesseDeplacement: "Combat jusque dans la haute atmosphère et la stratosphère ; Shunkan Idō.",
    intelligence:
      "Adapte son angle et sa puissance de frappe en temps réel pour annuler les ondes destructrices de Beerus au troisième choc (DBS ép. 12).",
    faiblesse:
      "Le rituel du SSJ God nécessite initialement l'aide de cinq Saiyans ; le niveau de Beerus reste hors de portée.",
  },
  goldenfrieza: {
    tierSummary: "Super Saiyan Blue (SSGSS) · Ki Divin maîtrisé",
    puissancePotentiel:
      "Maîtrise le ki divin avec Whis et combine le Super Saiyan au Super Saiyan God pour éveiller le Super Saiyan Blue (SSGSS). Surpasse Golden Freezer une fois l'endurance de ce dernier entamée (Film / DBS Résurrection 'F').",
    forceDeFrappe:
      "Universelle+ : en Super Saiyan Blue, surpasse largement le SSJ God de Battle of Gods et pulvérise Golden Freezer fatigué d'un Kamehameha.",
    forceDeSoulever:
      "Porte les tenues lourdes d'entraînement de Whis qui enfoncent le sol de la planète de Beerus.",
    portee:
      "Corps-à-corps, Kamehameha divin, Shunkan Idō interplanétaire (depuis la planète de Beerus jusqu'à la Terre grâce au ki de Gohan).",
    vitesseCombat: "Suit et devance la vitesse fulgurante de Golden Freezer après l'échauffement.",
    durabilite:
      "Résiste aux coups de Golden Freezer mais reste vulnérable lorsqu'il relâche complètement sa garde de ki : blessé grièvement par le pistolet laser de Sorbet (Résurrection 'F' / DBS).",
    vitesseDeplacement:
      "Shunkan Idō sur de très longues distances interstellaires en ciblant un ki puissant.",
    intelligence:
      "Whis lui reproche son défaut majeur : relâcher sa vigilance dès qu'il pense le combat gagné.",
    faiblesse:
      "Relâchement de garde hors tension (leçon de Whis) ; vulnérable aux armes banales si le ki défensif est baissé.",
  },
  champa: {
    tierSummary:
      "Super Saiyan Blue + Kaioken x10 (Anime) / Blue maîtrisé (Manga) · Tournoi U6 vs U7",
    puissancePotentiel:
      "Trois ans d'entraînement supplémentaire dans la Salle de l'Esprit et du Temps avec Vegeta : surpasse Frost et combine le Kaioken (jusqu'à x10) au Super Saiyan Blue pour briser le Saut Temporel (Tokitobashi) de Hit dans l'anime (DBS ép. 39).",
    forceDeFrappe:
      "Universelle+ : ses attaques en SSB Kaioken x10 dépassent la barrière du Saut Temporel de Hit.",
    forceDeSoulever:
      "S'entraîne pendant trois ans avec Vegeta dans la Salle de l'Esprit et du Temps.",
    portee: "Corps-à-corps, Kamehameha, Shunkan Idō.",
    vitesseCombat:
      "Anticipe des déplacements dans un intervalle temporel gelé de 0,1 à 0,5 seconde, puis dépasse carrément le temps figé en SSB Kaioken x10 (anime).",
    durabilite:
      "Subit un contrecoup sévère du SSB Kaioken x10 (troubles du contrôle de ki pendant plusieurs jours).",
    vitesseDeplacement: "Vitesse de pointe supérieure à la réaction du Tokitobashi de Hit.",
    intelligence:
      "Déduit le fonctionnement exact du Saut Temporel de Hit après quelques échanges et ajuste son timing à l'avance.",
    faiblesse:
      "Le SSB Kaioken x10 présente un risque de mort de 90 % à l'activation et détruit son équilibre de ki après le tournoi.",
  },
  futuretrunks: {
    tierSummary: "Super Saiyan Blue Parfait (Perfected SSB, Manga) / Kaioken (Anime) · Arc Zamasu",
    puissancePotentiel:
      "Dans le manga, Goku achève la maîtrise du Super Saiyan Blue Parfait (contenant tout le ki divin à l'intérieur du corps) et rivalise seul avec Zamasu Fusionné (DBS Manga, chap. 24-25). Dans l'anime, brise l'aura de Zamasu avec un Kamehameha SSB + Kaioken.",
    forceDeFrappe:
      "Universelle+ : brise la garde de Zamasu Fusionné ; tente même le Hakai (version imparfaite dans le manga, chap. 25).",
    forceDeSoulever:
      "Résiste à la pression gravitationnelle et aux coups de Goku Black SSJ Rosé et de Zamasu Fusionné.",
    portee:
      "Interdimensionnelle / Temporelle (via machine à voyager dans le temps et bouton de Zen'ō).",
    vitesseCombat: "Suit Zamasu Fusionné et Goku Black Rosé à très haute intensité.",
    durabilite:
      "Encaisse une lame de ki à travers le corps et continue de combattre par pure rage ; le Perfected SSB inflige une énorme pression interne au corps dans le manga.",
    vitesseDeplacement: "Vol cosmique et Shunkan Idō.",
    intelligence:
      "Apprend le Mafūba en une nuit chez Tortue Géniale pour sceller Zamasu (même s'il oublie le talisman chez Karin dans l'anime).",
    faiblesse:
      "Oublie le talisman du Mafūba ; la forme Perfected SSB consomme rapidement son endurance interne dans le manga.",
  },
  tournamentofpower: {
    tierSummary:
      "Ultra Instinct Prémices → Ultra Instinct Maîtrisé (Migatte no Gokui) · Tournoi du Pouvoir",
    puissancePotentiel:
      "Éveille l'Ultra Instinct (Signes puis Maîtrisé — cheveux argentés) face à Jiren dans le Monde du Néant. Atteint un état divin que même les Dieux de la Destruction peinent à maîtriser (DBS ép. 110, 116, 129-130 ; Manga chap. 39-41).",
    forceDeFrappe:
      "Multiverselle basse / Universelle supérieure : fait trembler le Monde du Néant infini par son seul ki et domine Jiren à pleine puissance (DBS ép. 129-130).",
    forceDeSoulever:
      "Résiste à la pression physique du trou noir d'amour de Ribrianne et aux chocs directs de Jiren.",
    portee:
      "Universelle / Néant infini (Kamehameha à bout portant sur Kefla, ondes de choc à travers toute l'arène).",
    vitesseCombat:
      "Réaction autonome : chaque partie de son corps esquive et contre-attaque sans passer par la réflexion consciente, surpassant Kefla SSJ2 et Jiren.",
    durabilite:
      "Tank les assauts de Jiren Full Power avant que le contrecoup divin de l'Ultra Instinct Maîtrisé n'éclate son dos à la dernière seconde.",
    vitesseDeplacement:
      "Déplacements quasi instantanés en combat, glisse sur le Kamehameha face à Kefla (DBS ép. 116).",
    intelligence:
      "Génie du combat ultime : utilise la glissade sur Kamehameha pour passer sous la garde de Kefla ; s'allie avec Freezer et C-17 pour l'élimination finale de Jiren.",
    faiblesse:
      "Ne peut pas encore activer l'Ultra Instinct à volonté à la fin du tournoi ; le contre-coup physique de la forme argentée le met hors combat en plein duel final.",
  },
  broly: {
    tierSummary: "Super Saiyan Blue (Post-Tournoi du Pouvoir) · Duel contre Broly",
    puissancePotentiel:
      "Post-Tournoi du Pouvoir : Goku Base, SSJ, SSJ God et SSJ Blue sont testés jusqu'à leurs limites par l'adaptation fulgurante de Broly. Nécessite la fusion Gogeta pour l'emporter (Film Dragon Ball Super: Broly).",
    forceDeFrappe:
      "Surpasse Broly de base puis rivalise brièvement avec Broly Furieux en SSJ God et SSJ Blue avant l'explosion de puissance du Super Saiyan de Broly.",
    forceDeSoulever:
      "Subit et brise la prise de Broly Furieux ; s'entraîne avec Vegeta sur la Terre.",
    portee:
      "Corps-à-corps, God Bind (technique d'immobilisation par le ki divin en SSJ God), Kamehameha.",
    vitesseCombat:
      "Échange dans un environnement glacial puis volcanique à haute vitesse contre un adversaire en progression continue.",
    durabilite:
      "Encaisse des chocs brutaux contre les parois rocheuses et la lave sans perdre conscience.",
    vitesseDeplacement:
      "Shunkan Idō instantané pour se replier chez Piccolo avec Vegeta afin d'apprendre la Danse Métamol.",
    intelligence:
      "Tente d'apaiser Broly par le dialogue et le God Bind ; reconnaît lucidement qu'une victoire en solo est impossible et initie la fusion Gogeta.",
    faiblesse:
      "Incapacité à activer l'Ultra Instinct à volonté pendant le film ; la progression exponentielle de Broly dépasse le SSJ Blue.",
  },
  moro: {
    tierSummary:
      "Ultra Instinct Maîtrisé à volonté · Entraînement avec Merus (DBS Manga, chap. 42-67)",
    puissancePotentiel:
      "S'entraîne avec l'Ange Merus pour maîtriser l'Ultra Instinct Signe à volonté, puis accède pleinement à l'Ultra Instinct Maîtrisé après le sacrifice de Merus, écrasant Moro-73 (DBS Manga, chap. 59-66).",
    forceDeFrappe:
      "Surclasse Moro fusionné avec Seven-Three d'un seul coup au plexus ; déploie un avatar géant de ki (Susanoo d'énergie) pour immobiliser Moro fusionné à la Terre (DBS Manga, chap. 66).",
    forceDeSoulever: "Retient et bloque la main géante de Moro-Terre avec son avatar d'énergie.",
    portee:
      "Planétaire à Cosmique ; Shunkan Idō sur de vastes distances galactiques entre Yardrat, la Terre et le QG de la Patrouille Galactique.",
    vitesseCombat:
      "Inaccessible à Moro-73 ; son corps se durcit automatiquement pour briser la main de Moro à l'impact (DBS Manga, chap. 65).",
    durabilite:
      "Encaisse sans broncher les coups de Moro-73 grâce au durcissement réflexe de l'Ultra Instinct Maîtrisé.",
    vitesseDeplacement:
      "Shunkan Idō perfectionné sur Yardrat (apprentissage d'un contrôle spirituel accru auprès de Pybara).",
    intelligence:
      "Combine l'enseignement de Merus et le contrôle spirituel Yardrat ; toutefois cède à sa tendance à laisser une chance de rédemption à Moro.",
    faiblesse:
      "Donne un Senzu à Moro (chap. 65), permettant à ce dernier de copier la puissance de Merus et de fusionner avec la Terre.",
  },
  granolah: {
    tierSummary:
      "Ultra Instinct adapté à sa propre nature (True Ultra Instinct, DBS Manga chap. 68-87)",
    puissancePotentiel:
      "Whis lui apprend à utiliser l'Ultra Instinct sous forme de base/SSJ/Blue sans se limiter à une transformation, puis Goku forge son « Véritable Ultra Instinct » (Signe chargé d'émotion Saiyan) face à Gas (DBS Manga, chap. 71-86).",
    forceDeFrappe:
      "Rivalise avec Granolah et Gas (les deux guerriers les plus forts de l'univers par vœu), avant d'être instantanément mis KO avec Vegeta par Black Freezer (chap. 87).",
    forceDeSoulever:
      "Projette Gas hors de l'atmosphère et résiste aux techniques de création d'armes de ki et télékinésie lourde.",
    portee:
      "Interplanétaire : combat avec Gas à travers plusieurs planètes via téléportation instantanée (chap. 81-82).",
    vitesseCombat:
      "Esquive les tirs vitaux de Granolah et affronte Gas à des vitesses supérieures au Shunkan Idō.",
    durabilite:
      "Encaisse des frappes aux points vitaux ; la précision de l'Ultra Instinct diminue cependant à mesure que son endurance s'érode (chap. 73).",
    vitesseDeplacement: "Course-poursuite interplanétaire par Shunkan Idō successifs avec Gas.",
    intelligence:
      "Découvre la nature de sa propre fierté Saiyan (héritée de Bardock) pour dépasser la rigidité d'une copie de l'Ultra Instinct des Anges.",
    faiblesse:
      "L'Ultra Instinct argenté perd en précision avec la fatigue prolongée ; surclassé nettement par Black Freezer en un coup (chap. 87).",
  },
  blackfrieza: {
    tierSummary: "Post-Granolah · Entraînement sur la planète de Beerus contre Black Freezer",
    puissancePotentiel:
      "Après l'apparition de Black Freezer (qui a mis KO Goku True UI et Vegeta Ultra Ego en un coup après 10 ans d'entraînement dans une salle temporelle, chap. 87), Goku s'entraîne sans relâche chez Beerus avec Vegeta, Broly et Gohan.",
    forceDeFrappe:
      "Capable d'échanger à parité avec Gohan Beast en combat d'entraînement à pleine puissance (DBS Manga, chap. 103).",
    forceDeSoulever: "Force physique post-Granolah en progression continue.",
    portee: "Cosmique / Shunkan Idō.",
    vitesseCombat:
      "Suit la vitesse explosive de Gohan Beast en Ultra Instinct Maîtrisé (DBS Manga, chap. 103).",
    durabilite:
      "Résiste aux assauts de Gohan Beast sans céder facilement malgré un duel très engagé.",
    vitesseDeplacement: "Vol cosmique et Shunkan Idō.",
    intelligence:
      "Évalue le niveau de Gohan Beast et de Broly comme nouveaux piliers de défense face à la menace de Black Freezer.",
    faiblesse: "Accuse encore un retard majeur face à la puissance actuelle de Black Freezer.",
  },
  superhero: {
    tierSummary:
      "Ultra Instinct Maîtrisé · Duel amical contre Gohan Beast (DBS Manga, chap. 102-103)",
    puissancePotentiel:
      "Pendant les événements du film Super Hero, Goku s'entraîne avec Vegeta et Broly sur la planète de Beerus (sans utilisation de transformations lors du duel contre Vegeta, que Vegeta remporte de justesse). Ensuite, il affronte Gohan Beast en Ultra Instinct Maîtrisé (chap. 102-103).",
    forceDeFrappe:
      "Échange des coups d'une intensité maximale face à Gohan Beast et teste le progrès de Broly en Super Saiyan contrôlé.",
    forceDeSoulever: "Duel physique pur contre Vegeta en forme de base sur la planète de Beerus.",
    portee: "Cosmique / Shunkan Idō.",
    vitesseCombat:
      "Esquive et contre-attaque en Ultra Instinct Maîtrisé ; se fait toutefois toucher par une accélération soudaine de Gohan Beast (chap. 103).",
    durabilite:
      "Endurance de très haut niveau : soutient un long combat de pure forme de base face à Vegeta jusqu'à l'épuisement simultané.",
    vitesseDeplacement: "Vol cosmique et Shunkan Idō.",
    intelligence:
      "Guide Broly pour lui apprendre à canaliser sa rage sans perdre la raison et encourage la relève (Gohan, Goten, Trunks).",
    faiblesse: "Surpris par les pics de vitesse explosifs de Gohan Beast malgré l'Ultra Instinct.",
  },

  // ── Dragon Ball GT ─────────────────────────────────────────────────────────
  gtblackstar: {
    tierSummary: "Dérivé GT · Rajeuni par les Black Star Dragon Balls · Base / SSJ / SSJ3",
    puissancePotentiel:
      "Cinq ans après la fin de Z (entraînement avec Oob), la forme de base de Goku surpasse largement son niveau de fin DBZ (capable d'affronter Oob puis le Général Rilldo), malgré son rajeunissement involontaire en enfant par Pilaf (DBGT, ép. 1-24).",
    forceDeFrappe:
      "Vainc Ledgic, le Général Rilldo (plus fort que Majin Buu selon Goku) et Baby sous ses premières formes.",
    forceDeSoulever:
      "Souvent limité physiquement uniquement par son petit gabarit dans les combats au sol.",
    portee: "Galactique (voyage spatial) ; Kamehameha, Kikōha.",
    vitesseCombat: "Très supérieure à ses ennemis de l'espace malgré son corps d'enfant.",
    durabilite:
      "Corps d'enfant moins endurant pour soutenir les transformations consommatrices de ki (comme le SSJ3).",
    vitesseDeplacement:
      "Le rajeunissement perturbe son contrôle du Shunkan Idō : il ne parvient plus à se téléporter sur de longues distances au début de GT.",
    intelligence: "Expérience de vétéran conservée intacte dans un corps d'enfant.",
    faiblesse:
      "Corps rajeuni : le Super Saiyan 3 ne tient que quelques secondes avant de le faire retomber en forme de base ; Shunkan Idō instable.",
  },
  gtbaby: {
    tierSummary: "Dérivé GT · Golden Ōzaru → Super Saiyan 4 (DBGT, ép. 25-40)",
    puissancePotentiel:
      "Écrasé en SSJ3 par Baby Vegeta, Goku fait repousser sa queue grâce au Vieux Kaïōshin, devient Golden Ōzaru devant la Terre pleine, puis retrouve la raison grâce à Pan pour atteindre le **Super Saiyan 4** (DBGT, ép. 34-35).",
    forceDeFrappe:
      "En Super Saiyan 4, domine Baby Vegeta Super 2, survit au Revenge Death Ball et achève Baby d'un **10x Kamehameha** (Kamehameha rouge décuplé) en le projetant dans le Soleil (DBGT, ép. 39).",
    forceDeSoulever:
      "Arrête à mains nues la boule d'énergie colossale Revenge Death Ball de Baby Golden Ōzaru.",
    portee:
      "Interplanétaire / Stellaire (envoie la capsule de Baby jusque dans le Soleil avec un Kamehameha x10).",
    vitesseCombat:
      "Surclasse Baby Vegeta grâce au corps redevenu adulte en SSJ4 et au Shunkan Idō pleinement retrouvé.",
    durabilite:
      "Le corps de SSJ4 restaure sa stature adulte et encaisse les attaques massives de Baby Golden Ōzaru.",
    vitesseDeplacement: "Shunkan Idō pleinement opérationnel en Super Saiyan 4.",
    intelligence:
      "Maîtrise son instinct primal d'Ōzaru pour fusionner la puissance du Grand Singe et du Super Saiyan dans une forme stable.",
    faiblesse:
      "Le SSJ4 s'annule si son énergie tombe à zéro, le ramenant à son corps d'enfant vulnérable.",
  },
  gtsuper17: {
    tierSummary: "Dérivé GT · Super Saiyan 4 vs Super C-17 · Ryūken (Poing du Dragon)",
    puissancePotentiel:
      "Enfermé en Enfer puis revenu sur Terre, Goku SSJ4 affronte Super C-17 dont la barrière absorbe toute énergie de ki (DBGT, ép. 42-47).",
    forceDeFrappe:
      "Perfore Super C-17 de part en part avec le **Poing du Dragon (Ryūken)** suivi d'un Kamehameha grâce à l'ouverture créée par C-18 (DBGT, ép. 47).",
    forceDeSoulever: "Lutte au corps-à-corps contre un cyborg doté d'une force physique immense.",
    portee: "Planétaire / Dimensionnel (s'évade des Enfers).",
    vitesseCombat: "Suit Super C-17 au corps-à-corps.",
    durabilite: "Résiste à la Shocking Death Ball et aux assauts prolongés de Super C-17.",
    vitesseDeplacement: "Vol à grande vitesse et Shunkan Idō.",
    intelligence:
      "Découvre que Super C-17 est immobile et vulnérable lorsqu'il absorbe de l'énergie, et exploite la diversion de C-18.",
    faiblesse:
      "Ses attaques de ki (dont le Kamehameha x10) renforcent involontairement Super C-17 avant qu'il ne comprenne le mécanisme d'absorption.",
  },
  gtshadowdragons: {
    tierSummary:
      "Dérivé GT · Super Saiyan 4 Full Power & Super Genkidama Universel (DBGT, ép. 48-64)",
    puissancePotentiel:
      "Affronte les sept Dragons Maléfiques, atteint le SSJ4 Full Power en recevant le ki de Gohan, Goten, Trunks et Pan, fusionne en Gogeta SSJ4 avec Vegeta, puis conclut l'œuvre par un **Super Genkidama universel** alimenté par tout l'univers contre Li Shenron (Omega Shenron) (DBGT, ép. 63-64).",
    forceDeFrappe:
      "Transperce Li Shenron avec le Ryūken (Dragon Fist) puis pulvérise Omega Shenron par le Genkidama universel.",
    forceDeSoulever:
      "Résiste à la gravité écrasante et aux attaques élémentaires des Dragons Maléfiques (glace, feu, vent, négativité).",
    portee:
      "Universelle : collecte l'énergie de l'ensemble de la galaxie et des planètes amies pour le Genkidama final.",
    vitesseCombat:
      "Combat aveugle contre Eis/Nuova Shenron en s'appuyant sur la perception du ki et des sens.",
    durabilite:
      "Résiste à la chaleur solaire de Nuova Shenron (6 000 °C) et aux assauts d'Omega Shenron même gravement blessé.",
    vitesseDeplacement: "Vol et Shunkan Idō.",
    intelligence:
      "Neutralise plusieurs Dragons Maléfiques en retournant leurs propres éléments contre eux (comme la pollution ou le vent).",
    faiblesse:
      "Rajeuni en enfant ; la cécité temporaire causée par Eis Shenron complique son combat ; limite énergétique en fin de bataille.",
  },

  // ── Dragon Ball Daima ──────────────────────────────────────────────────────
  daima: {
    tierSummary: "Canon Supervisé (Toriyama) · Corps miniaturisé · SSJ1 / SSJ2 / SSJ3 / SSJ4 Daima",
    puissancePotentiel:
      "Rajeuni en enfant par le vœu de Gomah aux Dragon Balls de la Terre peu après la défaite de Majin Buu (Dragon Ball Daima). Conserve néanmoins l'accès au Super Saiyan, SSJ2, SSJ3 et atteint une nouvelle forme de **Super Saiyan 4** grâce à Neva puis en version adulte dans le Royaume des Démons.",
    forceDeFrappe:
      "Terrasse Tamagami Numéro Trois à mains nues / en SSJ, tient tête à Gomah porteur du Troisième Œil Maléfique en SSJ3 et SSJ4 Daima.",
    forceDeSoulever:
      "S'adapte rapidement à la gravité lourde de certains mondes du Royaume des Démons malgré son corps miniaturisé.",
    portee: "Corps-à-corps, retour du Nyoibō (bâton magique), Kamehameha massif en SSJ4 Daima.",
    vitesseCombat:
      "Compense au départ la perte d'allonge de son petit corps par son agilité et la reprise du Nyoibō.",
    durabilite:
      "Résiste à la magie du Troisième Œil de Gomah et aux attaques énergétiques dans le Premier Monde des Démons.",
    vitesseDeplacement:
      "Utilise le Nyoibō, le Bukūjutsu (d'abord alourdi par le corps miniaturisé puis parfaitement maîtrisé en SSJ).",
    intelligence:
      "S'adapte immédiatement à son changement de taille en ressortant le Nyoibō pour compenser sa portée réduite.",
    faiblesse:
      "Portée et inertie initialement réduites par le rajeunissement de Gomah ; dépendance à la magie de Neva pour déclencher le premier SSJ4 dans le Royaume des Démons.",
  },
};

const GOKU_ALTERNATE_PWS: Record<string, PwsFields> = {
  "son-goku-xeno": {
    tierSummary: "Hors-canon SDBH · Xeno Goku (Patrouilleur du Temps · Base / SSJ4 Limit Breaker)",
    puissancePotentiel:
      "Version alternative issue d'une ligne proche de GT recrutée par la Patrouille du Temps : sa seule transformation en Super Saiyan 4 menace l'équilibre spatio-temporel selon Chronoa (Super Dragon Ball Heroes).",
    forceDeFrappe:
      "Multiverselle / Spatio-temporelle : rivalise avec Goku CC SSB dans Planète Prison puis atteint le **Super Saiyan 4 Limit Breaker** en recevant le ki de ses alliés.",
    forceDeSoulever: "Résiste aux chocs de guerriers dimensionnels comme Cumber et Fu.",
    portee: "Multi-dimensionnelle & Temporelle (Nyoibō, Ryūken, Kamehameha x10).",
    vitesseCombat:
      "Suit le rythme du Super Saiyan Blue de Goku CC et des entités manipulant le temps.",
    durabilite:
      "Encaisse des combats prolongés contre des menaces multiverselles (Cumber, Demigra, Fu).",
    vitesseDeplacement: "Shunkan Idō inter-temporel et vol.",
    intelligence:
      "Stratège aguerri de la Patrouille du Temps : respecte les protocoles temporels tout en protégeant les lignes du temps.",
    faiblesse:
      "Bridé par Chronoa qui lui interdit souvent de libérer le SSJ4 afin de ne pas fracturer le cours du temps.",
  },
  "son-goku-cc": {
    tierSummary: "Hors-canon SDBH · Goku Capsule Corp (SSB / Ultra Instinct / Arbre Universel)",
    puissancePotentiel:
      "Version issue de la continuité Super dans Super Dragon Ball Heroes : maîtrise le Super Saiyan Blue, l'Ultra Instinct Prémices/Maîtrisé et absorbe même l'énergie de l'Arbre Universel (Universal Blue).",
    forceDeFrappe:
      "Multiverselle+ : brise la sphère de Fu et repousse les entités cosmiques grâce à l'Ultra Instinct et à l'Universal Blue.",
    forceDeSoulever: "Lutte physiquement contre Cumber, Hearts et Fu Roi Sombre.",
    portee:
      "Multi-universelle (vagues d'énergie traversant la Planète Prison et l'Arbre Universel).",
    vitesseCombat:
      "Réaction autonome en Ultra Instinct face aux attaques spatio-temporelles de Hearts et Fu.",
    durabilite:
      "Résiste à l'aura maléfique de Cumber (qui corrompt les Saiyans) en accédant à l'Ultra Instinct.",
    vitesseDeplacement: "Shunkan Idō et vol.",
    intelligence:
      "Coopère étroitement avec Xeno Goku et Vegeta CC pour coordonner les défenses multiverselles.",
    faiblesse: "Épuisement sévère après les surcharges d'Ultra Instinct et d'énergie externe.",
  },
  "son-goku-god-fusion": {
    tierSummary: "Attraction 4-D · Son Gokū God Fusion (Fusion avec le public · DBZ The Real 4-D)",
    puissancePotentiel:
      "Forme exclusive à l'attraction *Dragon Ball Z: The Real 4-D at Super Tenkaichi Budokai* : Goku fusionne symboliquement avec le public de la salle pour vaincre Broly God.",
    forceDeFrappe:
      "Dépasse Broly God (capable de dominer Goku & Vegeta SSB) grâce au Kamehameha final amplifié par la fusion avec le public.",
    forceDeSoulever: "Force physique de niveau Super Saiyan Blue amplifiée par la fusion.",
    portee: "Arène 4-D / Interdimensionnelle.",
    vitesseCombat: "Surpasse la vitesse de Broly God.",
    durabilite: "Résiste aux assauts de Broly God durant le combat final.",
    vitesseDeplacement: "Vol à très haute vitesse.",
    intelligence: "Combat instinctif et coopération directe avec les spectateurs.",
    faiblesse: "Forme ponctuelle liée à la fusion temporaire avec le public de l'attraction.",
  },
  "son-goku-jump-force": {
    tierSummary: "Jeu vidéo · Goku Jump Force (SSJ / SSB · Énergie Umbras)",
    puissancePotentiel:
      "Représentation crossover de Goku dans *Jump Force* : passe de la base au Super Saiyan puis au Super Saiyan Blue pour affronter Kane, Galena et Prometheus.",
    forceDeFrappe:
      "Super Kamehameha et Genkidama capables de repousser Prometheus et les Venoms alimentés par les cubes Umbras.",
    forceDeSoulever: "Force physique standard de Goku DBS dans le jeu.",
    portee: "Arène / Multi-mondes (connexion entre le monde réel et le Jump World).",
    vitesseCombat: "Enchaînements rapides et téléportations courtes en Super Saiyan Blue.",
    durabilite: "Résiste aux attaques de Prometheus et des cubes Umbras.",
    vitesseDeplacement: "Shunkan Idō en combat et vol.",
    intelligence: "Sens du combat habituel et esprit de camaraderie inter-univers (Luffy, Naruto).",
    faiblesse: "Équilibrage propre au jeu vidéo crossover ; dépendant de sa jauge de ki.",
  },
};

const KID_BUU_PWS: PwsFields = {
  tierSummary:
    "Canon Absolu (Manga Tome 42) & Daizenshuu 2/7 · Forme originelle et ultime de Majin Buu (Kid Buu > Buuhan)",
  puissancePotentiel:
    "Forme originelle, pure et débridée de Majin Buu, débarrassée de l'influence apaisante des Kaïōshin absorbés (Manga, Tome 42, chap. 508 ; Daizenshuu 2 : « ennemi le plus fort de l'univers »). Selon la doctrine canonique DBFR, Kid Buu représente le sommet de dangerosité et de puissance de Majin Buu, au-dessus de Buuhan et de Goku SSJ3.",
  forceDeFrappe:
    "Multi-Solaire / Galactique : pulvérise la Terre instantanément dès sa réapparition d'une seule boule d'énergie (Planet Burst / Vanishing Ball, Manga chap. 508), puis détruit des planètes en série dans l'Au-delà avant de ravager le Kaiōshinkai (monde sacré équivalent à plusieurs planètes, Manga chap. 509-514).",
  forceDeSoulever:
    "Domine physiquement Vegeta SSJ2 et le Gros Buu ; parvient même à repousser temporairement le Super Genkidama de la Terre entière avant que Goku ne retrouve sa pleine force grâce au vœu de Porunga (Manga, Tome 42, chap. 516).",
  portee:
    "Interplanétaire à Interdimensionnelle : attaque capable d'oblitérer une planète d'un seul geste ; maîtrise immédiatement le **Kaikai** (téléportation divine des Kaïōshin) simplement en observant Kibito-Shin l'exécuter une fois, ce qui lui permet de voyager jusqu'à l'Au-delà et au Kaiōshinkai (Manga, Tome 42, chap. 509).",
  vitesseCombat:
    "Massivement FTL+ / Imprévisible : soutient et finit par user Goku Super Saiyan 3 par un rythme incessant d'attaques sauvages, acrobatiques et d'étirements élastiques impossibles à anticiper (Manga, Tome 42, chap. 510-512).",
  durabilite:
    "Régénération quasi infinie tant qu'une seule particule subsiste : se reconstitue même après avoir été vaporisé en poussière par la déflagration de la Terre ou par le Kamehameha de Goku SSJ3, sans jamais ressentir de fatigue ni de baisse de ki (Manga, Tome 42, chap. 508-512). Seul le Super Genkidama alimenté par la Terre, Namek et l'Autre Monde parvient à désintégrer intégralement son essence maléfique.",
  vitesseDeplacement:
    "Vol supersonique/cosmique + **Kaikai** instantané à travers les dimensions (Monde des Vivants → Au-delà → Monde des Kaïōshin, Manga chap. 509).",
  intelligence:
    "Purement instinctif et destructeur, mais doté d'un mimétisme martial prodigieux : copie instantanément le **Kamehameha** de Goku et le **Kaikai** de Kibito-Shin au premier coup d'œil (Manga, Tome 42, chap. 509-510). Réagit aux provocations (s'endort devant Goku/Vegeta pour les narguer).",
  faiblesse:
    "Aucune garde tactique ni retenue stratégique : encaisse les coups de plein fouet par pur chaos (compensé par sa régénération) et sous-estime la solidarité des mortels (Super Genkidama + réveil du Gros Buu + intervention de Mr Satan et Vegeta).",
};

const GOKU_SUMMARY_PWS: PwsFields = {
  tierSummary: "Synthèse toutes ères · De 10 BP (Mont Paozu) à l'Ultra Instinct (DBS)",
  puissancePotentiel:
    "Physiologie Saiyan (Zenkai) et dépassement perpétuel des limites : 10 BP au chapitre 1 (Daizenshuu 7, pl. 78), 416 → 32 000 BP en Saga Saiyan, 3 000 000 → 150 000 000 BP en Super Saiyan sur Namek (Daizenshuu 7, p. 83), puis SSJ2, SSJ3, Super Saiyan God, Super Saiyan Blue et Ultra Instinct Maîtrisé.",
  forceDeFrappe:
    "De la destruction de rochers (DB) à l'ébranlement du macrocosme de l'Univers 7 en SSJ God (DBS chap. 4 / ép. 12) et du Monde du Néant en Ultra Instinct (DBS ép. 129-130).",
  forceDeSoulever:
    "De la voiture de Bulma (chap. 1) à 40 tonnes en base dans l'Au-delà sans effort en Super Saiyan (Manga Tome 36, chap. 428) et aux tenues de Whis sur la planète de Beerus.",
  portee:
    "Corps-à-corps, Nyoibō, Kamehameha planétaire/cosmique et Shunkan Idō interplanétaire/interdimensionnel (Terre ↔ Namek ↔ Kaiōshinkai).",
  vitesseCombat:
    "Hypersonique (21e/22e Tournois) → Relativiste/FTL (DBZ) → Réflexe autonome instantané en Ultra Instinct Maîtrisé (DBS).",
  durabilite:
    "Pare-balles dès le chapitre 1 → résistance stellaire et cosmique conditionnée par la garde de ki ; vulnérable si le ki défensif est totalement abaissé.",
  vitesseDeplacement:
    "Nuage Magique (Kinto-un) → Bukūjutsu → Shunkan Idō (Téléportation instantanée apprise sur Yardrat, Manga chap. 336).",
  intelligence:
    "Naïf au quotidien mais génie martial absolu : apprend le Kamehameha en une vue (Tome 2), maîtrise la lecture du ki et s'adapte en temps réel aux techniques adverses (Saut Temporel, Mafūba, Ultra Instinct).",
  faiblesse:
    "Excès de confiance et sens du combat équitable (Senzu donné à Cell et Moro) ; relâchement de garde hors tension ; drainage énergétique des formes extrêmes (Kaioken x3/x4, SSJ3 living body, Ultra Instinct initial).",
};

/**
 * Resolves the 9-category PWS profile for a character + optional active saga variant.
 * Returns null only for characters without a curated saga/version PWS profile.
 */
export function resolveCharacterPwsProfile({
  characterSlug,
  characterName,
  variantSagaSlug,
  variantSagaName,
  variantSlug,
}: {
  characterSlug: string;
  characterName: string;
  variantSagaSlug?: string | null;
  variantSagaName?: string | null;
  variantSlug?: string | null;
}): PwsProfile | null {
  const charToken = canonicalToken(characterSlug || characterName);

  // Kid Buu / Majin Buu Pur
  if (
    charToken.includes("kidbuu") ||
    charToken.includes("majinbuupur") ||
    charToken.includes("boopur")
  ) {
    return buildEntries(KID_BUU_PWS);
  }

  // Alternate Goku versions (Xeno, CC, God Fusion, Jump Force)
  if (characterSlug in GOKU_ALTERNATE_PWS) {
    return buildEntries(GOKU_ALTERNATE_PWS[characterSlug]!);
  }

  // Main Son Goku
  if (charToken === "songoku" || characterSlug === "son-goku") {
    const sagaToken = canonicalToken(variantSagaSlug || variantSagaName || variantSlug);
    if (!sagaToken) {
      return buildEntries(GOKU_SUMMARY_PWS);
    }

    if (sagaToken.includes("pilaf")) return buildEntries(GOKU_SAGA_PWS.pilaf!);
    if (sagaToken.includes("tournament21") || sagaToken.includes("21etenkaichi"))
      return buildEntries(GOKU_SAGA_PWS.tournament21!);
    if (sagaToken.includes("redribbon")) return buildEntries(GOKU_SAGA_PWS.redribbon!);
    if (sagaToken.includes("uranai") || sagaToken.includes("baba"))
      return buildEntries(GOKU_SAGA_PWS.uranai!);
    if (
      sagaToken.includes("tournament22") ||
      sagaToken.includes("22etournoi") ||
      sagaToken.includes("tenshinhan")
    )
      return buildEntries(GOKU_SAGA_PWS.tournament22b!);
    if (sagaToken.includes("piccolodaimao")) return buildEntries(GOKU_SAGA_PWS.piccolodaimao!);
    if (sagaToken.includes("tournament23") || sagaToken.includes("23etenkaichi"))
      return buildEntries(GOKU_SAGA_PWS.tournament23!);

    if (sagaToken.includes("bardock")) return buildEntries(GOKU_SAGA_PWS.bardock!);
    if (sagaToken === "saiyan" || sagaToken === "saiyans" || sagaToken === "gokusaiyan")
      return buildEntries(GOKU_SAGA_PWS.saiyan!);
    if (sagaToken.includes("namek")) return buildEntries(GOKU_SAGA_PWS.namek!);
    if (sagaToken.includes("freezer") || sagaToken.includes("frieza")) {
      if (sagaToken.includes("black")) return buildEntries(GOKU_SAGA_PWS.blackfrieza!);
      if (sagaToken.includes("golden") || sagaToken.includes("resurrection"))
        return buildEntries(GOKU_SAGA_PWS.goldenfrieza!);
      return buildEntries(GOKU_SAGA_PWS.sagafreezer!);
    }
    if (sagaToken.includes("retoursurterre")) return buildEntries(GOKU_SAGA_PWS.retour!);
    if (sagaToken.includes("android") || sagaToken.includes("cyborg"))
      return buildEntries(GOKU_SAGA_PWS.androids!);
    if (sagaToken.includes("cell")) return buildEntries(GOKU_SAGA_PWS.cell!);
    if (sagaToken.includes("greatsaiyaman")) return buildEntries(GOKU_SAGA_PWS.greatsaiyaman!);
    if (sagaToken.includes("buu") || sagaToken.includes("boo"))
      return buildEntries(GOKU_SAGA_PWS.buu!);
    if (sagaToken.includes("oav2008") || sagaToken.includes("tarble") || sagaToken.includes("amis"))
      return buildEntries(GOKU_SAGA_PWS.oav2008!);

    if (sagaToken === "god" || sagaToken.includes("battleofgods") || sagaToken === "gokugod")
      return buildEntries(GOKU_SAGA_PWS.god!);
    if (sagaToken.includes("goldenfrieza") || sagaToken.includes("resurrectionf"))
      return buildEntries(GOKU_SAGA_PWS.goldenfrieza!);
    if (sagaToken.includes("champa") || sagaToken.includes("univers6"))
      return buildEntries(GOKU_SAGA_PWS.champa!);
    if (sagaToken.includes("futuretrunks") || sagaToken.includes("trunksdufutur"))
      return buildEntries(GOKU_SAGA_PWS.futuretrunks!);
    if (sagaToken.includes("tournamentofpower") || sagaToken.includes("surviedelunivers"))
      return buildEntries(GOKU_SAGA_PWS.tournamentofpower!);
    if (sagaToken.includes("broly")) return buildEntries(GOKU_SAGA_PWS.broly!);
    if (sagaToken.includes("moro")) return buildEntries(GOKU_SAGA_PWS.moro!);
    if (sagaToken.includes("granolah")) return buildEntries(GOKU_SAGA_PWS.granolah!);
    if (sagaToken.includes("superhero")) return buildEntries(GOKU_SAGA_PWS.superhero!);

    if (sagaToken.includes("blackstar")) return buildEntries(GOKU_SAGA_PWS.gtblackstar!);
    if (sagaToken.includes("baby")) return buildEntries(GOKU_SAGA_PWS.gtbaby!);
    if (sagaToken.includes("super17") || sagaToken.includes("superc17"))
      return buildEntries(GOKU_SAGA_PWS.gtsuper17!);
    if (sagaToken.includes("shadowdragons") || sagaToken.includes("dragonsmalefiques"))
      return buildEntries(GOKU_SAGA_PWS.gtshadowdragons!);

    if (sagaToken.includes("daima")) return buildEntries(GOKU_SAGA_PWS.daima!);

    return buildEntries(GOKU_SUMMARY_PWS);
  }

  return null;
}
