# Proof — one-click PDF download for all 8 print sheets

Branch: `pdf-one-click-download` (off `main` @ `ead3456e`).

## What changed

Client-side vector PDF export for all 8 approved sheets. The Tải PDF
button in each drawer downloads `<code>-<slug>.pdf` (Báo giá, Đơn đặt hàng,
Hợp đồng mua bán, Lệnh sản xuất, Thông báo thanh toán, Phiếu xuất kho A5
landscape, Biên bản đối soát công nợ, Đơn mua hàng). The existing Print
action and the silk-shop slip are untouched.

- `src/modules/platform/views/print/pdf-export.ts` — lazy `pdf-lib` +
  `@pdf-lib/fontkit` renderer with embedded Be Vietnam Pro TTF, SVG logo
  rasterization, design-appendix embed, ASCII filename helper.
- `src/modules/sales/views/sales-pdf-model.ts`,
  `src/modules/purchase/views/purchase-pdf-model.ts` — pure content models
  reusing the approved wording and server-anchored micros totals.
- `Drawer` gains `onDownloadPdf`; Sales/Quotation/Purchase drawers wire it.
- `public/fonts/be-vietnam-pro-{400,700}.ttf` (OFL, same family as the app
  woff2).
- Tests: 3 unit files (11 tests) + `tests/e2e/pdf-download.spec.ts`.
- Docs: `docs/business/print.md` §5, feature-map rows (`sales-print`,
  `quote-print`, `po-print`).

## Why this mechanism is optimal for v3

Zero Worker CPU (renders in the browser, Static Assets serve fonts free),
zero paid services, offline-capable files that share over Zalo, vector text
with full Vietnamese diacritics, and the entry bundle is unchanged
(pdf-lib 382 KB + fontkit 711 KB + pako 45 KB split into lazy chunks loaded
only on click; entry stays 210 KB raw / 65 KB gzip, under the 300 KB /
100 KB ceilings — measured from the production build output).

## Proof

- Full `node scripts/check.mjs`: 10/10 pass (comments, architecture,
  labels, refusals, features, binding types, typecheck, lint, build, unit
  tests incl. 11 new PDF tests).
- E2E `tests/e2e/pdf-download.spec.ts` (@P1): 1 passed — 8 real `download`
  events, every file starts with `%PDF-1.7`, 28–37 KB each, zero page or
  console errors.
- E2E `tests/e2e/print-sheets.spec.ts` (@P1): 1 passed — existing print
  flow unaffected.
- Rendered PNGs of the real PDFs in
  `/home/huy/dev/artifacts/baobivanphat-v3/pdf-png/`: `BG-2612-001-bao-gia-1.png`,
  `DH-2612-001-don-dat-hang-1.png`, `DH-2612-001-phieu-xuat-kho-1.png`,
  `PO-2612-001-don-mua-hang-1.png` — crisp Vietnamese diacritics, logo,
  A5 landscape slip, exact totals (9.000.000 + 720.000 = 9.720.000;
  33.000.000 + 2.640.000 = 35.640.000). Real PDFs beside them.
