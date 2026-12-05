# Home redirect + money filter removal — proof summary

Branch `feat/home-redirect-sales` from `main` @ `12e280e6`.
Two Sếp-approved items from `wip/ui-nav-inventory-split` (`792911c6`); everything
else from that wip already landed via PR #342 / #365 and is not re-applied here.

## Files changed (5)

- `src/modules/access/views/HomePage.tsx` — `/` navigates to `/sales` for roles
  with access, else falls back to the first available screen (greeting only when
  the role has no screens, e.g. warehouse). h1 stays `sr-only`.
- `src/modules/money/views/MoneyPage.tsx` — removed the `cash_kind` seg-group
  and its now-unused `DIRECTION_FILTERS`/`CashKindFilter` import; status filter
  and compose flow untouched. Lens/API keep `kind` (harmless query param).
- `tests/e2e/first-sign-in.spec.ts` — expects `/sales` + sidebar name after the
  forced password change (accountant has `/sales` access).
- `tests/e2e/money.spec.ts` — Y10 navigates via sidebar after landing on `/sales`.
- `.agents/skills/verify-baobivanphat-v3/features/sign-in.md` — recipe lands on
  `/sales` with the role-fallback note.

No change to `docs/business/` (no rule mentions the home grid or the cash-kind
filter), no BACKLOG row open for these items, `wip/ui-nav-inventory-split` kept.

## Static + unit (local, measured — no raw logs committed)

- `node scripts/check.mjs --fast` → all 10 steps pass.
- `pnpm exec vitest run tests/unit/ui-page-titles.test.ts` → 9 tests pass.

## Targeted e2e (local, measured — `ALLOW_LOCAL_E2E=1`, exit 0 each)

- `first-sign-in.spec.ts` → 1 passed (lands on `/sales` after password change).
- `money.spec.ts` → 8 passed (no cash-kind seg; status filter intact).
- `catalog-screen-access.spec.ts` → 2 passed (warehouse greeting fallback keeps `/`).

## Runtime verification (measured — local 1920x1080 dev snapshots)

- `GET /` as director → route `/`, screen `Đơn hàng` (redirect to `/sales`).
- `/money` as accountant → screen `Tài chính`, zero `cash_kind` seg-group in tree.

## Screenshots (1920x1080, fresh from this branch)

Under `/home/huy/dev/artifacts/baobivanphat-v3/home-sales-money-v1/`:

- `01-home-redirects-to-sales.png` (visiting `/` shows the Đơn hàng screen).
- `02-money-no-cash-kind-filter.png` (`/money` without the Thu/Chi filter).
