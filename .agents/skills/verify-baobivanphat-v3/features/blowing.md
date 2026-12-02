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

- Open the hub authorized: `node scripts/control-v3.mjs open /blowing --phone 0901000002 --expect-screen "Máy thổi" --expect-no-text "Không có quyền"` — exits `0`, lands on Máy thổi through the sidebar with a dev session (measured 2026-12-02).
- Switch to the documents tab: `node scripts/control-v3.mjs snapshot "/blowing?view=documents" --phone 0901000002 --expect-screen "Máy thổi" --expect-no-text "Không có quyền" --click blowing-view-documents --before --out .audit/evidence/blowing` — exits `0`; the before frame shows the Sổ quỹ cash view, the after frame shows the Chứng từ documents view (measured 2026-12-02).
- Reload and re-read a posted film sale (accountant role): precondition (setup, not proof) — create a film material plus one 100 kg × 10.000 đ Vạn Phát self-buy sale. Then `node scripts/control-v3.mjs open "/blowing?view=documents" --phone 0901000002 --expect-screen "Máy thổi" --expect-no-text "Không có quyền" --expect-text "BM-2612-001" --expect-text "1.080.000 đ"` — exits `0` on a fresh load, so the documents tab re-reads the stored voucher code and the concrete `1.080.000 đ` total from storage, not from drawer state (measured 2026-12-02). The full UI create → reload → re-read journey is proved by `tests/e2e/film-trades.spec.ts` (`@Y13`).
- Check for page errors: `node scripts/control-v3.mjs console /blowing --phone 0901000002 --expect-screen "Máy thổi" --out .audit/evidence/blowing` — exits `0` with no console errors and no page errors (measured 2026-12-02).
- Check for failed requests: `node scripts/control-v3.mjs network-log /blowing --phone 0901000002 --out .audit/evidence/blowing` — exits `0` with no failed requests (measured 2026-12-02).

## Gotchas

- A refusal keeps the same sidebar and adds a Không có quyền alert, so `--expect-heading` alone will not catch it.
- A settled month refuses new documents; the close stores revenue, cost, result, and each owner's half and locks the month.
- Resell situations write no purchase copy and move no stock; only the Vạn Phát self-buy stocks Vạn Phát.
- A bare `--click blowing-open-sale` snapshot can race React committing the drawer; always follow the open with a drawer action before expecting text.
