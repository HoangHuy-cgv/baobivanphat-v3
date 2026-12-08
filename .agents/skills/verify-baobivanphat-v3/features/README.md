# Feature map

User-POV map of the screens a person touches in Bao Bì Vạn Phát v3. One file per screen: what it is for, how a user reaches it, the exact control-v3 command that drives it, and the gotchas a demo must respect. History: this map replaces docs/FEATURES.md (deleted 2026-12-01); the carrier/tag table is gone, and the `@ID` tags left in tests are history, not proof.

## Preconditions

- `pnpm dev` serves the app at `http://localhost:5173`.
- `node scripts/control-v3.mjs doctor` exits `0` with `usable` true before any drive.
- `DEV_SEED_KEY="$(grep DEV_SEED_KEY .dev.vars | cut -d= -f2)" node .agents/skills/verify-baobivanphat-v3/scripts/fixture-sales.mjs`
- Drive each screen as a role that owns it; anonymous drives pass `--phone none`.

## Driving conventions

- Flag exit behaviour (`--expect-screen`, `--expect-no-text`, `--phone none`, `--before`) lives in [references/helpers.md](../references/helpers.md); prefer `--expect-screen`, since most hubs identify through the sidebar, not a main heading.
- `snapshot` writes a PNG plus an ARIA JSON tree; `console` fails on page errors; `network-log` fails on failed or `4xx`/`5xx` requests.
- Collect evidence under `.audit/evidence/<feature>/` with `--out`; that tree is gitignored, so hand over the CI artifact or the exact file paths.
- Check every sidebar label against its landed screen: `node scripts/control-v3.mjs labels --out .audit/evidence/nav-labels` — exits non-zero naming each mismatch (2026-12-08 run: exit `0`, all 11 routes match, including the new `/delivery` → `Giao hàng`; `/blowing` declares Sổ quỹ and `/blowing-documents` declares Chứng từ and each lands on its documented `Máy thổi` view title).
- Every Driving bullet runs in order on a fresh dev instance (`pnpm dev`, seeded demo data) with no hidden steps: the command names every click, fill, select, and press it performs.
- A step the harness cannot drive is marked `verified-unreachable` with a `Missing:` note naming the blocking condition.

## Proof and skip reporting

- A proof names the command, its exit code, and the artifact path, and pairs the action with the state it produced.
- For a mutation attach the before/after pair, not a single final frame.
- Cross-cutting probes with no single owning screen live outside the rows above: `tests/e2e/ui-tbl-skip-meta.spec.ts` asserts table headers, accessible labels, the skip link, and theme metadata on `/` and `/catalog` (artifacts under `.audit/ui-tbl-skip-meta/`).
- A screen no drive reaches is marked `verified-unreachable` with the reason as a `Missing:` note; work without proof lives in [docs/BACKLOG.md](../../../docs/BACKLOG.md).

## Feature list

- [Sign in](sign-in.md) — `/sign-in` — Đăng nhập — `tests/e2e/first-sign-in.spec.ts`, `tests/e2e/sign-in-lockout.spec.ts`
- [Catalog](catalog.md) — `/catalog` — Danh mục — `tests/e2e/partner-master.spec.ts`, `tests/e2e/partner-authority.spec.ts`, `tests/e2e/product-master.spec.ts`, `tests/e2e/product-bom.spec.ts`, `tests/e2e/material-master.spec.ts`, `tests/e2e/employee-master.spec.ts`, `tests/e2e/print-tool-master.spec.ts`, `tests/e2e/catalog-screen-access.spec.ts`, `tests/e2e/concurrent-edit.spec.ts`
- [Sales orders](sales.md) — `/sales` — Đơn hàng — `tests/e2e/sales.spec.ts`, `tests/e2e/tool-charge.spec.ts`, `tests/e2e/sales-edit-history.spec.ts`, `tests/e2e/offline-graceful.spec.ts`, `tests/e2e/table-csv-export.spec.ts`
- [Quotation requests](quotations.md) — `/quotations` — Xin giá — `tests/e2e/quotations.spec.ts`
- [Purchasing](purchase.md) — `/purchase` — Mua hàng — `tests/e2e/purchase.spec.ts`, `tests/e2e/purchase-drawer-money.spec.ts`, `tests/e2e/purchase-tui-ngcs-guard.spec.ts`, `tests/e2e/purchase-validation.spec.ts`
- [Production](production.md) — `/production` — Sản xuất — `tests/e2e/production-board.spec.ts`
- [Inventory](inventory.md) — `/inventory` + `/delivery` — Kho + Giao hàng — `tests/e2e/inventory.spec.ts`, `tests/e2e/delivery.spec.ts`
- [Money](money.md) — `/money` — Tài chính — `tests/e2e/money.spec.ts`, `tests/e2e/money-opening-balances.spec.ts`
- [Blowing](blowing.md) — `/blowing` — Máy thổi — `tests/e2e/film-trades.spec.ts`, `tests/e2e/blowing-month-close.spec.ts`
