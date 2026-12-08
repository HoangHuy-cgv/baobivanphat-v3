# Proof: ship `feat/ui-quotation-polish` + verify skill/CLI sync

Branch `feat/ui-quotation-polish-ship` merges `origin/feat/ui-quotation-polish`
(16 commits, `cdb464b..a65f71b`) with `origin/main` (`1e109d0`, incl. PR #399).
Merge was clean (no conflicts). Only the verify-skill feature map changed;
`scripts/control-v3.mjs` needed no code change (generic driver; `maintain` and
`labels` discover the sidebar, `measure` interactions unchanged).

## Verify-skill updates (6 files, all for the 16 commits)

- `features/inventory.md` — `/delivery` is now its own `Giao hàng` screen:
  new `open /delivery` + tab-switch drives (`delivery-tab-notes`,
  `delivery-page`); empty board asserted explicitly (`Chờ giao` /
  `Phiếu giao` + `Chưa có dữ liệu`); readiness copy corrected to
  `Sẵn sàng giao` / `Chặn giao · …` (proved by `tests/e2e/delivery.spec.ts`);
  export bullet scoped to `/inventory` + `/delivery` per-tab CSV.
- `features/sales.md` — `sales-print` rewritten: direct-print icon
  (`drawer-print-preview`) + footer `sales-print-contract` /
  `sales-print-payment-request` buttons, no more `Mẫu in` picker
  (contract: non-cancelled; payment request: `sale` + receivable > 0).
- `features/money.md` — `cash-invoice-note` empty state corrected to
  borderless `Nhập hóa đơn` (was `Chưa xuất` / `Chưa có`).
- `features/purchase.md` — `po-silk-job` notes no supplier selection
  (always Cơ sở in Thanh Tùng); `po-invoice-note` notes the `Hóa đơn` row
  (`po-invoiced-row`, empty `Nhập hóa đơn`).
- `features/blowing.md` — `blowing-film-sale` notes the invoice flag/number
  (`film-sale-invoice-*`, `film-sale-drawer-invoice-*`,
  `toggle-film-sale-invoiced`); new read-only editor-open drive. The features
  gate rejects endpoint strings in the map, so no `/api/*` path is named.
- `features/README.md` — inventory row covers `/inventory` + `/delivery`
  (Kho + Giao hàng); labels run refreshed (exit `0`, 11 routes incl. `/delivery`).

## Live CLI verification (dev instance, head `22f944f` merge + skill edits)

- `doctor` exit `0`, `usable: true` (after `pnpm db:migrate`, 63 applied).
- `maintain` exit `0` — 13 routes incl. `/delivery` → `Giao hàng`, 0 page errors.
- `labels` exit `0` — 11 routes, 0 mismatched, 0 page errors.
- `snapshot`/`open` exit `0`: `/delivery` open + tab switch (after PNG shows
  empty Phiếu giao tab); `/sales` stored-order drawer shows `Xuất hợp đồng`;
  `/quotations` create drawer opens post-cockpit-change; `/blowing-documents`
  invoice editor opens on posted `BM-2612-001` (stored sale stays uninvoiced).
- `console` + `network-log` exit `0` on `/sales`, `/delivery`, `/money`,
  `/purchase`, `/quotations`, `/production`, `/blowing`, `/blowing-documents`.
- `session` exit `0` (director + accountant phones).
- `measure --interactions production-board --repetitions 20` exit `0`:
  p50 579 ms, p75 663 ms, max 754 ms, band poor,
  0 over-one-second-without-progress. Full two-interaction `measure` is
  blocked on this database (`setupMeasureOrders` answers
  409 `duplicate_stock_product` after the fixture's stock product; needs a
  reseeded disposable DB — prior exit-`0` sales-confirm numbers from
  2026-12-04 stand).
- Targeted E2E (local, disposable `state-e2e`): money `@Y10` invoice
  click-to-edit (`Nhập hóa đơn`) pass 12.6 s; delivery `@D1` full
  draft/photo/confirm/refusal on `/delivery` pass 11.6 s.
- `pnpm check` exit `0` — all 10 gates pass (features gate caught one
  endpoint string mid-work and passes after its removal).

Raw JSON/PNG/log outputs live outside the repo under
`/home/huy/dev/artifacts/baobivanphat-v3/ship-quotation-polish-verify-cli/`
(`doctor.json`, `maintain.json`, `labels.json`, per-screen `console` /
`network` JSON, `measure-prod.json`, `e2e-*.log`, `pnpm-check.log`,
after-PNGs beside each `*.json`).
