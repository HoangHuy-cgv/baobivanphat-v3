# Open work

One row per item. The middle column is the fact that makes it open, with a number. Delete a row when
its proof lands; do not mark a row done.

| Item | Open because | Proof it closed |
| :--- | :--- | :--- |
| SEC-05 (P2): no password policy + one hardcoded temp/seed/dev password | 0 min-length/complexity checks in `src/` and the same `VanPhat!2026` password in 3 files (`employee-master.ts:26`, `seed.ts:14`, `dev-session.ts:17`) (docs/audits/2026-12-03-security-asvs.md SEC-05) | server-side password policy enforced on set/change + per-user random temp passwords, with weak-password test asserting 400 |
| SEC-06 (P2): unlock + password-clear missing from change_log | 2 privileged events (`unlock_locked_account`, must-change clearance) write 0 `change_log` rows while create/role/deactivate each write 1 (docs/audits/2026-12-03-security-asvs.md SEC-06) | `recordChange` rows for unlock and must-change-cleared events, with test asserting the rows exist |
| SEC-08 (P2): money `===deny` vs `!==allow` inconsistency | 4 transfer/refund call sites (`board.ts:14`, `refunds.ts:93`, `transfers.ts:48,85,97`) use `=== "deny"`, so 1 future `scoped` matrix entry would silently grant (docs/audits/2026-12-03-security-asvs.md SEC-08) | uniform `!== "allow"` on all money handlers, with a matrix test asserting deny-by-default for unlisted roles |
| SEC-09 (P2): silent input coercion instead of 400 | 3 coercion sites (`readBody` `{}` fallback at `platform/route.ts:42-47`, `textOrNull` null-collapse, unshaped `routeParam`) let 100% of mistyped bodies through instead of 400 (docs/audits/2026-12-03-security-asvs.md SEC-09) | strict-shape rejects with 400 on wrong types/array bodies/malformed ids, with tests per case |
