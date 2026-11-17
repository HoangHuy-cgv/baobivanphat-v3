# Gates

Every enforced rule, with the file and line that proves it. This file is the rulebook; `AGENTS.md`
states the few things a gate cannot see. `scripts/check-policy.mjs` fails when a citation stops
resolving or has no `#needle`.

| Rule | Checked at |
| :--- | :--- |
| `useEffect` is banned for state sync and derived state; derive in render, act in event handlers | `eslint.config.js:184-188#useEffect` |
| Code and tests never import `baobivanphat-v1` or copy v1 `@/app/*` aliases | `eslint.config.js:189-198#baobivanphat-v1`, `eslint.config.js:330-335#baobivanphat-v1` |
| Browser code never reads `process.env` | `eslint.config.js:202-207#process` |
| App and module code never call raw `fetch()`; use `apiFetch` from `src/modules/platform/public.ts` | `eslint.config.js:208-217#apiFetch`, `eslint.config.js:227-243#apiFetch` |
| Browser views never call raw `response.json()`; decode via `readJson` / `tryReadJson` | `eslint.config.js:112-119#readJson`, `eslint.config.js:300-310#no-raw-view-json` |
| A module reaches another module only through `<module>/public.ts` for code and `<module>/public.css` for stylesheets | `eslint.config.js:54-101#noCrossModuleInternals`, `eslint.config.js:244-250#no-cross-module-internals`, `scripts/check-architecture.mjs:241#public.css-surface` |
| A `.ts`/`.tsx` file under `src/modules` imports a stylesheet only as `<module>/public.css` from its own `entry.tsx` | `scripts/check-architecture.mjs:260#stylesheet-entry` |
| A published `<module>/public.css` is imported once, from its `entry.tsx`; `src/modules/platform/public.css` is imported once by `app/main.tsx` | `scripts/check-architecture.mjs:320#stylesheet-loaded` |
| Every published `<module>/public.css` reaches the shipped app: it enters the client build graph, its `@import` chain on disk holds rules, and the emitted `index.html` links a non-empty built stylesheet | `scripts/build-stylesheets.mjs#stylesheets-in-bundle`, `scripts/check.mjs:21#pnpm build` |
| Design tokens live in `src/modules/platform/public.css`; no other stylesheet declares a custom property | `scripts/check-architecture.mjs:282#design-tokens` |
| Tests reach another module only through `src/modules/<module>/public.ts` | `scripts/check-architecture.mjs:298#tests-public-surface` |
| A view never imports `drizzle-orm`, `schema.ts`, or `service/` | `eslint.config.js:251-281#drizzle-orm` |
| Pure `model/` never imports views, `.tsx`, or a `public.ts` barrel | `eslint.config.js:282-298#Dune 1-way` |
| TypeScript stays strict: no `any`, no unused locals/params, no unchecked index access | `tsconfig.json:8-14#noUnusedLocals`, `eslint.config.js:179-183#no-explicit-any`, `eslint.config.js:322-328#TSAnyKeyword` |
| Modules and screens are discovered, never registered in a root file | `api/index.ts:4-8#import.meta.glob`, `app/main.tsx:19-23#import.meta.glob` |
| A role opens only its screens | `src/modules/access/model/roles.ts:58-68#SCREEN_ACCESS`, `roles.test.ts` |
| One employee holds one role | `src/modules/access/service/employee-master.ts:80-90#second_role` |
| A shipped flow is proven by a browser spec, not by a report | `tests/e2e/*.spec.ts`, `docs/features/` |
| E2E specs import from `tests/e2e/fixture.ts` so pageerror, HTTP 5xx, and console.error guards run automatically, and a spec calls `expectViewportFit` where fit matters | `eslint.config.js:345-351#fixture-only`, `tests/e2e/fixture.ts:27-60#attachRuntimeGuard` |
| Static lint, types, policy, comments, and architecture run automatically on every commit | `.githooks/pre-commit:4#pre-commit` |
| Code under `src/`, `app/`, `api/`, `tests/`, and `scripts/`, and every stylesheet, holds no comment; a `#anchor` cited by this table and a toolchain directive (`eslint-disable`, `@ts-expect-error`, `@generated`, triple-slash, shebang) are the only exceptions | `scripts/check-comments.mjs#comments`, `scripts/check.mjs#check-comments` |
| Tests never use `.skip`, `.only`, `.todo`, or `.fixme` | `eslint.config.js:130-139#no-test-skip`, `eslint.config.js:311-317#no-test-skip` |
| Every API route declares `access` (`public`, `authenticated`, or `employee`), and `employee` routes are covered by a module password gate | `src/modules/platform/route.ts:15-16#route-access`, `api/app.test.ts:25-34#employee-route-gates` |
| Every document link, anchor, and repo path resolves, including a repo path written mid-sentence in the decision log | `scripts/check-docs.mjs#missing anchor`, `scripts/check-docs.mjs#decisions.tsv` |
| Every decision row cites the Lauren Tan reference by claim ID or `NOT_COVERED`; a fabricated ID, a derived ID without `DERIVED`, a missing pin, a stale pin, or an empty claims cell fails | `scripts/check-decisions.mjs#PIN_STALE`, `tests/unit/check-decisions.test.ts#empty claims cell` |
| Drizzle migrations are hand-written SQL applied in file order, and the worker/client bundles build | `scripts/db-migrate.mjs:32#migrationFiles`, `scripts/check.mjs:21#pnpm build` |
| The running database has every file in `drizzle/` applied and every column `src/modules/*/schema.ts` reads | `scripts/control-v3.mjs:70-74#schema.pending`, `scripts/control-v3.mjs:75-79#schema.missing` |
| `control-v3` writes its own evidence: a run leaves `<stem>.json`, `<stem>.stderr`, and `<stem>.exit` in `--out`, and the exit file carries the process's own code | `tests/unit/control-v3-evidence.test.ts#writes json, stderr, and the real exit code` |
| Every citation in this file resolves to a real line and anchor | `scripts/check-policy.mjs#does not contain` |
| Every feature file names a spec, and every spec is named by a feature file; every row of `docs/FEATURES.md` carries a Status of `shipped` or `planned`; a `shipped` row names one or more specs under `tests/e2e/`, comma separated, each of which exists; and every spec on disk is named by at least one `shipped` row | `scripts/check-feature-map.mjs#feature map`, `scripts/check-features.mjs#SPEC_PATH`, `scripts/check-features.mjs#shippedSpecs`, `scripts/check-features.mjs#shipped` |
| Proof lives in `.audit/evidence`, outside every directory `pnpm clean` removes, and no file under `tests/` writes to `test-results` | `scripts/check-evidence-path.mjs#evidence path` |
| No `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` | `eslint.config.js:28-52#noSuppressions`, `eslint.config.js:164-166#no-suppressions` |
| Every module declares `manifest.ts` forming an acyclic `depends` DAG, every import is declared and every declared edge is imported, and each SQL table has one owner | `scripts/check-architecture.mjs:128#manifest-owned-tables`, `scripts/check-architecture.mjs:166#manifest-dag`, `scripts/check-architecture.mjs:197#manifest-depends`, `scripts/check-architecture.mjs:274-279#stale`, `tests/unit/check-architecture-stale-edge.test.ts#stale` |
| The operator's app is port 5173. Instructions name no other port. `pnpm test:e2e` and `pnpm verify` refuse 5173 | `scripts/check-dev-port.mjs:16-21#5173`, `scripts/run-e2e.mjs:42-44#5173` |
| Every skill under `.agents/skills/` declares a frontmatter `name` equal to its directory name and a non-empty `description`, and the verification procedure keeps its Launch, Doctor, Drive, Evidence, and Cleanup headings and its feature-map reference | `scripts/check-skill-door.mjs:5-7#verify-baobivanphat-v3`, `scripts/check-skill-door.mjs:39-50#SKILL.md` |
| A label is declared once in the glossary, the registry is generated from it, and no view or service holds a second copy | `scripts/check-labels.mjs#also appears on line`, `scripts/check-labels.mjs#is shared by keys`, `scripts/check-labels.mjs#duplicates registered text`, `scripts/check-labels.mjs#JSX text` |
| Every namespace marked shipped is rendered, and a planned one is not rendered yet | `scripts/check-labels.mjs#mark it planned`, `scripts/check-labels.mjs#flip its Status cell to shipped` |
| E2E selection narrows only inside one screen directory or an exact shared-file row; a module path runs its module's closure and app and unknown paths run the full suite, every module row equals its computed closure, every screen row matches its feature file's specs, and a screen file with any consumer other than its routed page carries an exact row covering its consumers' specs or `FULL` | `scripts/check-e2e-scope.mjs#e2e-scope`, `scripts/check-e2e-scope.mjs#screen-isolation` |
| Every `pnpm test:e2e` run writes one result file under `.audit/evidence/` stating when it began, its commit, the sha256 of each spec it loaded, and per-test timing, and `pnpm check` fails when that file is missing, uses another schema, records another commit or a dirty tree, began before HEAD was committed, holds a non-green test, does not cover every spec on disk, or records a sha256 that no longer matches the spec on disk | `scripts/check-e2e-results.mjs:1#e2e-results`, `scripts/e2e-results-reporter.mjs#E2E_STARTED_AT`, `scripts/e2e-results-reporter.mjs#sha256`, `scripts/run-e2e.mjs:145#E2E_STARTED_AT`, `scripts/check.mjs:24#check-e2e-results.mjs` |
| A commit lands only from a green CI run at that commit: the check job needs the browser job and downloads that run's `e2e-results` artifact for the same commit, so a local green run is not the record | `.github/workflows/check.yml#needs`, `.github/workflows/check.yml#actions/download-artifact@v4`, `.github/workflows/check.yml#e2e-results` |
| A merge into main happens only through `scripts/merge-when-green.mjs`, which refuses unless every unconditional CI job is green on the PR head commit | `scripts/merge-when-green.mjs#merge-gate`, `tests/unit/merge-gate.test.ts#when the head moves` |
| A change to a screen view, a module `entry.tsx`, a module stylesheet, or `src/labels/` carries a file under `docs/business/`, `docs/designs/`, or `docs/features/` in the same diff, and CI refuses a diff with no base to compare | `scripts/check-docs-first.mjs#docs-first`, `AGENTS.md#Boundaries`, `.github/workflows/check.yml#check-docs-first.mjs` |
