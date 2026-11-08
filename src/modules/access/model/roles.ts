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
  "me",
  "catalog",
  "sales",
  "purchase",
  "production",
  "inventory",
  "money",
] as const;

export type ScreenCode = (typeof SCREEN_CODES)[number];

export const SCREEN_LABEL: Record<ScreenCode, string> = {
  me: "Công và lương",
  catalog: "Danh mục",
  sales: "Bán hàng",
  purchase: "Mua hàng",
  production: "Sản xuất",
  inventory: "Kho",
  money: "Tài chính",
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
  me: EVERY_ROLE,
  catalog: ["director", "workshop_manager", "accountant"],
  sales: ["director", "workshop_manager", "sales", "accountant"],
  purchase: ["director", "accountant"],
  production: ["director", "workshop_manager", "technician"],
  inventory: ["director", "accountant", "warehouse"],
  money: ["director", "accountant"],
};

export function canOpenScreen(role: Role, screen: ScreenCode): boolean {
  return (SCREEN_ACCESS[screen] as readonly Role[]).includes(role);
}
