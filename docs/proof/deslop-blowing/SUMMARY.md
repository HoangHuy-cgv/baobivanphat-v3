# Deslop blowing — proof summary

Branch `deslop-blowing` from `main` (`82dc4132`). Behavior-preserving refactor
of the Máy thổi cash views (`src/modules/money/views/blowing/` + `lens.ts`,
+8/−20): one shared exported `ErrorStrip` (same `strip strip--danger`
`role="alert"` markup via `moneyErrorLabel`), redundant ternaries collapsed
keeping null-when-empty, `sellerText` inlined (same `labelFor` call), dead
`!focus` guard dropped (`focus` is non-nullable in the type). No business rule
touched, no new dependency.

## Proof (all measured on worktree HEAD `63a3134f`, port 5182)

- `pnpm check:fast` — exit `0` (comments, architecture, labels, refusal
  codes, features, binding types, typecheck, lint, build all pass).
- `pnpm exec vitest run tests/unit/ui-page-titles.test.ts
  tests/unit/shell-responsive-nav.test.ts tests/unit/ui-con-tgt-txt.test.ts
  --maxWorkers=2` — 31 passed (view suites covering the touched screens).
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/film-trades.spec.ts
  tests/e2e/blowing-month-close.spec.ts` — exit `0`, 3 passed: Y11 blowing
  documents derive and lock the month close, Y12 film trades copy the sale /
  stock Vạn Phát / refuse a closed month, Y13 film sale reload re-reads the
  stored row and amount.
- `control-v3 snapshot /blowing` — exit `0`; renders `Sổ quỹ` (tabs Tất cả /
  Chờ duyệt / Đã ghi sổ, summary cards, ledger table). Dev ledger is empty
  (`Chưa có dữ liệu`, explicitly asserted via `--expect-text`).
- `control-v3 console /blowing` — exit `0`; 3 messages (vite connecting,
  vite connected, React DevTools info), `pageErrors: []` (measured zero page
  errors; the info-level messages are not errors).
- `control-v3 network-log /blowing-documents` — exit `0`; capture JSON
  contains `requests: []` (measured: the tool recorded no failed or 400+
  request on `Chứng từ Máy thổi` in this run).

## What is inferred, not measured

- No visual change: this refactor renders byte-identical markup by
  construction (shared component, same classes, same labels), so there is a
  single after-capture and no before/after pixel diff. The empty-ledger
  screenshot proves rendering, not data flow; data flow with real rows is
  proven by E2E Y11/Y12/Y13 above (measured pass on seeded state).
- `requests: []` covers the capture window on `/blowing-documents` only; it
  is not a claim about other routes or production traffic.

## Artifacts (`/home/huy/dev/artifacts/baobivanphat-v3/deslop-blowing/`)

- `blowing-snapshot-2026-12-06T08-35-04-081Z.png` (after, `Sổ quỹ` empty
  ledger) + `.json` + `.exit` (`0`).
- `blowing-console-2026-12-06T08-35-09-326Z.json` + `.exit` (`0`).
- `blowing-documents-network-log-2026-12-06T08-35-16-049Z.json` + `.exit`
  (`0`).
