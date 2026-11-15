import type { RouteObject } from "react-router";

import "./public.css";
import QuotationPage, { quotationAction, quotationLoader } from "./views/QuotationPage.tsx";
import SalesPage, { salesAction, salesLoader } from "./views/SalesPage.tsx";

export const routes: RouteObject[] = [
  { path: "quotations", Component: QuotationPage, loader: quotationLoader, action: quotationAction },
  { path: "sales", Component: SalesPage, loader: salesLoader, action: salesAction },
];
