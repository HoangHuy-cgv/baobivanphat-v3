# Bao Bi Van Phat v3 feature map

This directory is the user-facing verification map for Bao Bi Van Phat v3. An agent reads the index before it drives the live app. The map carries each screen's route and label, so the agent does not guess.

## Baseline preconditions

- Start the app on `http://localhost:5173` with `pnpm dev`. Wait until `node scripts/control-v3.mjs doctor` reports `reachable: true`, `browser.available: true`, and `usable: true`.
- Never drive or seed an instance you have not health-checked. Use `pnpm test:e2e` for an isolated clean run against the five seeded employees (`0901000001` Kho, `0901000002` Kế toán, `0901000003` Giám đốc, `0901000004` Bán hàng, `0901000005` Quản lý sản xuất) and three baseline print tools.
- Never seed or wipe the operator's `5173` runtime state.

## Driving conventions

- Start every recipe from its stated preconditions. Navigate through real menus, tabs, buttons, and inputs.
- Address screens by accessible Vietnamese labels, ARIA roles, and stable `data-testid` handles. Never use visual coordinates or CSS classes.
- Run scripted journeys with `pnpm test:e2e <spec-file>`. Inspect one screen or state with `node scripts/control-v3.mjs open|snapshot <route>`.
- Pass `--phone <phone>` whenever behavior depends on the role. Pass `--phone none` on public screens.
- Keep every proof artifact after cleanup.

## Proof and skip reporting

- Capture the user action and the saved state it produced. A final frame alone is not proof.
- Pair PNG screenshots with ARIA snapshots under `test-results/evidence/`. Both must show screen identity and values.
- A create or edit needs a second read-only view of the stored value: the reopened drawer, the list row, and `Lịch sử sửa`.
- Report a skipped or unreachable path with the exact blocker and the missing prerequisite.

## Feature entry contract

Each feature file opens with an H1 title and one short paragraph about user-visible behavior. Four H2 sections follow in this order:

1. `Sub-features`: one short bullet per observable behavior. Each bullet names an `id` and one sentence.
2. `How to get to it (user POV)`: every menu item, URL, tab, button, and drawer entry point a user uses.
3. `Driving it with Playwright & control-v3`: opens with `Preconditions:`, then labeled action bullets. Each bullet pairs the user input, the exact command, and the observable result. The bullet list ends with `Proof`.
4. `Gotchas`: real behavioral traps, or known gaps between the approved template and the current screen.

Keep implementation internals out of every feature file. That means no database schemas, column names, HTTP endpoints, React or CSS component names, and no engineering stage checklists.

## Features

- [Sign in, lockout, and account unlock](./access-sign-in.md) covers phone sign-in, first-login password change, lockout after failed tries, Director unlock, and screen entitlement refusals.
- [Partner master and role authority](./catalog-partners.md) covers creating and editing customers, suppliers, and dual-role partners, role filtering, payment mode switching, and role-scoped visibility.
- [Product spec and current BOM](./catalog-products.md) covers creating products across the four packaging groups, specification compatibility refusals, lane checks, and maintaining the active material BOM.
- [Materials, print tools, and employees](./catalog-materials-and-tools.md) covers material master entries, customer cylinder tracking by engraving code and location, and employee hiring and offboarding.
- [Sales quotations (`Xin giá`)](./sales-quotations.md) covers requesting pricing for custom or unpriced packaging, workshop unit price and MOQ quoting, rejection/cancellation, and converting priced quotes into orders.
- [Sales order lifecycle (`Đơn hàng`)](./sales-order-create.md) covers creating draft catalog orders, collecting receipt vouchers (`PT`), confirming orders, choosing routes for laminated pouches, editing before execution, and cancelling orders.
