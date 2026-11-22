# Runbook Operationnel : Telechargement Video, Synchronisation R2 (`rclone` / `rsync`) et Ingestion `DBS_BEERUS`

Ce runbook decrit le telechargement video, l'extraction de medias par `Bun.Video`, la publication adressable par le contenu sur Cloudflare R2 et Garage S3, et l'ingestion des episodes `DBS_BEERUS` (`875` a `879` ; les episodes `880` et suivants : section 5).

---

## 1. Architecture de Telechargement et Extraction Video (`@aphrody/shenron-media/video-download`)

Le module [`packages/media/src/video-download.ts`](../../packages/media/src/video-download.ts) fournit les primitives pures et deterministes utilisees par les pipelines serveur et CLI :

- **Version `yt-dlp` verouillee** : `PINNED_YT_DLP_VERSION = "2026.10.21"`.
- **Construction deterministe des arguments** via `buildYtDlpArgs` :
  - Validation stricte du protocole `https:` sans identifiants embarques dans l'URL.
  - Flags canoniques : `--no-part`, `--no-mtime`, `--no-playlist`, `--no-progress`, `--newline`, `--concurrent-fragments 8`, `--merge-output-format mp4`.
- **Decodage et extraction native** :
  - Inspection des conteneurs et pistes via `Bun.Video`, `mediabunny` et `ffprobe`.
  - Extraction de **41 captures de scenes** (`computeBeerusFrameTimecodes(durationSec, 41, 48.579, 32.5)`), bornees par `durationSec - 5` et encodees en WebP (`320x180`, qualite `75`).
  - Extraction de **3 captures Hero** aux timecodes canoniques `HERO_FRAME_TIMECODES = [240, 600, 1115]`.
  - Generation de l'apercu anime GIF (`DEFAULT_GIF_PREVIEW = { start: 600, duration: 2, fps: 12, width: 480 }`).
- **Validation des sous-titres WebVTT** (`validateWebVttContent`) :
  - Verification de l'en-tete `WEBVTT` en premiere ligne et validation chronologique stricte de chaque cue (`start < end`).

---

## 2. Publication R2 Adressable par le Contenu et Sharding de Manifestes (`@aphrody/shenron-media/r2-sync`)

Le module [`packages/media/src/r2-sync.ts`](../../packages/media/src/r2-sync.ts) orchestre le stockage immuable :

1. **Stockage par empreinte SHA-256 (`r2ObjectKey`)** :
   - Chaque fichier binaire (video MP4, WebP, GIF, WebVTT) est stocke sous la cle `_objects/<sha256>` (64 caracteres hexadecimaux en minuscules).
   - En-tete HTTP immuable : `Cache-Control: public, max-age=31536000, immutable`.
2. **Sharding a 256 entrees (`r2ShardId` & `buildManifestShards`)** :
   - Le chemin public normalise (`/media/episodes/<id>/<sha256>/source.mp4` ou `/assets/subtitles/dbs-beerus/<id>.<lang>.vtt`) est hache en SHA-256 ; les 2 premiers caracteres hexadecimaux (`00`..`ff`) determinent le shard `_migration/manifests/publication-<id>/<00..ff>.json`.
   - `buildManifestShards(entries, existing)` effectue une fusion en union sans jamais ecraser ni supprimer les entrees des episodes deja publies dans le meme shard.
3. **Synchronisation `origin-cdn.json`** :
   - Apres publication des shards et verification `HEAD` sur `https://cdn.dragonballfr.com`, le manifeste de reference `origin-cdn.json` et les variables de worker sont synchronises.

---

## 3. Bonnes Pratiques de Synchronisation `rclone` (R2) et `rsync` (Mesh WireGuard)

### 3.1 Synchronisation vers Cloudflare R2 / Garage S3 avec `rclone`

La fonction `buildRcloneR2Args` applique les parametres optimaux pour les gros objets MP4 et les lots de miniatures :

```sh
rclone copy $SHENRON_ROOT/staging/_objects r2:shenron-cdn/_objects \
  --transfers 16 \
  --checkers 32 \
  --s3-upload-concurrency 8 \
  --s3-chunk-size 64M \
  --s3-no-check-bucket \
  --fast-list \
  --checksum \
  --header-upload "Cache-Control: public, max-age=31536000, immutable"
```

### 3.2 Synchronisation inter-noeuds (`vps` <-> `cdn` <-> `prod`) avec `rsync`

Sur le reseau prive WireGuard (`10.200.77.0/24`), `buildRsyncMeshArgs` active la compression `zstd` niveau 3 et la reprise atomique :

```sh
rsync -aH --partial --partial-dir=.rsync-partial --inplace \
  --compress --compress-choice=zstd --compress-level=3 --info=progress2 \
  $SHENRON_ROOT/staging/ cdn:$SHENRON_ROOT/r2-mirror/
```

---

## 4. Synchronisation `DBS_BEERUS`

Les épisodes `DBS_BEERUS` sont synchronisés par `scripts/ops/beerus-sync.ts` (déclenché par `.github/workflows/beerus-sync.yml` le dimanche à 17h30 UTC et à la demande) et l’orchestrateur `scripts/ops/media-pipeline-orchestrator.ts` (crawl récursif `web-engine.ts`, `yt-dlp`, empaquetage HLS + 41 frames WebP, `rclone` R2/Garage S3 et `rsync` mesh WireGuard) sur le runner `fr1`, sous verrou `/run/lock/shenron-deploy.lock`.

Caches après mise à jour : l’API épisodes répond immédiatement ; le cache nginx `fr2` conserve un 404 pendant 1 minute et un 200 pendant 10 minutes ; les listes d’épisodes Next se revalident après 1 heure. Redis ne met pas en cache les épisodes.
