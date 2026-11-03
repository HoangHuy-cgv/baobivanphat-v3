export { ROLE_LABEL, SCREEN_LABEL } from "../model/roles.ts";

export const LABEL = {
  sign_in: "Đăng nhập",
  sign_out: "Đăng xuất",
  phone_number: "Số điện thoại",
  password: "Mật khẩu",
  wrong_credentials: "Sai số điện thoại hoặc mật khẩu",
  account_locked: "Tài khoản đã bị khoá",
  no_permission: "Không có quyền",
  change_password: "Đổi mật khẩu",
  current_password: "Mật khẩu hiện tại",
  new_password: "Mật khẩu mới",
  confirm_password: "Xác nhận mật khẩu mới",
  must_change_password: "Bạn phải đổi mật khẩu trước khi tiếp tục",
  password_mismatch: "Mật khẩu xác nhận không khớp",
  current_password_wrong: "Mật khẩu hiện tại không đúng",
  change_password_failed: "Không đổi được mật khẩu",
} as const;

export const TERM = {
  back_to_home: "Về trang chủ",
} as const;
