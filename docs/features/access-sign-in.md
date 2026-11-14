# Sign in, first password change, home screen, and screen access

Sign in opens the app with a phone number and a password. A first sign-in forces a new password before any screen appears. A locked account stays locked until the Director unlocks it on the employee list. Once inside, `/` lists the screens the signed-in employee may open, the sidebar repeats them, and a screen outside the employee's role shows a refusal instead of data.

## Sub-features

- `signin-credentials` signs an employee in with `Số điện thoại` and `Mật khẩu`, and refuses with `Sai số điện thoại hoặc mật khẩu`, `Tài khoản đã bị khoá`, or `Tài khoản đã ngưng hoạt động`.
- `signin-first-change` sends every seeded or newly hired employee to `/change-password` and keeps every other route closed until the new password is saved.
- `signin-lockout` locks an account after five wrong passwords in a row; the correct password is refused with `Tài khoản đã bị khoá` until the account is unlocked.
- `signin-unlock` lets the Director unlock one locked employee from that employee's row on `Nhân viên`, after which the row shows `Hoạt động` and the unlock strip reads `Đã mở khoá`.
- `home-cards` opens `/` on the employee's own name and role, with one card per screen that role holds; a screen with no route yet is a greyed card that cannot be clicked, and the sidebar lists only the cards that are links.
- `home-sidebar` lists the same screens in the sidebar for every inner screen and holds `Đăng xuất` in the footer.
- `screen-refusal` shows `Không có quyền` and a `←` control labelled `Về trang chủ` when an employee opens a route outside their role, and renders none of that screen's data.

## How to get to it (user POV)

- Open `/sign-in` while signed out: the `Đăng nhập` form with `Số điện thoại`, `Mật khẩu`, and the `Đăng nhập` button.
- After a temporary password, land on `/change-password`: `Bạn phải đổi mật khẩu trước khi tiếp tục`, the fields `Mật khẩu hiện tại`, `Mật khẩu mới`, `Xác nhận mật khẩu mới`, and the `Đổi mật khẩu` button.
- After signing in, land on `/`: the employee's name as the heading, the role underneath, and one card per screen. Each card opens that screen.
- On `Nhân viên` (`Danh mục` → `Nhân viên`), a locked row shows `Bị khóa` and, for the Director only, a `Mở khóa` button labelled `Mở khoá tài khoản`.
- Any sidebar item opens its screen; `Đăng xuất` in the sidebar footer returns to `/sign-in`.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- The five seeded employees exist and still carry their temporary password (`first-sign-in.spec.ts` reseeds them in its own isolated run).

- **Anonymous sign-in screen.** Open `/sign-in` with no session. Run `node scripts/control-v3.mjs open /sign-in --phone none`. It reports the screen `Đăng nhập`, and the form renders `Số điện thoại`, `Mật khẩu`, and `Đăng nhập`. This form carries no `data-testid`: drive it by field label.
- **First sign-in and forced password change.** Sign in with a seeded phone and its temporary password, try to open another route, then save a new password on `/change-password` and land on `/`. Run `pnpm test:e2e tests/e2e/first-sign-in.spec.ts`.
- **Lockout.** Submit five wrong passwords, then try the correct one and read `Tài khoản đã bị khoá`. Run `pnpm test:e2e tests/e2e/sign-in-lockout.spec.ts`.
- **Director unlock and role refusal.** Lock an employee, open `Danh mục` → `Nhân viên` as Director, unlock the row, and confirm `Đã mở khoá`; then open `/catalog` as `Thủ kho` and read the refusal. Run `pnpm test:e2e tests/e2e/catalog-screen-access.spec.ts`. The employee tab, with the unlock section and the `Mở khóa` action, is captured with `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-employee`.
- **Home for one role.** Compare the landing screen of two roles. Run `node scripts/control-v3.mjs open / --phone 0901000004` and then `node scripts/control-v3.mjs open / --phone 0901000001`. `Kinh doanh` lands on four cards (`Danh mục`, `Xin giá`, `Đơn hàng`, `Công và lương`); `Thủ kho` lands on `Công và lương` plus the greyed `Kho tại xưởng`. Both report the employee's own name as the screen, because `/` has no fixed title.
- **Proof.** Capture the anonymous sign-in form and the employee tab under `test-results/evidence/`, and keep the PNG plus ARIA pair for each role you compared on `/`.

## Gotchas

- The dev server signs a visitor in as the Director on every route except `/sign-in`. Always pass `--phone none` to inspect the sign-in screen, or `--phone <number>` to inspect another role, and do not read a Director screen as a public one.
- `/` has no screen title of its own: its heading is the employee's name, so any route audit that reads headings reports a person's name there (`maintain` shows `home` as the declared label and the person as the screen).
- Only the Director sees `Mở khóa` (`unlock-account`). `Kế toán` and `Quản lý xưởng` can hire, change a role, and offboard on the same tab, but a locked row shows `—` where the unlock button would be.
- A role whose screen has no route receives a card with `aria-disabled="true"` and no link; it is visible on `/` and absent from the sidebar. `Sản xuất` is the current example for the Director.
- The refusal screen's way back is an arrow `←` whose accessible name is `Về trang chủ`, not link text. Address it by `screen-refusal-back`.
- Signing out is a form submit in the sidebar footer, so a saved session from `control-v3 session` still belongs to the role it was minted for until it expires.
