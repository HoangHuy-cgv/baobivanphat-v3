# Gates

Every enforced rule, with the file and `#needle` that proves it. This file is the rulebook; `AGENTS.md`
states the few things a gate cannot see. `scripts/check-policy.mjs` fails when a citation stops
resolving or has no `#needle`.

| Rule | Checked at |
| :--- | :--- |
| `useEffect` is banned for state sync and derived state; derive in render, act in event handlers | `eslint.config.js#useEffect` |
| Code and tests never import `baobivanphat-v1` or copy v1 `@/app/*` aliases | `eslint.config.js#baobivanphat-v1` |
| Browser code never reads `process.env` | `eslint.config.js#process` |
| App and module code never call raw `fetch()`; use `apiFetch` from `src/modules/platform/public.ts` | `eslint.config.js#apiFetch` |
| Browser views never call raw `response.json()`; decode via `readJson` / `tryReadJson` | `eslint.config.js#readJson`, `eslint.config.js#no-raw-view-json` |
| A module reaches another module only through `<module>/public.ts` for code and `<module>/public.css` for stylesheets | `eslint.config.js#noCrossModuleInternals`, `eslint.config.js#no-cross-module-internals`, `scripts/check-architecture.mjs#public.css-surface` |
| A `.ts`/`.tsx` file under `src/modules` imports a stylesheet only as `<module>/public.css` from its own `entry.tsx` | `scripts/check-architecture.mjs#stylesheet-entry` |
| A published `<module>/public.css` is imported once, from its `entry.tsx`; `src/modules/platform/public.css` is imported once by `app/main.tsx` | `scripts/check-architecture.mjs#stylesheet-loaded` |
| Every published `<module>/public.css` reaches the shipped app: it enters the client build graph, its `@import` chain on disk holds rules, and the emitted `index.html` links a non-empty built stylesheet | `scripts/build-stylesheets.mjs#stylesheets-in-bundle`, `scripts/check.mjs#pnpm build` |
| Design tokens live in `src/modules/platform/public.css`; no other stylesheet declares a custom property | `scripts/check-architecture.mjs#design-tokens` |
| Drawer shell, close, footer, and button tiers live in `src/modules/platform/public.css`; no other module stylesheet styles `.drawer-backdrop`, `.drawer-panel`, `.drawer-header`, `.drawer-header__close`, `.drawer-footer`, or `.button--*` | `scripts/check-architecture.mjs#drawer-chrome` |
| Drawer views never render `"Hủy bỏ"`, dead `.drawer-footer--right`, or `action/close` (`Đóng`) inside `.drawer-footer` | `scripts/check-architecture.mjs#drawer-footer-hygiene` |
| Tests reach another module only through `src/modules/<module>/public.ts` | `scripts/check-architecture.mjs#tests-public-surface` |
| A view never imports `drizzle-orm`, `schema.ts`, or `service/` | `eslint.config.js#drizzle-orm` |
| Pure `model/` never imports views, `.tsx`, or a `public.ts` barrel | `eslint.config.js#Dune 1-way` |
| TypeScript stays strict: no `any`, no unused locals/params, no unchecked index access | `tsconfig.json#noUnusedLocals`, `eslint.config.js#no-explicit-any`, `eslint.config.js#TSAnyKeyword` |
| Modules and screens are discovered, never registered in a root file | `api/index.ts#import.meta.glob`, `app/main.tsx#import.meta.glob` |
| A role opens only its screens | `src/modules/access/model/roles.ts#SCREEN_ACCESS`, `src/modules/access/model/roles.test.ts#screens by role` |
| One employee holds one role | `src/modules/access/service/employee-master.ts#second_role` |
| A shipped flow is proven by a browser spec, not by a report | `scripts/check-features.mjs#shippedSpecs`, `docs/features/README.md#Features` |
| E2E specs import from `tests/e2e/fixture.ts` so pageerror, HTTP 5xx, and console.error guards run automatically, and a spec calls `expectViewportFit` where fit matters | `eslint.config.js#fixture-only`, `tests/e2e/fixture.ts#attachRuntimeGuard` |
| Static lint, types, docs, policy, comments, and architecture run automatically on every commit | `.githooks/pre-commit#pre-commit` |
| Code under `src/`, `app/`, `api/`, `tests/`, and `scripts/`, and every stylesheet, holds no comment; a `#anchor` cited by this table and a toolchain directive (`eslint-disable`, `@ts-expect-error`, `@generated`, triple-slash, shebang) are the only exceptions | `scripts/check-comments.mjs#comments`, `scripts/check.mjs#check-comments` |
| Tests never use `.skip`, `.only`, `.todo`, or `.fixme` | `eslint.config.js#no-test-skip` |
| Every API route declares `access` (`public`, `authenticated`, or `employee`), and `employee` routes are covered by a module password gate | `src/modules/platform/route.ts#route-access`, `api/app.test.ts#employee-route-gates` |
| Every document link, anchor, and repo path resolves, including every path named in the `decisions.tsv` refs column | `scripts/check-docs.mjs#missing anchor`, `scripts/check-docs.mjs#decisions.tsv` |
| Drizzle migrations are hand-written SQL applied in file order, and the worker/client bundles build | `scripts/db-migrate.mjs#migrationFiles`, `scripts/check.mjs#pnpm build` |
| The running database has every file in `drizzle/` applied and every column `src/modules/*/schema.ts` reads | `scripts/control-v3.mjs#schema.pending`, `scripts/control-v3.mjs#schema.missing` |
| Every citation in this file resolves to a real file and `#needle` anchor | `scripts/check-policy.mjs#does not contain` |
| Every row of `docs/FEATURES.md` carries a Status of `shipped` or `planned`; a `shipped` row names one or more specs under `tests/e2e/`, comma separated, each of which exists; and every spec on disk is named by at least one `shipped` row | `scripts/check-features.mjs#SPEC_PATH`, `scripts/check-features.mjs#shippedSpecs`, `scripts/check-features.mjs#shipped` |
| No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` | `eslint.config.js#noSuppressions`, `eslint.config.js#no-suppressions` |
| Every module declares `manifest.ts` forming an acyclic `depends` DAG, every import is declared and every declared edge is imported, and each SQL table has one owner | `scripts/check-architecture.mjs#manifest-owned-tables`, `scripts/check-architecture.mjs#manifest-dag`, `scripts/check-architecture.mjs#manifest-depends`, `scripts/check-architecture.mjs#stale`, `tests/unit/check-architecture-stale-edge.test.ts#stale` |
| The operator's app is port 5173. Instructions name no other port. `pnpm test:e2e` and `pnpm verify` refuse 5173 | `scripts/check-dev-port.mjs#5173`, `scripts/run-e2e.mjs#5173` |
| A label is declared once in the glossary, the registry is generated from it, and no view or service holds a second copy | `scripts/check-labels.mjs#also appears on line`, `scripts/check-labels.mjs#is shared by keys`, `scripts/check-labels.mjs#duplicates registered text`, `scripts/check-labels.mjs#JSX text` |
| Every `pnpm test:e2e` run writes one result file under `.audit/evidence/` stating when it began, its commit, the sha256 of each spec it loaded, and per-test timing, plus one scope file listing the specs the run intended to cover; on CI the run is sharded and the `merge-e2e` job combines shard files into the canonical result, then `node scripts/check-e2e-results.mjs` fails when either file is missing, the result uses another schema, records another commit or a dirty tree, began before HEAD was committed, holds a non-green test, does not cover its scope, or records a sha256 that no longer matches the spec on disk; a PR run may cover a diff-derived scope while a main run covers every spec on disk | `scripts/check-e2e-results.mjs#e2e-results`, `scripts/check-e2e-results.mjs#e2e-scope`, `scripts/e2e-changed.mjs#scope-out`, `scripts/merge-e2e-results.mjs#merge-e2e`, `scripts/e2e-results-reporter.mjs#E2E_STARTED_AT`, `scripts/e2e-results-reporter.mjs#sha256`, `scripts/run-e2e.mjs#E2E_STARTED_AT`, `.github/workflows/check.yml#check-e2e-results.mjs` |
| A commit lands only from a green CI run at that commit: the `check` job runs `pnpm check` beside the browser shards, the `merge-e2e` job needs every shard, merges their result files for the same commit, and verifies them, and the deploy job needs both `check` and `merge-e2e`, so main deploys only after its full browser suite passed; a local green run is not the record | `.github/workflows/check.yml#merge-e2e`, `.github/workflows/check.yml#needs: [check, merge-e2e]`, `.github/workflows/check.yml#check-e2e-results.mjs`, `.github/workflows/check.yml#actions/download-artifact@v4` |
| Self-hosted jobs refuse fork pull requests before checkout, so untrusted code never runs on the operator VPS | `.github/workflows/check.yml#Refuse fork PRs` |
| A merge into main happens only through `scripts/merge-when-green.mjs`, which refuses unless every unconditional CI job is green on the PR head commit and the PR is still on that head commit. A PR whose every file is on the exact `JUDGE_EXEMPT_FILES` list lands with no judge; a path matching `JUDGE_NEVER_EXEMPT` (`.github/`, `scripts/d1-*`, `scripts/lib/`, `scripts/control-v3*`, `scripts/check*`, `scripts/merge*`, `scripts/judge*`, `scripts/run-e2e*`, `scripts/e2e-*`) can never join that list, and only a judged PR changes it. Every other PR needs a judge ACCEPT for its head commit (Judge identity below); a missing verdict, a verdict for another commit, or a REJECT refuses the merge | `scripts/merge-when-green.mjs#merge-gate`, `scripts/merge-when-green.mjs#JUDGE_EXEMPT_FILES`, `scripts/merge-when-green.mjs#JUDGE_NEVER_EXEMPT`, `tests/unit/merge-gate.test.ts#no exempt file matches a never-exempt pattern` |
| The judge verdict is a GitHub commit status with context `judge` on the PR head commit, posted by `pnpm judge:post --pr <n> --verdict ACCEPT` (or `--verdict REJECT`) with `JUDGE_GH_TOKEN` (ACCEPT is `success`, REJECT is `failure`). When `judgeLogin` in `scripts/merge-gate.json` on main is set, or `JUDGE_LOGIN` while it is empty, `pnpm merge` reads only statuses created by that login, ignores any status for another commit, refuses when that login is the PR author, and refuses unless the newest such status is `success`; an env login that differs from the configured one refuses. While no judge login is set, the gate falls back to the newest repository-owner comment carrying `VERDICT: ACCEPT <head sha>` (7 or more hex characters) and prints a warning that this verdict is forgeable | `scripts/merge-when-green.mjs#decideJudgeStatus`, `scripts/merge-when-green.mjs#FORGEABLE_WARNING`, `scripts/judge-post.mjs#judge-post`, `tests/unit/merge-gate.test.ts#a status by another login is ignored`, `tests/unit/merge-gate.test.ts#a status for another commit is ignored`, `tests/unit/merge-gate.test.ts#a REJECT status blocks` |
| The deploy job migrates production D1 before `cf deploy`, and a read-only preflight refuses a missing bookkeeping table on a populated database, an out-of-order pending file, or a failed data precondition | `.github/workflows/check.yml#d1-migrate-production.mjs`, `scripts/lib/d1-migrations.mjs#PRECONDITIONS` |

## Unchecked, and why

Ten rules need judgment, so no script enforces them. They stay prose, and this list keeps them counted rather than hidden.

- A PR body states its target, how it was verified, and its evidence.
- One commit holds one intent, staged by path.
- The reviewer runs before a merge, and its FINDINGS and the judge's verdict land as one PR comment. The judge status itself is the checked row above.
- A user-visible change updates its owning business, design, or feature map doc.
- A failure is reproduced before it is fixed, and a failure CI does not reproduce on that commit is reported, not fixed.
- Business rules come from `docs/business/` and `docs/decisions.tsv`. A missing field or a divergence from a signed frame is a business question, not a code decision.
- Code, commits, documents, and messages between agents are English, and only a UI label is Vietnamese, decided in the glossary. The label registry is the checked row above.
- Technical choices are the agent's, and the complex branch wins when the behavior needs it, with the reason stated.
- A plan, a document, or a green unit test is not proof that a screen works.
- Nothing bypasses the commit hook or weakens an assertion. `.skip`, `.only`, and an invented label are separate checked rows.

## Not covered

Verification here is runtime only. A proof of invariants (TLA+) or of an algorithm (Lean) needs a flow whose invariants pay for a model, and none is named yet, so no formal layer exists.

## Judge identity

Every bot posts to GitHub as the repository owner, so an owner comment proves nothing about who
judged. The gate becomes strict when the operator gives the judge its own GitHub account:

1. Create a GitHub account for the judge (for example `bbvp-judge`) with its own email and 2FA.
2. As the repository owner, invite it under Settings, Collaborators. A personal private repository
   has one collaborator level, which can write; the account is used only to post statuses.
3. Signed in as the judge, create a classic personal access token with the `repo` scope and an
   expiry. A fine-grained token cannot reach a repository where its owner is only a collaborator.
4. Give that token as `JUDGE_GH_TOKEN` only to the process that runs the judge, never to a coding
   agent, and never as `GH_TOKEN`.
5. Land a judged PR that sets `judgeLogin` in `scripts/merge-gate.json` to the judge login. From
   the next merge on, `pnpm merge` ignores owner comments.
