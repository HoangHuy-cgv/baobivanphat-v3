import type { RouteObject } from "react-router";

import "./public.css";
import InventoryPage, { inventoryLoader } from "./views/InventoryPage.tsx";

export const routes: RouteObject[] = [
  { path: "inventory", Component: InventoryPage, loader: inventoryLoader },
];
