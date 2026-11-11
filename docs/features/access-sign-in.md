# Sign in, lockout, and account unlock

Sign in lets an employee access the app using a phone number and password, requires replacing a temporary password on first sign-in, locks an account after five failed attempts, and lets the Director unlock locked employees from the employee list.

## Sub-features

- `signin-first-change` redirects newly seeded or newly hired employees to replace their temporary password before viewing any screen.
- `signin-lockout` locks an account after five wrong passwords in a row and rejects further sign-ins until unlocked.
- `signin-unlock` lets the Director unlock a locked employee in one click on the `Nhân viên` tab.
- `screen-entitlement` displays the refusal view (`Không có quyền`) with a `Về trang chủ` link when an employee opens a route outside their role.

## How to get to it (user POV)

- Open `/sign-in`, enter `Số điện thoại` and `Mật khẩu`, then choose `Đăng nhập`.
- When prompted with `Bạn phải đổi mật khẩu trước khi tiếp tục` at `/change-password`, fill `Mật khẩu hiện tại`, `Mật khẩu mới`, and `Xác nhận mật khẩu mới`, then choose `Đổi mật khẩu`.
- As Director (`0901000003`), open `Danh mục` (`/catalog`), choose tab `Nhân viên`, and choose `Mở khoá tài khoản` on a locked row.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Seeded employees exist (`0901000001` Kho, `0901000002` Kế toán, `0901000003` Giám đốc).

- **Open sign-in screen.** Navigate anonymously to `/sign-in`. Run `node scripts/control-v3.mjs open /sign-in --phone none`. The `Đăng nhập` form renders `Số điện thoại` (`sign-in-phone`) and `Mật khẩu` (`sign-in-password`).
- **First sign-in password change.** Sign in with the temporary password, attempt navigation before changing password (blocked), submit the new password on `/change-password`, and land on `/`. Run `pnpm test:e2e tests/e2e/first-sign-in.spec.ts`.
- **Lockout and Director unlock.** Submit five wrong passwords, confirm the sixth attempt with the valid password refuses with `Tài khoản đã bị khoá`, then unlock as Director on `/catalog` tab `Nhân viên`. Run `pnpm test:e2e tests/e2e/sign-in-lockout.spec.ts`. The locked badge clears, `Đã mở khoá` appears, and the employee signs in again.
- **Screen entitlement refusal.** Open `/catalog` as Kho (`0901000001`). Run `pnpm test:e2e tests/e2e/catalog-screen-access.spec.ts`. The page displays `Không có quyền` (`screen-refusal`) and `Về trang chủ` (`screen-refusal-back`) without showing catalog rows.
- **Proof.** Capture the anonymous sign-in form and the employee tab. Run `node scripts/control-v3.mjs snapshot /sign-in --phone none` and `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-employee`.

## Gotchas

- The local dev server automatically signs in as Director on non-`/sign-in` URLs when no cookie is present; always pass `--phone none` to inspect `/sign-in` or `--phone <number>` when testing another role.
- Only the Director sees the `Mở khoá tài khoản` action (`employee-unlock`); Kế toán and Quản lý sản xuất can view and hire employees but cannot unlock locked accounts.
