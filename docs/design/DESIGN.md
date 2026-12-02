# Design System — Shenron / Dragon Ball FR

## Direction visuelle

L’interface s’inscrit dans l’univers éditorial d’**Akira Toriyama** (tome 1, Kanzenban, édition couleur) : surfaces sombres profondes ou parchemin chaud, accents ambre/orange Goku mesurés, tracés vectoriels nets (`toriyama-svg`) et priorité absolue donnée aux œuvres réelles (frames HD d’épisodes, couvertures Tankōbon/Kanzenban, jaquettes officielles HD, modèles 3D `.glb`).

## Palette & 3 thèmes WCAG AAA

Source canonique : `apps/site/src/app/globals.css` et `crates/shenron-theme/src/css.rs`.

| Rôle            | `neutral` (défaut) | `goku` (clair parchemin) | `beerus` (nuit divine) |
| --------------- | ------------------ | ------------------------ | ---------------------- |
| `--tv-bg`       | `#0c0d11`          | `#fdfae3`                | `#0b0714`              |
| `--tv-surface`  | `#15171e`          | `#f7f1cd`                | `#150e26`              |
| `--tv-elevated` | `#1e212b`          | `#efe6b6`                | `#21163a`              |
| `--tv-text`     | `#f5f6fa`          | `#1c1a12`                | `#f4eeff`              |
| `--tv-muted`    | `#b4bac8`          | `#4b4628`                | `#c2b2dc`              |
| `--tv-accent`   | `#f85b1a`          | `#c93d08`                | `#b86bff`              |
| `--tv-playback` | `#e53935`          | `#c62828`                | `#e040fb`              |

## Coque applicative cross-plateforme

- **Rail de navigation adaptatif (`.sr-app-rail`)** :
  - Desktop (`> 768px`) : barre latérale fixe `68px` à gauche (boule de cristal 4 étoiles, 5 surfaces `Portail / TV / Wiki / Manga / Jeux`, sélecteur de langue `FR / EN / JA`, accès `Admin`).
  - Mobile (`<= 768px`) : barre inférieure fixe `60px` avec cibles tactiles `>= 48px`.
- **Top App Bar (`.sr-header`)** :
  - Gauche : wordmark SVG Toriyama `DRAGON BALL FR` + badge surface + **4 menus déroulants canoniques** (`Encyclopédie`, `Œuvres & Diffusion`, `Livres & Archives`, `Communauté`).
  - Droite : recherche globale (`Ctrl+K`) + bouton Discord + sélecteur de thème 3 modes (`Neutre`, `Goku SSG`, `Beerus`).

## Typographie, Surfaces Navigateur & Qualité (`craft-floor`)

- Titres équilibrés (`text-wrap: balance`), mesure de lecture `65–72ch` sur les textes éditoriaux (`.sr-lore`, `.sr-hero-copy p`), chiffres tabulaires (`font-variant-numeric: tabular-nums`) sur tous les compteurs, durées et numéros d’épisodes.
- **Surfaces navigateur thémées** : `::selection`, `caret-color`, `scrollbar-color` / `::-webkit-scrollbar`, anneau de focus `:focus-visible`, `text-underline-offset: 0.22em`.
- **Élévation unique** : bordure fine `1px solid var(--tv-border)` sans double ombre fantôme ; rayons de cartes `12–16px` ; pilules réservées aux petits contrôles.
- **Visuels manga** : `object-fit: contain` dans le lecteur double-page RTL afin de ne jamais rogner les planches et couvertures d’Akira Toriyama.
- **Accessibilité & mouvement** : respect strict de `prefers-reduced-motion`, contrastes `>= 4.5:1` (corps) et `>= 3:1` (grands titres), cibles tactiles `>= 44×44px`.
