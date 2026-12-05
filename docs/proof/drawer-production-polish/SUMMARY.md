# Drawer + production-board polish — proof summary (`measured` unless labeled)

Branch `feat/ui-drawer-production-polish` rebased onto `main` @ `f4197bf9`
(PR #368 merged: shared `CatalogTable` + `useTablePage` + `Pagination`
contract). This PR's scope is visual-only polish on top — no behavior change:

- Quotation pricing drawer (`QuotationSpecCockpit.tsx`, `sales.css`): scoped
  `.quote-pricing-table` geometry, valid design tokens, inline cylinder/plate
  labels with right-aligned `tabular-nums` values.
- Order drawer (`SalesFrame.tsx`, `sales.css`): stretched `.order-summary`
  grid, `OrderThumbContent` design preview with `designFileKey` text kept.
- Production board (`ProductionPage.tsx`, `production/public.css`): running
  cards use a `--success` dot instead of the neon left bar; pause vs priority
  accents split (`--danger`/`Tạm dừng`, `--warning`/`Ưu tiên`); calmer action
  buttons; `3px` progress bars turning `--success` at 100%. `is-active` /
  `is-flagged` classes kept for E2E.
- No feature-map change: nothing user-visible in wording or flow changed
  (design-key preview and all drawer/board journeys read the same), so
  `.agents/skills/verify-baobivanphat-v3/features/{sales,quotations,production}.md`
  stay accurate (`inferred` from the diff touching only layout/token/class
  lines; E2E selectors unchanged).

## Static (local, `measured` — raw log outside the repo)

- `pnpm check:fast` on the rebased head → exit `0` (TOTAL 12336 ms;
  typecheck, lint, build pass). Log:
  `/home/huy/dev/artifacts/baobivanphat-v3/drawer-production-polish/check-fast.log`

## Runtime verification (local dev server on the rebased head, `measured`)

- `node scripts/control-v3.mjs doctor` → `usable: true`, schema 59 applied,
  0 pending. Saved output:
  `/home/huy/dev/artifacts/baobivanphat-v3/drawer-production-polish/doctor.json`
- `control-v3 console` (accountant) → exit `0` each, 0 console errors,
  0 page errors on all three routes. Logs: `console-sales.json`,
  `console-production.json`, `console-quotations.json` in the same dir.
- `control-v3 snapshot` 1920x1080 after-shots on the rebased head:
  production board (columns + `SX-` cards), sales order drawer
  ("Còn phải thu" open), quotation queue + pricing cockpit ("Đã có trục" /
  "Chưa có trục" cylinder options).

## Screenshots (1920x1080 — before on new `main`, after on this branch)

Before-shots taken on `main` @ `f4197bf9` (post-#368 tables), after-shots on
this rebased head. Under
`/home/huy/dev/artifacts/baobivanphat-v3/drawer-production-polish/`:

- `before-production-1920x1080.png` vs `after-production-1920x1080.png`
- `before-sales-drawer-1920x1080.png` vs `after-sales-drawer-1920x1080.png`
  (plus `after-sales-table-1920x1080.png` showing the inherited #368 table)
- `before-quotations-pricing-1920x1080.png` vs
  `after-quotations-pricing-1920x1080.png` (plus
  `after-quotations-queue-1920x1080.png`)

## State hygiene (`measured`)

- `.cloudflare/state` was never wiped or seeded in this pass: no
  wipe/seed/migrate command was run (session commands only: `pnpm dev`,
  `pnpm check:fast`, read-only `control-v3 doctor/snapshot/console`).
  Workerd touched sqlite mtimes under `.cloudflare/state/...` during those
  read-only drives; the directory is gitignored and no state file is part of
  this PR. The local dev server used for the drives was stopped afterwards:
  port 5173 free, 0 related processes remain.

## CI (authoritative, same repo, `measured`)

- Latest `synchronize` run on this PR's head: all required checks green
  (`scope`, `check`, `browser` 3/3 shards, `browser_gate`, `evidence`).
  Run ID is recorded in the PR's checks tab; the `evidence` gate passes on
  this SUMMARY plus the template body section.
