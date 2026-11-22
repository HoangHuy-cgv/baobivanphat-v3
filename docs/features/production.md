# Sản xuất

The workshop runs one stage board on `/production`. A work order enters as a draft, is approved so its
material leaves the warehouse, and then appears as one card in each stage of its plan. Each stage carries
one running output total that the accountant adds the day's number to at day end, and an explicit
completion tick closes it with one scrap weigh.

## Sub-features

- `SX-board` Three stage columns, `Ghép màng`, `Cắt túi`, and `Phụ kiện`. There is no `Máy thổi` column.
  One card exists per stage of the plan, every card of an order repeats the same `SX` code, and one order
  can sit in two columns at once. Drafts, done orders, and cancelled orders carry no card, and there is no
  done column.
- `SX-rows` Each column has a doing row above a waiting row. A stage with no output sits in waiting; a
  stage with output sits in doing. A closed stage keeps its card in the doing row under `Xong` until the
  order closes.
- `SX-output` One running total per stage. The accountant types the day's number at day end and the app
  adds it. No per-day row, time, machine, or operator is stored.
- `SX-complete` Only an explicit completion tick closes a stage, and that tick records one scrap weigh in
  `kg` (an explicit zero counts). A stage with no output cannot take the tick. Later numbers on the stage
  are refused.
- `SX-accessories` `Phụ kiện` is one merged stage, not three. Its target is the `cut` running total, `cut`
  is entered first, an accessory total above the cut total is refused, and a cut correction below the
  reported accessories is refused.
- `SX-gate2` A `prepaid` or `postpaid` sales order with any receivable cannot report accessories. Its card
  waits in the `Phụ kiện` waiting row under `Chờ tất toán` until the receivable is zero. A `credit` order
  passes with no badge, and a stock run is never gated.
- `SX-priority` The `Ưu tiên` tag applies to every card of its order and puts them first in their waiting
  rows. Attaching or removing it is written into the order history.
- `SX-pause` Pausing stops the whole order. Every card drops to its waiting row under `Tạm dừng` with the
  reason, and every stage number or tick is refused until resume.
- `SX-create` A work order comes from one confirmed sales line or from a stocked `Túi NGCS` product.
- `SX-material` BOM issue quantities are editable while the order is a draft.
- `SX-approve` `Duyệt / Xuất vật tư` issues the material at once and refuses the whole approve when stock
  cannot cover it.
- `SX-issue` A supplementary issue covers a shortage while the order runs.
- `SX-close` Closing runs once every stage is done, returns the unused material, and marks the order done.
- `SX-settle` A line bills its produced quantity as soon as its terminal stage carries output (`cut` for a
  pouch, `laminate` for a roll), and the ordered quantity only while produced is zero. No manual button
  switches the basis.
- `SX-rework` `Lên bù` on a done order opens a new order on the same sales line with a required reason.

## How to get to it (user POV)

1. Sign in as `Giám đốc` (`0901000003`), `Quản lý xưởng` (`0901000005`), or `Kế toán`.
2. Open `Sản xuất` in the left navigation, or go to `/production`.
3. `Tạo lệnh` opens the create drawer (director and workshop manager only). Pick `Lệnh cho đơn` and one
   confirmed sales line, or `Lệnh bổ sung tồn` and one stocked product. Set the quantity and `Lưu`.
4. The draft order carries no card. `Duyệt / Xuất vật tư` in the drawer issues the material; its stage
   cards appear, one per stage, all carrying the same `SX` code.
5. Click any card to open the order drawer. The stage table shows each stage's running total, its target
   for `Phụ kiện`, and its status.
6. In `Số cuối ngày`, pick the stage, type that day's number, and `Ghi sản lượng`. The total rises and the
   card moves to the doing row. The accountant can do this step.
7. `Hoàn tất bước` on a stage with output opens the tick: pick the scrap kind, weigh it in `kg`, and submit.
   The stage reads `Xong`, its card stays in the doing row, and that stage accepts no more numbers.
8. `Phụ kiện` only accepts a number after `Cắt túi` has output, and never above the cut total. A `prepaid`
   or `postpaid` order with a receivable shows `Chờ tất toán` and refuses the number until the money is
   collected.
9. `Ưu tiên` marks every card of the order; `Tạm dừng lệnh` with a reason drops every card to its waiting
   row under `Tạm dừng`. `Tiếp tục lệnh` clears it.
10. `Đóng lệnh` appears once every stage is `Xong`. It returns the unused material, moves the order to
    `Xong`, and removes its cards from the board.
11. `Xuất bổ sung` posts one more material issue when a shortage appears.
12. On a finished order, `Lên bù` opens the create drawer with the prior order's date and quantity, the same
    sales line, and a required reason.

## Money follows the produced quantity

Each sales line carries one row in `sales_line_ledger` with its produced quantity and its count of open
work orders. Production writes that row inside the same database batch as the work order change, through
the sales `recordLineProductionStatement` command, so sales owns the numbers it bills. The produced
quantity is the running total of the terminal stage (`cut` for a pouch, `laminate` for a roll) summed
across every work order on the line.

The bill follows the quantity to be delivered. A line with no terminal output yet bills its ordered
quantity. As soon as the terminal stage carries output, the line bills that output, whether it is below,
equal to, or above the ordered quantity. The order drawer's line row uses the same settled quantity for
its quantity and amount, so the row, `Tiền hàng`, and the total agree. Gate 2 then reads that same
receivable, so an accessory card waits while any money remains on the produced quantity and passes once
it is collected. Closing a work order is never refused because the bill fell short of what was ordered.

A `combine` or `trading` line whose plan has no terminal stage keeps its produced quantity at zero, so it
stays on the ordered quantity until a real production close exists.

## Driving it with Playwright & control-v3

- Sign in as the Director: `pnpm test:e2e tests/e2e/production-board.spec.ts` seeds the five employees and
  signs in with `0901000003`.
- Board: the spec asserts `production-column-laminate`, `production-column-cut`, and
  `production-column-accessories`, that no `production-column-blowing` or done column exists, and that a
  draft order carries no card.
- Code and rows: after approve it asserts both cards carry the same `SX` code, the cut card starts in the
  waiting row, and the first number moves it to the doing row.
- Day-end entry: it adds two numbers to `Cắt túi` and asserts the one running total, not two rows.
- Badges: it attaches `Ưu tiên` and asserts the tag on both cards, then pauses with a reason and asserts
  every card in a waiting row under `Tạm dừng`, then resumes.
- Completion: it ticks `Cắt túi` with a `1.5` kg scrap weigh, asserts the card reads `Xong`, and asserts
  the refusal of an accessory number while `Chờ tất toán` holds.
- Money and close: it collects `4.860.000`, enters `Phụ kiện`, ticks it, and `Đóng lệnh` removes the cards;
  it asserts the film return, the finished product stock, and the scrap stock.
- Accountant: a second context signs in as the accountant, opens the board, enters a stage number, sees no
  create button, and reads `403` from approve and close.
- Proof: the PR's CI `e2e-screenshots-<shard>` artifact. CI owns the browser suite, so no local screenshot
  is attached.

## Gotchas

- The board has no `Máy thổi` column and reads no blowing ticket. Blowing keeps its own screen.
- There is no done column. A closed stage card stays under its own column with `Xong` until the order
  closes, which is what keeps `Đóng lệnh` reachable.
- No per-day history exists by design. Each stage stores one running total, and an entry overwrites
  nothing; it adds.
- The drawer has no print icon. This slice adds no printed workshop slip, so Law 4 has nothing to render.
- Scrap is weighed once, at the completion tick, in `kg`. It never blocks a number entry.
- A work order keeps `Đang làm` until every stage is done and `Đóng lệnh` runs. The explicit close is the
  only action that returns unused material.
- `Lên bù` appears only on a done sales order, never on a stock run, because a stock run has no sales line
  to rework.
- An order whose plan has no `cut` stage (a `combine` or `trading` line with accessories only) targets the
  order quantity for `Phụ kiện`, because no cut total exists to cap it.
