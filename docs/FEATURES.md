# v3 features

One row per feature. `Goal` is why it exists. `Done when` is the end state a stranger can check.
`See what` is the artifact a worker must return. `Doc` is the file that owns the rule.

No row is implemented before its `Doc` section exists. No row is closed without its `See what`.

## catalog

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | Customer master | One row per buyer, with prepaid/postpaid mode and assigned salesperson | Create, edit, deactivate; mode change is logged | Recording of create + edit, plus the row in the list | money.md §1.3, roles.md §4 |
| C2 | Supplier master | One row per supplier with kind and payment term | kind ∈ material/silk/cylinder/both and term ∈ immediate/credit enforced | Diff of the constraint + a rejected save | supply.md §5.2, money.md §2 |
| C3 | Product spec | Physical spec drives the factory, not the product name | Five pouch dimensions stored per `pouch-matrix.md` §6–7; order line snapshots them | Two orders, old and new spec | supply.md §2, pouch-matrix.md |
| C4 | Product BOM | Material consumption per unit, separate from spec | BOM rows editable; changing BOM never touches an existing order | Two orders, different snapshots | supply.md §2 |
| C5 | Material master | Every purchasable input has an item, else stock cannot move | A purchase line cannot be saved without a linked item | The rejected save | supply.md §5.2 |
| C6 | Employee master | One person, one role | Role is a single value from the eight-role list | Employee row + rejected second role | roles.md §1 |
| C7 | Cylinder master | Customer property with a last-known place | Five locations from `glossary.md` §12; no stock document; charge passes to the order | Cylinder list with location column | glossary.md §12, money.md §1.3 |

## sales

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S1 | Draft order | A quotation is the same record, not a second table | Draft created with lines and no product code | List shows the draft | flow.md §1 |
| S2 | Confirm order | `draft → sale` creates the product code and opens the receivable | State change, product code exists, receivable = order total | Before/after row | flow.md §1 |
| S3 | Pre-PO record lock | The first order-driven purchase order freezes the sales record | Edits after that order are rejected | Rejected edit + history row | flow.md §1.1, roles.md §4 |
| S4 | Intentional edit history | Only human edits are logged | Actor, field, before, after stored; automatic changes not stored | Two edits, one logged | flow.md §1.1 |
| S5 | Cancel draft | Sales closes a rejected quotation with a reason | `draft → cancel` with note; code not reused | Cancelled row + note | flow.md §1 |
| S6 | Cancel confirmed order | Only Director or Admin, only allowed states | Cancelled only with no work order, no delivery, no open print job, no received PO | Rejected cancel in each blocking case | flow.md §8 |
| S7 | Auto-hide stale draft | A dead quotation leaves the list, not history | Hidden 15 days after last goods line is priced, with no deposit | Row disappears, still queryable | flow.md §1 |
| S8 | Line quantity ledger | One place holds ordered/received/produced/delivered/locked/remaining | All six derived, none typed by hand | Ledger after 2 receipts + 2 deliveries | flow.md §2 |
| S9 | Quantity lock | The commercial basis switches from ordered to actual | Lock recorded; amount to collect = settlement total | Order before/after lock | flow.md §2.1, money.md §1.4 |

## purchase

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | Order purchase | Buy what this order needs | `origin=order` requires one sales order; carries printed_film or pouch only | Purchase order linked to the order | supply.md §5.1 |
| P2 | Stock purchase | Replenish shared stock | `origin=stock` carries no sales order and no printed_film | Purchase order with no order link | supply.md §5.1 |
| P3 | Material need | Show the BOM need, the human decides the buy | One advisory row per BOM layer; zero clears the line | Need screen before and after confirmation | supply.md §5.3 |
| P4 | Goods receipt | Received quantity is the only thing that enters stock | Over-receipt blocked; partial keeps the line open | Rejected over-receipt + partial receipt | supply.md §5.4, flow.md §3 |
| P5 | Supplier return | Wrong material goes back, payable shrinks | Return needs reason + warehouse confirm; stock and payable both drop | Return posted, both numbers move | supply.md §5.4, money.md §2 |
| P6 | Computed PO status | Status follows receipts, never an edit | 1 of 2 received shows `partial_receipt` | Purchase order with one partial receipt | supply.md §5.2 |

## print

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | Create print job | One dispatch to one silk shop, many orders | Job holds lines from several orders; one open job per order | Job with 3 orders | supply.md §7.1–7.2 |
| R2 | Dispatch slip | The shop needs one A5 paper | Printable slip lists every order and quantity | Printed slip | supply.md §7.2 |
| R3 | Return | Goods come back in several deliveries | Quantity recorded per order line, never split proportionally | Two partial returns, job closes | supply.md §7.3 |
| R4 | Write-off | A short return closes the job | Write-off quantity + reason; stock drops; no payable | Job closed with write-off | supply.md §7.3 |
| R5 | Outstanding view | See what is still at the shop | Lines with sent − returned > 0, grouped by shop and job | Screen with 2 open jobs | supply.md §7.5 |
| R6 | Print payable | The shop bills monthly, ex-VAT | Payable opens on returned quantity, not sent quantity | Payable after a partial return | supply.md §7.4, money.md §2 |

## production

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| M1 | Sales work order | One line, one receipt batch | Skip set frozen at creation; several work orders per line is normal | Two work orders from two batches | flow.md §4, supply.md §8.1 |
| M2 | Stock work order | Rebuild inventory without a customer order | `origin=stock` carries no sales order and no accessory step; output returns to stock | Stock work order after a shortage report | glossary.md §4, flow.md §4.1 |
| M3 | Material reservation | No negative stock | `waiting_materials` until fully reserved, then `ready` | Work order blocked, then released | flow.md §4.2 |
| M4 | Report step | The worker reports output, not waste | Good quantity entered, waste computed, output > input rejected | Rejected over-report | supply.md §8.2 |
| M5 | Step chaining | A step consumes only what the previous reported | Next step capped by previous reported quantity | Capped report | flow.md §4.3 |
| M6 | Cut conversion | Metres become bags | `theoretical_bags = slit_meter*1000/cut_pitch_mm*lanes` | Report showing computed waste | supply.md §8.2 |
| M7 | Accessory steps | Spout, handle, tag run after the lock | Order spout → handle → tag; `tui_ngcs` requires spout | Accessory report | supply.md §8.4 |
| M8 | Kanban | The floor sees work, not money | One card per unskipped step; drag does not change quantity | Board with skipped steps absent | supply.md §8.7 |
| M9 | Rework | A finished step is never reopened | Rework is a new work order with a reason | New work order linked to the old | supply.md §8.6 |
| M10 | Claim and notify | Workers pick up work on a phone | Worker gets a Zalo or Telegram message, opens the card, claims it, sees only claimed work | Phone screenshot of the message and the claimed card | roles.md §4, supply.md §8.7 |

## delivery

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| D1 | Delivery note | Proof that goods left | At least one photo required to reach done | Rejected save with zero photos | flow.md §6, roles.md §4 |
| D2 | Delivery caps | Physical tolerance, not sloppy data | May exceed ordered; capped by produced, or by received for trading/single_film | Over-cap rejected | flow.md §6 |
| D3 | Many deliveries | One order ships in parts | Several delivery notes per order | 3 notes, ledger sums them | flow.md §6 |
| D4 | Short-delivery refund | Customer is not charged for bags that never came | Refund from delivered total, cylinder excluded | Refund voucher created | money.md §3.1 |

## inventory

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| I1 | Stock ledger | One append-only truth | Every movement is a row; balance is derived | Balance rebuilt from ledger equals displayed balance | POLICY §4, supply.md §6 |
| I2 | Movement kinds | Every stock change has a reason | Ten kinds enforced by constraint | Rejected unknown kind | glossary.md §14 |
| I3 | Manual adjustment | Counts drift, corrections stay visible | Adjustment always leaves a ledger row with an actor | Adjustment row | supply.md §6 |
| I4 | Cylinder location | Know where the customer's tool is | Location change recorded; only last location kept | Cylinder row after a move | glossary.md §12 |

## money

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Y1 | Receive money | Money arrives before it is assigned | Allocate to orders FIFO, or mark as top-up | Receipt with 2 allocations + remainder | money.md §1.2, §4 |
| Y2 | Wallet | One balance per customer, never negative | balance = received − allocated − refunded | Negative attempt rejected | money.md §1.1 |
| Y3 | Prepaid block | Do not start the factory on an unpaid order | 50 % passes; 10–50 % needs accountant override; ≤10 % blocks | Three attempts, three outcomes | money.md §1.3 |
| Y4 | Pay supplier | One voucher, many documents | Partial payment allowed; never exceeds open payable | Over-payment rejected | money.md §2 |
| Y5 | Refund | Overpayment goes back, with approval | Accountant creates, Director approves | Refund waiting for approval | money.md §3.3 |
| Y6 | Two cash origins | Automatic and manual, one ledger | Both write `cash_voucher` with an `origin` field | One of each in the same table | money.md §4.1 |
| Y7 | Receivables, payables, aging | Know who owes what | Reports from money.md §8 | Three reports exported | money.md §8 |
| Y8 | Invoice flag | Track, do not issue | Flag toggles; no number, no date, no PDF | Toggled flag on order and purchase order | money.md §7 |
| Y9 | Accounting-ready data | No migration when the accounting module arrives | Every field in money.md §9 is stored and survives a round trip | Export of one month that maps to the listed books | money.md §9 |

## access

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Sign in | Phone number, lockout, audit | Lockout after failures; every attempt audited | 3 failed attempts → locked row | roles.md §1 |
| A2 | Permission matrix | One table decides every action | Matrix from roles.md §2 enforced in the service layer | Denied action returns 403 | roles.md §2 |
| A3 | Screen access | A role opens only its screens | Six screens gated per roles.md §3 | Two roles, two sidebars | roles.md §3 |
| A4 | Own versus all | Sales sees only its own book | Sales cannot read another salesperson's order or price | Cross-read denied | roles.md §4 |

## platform

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Z1 | Sequences | Codes are gapless per prefix | `DH / PN / PX / PO / SX / IN / PT / PC` from one table | Two concurrent creates, no duplicate | glossary.md §15 |
| Z2 | Attachments | Photos and design files live outside the database | Upload, link to any entity, serve by key | Photo opens from the delivery | glossary.md §1 |
| Z3 | Change log | Who changed what, when | entity, field, before, after, actor, time | Log row after an edit | flow.md §1.1 |

## Build order

All six screens ship. Build them in this order; none is optional.

1. `platform` + `access` — nothing works without sign-in and codes
2. `catalog` — master data, including the pouch matrix
3. `sales` — the root document
4. `purchase` + `inventory` — material in
5. `production` — the factory, both work order origins
6. `delivery` — goods out
7. `money` — the books that follow
8. `print` — silk dispatch, last because it depends on three modules
