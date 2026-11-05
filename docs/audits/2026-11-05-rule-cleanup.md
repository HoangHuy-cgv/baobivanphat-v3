# Dọn luật và công cụ, 2026-11-05

Phiên này cài công cụ còn thiếu, rà soát chỗ trùng và chỗ xung đột giữa các file luật, dọn những chỗ rõ ràng, và ghi lại các quyết định. Chưa sửa finding nào trong báo cáo Dune, trừ một warning có chủ.

## 1. Số đo cuối phiên

| Hạng mục | Số |
| :--- | :--- |
| `pnpm check` | 16/16 bước pass, exit 0 |
| Unit test | 140 pass, 13 file |
| `pnpm lint` | 0 error, 2 warning (cả hai ở `Drawer.tsx`, B8) |
| Allowlist kích thước | 5 dòng, budget 5 |
| Module | 3, 71 file |
| Dòng quyết định | 217 |

## 2. Công cụ đã cài

**ESLint 10.14.0 làm linter, chạy trong `pnpm check`.** Bộ phân tích TypeScript chính thức từ chối TypeScript 7.0, nên parser là `@babel/eslint-parser` với preset TypeScript và React; kiểm kiểu vẫn do `tsc` lo. Oxlint đã thử và gỡ: nó không có `no-restricted-syntax`, nên không cấm được `useEffect` theo lời gọi.

| Vai trò | Công cụ | Bằng chứng |
| :--- | :--- | :--- |
| API bị cấm | `no-restricted-syntax` cho `useEffect`, `no-restricted-properties` cho `process.env` | `scripts/lint-rules.test.mjs` |
| Chính sách comment | rule nội bộ `house/no-comments`, cho phép cả khối comment khi một dòng trích `*.md §N` | cùng file test |
| Quy ước chung | `rules-of-hooks`, `eqeqeq`, `prefer-const`, `no-debugger`, `no-warning-comments` | `eslint.config.js` |

Một ngoại lệ có chủ: `src/modules/catalog/views/Drawer.tsx` để `useEffect` ở mức warning, vì B8 giữ quyết định về hình dạng sửa. Mọi file khác là error. Dòng quyết định `v3-lint-useeffect-warn-until-b8-2026-11-05` ghi việc xóa ngoại lệ khi B8 xong.

**Bản đồ mã `docs/MAP.md`.** `node scripts/gen-map.mjs` đọc manifest và cây nguồn, in ra module, API công khai, route, bảng và kích thước từng file. `pnpm map` ghi lại, `pnpm check` đỏ khi file lệch. Đây là câu trả lời cho việc agent mở session mới phải `rg` lại từ đầu: một file để đọc trước, không gửi source đi đâu.

Đã gỡ `oxlint` và `@typescript-eslint/parser` khỏi devDependencies vì không dùng.

## 3. Đã dọn trong phiên

- Xóa 6 comment kể chuyện: 4 nhãn JSX trong `CatalogPage.tsx`, một dòng gốc gác icon trong `icons.tsx`, hai dòng giải thích ở `platform/public.ts`. Lý do của `platform/public.ts` chuyển thành dòng quyết định `v3-user-table-platform-public-2026-11-05`, đúng S9.
- Xóa hai dòng quyết định đã chết: `v3-price-list-exv-2026-11-01` và `v3-dual-role-party-deferred-2026-11-03`. Cả hai bị dòng sau phủ định hoàn toàn.
- S9 thêm một câu: dòng thay thế hoàn toàn thì xóa dòng cũ trong cùng thay đổi; thay thế một phần thì nói rõ phần nào.
- `AGENTS.md` gốc: bốn luật trùng với `src/modules/AGENTS.md` nay là nguyên tắc cộng đường dẫn xuống, không chép lại toàn văn.
- Tier 2 viết lại: builder chạy `pnpm check` và `pnpm test:e2e`, verifier là người đọc diff và bằng chứng, không chạy lại. Bản cũ đòi sandbox riêng mà repo không có.
- Trần file 300 lên 400 theo lựa chọn của Sếp; trần component 200 và hàm 80 giữ nguyên. Allowlist từ 6 xuống 5 dòng, owner từ `agent` thành `operator`, budget 6 xuống 5.
- `docs/designs/catalog-layout-v3.md` rút còn bảng cột từng tab và ba khác biệt so với baseline; bỏ bản sao policy UI và kế hoạch đã làm xong. Sửa luôn con số 13/13 đã lỗi thời.
- README cập nhật trạng thái: ba module đã lên.
- Tám dòng quyết định mới cho phiên này.

## 4. Bảng trùng lặp và xung đột

| # | Chỗ vướng | Loại | Xử lý |
| :--- | :--- | :--- | :--- |
| 1 | `AGENTS.md` §5 và `src/modules/AGENTS.md` F2, F5 | Trùng văn bản, đã lệch chữ | Gốc giữ nguyên tắc, trỏ xuống F2 và F5 |
| 2 | `AGENTS.md` §4.3 và E2 | Trùng cùng một luật | Gốc giữ, E2 giữ bản chi tiết |
| 3 | UI baseline ở `src/modules/AGENTS.md` §5, `docs/designs/catalog-layout-v3.md` §2, và dòng quyết định `v3-catalog-ui-baseline` | Ba nhà cho một luật | Design doc bỏ bản sao, policy ở modules, quyết định là lịch sử |
| 4 | Design doc ghi 13/13 và các bước đã xong | Lỗi thời | Rút gọn, bỏ kế hoạch |
| 5 | README ghi chỉ `platform` và `access` | Lỗi thời | Đã sửa |
| 6 | `manifest.routes` và `api/index.ts` | Hai nhà, không máy kiểm | Chưa xử lý, là F5 của báo cáo trước |
| 7 | 17 câu "supersedes" trong decisions, 12 đích đã bị xóa | Lịch sử rối | Xóa hai dòng chết, thêm luật S9 |
| 8 | Allowlist kích thước có owner và hạn, allowlist glossary chỉ có lý do | Hai định dạng | Để phiên sau, chưa gây lỗi |
| 9 | `platform/public.ts` xuất bảng `user` mà không có dòng quyết định | Thiếu S9 | Đã thêm dòng |
| 10 | `access/public.ts` xuất 41 tên, gồm cả màn hình và nhãn | S8 grab-bag | Đề xuất thu hẹp ở phiên sau |

## 5. Chỗ em làm khác lựa chọn của Sếp

**Nhật ký quyết định.** Sếp chọn thêm cột `supersedes`. Khi đo lại thì 12 trong 17 đích đã bị xóa từ trước, chỉ còn 5 đích tồn tại và 4 trong số đó bị thay thế một phần. Một cột nhị phân sẽ đánh dấu được một dòng, phần kia vẫn phải đọc văn xuôi. Vì vậy em xóa hai dòng chết và thêm luật xóa dòng vào S9, thay vì thêm cột. Nếu Sếp vẫn muốn cột, em làm ở phiên sau với đủ 5 liên kết.

**Mã trên màn hình.** Sếp để em đề xuất. Em giữ luật hiện tại và ghi thành dòng `v3-codes-are-for-machines-2026-11-05`: mã là khóa cho máy, backend và thuộc tính test; màn hình dùng short-name; chứng từ pháp lý dùng full-name; mã chỉ hiện trong drawer và `data-*-code`. `CTI` giữ ngoại lệ vì hai xưởng đều đọc mã trục.

**jevgrep.** Em đề xuất không cài. Lý do: source phải gửi lên dịch vụ ngoài, repo mới 8.700 dòng, và vấn đề thật của agent mở session mới là thiếu bản đồ chứ không thiếu tìm kiếm theo nghĩa. `docs/MAP.md` giải quyết đúng chỗ đó, miễn phí và không gửi gì đi. Nếu sau này cần tìm theo nghĩa, chạy `jg files` trước để xem file nào sẽ bị gửi.

## 6. Việc tiếp theo

1. B8: sửa `useEffect` trong `Drawer.tsx`, đổi warning thành error, xóa dòng quyết định ngoại lệ.
2. F5: mỗi module thêm `routes.ts` và `entry.tsx`, `api/index.ts` dựng bảng bằng `import.meta.glob`, xóa `manifest.routes`. Khi đó bản đồ sinh route từ một nhà.
3. Tách `CatalogPage.tsx` theo tab, đưa allowlist về 0 trước 19/11.
4. Fixture cho `check-boundaries` và `check-lines`, như `scripts/lint-rules.test.mjs` đã làm cho lint.
5. Thu hẹp `access/public.ts`: màn hình và nhãn không nên nằm trong API công khai của module.
6. Thống nhất định dạng allowlist: mọi dòng có owner, hạn, lý do.

## 7. Nguồn

- [Agent-friendly architecture](https://raw.githubusercontent.com/EPISTEX0/poteto-kit/main/docs/07-agent-first-architecture.md)
- [Guardrail layers](https://raw.githubusercontent.com/EPISTEX0/poteto-kit/main/docs/06-guardrail-layers.md)
- [Other stacks: banned APIs and comment policy](https://raw.githubusercontent.com/EPISTEX0/poteto-kit/main/docs/09-other-stacks.md)
