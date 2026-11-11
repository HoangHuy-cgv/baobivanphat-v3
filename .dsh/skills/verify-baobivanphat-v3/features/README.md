# Bao Bi Van Phat v3 verification map

This index is the verification skill's entry point for shipped user-facing flows. Read the preconditions and conventions here first, then open the matching User-POV feature file under `docs/features/`. Keep implementation internals (DB columns, HTTP endpoints, React/CSS structures, delivery stages) out of the feature map.

## Baseline preconditions

- The app runs at `http://localhost:5173` (`pnpm dev`). If it is down, start `pnpm dev` and wait. Do not bind another port. `node scripts/control-v3.mjs doctor` reports `usable: true` and `url` is `http://localhost:5173`.
- The operator dev database carries real imported data and refuses seeding (`real_data_present`). Never wipe or seed `.cloudflare/state`.
- Isolated E2E verification runs via `pnpm test:e2e`, which binds its own clean port (refusing `5173`), resets `.cloudflare/state-e2e`, seeds five employees (`0901000001` Kho, `0901000002` Kế toán, `0901000003` Giám đốc, `0901000004` Bán hàng, `0901000005` Quản lý sản xuất) and three print tools with temporary password `VanPhat!2026`, then stops cleanly on exit.

## Driving conventions

- Start every recipe from the baseline seeded state unless its preconditions say otherwise.
- Prefer `data-testid` attributes and Vietnamese accessible names over CSS selectors or DOM position.
- Run automated end-to-end verification with `pnpm test:e2e <spec> [-g "<title>"]`; use `node scripts/control-v3.mjs open|snapshot` to inspect a screen interactively.
- `control-v3` defaults to Director (`0901000003`); pass `--phone` explicitly whenever role differences matter, and `--phone none` for anonymous screens.
- Restore seeded state on disposable instances after mutation, and never delete captured evidence during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof pairs a PNG screenshot and an ARIA snapshot under `test-results/evidence/<feature>/` with the screen identity visible.
- Mutation proof includes a read-only second view of the saved record: reopen the record drawer or inspect the list row and `Lịch sử sửa`.
- Name the exact entry point driven; never report a skipped path as verified through another entry point.
- A green automated spec proves what that spec covers, not sibling unmapped entry points.

## Features

| Feature | Entry route (user POV) | Recipe | Spec | Drive |
| :--- | :--- | :--- | :--- | :--- |
| Sign in, lockout, and unlock | `/sign-in`, `/change-password`, `/catalog` (`Nhân viên`) | [access-sign-in.md](../../../../docs/features/access-sign-in.md) | `first-sign-in.spec.ts`, `sign-in-lockout.spec.ts`, `catalog-screen-access.spec.ts` | `pnpm test:e2e tests/e2e/first-sign-in.spec.ts`; `node scripts/control-v3.mjs open /sign-in --phone none` |
| Partner master and role authority | `/catalog` (`Đối tác`) | [catalog-partners.md](../../../../docs/features/catalog-partners.md) | `partner-master.spec.ts`, `partner-authority.spec.ts` | `pnpm test:e2e tests/e2e/partner-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-partner` |
| Product spec and BOM | `/catalog` (`Sản phẩm`) | [catalog-products.md](../../../../docs/features/catalog-products.md) | `product-master.spec.ts`, `product-bom.spec.ts` | `pnpm test:e2e tests/e2e/product-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product` |
| Materials, print tools, and employees | `/catalog` (`Vật tư`, `Trục in`, `Nhân viên`) | [catalog-materials-and-tools.md](../../../../docs/features/catalog-materials-and-tools.md) | `material-master.spec.ts`, `print-tool-master.spec.ts`, `employee-master.spec.ts` | `pnpm test:e2e tests/e2e/material-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-material` |
| Sales quotations (`Xin giá`) | `/quotations` | [sales-quotations.md](../../../../docs/features/sales-quotations.md) | `quotations.spec.ts` | `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`; `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open` |
| Sales order lifecycle (`Đơn hàng`) | `/sales` | [sales-order-create.md](../../../../docs/features/sales-order-create.md) | `sales.spec.ts` | `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`; `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open` |

## Not yet mapped

- `/inventory`, `/production`, `/money`, `/floor/inventory`, `/floor/job`, and `/me` content are not yet shipped as full user flows. Wait until their UI and end-to-end flows ship before adding recipes here.
