# Security Audit Report — baobivanphat-v3 (ASVS 5.0 L1/L2 + API Security Checklist)

- Repo: HoangHuy-cgv/baobivanphat-v3, canonical `/srv/dev/projects/baobivanphat-v3`
- Audited worktree: `/srv/dev/worktrees/baobivanphat-v3/audit-security-asvs` (fresh from origin/main)
- HEAD SHA: `5c2eefec2a3478b52cbb0169bde707fd58b1b88a` (`fix(csp): allow Cloudflare Web Analytics beacon (#323)`)
- Date: 2026-12-03 (UTC). Frameworks: Hono 4.13.16 API on Cloudflare Workers + D1 + R2, React 19 SPA, better-auth 1.7.15, Drizzle ORM 0.45.4
- Method: READ-ONLY. 4 parallel deep-dives (auth/session, RBAC/IDOR, validation/injection/files, headers/secrets) + direct code inspection. No files modified, no commit, no PR, no deploy, no local dev server started (static verification only).

## Scorecard

| Domain | Applicable | Pass | Partial | Fail | N/A | Domain Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| 1. Authentication & Session | Y | lockout 5x + audit; forced-change gate; dev-bypass prod guard | cookie/session attrs unpinned (better-auth defaults) | No password policy in code; `revokeOtherSessions:false`; no session purge on deactivate | — | 62 |
| 2. Access Control / RBAC & IDOR | Y | Per-handler session+role checks everywhere; sales own-book scoping; money/stock director+accountant only; factory roles denied | — (see P1-02, P2-04/05) | — | Salary module N/A (no salary routes exist) | 82 |
| 3. Input Validation / Injection / Data Integrity | Y | No SQLi (bound placeholders); negative qty/price/amount rejected; mass assignment allowlisted | Silent type-coercion instead of 400 | Double-post TOCTOU on delivery/receipt confirm (P0-01) | — | 70 |
| 4. Files & Storage R2 MEDIA | Y | Upload validation strong (MIME allowlist + magic bytes + UUID key + size) | Coarse read authz (role-gate only, no per-object ownership); no delete/retention; `nosniff` missing on 2 photo endpoints | — | — | 74 |
| 5. Headers / CSP / CORS / Transport | Y | API + static HSTS/nosniff/DENY/Referrer-Policy/CSP; same-origin (no CORS surface); error leakage clean | No Origin/CSRF check on state-changing routes | — | — | 85 |
| 6. Secrets / Config / Logging / Deps | Y | No secrets in repo; `pnpm audit` clean (exit 0); append-only change_log; error codes only | Hardcoded dev/seed passwords; unlock + password-clear not in change_log; better-auth 1.7.15 → 1.7.29 behind | — | — | 80 |

**Overall: 76/100 — NO-GO (conditional).** Ship-blockers: 1 P0 + 3 P1 below. Re-audit the 4 fixes, then GO.

## Findings register (ranked)

### P0 — ship-blocker

| ID | Severity | ASVS | Location | Finding + exploit | Evidence | Fix |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| SEC-01 | P0 | ASVS 11 (business logic) | `src/modules/sales/service/deliveries.ts:349-451` (`confirmDelivery`), `src/modules/supply/service/purchase-order-receipts.ts:240-263`, `src/modules/purchase/service/receipts.ts:104-122` | Double-post TOCTOU: `state==="delivery_draft"` check then `update ... set state='delivery_done' where id=?` with NO `AND state='delivery_draft'` and no idempotency key. Replay `POST /api/inventory/deliveries/:id/confirm` concurrently x2 → duplicate `stock_ledger_entry` + double stock decrement / double financial posting. | `evidence/uploads-xss.txt`, code lines cited | Conditional write (`WHERE id=? AND state='delivery_draft'`, assert 1 row changed) + Idempotency-Key on confirm/post endpoints |

### P1 — fix before prod promotion

| ID | Severity | ASVS | Location | Finding + exploit | Evidence | Fix |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| SEC-02 | P1 | ASVS 3 (session mgmt) | `src/modules/access/service/session.ts:7-16`, `employee.ts:69-85` + `readMe (:38-66)`, `access/routes.ts:25-34` | Deactivated employee keeps a valid session: `resolveEmployeeSession` never checks `status`; `GET /api/access/me` and `POST /api/auth/change-password` (unguarded `/api/auth/*`) never consult status. Deactivated user with live cookie keeps reading screens and can rotate the credential password. | `evidence/route-authz-matrix.txt`, `evidence/auth-session-grep.txt` | Add `status==="active"` predicate in `readEmployeeByUserId` (single choke point) |
| SEC-03 | P1 | ASVS 3.3 (revocation) | `src/modules/access/views/ChangePasswordPage.tsx:21` (`revokeOtherSessions: false`); `employee-master.ts:202-224` (`deactivateEmployeeMaster` only flips status, never deletes `session` rows) | No session revocation on password change or deactivation: stolen/other sessions survive both events. | `evidence/auth-session-grep.txt` | `revokeOtherSessions:true` on change-password; delete `session` rows for userId on deactivate (+ on explicit admin reset) |
| SEC-04 | P1 | ASVS 4 (access ctrl / CSRF) | All state-changing routes, e.g. `access/routes.ts:19-23,37-83`, `sales/money/purchase/catalog/production/inventory/routes.ts` (POST/PATCH/PUT/DELETE); app relies on SameSite default which is unpinned (`platform/service/auth.ts:24-32` sets no cookie options) | No Origin/Host check, no CSRF token, no `hono/csrf` on any app route. Cross-site simple-request POST is possible if the session cookie is ever sent Lax/cross-site. | `evidence/headers-config.txt` (no CSRF middleware in `api/app.ts`) | Origin+Host match middleware on `/api/*` unsafe methods (same-origin SPA makes this cheap), pin `sameSite`/`secure` in better-auth config |

### P2 — harden next

| ID | Severity | ASVS | Location | Finding + exploit | Evidence | Fix |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| SEC-05 | P2 | ASVS 2.1 (password security) | `access/service/employee-master.ts:26`, `seed.ts:14`, `dev-session.ts:17` (`="VanPhat!2026"` x3); no `minLength/validatePassword` anywhere in `src/` | No enforceable password policy (better-auth defaults only); one hardcoded temp/seed/dev password for every account (forced-change + dev-scope mitigate). | `evidence/auth-session-grep.txt` | Enforce min-length/complexity server-side; generate per-user random temp passwords; deduplicate constant |
| SEC-06 | P2 | ASVS 9.1 (audit) | `access/service/unlock.ts:23-44`, `access/service/password.ts:38-43`, `platform/model/change-log.ts:1-23` | Privileged `unlock_locked_account` and forced-password-clear leave no `change_log` row (only `sign_in_attempt`), inconsistent with create/role/deactivate audit. | code lines cited | `recordChange` for unlock + must-change-cleared events (or document equivalent) |
| SEC-07 | P2 | ASVS 4.1 / 13 (API/media) | `sales/service/uploads.ts:97-101`, `purchase/service/uploads.ts:52-55`, `inventory/service/uploads.ts:54-59` | Media reads are role-gate only, no per-order/per-customer ownership (`uploadedBy` written, never read on GET). Any sales-open role can fetch any `design-file-<uuid>`; leaked key = bearer token for any authenticated employee. Plus: zero `MEDIA.delete`, R2 permanent by design (`docs/business/flow.md:125`); purchase/inventory photo reads miss `nosniff` + `content-disposition` that sales has (`sales/uploads.ts:104-111`). | `evidence/uploads-xss.txt` | Bind key→order and check `ownOrder` on read (or sign URLs); add retention/delete job; copy sales hardening headers to the other two readers |
| SEC-08 | P2 | ASVS 4.1 | `money/service/board.ts:14`, `refunds.ts:93`, `transfers.ts:48,85,97` use `=== "deny"` vs strict `!== "allow"` elsewhere | `can()` returns `allow\|deny\|scoped`; a future `scoped` matrix entry on transfer/refund actions would silently grant scoped roles. No current escalation (verified zero `scoped` entries on those actions). | code lines cited | Uniform `!== "allow"` |
| SEC-09 | P2 | ASVS 5.1 (input) | `platform/route.ts:42-47` (`readBody` `{}` fallback), `platform/model/text.ts:1-3` + clones (`textOrNull` null-collapse), `platform/route.ts:49-52` (`routeParam` no format check) | Malformed JSON/array body becomes `{}` and reaches domain validators; wrong types (e.g. `proofPhotoKey:12345`) collapse to `null` instead of 400; unshaped `:id` allows enumeration oracle. Fails closed (safe) but noisy + bypasses type gates. | code lines cited | Strict-schema reject (400 on wrong type), keep photo-key required-ness explicit |
| SEC-10 | P2 | ASVS 2.3 (authenticator) | `purchase/service/uploads.ts:16-23`, `inventory/service/uploads.ts:18-25` sniffers lack length guards (vs sales `uploads.ts:26-46` guarded); all three buffer full body before size check (`sales/uploads.ts:71-77`, `purchase/uploads.ts:28-31`) | `content-length` spoofable/omittable (`NaN>limit===false` skips early 413); 50 MiB body buffered then 413 — memory/CPU amplification. OOB sniff safely rejects today. | `evidence/uploads-xss.txt` | Guard lengths uniformly; enforce declared-length mismatch → 400/413 before buffering (or stream) |

### P3 — hygiene

| ID | Severity | ASVS | Location | Finding + exploit | Evidence | Fix |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| SEC-11 | P3 | ASVS 14.4 (front-end) | `purchase/views/PurchaseOrderViewDrawer.tsx:255-256` (`target="_blank"` no `rel`; server URL via `encodeURIComponent`, not exploitable); `sales/service/uploads.ts:48-50` raw `${key}` interpolation (regex-gated, safe) | Inconsistent hardening only. | `evidence/uploads-xss.txt` | Add `rel="noreferrer"`; use `encodeURIComponent` uniformly |
| SEC-12 | P3 | ASVS 5.1 | `sales/service/uploads.ts:58-64` legacy `design/...` keys bypass storage check; `MediaThumb.tsx:10-12` `/${key}` fallback rendered as `src/href` | Legacy `designFileKey:"javascript:alert(1)"` persists but leading `/` neuters `javascript:`; arbitrary same-origin path rendered as link/img. | code lines cited | Allowlist legacy prefix or migrate keys; validate URL scheme on render |
| SEC-13 | P3 | ASVS 2 (authenticator) | `sign-in.ts:41-64` (inactive→403 vs wrong→401 user-enumeration delta); `ShellLayout.tsx:30-36` logout ignores failure; `check-action` treats `scoped` as deny (info-oracle, strict-safe) | Minor oracles only; no hash/stack leak (verified: `onError` → generic 500, errors are codes). | `evidence/headers-config.txt` | Uniform 401 pre-auth; check logout result; document `scoped` semantics |
| SEC-14 | P3 | ASVS 1.14 (deps) | `package.json`: better-auth 1.7.15 (latest 1.7.29), hono 4.13.16 (latest 4.13.23); `cf 1.0.0-beta.27` | `pnpm audit --prod` clean (exit 0); lockfile pinned; gap is patch-level only. | `evidence/pnpm-audit.txt` | Bump better-auth/hono; Dependabot/renovate for CI |

## What is PASS (kept, do not regress)

- Lockout: 5 consecutive `wrong_password` → 423 (`lockout.ts`, `attempt.ts`, `sign-in.ts:41-44`) + audit rows + director-only unlock.
- Forced password change: `mustChangePassword` default true, `passwordGuard` 409 gate on every `/api/*` prefix (test-enforced in `api/app.test.ts:27-35`), new/seeded staff flagged.
- DEV bypass prod guard: `cloudflare.config.ts:25-27` dev-only binding; `dev-session.ts:20` exact-string `!== "1"` → 404; `/api/dev/seed` needs `x-seed-key` + `hasImportMarker` 409.
- RBAC breadth: every employee route 401s without session and 403s without role/action; sales own-book (`ownOrder`) on orders/quotations/partners; money/stock/supplier-prices director+accountant only; factory roles denied by default.
- SQLi: Drizzle bound placeholders only; `sql``` static CHECKs; interpolated SQL only in `*.test.ts`.
- Uploads: MIME allowlist + magic-byte sniff + server-side UUID keys + 5/10 MiB caps + `head()` existence + key-regex on read.
- Headers: HSTS/nosniff/DENY/Referrer-Policy/Permissions-Policy/CSP on API (`api/app.ts:7-23`) and static (`public/_headers:3-9`); same-origin ⇒ no CORS surface.
- Errors/logging: generic 500, code-only client errors, `console.error` server-side only, no credential logging.
- Audit trail: append-only `change_log` (DB triggers block UPDATE/DELETE) across catalog/sales/cash/supply sensitive writes.
- XSS: zero `dangerouslySetInnerHTML`/`innerHTML`; React escaping throughout.

## What could not be verified

- Live `Set-Cookie` attributes (HttpOnly/Secure/SameSite) and session TTL: inherited from better-auth 1.7.15 defaults, not pinned in code — confirm via deployed response headers (no local server started per constraints; port 5181 untouched).
- Better-auth internal CSRF/origin handling for `/api/auth/*` passthrough: library behavior, not in repo.
- Rate limiting / WAF on `/api/auth/*`: no in-repo limiter; assumed platform layer — confirm Cloudflare rules.
- R2 bucket exposure (public vs private): code always proxies via authenticated handlers (no public URLs found), bucket policy not inspectable read-only.
- Concurrent double-post reproduction: static finding; needs isolated staging replay (not run — would need a live instance).

## Artifacts

- `backlog-rows.md` (paste-ready BACKLOG rows for SEC-01…SEC-10)
- `evidence/route-authz-matrix.txt` — all routes with declared access (150 lines)
- `evidence/auth-session-grep.txt` — bypass/password/lockout/flag sites
- `evidence/headers-config.txt` — API SECURITY_HEADERS + `_headers` + env block
- `evidence/uploads-xss.txt` — upload limits/keys/sniff checks + XSS sink grep (clean)
- `evidence/pnpm-audit.txt` — `pnpm audit --prod` (exit 0, no vulns)
- `evidence/route-authz-matrix.txt`, `evidence/commands-verify.txt` — exact commands + exit codes, clean-tree proof
