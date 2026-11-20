# Inventory API contract (`/api/inventory`)

The `/inventory` UI codes against this contract. Business rules live in [supply.md §2](../business/supply.md); access lives in [roles.md §2](../business/roles.md).

## 1. Envelope and errors

Every handler answers JSON. A refusal is `{ "error": "<code>" }`; the code is one of `INVENTORY_ERROR_CODES` (plus `no_permission` and `unauthorized` from the shared guards). `passwordGuard` covers `/api/inventory/*`, so an employee who still has to change the first password is refused before any handler runs.

| Status | Codes |
| :--- | :--- |
| `401` | `unauthorized` |
| `403` | `no_permission` |
| `404` | `item_not_found` |
| `400` | `invalid_warehouse`, `invalid_quantity`, `invalid_window`, `no_change`, `item_unit_missing`, `negative_book_balance` |

Quantities on the wire are plain numbers in the row unit (`meter`, `kg`, `piece`, `roll`); the database stores micros, and `piece` and `roll` take whole numbers. Money is whole VND. A quantity that a stored row cannot express is refused with `invalid_quantity` before any write. A count that meets a ledger balance below zero is refused with `negative_book_balance`.

The ledger is item x warehouse: one row carries one item (a material, a product, or a material and product pair for printed film) and one warehouse, `van_phat` or `blowing_machine`. The two warehouses hold independent stock, a balance never mixes them, and no move transfers stock from one warehouse to the other. The blowing machine produces film from resin and additives, books that film as `production_in` in its own warehouse, and sells it from there; it never buys film. A future physical move between the two units is a new decision, not a ledger move.

## 2. Endpoints

`Screen` means the role must open the `inventory` screen (`director`, `accountant` per [roles.md §3](../business/roles.md#3-screen-access--mobile-floor-constraints)). An action column names the permission from [roles.md §2](../business/roles.md) that the handler also checks.

| Method | Path | Screen / action | Request → response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/inventory/stock-balance` | screen | `?period&group&search` → `StockBalanceView` |
| `GET` | `/api/inventory/stock-card/:itemId` | screen | `?from&to&warehouse` → `StockCardView` |
| `POST` | `/api/inventory/adjust` | screen, `record_stock_adjustment` | `StockAdjustmentInput` → `{ adjustment: StockAdjustmentView }`, `201` |

`record_stock_adjustment` is the only action on this API. The director and the accountant hold it, so the same two roles that open the screen record the count and its correction in one call.

## 3. Shapes

### Stock balance

`GET /api/inventory/stock-balance?period=month|week|today|all&group=material|pouch_ngcs|blowing_machine&search=`

* `period` defaults to `month`. Boundaries are computed in `Asia/Ho_Chi_Minh`: `today` starts at local midnight, `week` starts on Monday, `month` starts on day 1, and `all` has no opening window. `from` and `to` echo the computed ISO instants; `all` reports `from` as `null` and `to` as the call instant.
* The reporting grain is item x warehouse. `warehouse` is `van_phat` or `blowing_machine`, the same enum as `purchase_order.unit`.
* `group` is **DERIVED**, never stored: warehouse `blowing_machine` is `blowing_machine`; otherwise a product with `productGroup = 'tui_ngcs'` is `pouch_ngcs`; everything else is `material`. The tabs read that way: `material` is Vạn Phát stock, `blowing_machine` is everything sitting in the blowing machine warehouse (resin, additives, and the film that unit blows for sale), and `pouch_ngcs` is the `tui_ngcs` stock held at `van_phat`. Resin and additives never sit at `van_phat`, so `material` is Vạn Phát stock by construction. Scrap has no group of its own: a `scrap_in` row reports in the group of the warehouse that produced it.
* `id` is the ledger item key: `materialId` for a material, `productId` for a product, and `<materialId>:<productId>` for a printed-film pair. `name` is the short name, never `full_name`; a printed-film pair reads `"<product.name> · <material.name>"`.
* `openingQuantity` is the balance before the period start and `closingQuantity = opening + in - out`.
* `incomingQuantity` counts only active purchase orders (`state` `ordered` or `partial_receipt`), as the sum of `orderedMicros - netReceivedMicros` per line, mapped to the ledger item and to the order's `unit` warehouse. A cancelled or a `received` order contributes `0`.
* `unitPrice` is the quantity-weighted average of `purchase_order_line.unit_price` over priced `receipt` ledger rows for that item x warehouse across all history. An item with no priced history reports `unitPrice` and `closingValue` as `null`, never `0`.
* `status` is `out_of_stock` when `closingQuantity <= 0`, `low_stock` when `minStock` is set and `closingQuantity <= minStock`, and `in_stock` otherwise. `minStock` is the threshold stored for that item x warehouse in `stock_min_stock` ([supply.md §2](../business/supply.md)); one item can carry a different threshold in each warehouse, and no stored row means no low-stock warning.
* Rows with `closingQuantity > 0` come first and both tiers sort by `name` ascending in locale `vi`. Zero and negative rows sort below the stocked rows and are never hidden. `search` matches `name` or `code` inside both tiers.

```ts
StockBalanceView = {
  period: "month" | "week" | "today" | "all";
  from: string | null;                // ISO 8601 instant; null for period "all"
  to: string;                         // ISO 8601 instant
  rows: StockBalanceRow[];
}

StockBalanceRow = {
  id: string;                         // materialId, productId, or "<materialId>:<productId>"
  warehouse: "van_phat" | "blowing_machine";
  name: string;                       // short name; never full_name
  group: "material" | "pouch_ngcs" | "blowing_machine"; // derived
  unit: "meter" | "kg" | "piece" | "roll";
  openingQuantity: number;
  inQuantity: number;
  outQuantity: number;
  closingQuantity: number;            // opening + in - out
  incomingQuantity: number;           // active purchase orders only
  unitPrice: number | null;           // weighted average cost; null when no priced receipt exists
  closingValue: number | null;        // closingQuantity x unitPrice; null with unitPrice
  status: "in_stock" | "low_stock" | "out_of_stock";
  minStock: number | null;            // stock_min_stock for this item x warehouse, in the row unit
}
```

### Stock card

`GET /api/inventory/stock-card/:itemId?from&to&warehouse`

* `warehouse` is required; a missing or unknown value is `invalid_warehouse`.
* `itemId` is a material id, a product id, or `<materialId>:<productId>` for a printed-film pair. An id that names no material and no product is `item_not_found`.
* The card is the read-only immutable ledger, newest first. `from` and `to` are optional ISO bounds; the window includes `from` and excludes `to`, and an unparsable instant is `invalid_window`.
* `quantity` is signed, positive for a movement into the warehouse and negative for a movement out.
* `runningBalance` is the chronological balance after that movement for that item x warehouse, counting history before `from`.
* `move` is the full ledger enum and no real movement is hidden: `receipt`, `issue`, `issue_return`, `scrap_in`, `delivery`, `supplier_return`, `adjustment`, `production_in`, `print_writeoff`.
* `referenceCode` resolves `receipt.code`, `print_job.code`, or `stock_adjustment.code`. Any other reference type reports the stored `reference_id` until its document module lands.

```ts
StockCardView = {
  item: {
    id: string;                       // same key grammar as StockBalanceRow.id
    name: string;                     // short name; "<product.name> · <material.name>" for a pair
    unit: "meter" | "kg" | "piece" | "roll";
    group: "material" | "pouch_ngcs" | "blowing_machine"; // derived
  };
  warehouse: "van_phat" | "blowing_machine";
  from: string | null;
  to: string | null;
  rows: StockCardRow[];               // newest first
}

StockCardRow = {
  createdAt: string;                  // ISO 8601
  move: "receipt" | "issue" | "issue_return" | "scrap_in" | "delivery" | "supplier_return" | "adjustment" | "production_in" | "print_writeoff";
  referenceCode: string;              // receipt, print job, or adjustment code
  quantity: number;                   // signed, row unit
  runningBalance: number;             // balance after this row, row unit
}
```

### Direct adjustment

`POST /api/inventory/adjust`

`itemId` names one material, one product, or one printed-film pair (`<materialId>:<productId>`). `delta = actualQuantity - closingQuantity` for that item x warehouse at the moment of the call, and `actualQuantity` may be `0`. A zero delta is refused with `no_change` because the ledger forbids a zero-quantity row. The unit is the material's `material_unit`, else the latest ledger unit for that item, else `piece` for a product; an item with none of the three refuses with `item_unit_missing`.

```ts
StockAdjustmentInput = {
  itemId: string;
  warehouse: "van_phat" | "blowing_machine";
  actualQuantity: number;             // whole for piece and roll
  note?: string;
}

StockAdjustmentView = {
  id: string;
  code: string;                       // KK-YYMM-NNN
  itemId: string;
  warehouse: "van_phat" | "blowing_machine";
  unit: "meter" | "kg" | "piece" | "roll";
  bookQuantity: number;               // balance the server read at the call
  actualQuantity: number;             // what the caller counted
  delta: number;                      // actual - book, signed
  note: string | null;
  createdAt: string;                  // ISO 8601
}
```

## 4. Stock and money effects

* One adjustment stores one `stock_adjustment` row and appends exactly one `adjustment` ledger row referencing that row. The ledger row is the only stock effect.
* An adjustment never moves a price. `purchase_order_line.unit_price` is untouched, and the weighted average of the next balance read still comes from the receipt history.
* A code is `KK-YYMM-NNN`, allocated from the month of the call in `Asia/Ho_Chi_Minh`, three digits, up to `999` per month ([glossary.md §15](../business/glossary.md#15-codes-and-change-log)).
* The ledger refuses a zero-quantity row, so `actualQuantity === bookQuantity` is refused with `no_change` before anything is written.
* Stock is tracked per item x warehouse. A movement in `van_phat` never changes a `blowing_machine` balance, and the card reads one warehouse at a time. No `adjustment` can move quantity between the two warehouses; a count sets one warehouse's balance.
