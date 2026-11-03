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
| P2 | Labels for twenty-four glossary terms | [glossary.md](business/glossary.md) lists `priority`, `wrong_spec`, `damaged`, `print_error`, `missing_price` and `quantity_locked` with no label, because the repo has no Vietnamese source for them. It also lists `payment_mode`, `salesperson_id`, `create_customer`, `deactivate_customer`, `save`, `active` and `inactive` with a dash label for the customer screen, and `supplier_name`, `supplier_kind`, `create_supplier`, `material_name` and `create_material` for the supplier and material screens. The accounting unit adds six more: `unit`, `van_phat`, `blowing_machine`, `unit_settlement`, `unit_result` and `internal_account` in [glossary.md §22](business/glossary.md#22-accounting-unit). Decision `v3-glossary-unlabelled-terms-2026-11-03` records the first six; the operator supplies all twenty-four labels. The `prepaid` and `postpaid` labels were shortened from Khách trả trước and Khách trả sau to Trả trước and Trả sau now that the supplier screen uses the same two words; the operator confirms or replaces that wording |
| P3 | Settlement details before money lands | Four things the repo cannot answer: the settlement prefix `QT` is a proposal in [glossary.md](business/glossary.md#15-codes) and the operator confirms or replaces it; how an odd result rounds between two equal halves; whether VAT applies to either half; and which role may post a settlement month. The last one needs a matrix row, so it is a rule change and not a code detail |

## 3. Blocked on its module

| # | Item | Why it is blocked |
| :--- | :--- | :--- |
| D7 | Director unlock control | The control belongs on the `catalog` screen, which [roles.md §3](business/roles.md#3-screen-access) already gives to the director. No agent step until that module lands |

## 4. Phase 2, decide before money and inventory land

| # | Item | Blocking question |
| :--- | :--- | :--- |
| M1 | Blowing machine as an accounting unit | Decided, and it is not a cost center. [erpnext-cost-center-2026-11-03.md](tech/erpnext-cost-center-2026-11-03.md) audits the official ERPNext docs: a cost center carries revenue and cost but never stock, cash, or a balance sheet. The machine buys its own resin, has no legal identity and no bank account, and Vạn Phát holds its money, so the shape is one `unit` value on every stock movement, cash voucher and document, plus a due-to balance against the machine. Rows `v3-machine-is-independent-unit-2026-11-03` and `v3-unit-dimension-not-cost-center-2026-11-03`. Remaining work: build the column into `money` and `inventory` from their first migration, and build the month-end settlement that computes the unit profit and posts the 50/50 split. A second company replaces this only if the machine gains a legal identity or a bank account |
| M2 | Shared party identity for a dual-role partner | Tuệ Nhi is a supplier of Vạn Phát and also a customer, because Vạn Phát issues the invoice for machine goods. Two masters stay for now. The change is one party record that both masters point at, with a nullable reference on each, rather than one table with flags. Decide when the machine arrangement lands |
