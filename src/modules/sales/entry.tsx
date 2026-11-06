import type { RouteObject } from "react-router";

import SalesPage, { salesAction, salesLoader } from "./views/SalesPage.tsx";

export const routes: RouteObject[] = [
  { path: "sales", Component: SalesPage, loader: salesLoader, action: salesAction },
];
