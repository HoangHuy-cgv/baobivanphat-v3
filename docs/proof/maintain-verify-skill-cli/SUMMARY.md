# Maintain verify skill + CLI — proof summary (`chore/maintain-verify-skill-cli`)

Base `main` (`cdb464b`). Full audit of `.agents/skills/verify-baobivanphat-v3/`
(SKILL + 9 feature files + README + references + `fixture-sales.mjs`) and
`scripts/control-v3.mjs` (+ `scripts/control-v3/` lib), then live drives on a
disposable worktree dev server (fresh seed, migrated to 62/62).

## Drift found and fixed (1 real bug)

- `node scripts/control-v3.mjs maintain` aborted exit 1 on a fresh seed: the
  first empty hub (`/quotations`, "Chưa có dữ liệu") tripped the empty-state
  guard, so the command proved nothing. `labels` already passes
  `allowEmpty: true` for the same reason; `maintain` asserts screen identity,
  not row content. Fix: `allowEmpty: true` on both `withScreen` calls in
  `runMaintain` (`scripts/control-v3.mjs`), plus one doc sentence in the
  `maintain` section of `SKILL.md`. Repro before fix: exit 1 at `/quotations`;
  after fix: exit 0 over all 12 entries (10 sidebar screens + `/` + `/sign-in`),
  0 page errors. Prior art: PR #374 documented this same gap as known-unfixed.

## Audited clean (no change)

- All 34 `tests/e2e/*.spec.ts` cited in the map exist; all 70 `--click/--fill/--select`
  testids resolve in `src/` (dynamic `need-row-`/`sales-row-`/`quote-row-`/`po-row-`/
  `inventory-row-`/`receive-qty-input-`/`po-supplier-chip-` prefixes and
  `money-opening-*-sacom` confirmed; `sacom` is the first accounts row, so the
  documented `--click money-account-row` opens its form — verified live).
- All `docs/business` section refs (`flow` §1–§4, `roles` §2/§3.2, `money`
  §1/§1.4/§3.1/§6, `supply` §1–§3, `glossary` §10/§14/§18/§28) exist.
- README "10 routes" claim re-verified: `labels` exits 0, 10/10 match, 0 page errors.
- `check-features.mjs` shape gate passes; `doctor`/`open`/`snapshot`/`console`/
  `network-log`/`session`/`labels`/`measure` help texts match SKILL.md.

## Live evidence (disposable worktree DB; full outputs outside the repo)

- `doctor`: `usable: true`, 0 pending migrations, exit 0.
- Sales draft→confirm journey (`snapshot` + full form verbs + `--before`): exit 0,
  before/after PNG pair.
- Money opening-balance drive (`money-account-row` → sacom form → save): exit 0,
  before/after PNG pair.
- `console` + `network-log`: exit 0 on 9 routes (sales, catalog, purchase,
  production, inventory, money, blowing, blowing-documents, quotations).
- `open`: exit 0 on all 10 hubs + `/sign-in` + `/blowing-inventory`.
- `session` (sales phone): exit 0.
- `maintain` (post-fix): exit 0, 12 entries, 0 page errors.
- `measure` (20 reps each): exit 0 — sales-confirm p50 342 / p75 358
  (needs-improvement), production-board p50 660 / p75 676 (poor), 0 samples past
  limits.
- `pnpm check`: exit 0 (127 files, 1157 tests); targeted
  `tests/unit/control-v3-evidence.test.ts`: 9/9 pass.
- Full command outputs + PNGs:
  `/home/huy/dev/artifacts/baobivanphat-v3/maintain-verify-skill-cli/`
  (also mirrored worktree-local under `.audit/evidence/maintain-verify-skill-cli/`,
  gitignored by design — that mirror is why the first PR body failed CI evidence).

## Unmerged-branch note

`feat/ui-quotation-polish` (20+ commits ahead of `main`: shared screen reads,
purchase gate, quotation views) was not audited here; it needs a re-audit of
the skill once merged.
