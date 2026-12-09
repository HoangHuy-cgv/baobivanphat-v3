# Quotation requests (Xin giá)

The pricing queue for items with no catalog price: sales or accounting requests, the workshop or director prices, and an accepted quote converts into a product plus a draft order. Proving spec: `tests/e2e/quotations.spec.ts`.

## Sub-features

- `quote-request` request pricing in multiple lines for uncataloged items or catalog products with no selling price yet, in one group and one print type ([flow.md §1](../../../docs/business/flow.md)).
- `quote-concurrent-edit` when two people save the same pricing request, the newer save stays and the older screen shows a Vietnamese reload notice instead of overwriting it.
- `quote-price` price each line with quantity as workshop or director, or reject it ([flow.md §1](../../../docs/business/flow.md)).
- `quote-convert` convert an accepted quote to a product plus a draft sales order ([flow.md §1.2](../../../docs/business/flow.md)).
- `quote-print` open the preview modal for the Báo giá sheet (header print icon `drawer-print-preview`, title `Xuất / In PDF (Ctrl+P)`, or press `Ctrl+P`) on a priced or converted request with the request's own lines, tool and 8% VAT plus the single approved artwork appendix when the request carries a design file, `Tải PDF` (`<code>-bao-gia.pdf`), and `In` via isolated iframe ([print.md](../../../docs/business/print.md)). Proved by `tests/e2e/print-sheets.spec.ts` and `tests/e2e/pdf-download.spec.ts`.

## How to get to it (user POV)

- Sign in as sales, accountant, or director; open the Xin giá sidebar entry; the pending-price queue opens fitted to the viewport with pagination when rows exceed one screen.
- Open `/quotations` directly; the same queue loads.
- From a saved request, the header print icon (or `Ctrl+P`) opens the Báo giá preview sheet once the request is priced or converted.

## Driving it with control-v3

Preconditions:

- The app is served at `http://localhost:5173` and `control-v3 doctor` exits `0` with `usable` true.
- Populated sales fixtures are seeded (see Baseline preconditions) before the create journey.
- Drive as sales (`0901000004`) for create and re-read, or director (`0901000003`) for the hub.

- Open the hub authorized: `node scripts/control-v3.mjs open /quotations --phone 0901000003 --expect-screen "Xin giá" --expect-no-text "Không có quyền"` — exits `0`, lands on Xin giá through the sidebar with a dev session (measured 2026-12-01).
- Open the create drawer: `node scripts/control-v3.mjs snapshot /quotations --phone 0901000003 --expect-screen "Xin giá" --expect-no-text "Không có quyền" --click quote-create-open --before --out .audit/evidence/quotations` — exits `0`; the before frame shows the pending-price queue, the after frame shows the Tạo xin giá drawer (measured 2026-12-01).
- Create, save, then re-read a stored request (sales role, reseed-stable): precondition `DEV_SEED_KEY="$(grep DEV_SEED_KEY .dev.vars | cut -d= -f2)" node .agents/skills/verify-baobivanphat-v3/scripts/fixture-sales.mjs`, then `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --expect-screen "Xin giá" --expect-no-text "Không có quyền" --click quote-create-open --select quote-customer-select --option "Khách Locators 20261201" --fill quote-brand-input=Locators --click quote-group-laminated_pouch --click quote-style-stand_up_pouch --click quote-closure-zipper --click quote-print-rotogravure --click quote-has-cyl-false --fill quote-color-count=3 --fill quote-spec-length=220 --fill quote-spec-width=150 --fill quote-spec-bottom-gusset=40 --fill quote-spec-thickness=80 --fill "quote-new-name=Túi Locators Journey 20261201" --fill quote-new-qty=2000 --click quote-add-new-btn --fill quote-design-input=design/journey-20261201.png --click quote-form-submit --expect-text "Túi Locators Journey 20261201" --before --out .audit/evidence/quotations` — exits `0`; the before frame shows the empty pending queue, the after frame shows the saved row (Túi màng ghép, In trục, Chờ tính giá). Customer and product are visible option text and fixed names, so the command survives reseeds; the product name is typed as-is and must naturally contain the brand, never auto-suffixed into `Name - Brand` form (measured 2026-12-09).
- Reload and re-read the stored row: `node scripts/control-v3.mjs open /quotations --phone 0901000004 --expect-screen "Xin giá" --expect-no-text "Không có quyền" --expect-text "Túi Locators Journey 20261201"` — exits `0` on a fresh browser and fresh load, so the row is re-read on a fresh load, not from drawer state (measured 2026-12-09).
- Open the stored row and read its line back: read the `BG-*` code from the create JSON, then `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --expect-screen "Xin giá" --expect-no-text "Không có quyền" --click quote-row-<code> --expect-text "Túi Locators Journey 20261201" --expect-text "Chờ tính giá" --out .audit/evidence/quotations` — exits `0`; the detail drawer shows the line at `2.000 túi` with status Chờ tính giá (measured 2026-12-09, code `BG-2612-002`). Substitute the saved request's code for `<code>` (read it back from the create JSON).
- Re-read an uploaded design file on a stored quote: create the quote with an uploaded PNG/JPG/WebP/PDF through the MediaThumb file picker (same control as the sales form), then `node scripts/control-v3.mjs snapshot /quotations --phone 0901000004 --expect-screen "Xin giá" --expect-no-text "Không có quyền" --click quote-row-<code> --expect-text "design-file-" --out .audit/evidence/quotations` — exits `0`; the drawer shows the saved `design-file-*` key with a preview (measured 2026-12-02, code `BG-2612-001`). Typed legacy paths keep working and are never storage-checked.
- Check for page errors: `node scripts/control-v3.mjs console /quotations --phone 0901000004 --expect-screen "Xin giá" --out .audit/evidence/quotations` — exits `0` with no console errors and no page errors (measured 2026-12-01).
- Check for failed requests: `node scripts/control-v3.mjs network-log /quotations --phone 0901000004 --out .audit/evidence/quotations` — exits `0` with no failed requests (measured 2026-12-01).
- **Proof.** Capture the priced request twice: the create before/after pair under `.audit/evidence/quotations/` plus the fresh-load re-read of the saved row and its `2.000 túi` drawer line — each paired with its command and exit code.

## Gotchas

- Adding the first line locks the other product groups and the print type; a request stays in one group.
- Rotogravure lines carry their cylinder state and colour count; a quote confirms only for an active customer.
- Two people editing the same pricing request race safely: the first save wins, the second save answers with a reload notice and changes nothing.
