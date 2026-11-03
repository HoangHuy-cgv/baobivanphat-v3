# Backlog

Open work only. Done work lives in git. No business question is open.

## 1. Agent work (no operator answer)

| # | Item | Next step |
| :--- | :--- | :--- |
| B3 | CI on GitHub Actions for the three document tools | Add a workflow that installs Vale, lychee, qsv |
| B5 | Data migration plan from the v2 database | Write it against the decided schema; run it when v2 access exists |
| B12 | Local D1 migrations run through the dev server | Replace `pnpm db:migrate` with `cf d1 migrations apply` when the cf beta accepts a database name or the local id |
| D4 | Phone screens | Draft `docs/business/phone.md` from roles and flow; the operator reviews |
| D5 | Glossary coverage pass | Add a row for every term used in the docs, or a decision that it needs none |

## 2. Needs the operator

| # | Question | Why it blocks |
| :--- | :--- | :--- |
| D6 | Who unlocks a locked account, and after what? | A locked employee has no way back into the app; no role may unlock yet. |
