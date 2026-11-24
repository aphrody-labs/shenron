# Monorepo unifié Rust & Bun (`shenron`)

L'espace de travail Rust (`Cargo.toml`, `Cargo.lock`, `.cargo/`, `crates/*`) et l'espace de travail Bun/TypeScript (`apps/*`, `packages/*`, `data/`, `scripts/`, `deploy/`) sont fusionnés dans un seul monorepo unifié (`github.com/aphrody-labs/shenron`).

## Binaire unique auto-hébergeable (`shenron`)

La crate `crates/shenron-cli` produit un seul binaire natif `shenron` (`cargo build --release -p shenron-cli --features selfhost`, ou `just build-shenron`) qui embarque directement :

- `shenron serve [--listen 127.0.0.1:5013] [--public] [--edge-config <fichier>]` : serveur HTTP unifié (API Rust `shenron-api` + serveur MCP Streamable HTTP sur `/mcp` et `/.well-known/mcp.json` + proxy inverse Pingora optionnel en processus sous Linux) ;
- `shenron api [--listen 127.0.0.1:5013] [--operations]` : API HTTP Rust seule ;
- `shenron mcp [--http [ADDR]] [--public]` : serveur MCP (stdio ou Streamable HTTP) ;
- `shenron edge --config <fichier> [--check]` : proxy inverse Pingora TLS/ACME ;
- `shenron chat|models|conversations|memory|jev|dbfr|panels|manga|doctor|status|rag|train|ocr` : tous les outils CLI Shenron et Koharu.

Unité systemd unique de référence : `deploy/systemd/shenron.service`.

## Données canoniques

`data/` vit à la racine du monorepo. `.cargo/config.toml` exporte `SHENRON_DATA_DIR = "data"` (relatif à la racine) pour que toutes les crates embarquent et lisent directement les données canoniques sans dépôt frère.

## Consommation par les scripts Bun

`packages/config/src/wiki-artifacts.ts` résout par défaut la racine du monorepo unifié (`Cargo.toml` + `crates/` + `target/`), tout en conservant la surcharge optionnelle `SHENRON_WIKI_DIR` et `SHENRON_NATIVE_DIR`.

## Portes du dépôt

- Bun/TypeScript : `just ci` (`just drift`, `just typecheck`, `just bun-lint`, `just bun-test`, `just test-scripts`).
- Rust (exécuté sur `fr1` pour les compilations lourdes) : `just cargo-check`, `just cargo-test`, `just cargo-lint`, `just build-shenron`.
