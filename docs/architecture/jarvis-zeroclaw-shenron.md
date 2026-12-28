# Jarvis — Architecture unifiée ZeroClaw + Shenron + DeskDive + Cloneur de voix GPU

Ce document consolide l'audit complet des dépôts **Shenron** (`C:\shenron`) et **ZeroClaw** (`vendor/zeroclaw`, fork `aphrody-labs/zeroclaw` de `zeroclaw-labs/zeroclaw`, `schema_version = 4`), ainsi que l'architecture Jarvis déployée sur le nœud GPU **APHRODY** (`10.200.77.2` sur le maillage WireGuard).

---

## 1. Sous-module Git et inventaire des dépôts

| Composant | Source GitHub | Rôle dans Jarvis |
| --- | --- | --- |
| **Shenron** | `aphrody-labs/shenron` | Monorepo principal : backend Rust (`crates/shenron-api`, `shenron-mcp`, `shenron-home`), bot Discord vocal (`apps/bot`), activité vocale (`apps/activity`), site (`apps/site`), plugin officiel (`plugin/`). |
| **ZeroClaw (fork sous-module)** | `aphrody-labs/zeroclaw` -> `vendor/zeroclaw` | Orchestrateur d'agents autonome en Rust (`v0.9.1`, `schema_version = 4`) : passerelle HTTP/WS (`:42617`), mémoire SQLite hybride, graphe de connaissances, A2A, planificateur cron/heartbeat, plugins WASM et bundles MCP/skills. |
| **DeskDive (RuskDive)** | `aphrody-labs/DeskDive` (fork de `lymvista/DeskDive`) | Agent natif Rust de contrôle bureau (« computer-use ») sans Electron : capture < 6 ms, pilotage souris/clavier sécurisé et serveur MCP stdio connecté à ZeroClaw. |
| **FluxDown** | `aphrody-labs/FluxDown` | Moteur de téléchargement haute vitesse branché en MCP (`https://fluxdown.wg/mcp`). |
| **ai-memory** | Service `AiltoAiMemory` (`127.0.0.1:49374/mcp`) | Mémoire sémantique persistante et wiki local exposé en MCP Streamable HTTP. |
| **Obscura / Browse / Agent-Browser** | Services `AiltoObscura*`, `AiltoBrowse` | Navigation web furtive et automatisation navigateur (CDP + MCP). |
| **Qwen3-TTS 0.6B Base + Piper/Rubberband** | `Qwen/Qwen3-TTS-12Hz-0.6B-Base` (`AiltoVoiceCloner :11439`) + `AiltoShenronVoice :11438` | Cloneur de voix zéro-shot français sur RTX 4070 CUDA (3 à 15 s d'audio de référence) avec repli instantané sur Piper + Rubberband (voix studio Dragon Sacré de Shenron). |

---

## 2. Configuration ZeroClaw (`schema_version = 4`)

Fichier live sur APHRODY : `C:\Users\aphro\.zeroclaw\config.toml`.

### Fournisseurs IA (abonnement Google + repli local rapide)

- **Primaire cloud (`gemini.google`)** : `gemini-2.5-pro` avec `auth_mode = "o_auth"` (`oauth_mode = "per_user_quota"`), outils natifs, vision, raisonnement étendu (`think = true`), `fallback_models = ["gemini-2.5-flash"]`, et bascule automatique `fallback = ["llamacpp.gpu_mesh"]`.
- **Rapide cloud (`gemini.fast`)** : `gemini-2.5-flash` avec `auth_mode = "o_auth"` et bascule `fallback = ["llamacpp.gpu_mesh"]` (utilisé par `shenron_voice` et les tâches rapides).
- **Petit modèle rapide local en repli (`llamacpp.gpu_mesh`)** : serveur CUDA `AiltoLlamaGpu` sur `http://127.0.0.1:11434/v1` servant **`gemma-4-E4B-it-Q4_K_M.gguf` + `mmproj-gemma-4-E4B-it-Q8_0.gguf`** (texte + vision + STT audio français natif en ~256 ms, ~5,3 Go VRAM, laissant ~3,9 Go de VRAM libre sur la RTX 4070 même lorsque `Qwen3-TTS-12Hz-0.6B-Base` est chargé en parallèle ; le modèle 12B d'origine reste conservé sur disque). Également utilisé comme `classifier_provider` et `summary_provider`.
- **Routage par effort (`effort_routing`)** : les requêtes simples passent en local (`hint = "local"`), les tâches complexes escaladent automatiquement vers Google (`hint = "cloud"`, `cloud_escalation = "auto"`).

### Activation de l'abonnement Google OAuth

Sur APHRODY (une seule fois, interactif dans le navigateur) :

```powershell
zeroclaw auth login --model-provider gemini
```

En attendant la connexion OAuth (ou en cas de coupure réseau/quota), la chaîne `fallback = ["llamacpp.gpu_mesh"]` assure un fonctionnement continu à 100 % sur la RTX 4070 locale.

### Fonctionnalités autonomes activées

- **Mémoire hybride SQLite** (`[memory]`, `[memory.types]`, `[memory.policy]`) : embeddings locaux `nomic-embed-text-v1.5` (768d via `:11433`), recherche hybride BM25 + vecteurs, reranking MMR, extraction de faits consolidés, déduplication à l'écriture, instantané `MEMORY_SNAPSHOT.md` + auto-hydratation, analyse de menaces `threat_scan = "on"`.
- **Graphe de connaissances** (`[knowledge]`) : `enabled = true`, `auto_capture = true`, `suggest_on_query = true`.
- **Planificateur & Heartbeat** (`[scheduler]`, `[heartbeat]`) : agent `jarvis` autonome toutes les 30 min (`two_phase = true`), jusqu'à 64 tâches planifiées.
- **Hooks & observabilité** (`[hooks]`, `[observability]`) : journalisation des commandes + métriques Prometheus + traces rotatives.
- **Multimodal & voix native** (`[multimodal]`, `[media_pipeline]`, `[transcription]`, `[tts]`) : STT Gemma 4 12B (`:11438/v1/audio/transcriptions`) et TTS/Cloneur (`:11438/v1/audio/speech`).
- **A2A WireGuard** (`[a2a.server]`, `[a2a.client]`) : pairs `n3`, `omar`, `nydeer`, `yoyo`, `yoyo-android`, `edriss`.

---

## 3. Agents, MCP, Plugins WASM et Skills

### Agents configurés

- **`jarvis`** (principal, publié en A2A) : `gemini.google` + `effort_routing`, bundle MCP `jarvis_all`, bundles de skills `["jarvis", "shenron"]`, délégation autorisée vers `coder` et `shenron_voice`.
- **`coder`** : ingénierie logicielle autonome (`gemini.google` -> `llamacpp.gpu_mesh`), bundle `jarvis_all` + skills `["jarvis", "shenron"]`.
- **`shenron_voice`** : agent vocal temps réel Discord (`gemini.fast` -> `llamacpp.gpu_mesh`), contexte compact, bundle `shenron_core` (`shenron`, `ai-memory`, `shenron-voice`).
- **`mesh`** : agent maillage WireGuard avec accès complet `jarvis_all`.

### Serveurs MCP branchés

1. `deskdive` — DeskDive (contrôle bureau natif Rust, `--headless --review-policy unattended`)
2. `agent-desktop` — automatisation bureau headed
3. `browse` & `agent-browser` — navigation web automatisée
4. `obscura` — navigateur furtif CDP (`http://127.0.0.1:9224/mcp`)
5. `fluxdown` — téléchargeur haute vitesse (`https://fluxdown.wg/mcp`)
6. `ai-memory` — mémoire sémantique & wiki (`http://127.0.0.1:49374/mcp`)
7. `shenron` — serveur MCP public Dragon Ball FR (`https://dragonballfr.com/mcp`, ~74 outils RAG/wiki/manga/databooks/canon/A2A)
8. `shenron-voice` — pont vocal & cloneur de voix GPU (`http://127.0.0.1:11438/mcp`)

### Plugins WASM & Skills installés

- **Plugin WASM** : `redact-text` (masquage automatique des secrets et PII).
- **Bundle `jarvis`** : `auto-coder`, `web-researcher`, `code-reviewer`, `doc-writer`, `knowledge-base`, `git-assistant`, `multi-agent-router`, `data-analyst`, `jarvis-voice-cloner`.
- **Bundle `shenron`** : `dragon-ball`, `dragon-ball-canon`, `dragon-ball-mcp`, `dragon-ball-api`, `dragon-ball-japonais`, `shenron-agent-home`.

---

## 4. Cloneur de voix zéro-shot GPU (`Qwen3-TTS 0.6B Base`)

Service Windows persistant **`AiltoVoiceCloner`** (`http://127.0.0.1:11439`, venv `uv` Python 3.12 + PyTorch CUDA 12.8 dans `C:\ProgramData\ailto-voice\cloner`) relié à **`AiltoShenronVoice`** (`:11438`) :

- Dépose un extrait audio propre de **3 à 15 secondes** (WAV/MP3/OGG) dans `C:\ProgramData\ailto-voice\ref_voices\<nom>.wav` (par ex. `shenron.wav`, `vegeta.wav`, `omar.wav`) ou appelle `POST http://10.200.77.2:11438/v1/voices/clone` (ou l'outil MCP `voice_register_clone`).
- Dès qu'un extrait `<persona>.wav` existe (ex. `shenron.wav`), `AiltoShenronVoice` clone automatiquement cette voix en français via `Qwen3-TTS-12Hz-0.6B-Base` sur la RTX 4070 (avec chargement paresseux et déchargement VRAM après inactivité pour cohabiter avec Gemma 4 12B).
- Sans extrait de référence, `AiltoShenronVoice` utilise instantanément la voix studio **Piper + Rubberband Dragon Sacré** (~1,5 s).
