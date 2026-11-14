# Cross-cutting flows

End-to-end journeys that hand work from one screen to another and from one role to the next. Each screen's own recipe owns the field-level detail; use this page when the thing being proven is the handoff. It owns no route of its own: every route named here appears as a row of the [feature map](./README.md).

## Sub-features

- `quote-to-order-to-bom` carries one specification from `Xin giá` (`Kinh doanh` raises it, `Quản lý xưởng` or `Giám đốc` prices it) into a catalog product and a draft `Đơn hàng`, and leaves the product's material recipe to be entered on `Danh mục` → `Sản phẩm` afterwards.
- `deposit-then-confirm` carries a draft order through its deposit: `Kinh doanh` raises the draft and may draft a receipt, `Kế toán` or `Giám đốc` posts it, `Chốt đơn` then passes, and a laminated pouch takes its `Tuyến` from `Quản lý xưởng` or `Giám đốc`.
- `receipts-reach-the-cash-desk` carries every posted receipt from `/sales` or `/money` into `/money`, where `Phải thu`, `Phiếu thu`, and the `Hoàn khách` refund path must agree with what the order drawer shows.
- `same-rule-for-every-role` keeps one document visible to the roles that may act on it and invisible to the rest: `Kinh doanh` sees only their own customers, quotes, and orders; `Quản lý xưởng` prices quotes and sets `Tuyến` without creating or editing an order; `Thủ kho` sees neither `Danh mục` nor `Tài chính`.

## How to get to it (user POV)

1. Start as `Kinh doanh` (`0901000004`) on `Xin giá` and raise a request. Switch to `Quản lý xưởng` (`0901000005`) and price it. Switch back to `Kinh doanh` and use `Chuyển thành đơn` → `✓ Xác nhận chuyển đơn`.
2. In the new draft on `Đơn hàng`, compare `Đã thu` and `Còn phải thu` with the line totals and the tooling row. Switch to `Kế toán` (`0901000002`) to post the deposit and press `Chốt đơn`. Switch to `Quản lý xưởng` and pick `Tuyến` on the confirmed laminated pouch.
3. Open `Danh mục` → `Sản phẩm` as `Giám đốc` (`0901000003`), `Quản lý xưởng`, or `Kế toán`: the converted product shows the quoted material as read-only reference, and that reference disappears once the first `Định mức vật tư` line is saved.
4. Open `Tài chính` as `Kế toán` or `Giám đốc` and confirm `Phải thu`, `Phiếu thu`, and the order drawer all carry the same money.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- The five seeded accounts can sign in and have changed their passwords, or the run uses the isolated `pnpm test:e2e` instance, which reseeds them.

- **One request end to end.** Run `pnpm test:e2e tests/e2e/quotations.spec.ts tests/e2e/sales.spec.ts tests/e2e/money.spec.ts tests/e2e/product-bom.spec.ts tests/e2e/catalog-screen-access.spec.ts`. This is the whole handoff: request, price, conversion, deposit, confirmation, cash desk, material recipe, and the role refusals between them.
- **The role line.** Repeat one order as `Kinh doanh` (no supplier half of `Đối tác`, no other `Danh mục` tab, no pricing) and as `Quản lý xưởng` (prices `Xin giá`, sets `Tuyến`, no `Tạo đơn hàng`, no `Sửa`). A missing button is the proof, not a refusal banner.
- **Proof.** Keep one PNG plus ARIA pair per handoff under `test-results/evidence/`: the converted request, the draft order, the confirmed order with its `Tuyến`, the cash desk row, and the product before and after its material recipe.

## Gotchas

- `Chuyển thành đơn` refuses a quantity below the quoted minimum; try the below-minimum quantity first so the refusal is captured before the successful conversion.
- A converted product keeps the quoted material as reference only. Do not look for an editable material field on the product form; the recipe is where material composition lives.
- For `Túi màng ghép`, `Tuyến` stays `Chưa chọn tuyến` while the order is a draft and only opens after `Chốt đơn` passes. Reading it earlier proves nothing.
- A role sees the drawer of an order it may act on; `Thủ kho` never reaches `Đơn hàng` at all, so a missing order list is the expected result for that account.
