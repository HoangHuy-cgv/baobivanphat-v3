# Phiếu giao việc

Điền 5 ô. Goal nói đích, Done when là phép thử người ngoài bấm được, See what là bằng chứng phải nộp.
Viết tên file, kể từng bước, hay dặn đọc tài liệu là cầm tay chỉ việc, cắt đi.

## Khuôn

```text
Bối cảnh
<chuyện gì đang xảy ra, ai chịu ảnh hưởng, luật nằm ở mục nào>

Goal
<trạng thái cuối, một đoạn, không kể bước>

Done when
- <lệnh chạy được, kèm mã thoát>
- <con số đếm được: số dòng, số bản ghi, số tiền>
- <lần từ chối: mã HTTP và mã lỗi>
- <trạng thái dữ liệu trước và sau>

See what
- <ảnh, video, log, diff, số đo>

Constraints
- <module được sửa, thứ không thêm, một đường đi duy nhất>
- Không nới test, không ép kiểu, không bỏ qua cổng.
- Thiếu luật thì dừng và hỏi theo AGENTS.md mục 2, không tự đặt luật.

Mở (tuỳ chọn)
- <câu hỏi để agent tự trả lời bằng prototype trước khi chốt thiết kế>
```

## Ví dụ

```text
Bối cảnh
Mã trục in đang có sẵn ba trường, thiếu mã khắc. Luật ở catalog.md mục 5.

Goal
Danh mục trục in lưu đúng bốn trường: mã khắc, tên sản phẩm, khách hàng, vị trí.

Done when
- pnpm check 17/17, spec trình duyệt của trục in qua.
- Tạo thiếu sản phẩm, thiếu khách, trùng mã, sửa mã: mỗi lần trả 400 kèm đúng mã lỗi.
- Một dòng không có khách hiện ô trống, không hiện chữ thay thế.

See what
- Ảnh màn hình dòng thiếu khách.
- Bốn câu trả lời từ chối, kèm mã.
- Tệp migration và lần áp migration trên cơ sở dữ liệu dev.

Constraints
- Một module cộng một migration.
- Không thêm phụ thuộc, không viết mã tiền, không nhập dữ liệu.
```

Khuôn này lấy từ [Pt. 1](https://threadnavigator.com/thread/2094457600259842065/) và
[Pt. 2](https://teapawt.org/poteto/article/2097732320606507506) của Lauren Tan.
