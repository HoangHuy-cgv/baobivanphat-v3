import type { RouteObject } from "react-router";

import "./public.css";
import CatalogPage, { catalogAction, catalogLoader } from "./views/CatalogPage.tsx";

export const routes: RouteObject[] = [
  { path: "catalog", Component: CatalogPage, loader: catalogLoader, action: catalogAction },
];
