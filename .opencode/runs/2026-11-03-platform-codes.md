# Platform codes and change log

Date: 2026-11-03

Scope: `platform` module plus docs. One migration, no production write, no deploy, no push.

## What shipped

- `code_allocation`: one row per issued code, keyed by series and request id, with a unique
  `(series, value)` pair. The next value is computed inside the insert, so no counter exists elsewhere.
- `change_log`: one row per changed field, with triggers that refuse UPDATE and DELETE.
- `platform.md` owns two rules, codes and the change log. `glossary.md §15` still owns the code format.
- Two new gate steps: `check-platform.mjs codes` and `check-platform.mjs change-log`.
- Three technical decision rows: allocation table, month boundary at 00:00 Vietnam time, human-only log.

## Evidence, run by the reviewer

`pnpm check`: 13/13 pass.

`node scripts/verify-platform.mjs` against the local D1 database through `cf dev`, exit 0:

```text
ok  20 concurrent calls issue 20 distinct codes
ok  20 concurrent calls take 20 consecutive numbers
ok  three retries of one action issue one code
ok  a refused call leaves no row
ok  23:59:59 in Vietnam stays in the old month   SX-9905-001
ok  00:00:00 in Vietnam opens the new month      SX-9906-001
ok  a master series never resets across a month  CTI-00007 then CTI-00008
ok  no code is issued twice in the whole table
ok  change_log refuses an update
ok  change_log refuses a delete
verify-platform passed: 104 allocations, 3 change rows on DB-baobivanphat-v3
```

The local dev database keeps those rows on purpose, because both tables are append-only.

## Not verified

- No screen or HTTP route issues a code yet. The proof imports the module surface in a script.
- The gate step uses `node:sqlite`, the engine D1 runs, so CI can exercise migrations without
  starting `cf dev`. A production D1 run was not made.
- A caller that fails after allocating spends a number. `platform.md §1` states the rule and no
  consumer module exists to close the window.
- Nothing was measured on production.
