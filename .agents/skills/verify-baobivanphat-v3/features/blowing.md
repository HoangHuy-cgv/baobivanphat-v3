# Blowing (Máy thổi)

The blowing-machine hub: daily output, film sales, direct purchases, and the month close on one screen, with revenue, cost, result, and fund cards on top. Proving spec: `tests/e2e/film-trades.spec.ts` (sale reload-reread) and `tests/e2e/blowing-month-close.spec.ts` (documents derive and lock the close).

## Sub-features

- `blowing-output` record daily blown output in kg with a note ([money.md §6](../../../docs/business/money.md)).
- `blowing-film-sale` sell film to Vạn Phát or resell to a catalog partner with fixed 8% VAT ([money.md §6](../../../docs/business/money.md)).
- `blowing-film-purchase` record a direct Tuệ Nhi purchase into Vạn Phát stock ([money.md §6](../../../docs/business/money.md)).
- `blowing-month-close` close one month after it ends and lock it against new documents ([money.md §6](../../../docs/business/money.md)).

## How to get to it (user POV)

- Sign in as accountant or director; open the Máy thổi sidebar entry; the Sổ quỹ cash view opens, with Chứng từ one switch away.

## Driving it with control-v3

- Open the cash hub authorized: `node scripts/control-v3.mjs open /blowing --phone 0901000002 --expect-screen "Sổ quỹ Máy thổi" --expect-heading "Sổ quỹ Máy thổi" --expect-no-text "Không có quyền"` — exits `0`, lands on Sổ quỹ Máy thổi with fund, receivables, payables, and result cards.
- Open the documents hub authorized: `node scripts/control-v3.mjs open /blowing-documents --phone 0901000002 --expect-screen "Chứng từ Máy thổi" --expect-heading "Chứng từ Máy thổi" --expect-no-text "Không có quyền"` — exits `0`, lands on Chứng từ Máy thổi with kind tabs, the seller filter, and the debt memo strip.
- Create a film sale from the documents screen (accountant role): `node scripts/control-v3.mjs snapshot /blowing-documents --phone 0901000002 --expect-screen "Chứng từ Máy thổi" --click blowing-open-compose-doc --click blowing-doc-kind-sale --select blowing-sale-material --option "<material label>" --fill blowing-sale-quantity=100 --fill blowing-sale-price=10000 --fill blowing-sale-note="<note>" --click-role button --name "Bán màng" --expect-text "1.080.000 đ" --before --out .audit/evidence/blowing` — exits `0`; the after frame shows the posted drawer with the total (measured 2026-12-02). The full UI create → reload → re-read journey is proved by `tests/e2e/film-trades.spec.ts` (`@Y13`).
- Reload and re-read a posted film sale: `node scripts/control-v3.mjs open /blowing-documents --phone 0901000002 --expect-screen "Chứng từ Máy thổi" --expect-text "<sale code>" --expect-text "1.080.000 đ"` — exits `0` on a fresh load, so the documents table re-reads the stored row and the concrete total from storage, not from drawer state (measured 2026-12-02).
- Switch the month on either screen and re-read the tier-1 memo: both screens carry the `blowing-month` selector (`Sổ quỹ` and `Chứng từ`); switching months updates the documents table and the memo together because the loader forwards `?month=` to the board and tier 1 sums only posted sales whose ICT month equals the selected month (verified end to end: `Người bán nợ Máy thổi: 1.080.000 đ` for the sale month, `0 đ` for an empty month, same slice as the table). The selector lists months that have blowing rows or sales; an empty month shows a zero memo.
- Check for page errors: `node scripts/control-v3.mjs console /blowing --phone 0901000002 --expect-screen "Sổ quỹ Máy thổi" --out .audit/evidence/blowing` — exits `0` with no console errors and no page errors (measured 2026-12-02).
- Check for failed requests: `node scripts/control-v3.mjs network-log /blowing-documents --phone 0901000002 --out .audit/evidence/blowing` — exits `0` with no failed requests (measured 2026-12-02).

## Gotchas

- A refusal keeps the same sidebar and adds a Không có quyền alert, so `--expect-heading` alone will not catch it.
- A settled month refuses new documents; the close stores revenue, cost, result, and each owner's half and locks the month.
- Resell situations write no purchase copy and move no stock; only the Vạn Phát self-buy stocks Vạn Phát.
- A bare `--click blowing-open-compose-doc` snapshot can race React committing the drawer; always follow the open with a drawer action before expecting text.
