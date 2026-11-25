# Bao Bì Vạn Phát v3

Index only. A rule that matters is enforced by the compiler, ESLint, the module
architecture check, the test suite, or CI. Prose holds only the judgment no check can
hold, and it is written last.

The effort budget is the inverse pyramid. Most effort in the codebase itself: plain
types, a data model that makes bad states impossible, and shared components that own
their rules. Then static analysis: `tsc`, ESLint, `check-architecture.mjs`, unit tests,
CI. Then runtime verification: the Playwright suite and its screenshots. Least in prose.
A rule only a document states is a rule that drifts.

## Commands

- `pnpm check` - the local gate. It runs every step, prints a summary, and exits non-zero if any step failed.
- `pnpm labels` - regenerate `src/labels/labels.ts` from `docs/business/glossary.md`.
- `pnpm test:e2e [spec]` - browser suite. CI runs it on every pull request that changes app code: `src/`, `api/`, `app/`, `public/`, `tests/e2e/`, `drizzle/`, a dependency lock, or a build config. Run the one affected spec locally before pushing.
- `pnpm db:migrate` - apply `drizzle/*.sql` in order to local dev DB.
- `node scripts/control-v3.mjs doctor` - verify dev instance before driving UI.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` - runtime evidence artifacts.

## Boundaries (non-static guardrails)

- Business rules come only from `docs/business/` and `docs/decisions.tsv`; never invent rules in code, and escalate missing fields.
- A decision that binds later work adds one row to `docs/decisions.tsv`, and the reason goes in the same cell as the decision because no check can hold a reason. Before acting, read the last rows so a settled question is not reopened. A one-time cleanup, a CI experiment, or a superseded row stays in git history; a row is kept only when it prevents a repeated mistake, and it names the rule or check that holds the current state.
- Fix only after reproducing a failure (local logs or CI artifact); never patch blindly on non-repro CI runs.
- A behavior change updates the document that owns that behavior (`docs/business/`, `docs/FEATURES.md`).
- UI consistency is owned by the shared components: `Drawer` owns drawer chrome, footer actions, and the print icon; `CatalogTable` owns list wrappers, row rhythm, and column alignment; `SmartDate` owns every rendered date. A new screen reuses the component instead of restating its rules; a screen that copies a wrapper or formats a date by hand is a review defect.
- `.cloudflare/state` holds imported real data that is not reproducible; never wipe it. `.cloudflare/state-e2e` is disposable.
- Never weaken assertions or skip checks.

## Loop & Done

- CI merges: once `check` and `browser` are green, the `merge` job runs `gh pr merge --squash`. A local commit on one disk is not Done; CI green on the PR head is the record, and the browser job uploads its screenshots when it runs.
- The `browser` job starts Playwright only when the diff touches app code. A change to `docs/`, `.github/`, `*.md`, `scripts/`, or a package script finishes without it. An app-code push to main runs the `check` job and deploys; a docs-only or CI-only push is ignored by that workflow, except a docs push that changes `FEATURES.md` or `glossary.md`, which starts `docs-check`; a script-only push checks but does not deploy.
- Green CI is a verdict only when the suite drove the flow. A claim with no assertion is not evidence, and a screenshot with no expected state is a model agreeing with itself.
- One pull request carries one behavior change plus the rows that describe it: its tests, the doc that owns the behavior, its `FEATURES` row, and its tag. A change with no behavior, such as docs, `FEATURES`, glossary, or tags, is one truth-pass pull request. Unrelated behaviors never share a pull request.
- A push to `main` whose every changed file is under `docs/` or ends in `.md` needs no pull request; a push that changes `docs/FEATURES.md` or `docs/business/glossary.md` starts the `docs-check` workflow. Scattered changes to `.github/`, `scripts/`, or a check the docs lane does not cover collect on `chore/housekeeping` and merge as one pull request.

## Pointers (read on demand)

- UI components and module boundaries: `src/modules/platform/views/`, `docs/tech/module-spec.md`
- Labels: `docs/tech/labels.md`, `docs/business/glossary.md`
- Feature map & specs: `docs/FEATURES.md`
- Business rules & decisions: `docs/business/`, `docs/decisions.tsv`
