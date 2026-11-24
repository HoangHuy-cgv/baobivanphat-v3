# Mua hàng API contract (`/api/purchase`)

The `/purchase` UI codes against this contract. Business rules live in [supply.md](../business/supply.md) and [money.md §5](../business/money.md); access lives in [roles.md](../business/roles.md). The domain types live in `src/modules/supply/model/supply.ts`; the handlers live in `src/modules/purchase/service/`.

## 1. Envelope and errors

Every handler except the photo read answers JSON. A refusal is `{ "error": "<code>" }`; the code is one of `SUPPLY_ERROR_CODES` (plus `no_permission` and `unauthorized` from the shared guards). `passwordGuard` covers `/api/purchase/*`, so an employee who still has to change the first password is refused before any handler runs.

| Status | Codes |
| :--- | :--- |
| `401` | `unauthorized` |
| `403` | `no_permission` |
| `404` | `purchase_order_not_found`, `receipt_not_found`, `print_job_not_found`, `order_not_found`, `line_not_found` |
| `413` | `photo_too_large` |
| `400` | every other code in [glossary §25](../business/glossary.md) |

Quantities on the wire are plain numbers in the line unit (`meter`, `kg`, `piece`, `roll`); the database stores micros. `piece` and `roll` take whole numbers. Money is whole VND.

## 2. Endpoints

`Screen` means the role must open the `purchase` screen (`director`, `accountant`). An action column names the permission from [roles.md](../business/roles.md) that the handler also checks.

| Method | Path | Screen / action | Request → response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/purchase/board` | screen, `see_supplier_prices_and_payables` | `PurchaseBoard` |
| `GET` | `/api/purchase/options` | screen | `{ suppliers: SupplierOption[]; materials: MaterialOption[] }` |
| `GET` | `/api/purchase/from-order/:salesOrderId` | screen, `create_order_driven_purchase_order` | `Suggestion` |
| `POST` | `/api/purchase/orders` | screen, the origin action | `PurchaseOrderInput` → `{ order: PurchaseOrderView }`, `201` |
| `GET` | `/api/purchase/orders/:id` | screen, `see_supplier_prices_and_payables` | `{ order: PurchaseOrderView }` |
| `PATCH` | `/api/purchase/orders/:id` | screen, the origin action | `{ reason; note?; lines: PurchaseLineInput[] }` → `{ order }` |
| `POST` | `/api/purchase/orders/:id/close-short` | screen, the origin action | `{}` → `{ order }`; `partial_receipt` only |
| `POST` | `/api/purchase/orders/:id/cancel` | screen, the origin action | `{ reason }` → `{ order }` |
| `POST` | `/api/purchase/orders/:id/invoiced` | screen, `see_supplier_prices_and_payables` | `{ invoiced: boolean }` → `{ order }` |
| `POST` | `/api/purchase/orders/:id/receipts` | `post_receipt`, or `draft_receipt` with `draft: true` | `ReceiptInput` → `{ order }` or `{ receipt, order: null }`, `201` |
| `POST` | `/api/purchase/receipts/:id/return` | `post_supplier_return`, or `draft_supplier_return` with `draft: true` | `ReturnInput` against the `receipt_done` receipt `:id` → as receipts, `201` |
| `POST` | `/api/purchase/receipts/:id/post` | screen, `post_receipt` or `post_supplier_return` | `{}` → `{ order }` |
| `POST` | `/api/purchase/receipts/:id/cancel` | `draft_receipt` or `draft_supplier_return` | `{}` → as receipts |
| `POST` | `/api/purchase/print-jobs` | screen, `dispatch_to_silk_shop` | `PrintJobInput` → `{ printJob: PrintJobView }`, `201` |
| `GET` | `/api/purchase/print-jobs/:id` | screen, `see_supplier_prices_and_payables` | `{ printJob }` |
| `POST` | `/api/purchase/print-jobs/:id/send` | screen, `dispatch_to_silk_shop` | `{}` → `{ printJob }` |
| `POST` | `/api/purchase/print-jobs/:id/return` | screen, `post_print_return` | `PrintReturnInput` → `{ printJob }` |
| `POST` | `/api/purchase/print-jobs/:id/cancel` | screen, `dispatch_to_silk_shop` | `{ reason? }` → `{ printJob }` |
| `POST` | `/api/purchase/print-jobs/:id/invoiced` | screen, `see_supplier_prices_and_payables` | `{ invoiced: boolean }` → `{ printJob }` |
| `POST` | `/api/purchase/uploads/return-photo` | `draft_supplier_return` | raw image body → `{ key: string; url: string }`, `201` |
| `GET` | `/api/purchase/photos/:key` | `draft_supplier_return` | the stored image bytes |

The origin action is `create_order_driven_purchase_order` for `origin: "order"` and `create_stock_driven_purchase_order` for `origin: "stock"`. A caller without screen access who drafts a receipt or return gets `{ receipt, order: null }`, so a floor role never reads a price.

## 3. Shapes

### Inputs

```ts
PurchaseOrderInput = {
  origin: "order" | "stock";
  salesOrderId?: string;              // required for order, absent for stock
  supplierId: string;                 // active material supplier
  unit?: "van_phat" | "blowing_machine"; // derived from the lines; a conflicting value is refused
  note?: string;
  lines: PurchaseLineInput[];
}

PurchaseLineInput = {
  id?: string;                        // PATCH only: keep this line; omitted lines are removed
  kind: "printed_film" | "plain_film" | "pouch" | "accessory";
  salesOrderLineId?: string;          // order origin
  materialId?: string;                // printed_film: a film of the product BOM; stock lines
  productId?: string;                 // stock printed_film: the tui_ngcs product
  name?: string; fullName?: string;
  unit?: "meter" | "kg" | "piece" | "roll"; // stock only; order follows the sales line
  quantity: number; unitPrice: number;
}

ReceiptInput = { lines: { lineId: string; quantity: number }[]; note?: string; draft?: boolean; closeShort?: boolean }

ReturnInput = {
  lines: { lineId: string; quantity: number }[]; note?: string; draft?: boolean;
  reason: "wrong_spec" | "damaged" | "print_error";
  proofPhotoKey: string;              // key from /uploads/return-photo
}

PrintJobInput = {
  supplierId?: string;                // default: the active silk supplier
  note?: string; draft?: boolean;     // draft keeps job_draft; otherwise sent
  lines: { salesOrderLineId: string; quantity: number; unitPrice?: number | null }[];
}

PrintReturnInput = {
  lines: { lineId: string; returned?: number; damaged?: number; unitPrice?: number | null }[];
}
```

* Order lines follow the sales line: `laminated_roll` and `laminated_pouch` `in_house` take `printed_film` in `meter`; `laminated_pouch` `combine` / `trading` take `pouch` in `piece`; `single_film_pouch` takes `pouch` in `kg`. A `laminated_pouch` line with no route refuses the whole order with `missing_route`.
* Stock lines take `printed_film`, `plain_film`, or `accessory`, each naming an active material.
* The server derives `unit` from the lines and never trusts the caller. An `order` purchase is always `van_phat`. A `stock` purchase is `van_phat` unless a line names a `resin` or `additive` material, which makes it `blowing_machine`; a stock purchase that mixes resin or an additive with another material refuses with `invalid_unit`, because one document belongs to one unit ([supply.md §1.1](../business/supply.md)).
* A `PATCH` replaces the line set and writes `change_log` rows with the reason. It refuses with `purchase_order_locked` once any receipt is `receipt_done`, or when it would remove a line that a draft receipt still counts.
* `lineAmount` uses the same basis as `amount`: ordered quantity while the `PO` is open (or net received when that is larger), net received once it is `received`.
* `quantity` on a receipt is what arrived; it may exceed the ordered quantity ([supply.md §1.2](../business/supply.md)). `closeShort: true` posts the receipt and then runs `Chốt nhận đủ` when the `PO` is still `partial_receipt`; it needs the origin action and refuses on a draft. A return may not exceed what the receipt `:id` brought in (`invalid_return_qty`), and `:id` must be a `receipt_done` goods receipt (`invalid_receipt_state`).
* A print job line is a `silk_screen` `tui_ngcs` or `single_film_pouch` line of a `sale` order. The sent total over live jobs may not exceed the ordered quantity (`print_qty_exceeds_order`). `tui_ngcs` lines take `product.silk_print_price`; `single_film_pouch` lines take the typed `unitPrice` or `null` until returns. A return with `returned > 0` on a line with no price refuses with `missing_print_price`. A return line that brings back nothing (`returned + damaged = 0`) is skipped, so one delivery may name only the lines that came back; a request whose lines all bring nothing refuses with `invalid_return_qty`. Sending `tui_ngcs` pieces (on create without `draft`, or on `/send`) refuses with `negative_stock` when they exceed the product's ledger balance minus the pieces still at the shop on `sent` and `partial` jobs; orders waiting for delivery are not subtracted until `PX` exists.

### Upload

`POST /api/purchase/uploads/return-photo` takes the image as the raw request body with `content-type` `image/jpeg`, `image/png`, or `image/webp`. The bytes must match the declared type (`invalid_photo`) and stay at or below 5 MiB (`413 photo_too_large`). The object lands in the `MEDIA` R2 bucket under `return-photo-<uuid>.<ext>`; `url` is `/api/purchase/photos/<key>`. A return names the key, and the handler refuses with `missing_proof_photo` when the object is absent.

### Views

```ts
PurchaseOrderView = {
  id: string; code: string;           // PO-YYMM-NNN
  origin: "order" | "stock";
  state: "ordered" | "partial_receipt" | "received" | "cancel";
  salesOrderId: string | null; salesOrderCode: string | null; customer: { id: string; name: string } | null;
  supplier: { id: string; code: string; name: string };
  unit: "van_phat" | "blowing_machine"; invoiced: boolean;
  note: string | null; createdAt: string;
  subtotal: number; vat: number; amount: number; paid: number; payable: number; // subtotal is ex-VAT, amount = subtotal + vat includes VAT, payable is 0 when state is cancel
  lines: {
    id: string; kind: string; materialId: string | null; productId: string | null;
    salesOrderLineId: string | null; name: string; fullName: string | null; unit: string;
    quantity: number; received: number; returned: number; netReceived: number;
    unitPrice: number; lineAmount: number;
  }[];
  receipts: ReceiptView[];
  actions: { edit: boolean; receive: boolean; close: boolean; cancel: boolean; return: boolean };
}

ReceiptView = {
  id: string; code: string;           // PN-YYMM-NNN
  state: "receipt_draft" | "receipt_done" | "cancel";
  isReturn: boolean; returnAgainst: string | null;
  returnReason: "wrong_spec" | "damaged" | "print_error" | null;
  proofPhotoKey: string | null; proofPhotoUrl: string | null;
  note: string | null; createdAt: string; postedAt: string | null;
  lines: { purchaseOrderLineId: string; quantity: number }[];
}

PrintJobView = {
  id: string; code: string;           // IN-YYMM-NNN
  state: "job_draft" | "sent" | "partial" | "closed" | "cancel";
  supplier: { id: string; code: string; name: string };
  invoiced: boolean; note: string | null; createdAt: string; sentAt: string | null;
  amount: number; paid: number; payable: number; // ex-VAT, returned × price
  lines: {
    id: string; salesOrderId: string; salesOrderCode: string | null; salesOrderLineId: string;
    productId: string; name: string; unit: "piece" | "kg";
    sent: number; returned: number; damaged: number; outstanding: number;
    unitPrice: number | null; lineAmount: number;
  }[];
  actions: { send: boolean; return: boolean; cancel: boolean };
}

PurchaseBoard = {
  orderQueue: (
    | { kind: "need"; createdAt: string; salesOrder: OrderHead; blockedBy: "missing_route" | null; lines: SuggestedLine[] }
    | { kind: "purchase_order"; createdAt: string; order: PurchaseOrderView }
  )[];
  silkOrders: (
    | { kind: "order_line"; createdAt: string; salesOrder: OrderHead; salesOrderLineId: string;
        productId: string; productName: string; productGroup: string; unit: "piece" | "kg";
        quantity: number; unitPrice: number | null; lineAmount: number | null }
    | { kind: "print_job"; createdAt: string; printJob: PrintJobView }
  )[];
  stockOrders: PurchaseOrderView[];
}

OrderHead = { id: string; code: string; createdAt: string; customer: { id: string; code: string; name: string }; brand: string | null; summary: string }

Suggestion = { salesOrder: { id; code; customer; brand }; blockedBy: "missing_route" | null; lines: SuggestedLine[] }

SuggestedLine = {
  kind: "printed_film" | "pouch"; salesOrderLineId: string; productId: string;
  materialId: string | null; name: string; fullName: string | null;
  unit: "meter" | "kg" | "piece" | "roll"; quantity: number;
}

SupplierOption = { id; code; name; supplierKind: "material" | "silk"; paymentMode: "prepaid" | "postpaid" | "credit" }
MaterialOption = { id; code; name; fullName; group; unit }
```

* Every list is newest first. `orderQueue` holds confirmed orders with no live `PO` (`need`) and the open order-driven `PO`s; `silkOrders` holds silk lines still to send and the open `IN` jobs; `stockOrders` holds the open stock `PO`s.
* `printed_film` suggestions take the first film of the product BOM and add the 2% waste of [supply.md §1.1](../business/supply.md); `pouch` suggestions copy the ordered quantity.
* `paid` sums posted `supplier_payment` allocations on the document; `payable = amount - paid`, and `0` on a cancelled document.

## 4. Stock and money effects

* A `receipt_done` receipt writes one `receipt` ledger row per line; a `receipt_done` return writes a negative `supplier_return` row. Printed film is keyed by `(material_id, product_id)`, a pouch by `product_id`, every other line by `material_id`. A movement that would leave a negative balance refuses with `negative_stock`.
* A print return with `damaged > 0` writes a negative `print_writeoff` row on the `tui_ngcs` or `single_film_pouch` product.
* `POST /api/money/payments` with `category: "supplier_payment"` takes `allocations: { referenceType: "purchase_order" | "print_job"; referenceId; allocatedAmount }[]`; [money-api.md](money-api.md) owns the voucher shapes.
