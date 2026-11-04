# Phone use

Owns the phone rules only. Device assignment, screen access, drafts versus posts, offline
handling, queues, capacities, and box counts live in the files linked below. This file
links to those homes and states only what is specific to the phone.

The phone shows the same web app at the same URL as the office. It is a responsive
layout, not a second app. There is no separate native shell and no installable package. The layout supports a
minimum width of 390 px. Nothing below that is promised.
The stack shape is owned by [stack.md §1](../tech/stack.md#1-shape). The device column is
owned by [roles.md §1](roles.md#1-roles-and-rank). The screen table is owned by
[roles.md §3](roles.md#3-screen-access). The same-app decision is recorded in
[decisions.tsv](../decisions.tsv).

## 1. Surfaces

| Surface | Screen | Role that opens it | What that role does there |
| :--- | :--- | :--- | :--- |
| Receipt and delivery draft | `inventory` Kho | `warehouse` Thủ kho | Drafts a receipt, a supplier return, or a delivery with a proof photo on the phone layout. Posts and confirmations happen elsewhere. See [flow.md §3](flow.md#3-receipts) and [flow.md §6](flow.md#6-deliveries). |
| Silk move | `inventory` Kho | `warehouse` Thủ kho | Records the dispatch and the return at the silk boundary in boxes. The app stores pieces. See [supply.md §7.2](supply.md#72-dispatch) and [supply.md §7.3](supply.md#73-return). |
| Stock view | `sales` Bán hàng and `purchase` Mua hàng | `warehouse` Thủ kho | Reads the operational fields it needs. Prices stay hidden. See [roles.md §3](roles.md#3-screen-access) and [roles.md §4](roles.md#4-notes). |
| Floor work | `production` Sản xuất | `technician` Kỹ thuật | Claims a card, pauses it, resumes it, reports good output, and weighs scrap at the end of a run. See [flow.md §4.4](flow.md#44-execution), [flow.md §4.5](flow.md#45-kanban), and [supply.md §8.8](supply.md#88-waste-and-scrap). |
| Sign in | `sign_in` Đăng nhập | every role, including the two phone roles | Signs in with a phone number and a password, with lockout and a forced password change on first use. See [roles.md §5](roles.md#5-sign-in-and-lockout) and [glossary.md §18](glossary.md#18-sign-in-labels). |

The warehouse works on a phone only. Its other screens are read only. See
[roles.md §3](roles.md#3-screen-access). The technician sees only the unclaimed cards
of its own step on the phone. See [roles.md §4](roles.md#4-notes) and
[supply.md §8.7](supply.md#87-kanban).

Claim notification follows [flow.md §4.4](flow.md#44-execution), including the channel, the one-way rule, and
the message shape. The phone opens the card from the link. The phone shows no kanban board.

## 2. Offline behaviour

The phone app is read only while offline. This rule is owned by
[roles.md §4](roles.md#4-notes). Each surface applies it as follows. Every refusal below shows the exact offline
wording owned by that section.

1. A receipt draft, a delivery draft, a supplier return draft, and a print return draft cannot be created offline. The app refuses the save.
2. A card cannot be claimed, paused, resumed, or reported offline. The app refuses the action with the wording in [roles.md §4](roles.md#4-notes).
3. Scrap cannot be weighed offline. The weighing waits for a connection. There is no local queue and no later sync.
4. Reading a card, a queue, or a stock row offline shows the last loaded data only. It never authorises an action.
5. Sign in needs a connection. Lockout counting is owned by [roles.md §5](roles.md#5-sign-in-and-lockout).

## 3. Phone steps

Each step below exercises one allowed phone rule. Numbers here exist only to give
each phone rule a checkable step. Business meaning stays in the linked home. Step 11 is the desktop fallback for
a lost or broken phone. Button labels are owned by [glossary.md §19](glossary.md#19-phone-labels), which also
names the two buttons that reuse an existing row.

1. The warehouse drafts a receipt with the counted quantity on the phone (`Nhập kho`). See [flow.md §3](flow.md#3-receipts).
2. The warehouse drafts a supplier return with a quantity, one reason, and one photo on the phone (`Trả hàng NCC`). See [supply.md §5.5](supply.md#55-supplier-returns).
3. The warehouse drafts a delivery with one proof photo on the phone (`Giao hàng`). See [flow.md §6](flow.md#6-deliveries).
4. The warehouse records boxes handed over and boxes returned at the silk boundary on the phone (`Số thùng`). One box holds 500 pouches. See [supply.md §7.2](supply.md#72-dispatch) and [supply.md §7.3](supply.md#73-return).
5. The technician opens an unclaimed card of its own step from the Telegram link and claims it on the phone (`Nhận thẻ`). See [flow.md §4.4](flow.md#44-execution).
6. The technician pauses a claimed card and resumes it on the phone (`Tạm dừng`, `Tiếp tục`). A paused card frees its machine slot. The card stays with its holder across sign out. See [flow.md §4.4](flow.md#44-execution).
7. The technician reports good output on the phone (`Báo số lượng`). The system computes waste. See [supply.md §8.2](supply.md#82-target-width-and-cut-pitch).
8. The technician weighs scrap at the end of a run on the phone. One `scrap_in` row carries the step, the work order, the time, and the actor. See [supply.md §8.8](supply.md#88-waste-and-scrap).
9. Any role may attach or replace a design file from the phone. The change log records who did. See [supply.md §3](supply.md#3-printing-and-sourcing).
10. The layout at 390 px shows every phone surface above with no horizontal scrolling. Nothing below 390 px is promised.
11. When the warehouse phone is lost or broken, the accountant drafts the document on a desktop. See [roles.md §1](roles.md#1-roles-and-rank).
12. The Director unlocks a locked account from a phone browser. There is no separate mobile unlock screen. See [roles.md §5](roles.md#5-sign-in-and-lockout).

## 4. What the phone must refuse

A build that accepts any row below is wrong. Each row links to the home that owns
the rule. Phone steps above and these refusals together cover every phone rule.

| # | Attempt on the phone | Expected |
| :--- | :--- | :--- |
| R1 | Report, claim, pause, resume, draft, or weigh with no connection | refused. The app shows the wording in [roles.md §4](roles.md#4-notes). No queue is kept. See [roles.md §4](roles.md#4-notes). |
| R2 | Claim a card of another step | refused. The queue shows only the technician's own step. See [roles.md §4](roles.md#4-notes). |
| R3 | Claim a card that another holder owns | refused. A claimed card belongs to its holder. See [flow.md §4.4](flow.md#44-execution). |
| R4 | Claim when the step is full | refused. `laminate` runs one card. `cut` runs three. A paused card frees its slot. See [flow.md §4.4](flow.md#44-execution). |
| R5 | Report output above the previous step quantity | refused. A step runs only up to what the previous step reported. See [supply.md §8.3](supply.md#83-execution). |
| R6 | Post a receipt, a supplier return, or a print return as warehouse | refused with 403. Only the accountant posts. See [roles.md §2](roles.md#2-matrix). |
| R7 | Confirm a delivery as warehouse | refused with 403. Sales or the accountant confirms. See [roles.md §2](roles.md#2-matrix). |
| R8 | Set the priority flag as sales, warehouse, or technician | refused. Only the Director, the workshop manager, and the accountant set it. See [roles.md §2](roles.md#2-matrix). |
| R9 | Reopen a finished step to fix a report | refused. The workshop manager corrects the report and the step is never reopened. A rework is a new work order. See [flow.md §4.4](flow.md#44-execution) and [supply.md §8.6](supply.md#86-rework). |
| R10 | Hand a card to another holder | refused. If the holder cannot finish, the workshop manager or the Director closes the card with a quantity and a reason. See [flow.md §4.4](flow.md#44-execution). |
| R11 | Save a delivery with zero photos | refused. `delivery_done` needs one photo. See [flow.md §6](flow.md#6-deliveries). |
| R12 | Post a supplier return above what was received, or above what is on hand | refused. Stock never goes negative. See [supply.md §5.5](supply.md#55-supplier-returns). |
| R13 | Post a print return when the box counts differ | refused until the counts match. A missing box is delivered by the silk shop and is never written off. See [supply.md §7.3](supply.md#73-return). |
| R14 | Write off a missing pouch box | refused. Pouches are not counted at the door. The box count is the only boundary count. See [supply.md §7.3](supply.md#73-return). |
| R15 | Enter waste or input quantity on a report | refused by shape. The technician enters good output only. See [supply.md §8.2](supply.md#82-target-width-and-cut-pitch). |
| R16 | Post a `scrap_in` row with no machine step | refused. Scrap comes from the end of a run. See [supply.md §8.8](supply.md#88-waste-and-scrap). |
| R17 | Expect a quantity change from a kanban drag | refused by shape. A drag moves no quantity. A skipped step has no column. See [supply.md §8.7](supply.md#87-kanban). |
| R18 | Confirm a printed order with no design file | refused. The accountant cannot waive the file. See [supply.md §3](supply.md#3-printing-and-sourcing). |
| R19 | Expect a kanban board on the phone | refused by shape. The phone shows no board. A card opens from the Telegram link. See §1. |
| R20 | Carry a document code in a claim message | refused by shape. The message carries the customer, the product, and the step-unit quantity, never a document code. See [flow.md §4.4](flow.md#44-execution). |

## 5. Open questions

One question stays open. No source answers it, so no rule is recorded for it.

1. How does a photo upload behave on a weak connection. Retries, resume, and size limits are not stated in [flow.md §6](flow.md#6-deliveries) or [supply.md §5.5](supply.md#55-supplier-returns), and no other source states them.
