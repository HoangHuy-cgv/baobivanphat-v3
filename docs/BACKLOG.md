# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Purchase and sales documents across Vạn Phát, Máy thổi, Tuệ Nhi, and customers | Film sales from Máy thổi to Vạn Phát and Tuệ Nhi now feed the derived close, but purchase documents from Vạn Phát to Máy thổi and Tuệ Nhi's customer sales still do not exist | one document per remaining trade direction |
| Post-sale cylinder charge | [money.md §3.1](business/money.md) states that a cylinder added after `Chốt đơn` is a separately approved tool charge on the existing order, approved by the director or the accountant, but no charge document stores it and no approval path exists | one approved charge document that adds to an existing `sale` order, and a browser spec proving either approver can post it |
| Production return photo on a silk return | `cloudflare.config.ts:22` binds `MEDIA` and `uploads.ts:38` writes return photos, but nobody has confirmed a real production upload, so the bucket's production objects are unknown; the path is exercised only locally | one production `return-photo-*` object, or one production return voucher whose photo reads through `/api/purchase/photos/<key>` |
