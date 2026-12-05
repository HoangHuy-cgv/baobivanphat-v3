# UI table consistency — proof summary

Branch `refactor/ui-table-consistency` from `main` @ `eca417e9`, head `4a474a4a`.
Single refactor job: every list screen renders through the shared
`CatalogTable` + `useTablePage` + `Pagination` contract (fit-pagination with
`?page=` URL sync, 1-line row rhythm, unified header/pill/number typography).
Feature-map rows touched only where user-visible wording changed
(`inventory.md` "Kho máy thổi" label, `production.md` "Tạo lệnh" button,
`quotations.md` viewport-fit pagination); `docs/tech/module-spec.md` records
the one-table contract. No `docs/business/` rule changes, no behavior change.

## Static + unit (local, measured — raw logs outside the repo)

- `pnpm check:fast` → exit `0` (comments, architecture, labels, refusal codes,
  features, binding types, `tsc --noEmit`, `eslint`, SSR/client `cf build`;
  TOTAL 12164 ms).
- `pnpm exec vitest run` on the 5 affected unit files
  (`fit-page.test.ts`, `table-page.test.ts`, `format.test.ts`,
  `purchase-url.test.ts`, `scrap-sale-panel.test.tsx`) → 5 files, 21 tests,
  all passed.

## Runtime verification (local dev server, measured 2026-12-05)

- `node scripts/control-v3.mjs doctor` → `usable: true` (schema 59 applied,
  0 pending).
- `control-v3 console /sales` (accountant) → exit `0`, 0 console errors,
  0 page errors.
- `control-v3 snapshot` 1920x1080 after-shots on this branch: `/sales`
  (rows render in the unified table), `/quotations` (empty state
  "Chưa có dữ liệu" in the fitted table), `/inventory` (empty state in the
  fitted table).

## Screenshots (1920x1080, fresh — before on base, after on this branch)

Under `/home/huy/dev/artifacts/baobivanphat-v3/ui-table-consistency/`:

- `before-sales-1920x1080.png` vs `after-sales-1920x1080.png` (base table vs
  unified 1-line table with synced pagination).
- `before-inventory-1920x1080.png` vs `after-inventory-1920x1080.png`.
- `after-quotations-1920x1080.png` (queue fits viewport with pagination).

## CI (authoritative, same repo)

- Run `47539647467` on head `4a474a4a`: `scope`, `check`, `browser` 3/3
  shards and `browser_gate` all SUCCESS; only `evidence` failed, on the PR
  body format (this SUMMARY + body fix is the fix).
