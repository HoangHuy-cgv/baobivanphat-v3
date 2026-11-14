export const ROLE_CODES = [
  "director",
  "workshop_manager",
  "accountant",
  "sales",
  "warehouse",
  "technician",
  "worker",
] as const;

export type Role = (typeof ROLE_CODES)[number];

export function parseRoleCode(value: unknown): Role {
  const found = ROLE_CODES.find((role) => role === value);
  if (found === undefined) throw new Error(`${String(value)} is not a role`);
  return found;
}

export const ASSIGNABLE_ROLES: readonly Role[] = [
  "workshop_manager",
  "accountant",
  "sales",
  "warehouse",
  "technician",
  "worker",
];

export const ROLE_RANK: Record<Role, number> = {
  director: 1,
  workshop_manager: 2,
  accountant: 3,
  sales: 4,
  warehouse: 5,
  technician: 5,
  worker: 5,
};

export const ROLE_LABEL: Record<Role, string> = {
  director: "Giám đốc",
  workshop_manager: "Quản lý xưởng",
  accountant: "Kế toán",
  sales: "Kinh doanh",
  warehouse: "Thủ kho",
  technician: "Kỹ thuật",
  worker: "Công nhân",
};

export const SCREEN_CODES = [
  "catalog",
  "quotations",
  "sales",
  "inventory",
  "production",
  "money",
  "luong",
  "floor_inventory",
  "floor_job",
] as const;

export type ScreenCode = (typeof SCREEN_CODES)[number];

export const SCREEN_LABEL: Record<ScreenCode, string> = {
  luong: "Công và lương",
  catalog: "Danh mục",
  quotations: "Xin giá",
  sales: "Đơn hàng",
  inventory: "Kho & Mua hàng",
  production: "Sản xuất",
  money: "Tài chính",
  floor_inventory: "Kho tại xưởng",
  floor_job: "Công đoạn máy",
};

const EVERY_ROLE: readonly Role[] = [
  "director",
  "workshop_manager",
  "accountant",
  "sales",
  "warehouse",
  "technician",
  "worker",
];

export const SCREEN_ACCESS: Record<ScreenCode, readonly Role[]> = {
  luong: EVERY_ROLE,
  catalog: ["director", "workshop_manager", "accountant", "sales"],
  quotations: ["director", "workshop_manager", "sales", "accountant"],
  sales: ["director", "workshop_manager", "sales", "accountant"],
  inventory: ["director", "accountant"],
  production: ["director", "workshop_manager"],
  money: ["director", "accountant"],
  floor_inventory: ["warehouse"],
  floor_job: ["technician"],
};

export function canOpenScreen(role: Role, screen: ScreenCode): boolean {
  return (SCREEN_ACCESS[screen] as readonly Role[]).includes(role);
}
