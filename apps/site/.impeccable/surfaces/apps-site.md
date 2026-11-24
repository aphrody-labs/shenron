---
version: 1
slug: "apps-site"
primary_target: "."
related_targets: ["../../crates/shenron-api", "../../crates/shenron-site"]
---

# Surface Brief — Shenron Living Canvas (Web / Desktop / Mobile)

- **Scope**: Shenron web UI (`apps/site` fronted by native Rust `crates/shenron-api`) alongside Dioxus 0.8 (`crates/shenron-site`) and GPUI (`crates/shenron-studio`) across `/`, `tv.dragonballfr.com`, `/wiki/*`, `/games`, and `/admin/*`.
- **Modes**: `/` (Persuade + Experience), `/tv` (Experience), `/wiki/*` (Read), `/games` (Experience), `/admin/*` (Operate).

## Direction contract

- **THESIS**: Le site EST l'anime, le manga et les jeux natifs en UI web, desktop et mobile — les frames extraites en temps réel depuis `cdn.dragonballfr.com` et `/api/v1/frames/live` construisent l'architecture visuelle, l'ambiance lumineuse et la navigation elle-même, refusant le schéma générique « hero marketing + grille de cartes grises ».
- **OWN-WORLD**: Palette vérifiée 3 modes (`Neutre` Obsidian `#121317` + or `#EDC760`, `Goku SSG` braise `#140906` + orange/or `#FF7A1A`/`#FFD54A`, `Beerus` cosmos `#0D0816` + violet/cyan `#C955FF`/`#38BDF8`) modulée en direct par la luminance des frames CDN actives ; typographie `Google Sans Flex` + `Noto Sans JP` + `JetBrains Mono` ; filets 1 px, zéro dégradé de texte, zéro kicker au-dessus des titres, zéro emoji.
- **STORY**: Dès la première seconde, le visiteur entre dans un écran vivant où il lance un épisode, feuillette une planche manga ou démarre un jeu natif en un clic, tout en basculant entre les 3 thèmes AAA et les 3 langues (`fr`/`en`/`ja`).
- **FIRST VIEWPORT**: Scène plein cadre 21:9/16:9 alimentée par les frames CDN en temps réel, barre supérieure épurée (navigation 4 piliers Anime · Manga · Jeux · Wiki + recherche Dragon Radar + sélecteur 3 thèmes + sélecteur langue), ruban de frames extraites cliquables en pied de scène qui pilote l'épisode/planche/jeu actif sans rechargement.
- **FINISH**: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
