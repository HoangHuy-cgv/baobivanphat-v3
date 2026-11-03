# Platform rules

Two rules every document depends on. [glossary.md §15](glossary.md#15-codes) owns what a code looks
like. This file owns when a code is issued, and what an edit writes down.

## 1. Codes

A code is issued by `allocateCode` in the platform module, and by nothing else. The caller passes the
prefix and the id of the user action that needs the code.

- **One table.** `code_allocation` holds one row per issued code, and that row is the number. There is
  no counter in a second table, and no module keeps a copy.
- **One series.** A master prefix is one series and never resets. A document prefix is one series per
  month, keyed by the year and month, and resets on the first day of a month.
- **Unique and sequential.** Within a series the values are 1, 2, 3, with no hole and no repeat. The
  database picks the next value inside the statement that stores the row, and a unique index on the
  series and value pair refuses a second row with the same number.
- **Spent once.** A stored row is never updated and never deleted, so a cancelled or deleted document
  never returns its number. The code after `DH-2611-007` is `DH-2611-008`, whatever happened to the
  document that carried `007`.
- **One action, one code.** The request id names the user action. A repeated call with the same request
  id returns the stored code and takes no new number, so a retry after a lost response is safe.
- **A failed call spends nothing.** A call that refuses stores no row, so the series keeps its last
  value and the next call takes it. The refusals are an unknown prefix, an empty request id, and a full
  series.
- **Full series.** A document series holds 999 codes in a month and a master series holds 99,999 codes.
  A call on a full series refuses and stores nothing.
- **The month boundary is 00:00 Asia/Ho_Chi_Minh.** A code issued at 2026-12-01 00:05 in Vietnam
  carries `2612`.
- **Allocate last.** A caller validates its own data first, then allocates the code immediately before
  the write that stores it. A caller that fails after allocating has spent a number.

The format is owned by [glossary.md §15](glossary.md#15-codes). Never parse a code to infer a field.

## 2. Change log

The change log answers who changed which field of which record, and when.

- **One row per changed field.** A row carries the entity, the entity id, the field, the value before,
  the value after, the actor, and the time.
- **A reason when a rule asks for one.** A correction that a rule requires a reason for carries it in
  the same row ([flow.md §1.1](flow.md#11-correction-after-submission)). A rule that asks for no reason
  leaves the field empty.
- **A person writes it.** The actor is the signed-in employee, taken from the session. A call with no
  actor writes nothing, so a change made by a rule or a scheduled job leaves no row. A derived value is
  never logged.
- **No change, no row.** A save where the value before equals the value after writes nothing.
- **Append only.** No row is updated and no row is deleted, neither by the app nor by the database. A
  correction is a new row. `change_log` refuses both at the database level.
- **Intent, not state.** A row records one human action on one field. It is not a copy of the record
  and not a snapshot of every column.
- **Empty before.** An empty before value means the field had no value before the edit.
