# Final Lauren Tan maintenance pass — proof summary

Branch `docs/maintain-verify-skill-final-2026-12-06` from `main` (`9fa49378`,
post-#368–#373). Source wave (9 feature files + README + SKILL + new/changed
specs) plus live pass (11-route console + network-log, labels, sales journey,
`pnpm check:fast`) on a disposable worktree dev server. Three proven map-drift
rows fixed, no product-code touch, no harness touch.

## Drift fixed (3 rows, docs-only)

1. `features/README.md` sales row omitted `tests/e2e/table-csv-export.spec.ts`
   even though `features/sales.md` (header + `sales-csv-export` bullet) proves
   `@CSV1` with it since #370. Row now lists it.
2. `features/money.md` never referenced `tests/e2e/money-opening-balances.spec.ts`
   (new in #371): header said only `money.spec.ts`, and the
   `cash-opening-balance` bullet named no proving spec. Header plus bullet now
   cite the `@Y10` set-and-reload spec.
3. `features/catalog.md` gotcha cited `tests/e2e/concurrent-edit.spec.ts` as if
   it proved the reload notice for partner, material, product, and print-tool
   rows — the spec (`@C9`) drives a partner row only. Gotcha now scopes the E2E
   proof to partner and points at the per-endpoint fresh-200 / stale-409 /
   omitted-token unit tests for material, product, and print-tool.

## Checked and deliberately left alone

- `purchase.md` has no concurrent-edit bullet and `money.md` / `blowing.md`
  have none for vouchers / film sales: those PATCH routes are API-only (no edit
  drawer passes the token; #373 summary says the same), so there is no user-POV
  behavior to map. Not drift.
- `sales` / `quotations` / `production` concurrent-edit bullets name no E2E spec;
  their drawers pass the token and render the notice (source-read), and `@C9`
  proves the shared pattern on screen. Not drift.
- `money.spec.ts` `@Y10` covers the receivables invoiced toggle plus reload;
  the receivables `Số hóa đơn` note input is service-tested, map describes it
  without a false proving citation. Not drift.
- `maintain` exits 1 on a legitimately empty hub (no `--expect-*` passthrough):
  same pre-existing harness gap reported in #367, still reproduce-and-report
  (this run: empty `/sales`, then empty `/quotations` after seeding one order).
  Every screen `maintain` would visit was driven individually with an explicit
  empty-state assertion instead — all exit 0. Harness file
  `scripts/control-v3.mjs` is outside the skill-dir edit scope, so no fix here.

## Live evidence (all saved, worktree-local disposable DB)

- Artifacts: /home/huy/dev/artifacts/baobivanphat-v3/maintain-verify-final-2026-12-06/
  (`doctor-before.json` usable true post-migrate, `doctor-after.json` usable
  true, `check-fast.log`, 11× console JSON+exit, 11× network-log JSON+exit,
  `labels.json` 10/10 routes match, `maintain.json` + `maintain.exit`,
  `sales-journey/` before/after PNG + JSON).
- `node scripts/control-v3.mjs console` exit 0 on all 11 routes
  (`/sales`, `/catalog`, `/quotations`, `/purchase`, `/production`,
  `/inventory`, `/money`, `/blowing`, `/blowing-documents`,
  `/blowing-inventory`, `/sign-in`); empty hubs asserted explicitly with
  `--expect-text "Chưa có dữ liệu"`, except `/production` (board columns carry
  no empty text) and `/catalog` + `/sign-in` (never empty).
- `network-log` exit 0 on the same 11 routes — no failed or 4xx/5xx requests.
- `labels` exit 0, 10/10 routes match (the two Máy thổi rows match with the
  documented declared-vs-title reason).
- Sales create→confirm→`Đã chốt` journey exit 0 on the post-#368/#369 UI
  (`sales-journey/` before/after PNG pair).
- `pnpm check:fast` exit 0 (comments, architecture, labels, refusal codes,
  features, binding types, typecheck, lint, build).
- Main checkout `/home/huy/dev/projects/baobivanphat-v3/.cloudflare/state`
  untouched: the dev server, migrations, and seed ran only in the worktree
  (own `.cloudflare/` + own `.dev.vars`).

## Files

- Fixed: `.agents/skills/verify-baobivanphat-v3/features/README.md`,
  `.agents/skills/verify-baobivanphat-v3/features/money.md`,
  `.agents/skills/verify-baobivanphat-v3/features/catalog.md`
- New: `docs/proof/maintain-verify-final-2026-12-06/SUMMARY.md` (this file)
