# Tên sản phẩm ngắn/dài (full_name + short_name), bỏ cơ chế `- Brand`, nhãn Khuôn in — tổng hợp bằng chứng

Nhánh `feat/product-full-short-names` từ `main` (`c2fea2d`). Thực hiện chuẩn tên
đã chốt với Sếp: mỗi `Product` có **tên ngắn `name`** (UI nội bộ) và **tên đầy
đủ `full_name`** (chứng từ ngoài + CSV bàn giao, trống thì dùng `name`); nhóm
đại trà tên không chứa thương hiệu (thương hiệu ở cấp đơn); nhóm đặt riêng
thương hiệu nằm tự nhiên trong tên, không ép dạng `Tên - Brand`.

## Thay đổi

- `drizzle/0065_product_full_name.sql` + `catalog/schema.ts`: thêm
  `product.full_name TEXT NULL` (không unique; `name_key` giữ unique trên tên ngắn).
- `catalog/model/product.ts` + `catalog/service/products.ts` +
  `catalog/service/catalog-read.ts`: `ProductInput/ProductRow/CatalogProduct`
  có `fullName`; parse/changes/toValues/inputOf đi qua; mint từ báo giá giữ
  `fullName`.
- Form/drawer sản phẩm (`Fields.tsx`, `intents.ts`, `Drawers.tsx`,
  `labels.ts`): thêm ô `Tên đầy đủ (chứng từ)` (`fullName`, không bắt buộc),
  drawer chi tiết hiện cả hai tên; lịch sử đổi tên hiện nhãn mới
  (`change-log-text.ts`).
- Xoá cơ chế `- Brand`: `quotation-frame.ts` bỏ `withBrandInName` /
  `shortProductName` / `nameHasBrand` (payload giữ nguyên tên đã gõ);
  `QuotationFormDrawer` bỏ preview `Tên SP sẽ lưu`;
  `QuotationFrame`/`QuotationSpecCockpit` hiện tên tự nhiên (bỏ chip ẩn);
  `sales.css` bỏ 2 class đi kèm. Quy tắc server giữ nguyên: báo giá đặt riêng
  bắt buộc `Thương hiệu` và tên phải chứa thương hiệu (kiểm tra chứa, không ép
  hậu tố).
- Ngoài: `OrderLineView`/`QuotationLineView`/`DeliveryNoteLine` có
  `productFullName` (resolve qua product join, null khi không có); PDF báo
  giá/đơn/hợp đồng/sản xuất/thanh toán/quyết toán/phiếu xuất kho dùng tên đầy
  đủ (`sales-pdf-model.ts`), CSV `phieu-giao.csv`/`giao-hang-ung-vien.csv`
  dùng tên đầy đủ; danh sách nội bộ và CSV vận hành giữ tên ngắn.
- Nhãn dụng cụ in: dòng công cụ offset trong PDF đổi `Phí chế bản in` thành
  `Phí khuôn in` (đúng 2 loại: Trục in cho in trục, Khuôn in cho in không trục).
- Docs: `catalog.md` §5 (quy tắc tên theo nhóm), `flow.md` (tên tự nhiên +
  ngắn/dài), `glossary.md` §26–§27 (`field/product_full_name`), labels tái
  sinh; feature `quotations.md` lái tạo báo giá bằng tên tự nhiên chứa thương
  hiệu.

## Kiểm chứng (đều đo trên nhánh này)

- `pnpm check:fast` — exit `0` (format, comments, architecture, labels,
  refusal codes, proof logs, features, typecheck, lint, knip, build đều pass).
- `pnpm exec vitest run` — toàn bộ suite pass (thêm test: parse/full_name
  changes, nhãn lịch sử product, PDF ưu tiên tên đầy đủ + fallback, payload
  giữ tên đã gõ, intent create kèm fullName, migration 0065 trong danh sách).
- Browser thật (`control-v3`, dev `http://localhost:5173`):
  - Tạo hàng đại trà `NGCS Xanh Proof Vua` (ngắn = đầy đủ): `bulk-create-*.png`,
    drawer hiện cả hai tên giống nhau (`bulk-drawer-after.png`).
  - Tạo hàng đặt riêng `Locators Tim 3.2kg` / đầy đủ
    `Tui Nuoc Giai Locators Tim 3.2kg`: `custom-create-*.png`,
    `custom-drawer-after.png` + mobile 390px
    (`custom-drawer-mobile-after.png`).
  - Tạo báo giá tên tự nhiên `Túi Locators Journey 20261201`, không còn hậu tố
    `- Locators` (`quote-create-*.png`).
  - `console` + `network-log` trên `/catalog`: exit `0`, không page error,
    không request lỗi.
- Printout thật: `quotation-fullname.pdf` (70.671 byte) render bằng pipeline
  Typst của app, trang PDF chứa `Tui Nuoc Giai Locators Tim 3.2kg`.

## Bảng trước → sau (ví dụ đặt riêng)

| Bề mặt                        | Trước                                                  | Sau                                                |
| :---------------------------- | :----------------------------------------------------- | :------------------------------------------------- |
| Ô tên trong form báo giá      | gõ `Túi Bún Bò`, form tự lưu `Túi Bún Bò - Hương Việt` | gõ `Túi Locators Journey 20261201`, lưu nguyên văn |
| Tiêu đề drawer báo giá        | cắt hậu tố để hiển thị                                 | hiện tên tự nhiên                                  |
| Dòng hàng PDF báo giá         | `productName` (tên nối brand)                          | `full_name`, trống thì `name`                      |
| Dòng công cụ offset trong PDF | `Phí chế bản in`                                       | `Phí khuôn in`                                     |
