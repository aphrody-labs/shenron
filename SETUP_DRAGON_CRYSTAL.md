# Guide d'Installation & Déploiement — Dragon Crystal : Arena

Ce document couvre la configuration complète de **Dragon Crystal : Arena** sur `dragonballfr.com` (`/games/dragon-pixel/arena`) : authentification Discord, base de données PostgreSQL, serveur WebSocket temps réel et spritesheets.

---

## 1. Créer l'application Discord (Discord Developer Portal)

1. Rends-toi sur le [Discord Developer Portal](https://discord.com/developers/applications) et clique sur **New Application**.
2. Dans **OAuth2 → General** :
   - Copie le **Client ID** (`DISCORD_CLIENT_ID`).
   - Génère et copie le **Client Secret** (`DISCORD_CLIENT_SECRET`).
3. Dans **OAuth2 → Redirects**, ajoute les URLs de callback Better Auth :
   - **Local** : `http://localhost:3000/api/auth/callback/discord`
   - **Production** : `https://dragonballfr.com/api/auth/callback/discord`
4. Scope minimal utilisé par le site : `identify` (récupération `id`, `username`, `avatar`).

---

## 2. Variables d'Environnement (`.env`)

### Front & API Next.js (`apps/site/.env` / production)
```env
DATABASE_URL=postgresql://user:password@localhost:5432/shenron
BETTER_AUTH_SECRET=<secret-min-32-caracteres>
BETTER_AUTH_URL=https://dragonballfr.com
DISCORD_CLIENT_ID=<ton-client-id>
DISCORD_CLIENT_SECRET=<ton-client-secret>

# Secret partagé pour signer les jetons WebSocket et valider les résultats PvP
ARENA_WS_SECRET=<secret-min-32-caracteres>

# URL publique du serveur WebSocket (côté navigateur)
NEXT_PUBLIC_ARENA_WS_URL=wss://dragonballfr.com/arena-ws
```
*(En local : `BETTER_AUTH_URL=http://localhost:3000` et `NEXT_PUBLIC_ARENA_WS_URL=ws://localhost:3005`)*

### Serveur WebSocket Temps Réel (`realtime-server/.env`)
```env
PORT=3005
ARENA_WS_SECRET=<meme-secret-que-apps-site>
ALLOWED_ORIGIN=https://dragonballfr.com
SITE_URL=https://dragonballfr.com
```
*(En local : `ALLOWED_ORIGIN=http://localhost:3000` et `SITE_URL=http://localhost:3000`)*

---

## 3. Base de Données & Migrations

La table `DragonCrystalProfile` est définie dans `packages/db/src/schema.ts` et sa migration SQL se trouve dans :
- `apps/site/src/db/migrations/0052_dragon_crystal_arena.sql`

Pour appliquer les migrations PostgreSQL :
```sh
bun run --filter @aphrody/shenron-db audit:migrations
```
*(En production, l'application des migrations passe par le runbook `aphrody-infra` / `psql -f apps/site/src/db/migrations/0052_dragon_crystal_arena.sql`.)*

---

## 4. Lancement en Local

Dans deux terminaux distincts depuis `C:\shenron` :

1. **Site Next.js** :
   ```sh
   bun --filter @aphrody/shenron-site dev
   ```
2. **Serveur WebSocket Temps Réel (Map en ligne & PvP)** :
   ```sh
   bun --cwd realtime-server dev
   ```

Ouvre ensuite `http://localhost:3000/games/dragon-pixel/arena`.

---

## 5. Déploiement en Production

1. **Site** : déployé via le pipeline standard `scripts/deploy/release.sh` (Next.js standalone).
2. **Serveur Temps Réel (`/realtime-server`)** :
   - Peut tourner en service `systemd` / Docker / Fly.io / Railway / Render avec `bun run realtime-server/src/server.ts`.
   - Sous NGINX, proxifier `/arena-ws` vers `http://127.0.0.1:3005` avec `Upgrade` / `Connection: upgrade` pour WebSocket.

---

## 6. Ajouter des Spritesheets Dragon Ball Gratuits

Consulte [`SPRITES_README.md`](apps/site/src/app/games/dragon-pixel/arena/SPRITES_README.md) pour déposer tes planches PNG dans `apps/site/public/assets/dragon-crystal/sprites/` et configurer le découpage et la couleur de transparence (`chromaKey`) dans `apps/site/src/app/games/dragon-pixel/arena/characters.json`.
