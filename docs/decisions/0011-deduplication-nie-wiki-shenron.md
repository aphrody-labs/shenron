# ADR 0011 — Déduplication `nie`, `wiki` et `shenron` (Frontières strictes)

- **Date** : 2026-11-23
- **Statut** : Adopté et appliqué (Phase 1 exécutée)

## Contexte

L'analyse parallèle NTFS (`c:\src\{shenron,wiki,nie}`), XFS (`fr1:/srv/xbuild/src/{shenron,wiki,nie}`) et `gitingest` (`nie` : 1 488 fichiers / 4,2M tokens ; `wiki` : 691 fichiers / 1,6M tokens ; `shenron/apps/server` : 47 fichiers / 132,5k tokens) a révélé deux dérives :

1. Du code **100% Dragon Ball** (`nie-dbxv2-re` : parseurs CPK/CUS/CMS/PUP/BDM/NSK/BAC/MSG/EMM/EAN) résidait dans `nie/plugins/exe/nie-dbxv2-re`.
2. Des briques **génériques** étaient dupliquées entre `nie` et `wiki` :
   - Déploiement : `nie-deploy` / `nie-rgdeploy` vs `shenron-deployd`
   - Edge : `nie-edge` vs `shenron-edge`
   - GPU : `nie-gpu` vs `shenron-gpu`
   - FFI / ABI : `nie-ffi` / `nie-abi` / `nie-bindgen` vs `shenron-ffi`
   - Steam / CDN / VFS : `nie-link`, `nie-steam`, `nie-wiki-vfs`, `nie-formats`

## Décision (Frontières strictes)

| Dépôt         | Préfixe / Scope                | Périmètre exclusif                                                                                                                           | Consomme             |
| ------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| **`wiki`**    | **`aphrody-*`**                | **Tout le socle générique partagé** (`aphrody-game`, `aphrody-re`, moteurs, CDN, UI, FFI, deploy, GPU, `koharu-*`)                           | — (source unique)    |
| **`shenron`** | **`shenron-*` / `@shenron/*`** | **Dragon Ball uniquement** (`data/`, `apps/server`, `apps/bot`, `apps/activity`, `Source/ShenronGame`, `Content/Mounts.json`)                | `wiki` (`aphrody-*`) |
| **`nie`**     | **`nie-*`**                    | **Inazuma Eleven: Victory Road (IEVR) uniquement** (`nie-re`, `nie-forge`, `nie-launcher`, `nie-camera`, `nie-ocgen`, zéro code Dragon Ball) | `wiki` (`aphrody-*`) |

## Actions exécutées

1. **Extraction de `nie-dbxv2-re` hors de `nie`** → déplacé vers `wiki/crates/shenron-re` (`c:\src\wiki\crates\shenron-re` et miroir `c:\src\shenron\wiki\crates\shenron-re`), répertoire `c:\src\nie\plugins\exe\nie-dbxv2-re` supprimé.
2. **Recâblage `wiki/Cargo.toml`** : `shenron-re = { package = "nie-dbxv2-re", path = "crates/shenron-re" }` (plus aucune dépendance sibling `../nie` pour le code Dragon Ball).
