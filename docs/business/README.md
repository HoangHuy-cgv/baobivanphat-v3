# Factory Operating Model & Domain Architecture

Operational truth and domain boundary map for Bao bi Van Phat packaging factory. All schemas, validations, and agent decisions MUST conform to this operational reality. Zero speculative abstractions.

---

## 1. Operating Scale & Core Constraints

* **Throughput**: 5–10 staff, processing **1–10 sales orders/day**.
* **Methodology**: Musk Minimalism (question & subtract before adding) + Lauren Tan (`pstack`: State machines, type-driven invariants, prove-it-works).
* **Reference Architecture**: Aligned with **ERPNext v16** core DocTypes (Sales Order, Work Order, Delivery Note, Purchase Order, Purchase Receipt, Payment Entry).
* **7 Concrete Roles**:
  1. `director`: Executive authority. Commercial/financial overrides, customer payment mode switches (`prepaid` <-> `postpaid`), cash refund approval, cancellation of in-flight orders, P&L inspection.
  2. `accountant`: Financial ledger & inventory purchasing. Creates/posts `PT` and `PC` cash vouchers, customer/supplier balances, `PO` purchase orders, `PN` receipts, partners, and catalog items.
  3. `sales`: Commercial frontend. Manages assigned customers, drafts quotations (`draft`), attaches design files, tracks order confirmation (`sale`).
  4. `workshop_manager`: Factory floor coordinator. Routes production, issues `SX` work orders, dispatches/receives silk screen subcontracting (`IN`), inspects floor progress.
  5. `technician`: Machine operator (phone layout). Operates blowing or cutting machines, claims job cards, reports good output and scrap.
  6. `worker`: Floor helper (phone layout). Operates cutting/accessory machines, views personal account (`me`), receives salary via `PC` `salary` vouchers.
  7. `warehouse`: Inventory keeper (phone layout). Physical counts for `PN` receipts, `PX` delivery notes, records silk dispatch/return quantities.

---

## 2. Manufacturing Capabilities & 4 Product Lines

Factory operates internal equipment (PE/HDPE blowing machines, cutting lines, spout/handle fitters) and external subcontracting (Thanh Tung silk print, gravure film printers):

| Group (`product_group`) | Vietnamese Name | Sourcing & Production Flow |
| :--- | :--- | :--- |
| `single_film_pouch` | Túi màng đơn | Blown & cut in-house (PE/HDPE) -> Sent to Thanh Tung for silk print -> Returned for delivery. Purchased/produced strictly per sales order. |
| `tui_ngcs` | Túi nước giặt có sẵn | Stocked finished goods. Plain printed film purchased and cut into 8 stock colors x 3 sizes. Customer order issues from stock -> Sent to Thanh Tung for silk brand print -> Accessories fitted -> Delivered. |
| `laminated_pouch` | Túi màng ghép | Rotogravure printed film purchased externally via customer's cylinder -> Cut into pouches in-house -> Zipper/accessories fitted -> Delivered. |
| `laminated_roll` | Cuộn màng ghép | Rotogravure printed film purchased externally -> Slit to specified web width in-house -> Delivered as continuous rolls. |

---

## 3. External Subcontracting Realities

1. **Cơ sở in Thanh Tùng (`silk_supplier`)**:
   * **Sole** silk screen printing partner. Always `postpaid`.
   * Payable = $\text{returned\_qty} \times \text{unit\_price}$.
   * Defective bags ($\text{damaged\_qty}$) are recorded as factory manufacturing waste ($\text{damaged\_writeoff}$); Thanh Tung is not penalized or back-charged for raw pouch costs.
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
[4. Sourcing & Production]
  │  - PO suggested from BOM (+ 2% waste) or stock issued.
  │  - Work orders (SX) issued to cutting/accessories; or Silk print jobs (IN) sent to Thanh Tung.
  ▼
[5. Real Output Settlement]
  │  - Actual machine output or silk return updates settled_qty automatically:
  │    settled_qty = produced_qty > 0 ? produced_qty : ordered_qty.
  │  - amount_to_collect and order_receivable recompute dynamically.
  ▼
[6. Gate 2: Delivery Gate]
  │  - Prepaid: Requires order_receivable == 0 (fully paid).
  │  - Postpaid: Bypasses Gate 2 immediately.
  ▼
[7. Delivery (PX)]
  │  - Warehouse posts PX with delivery proof photo -> Stock deducted -> Goods leave.
  ▼
[8. Settlement & Dimension P&L]
     - Accountant allocates PT cash vouchers to clear order_receivable.
     - Monthly P&L calculated for unit = blowing_machine for 50/50 technician split.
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
