# ADR 0012 : Entrée Cloudflare, bord Rust, services Bun, sans nginx ni Docker

- **Statut** : Proposé (étape 1 en cours : bord Rust en double, nginx intact)
- **Date** : 2026-11-23
- **Décideurs** : aphrody-dev
- **Remplace en partie** : ADR 0009 (Cloudflare, R2 et tunnels n'y sont plus retirés)

## Contexte

La production tourne aujourd'hui avec un conteneur `shenron-gateway` (nginx), les conteneurs `shenron-site` (Next.js) et `shenron-tv`, des unités systemd écrites à la main, et un tunnel Cloudflare (`https://127.0.0.1:443`). Le CDN `cdn.dragonballfr.com` passe par le Worker `ay-edge`, qui appelle `shenron-cdn` par liaison de service.

L'ADR 0009 retirait Cloudflare au profit de Garage et de WireGuard. Le propriétaire a depuis demandé d'utiliser Cloudflare (Workers, R2, tunnel, DNS) pour unifier les déploiements. Les deux textes se contredisent : cet ADR tranche.

## Décision

| Couche                       | Choix                                                                                       | Remplace                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------- |
| DNS, TLS public, CDN, objets | Cloudflare (DNS, Workers `ay-edge` et `shenron-cdn`, R2)                                    | Garage pour le CDN                        |
| Entrée vers l'origine        | `cloudflared` (Go, binaire tiers, utilisé tel quel)                                         | rien                                      |
| Proxy d'origine              | `shenron-edge` (Rust, Pingora, un fichier TOML, rechargement par SIGHUP)                    | nginx dans Docker                         |
| Applications                 | Bun (`apps/server`, `apps/bot`), binaire compilé                                            | conteneurs `shenron-site` et `shenron-tv` |
| Médias, yt-dlp               | Python (`services/python-media`), sans équivalent Bun, Rust ou Go                           | rien                                      |
| Déploiement                  | `shenron-deployd` (Rust, manifeste signé, bascule atomique, retour arrière)                 | scp, ssh, `git pull`                      |
| Supervision                  | systemd reste PID 1 (cgroups, redémarrage, limites) ; les unités sont livrées par `deployd` | unités posées à la main                   |

Go : aucun composant à écrire pour l'instant. `cloudflared` est un binaire Go consommé tel quel. Introduire Go sans besoin ajouterait une quatrième chaîne de build.

Systemd n'est pas remplacé : un superviseur maison perdrait les cgroups, les limites mémoire et l'activation par socket, que `deployd` utilise déjà par D-Bus.

## Écarts connus de `shenron-edge` face à nginx

Mesurés sur la configuration réelle de `prd` (`default.conf`, `wiki.conf`, `tv.conf`, `cdn-dragonballfr-ssl.conf`) :

1. Pas de service de fichiers statiques (`alias`, `try_files`) : `/assets/`, `/wasm/` et `/wiki/media/` sont servis depuis le disque par nginx.
2. Pas de réécriture de chemin : `location /api/bot/ { proxy_pass http://upstream_bot/; }` retire le préfixe.
3. `redirect_to` répond toujours 301 vers `<hôte><uri>` : `mcp.` répond 308 vers `https://dragonballfr.com/mcp`.

Ces trois manques bloquent le remplacement. Ils sont à écrire dans `wiki/crates/shenron-edge` avant toute bascule.

## Étapes

1. Bord Rust en double sur `127.0.0.1:18443`, nginx intact, comparaison des réponses (état, type, empreinte du corps) : `deploy/edge/prd.toml`.
2. Combler les trois écarts ci-dessus, avec tests.
3. Servir `/assets/` et `/wasm/` depuis Bun ou R2 plutôt que depuis le disque.
4. Basculer le tunnel Cloudflare vers `shenron-edge` (changement réversible de l'origine du tunnel), garder nginx 7 jours.
5. Retirer les conteneurs `shenron-site`, `shenron-tv` après remplacement par des binaires Bun.

## Critères d'arrêt et retour arrière

- Toute différence d'état HTTP sur un chemin de la liste de comparaison arrête l'étape.
- Retour arrière de l'étape 4 : remettre l'origine du tunnel sur `https://127.0.0.1:443` (nginx).
- Aucune étape ne supprime un conteneur avant que son remplaçant serve du trafic réel pendant 7 jours.
