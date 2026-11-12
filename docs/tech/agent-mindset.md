# Mindset làm việc với Agent & Sổ tay pstack cho người không biết code

> **Ngoại lệ ngôn ngữ có chủ đích.** `AGENTS.md` §1 quy định tài liệu kỹ thuật viết bằng tiếng Anh. File này là tài liệu học tập và vận hành dành riêng cho Sếp (operator), không phải luật thi hành cho agent, nên được viết bằng tiếng Việt kèm thuật ngữ gốc tiếng Anh để dễ tra cứu và áp dụng trực tiếp.

## Nguồn gốc (Ghim)

Tài liệu này tổng hợp mô hình **Contributor Context / Enforcement Model** (Kim tự tháp ngược) cùng 2 bài viết gốc của **Lauren Tan ([@poteto](https://x.com/poteto))**:

- **Pt. 1 — "Verification is all you need"**: <https://x.com/poteto/article/2094457600259842065>
- **Pt. 2 — "The art of supervising someone smarter than you"**: <https://x.com/poteto/article/2097732320606507506>

---

## 1. Cốt lõi Mindset của Lauren Tan

Làm việc với AI agent giống như **quản lý một kỹ sư giỏi hơn mình về code, nhưng hay quên và dễ tự tin thái quá**. Nếu bắt con người ngồi đọc từng dòng code để duyệt, **con người sẽ trở thành điểm nghẽn (bottleneck)** khiến cả hệ thống chậm lại.

Thay vì cố hiểu code hoặc soi từng dòng, người vận hành tập trung vào 3 việc:

1. **Dịch chuyển việc kiểm tra từ con người sang máy móc & chính agent.**
2. **Bắt agent tự chứng minh kết quả bằng thao tác thật như người dùng**, không tin báo cáo miệng hay câu "build xanh rồi".
3. **Dùng một agent độc lập khác chấm điểm** theo tiêu chí và thông số rõ ràng — tác giả viết code không bao giờ tự duyệt bài của mình.

### Kim tự tháp ngược (Từ đòn bẩy cao nhất đến thấp nhất)

```text
+-------------------------------------------------------------------+
|  1. CODEBASE      (Thiết kế API, kiến trúc tốt, refactor)         |  <-- Rộng nhất: lỗi không thể viết ra
+-------------------------------------------------------------------+
  |  2. STATIC ANALYSIS (Lints, TypeScript, compilers, tests, CI) |  <-- Công cụ có sẵn tự chặn trước khi chạy
  +---------------------------------------------------------------+
    |  3. VERIFICATION   (Chạy app thật như user, E2E, TLA+)      |  <-- Agent tự chứng minh + agent khác chấm
    +-----------------------------------------------------------+
      |  4. PROSE        (Rules, skills, AGENTS.md)             |  <-- Nhắc bằng chữ (dễ bị quên nhất)
      +-------------------------------------------------------+
        |  5. HUMAN REVIEW (Sếp duyệt bằng chứng & nghiệp vụ) |  <-- Nhọn nhất: KHÔNG đọc code, chỉ duyệt proof
        +-----------------------------------------------------+
```

| Tầng | Bản chất | Nguyên tắc áp dụng |
| :--- | :--- | :--- |
| **1. Codebase** | Kiến trúc & cấu trúc dữ liệu | Thiết kế module rành mạch để agent không thể gọi nhầm luồng. Sửa cấu trúc trước khi vá chắp. |
| **2. Static Analysis** | Công cụ kiểm có sẵn | **Ưu tiên dùng tối đa công cụ có sẵn** (`eslint`, `tsc`, `drizzle-kit`, CI/CD, unit test) thay vì bắt agent tự viết kiểm tra thủ công. |
| **3. Verification** | Xác minh thực chứng | Agent tự chạy app thật như user (`http://localhost:5173`), dựa vào **Feature Map** (`docs/features/README.md`) để đi đúng đường đến màn hình/chức năng, xuất bằng chứng (`test-results/evidence/`). Agent khác chấm điểm dựa trên tiêu chí định lượng. |
| **4. Prose** | Văn bản nhắc nhở | `AGENTS.md`, rules, skills. Chỉ là nơi tạm trú cho điều máy chưa kiểm được. |
| **5. Human Review** | Người vận hành (Sếp) | Đáy nhọn của kim tự tháp: **chỉ xem bằng chứng (ảnh, video, số liệu, bảng quyết định)** và chốt câu hỏi nghiệp vụ. |

### Quy tắc nâng tầng "1 lần nhắc — 2 lần chặn"

> *"Every weed you pull becomes a rule, so it can't grow back."*

- **Lần 1 (hoặc mới phát hiện):** Ghi vào `AGENTS.md` §3 để theo dõi (đây là danh sách đếm lỗi, không mặc định agent sẽ luôn nhớ).
- **Lần 2 (tái phạm cùng một kiểu lỗi):** Tuyệt đối không viết câu nhắc dài hơn hay to tiếng hơn. Đẩy nó lên tầng trên: tạo **kiến trúc chặn**, **rule TypeScript / ESLint**, **script kiểm**, hoặc **test tự động** (trong `AGENTS.md` §2 hoặc `scripts/check.mjs`), rồi xóa khỏi §3.

---

## 2. Công thức giao việc cho người không biết code

Khi giao việc cho agent, **không chỉ "làm bằng cách nào" (no How)** — không nhắc tên file, tên hàm, tên component nếu không cần thiết. Chỉ đưa đủ **4 mảnh thông tin**:

| Mảnh | Câu hỏi cần trả lời | Ví dụ đúng | Ví dụ sai (tránh) |
| :--- | :--- | :--- | :--- |
| **1. Goal** *(Mục tiêu)* | Muốn tạo gì hoặc lỗi gì đang xảy ra? | "Khi tạo đơn hàng mà bỏ trống SĐT khách thì hệ thống phải báo lỗi rõ bằng tiếng Việt và không lưu." | "Sửa file `OrderDrawer.tsx` thêm state check SĐT." |
| **2. Done when** *(Tiêu chí xong)* | Điều kiện Đạt / Trượt đo được là gì? | "`pnpm check` pass và test E2E kịch bản tạo đơn thiếu SĐT pass, đơn không xuất hiện trong danh sách." | "Làm cho form chặt chẽ và tốt hơn." |
| **3. See what** *(Bằng chứng)* | Agent phải đưa ra thứ gì để chứng minh? | "Thao tác như user trên trình duyệt, chụp ảnh thông báo lỗi + ảnh danh sách sau khi bấm Lưu và kèm log `control-v3`." | "Làm xong báo lại cho tôi." |
| **4. Constraints** *(Ràng buộc / Điều cấm)* | Điều gì bị cấm hoặc bắt buộc làm trước? | "Tái hiện lỗi trước khi sửa. Không đổi hành vi các nút khác. Thiếu quy tắc nghiệp vụ thì dừng lại hỏi Sếp." | *(Bỏ trống — agent dễ tự bịa luật hoặc sửa lan man)* |

### Hai thói quen vàng khi giao việc

1. **Giữ lại phỏng đoán của mình lúc đầu:** Nếu Sếp đoán *"chắc lỗi ở chỗ tính thuế"*, agent sẽ chỉ tìm quanh chỗ tính thuế. Hãy bắt nó đọc và tự giải thích vấn đề trước, rồi Sếp mới đưa gợi ý nếu cần.
2. **Yêu cầu Feature Map làm bản đồ đi đường:** Mọi tính năng khi xong phải có chỉ dẫn từ góc nhìn người dùng (bấm menu nào → tab nào → nút nào) trong `docs/features/README.md`, để lần sau chính agent (hoặc agent kiểm thử khác) tự biết đường đi tới màn hình đó mà không đoán mò.

---

## 3. Áp dụng vào repo `baobivanphat-v3` hiện tại

Tư duy của Lauren Tan đã được dựng sẵn thành hạ tầng trong repo này:

| Ý tưởng của Lauren Tan | Đã có ở đâu trong repo |
| :--- | :--- |
| Nâng lỗi lặp thành luật máy kiểm | `AGENTS.md` §2, `eslint.config.js`, `tsconfig.json`, `scripts/check.mjs` (`pnpm check`) |
| Công cụ dòng lệnh (CLI) cho agent tự lái app | `scripts/control-v3.mjs` (có `doctor`, `open`, `snapshot`, `console`, `network-log`) |
| Bản đồ chức năng theo góc nhìn user | `docs/features/README.md` (Feature Map kiểm tra chéo với `tests/e2e/`) |
| Skill tự kiểm tra app thật như user | `.agents/skills/verify-baobivanphat-v3/SKILL.md` |
| Nghiệm thu bằng bằng chứng, không tin lời nói | `AGENTS.md` §1 (**Done**): bắt buộc ảnh/ARIA trong `test-results/evidence/` |
| Chốt nguồn sự thật nghiệp vụ, không bịa | `AGENTS.md` §1 (**Read order**), `docs/decisions.tsv` |

---

## 4. Hướng dẫn dùng `pstack` cho Newbie không biết code

`pstack` là bộ kỹ năng (plugin) biến Antigravity thành một đội kỹ sư làm việc theo đúng mindset của Lauren Tan. **Sếp không cần nhớ hết 24 nguyên tắc hay tự xếp thứ tự skill** — chỉ cần biết đúng vài lệnh cửa chính dưới đây.

### Bước 0: Cài đặt & chọn model một lần (`/setup-pstack`)

Gõ `/setup-pstack` trong khung chat. Trả lời các câu hỏi về mức ngân sách token:

- Mặc định `pstack` dùng model mạnh (`pro`) cho **phán đoán / chấm điểm** và model nhanh (`flash`) cho **viết code**.
- Khi `/setup-pstack` hỏi tạo skill verify cho dự án, luôn chọn **Có** (repo này đã có sẵn `verify-baobivanphat-v3`).
- Chạy xong nên mở **chat mới** để cấu hình model có hiệu lực.

### Bước 1: Dùng `/poteto-mode` làm "cửa chính" cho mọi việc

Đừng tự liệt kê *"dùng `/how` rồi `/architect` rồi `/arena`..."* vì làm vậy sẽ phá thứ tự chuẩn. Hãy chọn `/poteto-mode` từ menu `/` ở đầu yêu cầu và đưa vào **4 mảnh (Goal + Done when + See what + Điều cấm)**. `/poteto-mode` tự chọn 1 trong 23 playbook phù hợp và tự gọi các skill cần thiết.

**Mẫu prompt sửa lỗi UI (copy & thay chữ):**

```text
/poteto-mode màn hình Xin giá bị mất dòng tổng tiền sau khi thêm sản phẩm thứ 2.
Tái hiện lỗi trước bằng /verify-baobivanphat-v3 trên trình duyệt như user thật, chưa được sửa code vội.
Xong khi lỗi không còn tái hiện và pnpm check pass.
Cho xem ảnh chụp trước và sau khi sửa kèm đường dẫn bằng chứng.
```

**Mẫu prompt làm màn hình / tính năng mới (cho xem bản mẫu trước khi chốt):**

```text
/poteto-mode thêm bộ lọc theo trạng thái ở màn hình Đơn hàng.
Làm 2 phương án giao diện mẫu (prototype) để tôi xem ảnh chọn trước khi chốt code chính thức.
Nếu thiếu quy tắc nghiệp vụ thì dừng lại hỏi Sếp, không tự bịa.
```

**Lưu ý nhỏ:** Khi đang ở trong một cuộc trò chuyện cũ mà chuyển sang việc khác hẳn, hãy mở đầu bằng `/poteto-mode new task. ...` để pstack chọn lại playbook mới thay vì làm nối vào việc cũ.

### Bước 2: Bắt agent hiểu đúng trước, kiểm chéo sau (không làm reviewer)

| Tình huống của Sếp | Lệnh cần gõ | Tác dụng thực tế |
| :--- | :--- | :--- |
| Sợ agent hiểu sai ý mình | `/in-your-own-words <yêu cầu>` | Agent phải diễn đạt lại mục tiêu và vấn đề bằng lời của nó trước khi đụng vào code. Sai ở đâu Sếp sửa ngay 1 câu, đỡ tốn tiền chạy sai. |
| Muốn viết prompt sắc hơn trước khi giao | `/sharpen <prompt nháp của Sếp>` | Agent góp ý xem một chuyên gia sẽ kiểm tra gì thêm và viết lại prompt cho Sếp (nó **không tự chạy task**). Sếp ưng thì copy gửi với `/poteto-mode`. |
| Muốn hiểu luồng này chạy sao / tại sao làm vậy | `/how ...`, `/why ...`, `/teach ...` | Giải thích cơ chế & lịch sử quyết định. Thêm câu *"giải thích như cho người không biết code"* để dễ đọc. |
| Agent trả lời toàn thuật ngữ kỹ thuật khó hiểu | `/bro` | Dịch nguyên tin nhắn vừa rồi sang tiếng người bình thường, ngắn gọn, không jargon. |
| Muốn nhiều hướng làm & có agent khác chấm điểm | `/arena <yêu cầu>` | Cho nhiều agent làm song song cùng 1 bài toán, một **agent chấm điểm (judge)** độc lập chấm theo rubric rồi ghép phần tốt nhất. |
| Muốn một đội "bới lỗi" kiểm tra chéo bài làm | `/interrogate hãy kiểm tra nhánh code này thật khắt khe, chỉ báo lỗi đã chạy chứng minh được` | Các model khác đóng vai phản biện đi phá nhánh code vừa làm; lỗi nào không chạy chứng minh được sẽ bị loại, tránh báo lỗi giả. |
| Muốn quét song song toàn bộ các màn hình | `/swarm kiểm tra từng mục trong docs/features/README.md, mỗi worker 1 màn hình, gom thành 1 báo cáo PASS/ISSUES/BLOCKED` | Chia nhỏ danh sách cho nhiều worker tự kiểm song song, Sếp chỉ đọc 1 bảng tổng hợp cuối. |
| Bí không biết chọn skill nào cho hợp | `/poteto-help <câu hỏi của Sếp>` | Chỉ trả lời và đưa prompt mẫu để Sếp copy gửi, **không tự chạy tốn token**. |

### Bước 3: Biến lỗi lặp thành luật chặn & bảo trì bản đồ

- **Khi thấy Sếp phải nhắc agent lần thứ 2 cùng một lỗi:**
  Gõ `/correct <mô tả lỗi agent hay lặp>`. Skill này sẽ tự tìm trong lịch sử commit/review và đóng gói lỗi đó thành luật chặn ở tầng cao nhất có thể (Kiến trúc → TypeScript/Lint/CI → Test → `AGENTS.md`).
- **Giữ Feature Map luôn khớp với app thật:**
  Định kỳ (hoặc sau khi thêm nhiều màn hình mới), chạy `/maintain-verification-skill` để các agent rà lại source code và tự lái thử toàn bộ các mục trong bản đồ chức năng, phát hiện ngay chỗ nào bản đồ bị cũ hoặc tính năng bị gãy.

### Bước 4: Giao việc chạy dài / qua đêm (chỉ dùng khi bộ kiểm đã đáng tin)

Chỉ dùng khi Sếp đã chạy thử bằng tay hoặc chứng kiến agent tự kiểm trơn tru qua `verify-baobivanphat-v3` và `pnpm check`. Kết hợp `/poteto-mode` với lệnh `/goal` của Antigravity:

```text
/poteto-mode làm tiếp các mục còn lại của luồng X.
Done when: pnpm check pass và toàn bộ spec E2E liên quan pass, có ảnh bằng chứng lưu trong test-results/evidence/.
Ghi lại mọi quyết định quan trọng (decision log). Nếu kẹt thật sự không qua được thì dừng lại và giải thích lý do.
/goal until done
```

Sáng hôm sau quay lại, **đừng đọc code**:

- Gõ `/show-me-your-work tóm tắt những gì đã làm đêm qua` (có reviewer độc lập đọc lại nhật ký quyết định và chỉ ra mục cần Sếp chú ý).
- Hoặc gõ `/ketchup` để xem nhanh những gì đã thay đổi, ảnh bằng chứng, và danh sách việc đang chờ Sếp bấm duyệt.

---

## 5. 6 cái bẫy Newbie hay mắc (Pitfalls)

1. **Tự liệt kê tên skill theo thứ tự:** *"Dùng `/how` rồi `/architect` rồi `/interrogate`"* → làm rối playbook chuẩn. Cứ nói **Goal + Done when + See what + Điều cấm** qua `/poteto-mode`.
2. **Đặt tiêu chí xong mơ hồ hoặc đặt theo thời gian:** *"Làm cho đẹp hơn"*, *"Chạy trong 3 tiếng"* → agent chỉ chạy cho hết giờ chứ không kiểm được đúng/sai. Phải là điều kiện Đạt/Trượt rõ ràng.
3. **Nói ra phỏng đoán của mình quá sớm:** Bắt agent dùng `/in-your-own-words` giải thích lại trước, tránh dẫn agent đi tìm sai chỗ.
4. **Duyệt xong dựa vào lời hứa "đã sửa xong, build pass":** Build pass chỉ nghĩa là không lỗi cú pháp. Luôn đòi **ảnh chụp, video hoặc log chạy thật như user**.
5. **Nhắc lại cùng một lỗi bằng lời quá 2 lần:** Thay vì nhắc lại trong chat, dùng `/correct` để khóa thành check tự động.
6. **Bật chạy tự động qua đêm khi chưa có bộ kiểm đáng tin:** Vòng lặp không tự kiểm được chỉ tạo ra lỗi nhanh hơn mà thôi. Hãy hoàn thiện Feature Map + skill verify trước.
