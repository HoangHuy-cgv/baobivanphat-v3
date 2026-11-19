# Gates

Every enforced rule, with the file and `#needle` that proves it. This file is the rulebook; the `AGENTS.md`
Judge rubric holds the few rules a gate cannot see. `scripts/check-policy.mjs` fails when a citation stops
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
| E2E specs import from `tests/e2e/fixture.ts` so pageerror, HTTP 5xx, and console.error guards run automatically, and a spec calls `expectViewportFit` where fit matters | `eslint.config.js#fixture-only`, `tests/e2e/fixture.ts#attachRuntimeGuard` |
| Code under `src/`, `app/`, `api/`, `tests/`, and `scripts/`, and every stylesheet, holds no comment; a `#anchor` cited by this table and a toolchain directive (`eslint-disable`, `@ts-expect-error`, `@generated`, triple-slash, shebang) are the only exceptions | `scripts/check-comments.mjs#comments`, `scripts/check.mjs#check-comments` |
| Tests never use `.skip`, `.only`, `.todo`, or `.fixme` | `eslint.config.js#no-test-skip` |
| Every API route declares `access` (`public`, `authenticated`, or `employee`), and `employee` routes are covered by a module password gate | `src/modules/platform/route.ts#route-access`, `api/app.test.ts#employee-route-gates` |
| Every document link, anchor, and repo path resolves, including every path named in the `decisions.tsv` refs column | `scripts/check-docs.mjs#missing anchor`, `scripts/check-docs.mjs#decisions.tsv` |
| Drizzle migrations are hand-written SQL applied in file order | `scripts/db-migrate.mjs#migrationFiles` |
| The running database has every file in `drizzle/` applied and every column `src/modules/*/schema.ts` reads | `scripts/control-v3.mjs#schema.pending`, `scripts/control-v3.mjs#schema.missing` |
| Every citation in this file resolves to a real file and `#needle` anchor | `scripts/check-policy.mjs#does not contain` |
| Every row of `docs/FEATURES.md` carries a Status of `shipped` or `planned`; a `shipped` row names one or more specs under `tests/e2e/`, comma separated, each of which exists; and every spec on disk is named by at least one `shipped` row | `scripts/check-features.mjs#SPEC_PATH`, `scripts/check-features.mjs#shippedSpecs`, `scripts/check-features.mjs#shipped` |
| No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` | `eslint.config.js#noSuppressions`, `eslint.config.js#no-suppressions` |
| Every module declares `manifest.ts` forming an acyclic `depends` DAG; every import is declared and every declared edge imported; each SQL table has one owner | `scripts/check-architecture.mjs#manifest-owned-tables`, `scripts/check-architecture.mjs#manifest-dag`, `scripts/check-architecture.mjs#manifest-depends`, `scripts/check-architecture.mjs#stale`, `tests/unit/check-architecture-stale-edge.test.ts#stale` |
| The operator's app is port 5173. Instructions name no other port. `pnpm test:e2e` refuses 5173 | `scripts/check-dev-port.mjs#5173`, `scripts/run-e2e.mjs#5173` |
| A label is declared once in the glossary, the registry is generated from it, and no view or service holds a second copy | `scripts/check-labels.mjs#also appears on line`, `scripts/check-labels.mjs#is shared by keys`, `scripts/check-labels.mjs#duplicates registered text`, `scripts/check-labels.mjs#JSX text` |
| Every `pnpm test:e2e` run writes under `.audit/evidence/` one result file (start time, commit, per-spec sha256, per-test timing) and one scope file (the specs the run intended to cover); CI shards the run across three PC runner instances, each on its own `E2E_PORT`, and `merge-e2e` combines the shard files into the canonical result, then `node scripts/check-e2e-results.mjs` fails when either file is missing, the schema differs, the commit or dirty-tree state is wrong, the run began before HEAD was committed, a test is not green, the scope is not covered, or a sha256 no longer matches the spec on disk; a PR run may cover a diff-derived scope | `scripts/check-e2e-results.mjs#e2e-results`, `scripts/check-e2e-results.mjs#e2e-scope`, `scripts/e2e-changed.mjs#scope-out`, `scripts/merge-e2e-results.mjs#merge-e2e`, `scripts/e2e-results-reporter.mjs#E2E_STARTED_AT`, `scripts/e2e-results-reporter.mjs#sha256`, `scripts/run-e2e.mjs#E2E_PORT`, `.github/workflows/check.yml#E2E_PORT`, `.github/workflows/check.yml#check-e2e-results.mjs` |
| A commit lands only from a green CI run at that commit: the `check` job runs `pnpm check` and, on a PR, a dry-run deploy, beside the browser shards; `merge-e2e` needs every shard and verifies their merged result files for the same commit; deploy needs `check` and `merge-e2e`. A PR that changes only `docs/`, `README.md`, `AGENTS.md`, or `tests/unit/`, and no core path (`CORE_PREFIXES`, which holds the glossary), skips the browser suite; one that also changes only workflows or `scripts/check*` and `scripts/merge*` runs one smoke spec. A push to main skips the suite only when its tree equals the head of the merged PR and every required job passed on that head; otherwise it runs the full suite. A local green run is not the record | `.github/workflows/check.yml#needs: [check, merge-e2e]`, `.github/workflows/check.yml#--dry-run`, `scripts/e2e-changed.mjs#--skip`, `scripts/e2e-changed.mjs#CORE_PREFIXES`, `scripts/e2e-changed.mjs#SMOKE_PREFIXES`, `scripts/e2e-proven.mjs#mergedTree !== headTree`, `scripts/e2e-proven.mjs#decide`, `tests/unit/e2e-changed.test.ts#docs-only change only`, `tests/unit/e2e-proven.test.ts#tree differs`, `tests/unit/e2e-proven.test.ts#not merged` |
| A local push to main is refused before it reaches GitHub, and a feature branch still pushes. The hook is installed by `pnpm prepare` | `.githooks/pre-push#refs/heads/main`, `package.json#core.hooksPath` |
| Heavy jobs (`check`, the browser shards) run on the operator PC runners (labels `self-hosted`, `windows`, `pc`) and light jobs (`pr-body`, `merge-e2e`, `deploy`) on the VPS runner (labels `self-hosted`, `linux`, `vps`); a heavy job waits while the PC is off. Every job that checks out PR code refuses fork pull requests first, so untrusted code never runs on either machine | `.github/workflows/check.yml#[self-hosted, windows, pc]`, `.github/workflows/check.yml#[self-hosted, linux, vps]`, `.github/workflows/pr-body.yml#[self-hosted, linux, vps]`, `.github/workflows/check.yml#Refuse fork PRs`, `.github/workflows/pr-body.yml#Refuse fork PRs` |
| A merge into main happens only through `scripts/merge-when-green.mjs`, which refuses unless every unconditional job in `check.yml` and `pr-body.yml` is green on the PR head commit and the PR is still on that head commit. A PR that touches no gate-class path merges on CI alone, with no human verdict: product code, tests, and docs other than `docs/tech/gates.md` and `docs/decisions.tsv` are judged by the check suite. Every path outside the product roots `src/`, `app/`, `api/`, `tests/`, `docs/`, `public/` needs one human ACCEPT for its head commit, except the files on the `NO_HUMAN_FILES` allowlist; that covers `.github/`, `.githooks/`, `drizzle/`, `scripts/d1-*`, `scripts/lib/`, `scripts/control-v3*`, `scripts/check*`, `scripts/merge*`, `scripts/judge*`, `scripts/run-e2e*`, `scripts/e2e-*`, any other file under `scripts/`, `tests/unit/merge-gate.test.ts`, `docs/tech/gates.md`, `docs/decisions.tsv`, and the root build config. A missing verdict, a verdict for another commit, or a REJECT refuses the merge | `scripts/merge-when-green.mjs#merge-gate`, `scripts/merge-when-green.mjs#workflowFiles`, `tests/unit/merge-gate.test.ts#check.yml and pr-body.yml`, `scripts/merge-when-green.mjs#GATE_PATHS`, `scripts/merge-when-green.mjs#needsHuman`, `scripts/merge-when-green.mjs#NO_HUMAN_FILES`, `tests/unit/merge-gate.test.ts#needs no human for product code` |
| The judge verdict is a GitHub commit status with context `judge` on the PR head commit, posted by `pnpm judge:post --pr <n> --verdict ACCEPT` (or `--verdict REJECT`) with `JUDGE_GH_TOKEN` (ACCEPT is `success`, REJECT is `failure`). `pnpm merge` reads only statuses created by `judgeLogin` in `scripts/merge-gate.json` on main (no environment override), refuses when no judge login is configured, ignores any status for another commit, refuses when that login is the PR author, and refuses unless the newest such status is `success` | `scripts/merge-when-green.mjs#decideJudgeStatus`, `scripts/judge-post.mjs#judge-post`, `tests/unit/merge-gate.test.ts#a status by another login is ignored`, `tests/unit/merge-gate.test.ts#a status for another commit is ignored`, `tests/unit/merge-gate.test.ts#a REJECT status blocks`, `tests/unit/merge-gate.test.ts#refuses when no judge login is configured` |
| A pull request run fails when its title holds Vietnamese outside a glossary label, a quoted or code span, or a business name (the title becomes the squash commit on main), or unless its body has a non-empty `## Target`, `## Verification`, and `## Evidence` section (`.github/pull_request_template.md`); editing the title or body re-runs only this check, in its own workflow | `scripts/check-pr-body.mjs#HEADINGS`, `scripts/check-pr-body.mjs#PR_TITLE`, `.github/workflows/pr-body.yml#PR_TITLE`, `.github/workflows/pr-body.yml#check-pr-body.mjs`, `.github/workflows/pr-body.yml#edited` |
| Code, commits, and documents are English: Vietnamese appears only as a glossary label, inside a quoted or code span, as a business name in `NAMES`, or in a UI place (`docs/business/`, `src/labels/`, `views/`, tests); every tracked text file and every commit message since the merge base with `origin/main` is checked | `scripts/check-english.mjs#UI_PLACES`, `scripts/lib/english.mjs#NAMES`, `scripts/check-english.mjs#merge-base`, `scripts/check.mjs#check-english` |
| Every pull request's browser shards upload the final screenshot of each test as the `e2e-screenshots-<shard>` artifact, so a screen change carries its pictures without an agent capturing them | `playwright.config.ts#screenshot: process.env.CI`, `.github/workflows/check.yml#e2e-screenshots-` |
| Every documented view shape in `docs/tech/*-api.md` lists every top-level field its `*View` function returns, including a shorthand field; a view with no documented shape, or one that spreads another object into its return, fails the gate | `scripts/check-api-docs.mjs#api-docs` |
| Every correction row names a symptom and a class, and a closed row names a gate that still resolves in the file it cites | `scripts/check-corrections.mjs#corrections` |
| The deploy job migrates production D1 before `cf deploy`, and a read-only preflight refuses a missing bookkeeping table on a populated database, an out-of-order pending file, or a failed data precondition | `.github/workflows/check.yml#d1-migrate-production.mjs`, `scripts/lib/d1-migrations.mjs#PRECONDITIONS` |

## Unchecked

None. A rule that needs judgment is the judge's, listed once in `AGENTS.md` (Judge rubric); a rule nothing checks and no judge reads is deleted, not kept as prose.

## CI runner

The PC runners are four instances, `pc-1` to `pc-4` under `C:\actions-runner\`, running as the operator's Windows account and started at sign-in by `C:\actions-runner\start-all.ps1` from the Startup folder; that script puts Git for Windows `bash` first on `PATH`. Each PC job keeps pnpm in `runner.temp` and its store on the PC's disk, with no GitHub cache. The VPS runner is the `ghrunner` user, a non-sudo account that cannot read `/home/judge`, run by the `actions.runner.HoangHuy-cgv-baobivanphat-v3.vps-1` systemd service. To fall back to GitHub-hosted runners, replace every `runs-on: [self-hosted, ...]` in `.github/workflows/` with `runs-on: ubuntu-latest` and drop the `shell: bash` defaults.

## Not covered

Verification here is runtime only. A proof of invariants (TLA+) or of an algorithm (Lean) needs a flow whose invariants pay for a model, and none is named yet, so no formal layer exists.

## Judge identity

Every coding bot posts to GitHub as the repository owner, so an owner comment proves nothing about
who judged. The judge signs with its own GitHub account instead, the `judgeLogin` in
`scripts/merge-gate.json`, and posts its own verdict:

- A PR that touches no gate-class path needs no verdict. Its verdict is the check suite, and
  `scripts/merge-when-green.mjs#GATE_PATHS` lists the paths that are not.
- The judge signs on the operator VPS as a dedicated Linux user with no sudo. Only that user holds
  `JUDGE_GH_TOKEN`, a classic `repo` token from the judge account, which is a collaborator on the
  repository. The token has no expiry set, so it is rotated by hand.
- When its verdict is ready, the judge posts it from the PC with
  `ssh vps sudo -u judge /usr/local/bin/bbvp-judge-post --pr <n> --verdict ACCEPT|REJECT --sha <head sha> --reason "<text>"`.
  It posts the same `judge` status as `pnpm judge:post`, refuses when `--sha` is not the current PR
  head, and logs each call to syslog (`journalctl -t bbvp-judge-post`). No human relays the verdict.
- The token lives only on the VPS in `/home/judge/.config/judge/env` (mode 600), owned by the
  non-sudo user `judge`. A sudoers rule lets `ubuntu` run only `bbvp-judge-post` as `judge`.
- Because `ubuntu` has sudo and the PC ssh key reaches it, this boundary is policy plus the audit
  log, not isolation.
- Coding agents never hold `JUDGE_GH_TOKEN`, never receive it as `GH_TOKEN`, and never run
  `bbvp-judge-post`; posting a verdict is the judge's step alone.
- A lost or rotated judge account is replaced by an owner push to main that sets `judgeLogin`,
  because `scripts/merge-*` is never judge-exempt.
