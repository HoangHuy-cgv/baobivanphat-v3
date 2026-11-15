# Bao Bì Vạn Phát v3 feature map

This directory is the user-facing verification map for Bao Bì Vạn Phát v3. An agent reads this index before it drives the live app: each screen's route, recipe, and proof command is here, so nothing is guessed. Every screen the app serves today has exactly one entry on this page — a row in the feature table, or a named item in the placeholder list.

## Baseline preconditions

- Start the app on `http://localhost:5173` with `pnpm dev`. Wait until `node scripts/control-v3.mjs doctor` reports `reachable: true`, `browser.available: true`, an empty `schema.pending`, and `usable: true`.
- A non-empty `schema.pending` means the running database is behind `drizzle/`. Stop and report it: `.cloudflare/state` holds imported data that cannot be regenerated, so the dev database is never migrated or reseeded by hand while a flow is being driven.
- The dev database is test data, but it is *the operator's* test data. Create the customers, products, orders, receipts, and payments a flow needs on `5173` through the screen itself, and leave the rows you created where the next reader can reopen them.
- `pnpm test:e2e` starts its own server with its own isolated state, refuses the dev port `5173`, and reseeds five employees plus three baseline print tools, so a spec run never disturbs and never depends on what a live drive left behind.
- The five seeded employees are the only accounts a recipe may assume: `0901000001` Hùng (`Thủ kho`), `0901000002` Lan (`Kế toán`), `0901000003` Bảo (`Giám đốc`), `0901000004` Hồng (`Kinh doanh`), `0901000005` Nam (`Quản lý xưởng`). Every seeded account must change its password on first sign-in.

## Driving conventions

- Start every recipe from its stated preconditions. Navigate through real menus, tabs, buttons, and inputs.
- Address screens by accessible Vietnamese labels, ARIA roles, and stable `data-testid` handles. Never use visual coordinates or CSS classes. Where a screen carries no testid (`/sign-in`, `/change-password`, `/`, `/inventory`, `/luong`), address its controls by label or role instead.
- Run scripted journeys with `pnpm test:e2e <spec-file>`. Inspect one screen or state with `node scripts/control-v3.mjs open|snapshot <route>`.
- Pass `--phone <phone>` whenever behavior depends on the role, and `--phone none` when the screen must be seen signed out (`/sign-in` only).
- Keep every proof artifact after cleanup.

## Proof and skip reporting

- Capture the user action and the saved state it produced. A final frame alone is not proof.
- Pair PNG screenshots with ARIA snapshots under `test-results/evidence/`. Both must show screen identity and values.
- A create or edit needs a second read-only view of the stored value: the reopened drawer and the list row.
- Name the exact entry point you drove. A green spec proves what that spec covers, never a sibling entry point.
- Report a skipped or unreachable path with the exact blocker and the missing prerequisite.
- Two things are not proof: a passing unit test, and a self-report. A screen is proven by a browser capture or a browser spec.

## Feature entry contract

Each feature file opens with an H1 title and one short paragraph about user-visible behavior. Four H2 sections follow in this order:

1. `Sub-features`: one short bullet per observable behavior. Each bullet names an `id` and one sentence.
2. `How to get to it (user POV)`: every menu item, URL, tab, button, and drawer entry point a user uses.
3. `Driving it with Playwright & control-v3`: opens with `Preconditions:`, then labeled action bullets. Each bullet pairs the user input, the exact command, and the observable result. The bullet list ends with `Proof`.
4. `Gotchas`: real behavioral traps, or known gaps between the approved template and the current screen.

Keep implementation internals out of every feature file. That means no database schemas, column names, HTTP endpoints, React or CSS component names, and no engineering stage checklists.

## Features

Each row owns its route. A route appears in exactly one row, and `node scripts/control-v3.mjs maintain` is the authority on which routes exist: it opens `/`, `/sign-in`, and every sidebar screen the signed-in account is offered. Today it prints eight routes — `/`, `/sign-in`, `/catalog`, `/quotations`, `/sales`, `/inventory`, `/money`, `/luong` — and all eight are accounted for below, six in the table and two in the placeholder list. `/change-password` only exists while a password change is forced, so `maintain` never lists it; the first row owns it. If `maintain` prints a route that is in neither this table nor the placeholder list, this page is wrong, not the app.

| Feature | Entry route (user POV) | Recipe | Specs | Drive |
| :--- | :--- | :--- | :--- | :--- |
| Sign in, first password change, home screen, and screen access | `/sign-in`, `/change-password`, `/` | [access-sign-in.md](./access-sign-in.md) | `first-sign-in.spec.ts`, `sign-in-lockout.spec.ts`, `catalog-screen-access.spec.ts` | `pnpm test:e2e tests/e2e/first-sign-in.spec.ts`; `node scripts/control-v3.mjs open /sign-in --phone none` |
| `Danh mục`: partners, products, materials, print tools, employees, settings | `/catalog` | [catalog.md](./catalog.md) | `partner-master.spec.ts`, `partner-authority.spec.ts`, `product-master.spec.ts`, `product-bom.spec.ts`, `material-master.spec.ts`, `print-tool-master.spec.ts`, `employee-master.spec.ts` | `pnpm test:e2e tests/e2e/partner-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product` |
| `Xin giá`: quotation request, workshop pricing, conversion | `/quotations` | [sales-quotations.md](./sales-quotations.md) | `quotations.spec.ts` | `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`; `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open` |
| `Đơn hàng`: draft, receipt, confirmation, route, cancellation | `/sales` | [sales-order-create.md](./sales-order-create.md) | `sales.spec.ts` | `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`; `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open` |
| `Tài chính`: receivables, cash vouchers, `Máy thổi` | `/money` | [money.md](./money.md) | `money.spec.ts` | `pnpm test:e2e tests/e2e/money.spec.ts`; `node scripts/control-v3.mjs snapshot /money --phone 0901000003` |

## Placeholders: a route exists, the flow does not

These two routes open for a role and appear in `maintain`, so they are accounted for here rather than left out. They get no row in the table above, because a row would claim a recipe and a spec the screen does not have.

- **`/inventory` — `Kho & Mua hàng`.** What exists: the screen title. Missing: any receipt, purchase order, or stock list, any control, any drawer, a browser spec, and therefore a recipe. The sidebar keeps the entry because the decision of 2026-11-14 keeps placeholder screens visible; the screen itself promises nothing until the warehouse flow lands. Do not describe a warehouse flow here until one is on the screen.
- **`/luong` — `Công và lương`.** What exists: the screen title, reached from the sidebar for every role. Missing: attendance, shifts, pay periods, any data or control, a browser spec, and therefore a recipe.

## No screen yet

`Sản xuất` (`/production`), `Kho tại xưởng` (`/floor/inventory`), and `Công đoạn máy` (`/floor/job`) have no route and no screen. A role that holds one of them sees a greyed, non-clickable card with that label on `/`, and the sidebar hides it. They leave this list when each earns a route, a screenshot, a spec, and a recipe row above.

## Companion docs

- [cross-cutting-flows.md](./cross-cutting-flows.md) — journeys that hand work from one screen to another. It is not a route row: every route it names is owned by the table above, and it adds no screen of its own.
