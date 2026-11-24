# Cross-cutting flows

End-to-end user journeys that span multiple screens, roles, and modules. Read the individual screen recipes first for field-level details; use this guide when proving a handoff across screens.

## Sub-features

- `quotation-to-order-to-bom`: Sales requests pricing on `/quotations` (`Xin giá`) with `Chất liệu / Cấu trúc màng`; Workshop Manager (`QLSX`) or Director quotes price, MOQ, and cylinder/plate fee; Sales converts to catalog `Sản phẩm` + draft `Đơn hàng` (`Chờ cọc`). Converted custom products show the quoted `Chất liệu` strictly as read-only pre-BOM reference in `/catalog` -> `Sản phẩm` until the Workshop Manager, Director, or Accountant enters the real BOM (`product-bom`).
- `sales-draft-receipt-handoff`: Sales creates or holds a prepaid draft `Đơn hàng` (`Chờ cọc`) and may submit a draft `Phiếu thu` on `/sales` or `/money?status=draft`; Accountant or Director posts `Ghi sổ` (or enters payment directly via the 4 account chips on `/sales`), unlocking `Chốt đơn` (`Đã chốt`), after which `QLSX` / `Giám đốc` picks `Tuyến` for `Túi màng ghép`.
- `overpayment-and-advance-settlement`: Posted receipts from `/sales` or `/money` flow into `/money` (`Phải thu` expanded order rows, unallocated advance allocation, and Director-approved `Hoàn khách` refunds) so customer balances match across both screens.
- `role-scoped-hand-off`: `Kinh doanh` sees only own customers (`Đối tác`), own quotes (`Xin giá`), and own orders (`Đơn hàng`), while `QLSX` prices `Xin giá` and sets `Tuyến` on `Đơn hàng` without entering `Đơn hàng` create/edit.

## How to get to it (user POV)

1. Start signed in as `Kinh doanh` (`0901000004`) on `/quotations` to create `Xin giá`, switch to `QLSX` (`0901000005`) on `/quotations` to price it, then switch back to `Kinh doanh` to click `Chuyển thành đơn` -> `✓ Xác nhận chuyển đơn`.
2. From the newly converted draft on `/sales`, confirm `Đã thu` / `Còn phải thu` match the line + tooling totals. Switch to `Kế toán` (`0901000002`) on `/sales` to post Gate 1 payment and click `Chốt đơn`, then switch to `QLSX` to select `Tuyến`.
3. Open `/catalog` (`Sản phẩm`) as `Giám đốc` or `Kế toán` (`0901000002`) to verify the converted product initially shows quoted `Chất liệu` read-only and hides it once BOM rows are saved.
4. Open `/money` as `Kế toán` (`0901000002`) or `Giám đốc` (`0901000003`) to verify `Phải thu` and `Phiếu thu` reflect every payment and draft approval made from `/sales`.

## Diagrams

Each diagram is the same fact as the bullets above, in a shape a reviewer reads at a glance next to the screenshots. Change the diagram and the bullet together.

Quotation to order to BOM.

```mermaid
stateDiagram-v2
    [*] --> XinGia: Sales tạo trên /quotations
    XinGia --> DaBaoGia: QLSX hoặc Giám đốc báo giá, MOQ, phí trục
    DaBaoGia --> ChoCoc: Sales bấm Chuyển thành đơn
    ChoCoc --> CoBOM: QLSX, Giám đốc hoặc Kế toán nhập BOM
    CoBOM --> [*]
    note right of ChoCoc
        Sản phẩm đã chuyển hiện Chất liệu đã báo giá
        chỉ để đọc, chưa sửa được, cho tới khi có BOM
    end note
```

Draft order to posted receipt to `Chốt đơn`.

```mermaid
stateDiagram-v2
    [*] --> ChoCoc
    ChoCoc --> ChoCoc: Sales tạo Phiếu thu nháp
    ChoCoc --> DaChot: Kế toán hoặc Giám đốc bấm Ghi sổ
    DaChot --> CoTuyen: QLSX hoặc Giám đốc chọn Tuyến
    CoTuyen --> [*]
    note right of ChoCoc
        Tuyến bị ẩn với Túi màng ghép
        cho tới khi Chốt đơn qua Gate 1
    end note
```

Posted receipt to receivable to refund.

```mermaid
flowchart LR
    A[Phiếu thu đã ghi sổ] --> B[Phải thu của đơn hàng]
    B --> C{Còn dư sau khi trừ?}
    C -- không --> D[Số dư khớp]
    C -- có --> E[Tiền chờ phân bổ]
    E --> F[Hoàn khách, Giám đốc duyệt]
```

Which role reaches which surface.

```mermaid
flowchart LR
    KD[Kinh doanh] --> KD1[Đối tác của mình]
    KD --> KD2[Xin giá của mình]
    KD --> KD3[Đơn hàng của mình]
    QLSX[QLSX] --> Q1[Báo giá Xin giá]
    QLSX --> Q2[Chọn Tuyến trên Đơn hàng]
    QLSX -. không được .-> Q3[Tạo hoặc sửa Đơn hàng]
```

## Driving it with Playwright & control-v3

- **Full multi-role handoffs in E2E:** Run `pnpm test:e2e tests/e2e/quotations.spec.ts tests/e2e/sales.spec.ts tests/e2e/money.spec.ts tests/e2e/product-bom.spec.ts tests/e2e/catalog-screen-access.spec.ts`.
- **Role checks:** Verify `Kinh doanh` (`0901000004`) cannot open `/catalog` tabs other than `Đối tác` and cannot approve `Phiếu thu` or edit `Xin giá` pricing; verify `QLSX` (`0901000005`) cannot open `Tạo đơn hàng` or `Sửa đơn`.
- **Module stylesheets:** `pnpm build` fails when a published `src/modules/<module>/public.css` is missing from the client build graph, when the client emits no non-empty `.css` asset, or when the emitted `index.html` links none of the emitted stylesheets. The `stylesheets-in-bundle` plugin in `scripts/build-stylesheets.mjs` owns that rule, so proving it costs one build and needs no browser run.
- **Proof:** The CI `e2e-screenshots-<shard>` artifact on the PR shows each role handoff (`Xin giá` converted -> `Đơn hàng` draft -> `Chốt đơn` -> `/money` `Phải thu` -> `/catalog` `Sản phẩm` pre-BOM vs with-BOM).

## Gotchas

- `Chuyển thành đơn` locks out orders below `MOQ`; always test a below-MOQ quantity refusal before submitting a quantity `>= MOQ`.
- Converted `Sản phẩm` records keep `Chất liệu` from `Xin giá` only as read-only context before BOM entry; never expect an editable `Chất liệu` field on the `Danh mục -> Sản phẩm` form.
- For `Túi màng ghép`, `Tuyến` stays hidden/unset during `Chờ cọc` (`draft`) and opens only after `Chốt đơn` passes Gate 1.
