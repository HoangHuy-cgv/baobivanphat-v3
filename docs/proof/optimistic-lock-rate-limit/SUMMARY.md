# Optimistic locking + API rate limiting — proof summary

Branch `feat/optimistic-lock-rate-limit` from `main` (`a25f5c25`). Two
protections, one PR: concurrent-edit safety on every core PATCH edit route,
and worker-safe rate limiting on auth plus mutation traffic.

## Optimistic locking (chống ghi đè khi 2 người sửa cùng một phiếu)

Every PATCH edit route compares the caller-supplied `updatedAt` token with
the stored row and answers `409 {"error":"concurrent_edit"}` when the row
moved after the caller loaded it. An omitted or unparsable token keeps the
old behavior (backwards compatible, existing callers and tests untouched).
Covered routes (11): sales orders, sales quotations, sales tool charges,
catalog partners/materials/products/print-tools, purchase orders, money
draft vouchers, money film sales, production work orders. The employee-role
PATCH is out of scope on purpose: the employee table carries no `updatedAt`
column and the change is a director-only single field.

- Shared helper: `src/modules/platform/service/optimistic-lock.ts`
  (`parseVersionToken`, `isStaleVersion`, `staleEditResponse`), exported
  from `src/modules/platform/public.ts`.
- Refusal code: `refusal/concurrent_edit` (glossary §25) —
  "Dữ liệu đã có người khác cập nhật, vui lòng tải lại rồi thử lại";
  `src/labels/labels.ts` regenerated with `pnpm labels`.
- Timestamps compare at whole-second precision: drizzle/D1 stores
  `timestamp` columns in seconds, and every GET view round-trips the same
  ISO instant the PATCH echoes back (measured with the seed DB). Two
  saves landing inside the same second compare equal; the E2E spec
  forces a second boundary before asserting the 409.
- Edit screens pass the loaded token and render the Vietnamese notice:
  sales order drawer (`OrderEdit` + `edit` intent), quotation drawer
  (`QuotationFormDrawer` + `update-quote` intent), catalog partner /
  material / product / print-tool drawers (hidden `updatedAt` input +
  intent payloads, `ActionStrip` `conflict-notice` branch), production
  drawer (`onSaveMaterials` / `onSaveLaminateTarget` payloads,
  `errorText` mapping, page-level `role="alert"` strip). Sales
  `errorLabel` and money `moneyErrorLabel` map the code to the same
  Vietnamese label. Purchase, money voucher, and film-sale PATCH routes
  have no edit drawer in the UI (API-only); their GET views expose
  `updatedAt` for API consumers.

## API rate limiting (giới hạn tần suất truy cập)

`api/app.ts` carries an in-memory per-client sliding-window limiter in
front of the CSRF check: POSTs to credential endpoints (`/api/auth/*`,
`/api/access/unlock`) share one bucket (60/min), every other unsafe
`/api/*` method shares the mutation bucket (600/min), and reads,
preflights, and dev-only `/api/dev/*` seed/session routes are unlimited
(the dev routes answer 404 outside a dev instance, so no production
attack surface is exempted). Over the limit answers
`429 {"error":"too_many_requests"}` with a `Retry-After` seconds header
plus the standard security headers. `configureRateLimits` /
`resetRateLimits` make the buckets testable; no binding or migration.

- Refusal code: `refusal/too_many_requests` (glossary §25) —
  "Quá nhiều yêu cầu trong thời gian ngắn, vui lòng thử sau".

## Files

- New: `src/modules/platform/service/optimistic-lock.ts` (+
  `optimistic-lock.test.ts`), `tests/unit/rate-limit.test.ts`,
  `tests/e2e/concurrent-edit.spec.ts` (`@C9`).
- Backend: `api/app.ts`, 11 service files (sales `update.ts`,
  `quotations.ts`, `tool-charges.ts`; catalog `partners.ts`,
  `material.ts`, `products.ts`, `print-tool.ts`; purchase `orders.ts`;
  money `voucher-draft-update.ts`, `blowing-sales.ts`; production
  `orders.ts`).
- Views/types: `OrderView`, `QuotationView`, `ToolChargeView` (+ reader),
  catalog `PartnerRow`/`MaterialRow`/`ProductRow`/`PrintToolRow` (+ row
  mappers), `PurchaseOrderView`, money `VoucherView`/`FilmSaleView`,
  `WorkOrderView` (+ view builders); sales/catalog/money/production
  error-label mappings; sales/catalog/production edit payloads.
- Docs: `docs/business/glossary.md` (§25, two rows) + regenerated
  labels; feature map rows in `catalog.md`, `sales.md`, `quotations.md`,
  `production.md` + `README.md` proving-spec list.
- Unit tests added: stale-`409` / fresh-`200` / omitted-token cases in
  the existing per-module suites (sales orders + quotations + tool
  charges, catalog partners + materials + products + print-tools,
  purchase orders, money vouchers + film sales, production work orders).

## Proof (all measured on this branch)

- `pnpm check:fast` — exit `0` (comments, architecture, labels,
  refusal codes, features, binding types, typecheck, lint, build).
- `pnpm exec vitest run` (full unit suite) — 118 files, 1075 tests,
  all pass.
- Targeted suites log: see `check-fast.log` and `targeted-vitest.log`
  in the artifacts dir.
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/concurrent-edit.spec.ts`
  — exit `0`, 1 passed: stale partner save answers 409 +
  `concurrent_edit`, the `conflict-notice` shows the Vietnamese text,
  and the newer saved name survives (no silent overwrite). Log:
  `targeted-e2e.log` in the artifacts dir.
- `control-v3 doctor` — exit `0`, `usable: true` (`doctor.json`);
  `console` + `network-log` on `/catalog` — exit `0`, no errors
  (JSONs in the artifacts dir).
- Visual: `partner-edit-before.png` (edit drawer open, 1920x1080) and
  `partner-edit-after.png` (red Vietnamese conflict banner over the
  reloaded row keeping the newer name, 1920x1080), scripted against a
  local `pnpm dev` instance (`.audit/conflict-shots.mjs`, run log in
  `conflict-shots.json`).

## CI & PR

- PR: HoangHuy-cgv/baobivanphat-v3 `feat/optimistic-lock-rate-limit`
  (see the `Bằng chứng` section of the PR body for the PR number, head
  SHA, and the all-green `synchronize` run: `scope`, `check`,
  `evidence`, `browser` 3/3, `browser_gate`).
- NOT merged: awaiting `checker` PASS via `checkWork`.
