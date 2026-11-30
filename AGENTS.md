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
- `node scripts/check-refusals.mjs` - one message per refusal code, and a code nothing emits is a label nobody can see. It also holds the shrinking list of codes no test names.
- `pnpm test:e2e [spec]` - browser suite. CI runs it on every pull request that changes app code: `src/`, `api/`, `app/`, `public/`, `tests/e2e/`, `drizzle/`, a dependency lock, or a build config. Run the one affected spec locally before pushing. On the VPS, leave the browser suite to CI: two cores, and its three shards already run there; reproduce a CI failure here only when the artifact does not explain it.
- `pnpm db:migrate` - apply `drizzle/*.sql` in order to local dev DB.
- `node scripts/control-v3.mjs doctor` - verify dev instance before driving UI.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` - runtime evidence artifacts.

## Boundaries (non-static guardrails)

- Business rules come only from `docs/business/` and `docs/decisions.tsv`; never invent rules in code, and escalate missing fields.
- A business rule that binds later work adds one row to `docs/decisions.tsv`, and the reason goes in the same cell as the decision because no check can hold a reason. A row is for a choice the schema, a test, or a check cannot answer; when one of them already answers it, there is no row. Before acting, read the last rows so a settled question is not reopened. A one-time cleanup, a CI experiment, or a superseded row stays in git history; a row is kept only when it prevents a repeated mistake, and it names the rule or check that holds the current state.
- Fix only after reproducing a failure (local logs or CI artifact); never patch blindly on non-repro CI runs.
- A behavior change updates the document that owns that behavior (`docs/business/`, `docs/FEATURES.md`).
- `.cloudflare/state` holds imported real data that is not reproducible; never wipe it. `.cloudflare/state-e2e` is disposable.
- Never weaken assertions or skip checks.

## Loop & Done

- CI merges: once `check` and `browser` are green, the `merge` job runs `gh pr merge --squash`. A local commit on one disk is not Done; CI green on the PR head is the record, and the browser job uploads its screenshots when it runs.
- `check.yml` owns which job a change starts, and `docs-check.yml` the two docs it validates. Read those files; this list is not restated here.
- Green CI is a verdict only when the suite drove the flow. A claim with no assertion is not evidence, and a screenshot with no expected state is a model agreeing with itself.
- One pull request carries one behavior change plus the rows that describe it: its tests, the doc that owns the behavior, its `FEATURES` row, and its tag. A change with no behavior, such as docs, `FEATURES`, glossary, or tags, is one truth-pass change. Unrelated behaviors never share a pull request.
- A push to `main` whose every changed file is under `docs/` or ends in `.md` needs no pull request; a push that changes `docs/FEATURES.md` or `docs/business/glossary.md` starts the `docs-check` workflow.

## PR policy (Huy, 2026-11-28)

- One PR = one verifiable result, one verifier that runs the change like a user. Keep unrelated work out.
- Docs, typos, and comments: push directly to main. Do not open a PR with no verifier.
- CI/workflow: open a PR only when the PR itself is the verifier (a gate change); otherwise push directly.
- A small fix commits to the open branch; do not open a second PR.
- A business rule, a money outcome, a salary or stock policy, or who may do what each gets one PR, and Huy approves the business effect in plain language.
- Schema, migrations, permission enforcement, and money arithmetic are proved by types, checks, and tests that drive each role. No one reads the code to approve them; a failing check is the verdict.
- At most 3 open PRs; warn at 60 PRs/month.
- A PR that changes an interaction (`src/modules/*/views/`, `app/`, `public/`) needs the `ui-reviewed` label. Put the before/after image and one plain sentence in the PR first; Huy adds the label after viewing it, and the merge job waits for it.
- The PR body is a gate, not a formality: `scripts/check-pr-evidence.mjs` fails without the confirmed done-check and one artifact, and fails an interaction PR without the before/after line and its checkbox. A body or label change re-runs only the light jobs, and the merge job re-reads the recorded check runs for the head before it merges.

## Pointers (read on demand)

- UI components and module boundaries: `src/modules/platform/views/`, `docs/tech/module-spec.md`
- Labels: `docs/tech/labels.md`, `docs/business/glossary.md`
- Feature map & specs: `docs/FEATURES.md`
- Business rules & decisions: `docs/business/`, `docs/decisions.tsv`
