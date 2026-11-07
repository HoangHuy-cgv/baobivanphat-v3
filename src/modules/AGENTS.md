# Modules Architecture Policy

Status: 2026-11-07. The architecture is Lauren Tan's. `principle-model-the-domain` says a module is one
body of domain knowledge, not one step in a sequence; `principle-foundational-thinking` says the data
shape is chosen before the logic. The agent decides the detail inside those, and the operator decides
what gets written here.

## 1. Stack & Runtime
- Cloudflare Workers + Static Assets, D1 (SQLite), R2, better-auth, Drizzle ORM, Vite + React + TypeScript.
- A second runtime, database, or UI framework requires a decision row.

## 2. Module Shape
One module is one body of domain knowledge with one owner. Execution order is not ownership: a module
laid out as load, validate, transform, save is a pipeline wearing a module's name.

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

`routes.ts` and `entry.tsx` are reserved names: `api/index.ts` and `app/main.tsx` glob them into their
tables, so a new route adds files inside one module and edits no shared root.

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

## 3. Architectural Rules

Lauren's test for a rule: "Block it with types, or with a lint or CI check whose error names the fix."
So a rule below is real only because the check beside it fails with a fix named. Delete the check and
the rule goes with it. A rule broken twice becomes a check, never a longer sentence.

| rule | enforced by |
| :--- | :--- |
| **S1** Every file of a feature lives in that feature's module directory. | `node scripts/check-boundaries.mjs` |
| **S2** A module declares every external module it imports in `manifest.depends`. | `node scripts/check-boundaries.mjs` |
| **S3** Another module is reachable only through its `public.ts`. | `node scripts/check-boundaries.mjs` |
| **S5** `depends` is acyclic; a cycle is a design error, not a merge conflict. | `node scripts/check-boundaries.mjs` |
| **S7** Each recurring action has one route through code. | `node scripts/check-routes.mjs` |
| **S9** An exception is a `docs/decisions.tsv` row; an allowlist row carries entry, reason ≥10 characters, owner, expiry or `-`. | `node scripts/check-allowlists.mjs`, `qsv validate docs/decisions.tsv` |
| **S10** One UI kit in `platform/views` through `platform/public.ts`, styled by `kit.css`; no second kit, no restated selector, no copied style; UI text Vietnamese, an API code only inside `<code>` or a `data-*` beside its label. | `node scripts/check-ui-kit.mjs` |
| **F1** No `useEffect` to synchronize state or derive values; loaders fetch, event handlers mutate. | eslint (`no-restricted-syntax`) |
| **F2** No narrative comment; a comment cites an exact business-spec section. | eslint (`house/no-comments`) |
| **F3** No deep imports from another module. | `node scripts/check-boundaries.mjs` |
| **F4** No database instance and no SQL in `views/`. | `node scripts/check-boundaries.mjs` |
| **F5** No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable`. | eslint, `tsc` |

### Not enforced yet

No check exists for these. They are the repeat list: each one either earns a check or gets deleted, and
until then it is a wish, not a rule.

| rule | why it has no check |
| :--- | :--- |
| **S4** Only a module's `service/` writes that module's tables. | needs a write-path scan; not written |
| **S6** One business rule, one home in `docs/business/`. | `check-glossary` covers names, not duplication of rules |
| **S8** A helper lives in the module owning its concept. | a judgment call, not a pattern a script can settle |
| **F6** A derived value is never stored twice; balances come from ledgers. | needs a schema-level ownership map; not written |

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

- **C1**: A file is at most 800 lines.
- **C2**: A React component is at most 300 lines.
- **C3**: A function is at most 120 lines.

**Enforcement**: `node scripts/check-lines.mjs`, inside `pnpm check`; exit 1 names the file, its size, and its limit.
**Exception**: one row in `scripts/line-budget.allow.tsv` (entry, reason, owner, expires). The line check fails on a row whose file dropped under the limit and on more rows than the budget; `node scripts/check-allowlists.mjs` fails a row with no owner, a reason under 10 characters, or an expired date.

Two former rules are gone: one said new behaviour adds a file, the other said split on a domain axis.
Neither ever fired, neither had a check, and the first is implied by C1.
