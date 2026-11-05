# Kiểm tra định kỳ Dune, 2026-11-05

Hai câu hỏi của lần kiểm này. Repo đã theo kiến trúc Dune của Lauren Tan chưa. Repo đã áp chuẩn thiết kế module và feature chưa.

Số đo trong file này là ảnh chụp trước phiên dọn luật cùng ngày. Trạng thái sau khi cài linter và dọn luật nằm ở [rule-cleanup](2026-11-05-rule-cleanup.md).

Kết luận ngắn. Nền đúng, cổng xanh, nhưng niềm tin đang đặt sai chỗ. `src/modules/AGENTS.md` khai mọi luật đều bị máy kiểm. Thực tế 7 luật chỉ nằm trên giấy, và cây mã đã có sẵn hai mẫu xấu mà agent sau sẽ copy: một `useEffect` sống trong `Drawer.tsx`, và một màn hình 1.134 dòng trong danh sách miễn trừ.

## 1. Bằng chứng đã chạy

Đo trên commit `3759ced`, cây làm việc có 5 thay đổi chưa commit (`AGENTS.md`, `scripts/check.mjs`, `CatalogPage.tsx`, `decisions.tsv`, và bộ `check-lines` mới).

| Lệnh | Kết quả |
| :--- | :--- |
| `pnpm check` | 14/14 bước pass, exit 0 |
| `pnpm exec vitest run` | 137 test pass, 12 file |
| `node scripts/check-boundaries.mjs` | 70 file, 3 module, 3 cạnh khai báo, 0 vi phạm |
| `node scripts/check-lines.mjs` | 56 file, allowlist 6/6 |
| Quy mô | 8.812 dòng TypeScript trong `src`, 30 route đã mount |

Chưa chạy `pnpm test:e2e` trong lần này. Bộ 10 spec có sẵn nhưng cần dev server đang chạy.

Nguồn đối chiếu:

- [Lauren Tan: Dune, trust, and agent skills](https://ratstack.sh/lore/poteto-lauren-tan-2500-prs-dune)
- [Agent-friendly architecture: the architecture contract](https://raw.githubusercontent.com/EPISTEX0/poteto-kit/main/docs/07-agent-first-architecture.md)
- [Guardrail layers: hard beats soft](https://raw.githubusercontent.com/EPISTEX0/poteto-kit/main/docs/06-guardrail-layers.md)
- [She shipped 2,000 PRs a month without reading the code](https://talkingtech.io/she-shipped-2-000-prs-a-month-without-reading-the-code/)

## 2. Sổ điểm theo 9 nguyên tắc Dune

| # | Nguyên tắc | Trạng thái | Bằng chứng |
| :--- | :--- | :--- | :--- |
| 1 | Đường ngắn nhất là đường đúng. Thêm feature thì thêm file, không sửa gốc chung | Chưa | Thêm một route phải sửa `api/index.ts` và `app/main.tsx` |
| 2 | Feature nằm gọn một thư mục | Một phần | 3 module đúng hình, nhưng màn `inventory` nằm trong `access` |
| 3 | Ranh giới là cấu trúc kiểm được, không phải tài liệu | Đạt | Deep import và `depends` do `check-boundaries` chặn, 0 vi phạm |
| 4 | Mọi luật phải làm cổng đỏ | Chưa | 7 luật không có check nào |
| 5 | Ngoại lệ phải hẹp, rõ, có người chịu | Một phần | 6 dòng allowlist, chủ là `agent`, che luôn kiểm hàm |
| 6 | Một giá trị bền vững chỉ một người ghi | Một phần | Code đúng, nhưng S4 không được máy kiểm |
| 7 | Codebase là bộ nhớ của agent, không được có mẫu xấu để copy | Chưa | Màn 1.134 dòng, 5 tab, được miễn trừ |
| 8 | Cái chặn phải có test chứng minh nó chặn | Chưa | Không có fixture cho script nào |
| 9 | Vòng xác minh thay cho đọc code | Đạt | 137 unit test, 10 spec trình duyệt, `pnpm verify` gọi HTTP thật |

Điểm: 2/9 đạt, 3/9 một phần, 4/9 chưa.

## 3. Vi phạm và cách sửa

### F1. `useEffect` vẫn sống, cổng vẫn xanh

Bằng chứng. `src/modules/catalog/views/Drawer.tsx` dòng 1 và 14 đăng ký listener `keydown` bằng `useEffect`. `docs/BACKLOG.md` mục B8 đã ghi lỗi này nhưng chỉ đúng một nửa: B8 trỏ `CatalogPage.tsx`, chỗ đăng ký thật nằm ở `Drawer.tsx`.

Vi phạm. F1, và E1 vì cổng không đỏ.

Cách sửa. Bỏ nhu cầu thay vì dời chỗ. Phần tử `<dialog>` của trình duyệt tự đóng khi bấm Escape, nên đổi drawer sang `<dialog>` + `showModal()` là xóa được cả listener lẫn state phụ. Nếu muốn giữ nguyên giao diện, gắn `onKeyDown` lên panel đang focus với `tabIndex={-1}`. Sau đó thêm check cấm `useEffect` và một fixture chứng minh check đỏ.

Nguyên tắc. Lauren gọi đây là "ban một hook và biến nó thành cổng lint hoặc compiler". Cùng với nó là anti-pattern "luật có, nhưng CI vẫn xanh khi luật bị vi phạm".

### F2. E1 nói mọi luật đều được máy kiểm, thực tế 7 luật không có check

| Luật | Nội dung | Check hiện có |
| :--- | :--- | :--- |
| S4 | Chỉ `service/` ghi bảng của module | Không |
| S6 | Một luật một nhà | Không |
| S7 | Một hành động một đường | Không |
| S9 | Ngoại lệ phải có dòng trong `decisions.tsv` | Không |
| F2 | Cấm comment kể chuyện | Không, repo không có linter |
| F5 | Cấm `@ts-ignore`, `eslint-disable` | Không |
| F6 | Không ghi trùng giá trị dẫn xuất | Không |

Hệ quả thấy được. `package.json` không có eslint, oxlint hay biome. `check-boundaries.mjs` chỉ kiểm S1, S2, S3, S5 và F4. `check-lines` là bộ duy nhất mới thêm, và nó đang bị vô hiệu bởi allowlist.

Cách sửa. Mỗi luật một dòng trong bảng "luật, lệnh, exit code". Luật nào chưa kiểm được thì ghi lý do vào `decisions.tsv`, đừng để câu "mọi luật đều được kiểm" trong `AGENTS.md`.

### F3. Danh sách miễn trừ đang che vi phạm và không có chủ

Bằng chứng. `scripts/line-budget.allow.tsv` có 6 dòng, cột owner ghi `agent`, cả 6 hết hạn cùng ngày 2026-11-19. `scripts/check-lines.mjs` dòng 184 đến 187 bỏ qua toàn bộ phần kiểm hàm khi file có trong allowlist. Vì vậy `catalogAction` dài 102 dòng vượt trần 80 vẫn xanh, và component `CatalogPage` khoảng 719 dòng vượt trần 200 vẫn xanh.

Cách sửa. Allowlist theo cặp file và trần, không theo cả file. Chủ phải là người. Trần hàm 80 dòng áp cho mọi file, kể cả file đang được miễn trần kích thước. Budget chỉ giảm, mỗi tuần một dòng.

Nguyên tắc. Ngoại lệ phải hẹp, rõ, và được review như một thay đổi kiến trúc. Một dòng `agent` nghĩa là không ai chịu.

### F4. Hai file gánh cả màn hình

| File | Dòng | Trần |
| :--- | :--- | :--- |
| `src/modules/catalog/views/CatalogPage.tsx` | 1.134 | 300 file, 200 component |
| `src/modules/catalog/views/ProductDrawers.tsx` | 582 | 300 |
| `src/modules/catalog/service/products.ts` | 458 | 300 |
| `src/modules/catalog/views/PartnerDrawers.tsx` | 396 | 300 |
| `src/modules/catalog/model/product.ts` | 392 | 300 |

`CatalogPage` giữ 5 tab, 4 state drawer, bộ lọc, phân trang, và quyền của từng tab. Đây là mẫu gần nhất để agent copy khi làm màn `sales`, `purchase`, `production`. C5 đã nói rõ phải tách theo trục domain. Trục đó có sẵn: mỗi tab là một màn.

Cách sửa. Mỗi tab thành một thư mục `views/<tab>/` gồm `Page.tsx`, `Table.tsx`, `Drawers.tsx`. `CatalogPage.tsx` giữ tab state và phần khung. Xóa dòng allowlist khi file xuống dưới trần, không nâng budget.

### F5. Thêm feature vẫn phải sửa file gốc chung

Bằng chứng. `api/index.ts` khai 30 route bằng tay. `app/main.tsx` khai 3 route bằng tay. `manifest.routes` là bản sao của danh sách đó. Không script nào đọc `manifest.routes`, nên hôm nay 30/30 khớp là nhờ người, không nhờ máy. Field `roles` trong manifest cũng không ai đọc.

Hệ quả. Đây là hai nhà cho một sự thật, vi phạm S6 và S7. Tệ hơn, nó dạy agent rằng khai route trong manifest là đủ, trong khi route thật nằm ở `api/index.ts`.

Cách sửa. Mỗi module thêm file dành riêng `routes.ts` xuất mảng `{ method, path, handler }`. `api/index.ts` dựng bảng bằng `import.meta.glob` trên `src/modules/*/routes.ts`, không liệt kê tay. `app/main.tsx` làm cùng cách với `entry.tsx`. Xóa `manifest.routes` sau khi bảng chạy, hoặc sinh nó từ `routes.ts` bằng một script `--check`. Manifest phải giữ dạng dữ liệu thuần vì `check-boundaries` import trực tiếp nó.

### F6. Feature đặt sai module

Bằng chứng. `src/modules/access/views/InventoryPage.tsx` là màn `inventory`, 66 dòng, gọi `/api/access/check-action`. Route `/inventory` do `access/public.ts` xuất. Bảng module trong `AGENTS.md` giao màn này cho module `inventory`, nhưng module đó chưa tồn tại. Không có dòng nào trong `decisions.tsv` cho ngoại lệ này, nên vi phạm S1 và S9.

Tab `employee` nằm trong `CATALOG_TABS` dòng 411 của màn catalog, và render `EmployeePanel` của module `access`. Bản thân file đúng chỗ, nhưng màn catalog đang sở hữu feature của module khác mà không có quyết định nào ghi lại.

Cách sửa. Chọn một trong hai. Nếu `InventoryPage` chỉ là bản demo của `check-action` thì xóa nó, xóa route, và ghi một dòng decision. Nếu nó là màn thật thì dựng module `inventory` trước, có `manifest.ts` và doc, rồi chuyển file. Với tab `employee`, chốt chủ sở hữu: hoặc `access` mở route `/employees` riêng, hoặc ghi decision rằng màn danh mục là màn master dùng chung.

### F7. Không có test cho chính các check

Bằng chứng. Không có fixture nào chứng minh `check-boundaries`, `check-lines`, `check-matrix` đỏ khi bị vi phạm. Riêng lychee từng được kiểm bằng một lần thử tay, ghi trong `decisions.tsv`.

Cách sửa. Thư mục `scripts/fixtures/` chứa cây mã cố tình sai. Một test vitest chạy script trên cây đó và đòi exit 1, kèm câu thông báo đúng. Mỗi luật mới một fixture.

### F8. View tự suy quyền bằng role literal

Bằng chứng. `CatalogPage.tsx` dòng 450 và 451 tính `canEditPrintTool` bằng `role === "director" || role === "workshop_manager" || role === "accountant"`, lặp lại `SCREEN_ACCESS.catalog` trong `access/model/roles.ts`. Quyền của màn đã có trong `me.screens`, và ma trận đã có trong `me.actions`.

Cách sửa. Đọc từ dữ liệu máy chủ trả về, hoặc thêm một dòng ma trận cho hành động sửa trục in. Bỏ role literal khỏi view.

## 4. Thứ tự sửa

Ba đợt, theo đúng thang sửa của Lauren: loại bỏ khả năng sai trước, rồi mới viết luật, cuối cùng mới dọn mẫu xấu.

| Đợt | Việc | Xong khi |
| :--- | :--- | :--- |
| 1 | F1, F3, F7 | `useEffect` biến mất, check cấm nó đỏ trên fixture, allowlist không còn che hàm, owner là người |
| 2 | F5, F6, F2 | Thêm route chỉ thêm file, parity manifest và bảng mount do máy kiểm, 7 luật có bảng luật và check |
| 3 | F4, F8 | Không file nào trên 300 dòng, allowlist về 0, view không còn role literal |

Vì sao thứ tự này. Đợt 1 rẻ và chặn được lỗi đang lặp. Đợt 2 đổi cấu trúc nên cần đợt 1 làm lưới an toàn. Đợt 3 là refactor lớn nhất, làm sau cùng khi cổng đã đủ chắc.

## 5. Bộ prompt giao agent

Cách dùng. Mỗi prompt là một PR riêng, dán nguyên văn cho một agent không có ngữ cảnh. Đừng gộp. Prompt viết bằng tiếng Anh vì agent làm việc với mã và tên file tiếng Anh.

Bốn câu Sếp dùng để kiểm tra câu trả lời của agent, theo cách Lauren đặt vấn đề:

1. Đường ngắn nhất để làm việc này có phải đường đúng không.
2. Mẫu xấu này còn ở đâu nữa và agent sau sẽ copy chỗ nào.
3. Cái gì đỏ khi luật bị vi phạm, và thông báo có chỉ ra đường đúng không.
4. Có test nào chứng minh cái đỏ đó thật sự chạy không.

### P1. Bịt đường tắt của `useEffect`

```text
You are a contributor with no memory of this repo. Remove a class of mistake, not one instance.

Evidence: `src/modules/catalog/views/Drawer.tsx` lines 1 and 14 open a keydown listener with `useEffect`. `src/modules/AGENTS.md` F1 bans it and `scripts/check-boundaries.mjs` does not check F1, so the gate is green. `docs/BACKLOG.md` B8 records the same problem.

Order of work:
1. Eliminate the need. Native `<dialog>` closes on Escape without a listener. If the visual baseline forbids that, attach `onKeyDown` to the focused panel with `tabIndex={-1}`.
2. Make it mechanical. Add a check that fails on any `useEffect` import or call under `src/modules`, and whose message names the supported alternative: a route loader, an event handler, or the native dialog.
3. Prove the check fires. Add a fixture that contains `useEffect` and a test that runs the check against the fixture and expects exit 1.

Constraints: no eslint-disable, no ts-ignore, no relaxed or deleted tests, no new dependency without a decision row. Report the exact commands, their exit codes, and the fixture that fails.
```

### P2. Biến 7 luật mềm thành cổng đỏ

```text
You own the gate, not the prose. `src/modules/AGENTS.md` section 3 claims every rule is enforced mechanically. Seven are not.

Inventory every rule in sections 3 and 6 and record, for each, the command that fails today when the rule is broken. Then implement the missing checks in this order: F5 (type suppressions), F2 (narrative comments, allow only comments that cite a business doc section), S4 (only `service/` may import its own `schema.ts`), S9 (every allowlist row has a `decisions.tsv` row, an owner that is a person, and an expiry under 30 days).

Leave S6 and S7 as prose until `money` and `inventory` exist, and say so in a decision row instead of claiming enforcement.

Every check must print `file:line rule message` and name the supported path. One fixture per check. Stop when `pnpm check` fails on each fixture and passes on the repo.
```

### P3. Xóa file gốc chung khi thêm feature

```text
Adding a route currently edits `api/index.ts` by hand and adding a screen edits `app/main.tsx`. `manifest.routes` is a copy that no script reads, so the 30 mounted routes match by luck. This is the opposite of the shortest-path-is-the-right-path rule.

Goal: adding a module adds files only.

1. Each module gets a reserved `routes.ts` exporting `{ method, path, handler }[]`. `api/index.ts` builds its table from `import.meta.glob("./modules/*/routes.ts")` and mounts it in a loop.
2. Each module gets a reserved `entry.tsx` for browser routes. `app/main.tsx` composes them the same way.
3. Delete `manifest.routes` and `manifest.roles`, or generate `manifest.routes` from `routes.ts` in a `--check` script. Manifest stays data-only because `check-boundaries` imports it at build time.
4. Add a check that fails when a module directory has no `routes.ts`, and a fixture proving it.

Prove: create a throwaway module with one route and one screen, and show the diff touches no shared root file. Then delete the throwaway module.
```

### P4. Tách màn hình theo trục domain

```text
`src/modules/catalog/views/CatalogPage.tsx` is 1,134 lines: five tabs, four drawer states, filtering, pagination, and per-tab permission. It sits in the line-budget allowlist, so the gate cannot see it. It is also the pattern the next screen will copy.

Split on the axis the domain already has: one directory per tab, `views/<tab>/Page.tsx`, `Table.tsx`, `Drawers.tsx`. `CatalogPage.tsx` keeps tab state, the loader switch, and the shell. Move each drawer state into its tab.

Do not raise the allowlist budget. Delete a row as soon as its file drops under the limit.

Prove: no file over 300 lines, no component over 200, `node scripts/check-lines.mjs` green with fewer rows than today, and the four create browser specs still pass.
```

### P5. Đưa feature về đúng module

```text
`src/modules/access/views/InventoryPage.tsx` is an inventory screen living in the access module, exported through `access/public.ts`, mounted at `/inventory`. The module table in `src/modules/AGENTS.md` gives that screen to `inventory`, which does not exist. No decision row covers the exception.

Decide with evidence, not preference: is the file a demo of `check-action`, or the real inventory screen?

- If demo: delete the file, the route, and the export, and record one decision row.
- If real: create `src/modules/inventory/` with `manifest.ts` and a doc path first, then move the file and update `app/main.tsx`.

Then settle the employee tab: `CATALOG_TABS` in `CatalogPage.tsx` renders `EmployeePanel` from `access`. Either `access` owns `/employees`, or a decision row states that the master screen hosts it.

Record the choice in `docs/decisions.tsv` before the code moves. Prove with `pnpm check` and a route list showing the old path gone.
```

### P6. Đo lại bằng một agent mới

```text
You are a fresh agent with no memory. Implement this small task exactly as the repo tells you: add a read-only "supplier kind" filter to the print tool list.

Do not ask me questions. Follow the nearest existing pattern. At the end, report:
1. every file you edited that is not new;
2. every place you had to guess;
3. every rule you read that had no check to stop you;
4. the command you ran that proved the change works.

This run is a measurement of the repo, not of you. A good result edits only new files inside one module directory.
```

## 6. Cách kiểm lại sau mỗi đợt

- `pnpm check` phải còn 14/14, và số bước tăng khi thêm check.
- `node scripts/check-lines.mjs` phải báo allowlist ít hơn 6 dòng.
- `git diff --stat` của một PR thêm feature mới không được chạm `api/index.ts` hay `app/main.tsx`.
- Mỗi luật mới phải kèm một fixture đỏ, chạy bằng một lệnh có exit code khác 0.

## 7. Giới hạn của lần kiểm này

Chưa chạy bộ Playwright vì cần dev server. Chưa kiểm F6 trên dữ liệu thật vì `inventory` và `money` chưa tồn tại, nên chưa có chỗ để hai người cùng ghi một giá trị. Chưa đo thời gian `pnpm check` sau khi thêm check mới, nên chưa biết chi phí của đợt 2.
