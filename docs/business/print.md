# Print specification (paper documents)

Owns the printable paper documents wired into `baobivanphat-v3` drawers: which
templates exist, what data each one renders, and where every printed number
and sentence comes from.

## 1. Template inventory (ported from v1 `baobivanphat`)

All seven sheets below are ported verbatim in wording and layout from the v1
print system and bound to v3 views. The print shell (letterhead, watermark,
goods table, signatures, isolated-iframe `@page` rules) lives in
`src/modules/platform/views/print/`; sales sheets in
`src/modules/sales/views/order-print.tsx`; the purchase sheet in
`src/modules/purchase/views/purchase-print.tsx`.

| Sheet | v3 home | Money source |
| :--- | :--- | :--- |
| Báo giá | Xin giá view drawer (priced/converted only) | Quotation rows (`lineGoodsFromMicros(quantityMicros, unit_price)`) + `toolAmount`, fixed 8% VAT |
| Đơn đặt hàng | Đơn hàng view drawer (`Mẫu in` picker) | Server `orderTotal`; rows = booked lines (`lineGoodsFromMicros`) + tool rows, VAT derived |
| Hợp đồng mua bán | Đơn hàng view drawer (`Mẫu in` picker) | Same booked totals as Đơn đặt hàng |
| Lệnh sản xuất | Đơn hàng view drawer (`Mẫu in` picker) | Booked goods table incl. tool rows; workshop checkbox steps |
| Thông báo thanh toán | Đơn hàng view drawer (`Mẫu in` picker) | Server `settlementTotal`; rows = domain `lineAmount` (settled) + tool rows, VAT derived; `orderPaid` / `orderReceivable` |
| Phiếu xuất kho (A5 landscape) | Đơn hàng view drawer (`Mẫu in` picker) | `ledger.settled` quantities; no money |
| Biên bản đối soát công nợ (per order) | Đơn hàng view drawer (`Mẫu in` picker) | Server `settlementTotal`; rows = domain `lineAmount` (settled) + tool rows, VAT derived; `orderPaid` / `orderReceivable` |
| Đơn mua hàng | Purchase view drawer (print icon) | Stored `subtotal` / `vat` / `amount` |

No sheet recomputes money from displayed floats: booked and settled sheets
take the grand from the server-owned view field (`orderTotal` /
`settlementTotal`) and derive VAT as `grand − subtotal`, where the subtotal is
the exact sum of the printed rows (per-line micros amounts and tool rows).
Quotation sheets compute from the same micros arithmetic as the domain
(`lineGoodsFromMicros`); the cylinder fee prints as its own
"Trục in ống đồng N màu" row (v1 parity) so rows always sum to the subtotal.
Covered by `src/modules/sales/views/order-print.test.tsx` and
`tests/e2e/print-sheets.spec.ts`.

## 2. Business-rule reconciliation

`docs/business/` defines the VAT rate, the payment gates and the debt model;
the paper wording itself comes from v1 owner-approved copy.

- VAT is the fixed statutory 8% ([money.md §1.1](money.md),
  [supply.md §1.1](supply.md), `vatRate: 8` on every order view). The printed
  `VAT 8%` label follows it; the rate is not an input on any sheet.
- Payment schedules follow [flow.md §1–§2](flow.md): custom groups
  (`laminated_pouch`, `laminated_roll`) print the 50% + 100% trục schedule,
  bulk groups (`tui_ngcs`, `single_film_pouch`) the 50/50 schedule.
- Debt blocks (`Đã thu` / `Còn phải thu`) read the receivable model in
  [money.md §1.5](money.md) and [flow.md §2.4](flow.md); a partner-level debt
  statement across many orders does not exist yet (see §4).

## 3. Fields v1 prints that v3 does not carry (Sếp to verify)

These values are owner-approved v1 copy, NOT rules in `docs/business/`.
The port omits what v3 cannot supply and never invents it.

- Company block: `CÔNG TY TNHH SẢN XUẤT THƯƠNG MẠI BAO BÌ VẠN PHÁT`,
  MST `0314587660`, hotline `0941.201.949`, `baobivanphat.com`,
  factory `336 Đoàn Nguyễn Tuấn, Xã Hưng Long, TP. Hồ Chí Minh`,
  representative `DOÃN THỊ TƯỜNG LAM – Giám Đốc`.
- Bank: Sacombank `060158384267`, CN Bình Chánh, owner as above.
- Customer tax code, phone and delivery address: Đơn đặt hàng and Hợp đồng
  mua bán print them from the order view (`customer.taxCode` /
  `contactPhone` / `shippingAddress`, carried from the catalog partner, "—"
  when empty), matching v1. The Báo giá sheet prints the customer name only,
  matching v1 (its template has no tax/phone/address block).
- Warehouse line on Phiếu xuất kho (`Kho Bình Chánh — 336 …`) is v1 copy.

## 4. Known gaps (not ported, no v3 data or no matching module yet)

- Partner-level Biên bản đối soát công nợ (one statement across all open
  orders of a customer, as in `appvanphat`'s template): v3 has per-order
  settlement only.
- Phiếu thu / Phiếu chi (`PT` / `PC` per Thông tư 99/2025/TT-BTC): v3 money
  vouchers have no paper form yet.
- Production work-order (`SX`) level sheets and delivery-note (`PX`) level
  slips: v1 station sheets are order-level; v3 `SX`/`PX` documents have no
  paper form yet.
- Design appendix rides on `design-file-*` keys and legacy `design/` paths
  only; other image keys print no appendix page.

## 5. One-click PDF download (no print dialog)

Every sheet in §1 also downloads as a one-click vector `.pdf` file from the
same drawer through the Tải PDF button (the Print action stays for the
browser print dialog; the silk-shop slip keeps its direct `window.print`).
The file name is the document code plus an ASCII slug:
`BG-<…>-bao-gia.pdf`, `DH-<…>-don-dat-hang.pdf`,
`DH-<…>-hop-dong-mua-ban.pdf`, `DH-<…>-lenh-san-xuat.pdf`,
`DH-<…>-thong-bao-thanh-toan.pdf`, `DH-<…>-phieu-xuat-kho.pdf`,
`DH-<…>-bien-ban-doi-soat-cong-no.pdf`, `PO-<…>-don-mua-hang.pdf`.

The PDF is generated entirely in the browser: `pdf-lib` draws vector text
and tables with the embedded Be Vietnam Pro TTF (the same family as the app
`woff2`, full Vietnamese diacritics), the logo rasterizes from the SVG mark,
and the design appendix embeds when its PNG/JPG resolves. The engine and the
fonts lazy-load on the first click only, so the entry bundle is unchanged;
there is no Worker CPU cost and no paid service, and the file works offline
and shares over Zalo like any PDF. Content mirrors the paper sheets: same
wording, same letterhead, same server-anchored micros totals (rows sum to the
subtotal, VAT derived, amount in words). Covered by
`src/modules/sales/views/sales-pdf-model.test.ts`,
`src/modules/purchase/views/purchase-pdf-model.test.ts`,
`src/modules/platform/views/print/pdf-export.test.ts` and
`tests/e2e/pdf-download.spec.ts`.
