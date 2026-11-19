import type { ScreenCode } from "../model/roles.ts";

export const SCREEN_PATH: Partial<Record<ScreenCode, string>> = {
  catalog: "/catalog",
  quotations: "/quotations",
  sales: "/sales",
  purchase: "/purchase",
  inventory: "/inventory",
  money: "/money",
  blowing: "/blowing",
};
