# CI tiered theo vùng sửa — Before vs After

Mục tiêu: sửa nhỏ (docs/config/lint, 1 module lẻ) không còn phải chờ toàn
bộ unit suite + full E2E; sửa high-risk vẫn chạy đủ mọi cửa như cũ.

## Tầng kiểm tra (nguồn thật: `scripts/ci-scope.mjs` → `classifyTier`)

| Tầng              | Vùng sửa                                                                                                                                               | `check` chạy                                               | E2E                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| `docs`            | chỉ `docs/**`, `*.md`                                                                                                                                  | `check.mjs --docs-only`, không install                     | bỏ qua                                                               |
| `light`           | file không đổi hành vi app: `.vscode/`, issue/PR template, `eslint.config.js`, prettier config, `knip.json` (+ docs/md)                                | `pnpm check:fast` (vẫn chạy lint nên rule yếu là rớt ngay) | bỏ qua                                                               |
| `module`          | đúng 1 module thuộc allowlist (`catalog`, `inventory`, `production`, `purchase`, `supply`) + docs/test/spec của nó; hoặc chỉ sửa `tests/e2e/*.spec.ts` | `pnpm check:fast` + `vitest run <module> tests/unit`       | giữ nguyên luật cũ (view 1 module → 1 shard đúng spec; còn lại full) |
| `full` (mặc định) | mọi thứ khác, diff rỗng, push/`workflow_dispatch`                                                                                                      | `pnpm check` đầy đủ                                        | full 3 shard                                                         |

## High-risk → luôn `full`, không giảm gì (cho `checker` audit)

- Auth/authz: `src/modules/access/**`
- Pricing/quoting/billing: `src/modules/money/**`, `src/modules/sales/**`, `src/modules/cash/**`
- Schema/migration: `drizzle/**`, `drizzle.config.ts`
- Shared core: `src/modules/platform/**` (ngoại lệ duy nhất: `views/print/**`
  giữ targeted print-spec), `src/modules/fixture/**`, `src/labels/**`,
  `src/testing/**`, `api/**`, `app/**`
- CI/infra: `.github/workflows/**`, `scripts/**`, root build config
  (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `vite/vitest/
playwright/tsconfig`, `wrangler.*`, `cloudflare.config.ts`, `index.html`)
- Module mới chưa có map E2E, chỉ sửa `tests/unit/` (guard test của CI),
  hoặc chạm ≥ 2 module

Luật an toàn: `classifyTier` trả `full` cho mọi trường hợp không nhận diện
được; `browser` bị ép full-matrix khi `tier == full` kể cả khi view map được
1 module (ví dụ sửa view của `access` vẫn chạy full E2E).

Tương thích branch protection: giữ nguyên 5 job bắt buộc (`scope`, `check`,
`policy`, `evidence`, `browser_gate`); job bỏ qua (skipped) vẫn tính đạt nên
PR không bao giờ kẹt chờ check thiếu.

## Before (đo thật trên CI, run `gh run view`)

- Full (run 48061716520, PR wave-4, `conclusion: success`):
  `scope` 13s (đo thật) + `check` 89s (đo thật, gồm install + full unit) +
  `browser` 194s/253s/225s theo shard (đo thật) → cả run ~274s (~4m34s, đo thật).
- Sửa lẻ nhưng vẫn chạy full check (run 48057394725, hotfix 1 fixture test):
  `check` 107s (đo thật) + `browser` skipped + cả run ~121s (~2m01s, đo thật).
  Đây chính là lãng phí cần xóa: đổi 1 file test vẫn trả đủ tiền full unit suite.

## After

- PR này tự nó chạm `scripts/` + workflow → rơi tầng `full` (đo thật trên CI
  của chính PR: run 48070184201, head `c8eb641`, `conclusion: success`):
  `scope` 7s + `check` 87s (đo thật, full `pnpm check`) + `browser` 3 shard
  247s/281s/205s (đo thật) + `browser_gate`/`evidence` pass,
  `policy` skipping (đúng luật, chỉ chạy khi push thẳng main).
  Không có chuyện CI tự nới cho chính mình.
- Tầng `light` (ước tính từ lịch sử CI + đo local, sẽ thay bằng số CI khi có
  PR light đầu tiên): `check:fast` pass local thật trên VPS dev trong ~36s
  (đo thật local: format/lint/typecheck/build, không unit suite);
  `browser` skipped → kỳ vọng cả run ≈ install + static (~60–90s).
- Tầng `module` ví dụ `inventory` (đo local trên VPS dev, khác runner CI nên
  chỉ mang tính tham chiếu): `vitest run src/modules/inventory tests/unit`
  373 passed / 3 skipped trong ~20s (đo thật local), cộng `check:fast` ~36s.
- Tầng `docs`: không đổi (đường cũ giữ nguyên).

## Xác minh routing (không phải self-report)

- `tests/unit/ci-scope.test.ts`: 29 test pass, gồm 3 kịch bản
  docs-only → `docs`, 1 module (`inventory`) → `module` + đúng unit path,
  pricing (`sales`) → `full`, cộng 13 ca high-risk, cross-module, module lạ,
  diff rỗng (chạy local thật, xem log CI của PR).
- Mô phỏng khối scope của workflow (`printf ... | node scripts/ci-scope.mjs`,
  6 ca, chạy local thật ngày 2026-12-08):
  - `docs/business/x.md + README.md` → `tier=docs`, E2E bỏ qua.
  - `eslint.config.js` → `tier=light`, E2E bỏ qua.
  - `src/modules/inventory/views/InventoryPage.tsx` → `tier=module`,
    `unit=src/modules/inventory tests/unit`, `browser-mode=targeted`
    1 shard đúng `tests/e2e/inventory.spec.ts`.
  - `src/modules/inventory/service/stock.ts` → `tier=module` + unit thu hẹp,
    E2E giữ full theo luật view-cũ (không nới E2E cho sửa service).
  - `src/modules/access/views/Shell.tsx` → `tier=full`; targeted spec của
    access bị workflow ép về full-matrix (luật mới trong `check.yml`).
  - `src/modules/sales/service/quote.ts` → `tier=full`, full E2E.
