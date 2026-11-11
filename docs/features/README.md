# Bao Bi Van Phat v3 verification map

This directory is the maintained source for verifying the user-facing behavior of shipped screens in Bao Bi Van Phat v3. Read this index before driving the app, then use the matching feature file as the recipe.

`docs/FEATURES.md` is the project-wide acceptance backlog (including modules not yet built). This directory (`docs/features/`) is the live verification feature map for shipped user-facing flows, following Lauren Tan's `pstack` feature-map contract.

## Baseline preconditions

- Start the app at `http://localhost:5173` with `pnpm dev` and apply local D1 migrations (`pnpm db:migrate`).
- Seed the baseline employees (`0901000001` Warehouse, `0901000002` Accountant, `0901000003` Director, `0901000004` Sales) and baseline print tools via `POST /api/dev/seed` (automated by `pnpm test:e2e`).
- Run `node scripts/control-v3.mjs doctor` and require `reachable: true`, `browser.available: true`, and `usable: true`.
- Never drive an instance without health-checking it first.

## Driving conventions

- Start every recipe from the baseline seeded state unless its preconditions say otherwise.
- Prefer ARIA roles, accessible Vietnamese labels, and stable `data-testid` / `data-*-code` attributes over CSS classes or DOM positions.
- Run full end-to-end verification specs with `pnpm test:e2e <spec-file>`.
- Run interactive screen probes and capture ARIA + PNG snapshots with `node scripts/control-v3.mjs open <route>` and `node scripts/control-v3.mjs snapshot <route>`.
- Restore seeded data after a mutation. Do not remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof includes screenshot (`.png`) and ARIA snapshot (`.json`) artifacts under `test-results/evidence/` with the screen identity visible.
- Mutation proof includes a read-only second view of the stored value (reopening the record drawer or checking the list row and change log).
- Report an unreachable path with the attempted command and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order:

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with Playwright & control-v3` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command or stable handle and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

Keep implementation details out of the map. Name only user paths, stable handles, required state, commands, and observable proof.

## Features

- [Sign in, lockout, and account unlock](./access-sign-in.md) covers phone sign-in, mandatory first-sign-in password change, 5-attempt lockout, and Director unlock.
- [Partner master and role authority](./catalog-partners.md) covers creating and editing customers and suppliers, role filters, payment mode in either direction, and role refusals.
- [Product spec and current BOM](./catalog-products.md) covers creating products across all four product groups, pouch matrix validation refusals, the floor lane formula, and one current BOM.
- [Materials, print tools, and employees](./catalog-materials-and-tools.md) covers material master fields, cylinder engraving code tracking, and employee hiring/offboarding.
- [Sales quotations (`Xin giá`)](./sales-quotations.md) covers multi-line custom & unpriced requests, QLSX pricing & MOQ, 15-day expiry, and conversion into catalog `Product` + `draft` `Đơn hàng`.
- [Sales order lifecycle](./sales-order-create.md) covers creating `draft` catalog orders, Gate 1 `PT` deposits, confirming to `Đã chốt`, `Tuyến` switching, confirmed edits with a reason before child documents, and cancellation refusals.
