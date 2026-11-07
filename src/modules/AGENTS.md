# Modules Architecture Policy

## 1. Stack & Runtime

- Target Cloudflare Workers + Static Assets, D1 (SQLite), R2, better-auth, Drizzle ORM, Vite + React + TypeScript.
- Add a second runtime, database, or UI framework only with a decision row.

## 2. Module Shape

Make one module one body of domain knowledge with one owner, not one step in a sequence.

Lay each module out exactly as this tree:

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

Treat `routes.ts` and `entry.tsx` as reserved names: `api/index.ts` and `app/main.tsx` glob them into their tables, so add a new route by adding files inside one module and edit no shared root.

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

Keep a rule only with the check that enforces it; delete the rule with its check.

Turn a rule broken twice into a check, never a longer sentence.

| rule | enforced by |
| :--- | :--- |
| **S1** Keep every file of a feature in that feature's module directory. | `node scripts/check-boundaries.mjs` |
| **S2** Declare in `manifest.depends` every external module the module imports. | `node scripts/check-boundaries.mjs` |
| **S3** Reach another module only through its `public.ts`. | `node scripts/check-boundaries.mjs` |
| **S5** Keep `depends` acyclic; treat a cycle as a design error, not a merge conflict. | `node scripts/check-boundaries.mjs` |
| **S7** Give each recurring action one route through code. | `node scripts/check-routes.mjs` |
| **S9** Record an exception as a `docs/decisions.tsv` row; carry entry, reason ≥10 characters, owner, and expiry or `-` on an allowlist row. | `node scripts/check-allowlists.mjs`, `qsv validate docs/decisions.tsv` |
| **S10** Use one UI kit in `platform/views`, imported through `platform/public.ts` and styled by `kit.css`; define no second kit, restate no selector, copy no style; write UI text in Vietnamese; render an API code only inside `<code>` or a `data-*` beside its label. | `node scripts/check-ui-kit.mjs` |
| **F1** Synchronize no state and derive no value in `useEffect`; fetch in loaders, mutate in event handlers. | eslint (`no-restricted-syntax`) |
| **F2** Write no narrative comment; cite an exact business-spec section in every comment. | eslint (`house/no-comments`) |
| **F3** Deep-import nothing from another module. | `node scripts/check-boundaries.mjs` |
| **F4** Put no database instance and no SQL in `views/`. | `node scripts/check-boundaries.mjs` |
| **F5** Use no `@ts-ignore`, `@ts-expect-error`, or `eslint-disable`. | eslint, `tsc` |

### Not enforced yet

- **S4** Write a module's tables only from that module's `service/`.
- **S6** Keep one business rule in one home in `docs/business/`.
- **S8** Put a helper in the module owning its concept.
- **F6** Never store a derived value twice; derive balances from ledgers.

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

Conform every data-listing view and master screen to the Partner UI Baseline.

Follow [docs/designs/ui-list-drawer-contract.md](../../docs/designs/ui-list-drawer-contract.md) for naming and identifier discipline (short-name, full-name, system codes, cylinder exception), the fitted table, the drawer shell and modes, and the layout tokens; that file wins any disagreement.

## 6. Code Size

Measure size in physical lines, blanks and comments included; exempt test files.

- **C1**: Keep a file at most 800 lines.
- **C2**: Keep a React component at most 300 lines.
- **C3**: Keep a function at most 120 lines.

Enforce with `node scripts/check-lines.mjs` inside `pnpm check`; exit 1 names the file, its size, and its limit.

Allow an exception as one row in `scripts/line-budget.allow.tsv` (entry, reason, owner, expires); make `node scripts/check-lines.mjs` fail a row whose file dropped under the limit and more rows than the budget, and `node scripts/check-allowlists.mjs` fail a row with no owner, a reason under 10 characters, or an expired date.
