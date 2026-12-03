# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| SEC-07 (P2): media reads lack ownership + R2 permanent + 2 photo readers miss hardening headers | 3 upload readers do role-gate only with 0 ownership checks, 0 `MEDIA.delete` paths, and 2 of 3 readers miss the `nosniff` + `content-disposition` headers sales has (`sales/uploads.ts:104-111`) (docs/audits/2026-12-03-security-asvs.md SEC-07) | key→order ownership (or signed URLs) on reads + retention/delete job + sales-grade headers on all three readers, with cross-owner read test asserting 403/404 |
| SEC-10 (P2): upload sniff/size-check gaps | 2 sniffers (purchase/inventory `uploads.ts:16-25`) lack length guards and all 3 readers buffer up to the full 50 MiB body before the size check (docs/audits/2026-12-03-security-asvs.md SEC-10) | guarded sniffers + early 413 on declared-length mismatch, with oversize/spoofed-length tests |
