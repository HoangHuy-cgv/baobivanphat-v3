# Roles

Owns who may perform each business action and what each role may see.

One employee holds one role. Every employee signs in, including a worker, whose only screen is their personal account (`me`).

## 1. Roles

There is no separate administrator account. The highest authority is the Director.

| Role | Code | Scope | Device |
| :--- | :--- | :--- | :--- |
| Director | `director` | Giám đốc. Commercial and financial control, approves cash refunds, holds backup authority across office, warehouse, and workshop actions | desktop |
| Workshop manager | `workshop_manager` | Quản lý xưởng. Routing, production, material readiness, product specs and BOM | desktop |
| Accountant | `accountant` | Kế toán. Money and the stock book: receipts, payments, advances, debts, invoices, adjustments, scrap, purchase orders, product prices | desktop |
| Sales | `sales` | Kinh doanh. Customers, drafts, orders, delivery | desktop |
| Warehouse | `warehouse` | Thủ kho. Counts and drafts receipts and deliveries, records silk dispatch/return quantities | phone |
| Technician | `technician` | Kỹ thuật. Production execution on the phone: claim a card, pause/resume it, report output and scrap | phone |
| Worker | `worker` | Công nhân. Personal account screen (`me`) only; salary is paid via `PC` (`salary`) | phone |

The three phone roles (`warehouse`, `technician`, `worker`) work on a phone only, and no screen of theirs is built for a desktop. None of the three approves anything.

Following ERPNext's explicit **Role Permissions** model, each action explicitly names the roles allowed to perform it (`yes` or `scoped`), rather than implicitly inheriting permissions through a numeric rank ladder (`1..5`) that could leak accounting or shop-floor permissions across departments.

If the warehouse phone is lost or broken, the accountant drafts the document on a desktop.

Three accountants may hold the same role. They share one permission set, split the work by assignment, and
are told apart by the change log, not by a narrower role.

Assigning a second role is refused with 400 `second_role`. The employee keeps the one role it holds. A
request that names two roles is the same refusal, and a floor helper named in that request stays with none.

The Director, the workshop manager, and the accountant hire, move, and offboard employees from the
`catalog` screen. A new hire carries a name, a phone number, and one role from the six assignable
roles; the Director's chair is never assigned from the screen. The phone number is unique across
employees. A new hire starts with a temporary password and must change it on first sign-in, as §5
requires of every employee. The hire takes the next `NV` code. Every hire, role move, and offboard
writes one change-log row, as [glossary.md §15](glossary.md#15-codes-and-change-log) requires. A save that changes
nothing writes no row. A hire whose phone matches another employee is refused with 409
`duplicate_phone`. Assigning the Director's chair from the screen is refused with 400
`director_not_assignable`. Offboarding sets the status to `inactive` and the row leaves the active
list; an inactive employee cannot sign in, and a signed-in session of an employee turned inactive is
refused.

## 2. Explicit Role Permissions Matrix

A cell reads `yes` for a role explicitly granted the action, a scoped note (`draft only`, `own`, `own cards`) when granted within that role's scope, and `no` when refused with 403.

| Action | Director | Workshop manager | Accountant | Sales | Warehouse | Technician | Worker |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Create or edit a draft | yes | yes | yes | yes | no | no | no |
| Create or edit a partner customer role | yes | no | no | yes | no | no | no |
| Deactivate a partner, product, or material | yes | no | no | no | no | no | no |
| Create or edit a partner supplier role or a material | yes | no | yes | no | no | no | no |
| Create or edit a product, spec, or BOM | yes | yes | yes | no | no | no | no |
| Set a product selling price | yes | no | yes | no | no | no | no |
| Attach or replace a design file | yes | yes | yes | yes | yes | yes | no |
| Enter or approve a draft price | yes | yes | yes | no | no | no | no |
| Edit a confirmed order (before child docs exist) | yes | yes | yes | no | no | no | no |
| Cancel a confirmed order | yes | no | no | no | no | no | no |
| Change a customer payment mode (`prepaid` ↔ `postpaid`) | yes | no | no | no | no | no | no |
| Record a money-in voucher (`PT`) | yes | no | yes | draft only | no | no | no |
| Approve / post a money-in voucher (`PT`) | yes | no | yes | no | no | no | no |
| Record or approve a payment voucher (`PC`) | yes | no | yes | no | no | no | no |
| Create a cash refund (`PC` `customer_refund`) | yes | no | yes | no | no | no | no |
| Approve a cash refund (`PC` `customer_refund`) | yes | no | no | no | no | no | no |
| Record a scrap sale or stock adjustment | yes | no | yes | no | no | no | no |
| Select a route | yes | yes | no | no | no | no | no |
| Create a purchase order (`PO`) | yes | no | yes | no | no | no | no |
| Draft a receipt, supplier return, or print return | yes | no | yes | no | yes | no | no |
| Post a receipt, supplier return, or print return | yes | no | yes | no | no | no | no |
| Dispatch to the silk shop | yes | no | yes | no | yes | no | no |
| Create a work order (`SX`) | yes | yes | no | no | no | no | no |
| Claim, pause, resume, or report a job card | yes | yes | no | no | no | yes | no |
| Mark a card priority | yes | yes | yes | no | no | no | no |
| Correct a step report | yes | yes | no | no | no | no | no |
| Draft a delivery note with one photo | yes | no | yes | yes | yes | no | no |
| Confirm delivery | yes | no | yes | yes | no | no | no |
| Cancel or close a draft | yes | yes | yes | yes | no | no | no |
| See drafts, orders, and customer prices | yes | yes | yes | own | no | no | no |
| See operational order fields | yes | yes | yes | yes | yes | own cards | no |
| See supplier prices and payables | yes | no | yes | no | no | no | no |
| Unlock a locked account | yes | no | no | no | no | no | no |
| Create, change role, or deactivate an employee | yes | yes | yes | no | no | no | no |

## 3. Screen access

| Screen | Roles |
| :--- | :--- |
| `me` Cá nhân | `director`, `workshop_manager`, `accountant`, `sales`, `warehouse`, `technician`, `worker` |
| `catalog` Danh mục | `director`, `workshop_manager`, `accountant` |
| `sales` Bán hàng | `director`, `workshop_manager`, `sales`, `accountant` |
| `purchase` Mua hàng | `director`, `accountant` |
| `production` Sản xuất | `director`, `workshop_manager`, `technician` |
| `inventory` Kho | `director`, `accountant`, `warehouse` |
| `money` Tài chính | `director`, `accountant` |

The three phone roles (`warehouse`, `technician`, `worker`) work on a phone only. The warehouse owns the `inventory` phone layout: draft a receipt,
draft a delivery, and record silk dispatch/return quantities. The technician owns the `production` phone layout, limited to
the steps in their charge. The worker owns nothing but `me` (personal account and password change; payroll is paid via `PC` `salary` vouchers).
None of the three opens a desktop screen, and the API refuses those screens with 403.

A role that opens a screen it does not hold sees a refusal page with a link home, and the API refuses that
screen's data with 403. The refusal changes no permission: the matrix and this table stay as they are.

## 4. Notes

- Only the Director may change a customer's payment mode between `prepaid` and `postpaid` ([money.md §1.2](money.md#12-payment-mode-and-the-two-prepaid-gates)). The change is logged and applies to **new orders only**; running and completed orders keep the mode they were created with.
- The partner record carries the customer role and the supplier role. Creating a partner needs the action for every role in the request, so a request that carries a role the actor may not create is refused whole with 403. A save that touches a customer-owned field or adds or removes the customer role needs the customer action; a save that touches a supplier-owned field or adds or removes the supplier role needs the supplier action. A save that touches any field the actor may not change is refused whole with 403. [catalog.md §1](catalog.md#1-partner-master) owns the fields.
- Only the Director deactivates a partner, product, or material. The status is one value on the record.
- Sales keeps the customer create and edit permission on the sales screen.
- Sales sees its own drafts, orders, and prices so it can quote the customer. Sales never sees another salesperson's draft, order, or price. An order follows its customer: reassigning the customer moves the open orders to the successor.
- Director, accountant, and workshop manager see all drafts and orders. Warehouse sees the operational fields it needs, not prices.
- The workshop manager sees no supplier prices and no payables.
- The warehouse or the accountant drafts a receipt or a supplier return, and the accountant (or Director) posts it.
- The accountant (or Director) creates purchase orders and sees supplier prices and payables.
- The shop floor never sees money.
- Only the Director and the accountant approve a cash payment voucher (`PC`). No other role sees the approve control, and the API refuses the action with 403.
- The accountant creates cash refunds (`customer_refund`); the Director approves them.
- The accountant records money-in vouchers (`PT`) and supplier payments (`PC`) with reference lines (`cash_voucher_line`) against orders and purchase documents, and may attach reference lines to consume unallocated advances on posted `PT` vouchers.
- Sales may create a money-in voucher as a **draft**. The accountant or Director checks it and posts it; only a posted voucher moves money. The bank account is chosen on each voucher.
- A prepaid order with `order_paid = 0` proceeds nowhere (Gate 1); once `order_paid > 0`, the accountant and QLSX check the received deposit on the order and proceed without an extra override button. Running an accessory step or confirming delivery on a prepaid order requires `order_receivable = 0` (Gate 2). Postpaid has no gate.
- Sales, the accountant, the workshop manager, and the Director may edit a `draft` until it is confirmed to `sale`.
- Before the first child purchase order, work order, or print job exists, the Director, the workshop manager, or the accountant may edit a confirmed `sale` order with a reason recorded in `change_log`.
- Cancelling a confirmed order is blocked while it still has live children. The children are cancelled newest first, and the Director authorises the whole action.
- Delivery may be confirmed by Sales, the accountant, or the Director; the warehouse drafts the note.
- Every delivery needs one proof photo, kept for 60 days. A design file is kept for 2 years.
- A technician sees the active work of its own step and cannot see another step's queue.
- The phone app is read-only while offline. A technician cannot report a quantity without a connection.
  The offline refusal reads exactly: Mất kết nối. Cần có mạng để lưu.
- Three accountants share one role and one permission set. Work is split by assignment, not by role, and every posting records the actor in the change log.
- The accountant owns the stock book: adjustments, scrap, and stock purchases. The warehouse records the physical receipt, issue, and handover.

## 5. Sign-in and lockout

An employee signs in with the phone number stored on its employee row and a password. There is no email
login and no second credential.

Five wrong passwords in a row lock the account. A locked account refuses the correct password too. Every
attempt is written to `sign_in_attempt` with its outcome, and a successful sign-in resets the count.
Only the Director unlocks a locked account. The unlock control sits on the `catalog` screen and writes an
`unlock` row in `sign_in_attempt`, which resets the failure count from that point on. Every other role is
refused with 403.

Every employee starts with a temporary password and `must_change_password` set. While that flag is set, every
authenticated route except the password-change route and sign-out refuses with 409 `must_change_password`.
Changing the password clears the flag.

## 6. Phone layout and offline behaviour

The phone shows the same web app at the same URL as the office, using a responsive layout supporting a minimum width of 390 px (not a second app or native shell).

- **Surfaces**:
  - `inventory` (Kho — `warehouse`): Drafts a receipt (`Nhập kho`), a supplier return (`Trả hàng NCC`), or a delivery with a proof photo (`Giao hàng`), and records sent/returned quantities on a silk `print_job`.
  - `production` (Sản xuất — `technician`): Opens active job cards of its own step (from the Telegram link or step list), claims (`Nhận thẻ`), pauses (`Tạm dừng`), resumes (`Tiếp tục`), reports good output (`Báo số lượng`), and weighs end-of-run scrap (`scrap_in`). The phone shows no kanban board.
  - `me` (Cá nhân — `worker` and all roles): Personal account and password change.
- **Offline behaviour**: The phone app is read-only while offline. Creating a draft, claiming/pausing/resuming/reporting a card, or weighing scrap requires a connection; offline saves are refused with: `Mất kết nối. Cần có mạng để lưu.` There is no local offline queue.
