Auth hardening local check — measured 2026-12-12 (Asia/Saigon) by coder evidence-fix session
Head tested: 33152941c697b3b3c7f4b1191eadece776d592ae
  (6 auth findings landed at ed787f094674d49f153e5ac7c6c0f2a4608c96d2; 3315294 is the e2e-spec follow-up only)
Command: pnpm vitest run src/modules/access/service/employee-master.test.ts src/modules/access/service/sign-in.test.ts src/modules/access/service/unlock.test.ts src/modules/platform/routes.test.ts api/auth-routes.test.ts
Result: Test Files 5 passed (5) · Tests 32 passed (32) · exit=0
Note: full gate (pnpm check) runs as the CI check job on PR #476; the earlier author session reported pnpm check 17/17 at ed787f0 (164 files, 1569 passed), recorded in the superseded .audit/auth-fix/local-check.log which CI cannot see because .audit/ is gitignored — this docs/proof copy is the durable artifact.
Retrigger note: evidence run 48927834365 (body-edit trigger, head babbde1) = SUCCESS 'evidence OK'; the synchronize-triggered run on the same head carried the pre-edit body and failed on the old .audit path. This commit exists so every gate on the final head uses the corrected body + artifact.
