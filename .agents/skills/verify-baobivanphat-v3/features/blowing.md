# Blowing (Máy thổi)

The blowing-machine hub: daily output, film sales, direct purchases, and the month close on one screen, with revenue, cost, result, and fund cards on top. Proving spec: `tests/e2e/film-trades.spec.ts` (sale reload-reread) and `tests/e2e/blowing-month-close.spec.ts` (documents derive and lock the close).

## Sub-features

- `blowing-output` record daily blown output in kg with a note ([money.md §6](../../../docs/business/money.md)).
- `blowing-film-sale` sell film to Vạn Phát or resell to a catalog partner with fixed 8% VAT ([money.md §6](../../../docs/business/money.md)). A posted sale carries an invoice flag plus number (chip on the documents table and in the sale drawer; empty = borderless `Nhập hóa đơn`), toggled through the invoice chip; un-toggling clears the number.
- `blowing-film-purchase` record a direct Tuệ Nhi purchase into Vạn Phát stock ([money.md §6](../../../docs/business/money.md)).
- `blowing-month-close` close one month after it ends and lock it against new documents ([money.md §6](../../../docs/business/money.md)).
- `blowing-csv-export` download every currently filtered row of the cash and documents tables as a UTF-8 BOM `.csv` with RFC 4180 escaping and formula-injection neutralization (the CSV download rules live in [glossary.md §28](../../../docs/business/glossary.md)).

## How to get to it (user POV)

- Sign in as accountant or director; open the Máy thổi sidebar entry; the Sổ quỹ cash view opens, with Chứng từ one switch away.
- Open `/blowing` or `/blowing-documents` directly; the month selector on either screen scopes both the cash and documents tables.

## Driving it with control-v3

Preconditions:

- The app is served at `http://localhost:5173` and `control-v3 doctor` exits `0` with `usable` true.
- Drive as accountant (`0901000002`) for sale journeys.

- Open the cash hub authorized: `node scripts/control-v3.mjs open /blowing --phone 0901000002 --expect-screen "Sổ quỹ Máy thổi" --expect-heading "Sổ quỹ Máy thổi" --expect-no-text "Không có quyền"` — exits `0`, lands on Sổ quỹ Máy thổi with revenue, cost, result, and fund cards.
- Open the documents hub authorized: `node scripts/control-v3.mjs open /blowing-documents --phone 0901000002 --expect-screen "Chứng từ Máy thổi" --expect-heading "Chứng từ Máy thổi" --expect-no-text "Không có quyền"` — exits `0`, lands on Chứng từ Máy thổi with kind tabs and the seller filter; the table starts directly below the row-1 header with no summary strip.
- Create a film sale from the documents screen (accountant role): `node scripts/control-v3.mjs snapshot /blowing-documents --phone 0901000002 --expect-screen "Chứng từ Máy thổi" --click blowing-open-compose-doc --click blowing-doc-kind-sale --select blowing-sale-material --option "<material label>" --fill blowing-sale-quantity=100 --fill blowing-sale-price=10000 --fill blowing-sale-note="<note>" --click-role button --name "Bán màng" --expect-text "1.080.000 đ" --before --out .audit/evidence/blowing` — exits `0`; the after frame shows the posted drawer with the total (measured 2026-12-02). The full UI create → reload → re-read journey is proved by `tests/e2e/film-trades.spec.ts` (`@Y13`).
- Reload and re-read a posted film sale: `node scripts/control-v3.mjs open /blowing-documents --phone 0901000002 --expect-screen "Chứng từ Máy thổi" --expect-text "<sale code>" --expect-text "1.080.000 đ"` — exits `0` on a fresh load, so the documents table re-reads the posted row and the concrete total on a fresh load, not from drawer state (measured 2026-12-02). Substitute the posted sale's code for `<sale code>`.
- Open the invoice editor on a posted film sale without mutating it: substitute the posted sale's id for `<id>`, then `node scripts/control-v3.mjs snapshot /blowing-documents --phone 0901000002 --expect-screen "Chứng từ Máy thổi" --click film-sale-invoice-<id> --out .audit/evidence/blowing` — exits `0`; the chip opens the inline number input (empty chip reads `Nhập hóa đơn`, commits on `Enter` or blur with no Save button, dismisses on `Escape`) and the drive submits nothing, so the posted sale still carries no invoice number.
- Switch the month on either screen and re-read the month-scoped table: both screens carry the `blowing-month` selector (`Sổ quỹ` and `Chứng từ`); switching months updates the documents table for that month (verified end to end by `tests/e2e/blowing-month-close.spec.ts`, which derives and locks the close per month). The selector lists months that have blowing rows, sales, or daily output. Blowing-machine stock lives on `/blowing-inventory`, covered under the Kho map.
- Check for page errors: `node scripts/control-v3.mjs console /blowing --phone 0901000002 --expect-screen "Sổ quỹ Máy thổi" --out .audit/evidence/blowing` — exits `0` with no console errors and no page errors (measured 2026-12-02).
- Check for failed requests: `node scripts/control-v3.mjs network-log /blowing-documents --phone 0901000002 --out .audit/evidence/blowing` — exits `0` with no failed requests (measured 2026-12-02).
- Read the export button on the cash table: `node scripts/control-v3.mjs open /blowing --phone 0901000002 --expect-screen "Sổ quỹ Máy thổi" --expect-text "Xuất CSV" --expect-no-text "Không có quyền"` — exits `0`; the cash and documents tabs each keep their Xuất CSV button in the page toolbar row, and `tests/e2e/toolbar-single-row.spec.ts` (`@CSV2`) holds both rows unwrapped at 1280px (measured 2026-12-06).
- **Proof.** Capture the sale journey twice: the compose before/after pair under `.audit/evidence/blowing/` plus the fresh-load re-read of the posted sale code and the `1.080.000 đ` total — each paired with its command and exit code.

## Gotchas

- A refusal keeps the same sidebar and adds a Không có quyền alert, so `--expect-heading` alone will not catch it.
- A settled month refuses new documents; the close keeps revenue, cost, result, and each owner's half and locks the month.
- Resell situations write no purchase copy and move no stock; only the Vạn Phát self-buy stocks Vạn Phát.
- A bare `--click blowing-open-compose-doc` snapshot may show no drawer: always follow the open with a drawer action before expecting text.
