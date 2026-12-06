# Print sheets port (v1 baobivanphat → v3) — proof summary

PR branch `print-vanphat-sheets`: eight v1 paper sheets ported and wired
into v3 drawers (Báo giá, Đơn đặt hàng, Hợp đồng mua bán, Lệnh sản xuất,
Thông báo thanh toán, Phiếu xuất kho A5, Biên bản đối soát, Đơn mua hàng),
printed through the isolated iframe with domain-anchored totals.

## Gates (measured on the PR head)

- `pnpm check` — full gate green on the updated head: comments, architecture
  (11 modules acyclic), labels, refusals, features, binding types, typecheck,
  lint, build, unit suite (127 files, 1139 tests).
- Targeted unit (measured): `src/modules/platform/views/print/print-model.test.ts`
  (zero-hundred words cases incl. 1.005.000.000, 1.000.000.005, 1.050.000.005),
  `src/modules/platform/views/print/print-service.test.ts`,
  `src/modules/sales/views/order-print.test.tsx` (tool row reconciles rows to
  subtotal, micros decimal case 100.067 kg × 18.500 = 1.851.240, customer
  tax/phone/address, settled payment notice), `tests/unit/ui-tbl-skip-meta.test.ts`
  (zero bare `<th>`).
- Targeted browser (measured, `ALLOW_LOCAL_E2E=1 pnpm test:e2e`):
  `tests/e2e/print-sheets.spec.ts` (1 passed — Mẫu in picker 6 options, all 6
  sales sheets render, print click appends the isolated iframe, 8 sheets
  captured), `tests/e2e/sales.spec.ts` (5 passed), `tests/e2e/quotations.spec.ts`
  (4 passed), `tests/e2e/purchase.spec.ts` (5 passed).

## Visual proof (local artifacts, not committed)

- `/home/huy/dev/artifacts/baobivanphat-v3/print-bao-gia.png` (measured — specs,
  shaft row, rows sum to subtotal)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-don-dat-hang.png` (measured —
  tax/phone/address rows, shaft row, rows sum to subtotal)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-hop-dong.png` (measured)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-lenh-san-xuat.png` (measured)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-thong-bao-thanh-toan.png` (measured)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-phieu-xuat-kho.png` (measured)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-bien-ban-doi-soat.png` (measured)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-don-mua-hang.png` (measured)
- `/home/huy/dev/artifacts/baobivanphat-v3/print-drawer-mau-in-picker.png`
  (measured — live Đơn hàng drawer with the Mẫu in picker)

## Business reconciliation

`docs/business/print.md` owns the template inventory, the money-source table
(rows sum to the subtotal; grands are server-owned `orderTotal` /
`settlementTotal`), the v1-only fields Sếp must verify (company block,
Sacombank account), and the known gaps (also tracked in `docs/BACKLOG.md`).
Customer tax code / phone / shipping address now print on Đơn đặt hàng and
Hợp đồng from the order view (v1 parity); the Báo giá sheet keeps the
customer name only, matching v1.

Labels: `measured` = command output or screenshot inspected this session;
no `inferred` claims remain on totals or sheets.
