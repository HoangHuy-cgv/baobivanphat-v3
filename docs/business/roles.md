# Roles

Owns who may perform each business action and what each role may see.

One employee holds exactly one role. A role holds many permissions. There is no multi-role employee,
and no second role table.

## 1. Roles

| Role | Code | Scope | Device |
| :--- | :--- | :--- | :--- |
| Admin | `Admin` | Full system | desktop |
| Director | `director` | Giám đốc. Commercial and financial control | desktop |
| Workshop manager | `workshop_manager` | Quản lý xưởng. Routing, production, material readiness | desktop |
| Sales | `sales` | Kinh doanh. Customers, drafts, orders, delivery | desktop |
| Accountant | `accountant` | Kế toán. Receipts, payments, wallet, debts, invoices | desktop |
| Warehouse | `warehouse` | Kho. Receiving, stock, print dispatch and return, delivery confirmation | desktop |
| Technician | `technician` | Kỹ thuật. Production execution | phone |
| Production worker | `worker` | Công nhân. Production execution | phone |

## 2. Matrix

| Action | Admin | Director | Workshop manager | Sales | Accountant | Warehouse | Technician | Worker |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Create or edit a draft | yes | yes | yes | yes | yes | no | no | no |
| Enter or approve a draft price | yes | yes | yes | no | yes | no | no | no |
| Update items on a confirmed order: quantity, unit price, delivery date, add or remove an unreceived line | yes | yes | yes | no | no | no | no | no |
| Set a customer to postpaid | yes | yes | no | no | no | no | no | no |
| Let a prepaid order proceed when money received is above zero and below half | yes | no | no | no | yes | no | no | no |
| Record a receipt | yes | no | no | no | yes | no | no | no |
| Allocate wallet money to an order | yes | no | no | no | yes | no | no | no |
| Record a supplier payment | yes | no | no | no | yes | no | no | no |
| Select a route | yes | yes | yes | no | no | no | no | no |
| Create an order-driven purchase order | yes | yes | no | no | yes | no | no | no |
| Create a stock-driven purchase order | yes | yes | no | no | yes | no | no | no |
| Receive a purchase order or record a supplier return | yes | no | no | no | no | yes | no | no |
| Dispatch or receive a print job | yes | no | no | no | no | yes | no | no |
| Create a work order | yes | yes | yes | no | no | no | no | no |
| Claim a job card | yes | no | no | no | no | no | yes | yes |
| Start or report a work step | yes | yes | yes | no | no | no | yes | yes |
| Correct a step report | yes | no | yes | no | no | no | no | no |
| Record the quantity lock | yes | no | no | no | yes | no | no | no |
| Confirm delivery | yes | yes | no | yes | yes | yes | no | no |
| Cancel or close a draft quotation | yes | yes | yes | yes | yes | no | no | no |
| Cancel a confirmed order | yes | yes | no | no | no | no | no | no |
| Approve a cash refund | yes | yes | no | no | no | no | no | no |
| Create a cash refund | yes | no | no | no | yes | no | no | no |
| See every draft and order | yes | yes | yes | no | yes | no | no | no |
| See own drafts and orders | yes | yes | yes | yes | yes | no | no | no |
| See operational order fields | yes | yes | yes | yes | yes | yes | own cards | own cards |
| See customer prices | yes | yes | yes | own | yes | no | no | no |
| See supplier prices and payables | yes | yes | no | no | yes | no | no | no |
| See every draft price | yes | yes | yes | no | yes | no | no | no |
| See own draft price after a unit price is on the line | yes | yes | yes | yes | yes | no | no | no |

## 3. Screen access

A signed-in role may open a screen only when that role is named in the cell.

| Screen | Roles |
| :--- | :--- |
| `catalog` Danh mục | `Admin`, `director`, `workshop_manager`, `accountant` |
| `sales` Đơn hàng | `Admin`, `director`, `workshop_manager`, `sales`, `accountant`, `warehouse` (read-only) |
| `purchase` Mua hàng | `Admin`, `director`, `accountant`, `warehouse` |
| `production` Sản xuất | `Admin`, `director`, `workshop_manager`, `technician`, `worker` |
| `inventory` Kho | `Admin`, `director`, `warehouse` |
| `money` Tài chính | `Admin`, `director`, `accountant` |

The v2 screen codes `orders` and `finance` are retired and map to `sales` and `money`.

## 4. Notes

- New customers default to prepaid. Director or Admin moves a customer to postpaid when eligible. The change is logged; there is no separate approval step.
- Sales sees the price of its own drafts and orders so it can quote the customer. Sales never sees another salesperson's draft, order, or price.
- Director, accountant, and workshop manager see all drafts and orders. Warehouse sees the operational fields it needs, not prices.
- The workshop manager sees no supplier prices and no payables.
- The accountant creates purchase orders and sees supplier prices and payables.
- The shop floor never sees money.
- The accountant creates cash refunds; the Director approves them.
- The accountant records receipts, wallet allocations, and supplier payments.
- The accountant lets a prepaid order proceed when money received is above zero and below half of the order total. At half or above the app advances on its own; with nothing received nothing proceeds. Postpaid has no gate.
- Money allocated to an order covers the cylinder charge first, and the cylinder's `paid` flag sets itself when it is covered.
- Sales fills a draft. After it is sent for a price, Sales does not edit it. Sales may cancel or close a rejected draft with a reason note.
- After the first order-driven purchase order, Admin, Director, and workshop manager may update item quantity, price, or delivery date, and may add or remove an unreceived line. Anything broader needs cancel and amend. The accountant may not.

- Cancelling a confirmed order is blocked while it still has live children. The children are cancelled newest first, and Admin or Director authorises the whole action.
- An intentional edit before that purchase order stores actor, field, before, after, and time. Automatic activity is not stored.
- The accountant records the quantity lock. That lock has no override.
- Supplier terms are `immediate` by default. Only a supplier marked `credit` leaves a payable open. The print shop is `credit` and is paid monthly.
- Delivery may be confirmed by Sales, the accountant, or Warehouse.
- Every delivery batch needs at least one proof photo.
- A worker sees only the unclaimed work of its own step. It cannot see another step's queue.
- The phone app is read-only while offline. A worker cannot report a quantity without a connection; the app says so instead of queueing the report.
- A worker sees only work it has claimed. A technician and a worker report on the same job card; the workshop manager corrects a wrong report and the correction is logged.
