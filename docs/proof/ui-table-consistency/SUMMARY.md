# UI table consistency — proof summary (`measured` unless labeled)

Branch `refactor/ui-table-consistency` from `main` @ `eca417e9`.
Scope (restated): UI + URL-state refactor — every list screen renders through
the shared `CatalogTable` + `useTablePage` + `Pagination` contract
(fit-pagination with `?page=` URL sync, 1-line row rhythm, unified
header/pill/number typography, `formatTableMoney`, simplified `/sales`
columns, distinct "Kho máy thổi" sidebar label). Business behavior —
rows, filters, loaders, permissions, testids — preserved (`measured`:
unchanged E2E selectors plus green CI browser shards below; the old "no
behavior change" wording was imprecise because URL state and number
formatting are user-visible).

Feature-map rows touched only where user-visible wording changed
(`inventory.md` label, `production.md` button text, `quotations.md`
viewport-fit pagination); `docs/tech/module-spec.md` records the one-table
contract. No `docs/business/` rule changes.

## Static + unit (local, `measured` — raw logs outside the repo)

- `pnpm check:fast` → exit `0` (comments, architecture, labels, refusal
  codes, features, binding types, `tsc --noEmit`, `eslint`, SSR/client
  `cf build`; TOTAL 12164 ms). Log:
  `/home/huy/dev/artifacts/baobivanphat-v3/ui-table-consistency/check-fast.log`
- `pnpm exec vitest run` on the 5 affected unit files
  (`fit-page.test.ts`, `table-page.test.ts`, `format.test.ts`,
  `purchase-url.test.ts`, `scrap-sale-panel.test.tsx`) → 5 files, 21 tests,
  all passed. Log: `.../ui-table-consistency/vitest.log`
- The historical `16 files / 124 tests` and `25/25 E2E` figures from the
  author's session have no saved local log in this branch's artifacts
  (`measured`: absent); the backed E2E figure is the CI 3-shard run below.

## Runtime verification (local dev server, `measured` 2026-12-05)

- `node scripts/control-v3.mjs doctor` → `usable: true`, schema 59 applied,
  0 pending. Saved output:
  `/home/huy/dev/artifacts/baobivanphat-v3/ui-table-consistency/doctor.json`
- `control-v3 console /sales` (accountant) → exit `0`, 0 console errors,
  0 page errors.
- `control-v3 snapshot` 1920x1080 after-shots on this branch: `/sales`
  (populated rows in the unified table), `/money` (17 rows, populated —
  `after-money-1920x1080.png`), `/quotations` + `/inventory` (empty states
  rendered inside the fitted table, `measured`).
- Coverage note (`inferred`, backed by CI): local snapshots cover
  sales/money/quotations/inventory; all other list routes
  (`/catalog`, `/purchase`, `/blowing`, `/blowing-documents`,
  `/blowing-inventory`) are covered by the CI 3-shard browser E2E, green on
  this PR's head.

## Screenshots (1920x1080, fresh — before on base, after on this branch)

Under `/home/huy/dev/artifacts/baobivanphat-v3/ui-table-consistency/`:

- `before-sales-1920x1080.png` vs `after-sales-1920x1080.png`
- `before-inventory-1920x1080.png` vs `after-inventory-1920x1080.png`
- `after-money-1920x1080.png` (populated secondary list screen)
- `after-quotations-1920x1080.png`

## State hygiene (`measured`)

- `.cloudflare/state` was never wiped or seeded in this pass: no
  wipe/seed/migrate command was run (session commands only: `check:fast`,
  `vitest run`, read-only `control-v3 doctor/open/snapshot/console`).
  Workerd touched sqlite mtimes under `.cloudflare/state/...` during those
  read-only drives (`measured` via `find -newermt`); the directory is
  gitignored and no state file is part of this PR (`measured`).

## CI (authoritative, same repo, `measured`)

- Latest `synchronize` run on this PR's head: all required checks green
  (`scope`, `check`, `browser` 3/3 shards, `browser_gate`, `evidence`).
  Run ID is recorded in the PR's checks tab; the `evidence` gate passes on
  this SUMMARY plus the template body section.
