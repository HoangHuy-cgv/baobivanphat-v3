# View simplification

Why the module view layers share their list markup and declare each wire shape once.

## One list table

Every catalog list renders through `CatalogTable`, published from
`src/modules/platform/public.ts`. Each screen keeps its columns, its row cells and its
`data-testid` values. The primitive owns the three things five views had copied by hand: the
scrolling wrapper with its `--row-pad`, the `STT` ordinal column, and the row a list shows when
nothing matches.

A new list screen supplies a header row, its own rows and a test id. It does not copy the wrapper
again.

## One declaration per wire shape

A view type that another module already publishes is imported from that module's `public.ts`, never
restated. The copy in the owning module is the only one that can drift.

## No unreachable branch

A branch the data model cannot produce is deleted, not kept as a fallback. A value that crosses a
trust boundary keeps its validation.

## What this design does not change

Column sets, labels, routes, request and response shapes, error codes, and business rules. A change
that would answer a business question is left alone and listed in the pull request instead.
