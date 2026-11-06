# Phiếu giao việc

Một phiếu là một đầu việc, viết đủ để agent tự kiểm chứng được kết quả của chính nó.
Phiếu nói **đích** và **cách biết đã tới đích**, không nói **cách đi**.

## 1. Cách dùng

1. Sếp viết 5 ô: Bối cảnh, Goal, Done when, See what, Constraints.
2. Agent nhận phiếu là làm, không phải dặn nó đọc hợp đồng repo; harness đã nạp sẵn.
3. Agent nộp đúng những gì ô See what đòi. Thiếu một món là chưa xong.
4. Phiếu mơ hồ thì agent dừng ở ô Constraints và hỏi một lượt, không đoán.

## 2. Khuôn phiếu

```text
Bối cảnh
<2 đến 4 câu: chuyện gì đang xảy ra, ai chịu ảnh hưởng, chỉ đường tới mục luật liên quan>

Goal
<trạng thái cuối, một đoạn, không kể các bước>

Done when
- <lệnh chạy được, kèm mã thoát mong đợi>
- <con số đếm được: số dòng, số bản ghi, số tiền>
- <lần từ chối: mã HTTP và mã lỗi>
- <trạng thái dữ liệu trước và sau>

See what
- <bằng chứng phải nộp: ảnh, video, log, diff, đường dẫn màn hình>

Constraints
- <hàng rào: module được sửa, thứ không được thêm, một đường đi duy nhất>
- Không nới test, không ép kiểu, không bỏ qua cổng.
- Thiếu luật thì dừng và hỏi, không tự đặt luật.

Mở (tuỳ chọn)
- <câu hỏi để agent tự trả lời bằng prototype trước khi chốt thiết kế>
```

## 3. Từng ô nói gì

| Ô | Viết gì | Không viết gì |
| :--- | :--- | :--- |
| Bối cảnh | Chuyện đang xảy ra, người chịu ảnh hưởng, đường dẫn tới luật và mã liên quan | Danh sách file phải sửa |
| Goal | Trạng thái cuối nhìn thấy được, bằng lời của người giao việc | Các bước, tên hàm, tên bảng |
| Done when | Phép thử người ngoài bấm được: lệnh, con số, mã lỗi, trạng thái dữ liệu | "Chạy đúng", "ổn định", "nhanh hơn" |
| See what | Thứ agent phải nộp: ảnh màn hình, video, log, diff, số đo | Lời kể của agent |
| Constraints | Hàng rào và quyền dừng, hỏi | Cách triển khai |
| Mở | Câu hỏi thiết kế để agent tự trả lời bằng thử nghiệm | Câu trả lời sẵn của người giao việc |

### Đừng dặn agent đọc những gì nó tự nạp

`AGENTS.md` và `src/modules/AGENTS.md` được harness nạp sẵn cho mọi agent làm việc trong repo này. Viết
"đọc trước AGENTS.md" vào phiếu là thừa, và còn tệ hơn thừa: khi file đó đổi thì câu dặn trong phiếu thành
lời nói dối cũ.

`docs/MAP.md` không tự nạp, nhưng cũng không cần dặn. Đó là bản đồ để agent tự mở khi đi tìm file. Phiếu
không phải sách hướng dẫn du lịch.

Thứ phiếu phải cấp là thứ repo không có sẵn: **luật nghiệp vụ nằm ở mục nào**, và **trạng thái hiện tại**.
Đó là ô Bối cảnh, một đường dẫn tới đúng mục, không phải một danh sách tài liệu.

## 4. Dấu hiệu phiếu đang cầm tay chỉ việc

Gặp một trong những dấu hiệu này thì cắt bỏ phần đó:

- Kể thứ tự các bước phải làm.
- Gọi tên file, hàm, bảng, thư viện sẽ dùng.
- Dặn đọc những file mà harness đã nạp sẵn.
- Viết sẵn câu trả lời cho câu hỏi thiết kế.
- Tả giao diện bằng toạ độ thay vì bằng kết quả người dùng thấy.
- Đòi một con số không đo được, ví dụ "gọn hơn", "sạch hơn".

## 5. Ví dụ đã điền

Phiếu cho việc tách dữ liệu kiểm thử khỏi dữ liệu dev, đúng như nó sẽ được giao:

```text
Bối cảnh
Bộ kiểm thử trình duyệt và người đang xem app dùng chung một cơ sở dữ liệu dev. Mỗi lượt chạy test
đặt lại dữ liệu, nên màn hình đang xem bị đổi. Luật đang ở docs/tech/stack.md mục 1.1.

Goal
Chạy bộ kiểm thử không còn đụng vào cơ sở dữ liệu mà người đang xem dùng, và người xem không phải
khởi động lại gì.

Done when
- pnpm test:e2e chạy 11 bài và thoát 0, trong khi app ở cổng 5173 vẫn giữ nguyên dữ liệu trước và sau lượt chạy.
- Số đối tác trong cơ sở dữ liệu dev không đổi sau một lượt test.
- pnpm check vẫn 17/17.
- Lần chạy đầu tiên trên máy sạch tự dựng cơ sở dữ liệu kiểm thử mà không cần lệnh tay.

See what
- Hai con số đếm trước và sau một lượt test trên cùng bảng.
- Ảnh chụp màn hình đang xem trước và sau lượt chạy.
- Đoạn log cho thấy server kiểm thử dùng tên cơ sở dữ liệu khác.

Constraints
- Không đổi luật nghiệp vụ, không nới test, không thêm dịch vụ ngoài.
- Một đường chạy test duy nhất, không thêm cờ rải rác trong từng bài test.
- Thiếu luật thì dừng và hỏi.

Mở
- Nên tách bằng tên cơ sở dữ liệu riêng hay bằng thư mục trạng thái riêng? Chọn bằng thử nghiệm, đừng chọn bằng cảm giác.
```

## 6. Gốc

Khuôn này lấy từ hai bài viết của Lauren Tan về pstack:

- [The Complete Guide to pstack Pt. 1](https://threadnavigator.com/thread/2094457600259842065/): kiểm chứng là gốc, agent phải tự đóng được vòng lặp, ưu tiên công cụ hơn lời dặn.
- [The Complete Guide to pstack Pt. 2](https://teapawt.org/poteto/article/2097732320606507506): nói đích chứ không nói bước, để agent nói lại vấn đề bằng lời của nó, đo nhiều lần rồi mới cắt, và chỉ tin bằng chứng chạy được.

Ba câu của cô ấy đáng nhớ nhất khi viết phiếu:

1. Test không đủ là kiểm chứng, phải chạy thật.
2. Đừng nhận thiết kế đầu tiên của agent.
3. Đừng nấu quá chín một kế hoạch còn trừu tượng, hãy để agent tự trả lời bằng prototype.
