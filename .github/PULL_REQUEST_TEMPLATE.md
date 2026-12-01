## Résumé

- Changements effectués :
- Issue liée (`Closes #<n>`) :

## Contrôles NHITL obligatoires

- [ ] `bun check` (0 erreur TypeScript)
- [ ] `bun test apps/site/tests/anti-slop-contract.test.ts` (0 slop, 0 buzzword technique en UI publique)
- [ ] `bun scripts/ops/generate-roadmap.ts --check` (`docs/roadmap.mdx` synchronisée avec le code réel)
- [ ] `gitleaks detect --no-git --redact` (0 fuite)
- [ ] `hurl --test infra/hurl/shenron-health.hurl` (Cloudflare + R2 + `n3` verts)
