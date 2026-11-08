export { ROLE_LABEL, SCREEN_LABEL } from "../model/roles.ts";

export const LABEL = {
  sign_in: "Đăng nhập",
  sign_out: "Đăng xuất",
  phone_number: "Số điện thoại",
  password: "Mật khẩu",
  wrong_credentials: "Sai số điện thoại hoặc mật khẩu",
  account_locked: "Tài khoản đã bị khoá",
  inactive_employee: "Tài khoản đã ngưng hoạt động",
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

export const EMPLOYEE_LABEL = {
  phone_number: "Số điện thoại",
  employee: "Nhân viên",
  role: "Vai trò",
  status: "Trạng thái",
  action: "Hành động",
  empty: "Không có dữ liệu nhân viên",
  locked: "Bị khóa",
  active: "Hoạt động",
  unlock: "Mở khóa",
  unlock_locked_account: "Mở khoá tài khoản",
  unlock_done: "Đã mở khoá",
  unlock_not_locked: "Tài khoản không bị khoá",
  create_employee: "Thêm nhân viên",
  employee_name: "Tên nhân viên",
  employee_short_name: "Tên thường gọi",
  change_role: "Đổi vai",
  new_role: "Vai mới",
  deactivate_employee: "Cho nghỉ",
  inactive: "Đã ngưng",
  save: "Lưu",
  cancel: "Hủy",
} as const;
