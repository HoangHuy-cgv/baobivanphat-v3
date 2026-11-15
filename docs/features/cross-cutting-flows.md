# Cross-cutting flows

End-to-end user journeys that span multiple screens, roles, and modules. Read the individual screen recipes first for field-level details; use this guide when proving a handoff across screens.

## Sub-features

- `quotation-to-order-to-bom`: Sales requests pricing on `/quotations` (`Xin giá`) with `Chất liệu / Cấu trúc màng`; Workshop Manager (`QLSX`) or Director quotes price, MOQ, and cylinder/plate fee; Sales converts to catalog `Sản phẩm` + draft `Đơn hàng` (`Chờ cọc`). Converted custom products show the quoted `Chất liệu` strictly as read-only pre-BOM reference in `/catalog` -> `Sản phẩm` until Technician/Director/Accountant enters the real BOM (`product-bom`).
- `sales-draft-receipt-handoff`: Sales creates or holds a prepaid draft `Đơn hàng` (`Chờ cọc`) and may submit a draft `Phiếu thu` on `/sales` or `/money?status=draft`; Accountant or Director posts `Ghi sổ` (or enters payment directly via the 4 account chips on `/sales`), unlocking `Chốt đơn` (`Đã chốt`), after which `QLSX` / `Giám đốc` picks `Tuyến` for `Túi màng ghép`.
- `overpayment-and-advance-settlement`: Posted receipts from `/sales` or `/money` flow into `/money` (`Phải thu` expanded order rows, unallocated advance allocation, and Director-approved `Hoàn khách` refunds) so customer balances match across both screens.
- `role-scoped-hand-off`: `Kinh doanh` sees only own customers (`Đối tác`), own quotes (`Xin giá`), and own orders (`Đơn hàng`), while `QLSX` prices `Xin giá` and sets `Tuyến` on `Đơn hàng` without entering `Đơn hàng` create/edit.

## How to get to it (user POV)

1. Start signed in as `Kinh doanh` (`0901000004`) on `/quotations` to create `Xin giá`, switch to `QLSX` (`0901000006`) on `/quotations` to price it, then switch back to `Kinh doanh` to click `Chuyển thành đơn` -> `✓ Xác nhận chuyển đơn`.
2. From the newly converted draft on `/sales`, confirm `Đã thu` / `Còn phải thu` match the line + tooling totals. Switch to `Kế toán` (`0901000002`) on `/sales` to post Gate 1 payment and click `Chốt đơn`, then switch to `QLSX` to select `Tuyến`.
3. Open `/catalog` (`Sản phẩm`) as `Giám đốc` or `Kế toán` (`0901000002`) to verify the converted product initially shows quoted `Chất liệu` read-only and hides it once BOM rows are saved.
4. Open `/money` as `Kế toán` (`0901000002`) or `Giám đốc` (`0901000003`) to verify `Phải thu` and `Phiếu thu` reflect every payment and draft approval made from `/sales`.

## Driving it with Playwright & control-v3

- **Full multi-role handoffs in E2E:** Run `pnpm test:e2e tests/e2e/quotations.spec.ts tests/e2e/sales.spec.ts tests/e2e/money.spec.ts tests/e2e/product-bom.spec.ts tests/e2e/catalog-screen-access.spec.ts`.
- **Role checks:** Verify `Kinh doanh` (`0901000004`) cannot open `/catalog` tabs other than `Đối tác` and cannot approve `Phiếu thu` or edit `Xin giá` pricing; verify `QLSX` (`0901000006`) cannot open `Tạo đơn hàng` or `Sửa đơn`.
- **Runtime module stylesheets:** `tests/e2e/stylesheets.spec.ts` proves every published `src/modules/<module>/public.css` is loaded by the running app, not merely imported in source. It enumerates those files from disk, reads the `<style data-vite-dev-id>` tags Vite injects, and writes `.audit/evidence/runtime-stylesheets/<run>.json` plus `<run>.png` before it asserts; `node scripts/evidence-runtime-stylesheets.mjs` records the green baseline and both red legs.
- **Proof:** Capture `.audit/evidence/` screenshots at each role handoff (`Xin giá` converted -> `Đơn hàng` draft -> `Chốt đơn` -> `/money` `Phải thu` -> `/catalog` `Sản phẩm` pre-BOM vs with-BOM).

## Gotchas

- `Chuyển thành đơn` locks out orders below `MOQ`; always test a below-MOQ quantity refusal before submitting a quantity `>= MOQ`.
- Converted `Sản phẩm` records keep `Chất liệu` from `Xin giá` only as read-only context before BOM entry; never expect an editable `Chất liệu` field on the `Danh mục -> Sản phẩm` form.
- For `Túi màng ghép`, `Tuyến` stays hidden/unset during `Chờ cọc` (`draft`) and opens only after `Chốt đơn` passes Gate 1.
