# PR #436 evidence — sea_blue (Xanh Biển) product colour

Branch: `feat/product-sea-blue-colour` · non-UI (no screen/behavior change).

## Changed files

- `drizzle/0066_product_sea_blue.sql` — CHECK adds `'sea_blue'`, table rebuild + reindex
- `src/modules/catalog/schema.ts`, `src/modules/catalog/model/product.ts`
- `src/labels/labels.ts`, `src/modules/catalog/model/product.test.ts`
- `docs/business/catalog.md`, `docs/business/glossary.md` (8→9 colours)

## Measured local verification (2026-12-10, worktree `baobivanphat-v3-phase4-dryrun`)

Targeted unit (vitest):

```text
Test Files  2 passed (2)
     Tests  70 passed (70)
```

- `src/modules/catalog/model/product.test.ts` — 62 passed (colour refusal test updated eight→nine)
- `tests/unit/d1-migrate-production.test.ts` — 8 passed (NEWEST fixture extended with `0066_product_sea_blue.sql`)

Commands:

```text
pnpm vitest run tests/unit/d1-migrate-production.test.ts src/modules/catalog/model/product.test.ts
node scripts/gen-labels.mjs --check
```

`gen-labels --check`: pass.
One-off import script (`scripts/phase4-vanphat-import.mjs`) stays untracked outside the PR.
