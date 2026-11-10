# Screen contracts: the open questions

A screen cannot get a layout before it has a job. This file holds the job of each screen as a
**draft with a recommended answer**, so the agent interviews the repo first and asks the operator
only what no document can answer.

The contract these answers feed is named by decision `v3-list-drawer-contract-2026-11-06` and is not
written yet; `docs/BACKLOG.md` carries it. One contract, one layout grammar; each screen answers
below.

## How to run this

- **Interview the repo, not the operator.** Extract everything from `docs/business/`,
  `docs/business/roles.md`, `docs/decisions.tsv` before asking a single question. Only ask what
  cannot be observed in the repository.
- **Exactly three questions per screen**, each with a recommended default marked
  `(Recommended)`. Never a blank page.
- **Restate before writing.** Run `/in-your-own-words` on the operator's answers; write the file
  only after the restatement is confirmed.
- **No silent answers.** Every `OPEN` in this file either becomes a row in `docs/decisions.tsv`
  or is answered by the operator. There is no third path: an `OPEN` that disappears without a
  decision is the exact failure this file exists to prevent.
- **One screen per turn.** Six screens in one pass is how a contract gets invented instead of
  agreed.

## 1. `catalog`, Danh mục

Job: *keep every piece of master data in one place, so the other screens only pick.*

- Q1. What does "done" look like on this screen? (Recommended: the saved row is visible in the list
  that is already open, with no tab switch and no reload.)
- Q2. One list, or one list per master behind tabs? (Recommended: keep the five tabs:
  partner, material, product, print tool, employee; one list in one place is the reason the
  employee tab never moved to `access`.)
- Q3. What must be visible without a click? (Recommended: `STT`, short name, status badge. Codes
  stay out of the list except the cylinder engraving code.)

Locks: the tab strip, the list columns, and what the drawer must not repeat.
Known: `docs/decisions.tsv` → `v3-catalog-ui-baseline`, `v3-employee-tab-catalog`,
`v3-codes-are-for-machines`.

## 2. `sales`, Bán hàng

Job: *turn a quotation draft into a confirmed order, and know how much is still owed.*

- Q1. What does "done" look like? (Recommended: the row badge reads `Đã chốt` and
  `Còn phải thu` updates on the same screen.)
- Q2. One list, or one list per state? (Recommended: one list with four state filters:
  all, draft, confirmed, cancelled. A cancelled order is still the same record.)
- Q3. What must be visible without a click? (Recommended: customer short name, brand, state badge,
  and the money triple `Tổng cần thanh toán / Đã thu / Còn phải thu`.)

Locks: filter strip position, list columns, drawer sections.
Known: `docs/features/sales-order-create.md`, `docs/decisions.tsv` → `v3-list-drawer-contract`,
`v3-sales-tax-table`, `v3-screen-sales-label-ban-hang`.

## 3. `inventory`, Kho

Job: *answer "what came in or went out, and how much is left" by eye, on a phone.*

- Q1. What does "done" look like? (Recommended: one item chosen, and its balance plus its latest
  movements on screen. That is the question the warehouse asks.)
- Q2. One movement list with a period filter, or four period tabs? (Recommended: one list, one
  period control: day, week, month, year. Tabs would multiply the same table four times.)
- Q3. What must be visible without a click? (Recommended: the current balance of the selected item,
  at the top, above the movements.)

Locks: the phone shell, the period control, whether a drawer exists at all.
OPEN: does the warehouse draft a receipt (`PN`) here or on `purchase`? `roles.md` gives the
warehouse the draft and the accountant the post, but not the screen.
Known: `docs/decisions.tsv` → `v3-inventory-screen-real`, `v3-seven-roles-one-gate`,
`v3-keeper-drafts-accountant-posts`.

## 4. `purchase`, Mua hàng

Job: *buy what an order needs or what stock is missing, and know what is still owed to suppliers.*

- Q1. What does "done" look like? (Recommended: the purchase order shows a status derived from
  receipts, never typed, and the payable exists.)
- Q2. One list of purchase orders with a status filter, or separate lists for buy-for-order and
  buy-for-stock? (Recommended: one list, filter by origin and by receipt state; the origin is a
  column, not a screen.)
- Q3. What must be visible without a click? (Recommended: supplier short name, total, derived
  receipt status.)

Locks: origin as column vs screen, the PO drawer, where the BOM suggestion appears.
OPEN: the warehouse drafts a receipt (`roles.md` §2) but opens neither `sales` nor `purchase`
(`v3-seven-roles-one-gate`). Does the draft live on `inventory`, or nowhere yet?
Known: `docs/FEATURES.md` rows P1–P6, `docs/business/supply.md` §5.

## 5. `production`, Sản xuất

Job: *the floor sees its work, the office sees the board.*

- Q1. What does "done" look like? (Recommended: the card moves to running, the technician reports
  good output, and the scrap number is computed against the target, never typed.)
- Q2. One screen with two modes, or a kanban only? (Recommended: one screen with two modes: kanban on
  desktop for the workshop manager, "my cards" list on the phone for the technician. Same data,
  different question.)
- Q3. What must be visible without a click on the phone? (Recommended: only the cards assigned to
  the signed-in technician.)

Locks: the first genuinely different phone layout in the app; the card vs list decision.
Known: `docs/FEATURES.md` rows M1–M10, `docs/business/supply.md` §8,
`docs/decisions.tsv` → `v3-seven-roles-one-gate`.

## 6. `money`, Tài chính

Job: *record and approve money in and out, and know who owes us and whom we owe.*

- Q1. What does "done" look like? (Recommended: the voucher is `posted` and the order's
  `Đã thu` or the supplier's payable moved on the same screen.)
- Q2. Vouchers and balances in one screen with tabs, or balances first? (Recommended: one screen,
  three tabs: money in, money out, balances. Every voucher is opened while looking at a
  balance.)
- Q3. What must be visible without a click? (Recommended: total receivable and total payable at the
  top of the balances tab only; not on the voucher tabs, where they would compete with the form.)

Locks: whether this screen is a list screen at all, or a report with drawers.
Known: only the director approves a refund (`roles.md` §2), so the approve control exists for the
director only; the accountant creates the draft.
Known: `docs/FEATURES.md` rows Y1–Y9, `docs/business/money.md` §1.1, §1.2, §8.

## 7. `me`, Công và lương

Job: *one person opens a phone and sees their own work and pay.*

- Q1. What does "done" look like? (Recommended: the latest pay period and its amount are on
  screen, with the vouchers that produced it.)
- Q2. One list of pay periods, or a single current-period card? (Recommended: the current period,
  with earlier periods below. The worker opens this weekly, not to browse history.)
- Q3. What must be visible without a click? (Recommended: current period, days worked, amount.)

Locks: the simplest screen in the app, and the only one every role opens.
OPEN: which fields are shown to a worker versus a director opening the same screen?
Known: `docs/business/roles.md` §1 (worker: personal account), `v3-seven-roles-one-gate`.

## 8. What this file decides, and what it does not

It decides the questions. It does not decide pixels: two candidate layouts that satisfy the same
answers are both acceptable, and the operator picks by looking at screenshots, not at prose.
