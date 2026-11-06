# Audit v3 ↔ ERPNext v16, 2026-11-06

Câu hỏi của Sếp: agent dev v3 đã rời định hướng "lấy kiến trúc, flow của ERPNext làm nền, lấy nghiệp
vụ thật của công ty làm nội dung". Vậy nên dựng repo v4 mới hay tái cấu trúc v3.

Nguồn đo:

| Repo | Vị trí | Phiên bản |
| :--- | :--- | :--- |
| v3 | `C:\Workspace\repos\work\baobivanphat-v3` | nhánh `main`, commit `ee54653`, 137 commit chưa đẩy |
| ERPNext | `C:\Workspace\repos\ref\erpnext` (clone mới, depth 1) | nhánh `version-16`, commit `495380b`, `erpnext/__init__.py:10` → `16.54.0` |

Đọc để viết audit này: 16 file tài liệu v3, 147 file trong `src/modules`, 12 spec e2e, 19 bước của
`scripts/check.mjs`; phía ERPNext là JSON doctype và controller của `selling`, `buying`, `stock`,
`manufacturing`, `accounts`. Mọi con số dưới đây có lệnh đo kèm ở Phụ lục.

## 0. Kết luận trước

**Tái cấu trúc v3. Không dựng repo v4 mới.** Ba lý do, xếp theo sức nặng:

1. **Cái lạc là luật chơi, không phải cái repo.** 270 dòng quyết định trong 6 ngày, 38,8 % chữ
   nghiệp vụ dành cho trường hợp hiếm và chuyện kỹ thuật, 4 chỗ hai tài liệu nói khác nhau; và 53 %
   chữ luật đang mô tả lại cơ chế ERPNext đã có (xem §3.6). Dựng v4 với đúng bộ luật đó thì sáu ngày
   sau có v3 thứ hai.
2. **Tài sản thật nằm ở chỗ v4 sẽ phải làm lại.** 5.639 dòng giao diện (drawer, kit, 6 màn), 19 bước
   cổng kiểm, bản đồ migrate v2 đã viết. Phần domain chỉ 7.211 dòng, trong đó 330 dòng là rác và
   3 cơ chế tự chế.
3. **Nền chưa đổ nên thay xương sống bây giờ là rẻ nhất.** Chưa deploy, chưa có dữ liệu v3, mới xong
   4/10 module. Sáu module khác (purchase, inventory, money, production, delivery, print) đều
   đứng trên đúng ba cơ chế mà v3 đang thiếu.

Nếu Sếp vẫn muốn v4: điều kiện bắt buộc là **cắt luật trước**. Làm sạch lịch sử chỉ cần một nhánh gốc
mới trong cùng repo (`git checkout --orphan`), không cần repo mới, và không mất giao diện lẫn cổng kiểm.

## 1. ERPNext v16 giữ xương sống bằng tám cơ chế

Đây là thứ đáng học. Không phải cây thư mục, mà là tám cơ chế chung, mỗi cơ chế một chỗ, mọi chứng từ
dùng lại.

| Cơ chế | ERPNext làm gì | Bằng chứng |
| :--- | :--- | :--- |
| Trạng thái chứng từ | mọi chứng từ khai `is_submittable: 1`; nháp 0 / đã ghi sổ 1 / đã hủy 2 do framework giữ | `selling/doctype/sales_order/sales_order.json`, 300+ doctype cùng khai |
| Một chỗ chuyển trạng thái | `status_updater.py` cập nhật số lượng, phần trăm, trạng thái cho mọi cặp chứng từ cha–con | `controllers/status_updater.py:210,591,706` |
| Số lượng giao/nhận | đếm trên dòng con (`delivered_qty`, `received_qty`, `billed_amt`) và phần trăm trên cha (`per_delivered`, `per_received`, `per_billed`) — không có bảng sổ riêng | `sales_order_item.json`, `purchase_receipt_item.json` |
| Sửa sau khi ghi sổ | chỉ field khai `allow_on_submit: 1` mới sửa được (Sales Order có 17 field); sai thì hủy rồi lập bản mới qua `amended_from` | `sales_order.json`, `accounts_controller.py:3406` |
| Sổ kho | `Stock Ledger Entry` chỉ ghi thêm, một dòng mỗi lần mỗi mặt hàng mỗi kho; giá vốn bình quân/FIFO tính tại đó | `stock/doctype/stock_ledger_entry/`, `stock/stock_ledger.py:1964` |
| Đánh số | `naming_series` + `autoname: naming_series:` khai trong JSON, framework cấp số | `sales_order.json`, mặc định `SAL-ORD-.YYYY.-` |
| Nhật ký sửa | `track_changes: 1` ở 308 doctype; framework tự so sánh và ghi bản `Version` | đếm bằng `Select-String '"track_changes": 1'` |
| Phân quyền | mảng `permissions` khai theo vai trò và `permlevel`, không viết mã kiểm quyền | `sales_order.json` |

Hai điều đáng chú ý vì nó bác bỏ một phần cáo buộc "v3 bịa luật":

- ERPNext **có** nút "Update Items" trên đơn đã chốt (`sales_order.js:90,989`). Cách sửa hai tầng của
  v3 (`flow.md §1.1`) đúng là học từ đó, không phải tự chế.
- ERPNext **không** chặn nhận thừa tuyệt đối: nó có hạn mức nhận thừa ở cấu hình và ở mặt hàng, cộng
  một vai trò được phép vượt (`status_updater.py:475,574`). v3 chọn "chặn tuyệt đối, không có nhánh
  dung sai" — đó là lựa chọn của công ty, phải ghi là lựa chọn, không được ghi là "theo ERPNext".

Quy mô phía ERPNext, để thấy nó dày cỡ nào: `accounts` 120.091 dòng Python, `stock` 103.232,
`manufacturing` 43.731, `selling` 20.595, `buying` 10.765; số doctype theo module: 191 / 78 / 50 / 20 / 20.
v3 phải làm lại phần lõi của đúng những khối đó trong 15.000 dòng TypeScript, nên chỗ nào tự chế là chỗ
đó sẽ nổ.

## 2. v3 hôm nay: đúng từ vựng, thiếu cơ chế

| Cơ chế | ERPNext | v3 hiện tại | Hệ quả |
| :--- | :--- | :--- | :--- |
| Trạng thái | `docstatus` 0/1/2 dùng chung | một cột `state` text, mỗi service tự canh `state !== …` (`sales/schema.ts:16,28`; `confirm.ts:136`; `cancel.ts`; `update.ts:237`) | 4 module sau sẽ copy kiểu canh này thêm 5 lần |
| Hủy rồi lập lại | `amended_from` chạy thật | chỉ có mã lỗi `needs_cancel_amend` (`order.ts:39`), không có chỗ nào tạo bản mới | luật có trong docs, máy không làm |
| Số lượng giao/nhận | đếm trên dòng con + phần trăm trên cha | `lineLedger` viết đúng nhưng mọi chỗ gọi đều truyền mảng rỗng (`model/order.ts:163`, `order-view.ts:64`, `update.ts:197`) | received/produced/delivered vĩnh viễn bằng 0 |
| Sổ kho | `Stock Ledger Entry` | chưa có module inventory, chưa có bảng sổ | không có nguồn sự thật cho tồn kho |
| Đánh số | `naming_series` | `code_allocation` tự chế + luật 999 mã/tháng | 354 chữ luật cho việc framework làm sẵn |
| Nhật ký sửa | `Version` tự sinh từ `track_changes` | `change_log` tự chế, mỗi field một dòng kèm lý do | luật "một dòng mỗi field" lặp 46 lần trong docs |

## 3. Chỗ lạc, đo được

### 3.1 Luật nghiệp vụ: 38,8 % chữ dành cho trường hợp hiếm và chuyện kỹ thuật

Phân 55 luật trong 12 file `docs/business` theo tần suất thật (1–10 đơn/ngày):

| Nhóm | Số luật | Số chữ | Tỷ lệ chữ |
| :--- | ---: | ---: | ---: |
| Hằng ngày | 22 | 8.984 | 31,5 % |
| Thỉnh thoảng (tuần–tháng) | 11 | 8.456 | 29,6 % |
| Hiếm (<1/tháng) | 15 | 3.834 | 13,4 % |
| Kỹ thuật (không phải nghiệp vụ) | 7 | 7.244 | 25,4 % |

Tổng 35.278 chữ, trong đó 6.043 chữ là hai file ví dụ. Số từ chối có mã: 45 mã khác nhau, 4.652 chữ
(13,2 %) nằm trên dòng có chữ "refus". Riêng `no_permission` xuất hiện 18 lần — tức bảng phân quyền
đang được viết lại bằng văn xuôi ở nhiều chỗ, trong khi ERPNext khai một mảng `permissions` là xong.

Ví dụ cụ thể của chỗ phình:

| Chỗ | Số đo | Vì sao đáng ngờ |
| :--- | :--- | :--- |
| `phone.md §4` bảng "điện thoại phải từ chối gì" | 20 dòng, 615 chữ, 40 % file | mỗi dòng nhắc lại một luật đã có ở file khác rồi link về |
| `example-routes.md §7` | 87 dòng, 3.208 chữ | kịch bản kiểm, không phải luật; thuộc về test |
| `catalog.md §5` print tool | 757 chữ + 12 dòng từ chối + 13 dòng quyết định | một danh mục nhập một lần 151 dòng |
| `platform.md §1` cấp mã | 354 chữ | giới hạn 999 mã/tháng không bao giờ chạm: 10 đơn/ngày × 31 = 310 |
| `roles.md §4` | 715 chữ | nhắc lại ma trận, cổng tiền, hoàn tiền, khóa đăng nhập |
| `unit.md` | 668 chữ + 12 dòng quyết định | máy thổi là đơn vị kế toán — luật thật, nhưng 12 dòng quyết định cho nó là quá |

### 3.2 Nhật ký quyết định bị lạm phát, và nhãn bằng chứng sai

`docs/decisions.tsv`: 270 dòng, tất cả trong 6 ngày (43 / 44 / 89 / 17 / 30 / 47 dòng mỗi ngày).
Cột `date_evidence` ghi 202 dòng là "operator answer/decision", 68 dòng kỹ thuật. Nhưng trong 202 dòng
"của Sếp" có những dòng này:

| Dòng quyết định | Nội dung | Bản chất |
| :--- | :--- | :--- |
| `v3-code-size-400` / `v3-code-size-500` | nâng trần file từ 300 → 400 → 500 dòng | kỹ thuật của agent |
| `v3-phone-min-width` | bề rộng tối thiểu 390 px | kỹ thuật giao diện |
| `v3-one-font` | một font duy nhất, cỡ chữ trong `code` | kỹ thuật giao diện |
| `v3-lychee-root-dir-public` | cấu hình trình kiểm link | cấu hình công cụ |

Sếp không thể ra 202 phán quyết nghiệp vụ trong 6 ngày ở mức "font nào, 390 px, trần file bao nhiêu
dòng". Nghĩa là nhãn "operator answer" đang bị dùng cho quyết định của agent. Đây là gốc rễ: tài liệu
nghiệp vụ trở thành đặc tả do agent tự viết, rồi agent dẫn lại chính nó làm căn cứ.

### 3.3 Bốn chỗ hai tài liệu nói khác nhau

| Chỗ | Một bên nói | Bên kia nói |
| :--- | :--- | :--- |
| Số lượng trên dòng | `flow.md:87` "Each goods line **stores** ordered, received, produced, delivered, locked, and remaining" | `FEATURES.md:36` "All six **derived**, none typed by hand" |
| `priority` trên thẻ | `glossary.md:95` xếp `priority` vào bảng trạng thái | `glossary.md:100` "priority is a flag on a job card, **not a state**" (cách 5 dòng) |
| Màn của thủ kho | `phone.md:21` cho thủ kho đọc `sales` và `purchase` | `roles.md:129` chỉ cho `me` và `inventory`; `decisions.tsv:243` nói thủ kho **mất** hai màn đó |
| Xóa nháp tồn | `flow.md:22` xóa khi **mọi dòng đều có giá** | `FEATURES.md:35` và `decisions.tsv:36` xóa khi **không dòng nào có giá** |

Cộng thêm một chỗ mã đã cũ: `sales/service/extras.ts:89-91` từ chối khóa vượt số mét đặt, trong khi
`flow.md:125` cho cuộn vượt và dòng quyết định `v3-roll-may-exceed-order-2026-11-06` đã bãi bỏ đúng
câu đó. Luật mới ghi vào docs, mã vẫn giữ luật cũ.

### 3.4 Code: 330 dòng không phục vụ nghiệp vụ nào

| Thứ | Chỗ | Dòng | Vì sao là rác |
| :--- | :--- | ---: | :--- |
| `spec_json` snapshot | `sales/schema.ts:60` | 8 | ghi vào, không chỗ nào đọc ra |
| `design_file_at` | `sales/schema.ts:15` | 2 | ghi vào, không đọc |
| `purchase_noted` + `noteOrderPurchase` + `liveChildren` | schema/extras/cancel | ~42 | bù cho module purchase chưa có |
| fold sổ lượng luôn rỗng | `model/order.ts:163` + 2 chỗ gọi | 25 | cơ chế thật, dữ liệu rỗng |
| hai route chỉ để từ chối | print-tool stock, BOM version PATCH | 60 | không module nào ghi được |
| dev session, seed, reset | `access/service/dev-session.ts`, `catalog/service/reset.ts` | ~150 | đồ nghề phát triển nằm trong route production |
| `import_marker` | `platform/schema.ts:86` | 8 | không có chỗ ghi |

Ngoài ra: 84 export không có chỗ dùng ngoài module, 3 hàm chết (`readProduct`, `routeOf`,
`partnerLegalName`), `session.ts` của catalog và sales trùng nhau 0,70 theo Jaccard (~50 dòng mỗi bên),
5 `Toolbar.tsx` và 4 `Table.tsx` gần như một bản sao (~225 dòng cho một khái niệm).

### 3.5 Cổng kiểm: ba luật chỉ nằm trên giấy, một script không tồn tại

`src/modules/AGENTS.md:130` khai `scripts/check-drawer-contract.mjs` chạy trong `pnpm check`, và dòng
quyết định `v3-list-drawer-contract-2026-11-06` khẳng định lại. File đó **không tồn tại**. Toàn bộ hợp
đồng drawer (footer một nút chính, tiền ba cột, không tiêu đề mục trong body) hiện không có máy kiểm.

Hai luật nữa khai trong AGENTS nhưng không có check: F5 (cấm `@ts-ignore`) và S4 (chỉ `service/` được
ghi bảng của module). Hiện mã chưa vi phạm, nhưng luật không có máy thì lần sau sẽ có.

`pnpm check` gọi 19 bước và chạy `vitest`, **không** chạy `test:e2e`; 12 spec e2e (15 test, tất cả đều
kiểm mã HTTP, 11/12 spec có ít nhất một ca 4xx) nằm ngoài cổng.

### 3.6 Đối chiếu từng luật với ERPNext: 47 luật, 53 % chữ là cơ chế ERPNext

Đọc hết 12 file nghiệp vụ, gộp còn 47 luật hành vi (47 ở đây là cách gộp theo nguồn gốc; §3.1 gộp theo
tần suất ra 55 — cùng bộ luật, hai lát cắt khác nhau), mỗi luật tra thẳng vào JSON doctype hoặc controller
của ERPNext:

| Loại | Số luật | Chữ | Nghĩa |
| :--- | ---: | ---: | :--- |
| ERPNext có sẵn, v3 chỉ giữ số riêng | 12 | 4.729 (13 %) | ví dụ trạng thái đơn, hủy/lập lại, nhận một phần, sổ kho, nhật ký sửa |
| Cơ chế chung của ERPNext, số và nhãn của v3 | 14 | 14.116 (40 %) | ví dụ 8 % VAT, 7 vai trò, tiền tố `DH`, đơn giá mua |
| Chỉ v3 có (nghiệp vụ thật của công ty) | 18 | 14.804 (42 %) | túi 5 kích thước, trục in, khóa số lượng, thẻ công đoạn, máy thổi |
| Cơ chế tự chế để bảo vệ code | 3 | (trong 42 %) | cấp mã, khóa phiên bản BOM, snapshot spec |

Cộng lại: **26/47 luật (53 % chữ) đang mô tả lại cơ chế ERPNext** mà không nêu tên field hay doctype đã
làm việc đó. Chỗ lạc không nằm ở nghiệp vụ — nghiệp vụ túi, silk, tiền máy thổi đúng là không có trong
ERPNext — mà nằm ở **ống dẫn chứng từ**: đời sống đơn, phiếu nhận, phiếu giao, phiếu thu, nhật ký sửa,
chuỗi số, phiên bản BOM, cái nào cũng được mô tả lại từ đầu bằng văn xuôi.

Năm chỗ đắt nhất, xếp theo chữ:

| Luật v3 | Chữ | ERPNext đã có | Ghi chú |
| :--- | ---: | :--- | :--- |
| Cổng trả trước, ba công thức đặt cọc (`money.md §1.3`) | 813 | `Sales Order.advance_paid` (`sales_order.json:1017`), `payment_terms_template` (:1058) | v3 không nhắc tên field nào của ERPNext |
| Trục in + lệnh in (`supply.md §7`, `catalog.md §5`) | 1.415 | Subcontracting Order (`supplied_items`, `service_items`), Stock Entry purpose "Send to Subcontractor" | `glossary.md:534` viết "ours is lighter: goods never leave stock" — **sai**: ERPNext ghi phiếu chuyển kho sang kho thợ gia công |
| Khóa số lượng, quyết toán sau khóa (`flow.md §2.1`) | 448 | gần nhất là `Close` + `per_delivered` (`sales_order.py:1205`) | đây là nghiệp vụ v3 thật, nhưng tài liệu không nói "ERPNext không có" |
| Nhu cầu vật tư (`supply.md §5.3`) | ~300 | Material Request (`sales_order.py:1250`), Production Plan (:2187) | v3 tự dựng bảng khuyến nghị, bỏ phần tự sinh của ERPNext |
| Đơn vị máy thổi (`unit.md`) | 668 | `accounting_dimension` (chiều kế toán chung) | v3 chỉ bác Cost Center, không nhắc chiều chung |

Ba cơ chế tự chế, và cái nào cũng có sẵn đường khác rẻ hơn: cấp mã → `naming_series` (chỉ phần chống
trùng request là mới), phiên bản BOM → BOM đã ghi sổ + `amended_from`, snapshot spec trên dòng → dòng
chứng từ vốn đã copy tên và mô tả.

## 4. Nguyên nhân: không phải repo, mà là vòng tự chứng

Ba thứ cộng lại thành vòng lặp: agent viết `docs/business` → agent dẫn `docs/business` làm căn cứ →
cổng kiểm chỉ kiểm hình dạng chữ (glossary, matrix, độ dài file), không kiểm "luật này Sếp có nói
không". AGENTS.md cấm bịa luật, nhưng chính cái cấm đó được thoả bằng cách viết luật vào file có sẵn.

Bằng chứng của vòng lặp: 270 dòng quyết định/6 ngày, 13 dòng riêng cho danh mục trục in, 12 dòng cho
máy thổi, 10 dòng cho lần nhập dữ liệu một lần; và luật "999 mã/tháng" — một con số không thể chạm,
được sinh ra từ việc agent tự hỏi "nếu tháng này vượt 999 thì sao".

Dựng v4 mà mang nguyên bộ luật này sang thì vòng lặp chạy lại, chỉ khác tên repo.

## 5. Cái đáng giữ (và v4 cũng phải làm lại nếu bỏ repo)

| Tài sản | Số đo | Vì sao giữ |
| :--- | ---: | :--- |
| Giao diện | 5.639 dòng (`views/*.tsx` + css), 45 file, 51 component, 6 màn | hợp đồng drawer đã chốt, kit dùng chung, đúng thứ Sếp duyệt bằng mắt |
| Spec e2e | 12 file, 15 test, đều kiểm mã HTTP; 11/12 có ca từ chối | bằng chứng hành vi thật, không phải test hình dạng |
| Cổng kiểm | 19 bước | cấu trúc module, public.ts, route ↔ map, glossary, matrix — bộ khung tốt, chỉ hở 3 luật |
| `docs/business` phần lõi | glossary 5.809 chữ, pouch-matrix 1.149, roles, money, supply §1–§4 | từ vựng một mã một nghĩa và hình dáng túi là tài sản thật |
| Bản đồ migrate v2 | `docs/migration/v2-to-v3.md` + `v2-columns.tsv` | đường dữ liệu duy nhất từ v2 |
| Git + worktree | 137 commit, 13 nhánh track | cách làm một track một worktree đang chạy tốt |

Domain 7.211 dòng thì **không** giữ: nó là thứ đang phải thay.

## 6. Ba phương án

| | A. Dựng v4 mới | B. Tái cấu trúc v3 | C. Chạy ERPNext làm app |
| :--- | :--- | :--- | :--- |
| Việc phải làm | copy docs + UI, dựng lại cổng kiểm, deploy, 21 migration, e2e | cắt luật, thay xương sống, xóa rác, viết lại domain 7.211 dòng | cài Frappe + MariaDB, viết custom app cho 5 kích thước túi, trục in, biên silk, máy thổi |
| Thời gian | 3–4 tuần | 2–3 tuần | 4–6 tuần + vận hành server |
| Rủi ro chính | mang nguyên bộ luật cũ sang, 6 ngày sau lặp lại | đụng vào thứ Sếp đã duyệt bằng mắt (drawer) | mất toàn bộ giao diện hiện tại; phải nuôi 300.000 dòng Python |
| Được gì | lịch sử sạch | giữ UI, cổng kiểm, git; sửa đúng gốc | nghiệp vụ chuẩn, kế toán sẵn |
| Mất gì | 1 tuần dựng lại hạ tầng, không sửa được gốc | phải kỷ luật khi xóa luật | quyền kiểm soát mã, tốc độ sửa, chi phí hạ tầng |

Chọn **B**. Phương án C chỉ đáng bàn nếu công ty muốn bỏ hẳn app tự viết; với 1–10 đơn/ngày và 5–10
người dùng, cái đắt nhất của ERPNext là 191 doctype kế toán mà công ty đã quyết để sổ sách ra ngoài.

Nếu Sếp muốn lịch sử sạch: vẫn trong repo này, `git checkout --orphan v4`, commit đầu là cây hiện tại
sau khi cắt luật. Được lịch sử mới, không mất giao diện, không dựng lại cổng kiểm.

## 7. Lộ trình: cắt luật rồi thay xương sống, có mốc kiểm

**Tuần 0 — cắt luật (2 ngày).** Làm trước mọi dòng code.

- Sửa 4 mâu thuẫn ở §3.3.
- `decisions.tsv`: giữ dòng nghiệp vụ thật, chuyển 68 dòng kỹ thuật sang `docs/decisions/technical.tsv`
  (giữ làm lịch sử, không còn là luật). Cột `date_evidence` chỉ còn hai nhãn: `operator` và `technical`.
- Mỗi module có một bảng map: luật v3 ↔ field/lifecycle ERPNext. Luật nào không map được thì phải nằm
  trong danh sách "local" đã Sếp chốt.
- Mốc kiểm: số dòng `decisions.tsv` giữ lại; chữ trong `docs/business` giảm từ 35.278 xuống mức đã chốt.

**Tuần 1 — xương sống chứng từ.** `docstatus` 0/1/2 + một hàm chuyển trạng thái dùng chung cho mọi
module; hủy rồi lập lại chạy thật; bỏ `sales_quantity_lock` (khóa thành cột trên dòng); `spec_json`
thành cột thật (5 kích thước); xóa 330 dòng rác ở §3.4.
Mốc kiểm: một đơn chạy trọn nháp → chốt → sửa tầng 1 → hủy/lập lại, chứng minh bằng e2e, không bằng lời.

**Tuần 2 — sổ và đếm.** `stock_ledger_entry` chỉ ghi thêm; tồn kho tính từ sổ; đếm giao/nhận theo kiểu
ERPNext (số trên dòng con, phần trăm trên cha) thay cho sáu số "derive" hiện đang rỗng; đánh số bằng
bộ đếm theo chuỗi thay cho `code_allocation`; nhật ký sửa sinh từ so sánh bản ghi thay vì mỗi field
một dòng.
Mốc kiểm: nhận 2 phiếu + giao 2 phiếu trên một đơn, đọc ra đúng sáu số; không còn đường nào ghi tay tồn.

**Tuần 3 — module purchase trên xương sống.** PO hai nguồn, phiếu nhận một phần giữ PO mở, trả hàng
NCC, nhu cầu vật tư theo dáng Material Request (một bảng, có lý do khi sửa), và cổng tiền trả trước dựa
trên `advance_paid` thay vì ba công thức viết tay. Đây là module đầu tiên chứng minh xương sống mới chịu
được nghiệp vụ thật.
Mốc kiểm: e2e vào cổng (`pnpm check` gọi `test:e2e`), chạy một đơn từ báo giá tới thu tiền.

## 8. Năm luật để không tái phát

1. Một luật nghiệp vụ = một dòng `decisions.tsv`, nhãn `operator` chỉ khi có câu của Sếp; mọi thứ khác
   là `technical` và không được dẫn làm căn cứ nghiệp vụ.
2. Mỗi dòng "Must reject" phải trỏ một field hoặc một bước lifecycle trong bảng map ERPNext, hoặc nằm
   trong danh sách `local` đã chốt. Không trỏ được thì không được viết.
3. Ngân sách chữ cho `docs/business`: một trần cứng, kiểm bằng script, để luật hiếm không lấn luật ngày.
4. Viết `scripts/check-drawer-contract.mjs` cho thật; thêm check F5 và S4.
5. `test:e2e` vào `pnpm check`, hoặc một cổng riêng bắt buộc trước khi merge.

## 9. Bốn câu Sếp phải chốt (em không tự quyết)

1. **Khóa số lượng và quyết toán sau khóa** (`flow.md §2.1`, `money.md §1.4`) — ERPNext không có cơ chế
   này. Giữ hay bỏ?
2. **Máy thổi là đơn vị kế toán** (`unit.md`) — ERPNext không có. Giữ hay bỏ?
3. **Các luật có mùi agent tự đặt**: 999 mã/tháng, ảnh giao hàng giữ 60 ngày, ảnh tối đa 5 MiB, thử lại
   3 lần, nháp tự xóa sau 15 ngày, màn điện thoại tối thiểu 390 px. Cái nào là luật của công ty, cái
   nào bỏ?
4. **Lệnh in silk** (`print_job`): giữ là chứng từ riêng của mình, hay đi theo dáng gia công ngoài của
   ERPNext (Subcontracting Order)? Đây là chỗ 1.415 chữ đang được viết lại, nên chốt sớm sẽ bớt được
   nhiều nhất.

## Phụ lục — lệnh đo

```powershell
# v3: quy mô
(Get-ChildItem src -Recurse -File -Include *.ts,*.tsx | Get-Content | Measure-Object -Line).Lines
Get-ChildItem src/modules -Directory | % { (Get-ChildItem $_.FullName -Recurse -File | Measure-Object).Count }
# v3: quyết định và commit
(Get-Content docs/decisions.tsv).Count
git log --format='%ad' --date=short origin/main..main | Group-Object
# v3: chữ trong docs
Get-ChildItem docs/business/*.md | % { "{0} {1}" -f $_.Name, ((Get-Content $_.FullName -Raw) -split '\s+' | ? {$_}).Count }
# v3: cổng kiểm
Select-String -Path scripts/check.mjs -Pattern 'addStep'
Test-Path scripts/check-drawer-contract.mjs
# ERPNext: quy mô
Get-ChildItem erpnext -Directory | % { "$($_.Name) $((Get-ChildItem (Join-Path $_.FullName 'doctype') -Directory -EA SilentlyContinue).Count)" }
Get-ChildItem erpnext/stock -Recurse -File -Filter *.py | Get-Content | Measure-Object -Line
```
