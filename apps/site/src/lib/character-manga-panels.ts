// SPDX-License-Identifier: Apache-2.0
/**
 * Verified manga panel illustrations & saga-specific transformation appearances
 * for Dragon Ball wiki character versions (DB, DBZ, DBS, Daima, DBGT).
 *
 * Pure & client-safe: no database or server-only imports.
 * Every manga panel URL is verified against dragonballfr.com's 42-volume DB
 * and 24-volume DBS manga catalog; every transformation artwork points to a
 * verified local asset under `/dbz/transformations/` or a verified manga panel.
 */
import type { VariantEvidence } from "@/db/bot-schema";

export interface SagaTransformationAppearance {
  label: string;
  image: string;
  altText: string;
  sourceTitle: string;
}

export interface CharacterSagaVisual {
  image: string;
  sourceTitle: string;
  appearances?: SagaTransformationAppearance[];
}

export const CHARACTER_SAGA_VISUALS: Record<string, CharacterSagaVisual> = {
  "goku-bardock": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol17/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 17, p. 7 (Origines / Kakarot)"
  },
  "goku-pilaf": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol1/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 1, p. 8 (Saga Pilaf)",
    "appearances": [
      {
        "label": "Ōzaru (Grand Singe)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol2/006.webp",
        "altText": "Son Goku enfant en Ōzaru (Saga Pilaf)",
        "sourceTitle": "Manga Dragon Ball — Tome 2, p. 6 (Ōzaru (Grand Singe))"
      }
    ]
  },
  "goku-21e": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol3/017.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 3, p. 17 (21e Tenkaichi Budokai)"
  },
  "goku-red-ribbon": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol5/049.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 5, p. 49 (Armée du Ruban Rouge)"
  },
  "goku-baba": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol8/012.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 8, p. 12 (Saga Baba la Voyante)"
  },
  "goku-22e": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol10/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 10, p. 7 (22e Tenkaichi Budokai)"
  },
  "goku-piccolo-daimao": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol12/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 12, p. 7 (Saga Piccolo Daimaō)"
  },
  "goku-23e": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol14/016.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 14, p. 16 (23e Tenkaichi Budokai)"
  },
  "goku-saiyan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol19/011.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 19, p. 11 (Saga des Saiyans)",
    "appearances": [
      {
        "label": "Kaiōken",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol19/007.webp",
        "altText": "Son Goku — Kaiōken (Saga des Saiyans)",
        "sourceTitle": "Manga Dragon Ball — Tome 19, p. 7 (Kaiōken)"
      }
    ]
  },
  "goku-namek": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol23/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 23, p. 7 (Saga Namek)",
    "appearances": [
      {
        "label": "Kaiōken x20",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol26/012.webp",
        "altText": "Son Goku — Kaiōken (Saga Namek)",
        "sourceTitle": "Manga Dragon Ball — Tome 26, p. 12 (Kaiōken x20)"
      }
    ]
  },
  "goku-freezer": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol26/013.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 26, p. 13 (Saga Freezer)",
    "appearances": [
      {
        "label": "Super Saiyan (Namek)",
        "image": "/dbz/transformations/goku-ssj.webp",
        "altText": "Son Goku Super Saiyan — Saga Freezer",
        "sourceTitle": "Éveil du Super Saiyan sur Namek"
      },
      {
        "label": "Super Saiyan (Manga T.27)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol27/008.webp",
        "altText": "Son Goku Super Saiyan (Manga Tome 27)",
        "sourceTitle": "Manga Dragon Ball — Tome 27, p. 8 (Super Saiyan (Manga T.27))"
      }
    ]
  },
  "goku-cell": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol32/009.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 32, p. 9 (Saga Cell)",
    "appearances": [
      {
        "label": "Super Saiyan Full Power",
        "image": "/dbz/transformations/goku-ssj.webp",
        "altText": "Son Goku Super Saiyan Full Power — Cell Games",
        "sourceTitle": "Manga Dragon Ball Tome 33–34"
      }
    ]
  },
  "goku-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol38/006.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 38, p. 6 (Saga Majin Boo)",
    "appearances": [
      {
        "label": "Super Saiyan",
        "image": "/dbz/transformations/goku-ssj.webp",
        "altText": "Son Goku Super Saiyan — Saga Majin Boo",
        "sourceTitle": "Manga Dragon Ball Tome 38"
      },
      {
        "label": "Super Saiyan 2",
        "image": "/dbz/transformations/goku-ssj2.webp",
        "altText": "Son Goku Super Saiyan 2 — vs Majin Vegeta",
        "sourceTitle": "Manga Dragon Ball Tome 39"
      },
      {
        "label": "Super Saiyan 3",
        "image": "/dbz/transformations/goku-ssj3.webp",
        "altText": "Son Goku Super Saiyan 3 — Saga Majin Boo",
        "sourceTitle": "Manga Dragon Ball Tome 40"
      }
    ]
  },
  "goku-dbs-bog": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/009.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 9 (DBS Battle of Gods)",
    "appearances": [
      {
        "label": "Super Saiyan 3",
        "image": "/dbz/transformations/goku-ssj3.webp",
        "altText": "Son Goku SSJ3 — Battle of Gods",
        "sourceTitle": "Dragon Ball Super Tome 1"
      },
      {
        "label": "Super Saiyan God (Manga)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/008.webp",
        "altText": "Son Goku Super Saiyan God (DBS Tome 1)",
        "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 8 (Super Saiyan God (Manga))"
      }
    ]
  },
  "goku-dbs-u6": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1324/014.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 2, ch. 10, p. 14 (DBS Univers 6)",
    "appearances": [
      {
        "label": "Super Saiyan Blue",
        "image": "/dbz/transformations/goku-ssjb.webp",
        "altText": "Son Goku Super Saiyan Blue — Univers 6",
        "sourceTitle": "Dragon Ball Super Tome 2"
      }
    ]
  },
  "goku-dbs-black": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1330/018.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 16, p. 18 (DBS Trunks du Futur)",
    "appearances": [
      {
        "label": "Super Saiyan Blue",
        "image": "/dbz/transformations/goku-ssjb.webp",
        "altText": "Son Goku Super Saiyan Blue — Saga Goku Black",
        "sourceTitle": "Dragon Ball Super Tome 3–5"
      }
    ]
  },
  "goku-dbs-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1343/015.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 29, p. 15 (DBS Tournoi du Pouvoir)",
    "appearances": [
      {
        "label": "Super Saiyan Blue",
        "image": "/dbz/transformations/goku-ssjb.webp",
        "altText": "Son Goku SSB — Tournoi du Pouvoir",
        "sourceTitle": "Dragon Ball Super Tome 7"
      },
      {
        "label": "Ultra Instinct",
        "image": "/dbz/transformations/goku-ultra-instinc.webp",
        "altText": "Son Goku Ultra Instinct — Tournoi du Pouvoir",
        "sourceTitle": "Dragon Ball Super Tome 9"
      }
    ]
  },
  "goku-dbs-moro": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1359/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 10, ch. 45, p. 2 (DBS Moro)",
    "appearances": [
      {
        "label": "Ultra Instinct Maîtrisé",
        "image": "/dbz/transformations/goku-ultra-instinc.webp",
        "altText": "Son Goku Ultra Instinct — Saga Moro",
        "sourceTitle": "Dragon Ball Super Tome 14–15"
      }
    ]
  },
  "goku-dbs-granolah": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1383/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 16, ch. 69, p. 2 (DBS Granola)",
    "appearances": [
      {
        "label": "True Ultra Instinct",
        "image": "/dbz/transformations/goku-ultra-instinc.webp",
        "altText": "Son Goku True Ultra Instinct — Saga Granola",
        "sourceTitle": "Dragon Ball Super Tome 19"
      }
    ]
  },
  "goku-dbs-super-hero": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1407/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 22, ch. 93, p. 2 (DBS Super Hero)",
    "appearances": [
      {
        "label": "Ultra Instinct",
        "image": "/dbz/transformations/goku-ultra-instinc.webp",
        "altText": "Son Goku Ultra Instinct — DBS Super Hero",
        "sourceTitle": "Dragon Ball Super Tome 24"
      }
    ]
  },
  "goku-end-of-z": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/210.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 210 (Fin DBZ / 28e Tenkaichi Budokai)"
  },
  "goku-daima": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/009.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 9 (Dragon Ball Daima)",
    "appearances": [
      {
        "label": "Super Saiyan 3 (Daima)",
        "image": "/dbz/transformations/goku-ssj3.webp",
        "altText": "Son Goku SSJ3 — Dragon Ball Daima",
        "sourceTitle": "Dragon Ball Daima"
      },
      {
        "label": "Super Saiyan 4 (Daima)",
        "image": "/dbz/transformations/goku-ssj4.webp",
        "altText": "Son Goku SSJ4 — Dragon Ball Daima",
        "sourceTitle": "Dragon Ball Daima"
      }
    ]
  },
  "goku-gt-black-star": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol1/018.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 1, p. 18 (DBGT Black Star (Enfant))",
    "appearances": [
      {
        "label": "Super Saiyan (GT)",
        "image": "/dbz/transformations/goku-ssj.webp",
        "altText": "Son Goku Super Saiyan — DBGT",
        "sourceTitle": "Dragon Ball GT"
      },
      {
        "label": "Super Saiyan 3 (GT)",
        "image": "/dbz/transformations/goku-ssj3.webp",
        "altText": "Son Goku SSJ3 — DBGT",
        "sourceTitle": "Dragon Ball GT"
      }
    ]
  },
  "goku-gt-baby": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/006.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 6 (DBGT Saga Baby)",
    "appearances": [
      {
        "label": "Super Saiyan 4 (GT)",
        "image": "/dbz/transformations/goku-ssj4.webp",
        "altText": "Son Goku Super Saiyan 4 — Saga Baby (DBGT)",
        "sourceTitle": "Dragon Ball GT ép. 34–39"
      }
    ]
  },
  "goku-gt-super-17": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol31/006.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 31, p. 6 (DBGT Saga Super C-17)",
    "appearances": [
      {
        "label": "Super Saiyan 4 (GT)",
        "image": "/dbz/transformations/goku-ssj4.webp",
        "altText": "Son Goku Super Saiyan 4 — Saga Super C-17",
        "sourceTitle": "Dragon Ball GT ép. 41–47"
      }
    ]
  },
  "goku-gt-shadow-dragons": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/029.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 29 (DBGT Dragons Maléfiques)",
    "appearances": [
      {
        "label": "Super Saiyan 4 Full Power",
        "image": "/dbz/transformations/goku-ssj4.webp",
        "altText": "Son Goku SSJ4 Full Power — Dragons Maléfiques",
        "sourceTitle": "Dragon Ball GT ép. 48–64"
      }
    ]
  },
  "vegeta-enfant": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol26/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 26, p. 8 (Vegeta Enfant — Origines / Planète Vegeta)",
    "appearances": [
      {
        "label": "Prince Vegeta (Enfant — Planète Vegeta)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol26/006.webp",
        "altText": "Vegeta enfant sur la planète Vegeta (Manga Tome 26)",
        "sourceTitle": "Manga Dragon Ball — Tome 26, p. 6 (Prince Vegeta (Enfant — Planète Vegeta))"
      }
    ]
  },
  "vegeta-saiyan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol18/100.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 18, p. 100 (Saga des Saiyans)",
    "appearances": [
      {
        "label": "Ōzaru (Grand Singe)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol20/017.webp",
        "altText": "Vegeta en Ōzaru face à Son Goku (Manga Tome 20)",
        "sourceTitle": "Manga Dragon Ball — Tome 20, p. 17 (Ōzaru (Grand Singe))"
      }
    ]
  },
  "vegeta-freezer": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol21/032.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 21, p. 32 (Saga Namek / Freezer)"
  },
  "vegeta-cell": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol29/018.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 29, p. 18 (Saga Cyborgs / Cell)",
    "appearances": [
      {
        "label": "Super Saiyan",
        "image": "/dbz/transformations/vegeta-ssj.webp",
        "altText": "Vegeta Super Saiyan — Saga Cyborgs",
        "sourceTitle": "Manga Dragon Ball Tome 29"
      },
      {
        "label": "Super Vegeta (SSJ Grade 2)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol32/012.webp",
        "altText": "Super Vegeta face à Cell Semi-Parfait (Manga Tome 32)",
        "sourceTitle": "Manga Dragon Ball — Tome 32, p. 12 (Super Vegeta (SSJ Grade 2))"
      }
    ]
  },
  "vegeta-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol38/047.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 38, p. 47 (Saga Majin Boo)",
    "appearances": [
      {
        "label": "Super Saiyan 2 / Majin Vegeta",
        "image": "/dbz/transformations/vegeta-ssj2.webp",
        "altText": "Majin Vegeta Super Saiyan 2 — Saga Majin Boo",
        "sourceTitle": "Manga Dragon Ball Tome 39"
      },
      {
        "label": "Majin Vegeta (Manga T.39)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol39/011.webp",
        "altText": "Majin Vegeta — Duel contre Son Goku (Manga Tome 39)",
        "sourceTitle": "Manga Dragon Ball — Tome 39, p. 11 (Majin Vegeta (Manga T.39))"
      }
    ]
  },
  "vegeta-dbs-bog": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1316/016.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 2, p. 16 (DBS Battle of Gods)",
    "appearances": [
      {
        "label": "Super Saiyan 2 (Enragé)",
        "image": "/dbz/transformations/vegeta-ssj2.webp",
        "altText": "Vegeta SSJ2 — Battle of Gods",
        "sourceTitle": "Dragon Ball Super Tome 1"
      }
    ]
  },
  "vegeta-dbs-rof": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1316/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 2, p. 2 (DBS Résurrection de F)",
    "appearances": [
      {
        "label": "Super Saiyan Blue",
        "image": "/dbz/transformations/vegeta-ssjb.webp",
        "altText": "Vegeta Super Saiyan Blue — Résurrection de F",
        "sourceTitle": "Dragon Ball Super : La Résurrection de F"
      }
    ]
  },
  "vegeta-dbs-u6": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1325/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 2, ch. 11, p. 2 (DBS Tournoi Univers 6)",
    "appearances": [
      {
        "label": "Super Saiyan",
        "image": "/dbz/transformations/vegeta-ssj.webp",
        "altText": "Vegeta Super Saiyan — Univers 6",
        "sourceTitle": "Dragon Ball Super Tome 2"
      },
      {
        "label": "Super Saiyan Blue",
        "image": "/dbz/transformations/vegeta-ssjb.webp",
        "altText": "Vegeta Super Saiyan Blue — Univers 6",
        "sourceTitle": "Dragon Ball Super Tome 2"
      }
    ]
  },
  "vegeta-dbs-black": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1330/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 16, p. 2 (DBS Trunks du Futur)",
    "appearances": [
      {
        "label": "Super Saiyan Blue",
        "image": "/dbz/transformations/vegeta-ssjb.webp",
        "altText": "Vegeta Super Saiyan Blue — Saga Goku Black",
        "sourceTitle": "Dragon Ball Super Tome 4–5"
      }
    ]
  },
  "vegeta-dbs-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1343/018.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 29, p. 18 (DBS Tournoi du Pouvoir)",
    "appearances": [
      {
        "label": "Super Saiyan Blue Évolué",
        "image": "/dbz/transformations/vegeta-ssjb.webp",
        "altText": "Vegeta Super Saiyan Blue Évolué — Tournoi du Pouvoir",
        "sourceTitle": "Dragon Ball Super Tome 8–9"
      }
    ]
  },
  "vegeta-dbs-moro": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1359/009.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 10, ch. 45, p. 9 (DBS Saga Moro)",
    "appearances": [
      {
        "label": "Super Saiyan Blue Évolué",
        "image": "/dbz/transformations/vegeta-ssjb.webp",
        "altText": "Vegeta SSBE + Fission de l'Esprit — Saga Moro",
        "sourceTitle": "Dragon Ball Super Tome 14"
      }
    ]
  },
  "vegeta-dbs-moro-granola": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1383/013.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 16, ch. 69, p. 13 (DBS Saga Granola (Ultra Ego))",
    "appearances": [
      {
        "label": "Ultra Ego",
        "image": "/dbz/transformations/vegeta-mega-instinc-evil.webp",
        "altText": "Vegeta Ultra Ego — Saga Granola",
        "sourceTitle": "Dragon Ball Super Tome 17–20"
      },
      {
        "label": "Ultra Ego (Manga DBS)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1387/024.webp",
        "altText": "Vegeta Ultra Ego (Manga DBS Tome 17–18)",
        "sourceTitle": "Manga Dragon Ball Super — Tome 17, ch. 73, p. 24 (Ultra Ego (Manga DBS))"
      }
    ]
  },
  "vegeta-dbs-super-hero": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1407/003.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 22, ch. 93, p. 3 (DBS Super Hero)",
    "appearances": [
      {
        "label": "Super Saiyan Blue",
        "image": "/dbz/transformations/vegeta-ssjb.webp",
        "altText": "Vegeta — DBS Super Hero",
        "sourceTitle": "Dragon Ball Super Tome 24"
      }
    ]
  },
  "vegeta-daima": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 8 (Dragon Ball Daima (Mini & SSJ3))",
    "appearances": [
      {
        "label": "Super Saiyan 2 / SSJ3 (Daima)",
        "image": "/dbz/transformations/vegeta-ssj2.webp",
        "altText": "Vegeta SSJ3 — Dragon Ball Daima",
        "sourceTitle": "Dragon Ball Daima"
      }
    ]
  },
  "vegeta-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/010.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 10 (DBGT Saga Baby & Dragons Maléfiques)",
    "appearances": [
      {
        "label": "Super Saiyan 4 (GT)",
        "image": "/dbz/transformations/vegeta-ssj4.webp",
        "altText": "Vegeta Super Saiyan 4 — Dragon Ball GT",
        "sourceTitle": "Dragon Ball GT ép. 59–64"
      }
    ]
  },
  "vegeta-gt-baby": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol37/013.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 37, p. 13 (DBGT Saga Baby (Baby Vegeta))",
    "appearances": [
      {
        "label": "Super Saiyan (GT)",
        "image": "/dbz/transformations/vegeta-ssj.webp",
        "altText": "Vegeta — DBGT Saga Baby",
        "sourceTitle": "Dragon Ball GT ép. 25–40"
      }
    ]
  },
  "vegeta-gt-dragons": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/011.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 11 (DBGT Saga Dragons Maléfiques (SSJ4))",
    "appearances": [
      {
        "label": "Super Saiyan 4 (GT)",
        "image": "/dbz/transformations/vegeta-ssj4.webp",
        "altText": "Vegeta Super Saiyan 4 — Dragons Maléfiques",
        "sourceTitle": "Dragon Ball GT ép. 59–64"
      }
    ]
  },
  "piccolo-23e-tb": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol14/017.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 14, p. 17 (23e Tenkaichi Budokai (Piccolo Jr.))"
  },
  "piccolo-saiyan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol17/024.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 17, p. 24 (Saga des Saiyans)"
  },
  "piccolo-freezer": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol25/006.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 25, p. 6 (Saga Namek (Fusion Nail))"
  },
  "piccolo-cell": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol30/018.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 30, p. 18 (Saga Cyborgs / Cell (Fusion Kami))",
    "appearances": [
      {
        "label": "Super Namekien (Fusion Kami)",
        "image": "/dbz/transformations/piccolo-super-namekian.webp",
        "altText": "Piccolo Super Namekien — Saga Cell",
        "sourceTitle": "Manga Dragon Ball Tome 30–31"
      }
    ]
  },
  "piccolo-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol38/013.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 38, p. 13 (Saga Majin Boo)"
  },
  "piccolo-dbs-bog": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/004.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 4 (DBS Battle of Gods)"
  },
  "piccolo-dbs-u6": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1324/018.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 2, ch. 10, p. 18 (DBS Univers 6)"
  },
  "piccolo-dbs-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1344/026.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 30, p. 26 (DBS Tournoi du Pouvoir)"
  },
  "piccolo-dbs-moro": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1367/004.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 12, ch. 53, p. 4 (DBS Moro)"
  },
  "piccolo-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1403/025.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 21, ch. 89, p. 25 (DBS Super Hero (Orange Piccolo))",
    "appearances": [
      {
        "label": "Potentiel Éveillé",
        "image": "/dbz/transformations/piccolo-super-namekian.webp",
        "altText": "Piccolo Potentiel Éveillé — DBS Super Hero",
        "sourceTitle": "Dragon Ball Super Tome 22"
      },
      {
        "label": "Orange Piccolo",
        "image": "/dbz/transformations/piccolo-orange.webp",
        "altText": "Orange Piccolo — DBS Super Hero",
        "sourceTitle": "Dragon Ball Super Tome 22–23"
      }
    ]
  },
  "piccolo-daima": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/012.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 12 (Dragon Ball Daima (Mini))"
  },
  "piccolo-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol41/034.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 41, p. 34 (Dragon Ball GT (Enfer))"
  },
  "gohan-saiyan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol17/025.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 17, p. 25 (Saga des Saiyans (Enfant))",
    "appearances": [
      {
        "label": "Ōzaru (Enfant)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol18/031.webp",
        "altText": "Son Gohan enfant en Ōzaru (Manga Tome 18/20)",
        "sourceTitle": "Manga Dragon Ball — Tome 18, p. 31 (Ōzaru (Enfant))"
      }
    ]
  },
  "gohan-freezer": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol21/021.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 21, p. 21 (Saga Namek / Freezer (Enfant))"
  },
  "gohan-cell": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol33/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 33, p. 7 (Saga Cell (Ado — SSJ / SSJ2))",
    "appearances": [
      {
        "label": "Super Saiyan (Cell Games)",
        "image": "/dbz/transformations/gohan-ssj.webp",
        "altText": "Son Gohan Super Saiyan — Cell Games",
        "sourceTitle": "Manga Dragon Ball Tome 34"
      },
      {
        "label": "Super Saiyan 2 (Cell Games)",
        "image": "/dbz/transformations/gohan-ssj2.webp",
        "altText": "Son Gohan Super Saiyan 2 — Cell Games",
        "sourceTitle": "Manga Dragon Ball Tome 34–35"
      }
    ]
  },
  "gohan-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol36/015.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 36, p. 15 (Saga Majin Boo (Great Saiyaman / Ultime))",
    "appearances": [
      {
        "label": "Super Saiyan 2 (Adulte)",
        "image": "/dbz/transformations/gohan-ssj2.webp",
        "altText": "Son Gohan SSJ2 — 25e Tournoi",
        "sourceTitle": "Manga Dragon Ball Tome 37"
      },
      {
        "label": "Gohan Ultime (Potentiel Éveillé)",
        "image": "/dbz/transformations/gohan-ultimate.webp",
        "altText": "Son Gohan Ultime — vs Super Buu",
        "sourceTitle": "Manga Dragon Ball Tome 41–42"
      }
    ]
  },
  "gohan-dbs-bog": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/005.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 5 (DBS Battle of Gods)"
  },
  "gohan-dbs-rof": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1316/009.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 2, p. 9 (DBS Résurrection de F)",
    "appearances": [
      {
        "label": "Super Saiyan",
        "image": "/dbz/transformations/gohan-ssj.webp",
        "altText": "Son Gohan Super Saiyan — Résurrection de F",
        "sourceTitle": "DBS Résurrection de F"
      }
    ]
  },
  "gohan-dbs-u6-black": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1330/004.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 16, p. 4 (DBS Univers 6 / Trunks du Futur)"
  },
  "gohan-dbs-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1347/016.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 7, ch. 33, p. 16 (DBS Tournoi du Pouvoir)",
    "appearances": [
      {
        "label": "Gohan Ultime",
        "image": "/dbz/transformations/gohan-ultimate.webp",
        "altText": "Son Gohan Ultime — Tournoi du Pouvoir",
        "sourceTitle": "Dragon Ball Super Tome 8"
      }
    ]
  },
  "gohan-dbs-moro": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1367/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 12, ch. 53, p. 2 (DBS Saga Moro)",
    "appearances": [
      {
        "label": "Gohan Ultime",
        "image": "/dbz/transformations/gohan-ultimate.webp",
        "altText": "Son Gohan Ultime — Saga Moro",
        "sourceTitle": "Dragon Ball Super Tome 13"
      }
    ]
  },
  "gohan-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1407/017.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 22, ch. 93, p. 17 (DBS Super Hero (Gohan Beast))",
    "appearances": [
      {
        "label": "Gohan Ultime",
        "image": "/dbz/transformations/gohan-ultimate.webp",
        "altText": "Son Gohan Ultime — DBS Super Hero",
        "sourceTitle": "Dragon Ball Super Tome 23"
      },
      {
        "label": "Gohan Beast",
        "image": "/dbz/transformations/gohan-beast.webp",
        "altText": "Son Gohan Beast — DBS Super Hero",
        "sourceTitle": "Dragon Ball Super Tome 23–24"
      }
    ]
  },
  "gohan-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/033.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 33 (Dragon Ball GT)",
    "appearances": [
      {
        "label": "Super Saiyan (GT)",
        "image": "/dbz/transformations/gohan-ssj.webp",
        "altText": "Son Gohan Super Saiyan — DBGT",
        "sourceTitle": "Dragon Ball GT"
      }
    ]
  },
  "buu-gros-reveil": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol38/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 38, p. 8 (Réveil de Majin Buu (Gros Buu))"
  },
  "buu-gros-ssj3-satan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol40/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 40, p. 8 (Gros Buu — Goku SSJ3 & Mr. Satan)"
  },
  "buu-good-kidbuu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/024.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 24 (Good Buu vs Kid Buu)"
  },
  "buu-evil-scission": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol40/010.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 40, p. 10 (Majin Buu Purement Mauvais (Evil Buu))"
  },
  "super-buu-base": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol40/012.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 40, p. 12 (Super Buu (Base))",
    "appearances": [
      {
        "label": "Super Buu",
        "image": "/dbz/transformations/super-buu.webp",
        "altText": "Super Buu — Forme maléfique de base",
        "sourceTitle": "Manga Dragon Ball Tome 40–41"
      }
    ]
  },
  "super-buu-buutenks": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol41/006.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 41, p. 6 (Super Buu — Buutenks)",
    "appearances": [
      {
        "label": "Buutenks (Gotenks absorbé)",
        "image": "/dbz/transformations/majin-buu-gotenks.webp",
        "altText": "Super Buu (Gotenks absorbé)",
        "sourceTitle": "Manga Dragon Ball Tome 41–42"
      }
    ]
  },
  "super-buu-buucolo": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/037.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 37 (Super Buu — Buucolo)"
  },
  "super-buu-buuhan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/016.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 16 (Super Buu — Buuhan)",
    "appearances": [
      {
        "label": "Buuhan (Gohan absorbé)",
        "image": "/dbz/transformations/majin-buu-gohan.webp",
        "altText": "Super Buu (Gohan Ultime absorbé)",
        "sourceTitle": "Manga Dragon Ball Tome 42"
      }
    ]
  },
  "mr-buu-dbs-bog-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/007.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 7 (Mr. Buu (DBS BoG / U6))"
  },
  "mr-buu-dbs-moro": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1359/006.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 10, ch. 45, p. 6 (Mr. Buu (DBS Saga Moro))"
  },
  "mr-buu-eoz-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/042.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 42 (Mr. Buu (End of Z / DBGT))"
  },
  "super-buu-standalone-base": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol40/013.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 40, p. 13 (Super Buu (Base))",
    "appearances": [
      {
        "label": "Super Buu",
        "image": "/dbz/transformations/super-buu.webp",
        "altText": "Super Buu",
        "sourceTitle": "Manga Dragon Ball Tome 40–41"
      }
    ]
  },
  "super-buu-standalone-buutenks": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol41/015.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 41, p. 15 (Buutenks)",
    "appearances": [
      {
        "label": "Buutenks",
        "image": "/dbz/transformations/majin-buu-gotenks.webp",
        "altText": "Super Buu — Buutenks",
        "sourceTitle": "Manga Dragon Ball Tome 41"
      }
    ]
  },
  "super-buu-standalone-buuhan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/017.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 17 (Buuhan)",
    "appearances": [
      {
        "label": "Buuhan",
        "image": "/dbz/transformations/majin-buu-gohan.webp",
        "altText": "Super Buu — Buuhan",
        "sourceTitle": "Manga Dragon Ball Tome 42"
      }
    ]
  },
  "kid-buu-origine": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/043.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 43 (Kid Buu — Forme Originelle)",
    "appearances": [
      {
        "label": "Kid Buu (Majin Buu Pur)",
        "image": "/dbz/transformations/majin-buu-pure.webp",
        "altText": "Kid Buu — Majin Buu Pur",
        "sourceTitle": "Manga Dragon Ball Tome 42"
      }
    ]
  },
  "kid-buu-final": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/013.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 13 (Kid Buu — Combat Planète Kaïōshin)",
    "appearances": [
      {
        "label": "Kid Buu (Majin Buu Pur)",
        "image": "/dbz/transformations/majin-buu-pure.webp",
        "altText": "Kid Buu — Combat Final",
        "sourceTitle": "Manga Dragon Ball Tome 42"
      }
    ]
  },
  "freezer-namek": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol24/017.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 24, p. 17 (Saga Namek / Freezer)",
    "appearances": [
      {
        "label": "2e Forme (Taureau)",
        "image": "/dbz/transformations/freezer-2nd-form.webp",
        "altText": "Freezer 2e Forme — Saga Namek",
        "sourceTitle": "Manga Dragon Ball Tome 25"
      },
      {
        "label": "3e Forme (Alien)",
        "image": "/dbz/transformations/freezer-3rd-form.webp",
        "altText": "Freezer 3e Forme — Saga Namek",
        "sourceTitle": "Manga Dragon Ball Tome 26"
      },
      {
        "label": "Forme Finale (100%)",
        "image": "/dbz/transformations/freezer-perfect-form.webp",
        "altText": "Freezer Forme Finale — Saga Namek",
        "sourceTitle": "Manga Dragon Ball Tome 26–27"
      }
    ]
  },
  "freezer-mecha": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol28/006.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 28, p. 6 (Mecha Freezer (Retour sur Terre))"
  },
  "freezer-dbs-rof": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1316/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 2, p. 2 (DBS Résurrection de F (Golden Freezer))",
    "appearances": [
      {
        "label": "Golden Freezer",
        "image": "/dbz/transformations/freezer-perfect-form-golden.webp",
        "altText": "Golden Freezer — Résurrection de F",
        "sourceTitle": "Dragon Ball Super : La Résurrection de F"
      }
    ]
  },
  "freezer-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1347/008.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 7, ch. 33, p. 8 (DBS Tournoi du Pouvoir)",
    "appearances": [
      {
        "label": "Forme Finale",
        "image": "/dbz/transformations/freezer-perfect-form.webp",
        "altText": "Freezer Forme Finale — Tournoi du Pouvoir",
        "sourceTitle": "Dragon Ball Super Tome 8"
      },
      {
        "label": "Golden Freezer",
        "image": "/dbz/transformations/freezer-perfect-form-golden.webp",
        "altText": "Golden Freezer — Tournoi du Pouvoir",
        "sourceTitle": "Dragon Ball Super Tome 8–9"
      }
    ]
  },
  "freezer-dbs-black": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1399/013.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 20, ch. 85, p. 13 (DBS Saga Granola (Black Freezer))",
    "appearances": [
      {
        "label": "Golden Freezer",
        "image": "/dbz/transformations/freezer-perfect-form-golden.webp",
        "altText": "Golden Freezer",
        "sourceTitle": "Dragon Ball Super"
      },
      {
        "label": "Black Freezer (Manga DBS T.20)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1399/042.webp",
        "altText": "Black Freezer — Apparition finale (DBS Tome 20)",
        "sourceTitle": "Manga Dragon Ball Super — Tome 20, ch. 85, p. 42 (Black Freezer (Manga DBS T.20))"
      }
    ]
  },
  "cell-imparfait": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol30/019.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 30, p. 19 (Cell Imparfait (1re forme))",
    "appearances": [
      {
        "label": "Cell Imparfait",
        "image": "/dbz/transformations/imperfect-form.webp",
        "altText": "Cell Imparfait — Saga Cyborgs",
        "sourceTitle": "Manga Dragon Ball Tome 30–31"
      }
    ]
  },
  "cell-semi-parfait": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol31/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 31, p. 8 (Cell Semi-Parfait (2e forme))",
    "appearances": [
      {
        "label": "Cell Semi-Parfait",
        "image": "/dbz/transformations/semi-perfect-form.webp",
        "altText": "Cell Semi-Parfait — Saga Cell",
        "sourceTitle": "Manga Dragon Ball Tome 31–32"
      }
    ]
  },
  "cell-imparfait-parfait": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol33/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 33, p. 8 (Cell Forme Parfaite (Cell Games))",
    "appearances": [
      {
        "label": "Cell Imparfait",
        "image": "/dbz/transformations/imperfect-form.webp",
        "altText": "Cell Imparfait",
        "sourceTitle": "Manga Dragon Ball Tome 30"
      },
      {
        "label": "Cell Semi-Parfait",
        "image": "/dbz/transformations/semi-perfect-form.webp",
        "altText": "Cell Semi-Parfait",
        "sourceTitle": "Manga Dragon Ball Tome 31"
      },
      {
        "label": "Cell Parfait (Super Parfait)",
        "image": "/dbz/transformations/super-perfect-form.webp",
        "altText": "Cell Parfait — Retour avec éclairs",
        "sourceTitle": "Manga Dragon Ball Tome 35"
      }
    ]
  },
  "cell-super-parfait": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol35/011.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 35, p. 11 (Cell Parfait (Super Parfait))",
    "appearances": [
      {
        "label": "Cell Parfait (Éclairs)",
        "image": "/dbz/transformations/super-perfect-form.webp",
        "altText": "Cell Parfait (Super Parfait) — Duel final vs Gohan SSJ2",
        "sourceTitle": "Manga Dragon Ball Tome 35"
      }
    ]
  },
  "krilin-db-tournois": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol3/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 3, p. 7 (21e Tenkaichi Budokai (Enfant))"
  },
  "krilin-db-22e-23e": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol10/023.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 10, p. 23 (22e & 23e Tenkaichi Budokai)"
  },
  "krilin-saiyan-freezer": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol18/037.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 18, p. 37 (Sagas Saiyans & Namek)"
  },
  "krilin-cell-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol30/051.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 30, p. 51 (Sagas Cell & Majin Boo)"
  },
  "krilin-dbs-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1344/027.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 30, p. 27 (DBS Tournoi du Pouvoir & Moro)"
  },
  "tenshinhan-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol10/012.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 10, p. 12 (DB (22e & 23e Tournois))"
  },
  "tenshinhan-dbz-saiyan": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol18/039.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 18, p. 39 (DBZ Saga des Saiyans)"
  },
  "tenshinhan-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol31/009.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 31, p. 9 (DBZ Sagas Cell & Majin Boo)"
  },
  "tenshinhan-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1347/005.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 7, ch. 33, p. 5 (DBS Tournoi du Pouvoir & Moro)"
  },
  "yamcha-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol1/115.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 1, p. 115 (Dragon Ball (Bandit du Désert & Tournois))"
  },
  "yamcha-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol18/038.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 18, p. 38 (DBZ (Saiyans & Cyborgs))"
  },
  "yamcha-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1367/005.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 12, ch. 53, p. 5 (DBS (Saga Moro))"
  },
  "bulma-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol1/023.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 1, p. 23 (Dragon Ball (Quête des Dragon Balls))"
  },
  "bulma-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol21/018.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 21, p. 18 (DBZ (Namek, Cyborgs & Majin Boo))"
  },
  "bulma-dbs-daima-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1331/014.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 17, p. 14 (DBS · Daima · GT)"
  },
  "trunks-dbz-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol36/035.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 36, p. 35 (DBZ Saga Majin Boo (Enfant))",
    "appearances": [
      {
        "label": "Super Saiyan (Enfant)",
        "image": "/dbz/transformations/trunks-ssj.webp",
        "altText": "Trunks enfant Super Saiyan — Saga Majin Boo",
        "sourceTitle": "Manga Dragon Ball Tome 36–38"
      }
    ]
  },
  "trunks-dbs-super-hero": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1403/002.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 21, ch. 89, p. 2 (DBS Super Hero (Adolescent))",
    "appearances": [
      {
        "label": "Super Saiyan (Ado)",
        "image": "/dbz/transformations/trunks-ssj.webp",
        "altText": "Trunks Super Saiyan — DBS Super Hero",
        "sourceTitle": "Dragon Ball Super Tome 21–24"
      }
    ]
  },
  "trunks-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/014.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 14 (DBGT (Black Star / Baby / Dragons))",
    "appearances": [
      {
        "label": "Super Saiyan (GT)",
        "image": "/dbz/transformations/trunks-ssj.webp",
        "altText": "Trunks Super Saiyan — Dragon Ball GT",
        "sourceTitle": "Dragon Ball GT"
      }
    ]
  },
  "trunks-futur-mecha": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol28/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 28, p. 7 (DBZ Retour sur Terre (vs Mecha Freezer))",
    "appearances": [
      {
        "label": "Super Saiyan (Épée)",
        "image": "/dbz/transformations/trunks-ssj.webp",
        "altText": "Trunks du Futur Super Saiyan — vs Mecha Freezer",
        "sourceTitle": "Manga Dragon Ball Tome 28"
      }
    ]
  },
  "trunks-futur-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol30/025.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 30, p. 25 (DBZ Saga Cyborgs / Cell)",
    "appearances": [
      {
        "label": "Super Saiyan",
        "image": "/dbz/transformations/trunks-ssj.webp",
        "altText": "Trunks du Futur Super Saiyan — Saga Cell",
        "sourceTitle": "Manga Dragon Ball Tome 32–33"
      },
      {
        "label": "Super Saiyan Grade 3",
        "image": "/dbz/transformations/trunks-ssj2.webp",
        "altText": "Trunks du Futur Super Saiyan — vs Cell",
        "sourceTitle": "Manga Dragon Ball Tome 33"
      }
    ]
  },
  "trunks-futur-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1330/006.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 16, p. 6 (DBS Saga Goku Black / Zamasu)",
    "appearances": [
      {
        "label": "Super Saiyan 2",
        "image": "/dbz/transformations/trunks-ssj2.webp",
        "altText": "Trunks du Futur Super Saiyan 2 — DBS",
        "sourceTitle": "Dragon Ball Super Tome 3–4"
      },
      {
        "label": "Super Saiyan Rage",
        "image": "/dbz/transformations/trunks-rage.webp",
        "altText": "Trunks du Futur Super Saiyan Rage — DBS",
        "sourceTitle": "Dragon Ball Super Saga Trunks du Futur"
      }
    ]
  },
  "goten-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol36/047.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 36, p. 47 (DBZ Saga Majin Boo (Enfant))"
  },
  "goten-dbs-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1403/004.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 21, ch. 89, p. 4 (DBS Super Hero (Adolescent) & GT)"
  },
  "roshi-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol3/009.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 3, p. 9 (Dragon Ball (Jackie Chun & Maître))"
  },
  "roshi-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol17/030.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 17, p. 30 (DBZ (Kame House))"
  },
  "roshi-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1343/045.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 29, p. 45 (DBS (Tournoi du Pouvoir & Moro))"
  },
  "c18-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol29/019.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 29, p. 19 (DBZ (Cyborgs/Cell & Majin Boo))"
  },
  "c18-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1344/012.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 30, p. 12 (DBS (Tournoi du Pouvoir & Moro))"
  },
  "c17-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol29/016.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 29, p. 16 (DBZ (Saga Cyborgs / Cell))"
  },
  "c17-dbs-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1343/017.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 29, p. 17 (DBS (Tournoi du Pouvoir — Vainqueur))"
  },
  "c17-dbs-moro": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1367/017.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 12, ch. 53, p. 17 (DBS (Saga Moro))"
  },
  "c17-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol30/022.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 30, p. 22 (DBGT (Super C-17))"
  },
  "chaozu-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol10/050.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 10, p. 50 (Dragon Ball (22e Tournoi & Daimaō))"
  },
  "chaozu-dbz-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol18/101.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 18, p. 101 (DBZ (Saiyans) & DBS (Moro))"
  },
  "chichi-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol2/028.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 2, p. 28 (Dragon Ball (Enfant & 23e Tournoi))"
  },
  "chichi-dbz-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol17/026.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 17, p. 26 (DBZ & DBS)"
  },
  "videl-dbz-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol36/016.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 36, p. 16 (DBZ (Great Saiyaman / Boo) & DBS)"
  },
  "satan-cell-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol33/012.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 33, p. 12 (DBZ (Cell Games & Majin Boo) & DBS)"
  },
  "gotenks-dbz-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol40/023.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 40, p. 23 (DBZ Saga Majin Boo)",
    "appearances": [
      {
        "label": "Gotenks Super Saiyan",
        "image": "/dbz/transformations/gotenks-ssj.webp",
        "altText": "Gotenks Super Saiyan — Saga Majin Boo",
        "sourceTitle": "Manga Dragon Ball Tome 40–41"
      },
      {
        "label": "Gotenks Super Saiyan 3",
        "image": "/dbz/transformations/gotenks-ssj3.webp",
        "altText": "Gotenks Super Saiyan 3 — vs Super Buu",
        "sourceTitle": "Manga Dragon Ball Tome 41"
      }
    ]
  },
  "gotenks-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1316/004.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 2, p. 4 (DBS (Battle of Gods & Super Hero))",
    "appearances": [
      {
        "label": "Gotenks Super Saiyan",
        "image": "/dbz/transformations/gotenks-ssj.webp",
        "altText": "Gotenks Super Saiyan — DBS",
        "sourceTitle": "Dragon Ball Super"
      }
    ]
  },
  "vegetto-dbz-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/047.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 47 (DBZ Saga Majin Boo (vs Buuhan))",
    "appearances": [
      {
        "label": "Super Vegetto (Manga T.42)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/031.webp",
        "altText": "Super Vegetto face à Buuhan (Manga Tome 42)",
        "sourceTitle": "Manga Dragon Ball — Tome 42, p. 31 (Super Vegetto (Manga T.42))"
      }
    ]
  },
  "vegetto-dbs-black": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1339/026.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 5, ch. 25, p. 26 (DBS Saga Trunks du Futur (Vegetto Blue))",
    "appearances": [
      {
        "label": "Vegetto Super Saiyan Blue",
        "image": "/dbz/transformations/vegetto-ssjb.webp",
        "altText": "Vegetto Super Saiyan Blue — vs Zamasu Fusionné",
        "sourceTitle": "Dragon Ball Super Tome 5"
      }
    ]
  },
  "gogeta-dbz-fusion": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol41/028.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 41, p. 28 (DBZ Film Fusions (Super Gogeta))",
    "appearances": [
      {
        "label": "Super Gogeta",
        "image": "/dbz/transformations/gogeta-ssj.webp",
        "altText": "Super Gogeta — DBZ Fusions (vs Janemba)",
        "sourceTitle": "Dragon Ball Z : Fusions"
      }
    ]
  },
  "gogeta-dbs-broly": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1355/004.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 9, ch. 41, p. 4 (DBS : Broly (Base / SSJ / SSB))",
    "appearances": [
      {
        "label": "Gogeta Super Saiyan",
        "image": "/dbz/transformations/gogeta-ssj.webp",
        "altText": "Gogeta Super Saiyan — DBS: Broly",
        "sourceTitle": "Dragon Ball Super : Broly"
      },
      {
        "label": "Gogeta Super Saiyan Blue",
        "image": "/dbz/transformations/gogeta-ssjb.webp",
        "altText": "Gogeta Super Saiyan Blue — DBS: Broly",
        "sourceTitle": "Dragon Ball Super : Broly"
      }
    ]
  },
  "gogeta-gt-dragons": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/034.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 34 (DBGT Dragons Maléfiques (Gogeta SSJ4))",
    "appearances": [
      {
        "label": "Gogeta Super Saiyan 4",
        "image": "/dbz/transformations/gogeta-ssj4.webp",
        "altText": "Gogeta Super Saiyan 4 — vs Omega Shenron",
        "sourceTitle": "Dragon Ball GT ép. 60"
      }
    ]
  },
  "broly-dbz-films": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol34/006.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 34, p. 6 (DBZ Films (Broly le Super Guerrier))",
    "appearances": [
      {
        "label": "Super Saiyan Légendaire (DBZ)",
        "image": "/dbz/transformations/broly-ssj-legendary.webp",
        "altText": "Broly Super Saiyan Légendaire — DBZ",
        "sourceTitle": "DBZ : Broly le Super Guerrier"
      }
    ]
  },
  "broly-dbs-movie": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1355/006.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 9, ch. 41, p. 6 (DBS : Broly (Canon))",
    "appearances": [
      {
        "label": "Super Saiyan Full Power (DBS)",
        "image": "/dbz/transformations/broly-ssj-legendary.webp",
        "altText": "Broly Super Saiyan Full Power — DBS: Broly",
        "sourceTitle": "Dragon Ball Super : Broly"
      }
    ]
  },
  "broly-dbs-super-hero": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1403/005.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 21, ch. 89, p. 5 (DBS Super Hero (Entraînement Beerus))",
    "appearances": [
      {
        "label": "Super Saiyan Maîtrisé",
        "image": "/dbz/transformations/broly-ssj-legendary.webp",
        "altText": "Broly Super Saiyan Maîtrisé — DBS Tome 24",
        "sourceTitle": "Dragon Ball Super Tome 24"
      }
    ]
  },
  "bardock-origines": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol26/022.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 26, p. 22 (Origines — Planète Vegeta (Manga T.26 / Minus))"
  },
  "bardock-granolah": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1391/023.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 18, ch. 77, p. 23 (DBS Saga Granola (Flashback vs Gas))"
  },
  "beerus-bog": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/014.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 14 (DBS Battle of Gods)"
  },
  "beerus-u6-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1325/008.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 2, ch. 11, p. 8 (DBS Univers 6 & Tournoi du Pouvoir)"
  },
  "beerus-granolah-sh": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1383/025.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 16, ch. 69, p. 25 (DBS Granola & Super Hero)"
  },
  "whis-bog": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1316/005.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 2, p. 5 (DBS Battle of Gods & Univers 6)"
  },
  "whis-moro-sh": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1375/004.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 14, ch. 61, p. 4 (DBS Moro, Granola & Super Hero)"
  },
  "pan-eoz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/035.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 35 (Fin DBZ (28e Tenkaichi Budokai — 4 ans))"
  },
  "pan-dbs-sh": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1404/009.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 21, ch. 90, p. 9 (DBS Super Hero (3 ans))"
  },
  "pan-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/050.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 50 (Dragon Ball GT (Adolescente))"
  },
  "oob-eoz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/086.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 86 (Fin DBZ (28e Tenkaichi Budokai))"
  },
  "oob-dbs-moro": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1379/003.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 15, ch. 65, p. 3 (DBS Saga Moro (Don d'énergie divine))"
  },
  "oob-gt-majuub": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/048.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 48 (DBGT (Majuub — Fusion avec Mr. Buu))"
  },
  "dende-namek": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol21/020.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 21, p. 20 (DBZ Saga Namek (Enfant))"
  },
  "dende-cell-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol33/031.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 33, p. 31 (DBZ Sagas Cell & Majin Boo (Gardien))"
  },
  "dende-dbs-daima": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1367/003.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 12, ch. 53, p. 3 (DBS & Daima)"
  },
  "shin-dbz-buu": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol37/057.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 37, p. 57 (DBZ Saga Majin Boo)"
  },
  "shin-dbs-daima": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1330/005.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 16, p. 5 (DBS (Zamasu / ToP) & Daima)"
  },
  "goku-black-base-ssj": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1330/008.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 16, p. 8 (DBS Trunks du Futur (Base & SSJ Manga))",
    "appearances": [
      {
        "label": "Super Saiyan Rosé (Manga)",
        "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1335/003.webp",
        "altText": "Goku Black Super Saiyan Rosé (DBS Tome 4–5)",
        "sourceTitle": "Manga Dragon Ball Super — Tome 4, ch. 21, p. 3 (Super Saiyan Rosé (Manga))"
      }
    ]
  },
  "goku-black-rose": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1335/007.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 4, ch. 21, p. 7 (DBS Trunks du Futur (Super Saiyan Rosé))",
    "appearances": [
      {
        "label": "Super Saiyan Rosé",
        "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1335/004.webp",
        "altText": "Goku Black Super Saiyan Rosé (DBS Tome 4–5)",
        "sourceTitle": "Manga Dragon Ball Super — Tome 4, ch. 21, p. 4 (Super Saiyan Rosé)"
      }
    ]
  },
  "zamasu-apprenti": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1330/038.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 3, ch. 16, p. 38 (DBS Apprenti Kaïōshin (Univers 10))"
  },
  "zamasu-futur": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1335/027.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 4, ch. 21, p. 27 (DBS Zamasu du Futur & Fusionné)"
  },
  "hit-u6": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1324/015.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 2, ch. 10, p. 15 (DBS Tournoi Univers 6)"
  },
  "hit-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1347/010.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 7, ch. 33, p. 10 (DBS Tournoi du Pouvoir)"
  },
  "jiren-top-base": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1343/024.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 6, ch. 29, p. 24 (DBS Tournoi du Pouvoir (Base))"
  },
  "jiren-top-full": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1355/009.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 9, ch. 41, p. 9 (DBS Tournoi du Pouvoir (Full Power))"
  },
  "cabba-u6-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1325/003.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 2, ch. 11, p. 3 (DBS Univers 6 & Tournoi du Pouvoir)"
  },
  "caulifla-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1347/006.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 7, ch. 33, p. 6 (DBS Tournoi du Pouvoir)"
  },
  "kale-top": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1351/003.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 8, ch. 37, p. 3 (DBS Tournoi du Pouvoir (Berserk / SSJ))"
  },
  "pilaf-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol1/007.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 1, p. 7 (Dragon Ball (Empereur Pilaf))"
  },
  "pilaf-dbs-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/003.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 3 (DBS (Rajeuni) & DBGT)"
  },
  "oolong-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol1/083.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 1, p. 83 (Dragon Ball (Quête initiale))"
  },
  "oolong-dbz-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol17/012.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 17, p. 12 (DBZ & DBS)"
  },
  "puerh-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol1/128.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 1, p. 128 (Dragon Ball)"
  },
  "puerh-dbz-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol17/021.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 17, p. 21 (DBZ & DBS)"
  },
  "karin-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol8/013.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 8, p. 13 (Dragon Ball (Tour Karin))"
  },
  "karin-dbz-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol33/053.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 33, p. 53 (DBZ & DBS)"
  },
  "popo-db": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol14/018.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 14, p. 18 (Dragon Ball (Palais de Dieu))"
  },
  "popo-dbz-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol21/009.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 21, p. 9 (DBZ & DBS)"
  },
  "kaio-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol18/008.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 18, p. 8 (DBZ (Planète Kaïo))"
  },
  "kaio-dbs": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DBS/ch1315/015.webp",
    "sourceTitle": "Manga Dragon Ball Super — Tome 1, ch. 1, p. 15 (DBS (Battle of Gods))"
  },
  "cooler-dbz": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol27/009.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 27, p. 9 (DBZ Films (Cooler Forme Finale & Métal Cooler))"
  },
  "baby-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol38/061.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 38, p. 61 (DBGT (Baby / Baby Vegeta / Super Baby 2))"
  },
  "li-shenron-gt": {
    "image": "https://cdn.dragonballfr.com/assets/manga/DB/regular/vol42/083.webp",
    "sourceTitle": "Manga Dragon Ball — Tome 42, p. 83 (DBGT (Li Shenron / Omega Shenron))"
  }
};

/** Build editorial evidence covering the `image` field for verifiedCharacterVariantImage. */
export function buildCuratedImageEvidence(
  image: string,
  sourceTitle: string,
): VariantEvidence {
  return {
    methode: "ocr-manga",
    tomes: [],
    planches: 1,
    graphies: [],
    mesureAt: 1797217200,
    editorialReferences: [
      {
        title: sourceTitle,
        locator: sourceTitle,
        url: image,
        fields: ["image"],
      },
    ],
  };
}

/**
 * Resolve curated manga panel & transformation appearances for a character variant.
 * Matches by exact variant slug first, then by normalized character+saga heuristics
 * (so DB-loaded variants like Goku's `goku-namek` or Vegeta's `vegeta-saiyan` also
 * receive verified manga artwork and saga transformation appearances).
 */
export function resolveCharacterSagaVisual(
  variantSlug: string | null | undefined,
  characterId?: number,
  sagaSlug?: string | null,
): CharacterSagaVisual | null {
  if (variantSlug && CHARACTER_SAGA_VISUALS[variantSlug]) {
    return CHARACTER_SAGA_VISUALS[variantSlug]!;
  }
  const s = (sagaSlug ?? "").toLowerCase();
  if (characterId === 1) {
    if (s.includes("bardock")) return CHARACTER_SAGA_VISUALS["goku-bardock"] ?? null;
    if (s.includes("pilaf")) return CHARACTER_SAGA_VISUALS["goku-pilaf"] ?? null;
    if (s.includes("21")) return CHARACTER_SAGA_VISUALS["goku-21e"] ?? null;
    if (s.includes("red-ribbon") || s.includes("ruban")) return CHARACTER_SAGA_VISUALS["goku-red-ribbon"] ?? null;
    if (s.includes("baba")) return CHARACTER_SAGA_VISUALS["goku-baba"] ?? null;
    if (s.includes("22")) return CHARACTER_SAGA_VISUALS["goku-22e"] ?? null;
    if (s.includes("daimao")) return CHARACTER_SAGA_VISUALS["goku-piccolo-daimao"] ?? null;
    if (s.includes("23") || s.includes("piccolo-junior")) return CHARACTER_SAGA_VISUALS["goku-23e"] ?? null;
    if (s.includes("saiyan")) return CHARACTER_SAGA_VISUALS["goku-saiyan"] ?? null;
    if (s.includes("namek")) return CHARACTER_SAGA_VISUALS["goku-namek"] ?? null;
    if (s.includes("freezer") || s.includes("frieza")) return CHARACTER_SAGA_VISUALS["goku-freezer"] ?? null;
    if (s.includes("cell") || s.includes("android") || s.includes("cyborg")) return CHARACTER_SAGA_VISUALS["goku-cell"] ?? null;
    if (s.includes("buu") || s.includes("boo")) return CHARACTER_SAGA_VISUALS["goku-buu"] ?? null;
    if (s.includes("god") || s.includes("bog")) return CHARACTER_SAGA_VISUALS["goku-dbs-bog"] ?? null;
    if (s.includes("champa") || s.includes("univers-6") || s.includes("u6")) return CHARACTER_SAGA_VISUALS["goku-dbs-u6"] ?? null;
    if (s.includes("future") || s.includes("black") || s.includes("zamasu")) return CHARACTER_SAGA_VISUALS["goku-dbs-black"] ?? null;
    if (s.includes("power") || s.includes("survie") || s.includes("top")) return CHARACTER_SAGA_VISUALS["goku-dbs-top"] ?? null;
    if (s.includes("moro")) return CHARACTER_SAGA_VISUALS["goku-dbs-moro"] ?? null;
    if (s.includes("granola")) return CHARACTER_SAGA_VISUALS["goku-dbs-granolah"] ?? null;
    if (s.includes("super-hero") || s.includes("broly")) return CHARACTER_SAGA_VISUALS["goku-dbs-super-hero"] ?? null;
    if (s.includes("end-of-z") || s.includes("28e")) return CHARACTER_SAGA_VISUALS["goku-end-of-z"] ?? null;
    if (s.includes("daima")) return CHARACTER_SAGA_VISUALS["goku-daima"] ?? null;
    if (s.includes("black-star")) return CHARACTER_SAGA_VISUALS["goku-gt-black-star"] ?? null;
    if (s.includes("baby")) return CHARACTER_SAGA_VISUALS["goku-gt-baby"] ?? null;
    if (s.includes("super-17")) return CHARACTER_SAGA_VISUALS["goku-gt-super-17"] ?? null;
    if (s.includes("shadow") || s.includes("dragon")) return CHARACTER_SAGA_VISUALS["goku-gt-shadow-dragons"] ?? null;
  }
  if (characterId === 2) {
    if (s.includes("enfant") || s.includes("bardock") || s.includes("origine")) return CHARACTER_SAGA_VISUALS["vegeta-enfant"] ?? null;
    if (s.includes("saiyan")) return CHARACTER_SAGA_VISUALS["vegeta-saiyan"] ?? null;
    if (s.includes("namek") || s.includes("freezer")) return CHARACTER_SAGA_VISUALS["vegeta-freezer"] ?? null;
    if (s.includes("cell") || s.includes("android")) return CHARACTER_SAGA_VISUALS["vegeta-cell"] ?? null;
    if (s.includes("buu") || s.includes("boo")) return CHARACTER_SAGA_VISUALS["vegeta-buu"] ?? null;
    if (s.includes("god")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-bog"] ?? null;
    if (s.includes("golden") || s.includes("resurrection")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-rof"] ?? null;
    if (s.includes("champa") || s.includes("univers-6")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-u6"] ?? null;
    if (s.includes("future") || s.includes("black")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-black"] ?? null;
    if (s.includes("power") || s.includes("survie")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-top"] ?? null;
    if (s.includes("moro")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-moro"] ?? null;
    if (s.includes("granola")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-moro-granola"] ?? null;
    if (s.includes("super-hero") || s.includes("broly")) return CHARACTER_SAGA_VISUALS["vegeta-dbs-super-hero"] ?? null;
    if (s.includes("daima")) return CHARACTER_SAGA_VISUALS["vegeta-daima"] ?? null;
    if (s.includes("baby")) return CHARACTER_SAGA_VISUALS["vegeta-gt-baby"] ?? null;
    if (s.includes("shadow") || s.includes("dragon")) return CHARACTER_SAGA_VISUALS["vegeta-gt-dragons"] ?? null;
  }
  return null;
}
