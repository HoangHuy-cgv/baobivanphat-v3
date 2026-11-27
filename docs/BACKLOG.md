# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Purchase and sales documents across Vạn Phát, Máy thổi, Tuệ Nhi, and customers | No purchase or sales document exists between the three parties, so the [money.md §6](business/money.md) blowing close takes accountant-entered revenue and cost as a bridge | one document per trade direction, and the close derives revenue and cost from them |
| Blowing machine film output | [supply.md §2](business/supply.md) says the blowing machine blows film out through a `production_in` row in the `blowing_machine` warehouse, but no writer exists: `src/modules/production/service/stages.ts` targets `van_phat`, and no module creates a `blowing_machine` production row | one `production_in` row in `blowing_machine` from a real blowing run, with a test |
| Post-sale cylinder charge | [money.md §3.1](business/money.md) states that a cylinder added after `Chốt đơn` is a separately approved tool charge on the existing order, approved by the director or the accountant, but no charge document stores it and no approval path exists | one approved charge document that adds to an existing `sale` order, and a browser spec proving either approver can post it |
| Production return photo on a silk return | `cloudflare.config.ts:22` binds `MEDIA` and `uploads.ts:38` writes return photos, but nobody has confirmed a real production upload, so the bucket's production objects are unknown; the path is exercised only locally | one production `return-photo-*` object, or one production return voucher whose photo reads through `/api/purchase/photos/<key>` |
| Browser shard e2e server on 127.0.0.1:6665 or 6666 | `scripts/run-e2e.mjs` adds `(run id % 100) * 20` to `E2E_PORT`, which put shard 2 on 127.0.0.1:6665 on 2026-11-26 20:16 and the retry failed the same check at 20:39; Vite printed ready, but `/api/access/me` never answered within 120 s, so the shard failed before its first test | one green browser shard whose e2e server answers at 127.0.0.1:6665 or 6666 and runs its tests |
