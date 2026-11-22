# Production API contract (`/api/production`)

The `/production` desktop screen codes against this contract. Business rules live in
[flow.md §3](../business/flow.md); access lives in [roles.md §2 and §3](../business/roles.md).

## 1. Envelope and errors

Every handler answers JSON. A refusal is `{ "error": "<code>" }`. `passwordGuard` covers
`/api/production/*`, so an employee who still has to change the first password is refused before any
handler runs. Every handler requires the `production` screen (`director`, `workshop_manager`,
`accountant`), and the write handlers check the action named in §2.

| Status | Codes |
| :--- | :--- |
| `401` | `unauthorized` |
| `403` | `no_permission` |
| `404` | `work_order_not_found`, `order_not_found`, `line_not_found`, `product_not_found` |
| `400` | `invalid_origin`, `invalid_quantity`, `invalid_work_order_state`, `invalid_material`, `missing_route`, `product_not_saleable`, `insufficient_raw_material`, `negative_stock`, `missing_reason`, `work_order_has_output`, `missing_scrap_weigh`, `no_work_steps`, `scrap_item_missing`, `gate2_receivable_unpaid`, `stage_not_found`, `stage_done`, `stage_has_no_output`, `accessory_above_cut`, `cut_below_accessories`, `cut_not_entered`, `order_paused` |

Quantities on the wire are plain numbers in the row's own unit (`meter`, `kg`, `piece`, `roll`); the
database stores micros. `piece` and `roll` take whole numbers. A product quantity uses the unit of its
product group: `piece` for `laminated_pouch` and `tui_ngcs`, `meter` for `laminated_roll`, `kg` for
`single_film_pouch`. A material issue quantity uses the material's own unit. Scrap is weighed in `kg`.

## 2. Endpoints

| Method | Path | Screen / action | Request → response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/production/board` | screen | → `{ board: ProductionBoardView }` |
| `GET` | `/api/production/options` | screen | → `{ options: ProductionOptionsView }` |
| `POST` | `/api/production/orders` | screen, `create_work_order` | `WorkOrderInput` → `{ order: WorkOrderView }`, `201` |
| `GET` | `/api/production/orders/:id` | screen | → `{ order: WorkOrderView }` |
| `PATCH` | `/api/production/orders/:id` | screen, `create_work_order` | `WorkOrderEditInput` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/approve` | screen, `create_work_order` | `{ }` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/issues` | screen, `create_work_order` | `IssueInput` → `{ order: WorkOrderView }`, `201` |
| `POST` | `/api/production/orders/:id/stages/:stage/output` | screen, `report_work_step` | `StageOutputInput` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/stages/:stage/correct` | screen, `correct_step_report` | `StageCorrectInput` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/stages/:stage/complete` | screen, `complete_work_stage` | `StageCompleteInput` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/priority` | screen, `mark_card_priority` | `{ priority: boolean }` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/pause` | screen, `pause_work_order` | `{ reason: string }` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/resume` | screen, `pause_work_order` | `{ }` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/close` | screen, `create_work_order` | `{ }` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/cancel` | screen, `cancel_draft_work_order` | `{ }` → `{ order: WorkOrderView }` |

`create_work_order` covers create, draft edit, approve, supplementary issue, and close. The accountant
enters stage output (`report_work_step`) and can open the screen, but cannot create, approve, complete a
stage, or close an order.

`stage` is one of `laminate`, `cut`, `accessories`.

## 3. Shapes

### Work order input

`POST /api/production/orders`

`origin = sales` names one confirmed sales line (`state = sale`) and copies its product, route, print
type, and quantity. `origin = stock` names a `tui_ngcs` product and its quantity, and carries no sales
order. A rework order is `origin = sales` on the same `sales_order_line_id`, with `reworkOfId` and a
non-empty `note`; the customer price does not change because the work order moves no price.

```ts
WorkOrderInput = {
  origin: "sales" | "stock";
  salesOrderLineId?: string;   // required on origin=sales
  productId?: string;          // required on origin=stock
  quantity?: number;           // defaults to the sales line quantity on origin=sales
  note?: string;               // required when reworkOfId is set
  reworkOfId?: string;         // prior work order whose stage was overstated
}
```

The server builds the stage plan from the product and route, creates one `work_order_stage` row per
stage, and creates the order's flag row. The stage plan is `laminate` for a roll, `cut` for a pouch or a
stock run, and one merged `accessories` stage when the product carries a spout, handle, or tag. A product
with no BOM, no material line, or no stage is refused with `product_not_saleable` or `no_work_steps`. A
`laminated_pouch` line with no route is refused with `missing_route`.

### Work order edit

`PATCH /api/production/orders/:id` works only on `draft`.

```ts
WorkOrderEditInput = {
  note?: string | null;
  lines?: { materialId: string; quantity: number }[];  // replaces the BOM issue plan
}
```

### Supplementary issue

`POST /api/production/orders/:id/issues` posts on `ready` or `in_progress`. The quantity uses the
material's own unit and the whole issue is refused with `negative_stock` when stock cannot cover it.

```ts
IssueInput = {
  materialId: string;
  productId?: string | null;   // the printed-film pair when the material is isolated per product
  quantity: number;
  note?: string;
}
```

### Stage output

`POST /api/production/orders/:id/stages/:stage/output` adds the day-end number to the stage's one
running total. It stores no per-day row and no time, machine, or operator. The first number on a `ready`
order moves it to `in_progress`. A closed stage refuses with `stage_done`; a paused order refuses with
`order_paused`.

```ts
StageOutputInput = { quantity: number }
```

`cut` is entered before `accessories`: while the order has a `cut` stage with no output, an accessory
number is refused with `cut_not_entered`. The accessory target is the `cut` running total, or the order
quantity when the plan has no `cut` stage. An accessory total above that target is refused with
`accessory_above_cut`.

A `prepaid` or `postpaid` sales order with `orderReceivable` above zero refuses an accessory number with
`gate2_receivable_unpaid`, and the accessories card waits in its waiting row under `Chờ tất toán`. A
`credit` order passes. A stock work order has no sales line and is never gated.

### Stage correction

`POST /api/production/orders/:id/stages/:stage/correct` lowers a stage's running total. A value above
the stored total is refused with `invalid_quantity`. Lowering `cut` below the reported `accessories`
total is refused with `cut_below_accessories`. The terminal stage's difference posts one compensating
`sales_line_ledger` update, so sales bills the corrected output.

```ts
StageCorrectInput = { quantity: number }
```

### Stage completion

`POST /api/production/orders/:id/stages/:stage/complete` is the explicit tick. It needs a running total
above zero (`stage_has_no_output` otherwise) and one scrap weigh, including an explicit zero
(`missing_scrap_weigh` when the kind is absent). The tick stores `done_at`, `scrap_kind`, and
`scrap_micros` on the stage row, posts one `scrap_in` when the weight is above zero, and refuses every
later number or tick on that stage with `stage_done`. The card stays on the board under its column in the
doing row with a `Xong` badge until the order closes, so `Đóng lệnh` stays reachable.

```ts
StageCompleteInput = {
  scrapKind: "blown_plastic" | "laminated_film" | "mono_film";
  scrapQuantity: number;
}
```

An accessory tick on a `prepaid` or `postpaid` order with a receivable is refused with
`gate2_receivable_unpaid` before anything is written.

### Order flags

`POST /api/production/orders/:id/priority` takes `{ priority: boolean }`, applies to every card of the
order, and writes one `change_log` row (`field = priority`, `before`/`after` `0` or `1`). `POST .../pause`
takes a non-empty `{ reason }` and writes one `change_log` row (`field = pause`); `POST .../resume` clears
it and writes the closing row. A paused order refuses every stage number, correction, and tick with
`order_paused`, and every card drops to its waiting row under a `Tạm dừng` badge with the reason.

### Board

`GET /api/production/board`

Only `ready` and `in_progress` work orders reach the board. `draft`, `done`, and `cancel` carry no card,
so drafts are hidden and there is no done column. One card exists per stage of the order's plan, so the
same order can sit in two columns at once and every card repeats the same `orderCode`. A closed stage
keeps its card in the doing row with `done = true`. A card with no output sits in `waiting`; a card with
output sits in `doing`; a paused or money-blocked card sits in `waiting`. Priority cards come first, then
the oldest order, and a done card sorts below an open one.

```ts
ProductionBoardView = {
  columns: StageColumn[];
}

StageColumn = {
  stage: "laminate" | "cut" | "accessories";
  waiting: StageCard[];
  doing: StageCard[];
}

StageCard = {
  id: string;                      // the work order id
  orderCode: string;               // SX-YYMM-NNN, the same on every card of the order
  stage: "laminate" | "cut" | "accessories";
  productName: string;             // short name
  customerName: string | null;     // null on a stock work order
  quantity: number;
  unit: string;
  outputQuantity: number;          // the one running total
  targetQuantity: number | null;   // the cut total on accessories, null elsewhere
  done: boolean;                   // the stage took its completion tick
  priority: boolean;
  paused: boolean;
  pauseReason: string | null;
  awaitingSettlement: boolean;     // accessories held by a receivable
  createdAt: string;               // ISO 8601
}
```

### Options

`GET /api/production/options`

Only a confirmed line whose product carries an active BOM is offered. `single_film_pouch` lines and a
`laminated_pouch` line with no route are absent. `stockProducts` holds the stocked `tui_ngcs` products
with an active BOM. `materials` holds every active non-scrap material, for a supplementary issue.

```ts
ProductionOptionsView = {
  salesOrders: SalesOrderOption[];
  stockProducts: StockProductOption[];
  materials: MaterialOption[];
}

SalesOrderOption = {
  id: string;
  code: string;
  customerName: string;
  lines: {
    id: string;
    productId: string;
    productName: string;
    productGroup: string;
    quantity: number;
    unit: string;
    route: string | null;
  }[];
}

StockProductOption = {
  id: string;
  name: string;
  productGroup: string;
  unit: string;
  bomLines: { materialId: string; name: string; unit: string; quantity: number }[];
}

MaterialOption = {
  id: string;
  name: string;
  unit: string;
  group: string | null;
  kind: string | null;
}
```

### Work order drawer

`GET /api/production/orders/:id`, and the answer of every write handler.

```ts
WorkOrderView = {
  id: string;
  code: string;
  state: "draft" | "ready" | "in_progress" | "done" | "cancel";
  origin: "sales" | "stock";
  productId: string;
  productName: string;
  salesOrderLineId: string | null;
  productGroup: string;
  printType: string;
  route: string | null;
  note: string | null;
  unit: string;
  quantity: number;
  producedQuantity: number;        // the terminal stage's running total
  salesOrderCode: string | null;
  customerName: string | null;
  reworkOfCode: string | null;
  priority: boolean;
  paused: boolean;
  pauseReason: string | null;
  awaitingSettlement: boolean;
  createdAt: string;
  approvedAt: string | null;
  doneAt: string | null;
  materials: WorkOrderMaterialView[];
  stages: WorkOrderStageView[];
  issues: WorkOrderIssueView[];
  history: WorkOrderHistoryView[];
  allStagesDone: boolean;
  canApprove: boolean;
  canClose: boolean;
  canCancel: boolean;
}

WorkOrderMaterialView = {
  id: string;
  materialId: string;
  name: string;                    // short name
  unit: string;
  plannedQuantity: number;
  issuedQuantity: number;
  returnedQuantity: number;
}

WorkOrderStageView = {
  id: string;
  stage: "laminate" | "cut" | "accessories";
  sequence: number;
  outputQuantity: number;
  targetQuantity: number | null;
  done: boolean;
  doneAt: string | null;
  scrapKind: "blown_plastic" | "laminated_film" | "mono_film" | null;
  scrapQuantity: number | null;
}

WorkOrderIssueView = {
  id: string;
  kind: "issue" | "issue_return";
  name: string;
  unit: string;
  quantity: number;                // signed
  note: string | null;
  createdAt: string;
}

WorkOrderHistoryView = {
  field: string;                   // priority or pause
  before: string | null;
  after: string | null;
  reason: string | null;
  at: string;                      // ISO 8601
}
```

## 4. Stock and state effects

* `draft → ready` on approve posts one `issue` ledger row per BOM line at once, with no reservation. An
  insufficient balance refuses the whole approve with `insufficient_raw_material` and the order stays
  `draft`.
* A supplementary issue posts one `issue` row as soon as the shortage appears, while `ready` or
  `in_progress`.
* A stage number writes the stage row only. It posts no stock movement and no per-day row.
* A completion tick posts one `scrap_in` row per stage for its weighed kind when the weight is above
  zero, against the active `scrap` material of that kind, in `van_phat`, in `kg`. A zero weigh stores the
  explicit zero and posts no ledger row, because the ledger forbids a zero quantity.
* `close` is allowed once every stage is done. It posts one `issue_return` per material for the unused
  quantity (`issued - required(produced)`, never below zero), moves the order to `done`, and removes every
  card.
* `cancel` is allowed on `draft`, or on `ready` before any stage reports output. The `ready` cancel posts
  the same atomic `issue_return` for every issued quantity. A reported stage refuses with
  `work_order_has_output`.
* Every movement is one ledger row with `reference_type = 'work_order'` and the work order id as
  `reference_id`, stamped on its own date. The stock card reads them in the order they happened.

## 5. Line settlement

Sales owns one ledger row per sales line, `sales_line_ledger`, holding `produced_micros` and
`open_work_orders`. Production never writes that table directly. It calls
`recordLineProductionStatement` in `src/modules/sales/public.ts`, which returns a prepared statement
that goes into the same `env.DB.batch` as the work order change, so the work order and the line row
commit or roll back together.

| Work order event | Line change |
| :--- | :--- |
| `POST /api/production/orders` on a sales line | `{ kind: "open" }`, one more open work order |
| A terminal stage number or correction | `{ kind: "output", deltaMicros }`, produced moves by the running-total difference |
| `close` | `{ kind: "close" }`, one fewer open work order, produced keeps the reported output |
| `cancel` | `{ kind: "close" }`, one fewer open work order, produced adds nothing |

The terminal stage is `cut` for `laminated_pouch` and `tui_ngcs`, and `laminate` for `laminated_roll`.
The counts are recomputed from the work orders on the line before the change, so the row heals itself if
an older work order predates the ledger. `sales_line_ledger` is backfilled once from `work_order` in
`drizzle/0043_sales_line_ledger.sql`.

Sales bills `settled_qty = produced` whenever `produced > 0`, otherwise `ordered_qty`. A production
line's produced quantity is the terminal stage output summed across every work order on the line, so a
short run bills short and an overrun bills the overrun. Gate 2 reads `order_receivable` under that same
bill. `amount_to_collect`, `order_receivable`, and `refundDue` then follow the existing money formulas
with no manual action. A short run is not an overpayment case.

## 6. Migration

`drizzle/0044_production_stage_board.sql` creates `work_order_stage` and `work_order_flag`, backfills one
flag row per order, and folds every existing `work_order_step` row into a stage row. `laminate` and `cut`
carry their reported output, tick, and scrap. The three accessory steps fold into one `accessories` row
whose total is the largest reported accessory count, because the three run over the same cut bags; no
step row is deleted and no reported number is lost. A completed accessory stage carries the summed scrap
weigh of its three steps.
