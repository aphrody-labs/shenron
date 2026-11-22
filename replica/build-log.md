# Shenron Multimedia Portal — Clean-Room Build Log

## 2026-11-22 — Initial Recon, Architecture & Feature Matrix

- **Scope**: Clean-room specification for Shenron's multimedia portal combining Discover Hub (S01), Watch Stage & Playlist (S02), Series Detail & Episode Grid (S03), Movies Catalogue (S04), Canon Timeline (S05), and Games Hub (S06).
- **Grounded Against Live Codebase**:
  - Audited `apps/site/src/app/` routes (`/`, `/tv`, `/watch`, `/wiki/episodes/*`, `/wiki/movies/*`, `/wiki/timeline`, `/wiki/canon`, `/games`, `/wiki/games/*`, `/watchlist`, `/favorites`).
  - Audited real workspace package exports in `packages/db/package.json` (`@aphrody/shenron-db/bun-sql`, `./postgres-js`, `./repos/*`), `packages/media/package.json` (`@aphrody/shenron-media/episode-playback`, `./video-plan`, `./crunchyroll-mapping`), and `packages/video/package.json` (`@aphrody/shenron-video/hls`, `./playback`, `./crunchyroll`).
- **Artifacts Created**:
  - `replica/recon.md`: Screen inventory (S01-S06), 6 core user flows, and 5-state UI matrix (empty/loading/filled/error/mobile).
  - `replica/architecture.md`: Package boundaries, route rendering modes, data flow, and ADR 0009 alignment.
  - `replica/features.csv`: 28 tracked features across `must`/`should`/`could` priorities with current `yes`/`partial`/`no` parity status against `apps/site`.
- **Next Build Priorities (from `partial`/`no` must-haves)**:
  1. Complete `F02` & `F11`: end-to-end watch-progress heartbeat in S02 and personalized Continue Watching rail in S01.
  2. Complete `F10`: unified in-player audio/subtitle track menu in `TvWatchView`.
  3. Complete `F28`: mobile drawer & empty-state verification across S01-S06.
