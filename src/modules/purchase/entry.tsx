import type { RouteObject } from "react-router";

import "./public.css";
import PurchasePage, { purchaseAction, purchaseLoader } from "./views/PurchasePage.tsx";

export const routes: RouteObject[] = [
  { path: "purchase", Component: PurchasePage, loader: purchaseLoader, action: purchaseAction },
];
