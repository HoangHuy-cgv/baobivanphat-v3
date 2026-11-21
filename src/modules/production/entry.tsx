import type { RouteObject } from "react-router";

import "./public.css";
import ProductionPage, { productionAction, productionLoader } from "./views/ProductionPage.tsx";

export const routes: RouteObject[] = [
  { path: "production", Component: ProductionPage, loader: productionLoader, action: productionAction },
];
