# Roles

Owns who may perform each business action and what each role may see.

One employee holds one role. Every employee signs in, including a worker, whose only screen is their own
shifts and pay.

## 1. Roles and rank

There is no separate administrator account. The highest authority is the Director.

| Rank | Role | Code | Scope | Device |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Director | `director` | Giám đốc. Commercial and financial control, approves cash refunds | desktop |
| 2 | Workshop manager | `workshop_manager` | Quản lý xưởng. Routing, production, material readiness | desktop |
| 3 | Accountant | `accountant` | Kế toán. Money and the stock book: receipts, payments, wallet, debts, invoices, adjustments, scrap | desktop |
| 4 | Sales | `sales` | Kinh doanh. Customers, drafts, orders, delivery | desktop |
| 5 | Warehouse | `warehouse` | Thủ kho. Counts and drafts receipts and deliveries, moves goods, dispatches to the silk shop | phone |
| 5 | Technician | `technician` | Kỹ thuật. Production execution on the phone: claim a card, pause it, report | phone |
| 5 | Worker | `worker` | Công nhân. Sees only their own shifts and pay | phone |

The three rungs at 5 work on a phone only, and no screen of theirs is built for a desktop. The order inside
that rung carries no authority: none of the three approves anything.

Rank decides who overrides whom when a rule needs an approval. It does not grant every permission: the
workshop manager outranks the accountant, but still cannot see supplier prices.

If the warehouse phone is lost or broken, the accountant drafts the document on a desktop.

Three accountants may hold the same role. They share one permission set, split the work by assignment, and
are told apart by the change log, not by a narrower role.

Assigning a second role is refused with 400 `second_role`. The employee keeps the one role it holds. A
request that names two roles is the same refusal, and a floor helper named in that request stays with none.

The Director, the workshop manager, and the accountant hire, move, and offboard employees from the
`catalog` screen. A new hire carries a name, a phone number, and one role from the five assignable
roles; the Director's chair is never assigned from the screen. The phone number is unique across
employees. A new hire starts with a temporary password and must change it on first sign-in, as §5
requires of every employee. The hire takes the next `NV` code. Every hire, role move, and offboard
writes one change-log row, as [platform.md §2](platform.md#2-change-log) requires. A save that changes
nothing writes no row. A hire whose phone matches another employee is refused with 409
`duplicate_phone`. Assigning the Director's chair from the screen is refused with 400
`director_not_assignable`. Offboarding sets the status to `inactive` and the row leaves the active
list; an inactive employee cannot sign in, and a signed-in session of an employee turned inactive is
refused.

Three actions are excluded from the ladder on purpose: `claim_card`, `pause_or_resume_card`, and
`report_work_step` stay with the technician, the workshop manager, and the Director. The accountant sits above
the technician rung and would otherwise inherit work performed on the shop floor.

The ladder grants an **approval**, never a piece of work. A doing action is granted only to the roles the
matrix names. An approval also reaches every role that ranks above the lowest named role, which is what
`auto` marks in the matrix below.

## 2. Matrix

A cell reads yes for a role the action names, auto for a role that holds it because it ranks above every
named role and the action is an approval, and no for a role that never holds it.

| Action | Director | Workshop manager | Accountant | Sales | Warehouse | Technician | Worker |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Create or edit a draft | yes | yes | yes | yes | no | no | no |
| Create or edit a partner customer role | yes | no | no | yes | no | no | no |
| Deactivate a partner | yes | no | no | no | no | no | no |
| Create or edit a partner supplier role or a material | yes | no | yes | no | no | no | no |
| Create or edit a product, spec, or BOM | yes | yes | no | no | no | no | no |
| Set a product selling price | yes | no | yes | no | no | no | no |
| Attach or replace a design file | yes | yes | yes | yes | yes | yes | no |
| Enter or approve a draft price | yes | yes | yes | no | no | no | no |
| Update items on a confirmed order | yes | yes | no | no | no | no | no |
| Cancel and amend a confirmed order | yes | yes | no | no | no | no | no |
| Set a customer to postpaid | yes | no | no | no | no | no | no |
| Let a prepaid order proceed below the required deposit | auto | auto | yes | no | no | no | no |
| Record a money-in voucher | no | no | yes | draft only | no | no | no |
| Submit a money-in voucher | auto | auto | yes | no | no | no | no |
| Allocate wallet money to an order | no | no | yes | no | no | no | no |
| Record a supplier payment | no | no | yes | no | no | no | no |
| Approve a payment voucher | yes | no | yes | no | no | no | no |
| Record a scrap sale | auto | auto | yes | no | no | no | no |
| Record a stock adjustment | auto | auto | yes | no | no | no | no |
| Select a route | yes | yes | no | no | no | no | no |
| Create an order-driven purchase order | yes | no | yes | no | no | no | no |
| Create a stock-driven purchase order | yes | no | yes | no | no | no | no |
| Draft a receipt | no | no | yes | no | yes | no | no |
| Post a receipt | auto | auto | yes | no | no | no | no |
| Draft a supplier return | no | no | yes | no | yes | no | no |
| Confirm a supplier defect | auto | yes | no | no | no | no | no |
| Post a supplier return | auto | auto | yes | no | no | no | no |
| Dispatch to the silk shop | no | no | yes | no | yes | no | no |
| Draft a print return | no | no | yes | no | yes | no | no |
| Post a print return | auto | auto | yes | no | no | no | no |
| Create a work order | yes | yes | no | no | no | no | no |
| Claim a card | no | no | no | no | no | yes | no |
| Pause or resume a card | no | no | no | no | no | yes | no |
| Mark a card priority | yes | yes | yes | no | no | no | no |
| Complete a card held by someone else | yes | yes | no | no | no | no | no |
| Report a work step | yes | yes | no | no | no | yes | no |
| Correct a step report | auto | yes | no | no | no | no | no |
| Record the quantity lock | auto | auto | yes | no | no | no | no |
| Post a unit settlement | auto | auto | yes | no | no | no | no |
| Draft a delivery note with one photo | no | no | no | yes | yes | no | no |
| Confirm delivery | yes | auto | yes | yes | no | no | no |
| Cancel or close a draft | yes | yes | yes | yes | no | no | no |
| Cancel a confirmed order | yes | no | no | no | no | no | no |
| Approve a cash refund | yes | no | no | no | no | no | no |
| Create a cash refund | no | no | yes | no | no | no | no |
| See every draft and order | yes | yes | yes | no | no | no | no |
| See own drafts and orders | yes | yes | yes | yes | no | no | no |
| See operational order fields | yes | yes | yes | yes | yes | own cards | no |
| See customer prices | yes | yes | yes | own | no | no | no |
| See supplier prices and payables | yes | no | yes | no | no | no | no |
| See every draft price | yes | yes | yes | no | no | no | no |
| See own draft price after a unit price is on the line | yes | yes | yes | yes | no | no | no |
| Unlock a locked account | yes | no | no | no | no | no | no |
| Create an employee | yes | yes | yes | no | no | no | no |
| Change an employee role | yes | yes | yes | no | no | no | no |
| Deactivate an employee | yes | yes | yes | no | no | no | no |

## 3. Screen access

| Screen | Roles |
| :--- | :--- |
| `me` Công và lương | `director`, `workshop_manager`, `accountant`, `sales`, `warehouse`, `technician`, `worker` |
| `catalog` Danh mục | `director`, `workshop_manager`, `accountant` |
| `sales` Bán hàng | `director`, `workshop_manager`, `sales`, `accountant` |
| `purchase` Mua hàng | `director`, `accountant` |
| `production` Sản xuất | `director`, `workshop_manager`, `technician` |
| `inventory` Kho | `director`, `accountant`, `warehouse` |
| `money` Tài chính | `director`, `accountant` |

The three rungs at 5 work on a phone only. The warehouse owns the `inventory` phone layout: draft a receipt,
draft a delivery, move goods to the silk shop. The technician owns the `production` phone layout, limited to
the steps in their charge. The worker owns nothing but `me`, which shows their own shifts and pay and takes no
input. None of the three opens a desktop screen, and the API refuses those screens with 403.

A role that opens a screen it does not hold sees a refusal page with a link home, and the API refuses that
screen's data with 403. The refusal changes no permission: the matrix and this table stay as they are.

## 4. Notes

- Only the Director may move a customer to postpaid, and the move is one way; [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) owns the default and the refusal. The change is logged and applies to **new orders only**; running and completed orders keep the mode they were created with.
- The partner record carries the customer role and the supplier role. Creating a partner needs the action for every role in the request, so a request that carries a role the actor may not create is refused whole with 403. A save that touches a customer-owned field or adds or removes the customer role needs the customer action; a save that touches a supplier-owned field or adds or removes the supplier role needs the supplier action. A save that touches any field the actor may not change is refused whole with 403. [catalog.md §1](catalog.md#1-partner-master) owns the fields.
- Only the Director deactivates a partner. The status is one value on the partner, not one value per role.
- Sales keeps the create and edit permission but has no catalog screen, so the Sales path lands on the sales screen when that module lands.
- Sales sees the price of its own drafts and orders so it can quote the customer. Sales never sees another salesperson's draft, order, or price. An order follows its customer: reassigning the customer moves the open orders to the successor.
- Director, accountant, and workshop manager see all drafts and orders. Warehouse sees the operational fields it needs, not prices.
- The workshop manager sees no supplier prices and no payables.
- Only the warehouse drafts a receipt or a supplier return, and only the accountant posts one. The director
  and the workshop manager step in only for an urgent assignment, with the reason logged, and the workshop
  manager never sees prices on that approval. The accountant drafts only under the phone fallback in §1, and
  that fallback draft is posted by someone else: one person never completes the whole loop
  (decision `v3-purchase-receipt-roles-2026-11-06`).
- The accountant creates purchase orders and sees supplier prices and payables.
- The shop floor never sees money.
- Only the Director and the accountant approve a cash payment voucher. No other role sees the approve control, and the API refuses the action with 403.
- The accountant creates cash refunds; the Director approves them.
- The accountant records money-in vouchers, wallet allocations, supplier payments, and the quantity lock.
- Sales may create a money-in voucher as a **draft**. The accountant checks it and submits; only a submitted voucher moves money. The bank account is chosen on each voucher, because a customer may transfer from a different bank each time.
- The accountant lets a prepaid order proceed when money received is above zero but below the required deposit. At or above it the app advances on its own; with nothing received nothing proceeds. Postpaid has no gate.
- Money allocated to an order covers the tool charge first. [money.md §1.2](money.md#12-allocation) owns the rule.
- Sales fills a draft. After it is sent for a price, Sales does not edit it.
- After the first order-driven purchase order, Director and workshop manager may update item quantity, price, or delivery date, and may add or remove an unreceived line. Anything broader needs cancel and amend. The accountant may not.
- Cancelling a confirmed order is blocked while it still has live children. The children are cancelled newest first, and the Director authorises the whole action.
- Delivery may be confirmed by Sales or the accountant; the warehouse drafts the note.
- Every delivery needs one proof photo, kept for 60 days. A design file is kept for 2 years.
- A technician sees only the unclaimed work of its own step. It cannot see another step's queue.
- The phone app is read-only while offline. A technician cannot report a quantity without a connection.
  The offline refusal reads exactly: Mất kết nối. Cần có mạng để lưu.
- Three accountants share one role and one permission set. Work is split by assignment, not by role, and every posting records the actor in the change log.
- The accountant owns the stock book: adjustments, scrap, stock purchases, and the quantity lock. The warehouse records the physical receipt, issue, and handover.

## 5. Sign-in and lockout

An employee signs in with the phone number stored on its employee row and a password. There is no email
login and no second credential.

Five wrong passwords in a row lock the account. A locked account refuses the correct password too. Every
attempt is written to `sign_in_attempt` with its outcome, and a successful sign-in resets the count.

The Director unlocks a locked account. The unlock writes an `unlock` row, which resets the count, and no other
role unlocks. The control is a one-click action on the locked row of the `employee` tab of the `catalog`
screen, so the Director never types the phone again. The Director reaches it from a phone browser too, and
there is no separate mobile unlock screen. Access follows the role, not the device.

Every employee starts with `must_change_password` set. Until the employee changes the password, every access
route except the change-password route and sign-out refuses with HTTP 409 and error `must_change_password`.
The change-password route uses the existing better-auth `/change-password` endpoint, and a successful change
clears the flag.
