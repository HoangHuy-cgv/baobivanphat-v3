# Scoped e2e selection

`pnpm test:e2e:changed` runs the browser specs a change can break. A change narrows the run only when it lands inside one screen's own view directory; a module path runs that module's closure, and a shared, app-level, or unknown path runs the full suite. The table is [e2e-scope.tsv](./e2e-scope.tsv).

## The rule

`scripts/e2e-scope.mjs` resolves a changed path in this order:

- An exact row wins, including an exact file row over the directory row that also matches it.
- Otherwise the longest directory-prefix row wins, so `src/modules/catalog/views/partner/` beats `src/modules/catalog/`.
- A `tests/e2e/<name>.spec.ts` path selects itself.
- A path with no row selects the full suite.

The table has one row per screen directory, one row per shared screen file, one row per module, and root rows for shared surfaces:

- A screen row under `src/modules/<module>/views/<screen>/` selects that screen's specs and names its feature file in `docs/features/`. Every spec in the row must be named by that feature file, and every spec the file names must appear in a screen row for that file. A shared feature file such as `catalog-materials-and-tools.md` splits its specs across the screen rows that name it.
- A shared screen file has its own exact row. It selects the union of its consumer screens' rows when every consumer is a screen file, and `FULL` when any consumer is not a screen file.
- A module row under `src/modules/<module>/` selects the closure of the module: every feature whose entry route belongs to the module or to any module that transitively depends on it. Routes come from the path literals in `src/modules/<module>/entry.tsx`; dependencies come from `manifest.ts`.
- `tests/e2e/fixture.ts`, `app/`, `api/`, `src/labels/`, `playwright.config.ts`, `vite.config.ts`, `cloudflare.config.ts`, `package.json`, `drizzle/`, and `scripts/` select the full suite.
- `docs/` and `tests/unit/` select nothing.

`scripts/check-e2e-scope.mjs` recomputes every module closure from the feature map and the manifests. The TSV is derived: FEATURES.md owns every spec list, and this table is what the scope script reads. It fails when a row path is missing on disk, a spec is missing, a spec belongs to no row, a screen directory or module has no row, a module row differs from its computed closure, a screen row names a spec its own feature file does not name, or a feature file names a spec that no screen row lists.

## Screen isolation and shared files

A screen row holds only while every external consumer of its directory is routed composition. The module's route page is the view its `entry.tsx` renders as `Component`. That page may import a screen's `Page.tsx` or `Toolbar.tsx` and render it. A screen directory with neither file is composed the same way through the components its route page imports and renders, as the money screens are. Any other file outside the directory that imports into it makes that file, and every file it reaches inside the directory, shared.

A shared file needs its own exact row, and the row must cover every consumer. A consumer inside a screen directory contributes that screen row's specs. A consumer that is not a screen file makes the required set `FULL`.

`scripts/check-e2e-scope.mjs` builds the import graph from every `.ts` and `.tsx` file under `src/`, `app/`, and `api/`, resolves relative imports, and fails when a shared file has no exact row, when its row misses a consumer's spec, or when its directory row would narrow a shared file. The failure names the importer, the imported file, and the dropped spec. Same-directory imports are always legal.

## Selection by path

A module path runs that module's closure. A change runs the whole suite when it touches `app/`,
`api/`, `src/labels/`, `tests/e2e/fixture.ts`, `playwright.config.ts`, `vite.config.ts`,
`cloudflare.config.ts`, `package.json`, `drizzle/`, `scripts/`, a shared screen file with no exact
row, or any path with no row in the table.

A change under `docs/` or `tests/unit/` runs no browser spec. `pnpm test:e2e` without a flag always runs the full suite, and a release proof still uses that command.
