# Sign in (Đăng nhập)

The only anonymous screen that matters: phone number plus password, lockout after repeated failures, and a forced password change on first access. Proving specs: `tests/e2e/first-sign-in.spec.ts`, `tests/e2e/sign-in-lockout.spec.ts`.

## Sub-features

- `sign-in-form` sign in with phone number and password ([roles.md §2](../../../docs/business/roles.md)).
- `sign-in-lockout` five wrong passwords lock the account and the next correct password is refused; the director unlocks it ([roles.md §2](../../../docs/business/roles.md)).
- `sign-in-first-change` first access requires a password change before any other screen opens ([glossary.md §18](../../../docs/business/glossary.md)).

## How to get to it (user POV)

- Open `/sign-in` with no session; type the phone number and password and submit.
- A first-time account lands on `/change-password` after its first sign-in and must set a new password before any other screen opens.

## Driving it with control-v3

Preconditions:

- The app is served at `http://localhost:5173` and `control-v3 doctor` exits `0` with `usable` true.
- No session exists for the run (`--phone none` drives anonymously).

- Open the anonymous screen: `node scripts/control-v3.mjs open /sign-in --phone none --expect-heading "Đăng nhập"` — exits `0`, lands on Đăng nhập with an anonymous session (measured 2026-12-01).
- Prove lockout and first-password-change through the form, as `first-sign-in.spec.ts` and `sign-in-lockout.spec.ts` do; a dev session cannot prove them.
- Drive the forced password change as a first-time user: sign in with the issued phone number and temporary password, land on `/change-password`, fill current, new, and confirm password, submit, and land on `/sales` (roles without `/sales` access fall back to their first available screen, or a greeting when they have none); `first-sign-in.spec.ts` proves the full round trip including the second sign-in with the new password.
- **Proof.** Capture the anonymous screen and the post-change landing: `snapshot /sign-in --phone none` plus the `first-sign-in.spec.ts` CI run for the forced-change round trip; the artifacts show Đăng nhập with no session and the first available screen after the change.

## Gotchas

- A dev session bypasses the form, so it never proves sign-in, lockout, or role rights.
- An inactive employee cannot sign in even with the right password.
- Any signed-in session can open `/change-password`; the server still demands the correct current password, so opening the page proves nothing about the forced first-access flow — only `first-sign-in.spec.ts` does.
