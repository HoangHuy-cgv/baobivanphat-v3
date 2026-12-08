# Purchasing (Mua hàng)

The buying hub: order-driven and stock purchase orders, goods receipt into stock, supplier returns with photo proof, and the silk-print shop flow. Proving specs: `tests/e2e/purchase.spec.ts`, `tests/e2e/purchase-drawer-money.spec.ts`, `tests/e2e/purchase-drawer-sync.spec.ts`, `tests/e2e/purchase-tui-ngcs-guard.spec.ts`, `tests/e2e/purchase-validation.spec.ts` (drawer guards; its third case asserts the `/production` drawer guard).

## Sub-features

- `po-order` buy against confirmed sales lines, with the material need suggested from the bill of materials ([supply.md §1.1](../../../docs/business/supply.md)). The create drawer offers the film-supplier chip trio (`TRANG TÍN`, `KIẾN TÂM`, `TUỆ NHI`) and heads customer + coloured order type + route; the view drawer heads supplier + status with the customer · order type · route · PO creator meta, a view-only design thumbnail, the 5-row ledger, the note strip when non-empty, and collapsed linked documents ([supply.md §1.0](../../../docs/business/supply.md), `purchase-drawer-sync.spec.ts` order steps).
- `po-stock` replenish shared stock with the warehouse derived by the line ([supply.md §1.1](../../../docs/business/supply.md)). The create drawer offers the uniform warehouse-supplier chip grid with no unit chips and scopes the material dropdown to the picked supplier; the view drawer meta shows only the PO creator short name with the 5-row ledger and no design column (`purchase-drawer-sync.spec.ts` stock steps).
- `po-receipt` receive goods into stock with the actual received quantity and short-close ([supply.md §1.2](../../../docs/business/supply.md)).
- `po-return` send wrong goods back through a drawer with a reason and a small proof photo ([supply.md §1.2](../../../docs/business/supply.md)).
- `po-silk-job` run silk-screen print jobs to the outside shop (always Cơ sở in Thanh Tùng — the dispatch names no supplier and the drawer offers no supplier selection) with an A5 landscape dispatch slip (`IN-<code>-phieu-giao-hang-gia-cong.pdf`, quantities only / zero money via `Xuất / In PDF`), returns, and payable on good returns ([supply.md §3](../../../docs/business/supply.md), [print.md](../../../docs/business/print.md)). Proved by `tests/e2e/purchase.spec.ts`.
- `po-receipt-print` click `In phiếu nhập` on a posted receipt in the purchase view drawer to open the preview modal for the Phiếu nhập kho A5-landscape sheet populated from the posted actual received lines and quantities, `Tải PDF` (`<code>-phieu-nhap-kho.pdf`), and `In` via isolated iframe ([print.md](../../../docs/business/print.md)). Proved by `tests/e2e/print-sheets.spec.ts`.
- `po-csv-export` download every currently filtered row of the order, silk, and stock queues as a UTF-8 BOM `.csv` with RFC 4180 escaping and formula-injection neutralization ([glossary.md §28](../../../docs/business/glossary.md), `action/export_csv`).
- `po-invoice-note` record an optional invoice number note (`Số hóa đơn`) alongside the `invoiced` flag on a purchase order or print job through the borderless inline control in the `Hóa đơn` row (`po-invoiced-row`, empty = `Nhập hóa đơn`): the trimmed note persists with the flag, un-marking clears the note, and the money payable board displays it ([glossary.md §10](../../../docs/business/glossary.md), `tests/e2e/purchase-invoice-autosave.spec.ts` proves blur-save, unchanged no-POST, and Escape-cancel).
- `po-print` click `Xuất / In PDF` (`Ctrl+P`) in the purchase view drawer to open the preview modal for the Đơn mua hàng sheet with the posted subtotal, VAT and total (film-supply orders append one appendix page per pictured product, stock-supply orders append none), `Tải PDF` (`<code>-don-mua-hang.pdf`), and `In` via isolated iframe ([print.md](../../../docs/business/print.md)). Proved by `tests/e2e/print-sheets.spec.ts` and `tests/e2e/pdf-download.spec.ts`.

## How to get to it (user POV)

- Sign in as accountant or director; open the Mua hàng sidebar entry; the purchase board appears with its three tabs (Mua theo đơn, Gia công in lụa, Mua vật tư kho).
- Open `/purchase` directly; the same board loads with the order-driven queue first.

## Driving it with control-v3

Preconditions:

- The app is served at `http://localhost:5173` and `control-v3 doctor` exits `0` with `usable` true.
- Drive as director (`0901000003`) for create and receipt journeys.

- Open the hub authorized: `node scripts/control-v3.mjs open /purchase --phone 0901000003 --expect-screen "Mua hàng" --expect-no-text "Không có quyền"` — exits `0`, lands on Mua hàng through the sidebar with a dev session (measured 2026-12-01).
- Switch to the stock tab: `node scripts/control-v3.mjs snapshot /purchase --phone 0901000003 --expect-screen "Mua hàng" --expect-no-text "Không có quyền" --click purchase-tab-stock --before --out .audit/evidence/purchase` — exits `0`; the before frame shows the order-driven queue, the after frame shows the Mua vật tư kho view (measured 2026-12-01).
- Create an order-driven PO from a confirmed sales need, then re-read the posted row (director role): precondition (setup, not proof) — seed a customer, a material supplier, a material, a stocked pouch product plus BOM, and a confirmed 500-unit sales order once through catalog setup (names fixed for reruns where the seed keeps catalog rows, e.g. `NCC PO Journey`). Then `node scripts/control-v3.mjs snapshot /purchase --phone 0901000003 --expect-screen "Mua hàng" --expect-no-text "Không có quyền" --click need-row-<salesOrderId> --click need-create-po-btn --click po-supplier-chip-<supplierId> --click po-create-submit-btn --expect-text "NCC PO Journey" --before --out .audit/evidence/purchase` — exits `0`; the before frame shows the need row, the after frame shows the new `PO-2612-*` row with supplier and `Đã đặt` (measured 2026-12-02, code `PO-2612-002`). Substitute the need queue's posted entry id for `<salesOrderId>` and the same supplier row's id for `<supplierId>`.
- Post a partial receipt and re-read the posted state: `node scripts/control-v3.mjs snapshot /purchase --phone 0901000003 --expect-screen "Mua hàng" --click po-row-<poId> --click po-receive-open-btn --fill receive-qty-input-<lineId>=400 --click receive-submit-btn --expect-text "Nhận một phần" --out .audit/evidence/purchase` — exits `0`; the drawer flips to `Nhận một phần` (measured 2026-12-02). The receive input testid carries the PO line id — read it back from the posted order. A full receive closes the PO and it leaves the board queue by design, so the journey receives 400 of 500 to keep the row re-readable.
- Reload and re-read the same row: `node scripts/control-v3.mjs open /purchase --phone 0901000003 --expect-screen "Mua hàng" --expect-no-text "Không có quyền" --expect-text "NCC PO Journey" --expect-text "Nhận một phần"` — exits `0` on a fresh load (measured 2026-12-02). The queue row carries supplier/amount/status but no PO code column — re-read the code and exact quantities on the fresh load: the order shows the partial-receipt status with line `quantity: 500` and `received: 400`. Then `snapshot /purchase --click po-row-<poId> --expect-text "Nhận một phần" --expect-text "400"` — exits `0`; the drawer re-reads the status and the received line (measured 2026-12-02). Use `control-v3 session` for the dev cookie (it goes stale across reseeds — mint fresh, delete the session files after).
- Check for page errors: `node scripts/control-v3.mjs console /purchase --phone 0901000003 --expect-screen "Mua hàng" --out .audit/evidence/purchase` — exits `0` with no console errors and no page errors (measured 2026-12-01).
- Check for failed requests: `node scripts/control-v3.mjs network-log /purchase --phone 0901000003 --out .audit/evidence/purchase` — exits `0` with no failed requests (measured 2026-12-01).
- Read the export button on the order queue: `node scripts/control-v3.mjs open /purchase --phone 0901000003 --expect-screen "Mua hàng" --expect-text "Xuất CSV" --expect-no-text "Không có quyền"` — exits `0`; each purchase tab keeps its Xuất CSV button in the page toolbar row beside the search, and `tests/e2e/toolbar-single-row.spec.ts` (`@CSV2`) holds every tab's row unwrapped at 1280px (measured 2026-12-06).
- **Proof.** Capture the receipt journey twice: the create and partial-receipt before/after pairs under `.audit/evidence/purchase/` plus the fresh-load re-read of the supplier, the `Nhận một phần` status, and the received line — each paired with its command and exit code.

## Gotchas

- Every live purchase line carries fixed VAT shown on the money drawer; the drawer echoes the board amounts.
- A missing supplier or an empty line list holds the drawer with its refusal; a short `tui_ngcs` order never appears in the Mua theo đơn queue.
- A return draft saves without its photo, but posting is refused until the photo is attached.
- Cancelling is refused while received quantity remains or posted allocations exist.
- A received PO leaves the board queue by design, so a reload-reread journey must stop at partial receipt.
- A dev session cookie goes stale across reseeds (`must_change_password` on catalog reads); mint a fresh `control-v3 session` when the hub lands on the home screen instead.
