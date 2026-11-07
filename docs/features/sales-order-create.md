# sales-order-create

The create step of a sales order: the **Thêm đơn hàng** dialog on the **Bán hàng** screen writes a draft
with lines and no product code. Send, price, confirm, and automatic production settlement are owned by
[flow.md §1](../business/flow.md#1-sales-order).

## Sub-features

- **Draft order (S1)**: create the record with a customer, a brand, a print type, and one fieldset per line; the `DH` code exists, the product code does not.
- **Line spec snapshot (S10)**: a line freezes the product spec and the BOM version it was created with, so a later master edit never moves it.
- **Price at creation**: a product that already carries a selling price stamps it on the line; an order whose every line is priced is created straight as `sale`.
- **Create refusals**: no goods line gives 400 `empty_order`, a partner that is not an active customer gives 400 `invalid_customer`, and a line quantity, price, or route that breaks the model gives `invalid_quantity`, `invalid_unit_price`, or `invalid_route`.

## How to get to it (user POV)

Click path: `/sales` → **Bán hàng** in the sidebar → tab **Tất cả** (`sales-filter-all`, already the
default) → **+ Thêm đơn hàng** (`open-create-order`) → the **Thêm đơn hàng** dialog. The steps mirror
[sales.spec.ts](../../tests/e2e/sales.spec.ts).

Keyboard path: Tab to **+ Thêm đơn hàng** and press Enter. Inside the dialog: Khách hàng → Nhãn hàng →
Kiểu in → Dòng 1 fields (Sản phẩm, Số lượng, Đơn giá, Tuyến hàng) → **Thêm dòng** → **Lưu**. Escape, the
× (`aria-label="Đóng"`), or a backdrop click closes it. The tablist is plain buttons: Arrow keys do not
move between tabs, Tab does.

What appears: a `role="dialog"` panel titled **Thêm đơn hàng** (h3) with focus on the panel itself.
Fields: **Khách hàng** (select, `—` when empty), **Nhãn hàng**, **Kiểu in** (Không in / In mới /
Tái bản / Tái bản chỉnh sửa), fieldset **Dòng 1** with Sản phẩm / Số lượng / Đơn giá / Tuyến hàng, ghost
**Thêm dòng**, and a footer with a single primary **Lưu**. Behind it the list carries the four tabs, the
**Tìm đơn hàng** search, and the money columns.

On save: the form posts `intent=create` to the route action, which calls `POST /api/sales/orders`. A 201
leaves the dialog open and shows the new code in a success strip; close it and the row is in the list
(run: `DH-2611-001`, state `draft`).

## Driving it with control-v3

The app must already run (`pnpm dev`); control-v3 never starts a server.

```powershell
node scripts/control-v3.mjs doctor
node scripts/control-v3.mjs open sales-order-create
node scripts/control-v3.mjs snapshot sales-order-create
```

- `doctor` prints JSON `{url, reachable, httpStatus, browser, flows, usable}`, exits 0 when usable, and exits 1 with a one-line fix.
- `open` prints `{"flow":"sales-order-create","url":"http://localhost:5173/sales","screen":"Bán hàng"}`.
- `snapshot` prints the PNG and the JSON aria-snapshot paths under `.opencode/runs/control-v3/`.
- `CONTROL_BASE_URL` (or `VERIFY_BASE_URL`) points them at another server; `open` and `snapshot` accept `--dry-run`, which prints the plan with no browser, no sign-in, and no writes.

## Gotchas

- **Seed first**: `/api/dev/session` answers 409 `dev_seed_missing` until `/api/dev/seed` ran once with the `DEV_SEED_KEY` from `.dev.vars`; `pnpm test:e2e` seeds it, and control-v3 turns that 409 into the fix.
- **Entitlement gate**: a role without the `sales` screen gets `screen-refusal` and API 403 (the warehouse test proves both); **+ Thêm đơn hàng** only renders when `me.actions` holds `create_or_edit_draft`.
- **Draft vs sale**: with every line already priced the order is created as `sale`; seed an unpriced product (`sellingPrice: ""`) when the run needs `Báo giá nháp`.
- **Stock product seed**: a `tui_ngcs` product is unique per group + size class + colour; a second large red one answers 409 `duplicate_stock_product`.
- **No Tab trap, no focus restore**: focus starts on the dialog panel but Tab leaves it, and closing puts focus on `<body>`, not back on the trigger; Escape and the × are the reliable closes.
- **No Hủy in create**: the create footer carries only **Lưu**; close with Escape, ×, or the backdrop.
- **Two `main` landmarks**: the shell and the page both render `<main>`, so target `[data-testid="sales-toolbar"]` rather than `main`.
- **Empty list**: a fresh database shows **Không có dữ liệu phù hợp**; that proves the screen, not the flow.
