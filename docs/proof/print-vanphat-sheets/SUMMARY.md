# Print sheets port (v1 baobivanphat → v3) — proof summary

PR branch `print-vanphat-sheets`: seven v1 paper sheets ported and wired
into v3 drawers (Báo giá, Đơn đặt hàng, Hợp đồng mua bán, Lệnh sản xuất,
Thông báo thanh toán, Phiếu xuất kho A5, Biên bản đối soát, Đơn mua hàng),
printed through the isolated iframe with server-owned totals.

## Gates (all green on the PR head)

- `pnpm check:fast` — comments, architecture (11 modules acyclic),
  labels, refusals, features, binding types, typecheck, lint, build.
- Targeted unit: `src/modules/platform/views/print/print-model.test.ts`,
  `src/modules/sales/views/order-print.test.tsx` (settled grand equals
  domain `settlementTotal`), `src/modules/purchase/views/purchase-print.test.tsx`.
- Targeted browser: `tests/e2e/quotations.spec.ts` (4 passed),
  `tests/e2e/sales.spec.ts` (5 passed), `tests/e2e/purchase.spec.ts`
  (5 passed) via `ALLOW_LOCAL_E2E=1 pnpm test:e2e`.

## Visual proof (local artifacts, not committed)

- `/home/huy/dev/artifacts/baobivanphat-v3/print-bao-gia.png`
- `/home/huy/dev/artifacts/baobivanphat-v3/print-don-dat-hang.png`
- `/home/huy/dev/artifacts/baobivanphat-v3/print-hop-dong.png`
- `/home/huy/dev/artifacts/baobivanphat-v3/print-phieu-xuat-kho.png`
- `/home/huy/dev/artifacts/baobivanphat-v3/print-drawer-mau-in-picker.png`
  (live Đơn hàng drawer with the Mẫu in picker, all six sheets)

## Business reconciliation

`docs/business/print.md` owns the template inventory, the money-source
table, the v1-only fields Sếp must verify (company block, Sacombank
account, customer tax/phone/address rows omitted), and the four known
gaps (also tracked in `docs/BACKLOG.md`).
