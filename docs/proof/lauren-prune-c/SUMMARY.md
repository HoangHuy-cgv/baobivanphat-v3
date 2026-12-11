# PR-C property test — proof summary

Branch `demo/lauren-prune-C` from `origin/main` (`2be85fc297dd46789c4b21bfdeb008201e061748`), measured in this worktree on 2026-12-11.

## Added properties

- `src/modules/platform/views/read-json.property.test.ts` (100 runs each):
  - `readJson` on non-ok responses throws only `ResponseError` carrying that status, for any body.
  - `readJson` on ok responses resolves the parsed value for any valid JSON body.
  - `tryReadJson` resolves `null` and never throws on malformed bodies, for any status that can carry a body.
  - `tryReadJson` resolves the parsed value on any such status with a valid JSON body.
- `src/modules/catalog/model/bom.test.ts`: quantity format/parse round-trip, and `parseBomLines` only ever throws `BomError` (success invariants on parsed lines).

Statuses 204, 205 and 304 are excluded from the body arbitraries: the `Response` constructor rejects a body for them (verified with `node -e` on this checkout).

## Gates

| Gate                                                 | Result                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------- |
| `pnpm exec vitest run` on the two touched test files | 2 files, 16 passed                                                   |
| `pnpm exec vitest run` including `read-json.test.ts` | 3 files, 20 passed                                                   |
| `pnpm check:fast`                                    | pass (all 14 steps, including typecheck, lint, knip and build)       |
| `node scripts/check.mjs --docs-only`                 | pass (labels, refusal codes, proof logs, features, secret scan, tla) |

## Known gap (not asserted)

The universal form "readJson never throws a non-ResponseError" is false today for an ok response with a malformed body: `response.json()` there rejects with `SyntaxError` (verified with a `node -e` probe on this checkout). The properties above scope the ResponseError guarantee to the non-ok path, which is where `ResponseError` is thrown, and pin `tryReadJson` null-on-malformed instead. No production code changed in this PR.

Unverified: the full unit suite and browser E2E run in GitHub CI on the draft PR (`check:fast` skips the unit suite locally by design).

## CI evidence fix (post-push follow-up)

The `evidence` check failed on this PR: `.github/workflows/evidence.yml`
set `PR_UI=true` for any `src/modules/*/views/` path, including the new
`read-json.property.test.ts`, so the gate demanded a `Trước/Sau` line and a
UI-interaction tick for a test-only PR. Fix: exclude `*.test.*`/`*.spec.*`
files from the UI flag (mirroring check.yml's runtime-file exclusion); real
view files still set `PR_UI=true`. Verified locally: simulated flags
(test-only → `false`, real `.tsx` view → `true`) and
`node scripts/check-pr-evidence.mjs` passes with `PR_UI=false` (exit 0) and
reproduces both CI errors with `PR_UI=true` (exit 1). No production code
changed.

## CI check fix (post-ready follow-up)

The full `check` job failed intermittently on `fc.jsonValue()`: generating
`-0` anywhere in the value made the expectation wrong, because
`JSON.stringify(-0)` is `"0"` and the parsed body is `+0`, while Vitest
distinguishes `-0` from `+0`. Fix: expect the JSON round-trip value
`JSON.parse(body)` in both ok-body properties; the assertion still pins the
exact parsed body. Verified locally: the counterexample reproduced in 5 of
15 targeted runs before the fix and in 0 of 30 runs after. No production
code changed.
