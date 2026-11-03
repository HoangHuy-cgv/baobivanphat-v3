import type { ScreenCode } from "../model/roles.ts";

export const SCREEN_PATH: Partial<Record<ScreenCode, string>> = {
  catalog: "/catalog",
  inventory: "/inventory",
};
