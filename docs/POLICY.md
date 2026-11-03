# v3 policy

Status: draft 2026-11-01. Business owner: Huy. Technical detail: decided with the agent.
This file is the constitution of `baobivanphat-v3`. Code that contradicts it is wrong, not the file.

## 0. What v3 is

A new build. Not a refactor of v2, not a rebuild that copies v2 files.

| Source | Used for | Not used for |
| :--- | :--- | :--- |
| `frappe/erpnext` v16 + `frappe/frappe` v16 | Data-model vocabulary, document shapes, stock ledger pattern, job-card pattern | Runtime, framework, Python code |
| v2 `docs/business/*.md` | Business logic, after cleaning | Anything that contradicts this file |
| Dune | Module boundaries and enforcement | — |

v3 does not run Odoo or ERPNext. It borrows their data model and nothing else.

## 1. Vocabulary

One word per concept, taken from ERPNext, with the Vietnamese label kept in the UI.
`docs/business/glossary.md` owns the full list; this table is the document-level subset.

| Concept | v3 code name | UI label | ERPNext doctype |
| :--- | :--- | :--- | :--- |
| Sales order | `sales_order` | Đơn hàng | Sales Order |
| Sales order line | `sales_order_line` | Dòng hàng | Sales Order Item |
| Purchase order | `purchase_order` | Đơn mua hàng | Purchase Order |
| Goods receipt | `receipt` | Phiếu nhận hàng | Purchase Receipt |
| Delivery | `delivery` | Phiếu giao hàng | Delivery Note |
| Production order | `work_order` | Lệnh sản xuất | Work Order |
| Work step | `job_card` | Bước làm | Job Card |
| Stock ledger row | `stock_ledger_entry` | — | Stock Ledger Entry |
| Stock balance | `stock_balance` | Tồn kho | Bin |
| Print job | `print_job` | Phiếu gửi in | nearest: Subcontracting Order |
| Cash voucher | `cash_voucher` | Phiếu thu / Phiếu chi | nearest: Payment Entry |
| Print tool | `print_tool` | Công cụ in | nearest: Asset |
| Scrap sale | `scrap_sale` | Bán phế liệu | nearest: Delivery Note + Sales Invoice |

A term in this table may not be renamed without a new row in `docs/decisions.tsv`.

## 2. Module shape

One module = one directory. A module is the only unit of ownership in the repo.

```
src/modules/<name>/
  manifest.ts    name, depends[], ownedTables[], routes[], roles[], docPath
  schema.ts      tables owned by this module
  model/         pure TypeScript: types, invariants, calculators
  service/       database reads and writes, transactions, sequences
  views/         React screens
  public.ts      the only surface another module may import
```

`model/` is pure: no React, no HTTP, no database, no import from another module.

### Modules

| Module | Owns |
| :--- | :--- |
| `access` | employees, roles, permission matrix, screen access |
| `catalog` | customers, suppliers, products, materials, print tools |
| `sales` | sales orders, lines, order history, quantity lock |
| `purchase` | purchase orders, receipts, supplier returns |
| `print` | print jobs, dispatch, return, write-off |
| `production` | work orders, job cards, step reports, kanban |
| `delivery` | deliveries, delivery lines, proof photos |
| `inventory` | stock ledger, stock balance, adjustments, scrap, print tool location |
| `money` | cash vouchers, wallet, allocations, refunds, payables |
| `platform` | auth, sequences, attachments, change log |

## 3. Rules

### Structure

- **S1** Every file of a feature lives in that feature's module directory.
- **S2** A module declares every module it imports in `manifest.depends`.
- **S3** Another module is reachable only through its `public.ts`.
- **S4** Only a module's `service/` writes that module's tables.
- **S5** `depends` is acyclic. A cycle is a design error, not a merge conflict.
- **S6** One rule, one home. A rule is stated in one file; every other mention of it is a link.
- **S7** One path. Each recurring action has one route through the code; a second path to the same effect is
  a defect, not an alternative.
- **S8** No shared grab-bag. A helper lives in the module that owns its concept. It moves to `platform` only
  when a second module needs it and it carries no business rule.
- **S9** An exception is a decision. Disabling a check, or adding a module-level exception, needs a row in
  `docs/decisions.tsv` that names the condition for removing it.

### Forbidden

- **F1** No `useEffect`.
- **F2** No narrative comments. Knowledge goes in `docs/business/` or a decision row. A comment that cites
  the doc section the code implements is allowed.
- **F3** No deep import: `modules/x/...` from outside `x` is a build failure.
- **F4** No database access from `views/`.
- **F5** No `@ts-ignore`, `eslint-disable`, or skipped test to make CI pass.
- **F6** No second writer for a derived value. Balance is computed from its ledger, never stored twice.

### Enforcement

- **E1** Every rule above becomes a check that fails CI: import-boundary script, lint rule, or test.
- **E2** A rule broken twice becomes a fixed check, not a longer prompt.

## 4. Derived values, the only allowed single source

v2 computed twelve money values in one pure module (`src/app/data/derive.ts`, `OrderMoney`). v3 keeps that
idea and states the whole set, because a rule that lists only half the derived values cannot be enforced.

Quantity:

| Value | Truth | Derived from |
| :--- | :--- | :--- |
| Stock on hand | `stock_ledger_entry` | sum of signed quantity |
| Order received quantity | `receipt` rows in `receipt_done` | sum |
| Order delivered quantity | `delivery` rows in `delivery_done` | sum |
| Order produced quantity | the last work step that reported | good output, summed over the work orders of the line |
| Order remaining quantity | locked, or ordered when no lock | minus delivered |
| `quantity_locked` | the line | true when a lock row exists |

Money:

| Value | Truth | Derived from |
| :--- | :--- | :--- |
| `goods` | lines × unit price | sum |
| `tool` | order print-tool lines | sum |
| `order_total` | goods + tool + VAT | computed at `sale` |
| `settlement_goods` | locked quantity × unit price | sum |
| `settlement_total` | settlement goods + tool + VAT | computed at the lock |
| `delivered_goods` | delivered quantity × unit price | sum |
| `delivered_total` | delivered goods + VAT | computed at delivery |
| `amount_to_collect` | order total, then settlement total | switches at the lock |
| `order_paid` | `wallet_allocation` rows | sum |
| `order_receivable` | amount to collect − paid | computed, floor 0 |
| `missing_price` | goods lines | true when any line has no unit price |
| `wallet_balance` | `cash_voucher` + `wallet_allocation` | received − allocated − refunded |

v2 stored `in_qty / out_qty / on_hand_qty / reserved_qty` next to its ledger, and kept a second history
table next to the change log. v3 stores the ledger, one cached balance row that nobody writes by hand,
and one change log.

## 5. Money boundary

v3 keeps the statutory ledger outside the app. It tracks five things and no more:

1. whether a document is invoiced (`invoiced` flag)
2. money received (`cash_voucher`, kind `receive`)
3. money paid (`cash_voucher`, kind `pay`)
4. customer wallet and its allocation to orders
5. receivables and payables

Two origins for cash:

- **automatic** — produced by a document (delivery confirms revenue, receipt of goods opens a payable, refund after short delivery)
- **manual** — a user creates a voucher

No chart of accounts, no double entry, no journal, no trial balance. Anything that needs two sides is out of scope.

### 5.1 Allocation order

Money arriving from a customer is allocated **FIFO**: oldest eligible order first, then the next, remainder to the wallet. The accountant may redirect an allocation to a specific order; the redirect is allowed, the default is FIFO.

### 5.2 Report shape

Reports are shaped so a Vietnamese accounting module can be added later without migrating data.

Target regime: **Thông tư 99/2025/TT-BTC**, issued 2025-10-27, effective for fiscal years starting on or after 2026-01-01, replacing Thông tư 200/2014/TT-BTC. A small enterprise may register **Thông tư 133/2016/TT-BTC** instead; the regime is a per-legal-entity setting with a start date, because applicability follows the fiscal year, not the calendar year.

v3 therefore stores, on every document, the facts a book needs even though v3 renders no book:

| Fact | Book it feeds |
| :--- | :--- |
| Voucher number, date, and a separate sequence per fund or bank account | Sổ quỹ tiền mặt, sổ tiền gửi |
| Cash or bank account on every voucher | same |
| Taxable value and VAT amount per line, rate snapshotted on the document | Sổ theo dõi thuế GTGT |
| Customer or supplier on every money movement, with the document it settles | Sổ chi tiết thanh toán |
| Item, quantity, unit cost, direction on every stock movement | Sổ chi tiết vật liệu, hàng hóa |
| Invoice flag, plus symbol, number, and date when known | e-invoice reconciliation |
| No hard delete on any posted document | books must be reproducible |

Account mapping (131, 331, 111, 112, 1331, 33311, 511, 632, 152, 156) is **not** a v3 column. It belongs to a mapping table owned by the future accounting module, keyed by document type and line type, so v3 launches before that module exists.

## 6. Document root

The sales order is the root. Every other document hangs off it:

```
sales_order
├── sales_order_line
│   ├── receipt            many, per line
│   ├── work_order         many per line, size chosen by QLSX
│   │   └── job_card       one per unskipped work step
│   ├── print_job_line     many, per silk dispatch
│   └── delivery_line      many, per delivery
└── wallet_allocation      many
```

Multiple deliveries, receipts, and work orders per order are the normal case, not an edge case.

Two exceptions, and only two.

A `work_order` has an origin:

- `sales` — built for one order line. Belongs to the tree above.
- `stock` — built to refill inventory for a stocked bulk product (`tui_ngcs`) when the warehouse reports a shortage. It belongs to no sales order: it is issued from stock and its output returns to `stock_balance`.

A `stock` work order never carries accessory steps. Accessories belong to a customer order.

A `scrap_sale` stands alone. It has no sales order, no customer master, no wallet, no route, and no prepaid
gate: it takes scrap out of stock and puts money into the fund
([supply.md §6.1](business/supply.md#61-scrap)).

## 7. Users

| Who | Device | Needs |
| :--- | :--- | :--- |
| Office (director, sales, accountant, workshop manager) | desktop web | full screens, tables, reports |
| Warehouse, technician | phone | draft a receipt or delivery, claim a job card, report good quantity, weigh scrap at the end of a run |

One employee holds at most one role, and floor helpers hold none. A role holds many permissions.
