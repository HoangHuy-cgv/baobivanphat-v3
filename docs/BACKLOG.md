# Backlog

Open work only. Done work lives in git. No business question is open: the two that were open are answered
in [decisions.tsv](decisions.tsv) on 2026-11-03.

## 1. Agent work (no operator answer)

None. The glossary coverage pass is now a build step: `node scripts/check-glossary.mjs` runs inside `pnpm check`
and fails on any identifier in `docs/business` that has no glossary row and no allowlist reason.

## 2. Needs the operator

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B5 | Run the v2 data migration | The map is written: [v2-to-v3.md](migration/v2-to-v3.md) and `v2-columns.tsv`. Running it needs read access to the v2 database |
| B12 | `cf d1 migrations apply` replaces `pnpm db:migrate` | `cf` needs a D1 database ID and rejects a name, a binding name, and the hashed filename of the local state (measured 2026-11-03). Creating the database needs account access |
| P1 | Real phone numbers for placeholder rows | Production holds 33 employee, user and account rows. Seven rows (derived: 8 imported placeholders minus 1 deleted) still carry the employee code as the phone number with `use_app` 0, so those people cannot sign in until the operator supplies real numbers. The seed endpoint stays off in production |
| P2 | Labels for nineteen glossary terms | [glossary.md](business/glossary.md) lists `priority`, `wrong_spec`, `damaged`, `print_error`, `missing_price` and `quantity_locked` with no label, because the repo has no Vietnamese source for them. It now also lists `payment_mode`, `salesperson_id`, `create_customer`, `deactivate_customer`, `save`, `active` and `inactive` with a dash label for the customer screen, and `supplier_name`, `supplier_kind`, `supplier_term`, `create_supplier`, `material_name` and `create_material` for the supplier and material screens. Decision `v3-glossary-unlabelled-terms-2026-11-03` records the first six; the operator supplies all nineteen labels |

## 3. Blocked on its module

| # | Item | Why it is blocked |
| :--- | :--- | :--- |
| D7 | Director unlock control | The control belongs on the `catalog` screen, which [roles.md §3](business/roles.md#3-screen-access) already gives to the director. No agent step until that module lands |
