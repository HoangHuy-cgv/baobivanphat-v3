# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Production return photo on a silk return | `cloudflare.config.ts:22` binds `MEDIA` and `uploads.ts:38` writes return photos, but nobody has confirmed a real production upload, so the bucket's production objects are unknown; the path is exercised only locally | one production `return-photo-*` object, or one production return voucher whose photo reads through `/api/purchase/photos/<key>` |
| Scrap sale (`Bán phế liệu`) has no stock side | [supply.md §2](business/supply.md) fixes the rule — record the kilograms sold, deduct them through one `adjustment` row, pair one `PT` (`scrap_sale`) — and `roles.md:80` says the sale path is not built, so today only an unlinked `adjustment` and a `PT` can be recorded | one scrap sale whose `adjustment` row and `PT` reference each other, and whose ledger balance drops by the sold kilograms |
| Cash-out approval gate (`Chờ duyệt`) is described but not built | [money.md §2.1](business/money.md) sends every accountant `PC` to `unapproved` until a Director posts it, while [money.md:155](business/money.md) still runs the bridge where an accountant `PC` posts on create; the operator deferred the gate on 2026-11-30 | an accountant `PC` lands `unapproved`, moves no total or fund, and a Director approval posts it, with a self-approval refused |
| Feature map proves screens, not journeys | quotations chain now does (create-save-reload-reread journey in its map file since 2026-12-01) and sales journey closed 2026-12-02 (create-confirm-reload-reread, `tests/e2e/sales.spec.ts` S4, evidence `.audit/evidence/sales/`), so a write-path regression in those chains fails the map; the gap stays open for money | one journey per core screen (quotations ✅ 2026-12-01, sales create then confirm ✅ 2026-12-02, money voucher then ledger changes remain) driven with before/after state, evidence under `.audit/evidence/<feature>/` |
