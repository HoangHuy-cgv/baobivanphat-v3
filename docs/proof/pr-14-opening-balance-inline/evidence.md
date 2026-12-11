# PR-14 evidence — Option A opening-balance inline editor

Base: `main`. Branch: `feat/opening-balance-inline`. Head: see PR.

## What changed

- `src/modules/money/views/accounts/Table.tsx` — the accounts table keeps the
  opening balance as plain text in the `Số dư đầu kỳ` column, with a small
  `Sửa` button in that cell (director/accountant only, same `canSetOpening`
  gate). Only clicking `Sửa` reveals the inline editor row; clicking it on a
  collapsed account also expands that account. The editor now reads `Số dư
mới` for the amount and `Lý do thực hiện` for the reason (was the column
  label repeated and `Lý do hủy`), the reason placeholder is a real example
  `VD: kiểm kê đầu năm` (was a copy of the label), both inputs carry
  `autoComplete="off"` and no `name`, and the actions are `Lưu` / `Hủy`.
  `Hủy` closes the editor, resets the amount to the current balance, clears
  the reason, and saves nothing. The save payload (`set-opening-balance`,
  amount, trimmed reason or null), the error strip via `moneyErrorLabel`,
  and every existing `data-testid` are unchanged; one new testid
  (`money-opening-edit-<account>`, `money-opening-cancel-<account>`).
- `src/modules/money/views/money.css` — the value + `Sửa` pair wraps inside
  its cell (`opening-cell-inner`) so the button stays clickable at 390px
  (measured: without the wrap, the mobile drive timed out with the cell
  intercepting the click); small ghost-button sizing for `Sửa`.
- `src/labels/labels.ts` + `docs/business/glossary.md` — additive only:
  `field/opening_balance_amount` = `Số dư mới`, `field/change_reason` =
  `Lý do thực hiện`, regenerated with `pnpm labels` (diff = 2 added labels;
  `action/save` = `Lưu` and `action/cancel` = `Hủy` already existed and are
  reused). `action/set_opening_balance` stays in the registry, unused here.
- `tests/e2e/money-opening-balances.spec.ts` — pins the new behavior: form
  hidden until `Sửa`, reason empty on open, reason label `Lý do thực hiện`
  (never `Lý do hủy`), placeholder is the example and differs from the
  label, `autocomplete="off"` on both inputs, cancel discards (reopen shows
  the untouched amount and an empty reason), then the original set + reload
  re-read journey.
- `.agents/skills/verify-baobivanphat-v3/features/money.md` — the
  control-v3 drive for setting an opening balance now clicks
  `money-opening-edit-sacom` first and fills reason `kiểm kê đầu năm`
  (re-measured 2026-12-11, exit 0, see below).

## Counted occurrences of `Số dư đầu kỳ` while editing (measured)

- Before: the expanded form repeated the phrase — amount label `Số dư đầu
kỳ` and save button `Lưu số dư đầu kỳ` — on top of the column header.
- After: the e2e spec counts the rendered table text
  (`money-accounts-table` innerText) while the editor is open and asserts
  exactly 1 occurrence (the column header). The after aria snapshot agrees:
  the form row reads `Số dư mới 0 Lý do thực hiện Lưu Hủy` with zero
  occurrences of the phrase.

## Measured gates (same surface, this worktree)

- `pnpm check:fast` — 16/16 pass, exit 0 (run again after the evidence file
  was added; see PR body).
- `pnpm exec vitest run` (labels + money views/service set:
  `control-v3-perf-labels`, `ui-p1-a11y-forms`, `opening-balances`,
  `money-invariants-property`) — 4 files, 71 tests pass, exit 0.
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/money-opening-balances.spec.ts`
  — 1 passed, exit 0.
- Feature drive (the updated `money.md` line, `--isolated`):
  `control-v3 snapshot "/money?tab=accounts" --phone 0901000002
--click money-account-row --click money-opening-edit-sacom --fill
money-opening-amount-sacom=2000000 --fill
money-opening-reason-sacom="kiểm kê đầu năm" --click
money-opening-save-sacom --expect-text "2.000.000" --expect-text
"Số dư đầu kỳ" --before` — exit 0.

## Screenshots (before / after, same surface)

Local originals in `/tmp/out-baobivanphat-deslop-exec/pr-14/`:

- `before-desktop.png` (1920×1080, main) — expanded account shows the old
  form: `Số dư đầu kỳ` amount label, `Lý do hủy` label + placeholder copy,
  `Lưu số dư đầu kỳ` button.
- `after-desktop.png` (1920×1080) — `Sửa` buttons in the opening column;
  editor open with `Số dư mới`, `Lý do thực hiện`, placeholder
  `VD: kiểm kê đầu năm`, `Lưu` / `Hủy`.
- `before-mobile.png` (390×844, main) — old form row on the narrow screen.
- `after-mobile.png` (390×844) — editor opened via `Sửa` on the narrow
  screen, `Lưu` / `Hủy` visible.

## Boundaries held (measured)

- One PR off `main`, not merged, no auto-merge. Cash CAS sites, the sign-in
  factory photo, and `.cloudflare/state` untouched: every run used
  `--isolated` per-run state or the disposable `state-e2e`; the main
  checkout stayed clean on `main`.
- No `.log` files committed under `docs/proof/`.

## Unverified / residual

- GitHub CI on this PR: not observed at open time (single local check, no
  polling).
- Chrome autofill itself: inferred from `autoComplete="off"` + no `name`
  attribute (asserted as attributes in e2e); a real autofill attempt in
  Chrome was not driven.
- The mobile table still scrolls horizontally (pre-existing); the editor
  row wraps with the scroll like the old form did.
