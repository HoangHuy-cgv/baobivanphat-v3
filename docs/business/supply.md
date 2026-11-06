# Supply

Owns product groups, units, product spec, BOM, routes, procurement, receiving, inventory, print jobs,
and production. Sales states and work steps live in `flow.md`. Money lives in `money.md`.
Pouch construction lives in `pouch-matrix.md`.

## 1. Product groups and units

| Group | Label | Unit | Stock | Print | Workshop |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `laminated_pouch` | Túi màng ghép | `piece` | no | rotogravure or offset at a supplier | by route |
| `laminated_roll` | Cuộn màng ghép | `meter` | no | rotogravure or offset at a supplier | laminate, splitting inside it |
| `single_film_pouch` | Túi màng đơn | `kg` | yes | silk job | none |
| `tui_ngcs` | Túi NGCS | `piece` | yes | silk job | made on a stock run before the order; accessories on the order |

Units are invariant. Film is always metres. Accessories are counted per piece. `single_film_pouch` uses
kilograms in the order, the purchase order, the print job, and stock. `cái` is never a code.

## 2. Product spec and BOM

The product master owns two separate things.

| Layer | Name | Owns |
| :--- | :--- | :--- |
| Quy cách sản phẩm | `product_spec` | Pouch style, seal, closure, features, dimensions, print type, accessories, cut pitch, both widths |
| Định mức vật tư | `bom` | Material consumption per unit: film, ink, glue, spout, handle, tag, box, tape |

The BOM lists each material layer. It does not reserve stock. Cut pitch is a technical field of the
spec, not a BOM line.

The BOM unit follows the product group:

| Group | BOM unit | Why |
| :--- | :--- | :--- |
| `single_film_pouch` | `kg` per `kg` | bought and sold by weight |
| `laminated_roll` | raw `meter` per finished `meter` | one raw metre makes `lanes` finished metres, so the BOM is `1 / lanes` |
| `tui_ngcs` | `piece` per `piece` | stocked before the silk print |
| `laminated_pouch` `in_house` | raw `meter` per `piece` | one bag consumes `(cut_pitch_mm / 1000) / lanes` raw metres of film |

A BOM is versioned. The first save stores version 1, and every later save stores the next version. A saved
version is never edited in place: the screen offers a new version, and a request that tries to change a stored
version is refused with `bom_version_locked`. Each row links the `material` row a purchase line buys, so the
material name is read from that row and never copied. The unit is derived from the group in the table above, so
a save stores no unit and no material name.

The order line copies the spec at creation. A later product edit never changes an existing order.

Product code is `SP-#####`, global. The code and the name are labels. `pouch_style`, `seal_type`,
`closure`, `features`, and `handle_type` are the truth. `has_spout` and `has_tag` are derived from them and
are never stored. Never parse a code or a name to infer an accessory.

| Field | Meaning |
| :--- | :--- |
| `product_group` | Structural group |
| `print_type` | `no_print`, `silk_screen`, `rotogravure`, `offset` |
| `pouch_style` | Construction, from [pouch-matrix.md §2](pouch-matrix.md#2-pouch-styles). Empty for rolls |
| `seal_type` | `back_center`, `back_offset`, `none` |
| `closure` | `open`, `zipper`, `zipper_slider`, `adhesive_tape`, `spout` |
| `features` | `tear_notch`, `hang_hole`, `fold_over_header`, `tag` |
| `handle_type` | `none` or `fit_handle` |
| `cut_pitch_mm` | Millimetres per bag, fixed after the first setup |
| `web_width_mm` | Width of the film the machine takes in |
| `finished_width_mm` | Width the customer receives |
| `lanes` | Derived, never typed: `web_width_mm / finished_width_mm` |
| `size_class` | `large`, `medium`, `small`; `tui_ngcs` only; selects the silk price |
| `colour` | Colour of a stocked product; `tui_ngcs` only |

Length, width, and both gussets are millimetres. `thickness_mic` is micrometres, the one dimension in a
different unit, because the film is ordered and measured that way
([pouch-matrix.md §7](pouch-matrix.md#7-required-dimensions)).

A product carried from the legacy export may open without a pouch style, without its dimensions, or without its
thickness, because the old rows never recorded them. The carry stores what the old row holds and invents
nothing. That product cannot be sold until its spec is complete: the first save from the screen asks for every
field, and the order refuses it meanwhile, as it refuses a product with no BOM or no price
([catalog.md §3](catalog.md#3-product-screen)).

Size and colour are both attributes, so `Đỏ Lớn` and `Đen Lớn` are **two products**: two codes, two specs,
two stock balances, two possible shortages. For a custom pouch the colour is part of the print, so there is
no separate field and no stocked variant. Each size and colour pair gets its own `SP-#####`; the code and the
name stay labels.

The stocked colours are the eight codes in [glossary.md §3](glossary.md#3-product-groups-units-routes). The
colour is the base colour of the film, not a print. No `tui_ngcs` bag is printed by cylinder, so a bag whose
name says **không in** is a plain bag in that base colour, and it still goes to silk with the customer's brand
and details when an order asks for them.

Accessory steps are **derived, never stored**: closure `spout` runs `fit_spout`, `handle_type` `fit_handle`
runs `fit_handle`, feature `tag` runs `fit_tag`. That removes the `has_spout` and `has_tag` booleans from
the product.

Work steps are not stored on the product. The work order stores the skip set at creation.

- Print runs when `print_type` is not `no_print`. Silk screen is a print job for `tui_ngcs` and `single_film_pouch`. Rotogravure and offset sit inside the purchase.
- Accessory steps run when the spec asks for them and the group allows them.
- `tui_ngcs` requires a spout. A missing spout is a validation error, not a silent skip.
- `single_film_pouch` and `laminated_roll` have no accessory step on a work order. `single_film_pouch` never
  carries a tag.
- `single_film_pouch` has no work order. `trading` has one only when the spec carries a tag.
- The group and the route choose the work steps. The spec cannot add a work step. A missing step found later is a new work order.

## 3. Printing and sourcing

Vạn Phát runs no rotogravure or offset press.

| Method | Code | Source |
| :--- | :--- | :--- |
| Rotogravure | `rotogravure` | Supplier prints film or pouches; inside the purchase order |
| Offset | `offset` | Supplier prints film or pouches; inside the purchase order |
| Silk screen | `silk_screen` | External silk shop; a print job, not a purchase order |
| No print | `no_print` | Plain pouches or unprinted film |

The tool follows the method and is never chosen by hand. `rotogravure` uses a **cylinder**, stored as one
`print_tool`, bought once per design in the customer's name. `offset` uses a **plate** fee and no
`print_tool`. `silk_screen` and `no_print` use neither. A cylinder is bought outside the app, so v3 holds
the customer's charge and the cylinder's last location and opens no cylinder purchase order. The printer
makes the plate inside the print purchase, so it needs no supplier and no location. The fee is charged
once, on the first order of a design, and it is stored on the sales order when `sales` exists
([money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate)).

The order type is chosen when the order is created, and there are exactly three: `new_print`, `reprint`,
and `reprint_edit`. The type is required for every printed order; an order with `no_print` has no type.

- `new_print` and `reprint_edit` need a **new design file** before the purchase or the silk dispatch.
- `reprint` reuses the latest design file already stored on that product. The reprint lock is the design
  file of the most recent `completed` order for that product. An order with no completed-order history
  for its product is a `new_print`; a `reprint` with no saved file and no prior completed order is refused.

A printed order cannot be confirmed without its design file, and the accountant cannot waive it. Any role may
attach or replace it ([roles.md §2](roles.md#2-matrix)); the change log records who did. Design files are kept
for 2 years. Proof photos are kept for 60 days.

`single_film_pouch` is bought as plain pouches against the order, received into stock, then sent to silk.
`tui_ngcs` is already in stock: the warehouse issues it and sends it to silk. Rotogravure and offset arrive
already printed on the purchase.

## 4. Route and step matrix

**One table, one home.** Every group and route appears once. Every product-flow diagram is drawn from a
row here, so a diagram that adds a step this table does not list, or drops one it does, is wrong.

Only `laminated_pouch` needs a route. QLSX selects it before the material need and before any purchase,
and it locks immediately, because the route decides what gets bought. Every other group has a fixed branch.

One sales order carries one route. A line resolves to the route it carries for `laminated_pouch`, or to
the fixed branch of its group otherwise; lines with different resolved routes are not confirmed on one
order, and the required deposit is measured per order
([money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate)).

| Group | Route | Order purchase | Print | Work steps | Accessory steps | Must reject |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `laminated_pouch` | `in_house` · Tự sản xuất | `printed_film`, BOM need + 2 %; `plain_film` on the order when the order needs it, otherwise from stock | inside the purchase | `laminate` (splitting inside it), `cut` | per spec | a `pouch` purchase for this order; a run with no cut card |
| `laminated_pouch` | `combine` · Kết hợp | `pouch`, semi-finished, exactly the ordered quantity | inside the purchase | none | per spec; at least one | a film purchase for this order; a cut card; a delivery above produced |
| `laminated_pouch` | `trading` · Thương mại | `pouch`, finished, exactly the ordered quantity | inside the purchase | none; a `fit_tag` card when the spec carries a tag | tag if the spec has one; never a spout, never a handle | a spout or handle step; a delivery above received |
| `laminated_roll` | fixed | `printed_film`, BOM need + 2 % | inside the purchase | `laminate`; the order records the finished width and splitting happens inside that step | none | a cut card; any accessory step; a delivery entered in `piece` |
| `single_film_pouch` | fixed | `pouch`, plain, exactly the ordered quantity | silk job | none | none | a work order; a `stock` purchase of these pouches; a print job that moves stock on dispatch; a delivery while any silk job line for the order is still out |
| `tui_ngcs` | fixed | none for the order; a `stock` purchase of printed film when out | silk job | none on the order; the stock run does `laminate`, `cut` | spout required; handle if the spec has one; never a tag | an order purchase; a delivery before the job returns; a sales work order with no spout step |

- Skip means the step is not created. `no_print` skips print. The skip set is fixed before the first work
  order and is never reopened; a step found missing later is a new work order.
- `combine` always carries at least one accessory. A combine spec with none is a validation error, not a
  silent trading line.
- Accessory steps run spout, then handle, then tag, after the quantity lock and on a `sales` work order
  only. A `stock` work order never runs one.
- Splitting is not a step in any group. The order records the raw and finished widths, and the laminating
  operator splits in one pass; the app never tracks it.
- Silk screen is a print job and waits until the pouches are in stock. Rotogravure and offset are inside
  the purchase and carry no separate print line.
- A delivery is refused while any silk job line for the order is still out, that is, sent minus returned
  is still above zero on any of its lines.
- A `tui_ngcs` line normally ships from stock. A shortage never blocks the sales record: the order is
  confirmed, priced, and paid while stock is zero, and only the delivery waits. The warehouse reports the
  shortage, and a stock run replenishes it.
- An order purchase buys exactly the need. A pouch is bought only when a customer has ordered it, printed
  or plain. `plain_film` is shared stock, and `tui_ngcs` is built ahead, because both serve many orders.

## 5. Procurement

### 5.1 Two origins

| Origin | Code | Linked to an order | What it buys |
| :--- | :--- | :--- | :--- |
| Order | `order` | yes | `printed_film` or `pouch` for that sales order |
| Stock | `stock` | no | `plain_film`, `printed_film` for a stock run, accessories, packaging |

The accountant creates both. The app never creates a purchase order by itself.

An `order` purchase order buys exactly what its order needs, including `plain_film` when the order needs it:
`single_film_pouch`, `laminated_pouch` and `laminated_roll` lines are always order-driven. Only `tui_ngcs`
goes through the stock branch ([glossary.md §7](glossary.md#7-print-types-and-purchase-line-kinds)).
Decisions `v3-order-po-buys-the-need-2026-11-06`, `v3-stock-po-never-approved-2026-11-06`.

`printed_film` is required for `laminated_pouch` `in_house`, for `laminated_roll`, and for a `tui_ngcs`
stock run, and it is unique to that product. `plain_film` is shared stock when the spec matches. `pouch`
is the order purchase for `combine`, `trading`, and `single_film_pouch`. A `single_film_pouch` order buys
its plain pouches only because a customer ordered them; nothing is held for a future order. `tui_ngcs` has
no order purchase: the factory makes that bag ahead of demand and keeps it in stock.

An `order` purchase order buys exactly what the order needs and nothing more:

| Line kind | Quantity |
| :--- | :--- |
| `pouch` (for `combine`, `trading`, and `single_film_pouch`) | exactly the ordered quantity |
| `printed_film` (for `in_house` and `laminated_roll`) | the BOM need plus the 2 % waste allowance |

A pouch bought on an order is never bought ahead. A finished pouch carries the customer's brand and cannot be
sold to anyone else, and a plain one is bought only once a customer has ordered it, so both are bought to the
need. Film is bought with the allowance because the run is planned to finish slightly above the order rather
than below it. A `stock` purchase order may buy ahead, because its goods are shared.

Nothing has to happen in the app before a `stock` purchase order exists. The warehouse reports a shortage by
phone or in the company Telegram group, and the accountant may also open one on their own when the stock
report looks low. There is no shortage document, no reorder point and no approval step: the purchase order is
the first record. A `stock` purchase order is never approved, for any amount; it is tracking only. A `stock` purchase also sits outside the prepaid gate, because that gate is measured on an
order and a stock purchase has none.

### 5.2 Shape

- One purchase order goes to one supplier. One order has many lines.
- Each line carries item, kind, quantity, unit, unit price, received quantity, and status.
- A different supplier means a different purchase order.
- An inventory item must be linked on every material line. A line without an item cannot update stock and must not be saved.
- Each receipt line links its purchase order line. The order's received quantity sums through the order line
  stored on that purchase line; a receipt on a `stock` purchase touches stock only and never the order
  (decision `v3-receipt-links-po-line-2026-11-06`; technical, not the operator word).
- Status is computed from receipts: `ordered`, `partial_receipt`, `received`, `cancel`. It is never a second state machine.

### 5.3 Material need

Once the order is confirmed, and for `laminated_pouch` once QLSX has selected the route, the app shows one
advisory row per BOM layer. It never creates a purchase order. The accountant confirms a quantity, which
may be lower, including zero; confirming above the suggestion, or at zero, needs a reason written to the
change log. That confirmation creates the purchase order line.

```
printed suggestion = BOM need of printed_film
plain suggestion   = max(0, BOM need of that plain_film spec - available stock of the same spec)
```

- Stock of another product never reduces a `printed_film` suggestion.
- `plain_film` available stock counts only when the spec matches. That stock is shared.
- `laminated_pouch` `in_house` and `laminated_roll` use both lines.
- `combine`, `trading`, and `single_film_pouch` suggest `pouch` on an `order` purchase order.
- `tui_ngcs` has no order suggestion. It is stock, and a shortage never blocks the sales record.
- QLSX changes the need only by re-selecting the route, because the route decides what gets bought.
- A confirmed quantity of zero creates no line. The app never skips a layer by itself.
- Decision `v3-accountant-confirms-need-2026-11-06`.

### 5.4 Receiving and returns

- Receiving is recorded per line. Partial receipt is allowed and keeps the line open. Over-receipt is blocked
  absolutely: no tolerance and no tolerance branch.
- Received quantity enters stock. With a `postpaid` supplier it opens the payable on that quantity; with a
  `prepaid` supplier it opens none, and posting without a covering prepaid voucher is refused
  ([money.md §2](money.md#2-supplier-payables)).
- A return to the supplier is recorded per line and follows §5.5.
- Cancelling a purchase order that already has receipts: the accountant first posts a supplier return for the
  received part, then the order moves to `cancel`. The posted receipts stay as history; the unreceived
  remainder dies with the order.
- Decisions `v3-prepaid-receipt-no-payable-2026-11-06`, `v3-cancel-po-returns-first-2026-11-06`,
  `v3-posted-docs-immutable-2026-11-06`.

### 5.5 Supplier returns

Only stock already received can be returned. Goods rejected at the door are simply not received: the
purchase order stays open and no return document exists.

A return is a `receipt` with `is_return` and `return_against` on the original receipt, the same shape ERPNext
uses. There is no second document type and no separate prefix.

| Field | Rule |
| :--- | :--- |
| `is_return`, `return_against` | one return belongs to one original receipt |
| Lines | item and returned quantity; the running total never exceeds what was received |
| Price | read from the original receipt and never typed again |
| Reason | `wrong_spec`, `damaged`, `print_error`, plus one photo |
| Warehouse | the place the goods leave |
| State | `receipt_draft`, `receipt_done`, `cancel` |

Who does what:

- the warehouse drafts the return with the quantity, reason and photo;
- QLSX confirms the defect as advice: the accountant may post without that confirmation when the reason is
  recorded. When QLSX says the goods pass, the draft normally dies unless the director decides otherwise;
- an accountant posts it: stock falls at the original unit price and the open payable falls with it.

Rules:

- stock never goes negative, so a return above what is on hand is refused;
- the order still needs its material, so the accountant buys again;
- if the receipt still has an open payable, the return reduces it and no money moves;
- if the receipt is already paid, the supplier owes the value; the accountant records a `receive` voucher
  with the content **NCC hoàn tiền trả hàng**. v3 keeps no supplier credit balance and no debit note.
- Decision `v3-supplier-return-advisory-2026-11-06`: the defect confirmation above is advice.

## 6. Inventory

| Item | Tracking |
| :--- | :--- |
| Film | Total metres. No roll-level tracking. |
| Pouches | `piece` or `kg` by group |
| Accessories | pieces per SKU |
| Goods at the silk shop | still on hand, held in the silk-shop place. A transfer changes the place, never the total |
| Print write-off | reduces stock by the written-off quantity |

Stock is a ledger. `stock_balance` is derived from `stock_ledger_entry` and is never written by hand.
Stock cannot go negative. Every manual adjustment leaves a ledger row with an actor.

Movement kinds are listed in [glossary.md §14](glossary.md#14-stock-movement-kinds).

### 6.1 Scrap

Scrap is a stocked item in kilograms, stock group `scrap` (Phế liệu), held in the workshop. Only the end-of-run
weighing creates it (§8.8). It is never bought.

The accountant sells it when the bag is full. A sale is a `scrap_sale` document, `PL-YYMM-NNN`:

| Field | Rule |
| :--- | :--- |
| Buyer | a free name; no partner record, no wallet, no receivable |
| Workshop kg | the sum of the weighing rows behind that bag |
| Buyer kg | what the buyer's scale says; this is what is paid |
| Variance | workshop kg minus buyer kg, posted as an `adjustment` with the reason **cân lại khi bán** |
| Price | what the buyer pays, per buyer kilogram |
| VAT | the document rate, as for any sale |
| Stock | one `delivery` row for the buyer kg and one `adjustment` row for the variance |
| Money | one `receive` voucher into the fund, content **Bán phế liệu** |
| Invoice | the flag, as for any sale |

Both weights are net of the bag. The buyer's scale decides the money; the workshop's number is never
rewritten to match it. The difference is a real loss — moisture, dirt, film dust, the buyer's rounding — and
it is shown on the document, not hidden in the stock.

The bag leaves stock whole: the delivery takes `buyer_kg` and the adjustment takes `workshop_kg - buyer_kg`,
so the scrap balance for that bag ends at **zero**. No remainder is left behind, because the next sale would
count it twice. If the buyer weighs more than the workshop did, the adjustment is positive and is posted
before the delivery, so a sale never exceeds what is on hand.

There is no sales order, no route, no prepaid gate, and no design file. Scrap is valued at the expected sale
price per kilogram; v3 uses that value in no amount and stores it for the accounting module only.

## 7. Print jobs

Silk screen is a service on goods the company already owns, done outside the factory by **cơ sở in Thanh
Tùng**, the only silk shop. `laminated_pouch` and `laminated_roll` never use it: their print is rotogravure
or offset, inside the purchase. It is tracked by a print job, not by a purchase order and not by an
inventory batch.

### 7.1 Shape

- Status: `job_draft`, `sent`, `partial`, `closed`, `cancel`.
- One job belongs to the silk shop and may cover several orders and several lines.
- A job never destroys stock on dispatch. Dispatch moves the goods from the workshop to the silk shop with `transfer_out`; a return moves them back with `transfer_in`. Total on hand is unchanged.
- Only silk work uses a print job. Rotogravure and offset print are inside a purchase order.

### 7.2 Dispatch

- A `tui_ngcs` or `single_film_pouch` line may join a job when it has no open print job.
- A job may cover less than the order quantity. The rest waits for the next job.
- One order has at most one open print job.
- The shop may have several open jobs. A job already sent never takes a new order.
- Dispatch sets the job to `sent`. It does not change the sales state and does not create an outflow.
- The warehouse records how many boxes it hands over. That number is the factory's half of any later dispute.
- One box holds **500 pouches**. The warehouse enters boxes; the app stores and reports pouches. The box is a
  packing view, never a second unit.

### 7.3 Return

- A job may return in several deliveries. Quantity is recorded per order line.
- A mixed return is never split proportionally: the warehouse allocates it to each line before posting.
- The warehouse drafts the return and an accountant confirms it. A draft keeps the goods at the silk shop.
- **Pouches are not counted at the door.** The warehouse counts boxes and records the return at the quantity
  sent. The pouch count is verified at the first accessory step where pouches pass the machine.
- The return records how many boxes came back. The two box counts must match before the return posts: a
  missing box is delivered by the silk shop, never written off. That settles whether the warehouse sent short
  or the shop returned short. Nine boxes against ten is 500 pouches, not a rounding difference.
- Kilograms are weighed at the door. A short return is written off with a reason: it reduces stock, creates no
  payable, and does not change the sales state.
- A partial return leaves the job at `partial`. The job closes when every line is returned or written off.

### 7.4 Payable

- The silk shop is a supplier on `postpaid`. v3 keeps no monthly statement document; the accountant settles against the open payables of that shop.
- For pouches the payable opens on the quantity ordered for that line, because the shop bills what it printed
  and nobody counts at the door. A shortfall found at the accessory step does not change it; the customer is
  refunded instead ([money.md §3.1](money.md#31-short-delivery)).
- For kilograms the payable opens on the weighed quantity.
- Written-off kilograms create no payable.
- A cancelled job removes its payable.

### 7.5 Print price

The silk print price is **per size**, ex-VAT, because there is one shop. The official list has three NGCS
sizes: large at 1 000, medium at 900, small at 800 per bag. The list prices by size only and carries no
colour dimension. The price is the service only, because the bags are already the company's.

Rotogravure and offset are **not** priced this way and have no separate print line:

- a purchased printed film price already includes the printing
- a purchased pouch price already includes the printing

Adding a print line on top of those two would charge the factory twice for one service.

### 7.6 Outstanding view

Lines with `sent_qty - returned_qty > 0`, grouped by job, showing order, type, product,
sent, returned, and remaining.

## 8. Production

### 8.1 Unit of work

- A `sales` work order covers one order line. QLSX sets the run size from the need and the material in stock; a supplier's delivery batches do not decide it. A line may carry several work orders.
- A `stock` work order covers a replenishment run and is not linked to any sales order.
- QLSX creates every work order by hand. A receipt never creates one.
- Spout, handle, and tag are steps on that work order, not three extra work orders.

### 8.2 Target, width, and cut pitch

A run has two widths. `web_width_mm` is the film the machine takes in; `finished_width_mm` is what the
customer receives. `lanes` is how many finished webs come out of the raw web, `web_width_mm /
finished_width_mm`. Vietnamese labels are in [glossary.md §3](glossary.md#3-product-groups-units-routes).

A 700 mm roll laminated down to 350 mm is two lanes: **4 000 raw metres become 8 000 finished metres**. The
machine output is therefore always counted at the **finished width**, because that is what is sold and
delivered; the raw metres are only what went in.

`laminate` uses metres, `cut` and the accessory steps use pieces.

- `laminate`: target is the input film metres at the raw width. The operator reports the metres out at the
  finished width, which is the metres in times `lanes`, less the loss. Splitting happens inside this step;
  there is no separate card for it.
- `cut`: target is the theoretical bag count from the finished metres actually reported.
- accessories: target is the bag count from the previous step.

```
theoretical_bags = finished_meter * 1000 / cut_pitch_mm
waste            = theoretical_bags - good_bags
```

`cut_pitch_mm` and `lanes` come from the product spec and are fixed after the first setup. The operator
enters good output; the system computes waste. The operator never enters waste or input quantity.

The waste allowance is **2 % of the run, counted across the whole production order**. Compensation
between steps is allowed: one step may lose more than 2 % if another loses less, as long as the total
stays within 2 %. A per-step 2 % figure is a reference for the floor, not a limit that blocks a report.

What went in and what came out is **waste**, computed. What the technician weighs and sets aside is **scrap**, a
stock item. The two are not the same number and are never forced to agree; §8.8 separates them. A run whose
total waste exceeds 2 % is flagged, not blocked.

QLSX may adjust a target to the usable quantity; the reason is recorded.

### 8.3 Execution

- A work order uses its row of §4 plus the accessory steps in the line spec. The spec never reorders steps.
- The next step can use only the quantity the previous step reported.
- A partial report does not finish a step. Marking the step done finishes it.
- Output greater than input is blocked.

### 8.4 Accessories

- Accessories run after the quantity lock, on a `sales` work order. The workshop owns them.
- There are three accessory steps and no others: `fit_spout` (Đóng vòi), `fit_handle` (Dập quai), `fit_tag`
  (Dán tem). A product runs only the steps its spec asks for, always in that order, and a step it does not
  ask for is never created.
- `tui_ngcs` always runs `fit_spout`, runs `fit_handle` only when the spec has a handle, and **never** runs
  `fit_tag`: no NGCS product carries a tag, so a tag on one is a validation error, not a skip.
- Accessories consume one piece per finished bag; a fractional bag rounds up.
- Fitting consumes one piece per finished bag from the accessory SKU. If the SKU is tracked, the report is blocked when stock cannot cover it; an untracked SKU passes with no movement.
- A `stock` work order never runs accessories.

### 8.5 Output and settlement

Output is recorded per work order. The line output is the sum of its work orders, never the maximum and
never the last one. Settlement is owned by [money.md §1.4](money.md#14-settlement-after-the-quantity-lock).

### 8.6 Rework

A rework is a new work order with a reason. It never reopens a finished step.

The material for a rework is charged by cause, decided case by case:

- fault in the customer's requirement: the customer pays, through the order
- fault in production: the company pays, because the rework consumes more material and the cost of goods
  rises by itself. No cost figure is recorded
- the decision and its reason are stored on the rework, with the actor who made it

### 8.7 Kanban

Columns are the steps that were not skipped. One card is one job card.

v2's card carried order code, customer, product, step, and unit. v3 adds the step target and the
quantity ready, because a technician reporting from a phone needs both on screen before typing a number.

The card never shows money. A technician claims a card on a phone and reports good quantity; the scrap of that
machine is weighed when the run ends. The workshop manager may correct a report and the correction is logged.

### 8.8 Waste and scrap

Two numbers come out of the same report and they are not the same thing.

| | Waste — Hao hụt | Scrap — Phế liệu |
| :--- | :--- | :--- |
| What it is | the quantity that did not become good output | the material the technician weighed and set aside |
| Unit | the step's unit: metres or pieces | kilograms |
| How it is known | computed: theoretical − good | weighed and typed by the technician |
| What it does | feeds the 2 % report | one `scrap_in` row, a stocked item |

```
waste = theoretical - good     # computed, never entered
scrap = weighed_kg             # entered with the report, may be zero
```

- The technician reports good output.
- Scrap is weighed when a run ends on that machine. A run that crosses midnight is weighed at the end of the
  day and continues on the next row. One `scrap_in` row per weighing, into the workshop, on the `scrap` item.
- The row carries the step, the work order, the time and the actor.
- A weighing may add scrap while the step reported no waste, and a step may report waste while the bag gets
  nothing. Neither implies the other.
- The scrap bag holds the bad bags and the edge trim; the waste figure counts only the bags that could have
  been made. Different things, in different units.
- Scrap changes no amount the customer pays and is never deducted from a receivable.
- Selling scrap is §6.1.
