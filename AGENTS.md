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

- `pnpm check` - the local gate: comments, architecture, features, dev port, binding types, typecheck, lint, build, unit tests.
- `pnpm test:e2e [spec]` - browser suite. CI runs it on every pull request; run a single spec locally only to reproduce a CI failure.
- `pnpm db:migrate` - apply `drizzle/*.sql` in order to local dev DB.
- `node scripts/control-v3.mjs doctor` - verify dev instance before driving UI.
- `node scripts/control-v3.mjs snapshot|console|network-log --out <dir>` - runtime evidence artifacts.

## Boundaries (non-static guardrails)

- Business rules come only from `docs/business/` and `docs/decisions.tsv`; never invent rules in code, and escalate missing fields.
- A decision that binds later work adds one row to `docs/decisions.tsv`, and the reason goes in the same cell as the decision because no check can hold a reason. Before acting, read the last rows so a settled question is not reopened.
- Fix only after reproducing a failure (local logs or CI artifact); never patch blindly on non-repro CI runs.
- A behavior change updates the document that owns that behavior (`docs/business/`, `docs/FEATURES.md`).
- UI consistency is owned by the shared components: `Drawer` owns drawer chrome, footer actions, and the print icon; `CatalogTable` owns list wrappers, row rhythm, and column alignment; `SmartDate` owns every rendered date. A new screen reuses the component instead of restating its rules, and the module architecture check refuses a screen that reaches around it.
- `.cloudflare/state` holds imported real data that is not reproducible; never wipe it. `.cloudflare/state-e2e` is disposable.
- Never weaken assertions or skip checks.

## Loop & Done

- CI merges: the `merge` job runs `gh pr merge --squash` once `check` and `browser` are green, with no script in between. A local commit on one disk is not Done; CI green plus the `e2e-screenshots-<shard>` artifact is the record.
- A change a verifier can run as a user gets a pull request and that verdict. A change nobody can run, such as a label, a heading, or a comment, needs no pull request of its own and rides with the next change that can be run. Green CI alone is not a verdict, because it never ran the change the way a user does.

## Pointers (read on demand)

- UI components and module boundaries: `src/modules/platform/views/`, `docs/tech/module-spec.md`
- Labels: `docs/tech/labels.md`, `docs/business/glossary.md`
- Feature map & specs: `docs/FEATURES.md`, `docs/features/`
- Business rules & decisions: `docs/business/`, `docs/decisions.tsv`
