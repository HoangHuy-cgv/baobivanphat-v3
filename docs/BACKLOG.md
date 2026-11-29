# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| Purchase and sales documents across Vạn Phát, Máy thổi, Tuệ Nhi, and customers | Film sales from Máy thổi to Vạn Phát and Tuệ Nhi now feed the derived close, but purchase documents from Vạn Phát to Máy thổi and Tuệ Nhi's customer sales still do not exist | one document per remaining trade direction |
| Production return photo on a silk return | `cloudflare.config.ts:22` binds `MEDIA` and `uploads.ts:38` writes return photos, but nobody has confirmed a real production upload, so the bucket's production objects are unknown; the path is exercised only locally | one production `return-photo-*` object, or one production return voucher whose photo reads through `/api/purchase/photos/<key>` |
