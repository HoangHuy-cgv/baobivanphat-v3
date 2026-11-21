# Handoff: Module Sản xuất (`/production`)

> The phone phase of this handoff is dropped by `v3-production-desktop-only-2026-11-21`. `FEATURES.md` holds the truth; this file is history.

Tài liệu bàn giao cho module Sản xuất (`production`) sau lát cắt Desktop Phase 1. Phase 2 là màn hình
điện thoại `/floor/job` cho kỹ thuật, dựng trên cùng branch và cùng schema.

---

## 1. Mục tiêu và phạm vi

Phase 1 giao diện Desktop `/production` cho Giám đốc (`director`) và Quản lý xưởng
(`workshop_manager`) chạy trọn vòng đời một lệnh sản xuất (`SX`):

1. Tạo lệnh từ một dòng đơn hàng đã chốt, hoặc từ một sản phẩm `Túi NGCS` trong kho.
2. Sửa định mức vật tư khi lệnh còn `Nháp lệnh`.
3. Duyệt và xuất vật tư: tồn kho giảm ngay, không giữ chỗ.
4. Báo từng `Bước làm` với sản lượng tốt và số cân phế liệu.
5. Xuất bổ sung khi thiếu vật tư.
6. Đóng lệnh: trả vật tư dư và đưa thành phẩm vào kho.

Phase 2 (chưa dựng) thêm claim/pause/resume trên điện thoại tại `/floor/job/:id`. Service đã tách
model, service, và view nên Phase 2 dùng lại API mà không đổi schema.

Quyền truy cập (`docs/business/roles.md`):
- `director`, `workshop_manager`: mở `/production` và gọi `/api/production`.
- `accountant`, `sales`, `warehouse`, `technician`, `worker`: bị từ chối (`403 no_permission`).

---

## 2. Kiến trúc module

```
src/modules/production/
  manifest.ts        depends: platform, access, catalog, sales, supply
  schema.ts          work_order, work_order_material, work_order_issue,
                     work_order_step, work_order_step_scrap
  model/production.ts  state, step plan, đơn vị, hao hụt, lượng dư
  service/           board, context, orders, steps, store, views, session
  views/             ProductionPage, CreateWorkOrderDrawer, WorkOrderDrawer
  routes.ts          /api/production/*
  entry.tsx          route /production
  public.ts          hình dạng view cho lát cắt sau
  public.css         chrome riêng của board và drawer
drizzle/0042_production.sql
```

Module đọc đơn hàng qua `src/modules/sales/public.ts` (`listOrderViews`), sản phẩm và định mức qua
`src/modules/catalog/public.ts`, và ghi sổ kho qua `src/modules/supply/public.ts`. Không đọc thẳng bảng của module khác.

### Bảng dữ liệu

- `work_order`: đầu lệnh, mã `SX-YYMM-NNN`, origin `sales|stock`, dòng đơn hàng, sản phẩm, nhóm,
  kiểu in, tuyến, số lượng, trạng thái, ghi chú, lệnh gốc khi làm lại.
- `work_order_material`: định mức vật tư của lệnh, sửa được khi `draft`.
- `work_order_issue`: từng lần xuất hoặc trả vật tư, số lượng có dấu.
- `work_order_step`: từng `Bước làm`, thứ tự, máy, sản lượng tốt, cờ phế liệu, cờ hao hụt.
- `work_order_step_scrap`: một dòng cho mỗi loại phế liệu của một bước, kể cả số 0.

### Sổ kho

Mỗi bút toán là một dòng `stock_ledger_entry` riêng với `reference_type = 'work_order'` và
`reference_id` là id lệnh. Migration `0042` mở rộng ràng buộc `reference_type` để nhận `work_order`;
bảng vẫn append-only với hai trigger cũ. Thẻ kho hiện in `reference_id` thô vì phần đọc mã của module
Kho chưa biết loại chứng từ này; đó là việc của lát cắt Kho, không phải lỗi dữ liệu.

---

## 3. Hợp đồng API

Đầy đủ ở `docs/tech/production-api.md`. Mười một endpoint:

- `GET /api/production/board`, `GET /api/production/options`
- `POST /api/production/orders`, `GET|PATCH /api/production/orders/:id`
- `POST /api/production/orders/:id/approve`
- `POST /api/production/orders/:id/issues`
- `POST /api/production/orders/:id/steps/:stepId/report`
- `POST /api/production/orders/:id/steps/:stepId/correct`
- `POST /api/production/orders/:id/close`
- `POST /api/production/orders/:id/cancel`

Mọi handler yêu cầu màn hình `production`; các handler ghi kiểm thêm action
(`create_work_order`, `report_work_step`, `correct_step_report`, `cancel_draft_work_order`).

---

## 4. Giao diện Desktop

Tuân thủ Luật UI 1 đến 5 của `AGENTS.md`:

1. **Short-name only**: thẻ và drawer chỉ hiện `name`, không hiện `full_name` hay mã thô ngoài mã lệnh.
2. **Column header alignment**: cột chữ trái, cột số phải (`.num`), cột trạng thái giữa.
3. **Print icon**: lát cắt này không có phiếu in nên drawer không có nút in. Đây là chủ ý, không phải
   thiếu Luật 3; khi thêm phiếu lệnh in thì dùng `onPrint` của `Drawer.tsx`.
4. **SmartDate**: mọi ngày qua `SmartDate`.
5. **Bốn điều cấm của Drawer**: không nhãn ngoài, không dòng phụ, không hộp lồng, không tiêu đề giải thích.

Bố cục: một `.catalog-toolbar` (tên màn hình, ô tìm, nút `Tạo lệnh`) và một board năm cột
(`Nháp lệnh`, `Sẵn sàng`, `Đang làm`, `Xong`, `Đã hủy`). Mỗi thẻ mở một drawer duy nhất gồm:
thuộc tính lệnh, bảng vật tư, bảng bước làm kèm form báo bước, form xuất bổ sung, và lịch sử xuất.

---

## 5. Luật nghiệp vụ đã ghi

`docs/business/flow.md §3` sở hữu luật; `docs/decisions.tsv` có bốn dòng ngày 2026-11-20 mang câu trả
lời của người vận hành:

- Xuất vật tư khi duyệt, xuất bổ sung, trả vật tư dư khi đóng; không giữ chỗ.
- Cân phế liệu cuối mỗi bước, mỗi loại một dòng, số 0 ghi rõ; hao hụt tính toán không tạo bút toán.
- Thành phẩm chỉ vào kho ở bước chuyển đổi cuối; bước phụ kiện không nhập thêm sản phẩm.
- Làm lại là một lệnh `SX` mới trên cùng dòng đơn, có lý do, và `correct_step_report` sửa bước cũ. Nút `Lên bù` trong drawer của lệnh đã `Xong` mở form tạo lệnh với mã lệnh cũ và đúng dòng đơn; lý do bắt buộc trước khi lưu.

Điểm còn mở:

- `/sales` hiện `Chờ giao` thuộc feature D2 (`docs/FEATURES.md`) và chưa dựng. Lát cắt này chứng minh
  thành phẩm bằng thẻ kho và trạng thái `Xong`, không sửa module `sales`.
- Cổng Gate 2 cho bước phụ kiện (M7) chưa áp trong service Sản xuất; nó thuộc luật tiền của
  `money.md §3.3`.
- Bước phụ kiện chưa bị chặn theo sản lượng bước trước (M5).

---

## 6. Tiêu chí nghiệm thu

- `pnpm check` exit 0.
- `pnpm test:e2e tests/e2e/production-board.spec.ts` exit 0 trên worktree.
- Ảnh `.audit/evidence/production/round-1/production-board.png` chụp từ app thật ở cổng 5173.
- `docs/FEATURES.md` có hàng Sản xuất trỏ đúng spec; hàng điện thoại vẫn `planned`.
