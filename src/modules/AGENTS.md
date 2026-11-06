# Modules Architecture Policy

Status: 2026-11-04. Technical architecture decided with the agent.
This file governs **code shape, boundaries, and mechanical constraints** for all feature modules under `src/modules/`.

## 1. Stack & Runtime
- Cloudflare Workers + Static Assets, D1 (SQLite), R2, better-auth, Drizzle ORM, Vite + React + TypeScript.
- A second runtime, database, or UI framework requires a decision row.

## 2. Module Shape
One module = one directory = one owner.

```
src/modules/<name>/
  manifest.ts   name, depends[], ownedTables[], docPath
  routes.ts     reserved file: HTTP route table, discovered by api/index.ts
  entry.tsx     reserved file: browser route table, discovered by app/main.tsx
  schema.ts     database tables owned by this module
  model/        pure TypeScript: domain types, invariants, calculators (no React, no DB, no HTTP)
  service/      database reads/writes, transactions, sequences
  views/        React screens (route loaders, action handlers)
  public.ts     the ONLY surface another module may import
```

`routes.ts` and `entry.tsx` are reserved names: `api/index.ts` and `app/main.tsx` glob them into their tables, so a new route adds files inside one module and edits no shared root. `scripts/check-routes.mjs` fails on a missing `routes.ts`, a duplicate route, a manifest `routes`/`roles` copy, or `docs/MAP.md` disagreeing with the route tables.

| Module | Owns |
| :--- | :--- |
| `access` | employees, roles, permission matrix, screen access |
| `catalog` | partners, products, materials, print tools |
| `sales` | sales orders, lines, order history, quantity lock |
| `purchase` | purchase orders, receipts, supplier returns |
| `print` | print jobs, dispatch, return, write-off |
| `production` | work orders, job cards, step reports, kanban |
| `delivery` | deliveries, delivery lines, proof photos |
| `inventory` | stock ledger, stock balance, adjustments, scrap, print tool location |
| `money` | cash vouchers, wallet, allocations, refunds, payables |
| `platform` | auth, codes, attachments, change log |

## 3. Dune Architectural Rules

| id | rule | enforced by |
| :--- | :--- | :--- |
| **S1** | Every file of a feature lives strictly in that feature's module directory. | `node scripts/check-boundaries.mjs` |
| **S2** | A module declares every external module it imports in `manifest.depends`. | `node scripts/check-boundaries.mjs` |
| **S3** | Another module is reachable only through its `public.ts`. | `node scripts/check-boundaries.mjs` |
| **S4** | Only a module's `service/` writes that module's database tables. | — |
| **S5** | `depends` must be acyclic; a cycle is a design error, not a merge conflict. | `node scripts/check-boundaries.mjs` |
| **S6** | One business rule, one home in `docs/business/`; every other mention is a real link. | — |
| **S7** | One path: each recurring action has one route; a second path is a defect. | `node scripts/check-routes.mjs` |
| **S8** | A helper lives in the module owning its concept; `platform` only on a second module's need, carrying no business rule. | — |
| **S9** | An exception is a decision: a `docs/decisions.tsv` row; a full replacement deletes the earlier row, a partial one names the part; an allowlist row carries entry, reason ≥10 characters, owner, expiry or `-`. | `node scripts/check-allowlists.mjs`, `qsv validate docs/decisions.tsv` |
| **S10** | One UI kit, Vietnamese labels: kit in `platform/views` via `platform/public.ts`, styled by `platform/views/kit.css`; no other module defines a kit component (drawer, table, toolbar, search, strip, pagination), restates a kit selector, or copies a kit style under another prefix; UI text Vietnamese, an API code only inside `<code>` or a `data-*` beside its Vietnamese label, never bare. | `node scripts/check-ui-kit.mjs` |
| **F1** | No `useEffect`: loaders fetch, event handlers mutate; no state sync or derived values. | eslint (`no-restricted-syntax`) |
| **F2** | No AI narrative comments; a comment cites an exact business-spec section. | eslint (`house/no-comments`) |
| **F3** | No deep imports: `modules/x/...` from outside module `x` fails the build. | `node scripts/check-boundaries.mjs` |
| **F4** | No DB access in `views/`: no database instance, no SQL. | `node scripts/check-boundaries.mjs` |
| **F5** | No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` to bypass type checks. | eslint (`house/no-comments`), `tsc` |
| **F6** | No dual writers: a derived value is never stored twice; balances come from ledgers. | — |
| **E1** | Every rule above is enforced mechanically by `node scripts/check-boundaries.mjs`, `node scripts/check-routes.mjs`, `node scripts/check-ui-kit.mjs`, `node scripts/check-allowlists.mjs`, TypeScript compiler, or linter; a `—` row has no check yet. | `node scripts/check.mjs` |
| **E2** | A rule broken twice becomes a fixed mechanical check, not a longer prompt. | — |

## 4. Documentation Mapping

| Kind | Canonical Home |
| :--- | :--- |
| Business rule | The owning file in `docs/business/` |
| Name, code, glossary label | `docs/business/glossary.md` |
| Module boundary & code shape | This file (`src/modules/AGENTS.md`) |
| Architectural decisions | `docs/decisions.tsv` |
| Platform fact, version, stack | `docs/tech/stack.md` |
| Feature order and done-when | `docs/FEATURES.md` |

## 5. UI Baseline Policy (Partner Baseline)

All data-listing views and master screens must strictly conform to the Partner UI Baseline.

Naming and identifier discipline (short-name, full-name, system codes, cylinder exception), the fitted
table, the drawer shell and modes, and the layout tokens live in
[docs/designs/ui-list-drawer-contract.md](../../docs/designs/ui-list-drawer-contract.md), which wins any disagreement.

## 6. Code Size

Measured on physical lines, blanks and comments included. Test files are exempt.

- **C1**: A file is at most 500 lines.
- **C2**: A React component is at most 200 lines.
- **C3**: A function is at most 80 lines.
- **C4**: New behaviour adds a file; it never extends a file already at its limit.
- **C5**: Split on a domain axis (tab, use case, aggregate), never on a line count.

**Enforcement**: `node scripts/check-lines.mjs`, inside `pnpm check`; exit 1 names the file, its size, and its limit.
**Exception**: one row in `scripts/line-budget.allow.tsv` (entry, reason, owner, expires). The line check fails on a row whose file dropped under the limit and on more rows than the budget; `node scripts/check-allowlists.mjs` fails a row with no owner, a reason under 10 characters, or an expired date.
