# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Production return photo on a silk return | `cloudflare.config.ts:22` binds `MEDIA` and `uploads.ts:38` writes return photos, but nobody has confirmed a real production upload, so the bucket's production objects are unknown; the path is exercised only locally | one production `return-photo-*` object, or one production return voucher whose photo reads through `/api/purchase/photos/<key>` |
| Scrap sale (`Bán phế liệu`) has no stock side | [supply.md §2](business/supply.md) fixes the rule — record the kilograms sold, deduct them through one `adjustment` row, pair one `PT` (`scrap_sale`) — and `roles.md:80` says the sale path is not built, so today only an unlinked `adjustment` and a `PT` can be recorded | one scrap sale whose `adjustment` row and `PT` reference each other, and whose ledger balance drops by the sold kilograms |
| Cash-out approval gate (`Chờ duyệt`) is described but not built | [money.md §2.1](business/money.md) sends every accountant `PC` to `unapproved` until a Director posts it, while [money.md:155](business/money.md) still runs the bridge where an accountant `PC` posts on create; the operator deferred the gate on 2026-11-30 | an accountant `PC` lands `unapproved`, moves no total or fund, and a Director approval posts it, with a self-approval refused |
| Y11 month-close drawer sometimes stays open | `blowing-month-close.spec.ts:52` clicks `Đóng` and waits 5 s for `getByRole('dialog')` to reach 0; [run 46812960591 attempt 1](https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/46812960591) saw 1 dialog after the full timeout, then attempt 2 passed (`18 passed`), so there is one failure in two runs and no root cause yet | a closeDrawer that proves the close (waits on the drawer's own closed state or the list behind it) with 10 green shard-1 runs, or a second captured failure that names what kept the dialog mounted |
