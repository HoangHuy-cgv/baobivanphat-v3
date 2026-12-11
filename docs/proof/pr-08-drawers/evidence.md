# PR-08 drawer deslop — evidence summary

PR: #466 `ui(drawer): segmented chip panels + 5 quotation label fixes (PR-08)`
Branch: `feat/drawer-deslop` · Base: `main` @ `90f0005`
Code head before this evidence fix: `68b0c007524fa0fa7dd16558380ee4980173b304` (measured)

## Why this file exists (measured)

The original PR body cited a local snapshot directory under `.audit/`.
That directory is gitignored (`.gitignore` line 17: `.audit/`), so a fresh
CI checkout does not contain it. The `evidence` job therefore failed:

- Run: https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/48811916787
- Job: `evidence` — `node scripts/check-pr-evidence.mjs` exit 1
- Decisive line: `dòng "Bằng chứng" nêu artifact không tồn tại: .audit/evidence/pr-08-after-quote-desktop`

This tracked summary is the durable replacement target under `docs/proof/`.
No raw log files are committed.

## Done-check (from brief, carried in PR body)

PR-08 opened: chip walls to segmented/select + 5 quotation defects fixed,
drawer PNGs desktop+mobile. Type: `refactor` (behaviour pinned, see below).

## Code change in `68b0c00` (measured from `git show`)

6 files, +228/-100 vs `90f0005`:

- `src/modules/sales/views/sales.css`, `src/modules/money/views/money.css` —
  connected segmented chip panels (`.quote-chip`, `.quote-film-chip`,
  `.money-chip`, `.money-cat-chip`, `.order-choices`) instead of separate
  bordered chips; wrapping labels instead of ellipsis truncation.
- `src/modules/sales/views/QuotationFormDrawer.tsx` — short placeholders
  (`Tên mẫu in tiếp theo…` / `Mô tả sản phẩm…`); submit/edit buttons now use
  `labelFor("action", ...)` instead of hard-coded strings.
- `src/modules/sales/views/MediaThumb.tsx` — native file input visually
  hidden (`.quote-media-file-input`) with a `labelFor("action","choose_photo")`
  pick label (`.quote-media-pick`) inside the upload box, via `useId`.
- `src/labels/labels.ts` — added `action/submit_quotation: "Gửi tính giá"`.
- `docs/business/glossary.md` — glossary row for `action/submit_quotation`
  (no arrow suffix; stores draft as `quotation_state/pending_price`).

## Before/after snapshots (measured inventory, local originals)

Snapshots were captured with `control-v3 --isolated` (PNG + JSON pairs).
The PNG/JSON originals stay in the local gitignored evidence store and are
not committed; the inventory below was verified on disk in this fix pass
(file exists + byte size read directly).

| Case                 | Route                    | Viewport  | Captured (UTC)       | PNG bytes | JSON contains `Chọn ảnh` |
| -------------------- | ------------------------ | --------- | -------------------- | --------- | ------------------------ |
| before-quote-desktop | `/quotations`            | 1920x1080 | 2026-12-11T15:06:11Z | 114716    | no                       |
| before-quote-mobile  | `/quotations`            | 390x844   | 2026-12-11T15:06:35Z | 43998     | no                       |
| before-money-desktop | `/money?compose=receive` | 1920x1080 | 2026-12-11T15:07:35Z | 86929     | —                        |
| before-money-mobile  | `/money?compose=receive` | 390x844   | 2026-12-11T15:07:51Z | 29221     | —                        |
| after-quote-desktop  | `/quotations`            | 1920x1080 | 2026-12-11T15:16:05Z | 109093    | yes                      |
| after-quote-mobile   | `/quotations`            | 390x844   | 2026-12-11T15:16:20Z | 37888     | yes                      |
| after-money-desktop  | `/money?compose=receive` | 1920x1080 | 2026-12-11T15:16:36Z | 85060     | —                        |
| after-money-mobile   | `/money?compose=receive` | 390x844   | 2026-12-11T15:16:53Z | 27263     | —                        |

After-quote JSON also contains `Gửi tính giá`, `Ghi chú xin giá`, and
`Mô tả sản phẩm` (measured by string search in this fix pass).

## Behaviour pin (carried from original PR body, not re-run in this fix pass)

- Pinned unchanged: testids, `aria-pressed` states, draft payloads, submit
  intents; CSS + labels only; MoneyPage KPI logic untouched.
- Reported in the original PR body (label: carried, not re-measured here):
  `pnpm check:fast` 16/16 pass; vitest sales+money views 8 files / 67 tests
  pass; mobile chip click hit-test via control-v3 exit 0.

## CI on the code head (measured before this fix)

`gh pr checks 466` on `68b0c00`: `browser` (4/4) pass, `browser_gate` pass,
`check` pass, `scope` pass, `evidence` fail (missing local artifact only,
see above). This evidence fix changes only this summary + the PR body line;
code behaviour is unchanged.
