# Factory Operating Model & Domain Architecture

Operational truth and domain boundary map for Bao bi Van Phat packaging factory. All schemas, validations, and agent decisions MUST conform to this operational reality. Zero speculative abstractions.

---

## 1. Operating Scale & Core Constraints

* **Throughput**: 5–10 staff, processing **1–10 sales orders/day**.
* **Methodology**: Musk Minimalism (question & subtract before adding) + Lauren Tan (`pstack`: State machines, type-driven invariants, prove-it-works).
* **Reference Architecture**: Aligned with **ERPNext v16** core DocTypes (Sales Order, Work Order, Delivery Note, Purchase Order, Purchase Receipt, Payment Entry).
* **7 Concrete Roles**:
  1. `director`: Executive authority. Commercial/financial overrides, customer payment mode switches (`prepaid` <-> `postpaid`), cash refund approval, cancellation of in-flight orders, P&L inspection.
  2. `accountant`: Financial ledger & supply chain. Creates/posts `PT` and `PC` cash vouchers, `Máy thổi` 50/50 month-end settlement, `PO` purchase orders, `IN` Thanh Tùng silk dispatch/returns, `PN`/`PX`/`Phiếu trả hàng` posting, pre-child confirmed `sale` edits, and partner supplier/catalog items.
  3. `sales`: Commercial frontend. Manages own customers (`Đối tác`), drafts quotations (`draft`), confirms orders (`sale`), drafts `PT` (`Nháp`), views `PX` read-only.
  4. `workshop_manager`: Factory floor coordinator (`Manufacturing User`). Sets `Tuyến` (`laminated_pouch`), issues `SX` work orders, manages `Bước làm` cards, and maintains catalog products/BOM/tools/employees; does not edit order prices or touch `IN`.
  5. `technician`: Machine operator (standalone phone `/floor/job`). Operates blowing, laminating, cutting, or accessory machines, claims `Bước làm` cards, reports good output and scrap.
  6. `worker`: Floor helper (standalone phone `/me`). Operates floor equipment, views personal salary payouts (`/me`), receives salary via `PC` `salary` vouchers.
  7. `warehouse`: Inventory keeper (standalone phone `/floor/inventory`). Physical counts and proof photos saved strictly as `receipt_draft`, `Phiếu trả hàng` draft, and `delivery_draft` for Accountant/Director approval; zero `IN` access.

---

## 2. Manufacturing Capabilities & 4 Product Lines

Factory operates internal equipment (PE/HDPE blowing machines, cutting lines, spout/handle fitters) and external subcontracting (Thanh Tung silk print, gravure film printers):

| Group (`product_group`) | Vietnamese Name | Sourcing & Production Flow |
| :--- | :--- | :--- |
| `single_film_pouch` | Túi màng đơn | Purchased/produced per order -> Sent to Thanh Tung for silk print (`IN`) -> Delivered (`PX`). |
| `tui_ngcs` | Túi nước giặt có sẵn | Stocked finished goods (`stock_pouch`). Issued from stock -> Sent to Thanh Tung for silk brand print (`IN`) -> Accessories fitted (`SX`) -> Delivered (`PX`). |
| `laminated_pouch` | Túi màng ghép | Route chosen (`Tự sản xuất | Kết hợp | Thương mại`) by QLSX/Director after Gate 1 -> Printed film/semi-finished bags bought via customer cylinder (`PO`) -> Cut/accessories in-house (`SX`) -> Delivered (`PX`). |
| `laminated_roll` | Cuộn màng ghép | Rotogravure printed film purchased externally (`PO`) -> Slit to specified web width in-house (`SX`) -> Delivered as continuous rolls (`PX`). |

---

## 3. External Subcontracting Realities

1. **Cơ sở in Thanh Tùng (`silk_supplier`)**:
   * **Sole** silk screen printing partner. Always `postpaid`. Managed on Desktop `/inventory` exclusively by `accountant` and `director`.
   * Payable = $\text{returned\_qty} \times \text{unit\_price}$.
   * Defective bags ($\text{damaged\_qty}$) are recorded as factory manufacturing waste (`print_writeoff`); Thanh Tung is not penalized or back-charged for raw pouch costs.
2. **Cylinder Engraving Shops (`rotogravure`)**:
   * External toolmakers engraving rotogravure printing cylinders (`print_tool`).
   * **Hard Gate**: 100% of cylinder engraving cost MUST be paid by the customer before cylinder purchase/ordering proceeds, regardless of order payment mode.

---

## 4. End-to-End Order Lifecycle

```
[1. Inquiry & Quotation]
  │  Sales creates draft order -> Enters line unit prices -> Attaches design file.
  ▼
[2. Order Confirmation (sale)]
  │  Confirm gate passes -> State becomes sale -> Opens order_receivable.
  ▼
[3. Gate 1: Work / Procurement Gate]
  │  - Prepaid: Requires order_paid >= 50% pouch value AND 100% cylinder cost.
  │  - Postpaid: Bypasses Gate 1 immediately.
  ▼
[4. Route Selection (laminated_pouch) & Sourcing / Production]
  │  - QLSX or Director picks Tuyến (in_house | combine | trading) before PO/SX.
  │  - Accountant creates PO (BOM + 2% on printed_film) and/or Thanh Tung silk print (IN).
  │  - QLSX issues work orders (SX) for in-house slitting/cutting/accessories.
  ▼
[5. Real Output Settlement]
  │  - Actual machine output or silk return updates settled_qty automatically:
  │    settled_qty = produced_qty > 0 ? produced_qty : ordered_qty.
  │  - amount_to_collect and order_receivable recompute dynamically (order_paid > amount_to_collect surfaces Cần hoàn khách).
  ▼
[6. Gate 2: Delivery & Accessory Gate]
  │  - Prepaid: Requires order_receivable == 0 before accessory steps or PX confirmation.
  │  - Postpaid: Bypasses Gate 2 immediately.
  ▼
[7. Delivery (PX)]
  │  - Order reaches Chờ giao only after finished output from required IN/SX passes.
  │  - Warehouse drafts delivery (delivery_draft + photo); Accountant or Director confirms PX (delivery_done) -> Stock deducted.
  ▼
[8. Settlement & Dimension P&L]
     - Accountant allocates PT cash vouchers to clear order_receivable.
     - Monthly operating P&L calculated for unit = blowing_machine; settled 50/50 between Vạn Phát and Tuệ Nhi (odd 1đ to Vạn Phát), locking the settled month permanently.
```

---

## 5. Domain Specification Index

Every domain specification is modeled as a state machine with mathematical invariants, explicit refusal cases, and test hooks:

1. [docs/business/flow.md](flow.md): Sales order (`DH`), Work order (`SX`), Delivery note (`PX`).
2. [docs/business/money.md](money.md): Cash vouchers (`PT`/`PC`), Payment Entry Reference, 2 prepaid gates, cylinder prepayment, blowing machine dimension.
3. [docs/business/supply.md](supply.md): Purchase orders (`PO`), Receipts (`PN`), Single stock ledger, Silk printing (`IN`), production math.
4. [docs/business/catalog.md](catalog.md): Partners, Products, Single active BOM, Cylinders, Pouch specification matrix.
5. [docs/business/roles.md](roles.md): Explicit 7-role permission matrix, mobile constraints, lockout.
6. [docs/business/glossary.md](glossary.md): **Sole Bilingual Truth**: English codes <-> Vietnamese UI labels, entity IDs, Change Log schema.
