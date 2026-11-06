# Phiếu đã xong 2026-11-06 (lưu trữ, không làm tiếp)

# Phiếu giao việc, ngày 2026-11-06

Hai phiếu dưới đây viết theo khuôn trong [phieu-giao-viec.md](../phieu-giao-viec.md).
Mỗi phiếu là một đầu việc, tự kiểm chứng được, không kể các bước.

## Phiếu 1. Tách dữ liệu kiểm thử khỏi dữ liệu dev

```text
Bối cảnh
Bộ kiểm thử trình duyệt và người đang xem app dùng chung một cơ sở dữ liệu dev. Mỗi lượt chạy test
đặt lại dữ liệu, nên màn hình đang xem bị đổi. Hiện có 567 đối tác, 206 vật tư và 712 dòng change
log do các lượt chạy trước để lại.

Goal
Chạy bộ kiểm thử không còn đụng vào cơ sở dữ liệu mà người đang xem dùng, và người xem không phải
khởi động lại hay nạp lại dữ liệu sau mỗi lượt chạy.

Done when
- pnpm test:e2e chạy toàn bộ bài và thoát 0, trong khi app ở cổng 5173 giữ nguyên số dòng của bốn bảng
  partner, material, product, print_tool trước và sau lượt chạy.
- Máy sạch, chưa có cơ sở dữ liệu kiểm thử: một lệnh duy nhất dựng xong và chạy được bài đầu tiên,
  không cần thao tác tay.
- pnpm check vẫn 17/17.
- Cổng 5173 không bị chiếm khi bộ test đang chạy.

See what
- Bốn cặp số đếm trước và sau một lượt test, cùng một bảng.
- Ảnh chụp màn hình đang xem trước và sau lượt chạy.
- Log cho thấy tên cơ sở dữ liệu mà server kiểm thử dùng, khác tên của server dev.
- Thời gian một lượt chạy test trước và sau khi tách.

Constraints
- Không đổi luật nghiệp vụ, không nới test, không thêm dịch vụ ngoài, không cần tài khoản Cloudflare.
- Một đường chạy test duy nhất, không rải cờ riêng vào từng bài test.
- Thiếu luật thì dừng và hỏi.

Mở
- Tách bằng tên cơ sở dữ liệu riêng, bằng thư mục trạng thái riêng, hay bằng cổng riêng? Chọn bằng
  thử nghiệm rồi kể lại vì sao, đừng chọn bằng cảm giác.
```

## Phiếu 2. Luật làm việc song song trong cùng repo

```text
Bối cảnh
Nhiều track cùng sửa một thư mục làm việc. Đã có lần một commit nuốt nhầm việc của track khác và phải
tách lại bằng tay, có lần bản đồ mã nguồn sai vì cây làm việc đang dở.

Goal
Mỗi track sửa trong thư mục làm việc riêng và trên nhánh riêng, để không track nào nuốt việc của track
khác, và mỗi commit chỉ chứa một track.

Done when
- AGENTS.md có một mục nói rõ: một track một worktree, một nhánh, một commit một track, stage theo
  đường dẫn cụ thể thay vì stage toàn bộ.
- Có lệnh tạo và xoá worktree cho một track, chạy được trên Windows, không cài lại gói.
- Cổng vẫn 17/17 khi chạy trong worktree mới tạo.
- Xoá worktree không để lại thư mục mồ côi hay mục thừa trong danh sách worktree.

See what
- Đoạn luật đã thêm, kèm số dòng.
- Hai lần chạy thật: tạo một worktree, chạy cổng trong đó, xoá nó, kèm mã thoát từng lệnh.
- Kết quả git worktree list trước và sau, cho thấy không còn mục thừa.

Constraints
- Không đổi luật nghiệp vụ, không thêm phụ thuộc mới.
- Không tự đổi cấu hình git toàn cục của máy.
- Thiếu luật thì dừng và hỏi.
```

## Phiếu 3. Nhập 154 trục cũ và dữ liệu gốc từ v1 (P11)

```text
Bối cảnh
154 bộ trục v1 nằm trong bản xuất ở baobivanphat-v2, app mới chỉ có 3 dòng mẫu. Chạy thử khô
lệnh nhập repo: 151 bộ mang được, 3 bộ không có mã khắc phải dừng. Luật ở catalog.md mục 5.

Goal
Màn trục in trên máy dev hiện đúng 151 bộ thật từ v1, dãy mã đặt trước đúng số, 3 bộ thiếu mã
khắc không vào, và lượt nhập để lại một bản sao lưu đọc được.

Done when
- node scripts/import-v2-masters.mjs --target=sqlite --db=<bản sao tệp D1> --apply thoát 0,
  báo trục mang 151 trên 154, 3 dòng dừng vì thiếu mã khắc.
- Cùng lượt báo mã hiện đủ: print_tool 151 trên 151, partner 338 trên 338, material 78 trên 78,
  product 59 trên 59.
- Màn trục in hiện 151 dòng, có G4010806; một dòng mang sang chưa có khách hiện ô trống.
- Tạo trục trùng một mã đã mang: 400 duplicate_print_tool_code. Gọi /api/dev/seed sau nhập:
  409 real_data_present.
- Dãy mã tiếp theo: DT-00339, NVL-00079, SP-00080.
- pnpm check 17/17. pnpm test:e2e thoát 0, số dòng máy dev trước và sau trùng nhau.

See what
- Tệp sao lưu trong C:/Workspace/backups kèm giờ nhập.
- Ảnh màn trục in sau nhập và ảnh một dòng thiếu khách.
- Hai câu trả lời từ chối kèm mã.

Constraints
- Chỉ chạy lệnh nhập trong repo, không sửa code app, không thêm phụ thuộc.
- Nhập vào bản sao của tệp D1 rồi mới đổi tệp khi máy dev đã dừng; không nhập vào tệp đang chạy.
- Ba dòng trục mẫu nhường chỗ cho 151 dòng thật; chạy lại lệnh thì dòng đã có được giữ nguyên.
- Thiếu luật thì dừng và hỏi.

Mở
- Chạy lại lệnh sau khi v1 xuất thêm trục mới thì phần mới có vào mà phần cũ giữ nguyên không?
  Trả lời bằng một lần chạy thật trên bản sao, đừng đoán.
```

## Phiếu 4. Màn bán hàng (đơn hàng gốc, S1–S10)

```text
Bối cảnh
Danh mục đã xong (mã trục in, vật tư, sản phẩm, đối tác, nhân viên). Đơn hàng là chứng từ gốc,
mọi phiếu nhận, lệnh sản xuất, phiếu in, phiếu giao và tiền đều treo dưới một mã DH
(flow.md §1, decisions.tsv v3-order-is-root-2026-11-01). Chưa có màn bán hàng nên mười mục
S1–S10 trong FEATURES.md chưa chạy được. Luật nằm ở flow.md §1, §1.1, §2, §2.1, §6, §8;
supply.md §2, §3, §4; money.md §1, §5, §6; roles.md §2, §3, §4; platform.md §1, §2;
glossary.md §1, §2, §8, §10, §15.

Goal
Màn Bán hàng cho bốn vai trò director, workshop_manager, sales, accountant: lập báo giá nháp,
chốt thành đơn và mở phải thu, sửa đúng hai tầng, hủy đúng quyền, xóa nháp rác đúng hạn,
mỗi dòng giữ sổ sáu số suy ra, khóa số lượng một lần rồi chốt tiền theo số thực, dòng đơn giữ
ảnh spec và phiên bản BOM lúc tạo, mọi sửa tay ghi change log, VAT 8% theo giá đã chốt.
Giá sản phẩm có sẵn lấy từ catalog; sản phẩm chưa có giá đi luồng xin giá do director hoặc
workshop_manager nhập; nhóm tui_ngcs có bảng giá sàn, Sales được điều chỉnh giá bán nhưng
không dưới sàn. Một đơn một route; thiếu brand trên hàng tồn bán sỉ thì không chốt.

Done when
- pnpm check thoát 0.
- Nháp tạo từ màn hình mang một mã DH; dòng hàng chưa có đơn giá vẫn lưu được; chốt đơn đổi
  draft thành sale, mã SP xuất hiện, phải thu mở đúng order_total (khách prepaid).
- Giá: sản phẩm đã có giá trong catalog thì đơn lấy giá đó (snapshot lúc tạo dòng,
  decisions.tsv v3-price-on-product-snapshot-on-line-2026-11-03); sản phẩm chưa có giá đi
  luồng xin giá, director hoặc workshop_manager nhập giá (quyết định Sếp 2026-11-06, chờ
  catalog.md §3 hấp thụ: ai nhập giá xin giá); nhóm tui_ngcs có bảng giá sàn, Sales được
  điều chỉnh giá bán nhưng không dưới sàn (quyết định Sếp 2026-11-06, chờ catalog.md §3 hấp
  thụ bảng giá sàn và luật không dưới sàn).
- Một đơn một route: các dòng khác route không chung một DH, chốt bị từ chối, tách thành đơn
  riêng; tiền cọc tính theo từng đơn (quyết định Sếp 2026-11-06, chờ supply.md §4 hấp thụ).
- Đơn tui_ngcs và đơn single_film_pouch bán sỉ thiếu brand thì chốt bị từ chối
  (quyết định Sếp 2026-11-06 mở rộng glossary.md §11, chờ §11 hấp thụ single_film_pouch).
- Đơn in (new_print, reprint, reprint_edit) thiếu design file thì chốt bị từ chối; new_print
  và reprint_edit cần file mới trước mua hàng hoặc trước điều in lụa. Khóa reprint là file
  của đơn đã hoàn thành gần nhất (quyết định Sếp 2026-11-06, chờ supply.md §3 hấp thụ);
  trường hợp chưa từng có đơn hoàn thành nào dùng file thì khóa lấy file mới nhất của product
  lúc tạo đơn là suy luận của agent, CHỜ XÁC NHẬN, không phải lời Sếp.
- Sau purchase order order-driven đầu tiên, Sales và accountant sửa dòng bị từ chối với 403;
  director hoặc workshop_manager sửa tier 1 (số lượng, đơn giá, ngày giao, thêm dòng, bớt dòng
  chưa nhận/chưa sản xuất/chưa giao) được và mỗi trường đổi ghi một dòng change log kèm lý do.
- Hủy nháp: draft thành cancel, không có ghi chú từ chối, mã DH không dùng lại.
- Hủy đơn đã chốt: chỉ director; còn con đang sống thì bị từ chối và màn hình liệt kê con mới
  nhất trước (deliveries, print job lines, work orders, purchase orders, receipts).
- Nháp quá 15 ngày sau sent_at lần đầu mà không cọc và còn dòng hàng chưa có giá thì biến
  khỏi danh sách; mọi dòng hàng phải có giá mới thoát diện xóa; Gửi lại không đặt lại đồng hồ
  (quyết định Sếp 2026-11-06, chờ flow.md §1 hấp thụ mốc sent_at lần đầu); mã DH không cấp lại.
- Sổ dòng: ordered, received, produced, delivered, locked, remaining đều suy ra, không ô nào gõ
  tay; sau hai lần nhận và hai lần giao, sổ cộng đúng.
- Khóa số lượng: accountant khóa một lần cho mỗi dòng, không sửa đè; số thu chuyển từ
  order_total sang settlement_total theo đúng bảng nhóm/route ở flow.md §2.1; trạng thái đơn
  vẫn sale; cờ full và completed chỉ tính, không lưu.
- Dòng đơn giữ ảnh spec và phiên bản BOM lúc tạo; sửa product hoặc BOM sau đó không đổi dòng
  cũ; đơn tạo khi product đã có giá thì tạo thẳng sale.
- Vai trò ngoài (warehouse, technician) gọi tạo/sửa nháp bị 403; Sales chỉ thấy đơn của khách
  có salesperson_id trỏ tới mình, mở đơn hoặc giá của Sales khác bị từ chối; Sales nghỉ thì đơn
  mở theo khách về người kế nhiệm (quyết định Sếp 2026-11-06, chờ catalog.md §1 và roles.md
  §4 hấp thụ luật kế nhiệm); vai trò không có màn sales mở URL thì thấy trang từ chối và API
  trả 403.
- Tự động tính không ghi change log; sửa tay đổi gì ghi nấy kèm actor, before, after, time.

See what
- Ảnh màn danh sách (nháp và đơn đã chốt), ảnh drawer một đơn, ảnh sổ sáu số sau hai lần nhận
  và hai lần giao, ảnh đơn trước và sau khóa số lượng.
- Các câu trả lời từ chối: chốt thiếu design file, chốt thiếu brand, chốt khác route chung đơn,
  sửa tier 1 sai vai, hủy đơn đã chốt sai vai, hủy khi còn con, mở màn sai vai — kèm mã.
- Diff migration của module sales và lần áp migration trên D1 dev.
- Hai dòng change log của một lần sửa hai trường.

Constraints
- Chỉ module sales và một migration; đọc catalog (partner, product, BOM, giá) qua public.ts,
  không ghi bảng catalog; không ghi bảng money/inventory (tiền và kho là ticket sau).
- Một đường duy nhất cho mỗi việc; không thêm phụ thuộc, không nhập liệu, không sao chép code v2.
- Không nới test, không ép kiểu, không bỏ qua cổng.
- Thiếu luật thì dừng và hỏi theo AGENTS.md mục 2, không tự đặt luật.

Câu hỏi đã chốt với Sếp 2026-11-06 (ghi vào Goal và Done when ở trên)
1. Giá nháp: hàng có sẵn lấy giá catalog; hàng chưa có giá xin giá do director hoặc
   workshop_manager nhập; tui_ngcs có giá sàn, Sales điều chỉnh không dưới sàn.
2. Xóa nháp 15 ngày: mọi dòng phải có giá mới thoát; Gửi lại không đặt lại đồng hồ, tính từ
   sent_at lần đầu.
3. Brand bắt buộc cho cả tui_ngcs và single_film_pouch bán sỉ; thiếu brand không chốt.
4. Một đơn một route; khác route tách đơn; cọc tính theo từng đơn.
5. Đơn của Sales là đơn của khách có salesperson_id trỏ tới Sales; Sales nghỉ thì đơn mở theo
   khách về người kế nhiệm.
6. Khóa reprint là file của đơn đã hoàn thành gần nhất; chưa từng có đơn hoàn thành nào dùng
   file thì khóa lấy file mới nhất của product lúc tạo đơn là suy luận của agent, CHỜ XÁC NHẬN.

Mở
- Bảng sáu số suy ra hiển thị thế nào khi đơn chưa có con nào: prototype một đơn trắng rồi kể
  lại con số 0 từ đâu ra, đừng đoán.
```

