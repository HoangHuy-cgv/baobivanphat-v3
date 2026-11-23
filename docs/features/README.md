# Bao Bì Vạn Phát v3 feature map

This directory is the user-facing verification map for Bao Bì Vạn Phát v3. An agent reads the index before it drives the live app. The map carries each screen's route and label, so the agent does not guess.

## Baseline preconditions

- Start the app and wait until `node scripts/control-v3.mjs doctor` reports `reachable: true`, `browser.available: true`, an empty `schema.pending`, and `usable: true` (the command and the operator port are in [AGENTS.md](../../AGENTS.md)). A non-empty `schema.pending` means the running database needs migration (`node scripts/db-migrate.mjs`) before driving, or screens will fail on missing columns.
- Never drive or seed an instance you have not health-checked. `pnpm test:e2e` is an isolated clean run against the five seeded employees (`0901000001` Kho, `0901000002` `Kế toán`, `0901000003` `Giám đốc`, `0901000004` `Bán hàng`, `0901000005` `Quản lý sản xuất`) and three baseline print tools.
- The build database is test data. Create the customers, orders, receipts, and payments a flow needs
  in order to be driven, through the browser. `pnpm test:e2e` still owns its own state
  directory so a spec run never depends on what a previous drive left behind.

## Driving conventions

- Start every recipe from its stated preconditions. Navigate through real menus, tabs, buttons, and inputs.
- Address screens by accessible Vietnamese labels, ARIA roles, and stable `data-testid` handles. Never use visual coordinates or CSS classes.
- The `pnpm test:e2e` commands in this map and in every recipe name the spec CI runs for that flow. Agents do not run them locally before a PR ([AGENTS.md](../../AGENTS.md)); run one locally only to reproduce a failure CI reported. Inspect one screen or state with `node scripts/control-v3.mjs open|snapshot <route>`.
- Pass `--phone <phone>` whenever behavior depends on the role. Pass `--phone none` on public screens.
- Keep every proof artifact after cleanup.

## Proof and skip reporting

- Capture the user action and the saved state it produced. A final frame alone is not proof.
- CI uploads the final screen of every browser test as the `e2e-screenshots-<shard>` artifact on each PR; read it there instead of capturing your own.
- A create or edit needs a second read-only view of the stored value: the reopened drawer, the list row, and `Lịch sử sửa`.
- Name the exact entry point you drove. A green spec proves what that spec covers, never a sibling entry point.
- Report a skipped or unreachable path with the exact blocker and the missing prerequisite.

## Feature entry contract

Each feature file opens with an H1 title and one short paragraph about user-visible behavior. Four H2 sections follow in this order:

1. `Sub-features`: one short bullet per observable behavior. Each bullet names an `id` and one sentence.
2. `How to get to it (user POV)`: every menu item, URL, tab, button, and drawer entry point a user uses.
3. `Driving it with Playwright & control-v3`: labeled action bullets, one line each, after the shared baseline above. Each bullet pairs the user input, the exact command, and the observable result. The bullet list ends with `Proof`.
4. `Gotchas`: real behavioral traps, or known gaps between the approved template and the current screen.

Keep implementation internals out of every feature file. That means no database schemas, column names, HTTP endpoints, React or CSS component names, and no engineering stage checklists.

## Features

| Feature | Entry route (user POV) | Recipe | Specs | Drive |
| :--- | :--- | :--- | :--- | :--- |
| Sign in, lockout, and unlock | `/sign-in`, `/change-password`, `/catalog` (`Nhân viên`) | [access-sign-in.md](./access-sign-in.md) | `first-sign-in.spec.ts`, `sign-in-lockout.spec.ts`, `catalog-screen-access.spec.ts` | `pnpm test:e2e tests/e2e/first-sign-in.spec.ts`; `node scripts/control-v3.mjs open /sign-in --phone none` |
| Partner master and role authority | `/catalog` (`Đối tác`) | [catalog-partners.md](./catalog-partners.md) | `partner-master.spec.ts`, `partner-authority.spec.ts` | `pnpm test:e2e tests/e2e/partner-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-partner` |
| Product spec and BOM | `/catalog` (`Sản phẩm`) | [catalog-products.md](./catalog-products.md) | `product-master.spec.ts`, `product-bom.spec.ts` | `pnpm test:e2e tests/e2e/product-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product` |
| Materials, print tools, and employees | `/catalog` (`Vật tư`, `Trục in`, `Nhân viên`) | [catalog-materials-and-tools.md](./catalog-materials-and-tools.md) | `material-master.spec.ts`, `print-tool-master.spec.ts`, `employee-master.spec.ts` | `pnpm test:e2e tests/e2e/material-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-material` |
| Sales quotations (`Xin giá`) | `/quotations` | [sales-quotations.md](./sales-quotations.md) | `quotations.spec.ts` | `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`; `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open` |
| Sales order lifecycle (`Đơn hàng`) | `/sales` | [sales-order-create.md](./sales-order-create.md) | `sales.spec.ts` | `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`; `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open` |
| Tài chính & Máy thổi | `/money`, `/blowing` (`Máy thổi`) | [money.md](./money.md) | `money.spec.ts` | `pnpm test:e2e tests/e2e/money.spec.ts`; `node scripts/control-v3.mjs snapshot /money --phone 0901000003`; `node scripts/control-v3.mjs snapshot /blowing --phone 0901000003` |
| Mua hàng | `/purchase` | [purchase.md](./purchase.md) | `purchase.spec.ts`, `purchase-drawer-money.spec.ts` | `pnpm test:e2e tests/e2e/purchase.spec.ts`; `pnpm test:e2e tests/e2e/purchase-drawer-money.spec.ts`; `node scripts/control-v3.mjs snapshot /purchase --phone 0901000003` |
| Kho | `/inventory` | [inventory.md](./inventory.md) | `inventory.spec.ts` | `pnpm test:e2e tests/e2e/inventory.spec.ts`; `node scripts/control-v3.mjs snapshot /inventory --phone 0901000003` |
| Sản xuất | `/production` | [production.md](./production.md) | `production-board.spec.ts` | `pnpm test:e2e tests/e2e/production-board.spec.ts`; `node scripts/control-v3.mjs snapshot /production --phone 0901000005` |
| Cross-cutting journeys | `/quotations` -> `/sales` -> `/money` -> `/catalog` | [cross-cutting-flows.md](./cross-cutting-flows.md) | `quotations.spec.ts`, `sales.spec.ts`, `money.spec.ts`, `product-bom.spec.ts`, `catalog-screen-access.spec.ts` | `pnpm test:e2e tests/e2e/quotations.spec.ts tests/e2e/sales.spec.ts tests/e2e/money.spec.ts` |

The Specs column is derived from [FEATURES.md](../FEATURES.md); a new spec lands in FEATURES first and then in this row.

## Not yet mapped

Two kinds of gap, kept apart on purpose.

Shipped, no recipe yet: none. Every shipped screen has a recipe in the table above; the one placeholder shell below is the exception.


Planned, no business module yet: `Công và lương` (`/me`) still exposes a Stage 1 placeholder shell. A screen leaves this list when its full domain module earns a live UI, a browser spec, a recipe in the table above, and desktop evidence.

