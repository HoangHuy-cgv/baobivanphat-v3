# Bao Bi Van Phat v3 verification map

Index of the shipped user-facing flows and how to drive each one. Read this before driving the app, then open the feature's recipe.

The per-feature recipes live in `docs/features/` — that directory is the repo's maintained map (AGENTS.md §5.4), one file per flow with the four sections `Sub-features`, `How to get to it (user POV)`, `Driving it with Playwright & control-v3`, `Gotchas`. This index does not restate them; it adds the run handles this skill needs: entry route, spec file, drive command, proof path. When a flow changes, update `docs/features/` and keep this table honest.

## Baseline preconditions

- The app at `http://localhost:5173` (`pnpm dev`). If it is down, start that. Do not bind another port. `node scripts/control-v3.mjs doctor` reports `usable: true` and `url` is that origin.
- `pnpm dev` carries imported data and refuses `/api/dev/seed` with `real_data_present`. Never wipe it; never seed it.
- A seeded proof runs as `pnpm test:e2e`. That command starts its own server, refuses 5173, and stops the server when the run ends. Its fixture is 5 employees (`0901000001` Warehouse, `0901000002` Accountant, `0901000003` Director, `0901000004` Sales) and 3 print tools, temporary password `VanPhat!2026`. No customers, products, or materials.

## Driving conventions

- Start every recipe from the seeded baseline unless its preconditions say otherwise.
- Prefer `data-testid` attributes and Vietnamese accessible names over CSS classes or DOM position.
- Run a flow's own spec with `pnpm test:e2e <spec> [-g "<title>"]`; use `control-v3 open|snapshot` to look at a screen without a spec.
- `control-v3` defaults to the Director (`0901000003`); pass `--phone` whenever the role is the point of the run, and `--phone none` for anonymous screens.
- Restore seeded data after a mutation by running the spec again or re-seeding. Never remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof is a PNG plus an ARIA JSON snapshot under `test-results/evidence/<feature>/`, with the screen identity visible.
- Mutation proof is a second, read-only view of the stored value: reopen the drawer or read the list row and `Lịch sử sửa`.
- Name the entry point you used. Do not report a skipped entry point as verified through a different one.
- A green spec proves that spec. It does not prove the sibling entry points listed in the recipe.

## Features

| Feature | Entry route (user POV) | Recipe | Spec | Drive |
| :--- | :--- | :--- | :--- | :--- |
| Sign in, first password change, lockout, Director unlock | `/sign-in`, `/change-password`, `/catalog` tab `Nhân viên` | [access-sign-in.md](../../../../docs/features/access-sign-in.md) | `first-sign-in.spec.ts`, `sign-in-lockout.spec.ts` | `pnpm test:e2e tests/e2e/first-sign-in.spec.ts`; `node scripts/control-v3.mjs open /sign-in --phone none` |
| Screen entitlement refusal | any screen outside the role's entitlement, e.g. `/catalog` as Warehouse | [access-sign-in.md](../../../../docs/features/access-sign-in.md) | `catalog-screen-access.spec.ts` | `pnpm test:e2e tests/e2e/catalog-screen-access.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000001` |
| Partner master and role authority | `/catalog`, tab `Đối tác` | [catalog-partners.md](../../../../docs/features/catalog-partners.md) | `partner-master.spec.ts`, `partner-authority.spec.ts` | `pnpm test:e2e tests/e2e/partner-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-partner` |
| Product spec and current BOM | `/catalog`, tab `Sản phẩm` | [catalog-products.md](../../../../docs/features/catalog-products.md) | `product-master.spec.ts`, `product-bom.spec.ts` | `pnpm test:e2e tests/e2e/product-bom.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product` |
| Materials, print tools, employees | `/catalog`, tabs `Vật tư`, `Trục in`, `Nhân viên` | [catalog-materials-and-tools.md](../../../../docs/features/catalog-materials-and-tools.md) | `material-master.spec.ts`, `print-tool-master.spec.ts`, `employee-master.spec.ts` | `pnpm test:e2e tests/e2e/material-master.spec.ts`; `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click open-create-material` |
| Sales quotations (`Xin giá`) | `/quotations` | [sales-quotations.md](../../../../docs/features/sales-quotations.md) | `quotations.spec.ts` | `pnpm test:e2e tests/e2e/quotations.spec.ts -g "Q1 Xin giá"`; `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --click quote-create-open` |
| Sales order lifecycle | `/sales` | [sales-order-create.md](../../../../docs/features/sales-order-create.md) | `sales.spec.ts` | `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`; `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open` |

## Not yet mapped

- `/inventory`, `/production`, `/money`, `/floor/inventory`, `/floor/job`, and `/me` content are Stage 4–7 work. Wait until their screens ship before mapping journeys.
