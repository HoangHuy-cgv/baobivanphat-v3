# Sản xuất

The workshop runs one Kanban board on `/production`: an order enters as a draft, is approved so its
material leaves the warehouse, reports each step's good output and weighed scrap, and closes so the
finished output is in stock and the unused material goes back.

## Sub-features

- `SX-board` One board, five columns, one card per work order.
- `SX-create` A work order comes from one confirmed sales line or from a stocked `Túi NGCS` product.
- `SX-material` BOM issue quantities are editable while the order is a draft.
- `SX-approve` `Duyệt / Xuất vật tư` issues the material at once and refuses the whole approve when stock cannot cover it.
- `SX-report` One step reports its good output and its end-of-run scrap weigh, including an explicit zero.
- `SX-finish` The last converting step puts the good output into stock at the terminal step only.
- `SX-issue` A supplementary issue covers a shortage while the order runs.
- `SX-close` Closing returns the unused material and marks the order done.
- `SX-rework` `Lên bù` on a done order opens a new order on the same sales line with a required reason.

## How to get to it (user POV)

1. Sign in as `Giám đốc` (`0901000003`) or `Quản lý xưởng` (`0901000005`).
2. Open `Sản xuất` in the left navigation, or go to `/production`.
3. `Tạo lệnh` opens the create drawer. Pick `Lệnh cho đơn` and one confirmed sales line, or `Lệnh bổ sung tồn` and one stocked product. Set the quantity and `Lưu`.
4. Click a card to open its drawer. Edit the `Định mức` column while the card says `Nháp lệnh`, then `Lưu vật tư`.
5. `Duyệt / Xuất vật tư` moves the card to `Sẵn sàng` and takes the material out of stock.
6. In the drawer's step table, choose the step, its machine, the good output, and the three scrap weights, then `Báo bước`.
7. `Xuất bổ sung` posts one more material issue when a shortage appears.
8. When every step is done, `Đóng lệnh` returns the unused material and moves the card to `Xong`.
9. On a finished order, `Lên bù` opens the create drawer with the prior code, the same sales line, and a required reason. Set the defective quantity, save, and the new card lands on the same line.

## Driving it with Playwright & control-v3

- Sign in as the Director: `pnpm test:e2e tests/e2e/production-board.spec.ts` seeds the five employees and signs in with `0901000003`.
- Board and drawer: the same spec opens `/production`, asserts the five columns and a card, and captures the drawer screenshot.
- Create from a line: the spec creates one confirmed sales order through the API, then picks its line in `Tạo lệnh` and saves.
- Draft edit: the spec changes the `Định mức` input and saves, then approves.
- Stock drop: the spec compares the stock card before and after the approve and asserts the decrease.
- Step report: the spec reports the `Cắt túi` card with its good output and one scrap weight.
- Close: the spec closes the order and asserts the finished output in the stock card and the `Xong` column.
- Rework: the spec starts `Lên bù` from the done order, asserts the prior code and the disabled save until the reason is typed, corrects the prior cut step down, reports the rework quantity, and closes it.
- Sum: the spec asserts the two produced quantities add up to the original good output and the finished stock is unchanged by the rework.
- Proof: `.audit/evidence/production/round-2/production-board.png` and the `pnpm test:e2e` log.

## Gotchas

- The drawer has no print icon. This slice adds no printed workshop slip, so Law 3 has nothing to render; that is deliberate, not a missing control.
- `Chờ giao` on `/sales` belongs to the delivery slice; production proves its finished output in the stock card and the work order's `Xong` state.
- Scrap is weighed in `kg`, one line per kind, and never blocks a report. Computed waste above 2% only sets the flag on the cut card.
- A work order keeps `Đang làm` until every step reports; `Đóng lệnh` is the separate action that returns the unused material and reaches `Xong`.
- `Lên bù` appears only on a done sales order, never on a stock run, because a stock run has no sales line to rework.
- The phone surface `/floor/job` is not part of this slice.
