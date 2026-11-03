# Catalog: customer master

Date: 2026-11-03

Scope: new `catalog` module, one migration, docs, one browser spec. No production write, no deploy, no push.

## Operator answers recorded

- The Director may create and edit a customer master. Sales keeps its yes.
- Only the Director may deactivate a customer master. That is a new matrix row.
- Payment mode is one way: prepaid to postpaid by the Director, never back. A new customer starts prepaid.

Rows: `v3-director-customer-master-2026-11-03`, `v3-customer-deactivate-director-2026-11-03`,
`v3-payment-mode-one-way-2026-11-03`. `roles.md §2` now holds 51 actions, `money.md §1.3` holds the one-way
rule, and `catalog.md §1` owns the field shape and the create, edit and deactivate rules.

## Evidence, run by the reviewer

`pnpm check`: 13/13 pass, matrix `51 actions x 6 roles, 6 screens`, 157 decision records valid.

`pnpm test:e2e`: 3 passed, including the new `customer-master.spec.ts`. The run printed
`create: 201 KH-00016 prepaid`, `accountant: create 403, deactivate 403, list visible`,
`mode: prepaid to postpaid 200, back 409`, `concurrent: KH-00020, KH-00021`,
`deactivate: 200, row gone, status logged`.

The module was also read for the policy rules: no `useEffect`, no narrative comment, no database call in a
view, no deep import from `catalog` into `platform` or `access`.

Because the change-log check was relaxed from matching the table name or the writer symbol to matching the
table name, the reviewer probed it: a file outside `platform` containing a direct `change_log` write made the
step print `FAIL` and exit 1, and removing the file returned exit 0.

## Debt accepted for now

- `access/public.ts` now exports `LABEL`, `SCREEN_LABEL` and the `Me` type, which live in its `views/`. Two
  modules read screen labels now, so the vocabulary belongs in `platform` rather than leaking from another
  module's views. Not fixed in this change.
- Creating a customer writes no change-log row, because a create is not an edit. `catalog.md §1` states it.

## Not verified

- The Sales create path, because the sales screen does not exist.
- Production was not touched and no remote migration was applied.
- Thirteen Vietnamese labels are still dashes, tracked in backlog `P2`.
