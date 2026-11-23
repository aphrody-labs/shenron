# Shenron — Dragon Ball FR (`dragonballfr.com`)

## Produit

**Shenron** est la plateforme francophone de référence autour de l’univers Dragon Ball (`dragonballfr.com`), réunissant en un seul produit cohérent :

- **Portail (`dragonballfr.com`)** — Mode **Persuade / Experience** : vitrine éditoriale animée par les frames HD officielles, les actualités, le statut serveur en direct et l’accès rapide aux 4 piliers.
- **Shenron TV (`tv.dragonballfr.com`)** — Mode **Experience** : lecteur vidéo plein cadre (VOSTFR / VF, chapitres, sous-titres `.vtt`/`.srt`, reprise de lecture synchronisée) et découverte des 9 séries (882 épisodes) et 28 films.
- **Encyclopédie & Manga (`wiki.dragonballfr.com`)** — Mode **Read** : fiches personnages (683), sagas (41), épisodes (882), chronologie par Âges canoniques, sources officielles et lecteur manga RTL (329 tomes, filtres par édition Tankōbon / Kanzenban / DBS / Sōshūhen).
- **Jeux (`games.dragonballfr.com`)** — Mode **Experience / Operate** : catalogue des 60 jeux Dragon Ball avec jaquettes HD, lanceur WebGPU / WASM (`Dragon Pixel`, `aphrody-re`) et diorama 3D `.glb`.
- **Administration (`admin.dragonballfr.com`)** — Mode **Operate** : télémétrie temps réel (PostgreSQL `:5433`, Redis 8, indexeur, FFI/WASM), protégée par Cloudflare Zero Trust Access (IPs vérifiées, service tokens headless MCP/CLI, OAuth).

## Public & Scène d’usage

- Lecteurs et spectateurs francophones (desktop 1440px, tablette, mobile 390px) habitués aux standards visuels de l’édition couleur japonaise d’Akira Toriyama et des plateformes anime/manga modernes.
- Contributeurs éditoriaux et agents automatisés (CLI `shenron`, serveur `shenron-mcp`, API REST OpenAPI 3.1).

## Contraintes non négociables

- **Zéro régression visuelle ni de fonctionnalité** sur les sous-domaines en production.
- **3 thèmes WCAG AAA** synchronisés entre sous-domaines (`Neutre` sombre, `Goku SSG` parchemin clair `#fdfae3`, `Beerus` nuit violette `#0b0714`).
- **Preuve visuelle réelle** dans Chrome (`1440×900` et `390×844`) avant toute validation.
- **Zéro emoji, zéro texte verbeux générique, zéro image cassée ou floue**.
