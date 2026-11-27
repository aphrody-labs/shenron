# Spritesheets Dragon Ball Gratuits — Guide d'Import (`Dragon Crystal : Arena`)

Le moteur du jeu est **100 % data-driven** via [`characters.json`](apps/site/src/app/games/dragon-pixel/arena/characters.json) et [`sprite-loader.ts`](apps/site/src/app/games/dragon-pixel/arena/sprite-loader.ts).
Tant qu'aucune planche PNG n'est déposée, un sprite pixel-art articulé est généré automatiquement. Dès qu'une planche est présente et référencée dans `characters.json`, le moteur l'utilise automatiquement.

## 1. Dossier cible des planches PNG

Dépose tes planches PNG dans :

```
apps/site/public/assets/dragon-crystal/sprites/
```

Exemples de chemins attendus par défaut :

- `/assets/dragon-crystal/sprites/goku_base.png`
- `/assets/dragon-crystal/sprites/krilin.png`
- `/assets/dragon-crystal/sprites/piccolo.png`
- `/assets/dragon-crystal/sprites/vegeta_base.png`
- etc.

## 2. Où trouver des spritesheets gratuits compatibles

Recherche sur **The Spriters Resource** ou **DeviantArt** avec ces termes exacts :

- **Jump Ultimate Stars (JUS) Dragon Ball sprite sheet** (très net, idéal pour le style _Dragon Crystal_)
- **Dragon Ball Z: Legendary Super Warriors (LSW) sprite sheet**
- **Dragon Ball Z: Supersonic Warriors GBA sprite sheet**
- **Dragon Ball Z: Buu's Fury sprite sheet**

## 3. Format dans `characters.json`

Le chargeur supporte :

1. **Suppression automatique de la couleur de fond (`chromaKey`)** : indique `#ff00ff` (magenta), `#00ff00` (vert) ou `#0000ff` (bleu) dans `sprites.chromaKey`.
2. **Retournement horizontal automatique** : la planche n'a besoin que d'une seule orientation (tournée vers la droite).
3. **Découpage libre par coordonnées** (`x`, `y`, `w`, `h`, `anchorX`, `anchorY`) pour chaque animation :
   - `idle`, `move`, `fly`, `melee_1`, `melee_2`, `melee_3`, `ki_charge`, `ki_blast`, `special`, `block`, `teleport`, `transform`, `hit`, `ko`.

Exemple :

```json
"sprites": {
  "sheetUrl": "/assets/dragon-crystal/sprites/goku_base.png",
  "chromaKey": "#ff00ff",
  "mode": "rects",
  "animations": {
    "idle": [
      { "x": 4, "y": 10, "w": 32, "h": 44, "anchorX": 16, "anchorY": 44 },
      { "x": 40, "y": 10, "w": 32, "h": 44, "anchorX": 16, "anchorY": 44 }
    ],
    "melee_1": [
      { "x": 80, "y": 10, "w": 42, "h": 44, "anchorX": 18, "anchorY": 44 }
    ]
  }
}
```

## 4. Outil de prévisualisation d'animation intégré

Dans la boutique / fiche combattant de `/games/dragon-pixel/arena`, chaque personnage affiche un aperçu animé en direct et un sélecteur d'état (`idle`, `move`, `melee_1`, `ki_charge`, `special`, `transform`) permettant de vérifier immédiatement le découpage et l'ancrage de chaque frame.
