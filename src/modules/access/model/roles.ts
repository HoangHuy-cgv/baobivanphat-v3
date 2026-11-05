export const ROLE_CODES = [
  "director",
  "workshop_manager",
  "accountant",
  "sales",
  "warehouse",
  "technician",
] as const;

export type Role = (typeof ROLE_CODES)[number];

export const ROLE_RANK: Record<Role, number> = {
  director: 1,
  workshop_manager: 2,
  accountant: 3,
  sales: 4,
  warehouse: 4,
  technician: 4,
};

export const ROLE_LABEL: Record<Role, string> = {
  director: "Giám đốc",
  workshop_manager: "Quản lý xưởng",
  accountant: "Kế toán",
  sales: "Kinh doanh",
  warehouse: "Thủ kho",
  technician: "Kỹ thuật",
};

export const SCREEN_CODES = [
  "catalog",
  "sales",
  "purchase",
  "production",
  "inventory",
  "money",
] as const;

export type ScreenCode = (typeof SCREEN_CODES)[number];

export const SCREEN_LABEL: Record<ScreenCode, string> = {
  catalog: "Danh mục",
  sales: "Bán hàng",
  purchase: "Mua hàng",
  production: "Sản xuất",
  inventory: "Kho",
  money: "Tài chính",
};

export const SCREEN_ACCESS: Record<ScreenCode, readonly Role[]> = {
  catalog: ["director", "workshop_manager", "accountant"],
  sales: ["director", "workshop_manager", "sales", "accountant", "warehouse"],
  purchase: ["director", "accountant", "warehouse"],
  production: ["director", "workshop_manager", "technician"],
  inventory: ["director", "accountant", "warehouse"],
  money: ["director", "accountant"],
};

export function canOpenScreen(role: Role, screen: ScreenCode): boolean {
  return (SCREEN_ACCESS[screen] as readonly Role[]).includes(role);
}
