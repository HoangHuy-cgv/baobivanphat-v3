import type { RouteObject } from "react-router";

import "./public.css";

export const routes: RouteObject[] = [
  {
    path: "quotations",
    lazy: () =>
      import("./views/QuotationPage.tsx").then((module) => ({
        Component: module.default,
        loader: module.quotationLoader,
        action: module.quotationAction,
      })),
  },
  {
    path: "sales",
    lazy: () =>
      import("./views/SalesPage.tsx").then((module) => ({
        Component: module.default,
        loader: module.salesLoader,
        action: module.salesAction,
      })),
  },
];
