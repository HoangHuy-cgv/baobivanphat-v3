# Production API contract (`/api/production`)

The `/production` desktop screen codes against this contract. Business rules live in
[flow.md §3](../business/flow.md); access lives in [roles.md §2 and §3](../business/roles.md).

## 1. Envelope and errors

Every handler answers JSON. A refusal is `{ "error": "<code>" }`. `passwordGuard` covers
`/api/production/*`, so an employee who still has to change the first password is refused before any
handler runs. Every handler also requires the `production` screen (`director`, `workshop_manager`), and
the write handlers check the action named in §2.

| Status | Codes |
| :--- | :--- |
| `401` | `unauthorized` |
| `403` | `no_permission` |
| `404` | `work_order_not_found`, `order_not_found`, `line_not_found`, `product_not_found` |
| `400` | `invalid_origin`, `invalid_quantity`, `invalid_work_order_state`, `invalid_material`, `invalid_step`, `missing_route`, `product_not_saleable`, `insufficient_raw_material`, `negative_stock`, `missing_reason`, `work_order_has_output`, `missing_scrap_weigh`, `no_work_steps`, `scrap_item_missing`, `gate2_receivable_unpaid` |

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
| `POST` | `/api/production/orders/:id/steps/:stepId/report` | screen, `report_work_step` | `StepReportInput` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/steps/:stepId/correct` | screen, `correct_step_report` | `StepCorrectInput` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/close` | screen, `create_work_order` | `{ }` → `{ order: WorkOrderView }` |
| `POST` | `/api/production/orders/:id/cancel` | screen, `cancel_draft_work_order` | `{ }` → `{ order: WorkOrderView }` |

`create_work_order` covers create, draft edit, approve, supplementary issue, and close. The screen and
that action belong to the same two roles, so no extra switch exists.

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
  reworkOfId?: string;         // prior work order whose step was overstated
}
```

The server builds the step plan from the product and route and stores the BOM issue lines from the
current BOM. A product with no BOM, no material line, or no workshop step is refused with
`product_not_saleable` or `no_work_steps`. A `laminated_pouch` line with no route is refused with
`missing_route`.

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

### Step report

`POST /api/production/orders/:id/steps/:stepId/report` closes one open card. `scrap` is mandatory and
carries one entry per scrap kind the card weighed, including an explicit zero; a missing weigh is
refused with `missing_scrap_weigh`. `machine` is the card's machine. The step's good output is in the
product unit.

```ts
StepReportInput = {
  goodQuantity: number;
  machine?: string;
  scrap: { kind: "blown_plastic" | "laminated_film" | "mono_film"; quantity: number }[];
}
```

Reporting the terminal converting step (`cut` for `laminated_pouch` `in_house`, `tui_ngcs`, and a
`stock` run; `laminate` for `laminated_roll`) posts one `production_in` for `goodQuantity` into
`van_phat`. Accessory steps post no product quantity. A cut step whose computed waste is above 2% sets
`wasteWarning`, and the report still posts.

An accessory report (`fit_spout`, `fit_handle`, `fit_tag`) on a work order that belongs to a sales
line is checked against Gate 2 before anything is written. On a `prepaid` or `postpaid` order whose
`orderReceivable` is above zero the whole request is refused `400 gate2_receivable_unpaid` and no
row changes. `orderReceivable` is already computed on the delivered quantity: the produced terminal
output when it is above zero, the ordered quantity otherwise. A `credit` order passes. A stock work
order has no sales line and is never gated. `laminate` and `cut` are never gated.

### Step correction

`POST /api/production/orders/:id/steps/:stepId/correct` lowers a reported step's good output. A value
above the stored one is refused with `invalid_quantity`. When the terminal step is corrected, one
compensating `production_in` row carries the signed difference, so the ledger equals the summed
reported output.

```ts
StepCorrectInput = { goodQuantity: number }
```

### Board

`GET /api/production/board`

One card per work order, newest first. `state` places the card in its column; the board keeps five
columns (`draft`, `ready`, `in_progress`, `done`, `cancel`). `producedQuantity` is the terminal step's
good output, `0` before it reports. `stepsDone` and `stepsTotal` drive the card's progress number.

```ts
ProductionBoardView = {
  orders: WorkOrderCard[];
}

WorkOrderCard = {
  id: string;
  code: string;                    // SX-YYMM-NNN
  state: "draft" | "ready" | "in_progress" | "done" | "cancel";
  origin: "sales" | "stock";
  productName: string;             // short name
  productGroup: string;
  customerName: string | null;     // null on a stock work order
  quantity: number;
  unit: string;
  producedQuantity: number;
  stepsDone: number;
  stepsTotal: number;
  createdAt: string;               // ISO 8601
  wasteWarning: boolean;           // any step above the 2% allowance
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
  producedQuantity: number;
  salesOrderCode: string | null;
  customerName: string | null;
  reworkOfCode: string | null;
  createdAt: string;
  approvedAt: string | null;
  doneAt: string | null;
  materials: WorkOrderMaterialView[];
  steps: WorkOrderStepView[];
  issues: WorkOrderIssueView[];
  allStepsDone: boolean;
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

WorkOrderStepView = {
  id: string;
  step: "laminate" | "cut" | "fit_spout" | "fit_handle" | "fit_tag";
  machine: string | null;
  state: "open" | "done";
  goodQuantity: number;
  scrapRecorded: boolean;
  wasteWarning: boolean;
  reportedAt: string | null;
  scraps: { kind: "blown_plastic" | "laminated_film" | "mono_film"; quantity: number }[];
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
```

## 4. Stock and state effects

* `draft → ready` on approve posts one `issue` ledger row per BOM line at once, with no reservation. An
  insufficient balance refuses the whole approve with `insufficient_raw_material` and the order stays
  `draft`.
* A supplementary issue posts one `issue` row as soon as the shortage appears, while `ready` or
  `in_progress`.
* The terminal step's report posts one `production_in` row. Accessory steps post none.
* A scrap weigh posts one `scrap_in` row per kind with a quantity above zero, against the active
  `scrap` material of that kind, in `van_phat`, in `kg`. A zero weigh stores the explicit zero and
  posts no ledger row, because the ledger forbids a zero quantity.
* `close` is allowed once every step reported. It posts one `issue_return` per material for the unused
  quantity (`issued - required(produced)`, never below zero) and moves the order to `done`.
* `cancel` is allowed on `draft`, or on `ready` before any step reports output. The `ready` cancel
  posts the same atomic `issue_return` for every issued quantity. A reported step refuses with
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
| A terminal step report or correction | `{ kind: "output", deltaMicros }`, produced moves by the good-output difference |
| `close` | `{ kind: "close" }`, one fewer open work order, produced keeps the reported output |
| `cancel` | `{ kind: "close" }`, one fewer open work order, produced adds nothing |

The counts are recomputed from the work orders on the line before the change, so the row heals itself
if an older work order predates the ledger. `sales_line_ledger` is backfilled once from `work_order`
in `drizzle/0043_sales_line_ledger.sql`.

Sales bills `settled_qty = produced` whenever `produced > 0`, otherwise `ordered_qty`. A production
line's produced quantity is the terminal converting output summed across every work order on the
line, so a short run bills short and an overrun bills the overrun. Gate 2 reads `order_receivable`
under that same bill. `amount_to_collect`, `order_receivable`, and `refundDue` then follow the
existing money formulas with no manual action. A short run is not an overpayment case.
* `computed waste` (`theoretical_bags - good_bags`) creates no movement. `closed_qty` is not stored;
  the production quantity is the terminal step's reported good output.
