# v3 policy

Status: 2026-11-03. Business owner: Huy. Technical detail: decided with the agent.
This file owns **code shape**: modules, imports, writers, and the checks that enforce them. It owns no
business rule, name, or history; those live in `docs/business/`,
[`glossary.md`](business/glossary.md), and [`decisions.tsv`](decisions.tsv).

## 0. What v3 is

A new build. Not a refactor of v2, not a copy of v2 files. v2 is evidence only.
ERPNext v16 and Frappe v16 are read for document shape, stock ledger, and job card. Their code never runs here.

## 1. Stack

Chosen 2026-11-03: Cloudflare Workers + Static Assets, D1, R2, better-auth, Drizzle, Vite + React + TypeScript.
Versions, free-tier limits, and vendor skills live in [`tech/stack.md`](tech/stack.md). A second runtime,
database, or UI framework needs a decision row.

## 2. Module shape

One module = one directory = one owner.

```
src/modules/<name>/
  manifest.ts   name, depends[], ownedTables[], routes[], roles[], docPath
  schema.ts     tables owned by this module
  model/        pure TypeScript: types, invariants, calculators
  service/      database reads and writes, transactions, sequences
  views/        React screens
  public.ts     the only surface another module may import
```

`model/` imports no React, HTTP, database, or other module.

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
- **S6** One business rule, one home. State it once; every other mention is a link.
- **S7** One path. Each recurring action has one route through the code. A second path is a defect.
- **S8** No shared grab-bag. A helper lives in the module that owns its concept; it moves to `platform` only
  when a second module needs it and it carries no business rule.
- **S9** An exception is a decision. Disabling a check, or adding a module-level exception, needs a row in
  `docs/decisions.tsv` that names the condition for removing it.

### Forbidden

- **F1** No `useEffect` to synchronize state or compute a value that render can derive. A page fetch uses the
  route loader; a write runs in the event that causes it.
- **F2** No narrative comments. A comment that cites the doc section the code implements is allowed.
- **F3** No deep import: `modules/x/...` from outside `x` fails the build.
- **F4** No database access from `views/`.
- **F5** No `@ts-ignore`, `eslint-disable`, or skipped test to make a check pass.
- **F6** No second writer for a derived value. Balance is computed from its ledger, never stored twice. The
  list lives in [flow.md §2](business/flow.md#2-line-quantities),
  [money.md §1](business/money.md#1-customer-money-and-settlement), and
  [supply.md §6](business/supply.md#6-inventory).

### Enforcement

- **E1** Every rule above becomes a check that fails: import-boundary script, lint rule, or test. A rule with
  no check is a comment until the check exists.
- **E2** A rule broken twice becomes a fixed check, not a longer prompt.

## 4. Where a rule lives

| Kind | Home |
| :--- | :--- |
| business rule | the owning file in `docs/business/` |
| name, code, label | `docs/business/glossary.md` |
| module boundary, import, writer | this file |
| decision and history | `docs/decisions.tsv`; the archive only answers why |
| platform fact, version, vendor skill | `docs/tech/stack.md` |
| feature order and done-when | `docs/FEATURES.md` |
