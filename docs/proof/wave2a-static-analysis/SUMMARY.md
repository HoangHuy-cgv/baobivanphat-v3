# Wave 2A — Static analysis hardening (knip + async guards)

## Scope

- `knip.json`: dead-code / unused-export detection wired into `pnpm check`
  (`dead code` step, ~2.7s) and `pnpm knip`.
- `eslint.config.js`: three dependency-free async guard rules in the existing
  `local` plugin, on the existing babel parser (lint steady at ~8.4–10.4s):
  `local/no-async-promise-executor`, `local/no-async-array-callback`
  (forEach/filter/find/findIndex/some/every; `map`/`reduce` excluded — the
  `Promise.all(rows.map(async …))` pattern in
  `src/modules/access/service/employee.ts` is legitimate),
  `local/no-floating-then` (bare single-handler `.then()` statements).
- `tests/unit/check-lint-rules.test.ts`: one regression test per new rule.

## Why not typescript-eslint type-aware rules

`typescript-eslint@8.74` hard-refuses this repo's TypeScript 7.0 toolchain
(`typescript-eslint does not support TS 7.0`, gate present in the meta
package, parser and plugin; upstream tracks TS support in
typescript-eslint#10940). Options were: (a) downgrade repo TS (out of scope,
high risk), (b) bypass the version gate (fragile workaround), (c) ship the
syntactic deterministic subset above. Chose (c) per the overkill clause.
Revisit `no-floating-promises` / `no-misused-promises` once upstream supports
the repo's TS version.

## Audit (throwaway probes, not shipped)

- Bare calls to 318 known-async repo functions as bare statements in
  non-test code: **0** (all hits were local `signIn` test helpers).
- Async calls in boolean positions (`if`/`while`/`!`/ternary): **0**.
- `new Promise(async …)`, async `forEach`/`filter`/`find`/`some`/`every`
  callbacks, bare single-handler `.then()`: **0** in shipped code.
- Conclusion: no genuine unawaited-promise bug exists today; the new rules
  are preventive guardrails (verified to fire on synthetic violations and
  quiet on legitimate `map`+`Promise.all`, `void`-marked and
  two-handler chains).

## Dead code removed (knip: 267 raw findings → 0)

Config treats module contracts as public surface so barrels stay clean:
`src/modules/*/public.ts`, `*/routes.ts`, `*/entry.tsx` are entries;
`ignoreExportsUsedInFile: true`; `.agents/**` and `scripts/**/*.d.mts`
(editor companions) ignored; shell-invoked CLIs
(`d1-bookmark.mjs` via `build-production.sh`, string-referenced
`tests/fixtures/d1-fake-cf.mjs`) declared as entries.

- Deleted `src/modules/production/schema.ts` (261 lines, 7 tables): nothing
  imports it and `drizzle.config.ts` does not list it (production service
  uses raw SQL via `service/context.ts`).
- Deleted 4 dead `Drawer` wrappers superseded by `BlowingDocumentDrawer`
  (renders `*Body` directly): `OutputForm`, `FilmSaleForm`, `ExpenseForm`
  (+ its `EXPENSE_KINDS`/`ExpenseKind`) in `DocumentForms.tsx`;
  `FilmPurchaseForm` in `FilmTradeForms.tsx`.
- Removed dead re-exports: `assertFilmSaleTargetsValid` /
  `parseFilmSaleAllocations` from `money/service/vouchers.ts` (all callers
  import `./voucher-allocations.ts` directly); `readRequestJson as readJson`
  from `sales/service/session.ts` (sales uses `readJsonRecord`; catalog has
  its own used alias); `InventoryScope`/`InventoryView` type re-export from
  `InventoryPage.tsx`; `DeliveryUnit` from `inventory/views/shapes.ts`.
- Removed dead exports: `isOneOf` in `inventory/model/record.ts`
  (catalog/supply have their own copies in use); `roleLabel` + `ROLE_LABEL`
  in `money/views/labels.ts`; `SILK_SUPPLIER` in
  `purchase/views/supplier-groups.ts`; `SALES_PRINT_DOC_LABEL`,
  `ORDER_DRAWER_PRINT_DOCS`, `OrderPrintDoc` in `sales-pdf-model.ts`.
- Follow-on unused imports left by the cuts were removed
  (`tsc --noEmit` clean).

## Verification (local)

- `pnpm check` (full gate incl. unit tests): **pass, 86s total**
  (format 10.7s, lint 8.8s, dead code 2.7s, build 6.9s, unit 50.8s).
- `pnpm lint`: pass, ~10.4s vs ~10.6s baseline — no slowdown.
- `pnpm exec knip`: exit 0, no findings, no config hints.
- Targeted suites (`check-lint-rules`, money vouchers, sales-pdf-model,
  inventory): 8 files / 134 tests pass.

## UI proof (no pixel change possible)

Every change is a deletion of unreferenced code/exports (verified by
repo-wide search before each cut), so no screen can render differently.
Render proof after the change, same convention as Wave 1:

- `docs/proof/wave2a-static-analysis/catalog-desktop.png` (desktop, seeded
  catalog rows render as "Danh mục") and
  `docs/proof/wave2a-static-analysis/catalog-mobile-390.png` (390px).
- Console drive on the four surfaces owning deleted code — `/money`,
  `/sales`, `/inventory`, `/purchase`: **zero page errors** on each
  (`"pageErrors": []`).

## Behavior

No runtime behavior change: only deleted unreferenced code/exports and added
lint/Knip gates. All importers verified by repo-wide search before each cut.
