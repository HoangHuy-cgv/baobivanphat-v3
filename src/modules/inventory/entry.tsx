import type { RouteObject } from "react-router";

import "./public.css";

export const routes: RouteObject[] = [
  {
    path: "inventory",
    lazy: () =>
      import("./views/InventoryPage.tsx").then((module) => ({
        Component: module.default,
        loader: module.inventoryLoader,
      })),
  },
  {
    path: "blowing-inventory",
    lazy: () =>
      import("./views/InventoryPage.tsx").then((module) => ({
        Component: module.BlowingInventoryPage,
        loader: module.blowingInventoryLoader,
      })),
  },
];
