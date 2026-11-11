# Làm việc với agent — lời khuyên, không phải luật

*Working with agents — advice, not policy*

Nguồn: Lauren Tan ([@poteto](https://x.com/poteto)). **Không dòng nào trong file này được thi hành.**
Không agent nào bị ràng buộc bởi nó, và không check nào fail khi nó bị bỏ qua. File tồn tại để người
vận hành học lý do đằng sau các luật, và để một chia sẻ không bao giờ bị nhầm thành một luật.

Một chia sẻ chỉ thành luật khi nó vào `AGENTS.md` §2 cạnh một check biết fail. Trước đó, nó ở đây.

> **Ngoại lệ ngôn ngữ (có chủ đích).** `AGENTS.md` §1 buộc tài liệu viết tiếng Anh. File này là ghi
> chú học của người vận hành, không phải tài liệu cho agent — nên nó giữ **nguyên văn tiếng Anh** của
> tác giả, kèm **lời giải tiếng Việt**, để không mất chữ gốc mà vẫn đọc hiểu được.

Nguồn gốc:

- Pt. 1, "Verification is all you need" — <https://x.com/poteto/article/2094457600259842065>
- Pt. 2, "The art of supervising someone smarter than you" — <https://x.com/poteto/article/2097732320606507506>

Đọc bài, đừng đọc post. Post là kết luận đã nén; bài là chuỗi lý do; skill trong repo là quy trình
chạy được.

## 1. Cách cắt: luật hay lời khuyên

| Thử / Test | Luật / Policy | Lời khuyên / Advice |
| :--- | :--- | :--- |
| Máy có fail khi bỏ qua? / Does a machine fail? | có / yes | không / no |
| Chỗ ở / Where | `AGENTS.md` §2 (có check) hoặc §3 (đếm, không tin) | file này / this file |
| Ai bị ràng buộc / Who is bound | mọi agent, mọi lượt | không ai / nobody |

## 2. Đã là luật của repo này

Đừng học lại ở đây — đọc chỗ nó sống.

| Chia sẻ (nguyên văn) | Nghĩa | Ở đâu |
| :--- | :--- | :--- |
| *"every weed you pull becomes a rule, so it can't grow back"* | mỗi lỗi lặp lại mua một cái check, không mua một câu nhắc | `AGENTS.md` §2 |
| *"if an agent can't verify its own work, nothing else matters"* | bằng chứng, không phải báo cáo | `AGENTS.md` §1 **Done** |
| *"we prefer to give agents tools rather than just markdown"* | CLI là hợp đồng, markdown chỉ là mô tả | `scripts/control-v3.mjs` |
| *"an easily searchable map of all the features … how to get to it from a user's perspective"* | map trước khi lái app | `docs/features/README.md` |
| *"your codebase is the ultimate form of memory"* | tài liệu là bản duy nhất, không fork | `AGENTS.md` §1 **Read order** |

## 3. Chín lời khuyên — học, rồi tự chọn có theo hay không

### 1. Specify intent, not implementation — đặc tả ý, đừng đặc tả cách

> "most harnesses that have plan modes tend to over-specify implementation details and under-specify
> everything else."

**Nghĩa:** prompt nên nói *muốn gì* và *xong thì thấy gì*; đừng nói *làm bằng component nào, hook nào,
file nào*.

**Áp vào đây:** một prompt frontend nêu màn hình, đường đi của người dùng, và bằng chứng; không nêu
tên component.

### 2. Write the README first — viết README trước, khi có người khác dùng

> "start with crafting your readme first … describing the APIs to a hypothetical user, and work
> backwards to the implementation and architecture."

**Nghĩa:** viết call site trước, viết thân hàm sau.

**Áp vào đây:** cho một module dùng chung, viết chỗ gọi trước khi viết implementation.

### 3. Don't overcook an abstract plan — đừng nấu kế hoạch trừu tượng

> "Don't overcook your plans when they're still abstract: let the agent answer open questions on its
> own through prototyping and verifying its own work."

**Nghĩa:** một prototype vứt đi trả lời trong vài phút câu mà một plan dài chỉ làm *trông như* đã
trả lời.

**Áp vào đây:** câu hỏi mở → dựng 2–3 biến thể, chụp ảnh, chọn. Không viết thêm trang kế hoạch.

### 4. Keep the procedure short, load reference on demand — quy trình ngắn, tra cứu thì tải sau

> "Playbooks aren't skills, but reference files … conditionally loaded (for token efficiency)."

**Nghĩa:** thân skill giữ *thứ tự thao tác*; bảng tra cứu nằm một link đi.

**Áp vào đây:** vừa làm — `SKILL.md` còn quy trình, bảng helpers sang `references/`.

### 5. Treat the verification skill as infrastructure — coi verification là hạ tầng

> "I think of it more like critical infrastructure rather than 'just' a skill."

**Nghĩa:** nó cần người bảo trì, một lượt chạy hằng ngày, và một test — như cô ấy chạy
`/maintain-verification-skill` trong vòng của mình.

**Áp vào đây:** `pnpm check` là lượt hằng ngày; feature map chưa có lượt nào như vậy.

### 6. Give tools, not paragraphs — cho công cụ, không cho đoạn văn

> "we prefer to give agents tools rather than just markdown."

**Nghĩa:** chuẩn của cô ấy cho một CLI cho agent: API ghép được (triết lý deep modules của
Ousterhout), `--dry-run` cho mọi lệnh có thể phá, subcommand để mở dần chức năng, thông báo lỗi nói
*phải làm gì thay vào đó*, `--help` đầy đủ, output đọc được bằng máy (JSON).

**Áp vào đây:** `control-v3.mjs` mới có doctor/open/snapshot; chưa có `--help`, chưa có exit code
phân biệt.

### 7. Volume is a vanity metric until quality holds — số lượng chỉ có nghĩa khi chất lượng giữ

> "Before agents, no one cared, and rightfully so … It was simply a vanity metric. But I've discovered
> … volume does matter, especially when you are able to maintain or even increase the level of quality."

**Nghĩa:** đếm PR chỉ là tín hiệu khi nó đi kèm một cái cổng.

**Áp vào đây:** đừng so số flow đã ship; so số flow có spec chạy được.

### 8. Ask the agent to explain it in its own words — bắt agent nói lại bằng lời nó

> "Instead of telling the agent exactly what I want, I try to draw it out of the agent instead - in its
> own words."

**Nghĩa:** cô ấy dùng indirect prompt, `/teach`, `/how`, `/why` để chính agent phát biểu lại cơ chế.

**Áp vào đây:** trước khi duyệt một design, hỏi "giải thích lại bằng lời của mày". Không nói lại được
= chưa hiểu = chưa duyệt.

### 9. Choose a stack you can debug — chọn stack mà mình gỡ lỗi được

> "I would unironically suggest building your own rich debugging tools, or even choosing a different
> tech stack, in order to have unfair advantages."

**Nghĩa:** verification rẻ khi app lái được từ một dòng lệnh; đắt khi không.

**Áp vào đây:** Cloudflare Workers + `wrangler` + `control-v3.mjs` là đúng hướng; cái còn thiếu là
`--help` và log có cấu trúc.
