# Drawer + production-board polish — proof summary

Branch `feat/ui-drawer-production-polish` from `main` @ `eca417e9`, head
`842b4b52`. Single visual-polish refactor, no behavior change:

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
  stay accurate.

## Static (local, measured — raw log outside the repo)

- `pnpm check:fast` → exit `0` (TOTAL 11445 ms; typecheck, lint, build pass).

## Runtime verification (local dev server, measured 2026-12-05)

- `node scripts/control-v3.mjs doctor` → `usable: true`.
- `control-v3 console` (accountant): `/sales`, `/production`,
  `/quotations` → exit `0` each, 0 console errors, 0 page errors.
- `control-v3 snapshot` 1920x1080 after-shots on this branch: production
  board, sales order drawer (Ds Cosmetic, "Còn phải thu"), quotation queue
  and pricing cockpit ("Đã có trục"/"Chưa có trục" cylinder options).

## Screenshots (1920x1080, fresh — before on base, after on this branch)

Under `/home/huy/dev/artifacts/baobivanphat-v3/drawer-production-polish/`:

- `before-production-1920x1080.png` vs `after-production-1920x1080.png`
  (neon bars vs calm dot + split pause/priority accents).
- `before-sales-drawer-1920x1080.png` vs `after-sales-drawer-1920x1080.png`
  (stretched order summary, aligned "Đổi tệp" column).
- `before-quotations-pricing-1920x1080.png` vs
  `after-quotations-pricing-1920x1080.png` (scoped pricing table geometry).
- `after-quotations-queue-1920x1080.png`, `after-sales-table-1920x1080.png`.

## CI (authoritative, same repo)

- Run `47543887615` on head `842b4b52`: `scope`, `check`, `browser` 3/3
  shards and `browser_gate` all SUCCESS (incl. `production-board`,
  `sales`, `offline-graceful` specs); only `evidence` failed, on the PR body
  format (this SUMMARY + body fix is the fix).
