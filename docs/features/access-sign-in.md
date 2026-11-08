# Sign in, lockout, and account unlock

Sign in lets an employee enter the app with a phone number and password, forces a password change on first sign-in, locks the account after five wrong passwords, and lets the Director unlock a locked account from the employee catalog.

## Sub-features

- `signin-first-change` blocks navigation on a newly hired or seeded employee until the temporary password is changed.
- `signin-lockout` locks the account on the fifth consecutive wrong password and refuses even the right password on the sixth attempt.
- `signin-unlock` lets the Director unlock a locked employee in one click on the employee tab.
- `screen-entitlement` shows the refusal screen (`Không có quyền`) when a role navigates to a screen outside its entitlement.

## How to get to it (user POV)

- Open `/sign-in` in the browser to enter `Số điện thoại` and `Mật khẩu`, then choose `Đăng nhập`.
- When prompted with `Bạn phải đổi mật khẩu trước khi tiếp tục` at `/change-password`, fill `Mật khẩu hiện tại`, `Mật khẩu mới`, and `Xác nhận mật khẩu mới`, then choose `Đổi mật khẩu`.
- As Director (`0901000003`), open `/catalog`, choose tab `Nhân viên` (`catalog-tab-employee`), and choose `Mở khoá tài khoản` (`employee-unlock`) on a locked row.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Seeded employees exist (`0901000001` Warehouse, `0901000002` Accountant, `0901000003` Director).

- **Open sign-in screen.** Navigate anonymously to `/sign-in`. Run `node scripts/control-v3.mjs open /sign-in --phone none`. The `Đăng nhập` form appears with `Số điện thoại` (`sign-in-phone`) and `Mật khẩu` (`sign-in-password`).
- **First sign-in password change.** Sign in with a fresh temporary password and complete `/change-password`. Run `pnpm test:e2e tests/e2e/first-sign-in.spec.ts`. Before changing the password, `/api/access/me` refuses with `must_change_password`; after submitting `Đổi mật khẩu`, the employee lands on their home screen.
- **Lockout after five failures and Director unlock.** Submit five wrong passwords, verify the sixth attempt with the right password is refused with `Tài khoản đã bị khoá`, then unlock as Director on `/catalog` tab `Nhân viên`. Run `pnpm test:e2e tests/e2e/sign-in-lockout.spec.ts`. The locked badge disappears, `Đã mở khoá` appears, and the employee signs in with their password.
- **Screen entitlement refusal.** Open `/catalog` as Warehouse (`0901000001`). Run `pnpm test:e2e tests/e2e/catalog-screen-access.spec.ts`. The page renders `screen-refusal` (`Không có quyền`) with `Về trang chủ` (`screen-refusal-back`) and zero catalog rows.
- **Proof.** Capture the sign-in screen and employee unlock tab. Run `node scripts/control-v3.mjs snapshot /sign-in --phone none` and `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-employee`. Both PNG and ARIA JSON artifacts are written under `test-results/evidence/control-v3/`.

## Gotchas

- In `pnpm dev`, `app/main.tsx` auto-opens a dev session unless the URL is `/sign-in`. Pass `--phone none` on `/sign-in` when inspecting the unauthenticated form with `control-v3`.
- Only the Director sees `Mở khoá tài khoản` (`employee-unlock`); Accountant and Workshop Manager can view and hire employees on the `Nhân viên` tab but cannot unlock accounts.
