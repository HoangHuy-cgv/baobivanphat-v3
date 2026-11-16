# Factory operating model & domain architecture

Operational truth and domain boundary map for Bao bi Van Phat packaging factory. All schemas, validations, and agent decisions MUST conform to this operational reality. Zero speculative abstractions.

---

## 1. Operating scale & core constraints

* **Throughput**: 5–10 staff, processing **1–10 sales orders/day**.
* **Methodology**: Musk Minimalism (question & subtract before adding) + Lauren Tan (`pstack`: State machines, type-driven invariants, prove-it-works).
* **Reference Architecture**: Aligned with **ERPNext v16** core DocTypes (Quotation → `make_sales_order` → Sales Order Draft/Submit, Work Order, Delivery Note, Purchase Order, Purchase Receipt, Payment Entry).
* **7 Concrete Roles**:
  1. `director`: Executive authority. Commercial/financial overrides, pricing `Xin giá` (`quotation`), customer payment mode switches (`prepaid` ↔ `postpaid`), cash refund approval, cancellation of in-flight orders, P&L inspection.
  2. `accountant`: Financial ledger & supply chain. Creates `PT` and `PC` cash vouchers (every accountant `PC` lands `unapproved` until the Director approves it, `v3-spend-before-approval-2026-11-16`), `Máy thổi` 50/50 month-end settlement, `PO` purchase orders, `IN` Thanh Tùng silk dispatch/returns, `PN`/`PX`/`Phiếu trả hàng` posting, stock-count approval, pre-child confirmed `sale` edits, partner supplier role, and catalog selling prices.
  3. `sales`: Commercial frontend. Manages own customers (`Đối tác`), creates `Xin giá` (`quotation`) requests and converts priced quotes, creates `Đơn hàng` (`sales_order` in `draft`) from catalog products (`tui_ngcs >= selling_price`), collects Gate 1 deposit / submits `Chốt đơn`, drafts `PT` (`Nháp`), views `PX` read-only. Never sets custom product prices.
  4. `workshop_manager`: Factory floor coordinator (`Manufacturing User`, abbreviated `QLSX` / `Quản lý xưởng`). Prices `Xin giá` (`unit_price`, `MOQ`, cylinder price, plate fee) before catalog SKU exists, sets `Tuyến` (`laminated_pouch`), issues `SX` work orders, manages `Bước làm` cards, and maintains catalog products/BOM/tools/employees. Never creates/edits/cancels `Đơn hàng` lines or prices, and has zero `IN` access.
  5. `technician`: Machine operator (standalone phone `/floor/job`). Operates blowing, laminating, cutting, or accessory machines, claims `Bước làm` cards, reports good output and scrap.
  6. `worker`: Floor helper (standalone phone `/me`). Operates floor equipment, views personal salary payouts (`/me`), receives salary via `PC` `salary` vouchers.
  7. `warehouse`: Inventory keeper (standalone phone `/floor/inventory`). Physical counts and proof photos saved as `receipt_draft` and `Phiếu trả hàng` draft for Accountant/Director approval, and completes a delivery by attaching the signed-slip photo (`delivery_done`); zero `IN` access.

---

## 2. Manufacturing capabilities & 4 product lines

Factory operates internal equipment (PE/HDPE blowing machines, cutting lines, spout/handle fitters; `Máy thổi` operates its own resin/operating P&L split 50/50 monthly with `Tuệ Nhi` while customer orders fulfill under `Vạn Phát`) and external subcontracting (`Cơ sở in Thanh Tùng` silk print, `Trang Tín`/`Kiến Tâm`/`Tuệ Nhi` external gravure/lamination partners):

| Group (`product_group`) | Vietnamese Name | Ownership & Unit | Sourcing & Production Flow |
| :--- | :--- | :--- | :--- |
| `single_film_pouch` | Túi màng đơn | Shared (`kg`, decimals allowed) | Purchased plain per order (`PO`) -> Sent to Thanh Tung for silk print (`IN`) when printed -> Delivered (`PX`). No workshop `SX`. |
| `tui_ngcs` | Túi NGCS | Shared (`piece`, whole integer) | Stocked blank finished goods (`stock_pouch`). Issued from stock -> Sent to Thanh Tung for customer brand silk print (`IN`) -> Accessories fitted (`SX`) -> Delivered (`PX`). |
| `laminated_pouch` | Túi màng ghép | 1 Customer (`customer_id`, `piece`, whole integer) | Route chosen (`Tự sản xuất | Kết hợp | Thương mại`) by QLSX/Director after Gate 1 -> Printed film/semi-finished bags bought via customer cylinder (`PO`) -> Cut/accessories in-house (`SX`) -> Delivered (`PX`). |
| `laminated_roll` | Cuộn màng ghép | 1 Customer (`customer_id`, `meter`, decimals allowed) | Rotogravure/offset printed film purchased externally (`PO`) -> Laminate/slit to specified `finished_width_mm` inside `laminate` step (`SX`) -> Delivered as continuous rolls (`PX`). |

Multi-line scope: every `Xin giá` (`quotation`) and `Đơn hàng` (`sales_order`) accepts multiple lines **strictly within one `product_group` and one `print_type`** (on `Đơn hàng`, catalog pickers filter to the selected customer's custom items plus shared bulk items).

---

## 3. External subcontracting realities

1. **Cơ sở in Thanh Tùng (`silk_supplier`)**:
   * **Sole** silk screen printing partner. Always `postpaid`. Managed on Desktop `/inventory` exclusively by `accountant` and `director`.
   * Payable = $\text{returned\_qty} \times \text{unit\_price}$ (ex-VAT).
   * Defective bags ($\text{damaged\_qty}$) are recorded as factory manufacturing waste (`print_writeoff`); Thanh Tung is not penalized or back-charged for raw pouch costs.
2. **Cylinder Engraving (`rotogravure`) & Offset Printing (`offset`)**:
   * **Rotogravure Cylinder (`Trục in`)**: Applies ONLY to `rotogravure` orders introducing new cylinders (`new_print`, converted from `Xin giá` `Chưa có trục`). On `prepaid`, **100% of cylinder engraving cost (plus VAT) MUST be paid at Gate 1** before `PO`/`SX`/`Chốt đơn` proceeds. Reprints (`reprint` / `reprint_edit`) add **zero** cylinder charge (`0`).
   * **Offset Plate (`Khuôn in`)**: Lump-sum fee charged **once on the first converted `offset` order** (`Xin giá -> Đơn hàng`); zero plate fee on subsequent direct `Đơn hàng` orders. On `prepaid`, **50% of (goods + plate + VAT)** is required at Gate 1.
   * **Silk Screen / No Print**: Carry zero cylinder or plate charges.

---

## 4. End-to-end lifecycle (`Xin giá` → `Đơn hàng`)

```
[1. Request for Price: Xin giá (quotation, BG-YYMM-NNN)]
  │  Strictly for new/uncataloged/unpriced items (same group + same print_type per quote).
  │  - Sales/Accountant/Director submits spec + design + (if rotogravure: Đã có trục / Chưa có trục + Số màu).
  │  - QLSX or Director enters unit_price, MOQ, and cylinder/plate quote -> Đã có giá.
  │  - Rejected / expired unconverted quotes stay in Xin giá history.
  │  - Customer buys (qty >= MOQ) -> Convert creates catalog Product(s) (SP-NNNNN) + Draft Đơn hàng (DH-YYMM-NNN).
  ▼
[2. Sales Order Draft & Gate 1: Đơn hàng (sales_order, DH-YYMM-NNN, Draft / Chờ cọc)]
  │  Only cataloged & priced products (multi-line strictly same product_group + print_type + customer scope).
  │  - Draft collects PT deposit (prepaid) or passes Gate 1 immediately (postpaid).
  │  - Confirm / Submit (draft -> sale) requires:
  │      Prepaid : order_paid >= Gate 1 (50% goods+VAT + 100% cylinder+VAT for rotogravure;
  │                50% (goods+plate+VAT) for offset; 50% goods+VAT for silk/no_print)
  │      Postpaid: Bypasses Gate 1 immediately; opens order_receivable at sale.
  ▼
[3. Route Selection (laminated_pouch) & Sourcing / Production (Đang xử lý / To Deliver)]
  │  - QLSX or Director picks Tuyến (in_house | combine | trading) before PO/SX.
  │  - Accountant creates PO (BOM + 2% on printed_film) and/or Thanh Tung silk print (IN).
  │  - QLSX issues work orders (SX) for in-house slitting/cutting/accessories.
  ▼
[4. Real Output Settlement]
  │  - Actual machine output or silk return updates settled_qty automatically:
  │    settled_qty = produced_qty > 0 ? produced_qty : ordered_qty.
  │  - amount_to_collect and order_receivable recompute dynamically (order_paid > amount_to_collect surfaces Cần hoàn khách).
  ▼
[5. Gate 2: Delivery & Accessory Gate]
  │  - Prepaid: Requires order_receivable == 0 before accessory steps or completing the PX.
  │  - Postpaid: Bypasses Gate 2 immediately.
  ▼
[6. Delivery (PX)]
  │  - Order reaches Chờ giao only after finished output from required IN/SX passes.
  │  - Warehouse drafts delivery (delivery_draft + photo of the signed slip); attaching that photo completes the PX (delivery_done) -> Stock deducted.
  ▼
[7. Settlement & Completion (Hoàn thành)]
     - Both prepaid and postpaid orders remain in Đang xử lý until full === true AND order_receivable === 0.
     - Accountant allocates PT cash vouchers to clear order_receivable -> order enters Hoàn thành.
     - Monthly operating P&L calculated for unit = blowing_machine; settled 50/50 between Vạn Phát and Tuệ Nhi (odd 1đ to Vạn Phát), locking the settled month permanently.
```

---

## 5. Domain specification index

Every domain specification is modeled as a state machine with mathematical invariants, explicit refusal cases, and test hooks:

1. [docs/business/flow.md](flow.md): Quotations (`BG`), Sales orders (`DH`), Work orders (`SX`), Delivery notes (`PX`).
2. [docs/business/money.md](money.md): Cash vouchers (`PT`/`PC`), Payment Entry Reference, 2 prepaid gates, cylinder/plate rules, blowing machine dimension.
3. [docs/business/supply.md](supply.md): Purchase orders (`PO`), Receipts (`PN`), Single stock ledger, Silk printing (`IN`), production math.
4. [docs/business/catalog.md](catalog.md): Partners, Products (customer ownership vs shared bulk), Single active BOM, Cylinders, Pouch specification matrix.
5. [docs/business/roles.md](roles.md): Explicit 7-role permission matrix, mobile constraints, lockout.
6. [docs/business/glossary.md](glossary.md): **Sole Bilingual Truth**: English codes <-> Vietnamese UI labels, entity IDs, Change Log schema.
