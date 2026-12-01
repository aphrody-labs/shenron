# Migration Cloudflare — VPS unique `n3`

Mise en œuvre de l'[ADR 0013](../decisions/0013-cloudflare-integral-vps-unique.md) : `n1` (12 cœurs) et `n2`
(8 cœurs) sont vendus, `n3` (6 cœurs, OVH) devient l'hôte unique et ne porte plus que PostgreSQL,
le bot Discord et les données. Tout le reste passe sur Cloudflare.

## État d'avancement

| #   | Étape                                                             | État                  |
| --- | ----------------------------------------------------------------- | --------------------- |
| 1   | PostgreSQL 18 + `pgvector` installés sur `n3`                     | fait                  |
| 2   | Base `shenron_site` restaurée depuis `n2`                         | fait                  |
| 3   | TLS et `scram-sha-256` activés sur `n3`                           | fait                  |
| 4   | Tunnel `shenron-n3` publiant `db.dragonballfr.com`                | fait                  |
| 5   | Jeton de service Access + application Access                      | fait                  |
| 6   | Configuration Hyperdrive `shenron-n3-postgres`                    | fait                  |
| 7   | Lecture de la base par un Worker déployé                          | fait                  |
| 8   | Données `/var/lib/shenron` transférées sur `n3`                   | en cours              |
| 9   | Bot Discord déplacé sur `n3`                                      | fait                  |
| 10  | Backend Rust `shenron serve` déplacé sur `n3`                     | fait                  |
| 11  | `api` / `bot` / `mcp` / `admin` / `manga` / `dev` servis par `n3` | fait                  |
| 12  | Site `apps/site` déployé en Worker (vinext)                       | fait (non routé)      |
| 13  | Bascule du site public vers le Worker                             | **bloquée** (voir §8) |
| 14  | Arrêt de `n1` et `n2`                                             | à faire               |

`n1` n'est plus référencé que par `SHENRON_GAMES_CDN_URL=http://10.200.77.1:8800` et peut être
arrêté. `n2` ne porte plus que le rendu HTML du site ; tout le reste (base, bot, API, données,
CDN) a quitté la machine.

## 1. Base de données

PostgreSQL 18.7 et `pgvector` viennent des dépôts Arch de `n3`. Les extensions utilisées en
production sont `plpgsql`, `pgcrypto`, `uuid-ossp`, `vector`, `pg_trgm`, `unaccent`.

```sh
ssh n3 'sudo pacman -S --needed postgresql valkey pgvector'
ssh n3 'sudo -u postgres initdb --locale=C.UTF-8 --encoding=UTF8 -D /var/lib/postgres/data'
ssh n3 'sudo systemctl enable --now postgresql'
```

Le vidage est tiré de `n2` par le maillage puis restauré localement (jamais par le poste de
travail) :

```sh
ssh -n root@10.200.77.5 'set -a; . /etc/shenron/server.env; set +a; pg_dump -Fc -Z3 --no-owner --no-acl "$DATABASE_URL"' > /var/tmp/shenron_site.dump
sudo -u postgres pg_restore --no-owner --no-acl --exit-on-error -j 4 -d shenron_site /var/tmp/shenron_site.dump
```

Résultat mesuré : 674 Mio transférés, 2174 Mio restaurés, décomptes de lignes identiques à `n2`
(`aphrody_rag_documents` 317 443, `bot.action_logs` 311 162, `wiki_revisions` 130 443).

> `ssh` lit l'entrée standard : un script piloté par `ssh host 'bash -s' < script` voit son corps
> avalé par le premier `ssh` interne. Déposer le script sur l'hôte, ou utiliser `ssh -n` pour les
> appels internes — sauf pour `rsync -e`, dont le canal a besoin de l'entrée standard.

## 2. TLS sur l'origine

Hyperdrive refuse une origine en clair. Certificat auto-signé, `ssl = on`, écoute limitée à
`localhost`, `scram-sha-256` sur TCP : voir `infra/scripts/n3-pg-tls.sh`.

## 3. Tunnel, Access, Hyperdrive

```
Worker -> Hyperdrive -> Access (jeton de service) -> Tunnel -> 127.0.0.1:5432 (n3)
```

| Objet                                          | Identifiant                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------- |
| Tunnel `shenron-n3`                            | `aa58ae10-248c-479c-a5e7-cfcd914c00a5`                              |
| Entrée DNS                                     | `db.dragonballfr.com` CNAME `<tunnel>.cfargotunnel.com` (proxifiée) |
| Jeton de service `hyperdrive-shenron-n3`       | `6f185629402a9411ef4f4a8eec850ab7.access`                           |
| Application Access                             | `d6033c73-20b9-4151-9c05-7d4cd5c92da8`                              |
| Configuration Hyperdrive `shenron-n3-postgres` | `588492aed0e64580ae827b9e60a45b1b`                                  |

L'unité `infra/systemd/shenron-n3-tunnel.service` porte le connecteur. Le jeton de tunnel est lu
dans `/etc/cloudflared/shenron-n3.env` (mode `600`), jamais dans le dépôt.

La politique Access est `non_identity` et ne contient que ce jeton de service ; aucun fournisseur
d'identité n'est accepté et la session expire immédiatement.

## 4. Preuve du chemin complet

Un Worker jetable lié à Hyperdrive interroge la base restaurée :

```json
{
  "ok": true,
  "server": {
    "v": "PostgreSQL 18.7 on x86_64-pc-linux-gnu, compiled by gcc (GCC) 16.2.1 20260810, 64-bit",
    "db": "shenron_site"
  },
  "top_tables": [
    { "name": "shenron_compute.aphrody_rag_documents", "n_live_tup": "317443" },
    { "name": "bot.action_logs", "n_live_tup": "311162" }
  ]
}
```

Aucun port n'est ouvert sur l'adresse publique de `n3`.

## 5. Bot Discord

`n2` portait deux instances PostgreSQL : la production écoute sur `:5433`, pas sur `:5432`. Le
vidage et l'environnement viennent donc de `:5433` ; sur `n3` l'instance unique écoute sur `:5432`
et `infra/migration/n3-bot-env.sh` réécrit le port. Le bot ne vise plus un backend Rust local :
`SHENRON_API_URL` pointe sur `https://api.dragonballfr.com`, que les Workers serviront.

Un seul jeton de passerelle Discord peut être connecté à la fois : `shenron-bot` est arrêté et
désactivé sur `n2` **avant** d'être démarré sur `n3`.

```sh
ssh n2 'systemctl stop shenron-bot && systemctl disable shenron-bot'
ssh n3 'sudo systemctl enable --now shenron-bot'
```

Démarrage constaté sur `n3` :

```
✓ Shenron connected as Shenron (full TypeScript Gateway client) {"transport":"postgres","apiUrl":"https://api.dragonballfr.com"}
✓ Bot ready — Shenron on 2 guild(s)
[GUILD MIRROR] full sync done {"members":6444,"roles":230,"channels":176,"durationMs":2145}
```

## 6. Compatibilité du site avec Workers

`vinext check` sur `apps/site` : **93 % compatible**, 28 éléments pris en charge, 0 partiel,
2 écarts — tous deux dans `tests/next-config-routes.ts` (imports internes
`next/dist/shared/lib/router/utils/*`), donc hors du code applicatif servi.

Sont confirmés pris en charge : App Router (212 pages, 10 dispositions, 172 gestionnaires de
routes), `next-intl`, `better-auth`, `next-themes`, `@t3-oss/env-nextjs`, `tailwindcss`,
`next/image`, `next/og`, `src/proxy.ts`.

## 7. Backend Rust sur `n3`

Le binaire de version est copié depuis `n2` (`infra/migration/n3-api-install.sh`) : `n3` a 6 cœurs
et ne compile jamais de Rust. Le tunnel `shenron-n3` publie `api`, `bot`, `mcp`, `admin`, `manga`
et `dev` vers `http://127.0.0.1:3000`, et leurs entrées DNS sont des CNAME vers ce tunnel.

```
api.dragonballfr.com  {"ok":true,"service":"shenron-api","runtime":"rust","database":{"connected":true,"latencyMs":1}}
bot.dragonballfr.com  idem
mcp.dragonballfr.com  idem
```

### Base unique

Le bot écrit sur `n3` dès son déplacement, alors que le site de `n2` lisait encore la base locale
de `n2` (`:5433`) : deux bases vivantes en parallèle. `infra/migration/n3-pg-mesh.sh` ouvre le
cluster de `n3` à la seule adresse de maillage de `n2` (`10.200.77.5/32`, `scram-sha-256`,
interface publique toujours fermée) et `DATABASE_URL` de `n2` pointe désormais sur
`10.200.77.3:5432`. Il n'existe plus qu'une base.

> Fenêtre de divergence : entre le démarrage du bot sur `n3` et ce correctif, les écritures faites
> _depuis le site_ (favoris, likes, tierlists) sont allées dans la base de `n2`, qui n'est plus
> lue. Elles sont récupérables dans `/var/lib/postgres/data` de `n2` tant que la machine existe.

## 8. Ce qui bloque l'arrêt de `n2`

Le Worker `shenron-site` est déployé, lit la base de `n3` par Hyperdrive et sert correctement
l'accueil, `/games`, `/wiki/characters`, les routes `/api/*` et le sous-domaine `tv`. Une page au
moins (`/news`) échoue encore :

```
[vinext] Server render error: TypeError: e.startsWith is not a function
Error: The Workers runtime canceled this request because it detected that your Worker's code had hung
```

Le rendu lève l'erreur puis le flux React ne se termine jamais, ce que Workers annule au bout de
10 s (HTTP 500). La cause est une différence de typage entre `Bun.SQL` et `node-postgres` : une
colonne rendue en chaîne par l'un ne l'est pas par l'autre. Tant que cette parité n'est pas
réglée, les routes du site ne sont pas rebranchées sur le Worker et `n2` sert encore le HTML.

Les routes Workers sont le seul interrupteur : les créer bascule le site, les supprimer le
ramène sur `n2` en quelques secondes. Aucun enregistrement DNS de l'apex n'a été modifié.

### Banc d'essai sans toucher la production

Le proxy renvoie tout hôte non canonique vers l'apex, donc une page ne peut pas être testée sur
`*.workers.dev` avec la configuration de production. Reconstruire en pointant `NEXT_PUBLIC_SITE_URL`
sur l'hôte `workers.dev` donne un banc d'essai complet :

```sh
sed 's|^NEXT_PUBLIC_SITE_URL=.*|NEXT_PUBLIC_SITE_URL=https://shenron-site.aphrody-labs.workers.dev|' \
  production.env > staging.env
NEXT_OUTPUT=default bun --env-file=staging.env vinext-cloudflare deploy
```
