# Bao Bi Van Phat v3 feature map

This directory holds the user-facing verification feature map for Bao Bi Van Phat v3. An agent reads this index before driving the live app so it exercises real screens from the user's point of view without guessing routes, labels, or proof rules.

## Baseline preconditions

- Start the app on `http://localhost:5173` with `pnpm dev` and ensure `node scripts/control-v3.mjs doctor` reports `reachable: true`, `browser.available: true`, and `usable: true`.
- Never drive or seed an unverified instance; use `pnpm test:e2e` for isolated clean runs against the five seeded employees (`0901000001` Kho, `0901000002` Kế toán, `0901000003` Giám đốc, `0901000004` Bán hàng, `0901000005` Quản lý sản xuất) and three baseline print tools.
- Never seed or wipe the operator's `5173` runtime state.

## Driving conventions

- Start every recipe from the stated preconditions and navigate through real menus, tabs, buttons, and inputs.
- Prefer accessible Vietnamese labels, ARIA roles, and stable `data-testid` handles over visual coordinates or CSS classes.
- Run scripted browser journeys with `pnpm test:e2e <spec-file>` and inspect single screens or states with `node scripts/control-v3.mjs open|snapshot <route>`.
- Pass `--phone <phone>` whenever behavior depends on user role, and `--phone none` on public screens.
- Preserve all proof artifacts across cleanup.

## Proof and skip reporting

- Capture both the user action and the resulting saved state (not just the last static frame).
- UI proof pairs PNG screenshots and ARIA snapshots under `test-results/evidence/` showing clear screen identity and values.
- Any create or edit proof must verify the persisted value in a second read-only view (reopened drawer, list row, and `Lịch sử sửa`).
- Report skipped or unreachable paths honestly with the exact blocker and missing prerequisite.

## Feature entry contract

Each feature file starts with an H1 title and one short paragraph describing user-visible behavior, followed by exactly four H2 sections in this order:

1. `Sub-features` — one short bullet (`<id>` + one sentence) per observable behavior.
2. `How to get to it (user POV)` — every menu item, URL, tab, button, and drawer entry point a user uses.
3. `Driving it with Playwright & control-v3` — starts with `Preconditions:` followed by labeled action bullets pairing user input, exact command, and observable result, ending with `Proof`.
4. `Gotchas` — real behavioral traps or known open gaps between the approved template and current screen.

Keep implementation internals out of every feature file: no database schemas, column names, HTTP endpoints, React/CSS component names, or engineering stage checklists.

## Features

- [Sign in, lockout, and account unlock](./access-sign-in.md) covers phone sign-in, first-login password change, lockout after failed tries, Director unlock, and screen entitlement refusals.
- [Partner master and role authority](./catalog-partners.md) covers creating and editing customers, suppliers, and dual-role partners, role filtering, payment mode switching, and role-scoped visibility.
- [Product spec and current BOM](./catalog-products.md) covers creating products across the four packaging groups, specification compatibility refusals, lane checks, and maintaining the active material BOM.
- [Materials, print tools, and employees](./catalog-materials-and-tools.md) covers material master entries, customer cylinder tracking by engraving code and location, and employee hiring and offboarding.
- [Sales quotations (`Xin giá`)](./sales-quotations.md) covers requesting pricing for custom or unpriced packaging, workshop unit price and MOQ quoting, rejection/cancellation, and converting priced quotes into orders.
- [Sales order lifecycle (`Đơn hàng`)](./sales-order-create.md) covers creating draft catalog orders, collecting receipt vouchers (`PT`), confirming orders, choosing routes for laminated pouches, editing before execution, and cancelling orders.
