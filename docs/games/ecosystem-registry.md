# Registre Écosystème Jeux Dragon Ball — Mobile, Consoles, PC & Rétro

Inventaire vérifié des **APIs, sites, CLIs, dépôts GitHub, packages Python/npm, crates Rust et utilitaires** utilisables dans Shenron (`apps/server`, `packages/engine`, `wiki/crates/shenron-game`).

---

## 1. Mobile (Android & iOS)

| Jeu / Scope                 | Ressource                                                  | Type                                | Usage                                                       |
| --------------------------- | ---------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------- |
| **DBZ: Dokkan Battle**      | `dokkaninfo.com` / `dbz-dokkanbattle.fandom.com`           | Site / DB                           | Cartes, passifs, EZA, animations, assets GLB/JP             |
| **DBZ: Dokkan Battle**      | `MNprojects/DokkanAPI`                                     | API GraphQL                         | Requêtes personnages UR/LR sans auth                        |
| **DBZ: Dokkan Battle**      | `bensnilloc/Dragonball-Z-Dokkan-Battle-Database-Decryptor` | Script Python (`pysqlcipher3`)      | Déchiffrement base SQLCipher locale                         |
| **DBZ: Dokkan Battle**      | `akaya0/dokkan-bot`                                        | Script Python (`adbutils` + OpenCV) | Automatisation / capture ADB                                |
| **Dragon Ball Legends**     | `dblegends.net` / `legends.dbz.space`                      | Site / DB                           | Fiches personnages, tags, zenkai, art HD                    |
| **Dragon Ball Legends**     | `mindsetpro/DBLMAPI`                                       | Module Python + CLI                 | Parsing fichiers Android (`com.bandainamcoen.dblegends_ww`) |
| **Dragon Ball Legends**     | `RoseInjector/DB-LEGENDS-API`                              | Package PyPI / Python               | Lecture `chars.json`, stats, tags, capacités                |
| **Dragon Ball Legends**     | `GodkuHacking/DragonBallLegends`                           | Repo GitHub (Python)                | Dumps & décompilations assets                               |
| **Dragon Ball Legends**     | `feijoes/DBlegendsAPI`                                     | Repo Rust + Python                  | Scraper / API structurée                                    |
| **Android / iOS générique** | `AssetStudio` / `UnityPy` (PyPI) / `apktool` / `ipatool`   | CLI / Python                        | Extraction `.apk`/`.xapk`/`.ipa` & bundles Unity            |

---

## 2. PC & Consoles Modernes (PS4/PS5, Xbox, Switch, Steam)

| Jeu / Moteur                                    | Ressource                                                                         | Type                   | Usage                                                           |
| ----------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------- |
| **Sparking! ZERO (UE5)**                        | `WistfulHopes/SparkingZERO_ModProject`                                            | Repo C++ / UE5         | Base projet modding UE5                                         |
| **Sparking! ZERO (UE5)**                        | `WeebNetsu/smodderz`                                                              | CLI / GUI              | Gestionnaire `.pak` / `LogicMods`                               |
| **Sparking! ZERO (UE5)**                        | `LostImbecile/Sparking-Zero-Audio-Modding-Tool`                                   | Utilitaire             | Extraction / injection audio                                    |
| **UE4 / UE5 (DBFZ, Kakarot, Sparking! ZERO)**   | `FModel` / `CUE4Parse` / `repak` (crate Rust) / `retoc` (crate Rust) / `ZenTools` | Crates Rust / C# / CLI | Dépaquetage `.pak` / `.utoc` / `.ucas`, textures, meshes, audio |
| **Xenoverse 2 (Dimps CPK)**                     | `DarioSamo/LibXenoverse` & `Olganix/LibXenoverse2`                                | C++ / CLI              | Extraction `.cpk`, conversion `.emd`/`.ean`/`.esk` → FBX/XML    |
| **Xenoverse 2 (Dimps CPK)**                     | `LazyBone152/XV2-Tools`                                                           | Suite C#               | Éditeurs `EEPK`, sérialiseurs, audio cues                       |
| **Xenoverse 2 (Dimps CPK)**                     | `eterniti/xv2patcher` & `eterniti/xv2ins`                                         | C++ / Qt               | Patcher & installeur `.x2m`                                     |
| **Xenoverse 2 (Dimps CPK)**                     | `Nyxifer-prog/XV2AutoPorter`                                                      | Python                 | Conversion automatique 3D                                       |
| **FighterZ (ArcSys UE4)**                       | `Daniel-Griffiths/dbfz-mod-manager` & `Erik-JS/DBFZ-Launcher`                     | GUI / Launcher         | Gestion `.pak` et lancement offline                             |
| **Raging Blast / Ultimate Tenkaichi (PS3/360)** | `adsl14/Raging-tools`                                                             | Python / PyQt          | VRAM Explorer, PAK Explorer, shaders                            |
| **Budokai / Tenkaichi (PS2/Wii)**               | `SamuelDBZMAAM/Budokai-Modding-Tool`                                              | Python                 | Extraction / édition assets Budokai                             |

---

## 3. Rétro Gaming & Consoles Classiques (NES, SNES, GBA, NDS, PS1/PS2, PSP, Wii, 3DS)

| Catégorie                  | Ressource                                                                                | Type                     | Usage                                                                          |
| -------------------------- | ---------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------ |
| **Métadonnées & Médias**   | **IGDB API v4** (`api.igdb.com`) / `igdb-api-v4` (PyPI)                                  | API REST + Python        | Fiches complètes tous jeux Dragon Ball (jaquettes, screenshots, vidéos, dates) |
| **Métadonnées & Médias**   | **ScreenScraper** (`screenscraper.fr`)                                                   | API REST                 | Box art 2D/3D, manuels PDF, vidéos preview, hashes ROM                         |
| **Métadonnées & Médias**   | **SteamGridDB** (`steamgriddb.com/api/v2`) / `steamgriddb` (npm/PyPI/Rust)               | API REST + SDKs          | Grids, heroes, logos transparents HD                                           |
| **Succès & Hashes Rétro**  | **RetroAchievements** (`retroachievements.org/API`) / `retroachievements-api` (npm/PyPI) | API REST + SDKs          | Succès rétro, leaderboards, hashes MD5 officiels                               |
| **Émulation & Cores**      | **Libretro / RetroArch** (`buildbot.libretro.com`, `libretro-database`)                  | API C / CLI / DB         | Cores multi-consoles + bases RDB/DAT (No-Intro / Redump)                       |
| **Scraping & Gestion ROM** | **Skyscraper** (`muldjord/skyscraper`) / **RomM** (`rommapp/romm`)                       | CLI C++ / App Python+Vue | Scraping multi-sources + serveur web de bibliothèque rétro                     |
| **Formats & Compression**  | `chdman` (MAME), `ndstool`, `wit` (Wii), `3dstool`, `ciso`                               | CLIs                     | Compression ISO/BIN→CHD, extraction NDS/Wii/3DS/PSP                            |
| **Crates Rust utiles**     | `repak`, `retoc`, `libretro-rs`, `steam-vent`, `igdb`, `crc32fast`, `sha1`               | Crates Rust              | Parsing UE4/UE5, cores Libretro, hashing ROM ultra-rapide                      |
