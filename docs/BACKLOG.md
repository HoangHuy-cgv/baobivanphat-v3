# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| SEC-09 (P2): silent input coercion instead of 400 | 3 coercion sites (`readBody` `{}` fallback at `platform/route.ts:42-47`, `textOrNull` null-collapse, unshaped `routeParam`) let 100% of mistyped bodies through instead of 400 (docs/audits/2026-12-03-security-asvs.md SEC-09) | strict-shape rejects with 400 on wrong types/array bodies/malformed ids, with tests per case |
