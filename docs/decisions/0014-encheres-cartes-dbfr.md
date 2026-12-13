# ADR 0014 : Catalogue complet des cartes Dragon Ball et architecture des Enchères DBFR

- **Statut** : Proposé
- **Date** : 2026-12-13
- **Décideurs** : équipe Shenron (`corpus-cards`, `coordinator`, responsables économie & wiki)
- **Pilier(s) concerné(s)** : Wiki Cartes (`/wiki/cards`), Économie Zeni (`apps/bot`, `shenron-api`), Cloudflare Workers & PostgreSQL (`n3`)

## Contexte

Le catalogue `/wiki/cards` répertorie 14 gammes officielles dans `OFFICIAL_DRAGON_BALL_CARD_LINES` (`apps/site/src/components/wiki/card-catalog-theme.ts`), et l'interface carte (`apps/site/src/app/wiki/cards/[slug]/page.tsx` et Quick View) affiche déjà l'amorce `auctionsComingSoonTitle` annonçant l'arrivée des enchères communautaires.

L'audit complet du 2026-12-13 sur PostgreSQL (`shenron_site`) et via `POST /api/admin/cards` (après passage à 100 % sur Dragon Ball Heroes grâce à `scripts/ops/mirror-dbh-cards.ts`) établit l'état exact suivant :

| #   | Gamme (`OFFICIAL_DRAGON_BALL_CARD_LINES`)             | État en base (`CardCatalogSeries`)                              |   Sets |    Cartes |                Illustrations | Lacunes critiques                                  |
| --- | ----------------------------------------------------- | --------------------------------------------------------------- | -----: | --------: | ---------------------------: | -------------------------------------------------- |
| 1   | `carddass-hondan` (Carddass Hondan, 1988–1997, JP)    | `dragon-ball-carddass-dzzci2`                                   |     27 |     1 136 |                   97 (8,5 %) | 1 039 scans manquants, 0 rareté, 0 date, 0 verso   |
| 2   | `carddass-fr` (Le Grand Combat, 1994–1997, FR)        | `dragon-ball-carddass-fr-ydt817`                                |     11 |       436 |                436 (100,0 %) | 0 rareté, 20 dates absentes, 0 verso               |
| 3   | `super-battle` (Carddass Super Battle, 1991–1997)     | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 4   | `visual-adventure` (Visual Adventure, 1991–1995)      | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 5   | `pp-cards` (PP Cards Amada, 1988–1996)                | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 6   | `barcode-character` (Super Barcode Wars, 1992–1995)   | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 7   | `data-carddass` (Data Carddass & Dragon Battlers)     | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 8   | `miracle-battle` (Miracle Battle Carddass, 2009–2014) | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 9   | `db-heroes` (Dragon Ball Heroes & SDBH, 2010–2024)    | `dragon-ball-heroes-qqcktq` + `super-dragon-ball-heroes-eu93ak` | 40 + 6 | 3 330 + 0 | 3 330 (100,0 %) DBH / 0 SDBH | 0 rareté, 0 date DBH ; 6 sets SDBH vides (0 carte) |
| 10  | `ic-carddass` (IC Carddass, 2015–2017)                | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 11  | `dbs-masters` (DBS Card Game — Masters, 2017–)        | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 12  | `dbs-fusion-world` (DBS Fusion World, 2024–)          | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 13  | `super-divers` (DB Super Divers, 2024–)               | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |
| 14  | `itajaga-wafer` (Itajaga & Wafer Stickers, 2016–)     | Non indexée                                                     |      0 |         0 |                            0 | Gamme entière à ingérer                            |

Points transverses observés en base :

- Aucune des 4 902 cartes actuelles ne possède de `rarity` ni de `description` ni de `backImageUrl`.
- La table `public."CardCatalogValuation"` compte `0` ligne : aucune cote historique n'alimente encore le filtre « Avec prix uniquement » ni les prix planchers d'enchères.
- Les primitives d'économie existent déjà côté bot et base : `bot.users.{zeni, zeni_frozen}` (`bigint`), `bot.inventory`, `bot.economy_flags`, `bot.economy_index`, ainsi que les méthodes `EconomyService` (`escrowStakes`, `payStakes`, `creditZeni`, `removeZeni` via `BackendClient` -> `shenron-api`).

## Décision

Nous lançons les Enchères DBFR (Wave 2) comme place de marché communautaire adossée au catalogue `CardCatalogCard`, avec séquestre atomique sur `bot.users.{zeni, zeni_frozen}` via `shenron-api`, alimentation automatique de `CardCatalogValuation` à chaque adjudication et diffusion d'alertes Discord via `apps/bot`, tout en comblant en amont les lacunes documentaires (images Carddass JP, raretés, SDBH et les 10 gammes manquantes).

### Architecture retenue

1. **Modèle de données PostgreSQL (`packages/db`)** :
   - `CardUserHolding` : détention vérifiée d'une carte (`id`, `userId` lié au compte Discord / `ba_user`, `cardId` FK `CardCatalogCard`, `quantity`, `lockedQuantity`, `condition`, `acquiredVia`, `updatedAt`), avec invariant `lockedQuantity <= quantity`.
   - `CardAuction` : lot mis aux enchères (`id`, `cardId`, `sellerId`, `holdingId`, `status` : `scheduled | live | settled | cancelled | expired`, `startingBidZeni`, `reserveZeni`, `minIncrementZeni`, `currentBidZeni`, `highestBidderId`, `startsAt`, `endsAt`, `extendedCount`, `settledAt`).
   - `CardAuctionBid` : journal append-only (`id`, `auctionId`, `bidderId`, `amountZeni`, `escrowTxId`, `status` : `active | outbid | won | refunded`, `createdAt`).
2. **Séquestre Zeni atomique (`shenron-api` + `bot.users`)** :
   - Source de vérité unique : `bot.users.zeni` (disponible) et `bot.users.zeni_frozen` (gelé), en réutilisant le pattern `escrowStakes` / `payStakes` déjà en service pour les mini-jeux Discord, sans jamais écrire de crédit ou débit côté navigateur ou bot sans validation SQL sérialisée (`SELECT ... FOR UPDATE`).
   - Lors d'une surenchère valide (`amountZeni >= max(startingBidZeni, currentBidZeni + minIncrementZeni)`), une seule transaction PostgreSQL : (a) vérifie `available = zeni - zeni_frozen >= amountZeni`, (b) incrémente `zeni_frozen` du nouvel enchérisseur de `amountZeni`, (c) décrémente `zeni_frozen` de l'enchérisseur précédent de `previousBidZeni` (`refunded`), et (d) met à jour `CardAuction` (`currentBidZeni`, `highestBidderId`).
   - En fin d'enchère (`settled`), le lot transfère atomiquement : débit définitif `zeni -= winningBid` et `zeni_frozen -= winningBid` chez l'acheteur, crédit `zeni += netPayout` chez le vendeur (après éventuelle taxe anti-inflation `economy_flags`), et transfert de `CardUserHolding`.
   - Parité avec `DragonCrystalProfile.zenis` : soit fusionner `DragonCrystalProfile.zenis` dans le solde unifié `bot.users.zeni` lors du raccordement Discord, soit réserver explicitement `DragonCrystalProfile` au seul mini-jeu sans jamais accepter deux portefeuilles concurrents pour les enchères.
3. **Anti-sniping et intégrité du catalogue** :
   - _Soft-close_ : toute enchère reçue dans les 120 dernières secondes avant `endsAt` repousse `endsAt` de 120 secondes (plafonné par un `maxExtensions` configurable) et notifie la page `/wiki/cards/[slug]` et Discord.
   - Règle zéro entité creuse : aucune carte dépourvue d'illustration (`frontImageUrl` ou R2) et de rareté vérifiée ne peut ouvrir une enchère publique.
   - À chaque enchère conclue (`settled`), insertion d'une observation dans `public."CardCatalogValuation"` (`currency = 'ZNI'`, `valueMin = valueMax = winningBid`, `sourceLabel = 'Encheres DBFR'`, `observedAt = CURRENT_DATE`).
4. **Intégration Cloudflare Workers + `apps/bot`** :
   - Lectures publiques (catalogue, enchères actives, historique des cotes) servies par `apps/site` via Hyperdrive (`GET /api/cards/auctions`), avec cache court revalidé sur mutation.
   - Écritures critiques (`POST /api/cards/auctions`, `/bid`, `/cancel`, règlement cron) exécutées par `shenron-api` sur `n3` (via service binding / RPC authentifié) afin d'exécuter les verrous transactionnels PG sans conflit de pooler.
   - `apps/bot` écoute les événements d'enchères (ouverture d'un lot rare, surenchère dans les dernières minutes, adjudication) et publie dans le salon dédié (`DISCORD_CHANNEL` / slash command `/encheres` + boutons d'action renvoyant vers `/wiki/cards/[slug]` ou enchère rapide autorisée).
5. **Plan de complétion des données pré-requis (Wave 1 -> Wave 2)** :
   - Miroir R2 des 1 039 cartes `Carddass Hondan` manquantes + attribution des raretés et dates sur les 4 902 cartes existantes.
   - Peuplement des 6 sets `Super Dragon Ball Heroes` (`eu93aky3vwnski85hrp9q8ha`) et ingestion progressive des 10 gammes non indexées (`Super Battle`, `Visual Adventure`, `PP Cards`, `Barcode`, `Data Carddass`, `Miracle Battle`, `IC Carddass`, `DBS Masters`, `Fusion World`, `Super Divers`, `Itajaga`).

## Options considérées

| Option                                                                    | Avantages                                                                                                         | Inconvénients                                                                                   |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Séquestre sur `bot.users.{zeni, zeni_frozen}` via `shenron-api` (retenue) | Réutilise le mécanisme `escrowStakes` prouvé en production, garantit la cohérence Discord/Site, zéro double solde | Nécessite un compte Discord lié (`ba_account`) et un appel RPC vers `n3` lors des enchères      |
| Portefeuille séparé sur `DragonCrystalProfile.zenis`                      | Déjà présent dans le schéma `public`                                                                              | Fragmenterait l'économie communautaire Discord et dupliquerait la logique anti-fraude           |
| Enchères directes dans Cloudflare Workers sans `shenron-api`              | Latence faible en lecture                                                                                         | Hyperdrive en mode transaction pooling rend les verrous `FOR UPDATE` multi-étapes plus fragiles |

## Conséquences

- Positives : économie Zeni unifiée Web + Discord ; alimentation réelle de `CardCatalogValuation` par la demande communautaire ; réutilisation directe des composants UI déjà amorcés sur `/wiki/cards/[slug]`.
- Négatives : obligation de lier un identifiant utilisateur cohérent entre BetterAuth (`ba_user`) et `bot.users.id` (Discord ID) avant d'enchérir.
- Travaux induits :
  1. Compléter le miroir `Carddass Hondan` (1 039 cartes) et les métadonnées (`rarity`, `releaseDate`, `SDBH`) avant l'ouverture publique des enchères.
  2. Ajouter les migrations Drizzle (`packages/db`) pour `CardUserHolding`, `CardAuction`, `CardAuctionBid`.
  3. Implémenter les endpoints `shenron-api` + routes Next.js `/api/cards/auctions/*` + commandes Discord `/encheres` dans `apps/bot`.

## Vérification

- Audit de complétude carte : `bun scripts/ops/mirror-dbh-cards.ts --audit` (`Dragon Ball Heroes` : 3 330 / 3 330 = 100,0 %, `Carddass Francais` : 436 / 436 = 100,0 %, `Carddass` : 97 / 1 136 = 8,5 %, `SDBH` : 0 carte).
- Vérification SQL sur `n3` : `SELECT s.name, count(c.id), count(c."frontImageUrl"), count(c.rarity) FROM "CardCatalogSeries" ...` et `SELECT count(*) FROM "CardCatalogValuation"`.
- Après implémentation Wave 2 : tests d'intégration concurrence (`N` enchères parallèles avec vérification de l'invariant `SUM(zeni_frozen) = SUM(enchères actives)` et `zeni_frozen <= zeni`).

## Références

- `scripts/ops/mirror-dbh-cards.ts` (miroir idempotent DBH -> R2)
- `apps/site/src/components/wiki/card-catalog-theme.ts` (`OFFICIAL_DRAGON_BALL_CARD_LINES`)
- `apps/site/src/app/api/admin/cards/route.ts`
- `apps/bot/src/services/EconomyService.ts` (`escrowStakes`, `payStakes`, `creditZeni`, `removeZeni`)
- `packages/db/src/schema.ts` (`CardCatalogSeries`, `CardCatalogSet`, `CardCatalogCard`, `CardCatalogValuation`, `DragonCrystalProfile`)
- `packages/db/src/bot-schema.ts` (`bot.users`, `bot.inventory`, `bot.economy_flags`, `bot.economy_index`)
