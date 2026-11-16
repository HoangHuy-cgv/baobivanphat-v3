# Scoped e2e selection

`pnpm test:e2e:changed` runs the browser specs a change can break. A change narrows the run only when it lands inside one screen's own view directory; every shared, module-level, app-level, or unknown path runs the full suite. The table is [e2e-scope.tsv](./e2e-scope.tsv).

## The rule

`scripts/e2e-scope.mjs` resolves a changed path in this order:

- An exact row wins.
- Otherwise the longest directory-prefix row wins, so `src/modules/catalog/views/partner/` beats `src/modules/catalog/`.
- A `tests/e2e/<name>.spec.ts` path selects itself.
- A path with no row selects the full suite.

The table has one row per screen directory, one row per module, and root rows for shared surfaces:

- A screen row under `src/modules/<module>/views/<screen>/` selects that screen's specs and names its feature file in `docs/features/`.
- A module row under `src/modules/<module>/` selects the closure of the module: every feature whose entry route belongs to the module or to any module that transitively depends on it. Routes come from the path literals in `src/modules/<module>/entry.tsx`; dependencies come from `manifest.ts`.
- `tests/e2e/fixture.ts`, `app/`, `api/`, `src/labels/`, `playwright.config.ts`, `vite.config.ts`, `cloudflare.config.ts`, `package.json`, `drizzle/`, and `scripts/` select the full suite.
- `docs/` and `tests/unit/` select nothing.

`scripts/check-e2e-scope.mjs` recomputes every module closure from the feature map and the manifests. It fails when a row path is missing on disk, a spec is missing, a spec belongs to no row, a screen directory or module has no row, a module row differs from its computed closure, or a screen row names a spec its own feature file does not name.

## Full-run cases

A change runs the whole suite when it touches:

- any file outside `src/modules/<module>/views/<screen>/` inside a module, such as a module's `model/`, `service/`, `schema.ts`, `manifest.ts`, `public.ts`, `entry.tsx`, or a view file directly in `views/`;
- `app/`, `api/`, `src/labels/`, `tests/e2e/fixture.ts`, `playwright.config.ts`, `vite.config.ts`, `cloudflare.config.ts`, `package.json`, `drizzle/`, or `scripts/`;
- any path with no row in the table.

A change under `docs/` or `tests/unit/` runs no browser spec. `pnpm test:e2e` without a flag always runs the full suite, and a release proof still uses that command.
