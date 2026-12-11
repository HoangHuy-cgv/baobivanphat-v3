# PR-12 — sales narrowing in readOrderPurchaseHeaders (evidence)

Measured on head of `feat/codec-narrowing`, base `main` 90f0005:

- Overlap check first: `git diff --name-only 90f0005..feat/runchanges-helper`
  (PR-11) lists 12 files; `src/modules/sales/service/orders.ts` is absent
  (0 matches), so PR-12 does not duplicate PR-11. PR-11 did touch sales
  `cancel.ts`, `confirm.ts`, and `deliveries.ts` — none is touched here.
- The 4 blind casts in `readOrderPurchaseHeaders`
  (`src/modules/sales/service/orders.ts` lines 450-452 and 466) now use the
  domain parsers already imported in this file:
  `parseProductGroup`, `parsePrintType`, `parseRoute`, `parseOrderType`
  (the same parsers `asOrder`/`asLine` use at lines 104 and 125-127).
  Valid database values pass unchanged; an unknown stored value now throws
  the existing `SalesError` from the parser instead of passing through
  unchecked. `parseRoute(null)` and `parseOrderType(null)` return `null`,
  matching the old nullable types.
- Codec note (documented site that cannot use the codec): the platform
  codec in `src/modules/platform/model/codec.ts` offers only `asRecord`,
  `asArray`, and `asInteger` for unknown JSON input. The 4 sites here narrow
  enum strings / null from Drizzle-typed columns, not JSON objects or
  integers, so `asRecord`/`asInteger` cannot apply to any of them. The
  sales domain parsers in `src/modules/sales/model/order.ts` are the correct
  narrowers, consistent with the rest of this file.
- Grep before: 4 blind casts (`as ProductGroup`, `as PrintType`,
  `as Route | null`, `as OrderType | null`) at lines 450-452, 466.
  Grep after: 0 (`no-blind-casts-left`).
- Vitest: `codec.test.ts` + sales `orders.test.ts` + `codec-boundary.test.ts`
  - purchase `purchase.test.ts` — 4 files, 114 tests pass.
- `pnpm check:fast`: 16/16 pass, exit 0. No TLC rerun needed:
  `sales/service/orders.ts` is not in `scripts/covered-code-hashes.json`
  and `deliveries.ts` is untouched, so tla freshness passes unchanged.
- Boundaries held: `deliveries.ts` body untouched, cash/money untouched,
  no CSS, no UI change. This file (`docs/proof/`) is the durable artifact
  the PR evidence gate requires.

## Deliveries split — design note (proposal only, no split in this PR)

`src/modules/sales/service/deliveries.ts` is 1360 lines. Measured sections
by top-level function start lines:

- Types + record/board reads (46-397, 1151-1360): exported types,
  `readDeliveryBlocker`, `findDeliveryByPhotoKey`, `readDeliveryRecord`,
  `readDeliveryNotes`, `readDeliveryBoard`, `blockerForSaleView`.
- Outstanding-input reads (136-291): silk returned/outstanding (single +
  batch), `accessoriesDone`, `readAccessoryDoneBatch`, `chunkOf`.
- Draft validation + movements (398-680): `validateDraftLines` (128 lines),
  `verifyUploadedPhoto`, `assertDeliveryAllowed`, `buildDeliveryMovements`,
  `deliverableGuardSql`.
- Lifecycle writes (681-1150): `createDeliveryDraft`,
  `createAndConfirmDelivery` (146 lines), `replaceDeliveryPhoto`,
  `confirmDelivery` (193 lines), `cancelDeliveryDraft`.

Proposed split, one section per follow-up PR, keeping `deliveries.ts` as a
re-export facade so `sales/public.ts` and existing tests keep their import
path unchanged:

1. `delivery-board.ts` — notes/board reads first (least coupled to writes).
2. `delivery-outstanding.ts` — silk/accessory batch readers.
3. `delivery-validation.ts` — draft validation, movements, guard SQL.
4. `delivery-lifecycle.ts` — create/confirm/replace/cancel writes last
   (most coupled: they call validation, movements, and outstanding reads).

Caveats for whoever splits: `deliveries.ts` is in
`scripts/covered-code-hashes.json` (TLC freshness), so a split PR must rerun
the owning TLC model and refresh hashes; internal helpers are shared across
sections (`validateDraftLines` x4 calls, `readAccessoryDoneBatch` x4,
`verifyUploadedPhoto`/`assertDeliveryAllowed` x4), so move leaves before
roots and keep the facade until callers migrate.
