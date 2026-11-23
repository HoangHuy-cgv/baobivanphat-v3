# Kho

The warehouse hub on `/inventory` reads the stock ledger by item and warehouse. It opens on the
balance for the chosen reporting group and period, drills into one item's stock card, and lets the
director or the accountant correct one item's counted quantity from that card.

## Sub-features

- `I-balance` One balance row per item and warehouse, with the opening, in, out, and closing quantity,
  the quantity still incoming on active purchase orders, the weighted unit price, the closing value,
  and the status. A zero or negative closing quantity stays visible and sorts below the stocked rows.
- `I-groups` Three reporting tabs. `Vạn Phát` holds the stock in that warehouse, `Túi NGCS` holds the
  `tui_ngcs` stock kept at `Vạn Phát`, and `Máy thổi` holds everything in the blowing machine warehouse.
  The group is derived from the warehouse and the product group; it is never typed.
- `I-period` Four period chips, `Hôm nay`, `7 ngày`, `Tháng này`, and `Tất cả`. A period moves the
  opening, in, and out quantities, never the stored movements, and `Tất cả` has no opening window.
- `I-search` One search box matches an item's short name or its catalogue code, inside the chosen
  group and period.
- `I-status` `Đủ hàng`, `Sắp hết`, and `Hết hàng` read the closing quantity and the item's threshold.
  No stored threshold means no low-stock warning.
- `I-card` The stock card is the read-only ledger of one item in one warehouse, newest first, with the
  signed quantity and the running balance after each movement. Every movement kind is shown and none
  is hidden.- `I-count` `Kiểm kê` on the card records the observed quantity in one step. The card shows the book
  quantity, the change, and stores one count correction. A count equal to the book quantity is
  refused because the ledger holds no zero row, and a count never changes a price.
- `I-pair` A printed-film pair is one countable item, named by its product and its film, and its stock
  stays separate from the same film used plain.
- `I-access` Only the director and the accountant open the screen and record a count.

## How to get to it (user POV)

1. Sign in as `Giám đốc` (`0901000003`) or `Kế toán` (`0901000002`).
2. Open `Kho` in the left navigation, or go to `/inventory`.
3. Pick `Vạn Phát`, `Túi NGCS`, or `Máy thổi` at the top left. The table shows one row per item in
   that group. Number cells read right-aligned, the status reads in the last column.
4. Pick `Hôm nay`, `7 ngày`, `Tháng này`, or `Tất cả` to move the window. Type a name or a code in
   the search box to narrow the table.
5. Click a row. The drawer opens with the item's short name, the warehouse beside it, and the stock
   card newest first: date, movement kind, signed quantity, and running balance.
6. `Kiểm kê` in the drawer footer opens the count line. It shows `Số sổ sách` and the live
   `Chênh lệch`; type the counted quantity in the box with the unit at its right edge, optionally add
   `Ghi chú kiểm kê`, and press `Lưu`. `Hủy` closes the count line without storing anything.
7. After `Lưu`, the green strip reads `Đã ghi kiểm kê`, the card gains its newest `Điều chỉnh` row,
   and the balance row behind the drawer shows the new closing quantity.
8. Switch to `Máy thổi` to read the resin, additive, and blown-film stock that unit holds. Its
   balances never mix with `Vạn Phát`.
9. Close the drawer with `Esc` or the `×` button.

## Driving it with Playwright & control-v3

- Sign in as the Director: `pnpm test:e2e tests/e2e/inventory.spec.ts` seeds the five employees and
  signs in with `0901000003`.
- Seed: the spec creates one film and one resin material, then seeds 100 m at `Vạn Phát` and 40 kg at
  `Máy thổi` through direct counts, so it leaves no purchase order or payable behind.
- Balance: the spec opens `/inventory`, asserts the `Vạn Phát` tab, the film row with 100 m closing,
  and the status `Đủ hàng`.
- Search: it types the film name and asserts the row remains, then types a name that matches nothing
  and asserts `Chưa có dữ liệu`.
- Stock card: it opens the film row and asserts the drawer title, the `Điều chỉnh` card row, its
  `+100`, and running balance `100`.
- Count: it presses `Kiểm kê`, types `95`, adds a note, and presses `Lưu`. It asserts
  `Đã ghi kiểm kê`, a newest `Điều chỉnh` row of `-5` with running balance `95`, closes the drawer,
  and asserts the balance closing quantity is `95`.
- Refusal: it reopens the count line, types `95` again, and asserts that the card shows the
  `Số thực tế trùng với số sổ sách` message with no second card row.
- Warehouses: it switches to `Máy thổi` and asserts the resin row at 40 kg, then to `Túi NGCS` and
  asserts the empty sentence.
- Role: a warehouse session answers the refusal page for `/inventory`.
- Proof: the PR's CI `e2e-screenshots-<shard>` artifact; the spec also writes
  `.audit/evidence/inventory/inventory-desktop.png` at `1920x1080` on the machine that runs it.

## Gotchas

- The list never hides a zero or negative balance; those rows sit below the stocked rows. A screen
  that looks empty near the bottom is hiding stock, not filtering it.
- `Đang về` counts only active purchase orders and never a received or cancelled one.
- `Đơn giá` and `Giá trị tồn` read `—` until a priced receipt exists; they are never shown as `0`.
- A count is optional and never scheduled. Nothing asks for one, blocks a day, or waits for approval.
- A printed-film pair is its own balance and its own card; it never shares a balance with the plain
  film beside it.
- `Máy thổi` holds resin, additives, and the film that unit blows for sale. A movement in one
  warehouse never changes the other, and there is no transfer move.
- The stock card action is the only stock action. A count sets one warehouse's balance and never
  moves quantity between the two warehouses.
- The drawer has no print icon. This screen produces no paper.
