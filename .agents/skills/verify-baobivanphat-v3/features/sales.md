# Sales orders (Đơn hàng)

The commercial hub: a draft reads Chờ cọc while a prepaid deposit is outstanding and Nháp otherwise, and confirming moves it to sale once the checks pass. Proving spec: `tests/e2e/sales.spec.ts`.

## Sub-features

- `sales-draft` draft an order from catalog items within one group, print type, and customer ownership ([flow.md §2](../../../docs/business/flow.md)).
- `sales-confirm` confirm to sale after the commercial checks and Gate 1 ([flow.md §2.2](../../../docs/business/flow.md)).
- `sales-offline-refusal` refuse an offline mutation with the documented text, keep the drawer open, and commit nothing ([roles.md §3.2](../../../docs/business/roles.md)); a forged design file is refused the same way, drawer open. Proved by `tests/e2e/offline-graceful.spec.ts` (`@OFFLINE`).
- `sales-cylinder-gate` hold a rotogravure order until its cylinder money posts ([flow.md §2.2](../../../docs/business/flow.md)).
- `sales-tool-charge` charge a post-sale cylinder cost approved by a second person on an open order ([money.md §3.1](../../../docs/business/money.md)).

## How to get to it (user POV)

- Sign in as director, sales, or accountant; open the Đơn hàng sidebar entry; the list of drafts and sales appears.

## Driving it with control-v3

- Open the hub authorized: `node scripts/control-v3.mjs open /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền"` — exits `0`, lands on Đơn hàng through the sidebar with a dev session (measured 2026-12-01).
- Capture state evidence: `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --out .audit/evidence/sales` — exits `0`, writes a PNG plus an ARIA JSON tree (measured 2026-12-01).
- Check for page errors: `node scripts/control-v3.mjs console /sales --phone 0901000003 --expect-screen "Đơn hàng" --out .audit/evidence/sales` — exits `0` with no console errors and no page errors (measured 2026-12-01).
- Check for failed requests: `node scripts/control-v3.mjs network-log /sales --phone 0901000003 --out .audit/evidence/sales` — exits `0` with no failed requests (measured 2026-12-01).
- Drive a postpaid order from blank form to confirmed sale, stable across reseeds: `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --click-role button --name "Tạo đơn hàng" --select sales-customer-select --option "Khách Locators 20261201" --click sales-group-tui_ngcs --fill-label "Thương hiệu"=Locators --select sales-product-picker --option "Túi NGCS locators 20261201 (In lụa · 9.400 đ)" --fill-label "Số lượng thêm"=1000 --click sales-add-line --fill sales-design-input=design/tui-ngcs-a.png --press Enter --click-role button --name "Chốt đơn" --expect-text "Đã chốt" --before --out .audit/evidence/sales` — exits `0`; the before frame shows the order list, the after frame shows the new order with the Đã chốt pill (measured 2026-12-01). Precondition (fixture, not proof): `DEV_SEED_KEY="$(grep DEV_SEED_KEY .dev.vars | cut -d= -f2)" node .agents/skills/verify-baobivanphat-v3/scripts/fixture-sales.mjs`. Locators are ARIA role plus accessible name, field labels, and visible option text — no database IDs, no tab order, no coordinates. Enter submits the filled create form; the confirm is a role click, not a keypress.
- Reload and re-read a confirmed sale: `node scripts/control-v3.mjs open /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --expect-text "Khách Locators 20261201" --expect-text "Đã chốt"` — exits `0` on a fresh load; the list row re-reads the stored customer plus the Đã chốt pill from storage, not from drawer state (measured 2026-12-02). The list shows customer/brand/quantity/status, not the product name; the name and `1.000 túi` line re-read belongs to the drawer step below.
- Open the stored order and read its lines back: `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --click sales-row-<code> --expect-text "Túi NGCS locators 20261201" --expect-text "Đã chốt" --out .audit/evidence/sales` — exits `0`; the detail drawer shows the line at `1.000 túi` with status Đã chốt (measured 2026-12-02, code `DH-2612-001`). Read the `<code>` back from storage (control-v3 `session` mints the dev cookie; delete the session files after, they hold a credential).

- Time the confirm interaction on disposable seeded state: `node scripts/control-v3.mjs measure --interactions sales-confirm --repetitions 20 --out .audit/evidence/sales` — exits non-zero when a sample breaches a limit (fail by design), reports p50/p75 in ms against the published INP bars (post-fix 2 runs 2026-12-04T13:07/13:08Z, both exit 0: p50 416/417, p75 417/421, max 549/450 — band needs-improvement; earlier 2 runs 2026-12-04T10:36/10:37Z, both exit 1: one sales-confirm sample past 1000 ms with no progress state each (max 1076/1061); p50 942/948, p75 958/953 — band poor; the proof is the transcript plus the nonzero exit on a real breach, not one number). Re-seed the disposable database before every run: the setup mints one fixed-spec stock product and a second run on the same database answers 409; never run it on the imported dev database.
- Upload a real design file and re-read the stored key (accountant role): on the create form, pick a PNG/JPG/WebP/PDF file with the Tải file thiết kế control next to the design input (at most 10 MiB, magic-byte verified; a forged or oversize file keeps the drawer open on its error strip), submit, confirm, then `node scripts/control-v3.mjs snapshot /sales --phone 0901000004 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --click sales-row-<code> --expect-text "design-file-" --out .audit/evidence/sales` — exits `0`; the drawer shows the stored `design-file-*` key plus an image preview (or an open link for a PDF), and the key survives reload (measured 2026-12-02, code `DH-2612-023`). The full file-upload → confirm → reload → re-read journey is proved by `tests/e2e/sales.spec.ts` (`@S5`).
- Prove the empty-state guard: `node scripts/control-v3.mjs snapshot "/sales?q=zzz-no-such-row-zzz" --phone 0901000003 --expect-screen "Đơn hàng" --expect-no-text "Không có quyền" --expect-text "Chưa có dữ liệu"` — exits `0`; the empty list is asserted explicitly instead of passing vaguely (measured 2026-12-04). Without the final `--expect-text` the same drive exits `1` naming the empty state. The offline confirm plus forged-upload journey with its before/after PNG pair is proved by `tests/e2e/offline-graceful.spec.ts` (`@OFFLINE`).

## Gotchas

- A refusal keeps the same sidebar and adds a Không có quyền alert, so `--expect-heading` alone will not catch it.
- The workshop manager cannot create, edit, confirm, or cancel an order.
- A short run bills short and an overrun bills the overrun; the produced quantity, not the ordered one, drives the collectible amount.
