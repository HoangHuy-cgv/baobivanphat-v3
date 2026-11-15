# CSS module surface gate

Date: 2026-11-15. Repo: `baobivanphat-v3`, base `81ec3bf`.

## Goal

`src/modules/access/views/screens.css` reached into `platform/views/kit.css` by path, so one module
imported another module's stylesheet without going through a published surface and every gate stayed
green. ESLint lints `.ts`/`.tsx` only, so no rule could see a `.css` file. The fix makes the stylesheet
boundary enforceable the same way the code boundary already is, and publishes the shared kit as
`platform/public.css`.

## Rule

A relative `@import` in a `.css` file under `src/modules` that resolves into another module must resolve
to exactly `src/modules/<target>/public.css`. Same-module imports stay free. Non-relative imports and
targets outside `src/modules` are ignored. The same `importedModules` set feeds the stale-edge rule, so
a declared `depends` edge now stays truthful when only a stylesheet imports it.

Accepted syntax: `@import "x"` and `@import url("x")`, single or double quoted. Comments are blanked
before matching, with character offsets and line numbers preserved.

## Before: the gate is red on the pre-fix tree

`node scripts/check-architecture.mjs` on the unchanged tree plus only the new gate block:

```
Architecture check failed:
- src/modules/access/views/screens.css:4: imports "platform/views/kit.css", but another module's stylesheet may only be imported as "platform/public.css". Import the published surface or move the shared rules.
exit=1
```

One line, no other failure. Evidence: `before.txt`.

The second form is caught too. Appending `@import url("../../platform/views/probe.css");` to
`screens.css` produced:

```
- src/modules/access/views/screens.css:350: imports "platform/views/probe.css", but another module's stylesheet may only be imported as "platform/public.css". Import the published surface or move the shared rules.
```

The probe was removed and the gate returned to green in the same command.

## After

```
$ node scripts/check-architecture.mjs
Architecture OK: 6 modules form an acyclic DAG covering 22 owned tables.
exit=0
```

`after.txt`.

```
$ node scripts/check-policy.mjs
policy: 28 rules, 36 citations, 0 broken
exit=0
```

`policy.txt`.

```
$ node scripts/check.mjs
  pass  docs
  pass  policy
  pass  architecture
  pass  labels
  pass  feature map
  pass  dev port
  pass  skill door
  pass  drizzle check
  pass  binding types
  pass  typecheck
  pass  lint
  pass  build
  pass  unit tests
  pass  evidence path
check exit=0
```

`check.txt`.

## Built CSS still carries the kit

`.cloudflare/output/v0/workers/default/assets/assets/index-BI2XOEVi.css`:

```
.button--primary{background:var(--primary);color:var(--primary-fg)}
```

Occurrence counts in that bundle: `.button--primary` 1, `.button--ghost` 2, `.button--danger` 2,
`.tabs__tab` 3. Evidence: `built-css.txt`.

## Files touched

- `scripts/check-architecture.mjs`: new `#public.css-surface` leg inside the per-module loop, plus
  `walkFiles` replacing `walkTs` and `stripCssComments`.
- `src/modules/platform/views/kit.css` to `src/modules/platform/public.css`: pure rename, git records
  100% similarity, so the stylesheet bytes and their import position are unchanged.
- `src/modules/platform/views/Drawer.tsx`, `src/modules/platform/views/table-page.ts`: side-effect
  import `../public.css`.
- `src/modules/access/views/screens.css`: `@import "../../platform/public.css"`.
- `src/modules/catalog/views/catalog.css`: comment path.
- `eslint.config.js`: `public.css` joins the allowed surface list next to `public.ts` and `public`.
- `docs/tech/gates.md`: the boundary row names both published files and cites the new block; the
  architecture row is re-pinned to its shifted lines.
- `docs/tech/module-spec.md`: `public.css` added to the module layout.
- `docs/designs/ui-list-drawer-contract.md`: two renamed references.

## Deviation from the brief

The brief asked for needle `#public.css`. That needle makes `docs/check-docs.mjs` treat the citation as
a filesystem path and fail, because the token then ends in a checked extension:

```
docs: 210 links, 76 paths, 0 allowed-missing, 1 broken
  docs\tech\gates.md:14 missing path scripts/check-architecture.mjs:205-223#public.css
```

`check-docs.mjs:87` only skips backticked tokens whose extension it does not check; a token ending in
`.css` is always resolved as a path. The marker and citation are therefore `#public.css-surface`, which
still names the rule and still pins the block.

## Not covered

- No fixture test for the new leg. `tests/unit/check-architecture-stale-edge.test.ts` builds a
  throwaway tree and passes it as `argv[2]`, but it covers the TS import and stale-edge legs only; a
  `.css` violating fixture would be the natural third case. The paths in this brief did not include
  that file.
- ESLint still lints only `.ts`/`.tsx`, so a `.css` file is never linted. The boundary is enforced by
  `check-architecture.mjs` alone. A TS side-effect import of another module's `public.css` is now legal
  by the widened list; a TS import of any other cross-module `.css` path is still an ESLint error.
- The pre-fix built bundle was not kept, so "no visible change" rests on the rename being 100% similar
  and the import position unchanged, not on a byte diff of two builds.
- `docs/designs/ui-list-drawer-contract.md:58` names `--sidebar-w`, `--drawer-w`, `--control-h`,
  `--space-2/3/4/6` as tokens owned by the kit file. `public.css` defines no custom properties at all;
  `theme.css` defines all 48. That row was already wrong before this commit and the token ownership is
  outside this brief, so only the filename changed.
- `pnpm test:e2e` was not run: no user-facing flow changed and `tests/e2e` was out of scope.
- One unit run failed on `src/modules/access/service/employee-master.test.ts` with `Hook timed out in
  10000ms` under cold, fully parallel load; the same file passed alone in 7.4s and the full suite
  passed on the next run (40 files, 343 tests). Environmental, not reproducible on demand.

## Follow-up: the rule is now held by a test (`a7e543a` + this commit)

The gap named above is closed. `tests/unit/check-architecture-stale-edge.test.ts` now builds the
stylesheet files too (`beta/public.css`, `beta/views/kit.css`, and `alpha/screens.css` whose content
each case supplies) and adds three cases beside the two existing ones:

| Case | Fixture import in `alpha/screens.css` | Assertion |
| :--- | :--- | :--- |
| accept | `@import "../beta/public.css"` | exit 0, stderr empty |
| reject | `@import "../beta/views/kit.css"` on line 2 | exit not 0, stderr names `beta/public.css` and `src/modules/alpha/screens.css:2` |
| reject | `@import url("../beta/views/kit.css")` | exit not 0, stderr names `imports "beta/views/kit.css"` |

Every case runs the real `scripts/check-architecture.mjs` through `spawnSync`, so the assertion is the
gate's own message and exit status, not a snapshot of its source. The accept case also pins that a
stylesheet-only edge satisfies the `depends` stale-edge rule, since `alpha` declares `beta` and imports
it nowhere else.

The mutation that motivated this test is one line inside `#public.css-surface`: the exact
`relToModules === \`${targetMod}/public.css\`` comparison becomes a `startsWith(\`${targetMod}/\`)`
prefix match. Under it, a real violation planted at `src/modules/access/views/screens.css:4`
(`@import "../../catalog/views/catalog.css";`) leaves `node scripts/check-architecture.mjs` at exit 0
and `node scripts/check-policy.mjs` at `0 broken`. With the new cases in place the same weakened gate
turns the two reject cases red, `2 failed | 3 passed`, exit 1.

Proof path: `mutation.txt` holds the unweakened gate catching the planted violation, the mutation diff,
the weakened run, and the failing vitest transcript. `after-mutation.txt` records the restore: no diff
on `scripts/check-architecture.mjs`, 5 passed, architecture exit 0, policy exit 0.

Still not covered: ESLint never reads a `.css` file, so this leg is the only guard; a cross-module
stylesheet reached without `@import` (a build-level bundler alias, a `<link href>`, an `@use`/`@layer`
form the regex does not recognize) is not seen by it. The test pins the rule as written, so a future
change to accepted CSS syntax needs its own case here.

