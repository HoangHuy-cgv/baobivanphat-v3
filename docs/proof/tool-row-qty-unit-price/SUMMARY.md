# Dòng Trục in: hiện đủ số lượng và đơn giá — tổng hợp bằng chứng

Nhánh `fix/tool-row-qty-unit-price` từ `main` (`ae0fcf2d`). Thực hiện yêu cầu
của Sếp: dòng `Trục in` trong phiếu đơn hàng đang hiện `Trục in (2 trục)`
kèm `—` ở cột số lượng và đơn giá dù tiền trục vẫn tính đúng. Nay hiển thị
đầy đủ: tên `Trục in`, số lượng `2 trục`, đơn giá `2.000.000 đ`, thành tiền
`4.000.000 đ`. Dòng `Khuôn in` của đơn offset giữ nguyên (phí khoán, vẫn
`—` / `—`).

## Thay đổi

- `src/modules/sales/views/SalesFrame.tsx` (`sales-view-tool-row`): tên dòng
  dùng nhãn `Trục in`, cột số lượng hiện `<số> trục`, cột đơn giá hiện
  `cylinderUnitPrice` đã format; thiếu hoặc bằng 0 thì hiện `—`. Offset
  không đổi.
- `src/modules/sales/views/OrderEdit.tsx` (`sales-tool-preview-row`): xem
  trước khi sửa hiện đủ 4 ô `Trục in` | `<số> trục` | đơn giá trục |
  thành tiền, cùng quy tắc `—` khi thiếu.
- `src/modules/sales/views/sales.css`: hàng xem trước dùng lưới 4 cột;
  mobile giữ nguyên (gọn, ẩn cột số lượng như cũ).
- `tests/e2e/quotations.spec.ts`: assert mới `Trục in`, `3 trục`,
  `2.500.000 đ`, `7.500.000 đ` thay cho `Trục in (3 trục)`.
- Không sửa feature map: không có dòng nào ghi format `Trục in (...)` cũ.

## Kiểm chứng (đều đo trên nhánh này)

- `pnpm check:fast` — exit `0` (comments, architecture, labels, refusal
  codes, features, binding types, typecheck, lint, build đều pass;
  `artifacts/tool-row-qty-price/check-fast.log`).
- `pnpm exec vitest run` 4 file liên quan — 42 tests pass
  (`frame.test.ts`, `order-view.test.ts`, `quotations.test.ts`,
  `order.test.ts`).
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/quotations.spec.ts` — exit
  `0`, 4 pass (`artifacts/tool-row-qty-price/e2e-quotations.log`).
- `ALLOW_LOCAL_E2E=1 pnpm test:e2e tests/e2e/sales.spec.ts` — exit `0`,
  5 pass, gồm S3 trục 2 × 2.000.000 đ
  (`artifacts/tool-row-qty-price/e2e-sales.log`).
- `control-v3 console /sales` — exit `0`, không console/page error;
  `control-v3 network-log /sales` — exit `0`, không request lỗi
  (`console.log`, `network.log`).
- Ảnh 1920x1080: `drawer-before-1920.png` (`Trục in (2 trục) | — | — |
  4.000.000 đ`, chụp trên `main` sạch) và `drawer-after-1920.png`
  (`Trục in | 2 trục | 2.000.000 đ | 4.000.000 đ`, chụp trên nhánh này),
  kèm `tool-row-before-1920.png` / `tool-row-after-1920.png` cận cảnh.

## Artifacts (`/home/huy/dev/artifacts/baobivanphat-v3/tool-row-qty-price/`)

- `drawer-before-1920.png`, `drawer-after-1920.png`,
  `tool-row-before-1920.png`, `tool-row-after-1920.png`, `doctor.json`,
  `check-fast.log`, `e2e-proof-before.log`, `e2e-proof-after.log`,
  `e2e-quotations.log`, `e2e-sales.log`, `console.log`, `network.log`,
  `vite-5176.log`.

## Dọn dẹp

Dev server và browser Playwright đã tắt, các cổng 5173–5176 trống,
`.cloudflare/state` của main checkout nguyên vẹn (seed/migrate chỉ chạy
trên state dùng một lần của worktree và `state-e2e`).

## Lịch sử CI

- Run `synchronize` đầu tiên trên head `b78aacc5` (push nhánh, run
  47591299416): scope✓, check✓, browser (2,3)✓ (3,3)✓; browser (1,3)
  fail một lần ở `concurrent-edit` C9 (lệch token, không chạm code đổi
  này) rồi pass khi chạy lại; evidence fail vì thân PR thiếu các dòng
  mẫu — đã sửa thân PR qua REST PATCH.
- Run 47591758909 (sửa thân PR, cùng head `b78aacc5`): scope✓,
  evidence✓, browser_gate✓; check/browser skipped vì không đổi code.
- Commit này kích một lượt `synchronize` mới để lấy một run xanh toàn
  bộ; URL run và head SHA cuối ghi trong thân PR.
