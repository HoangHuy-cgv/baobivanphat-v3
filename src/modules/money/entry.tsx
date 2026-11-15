import type { RouteObject } from "react-router";

import "./public.css";
import MoneyPage from "./views/MoneyPage.tsx";
import { moneyAction, moneyLoader } from "./views/post.ts";

export const routes: RouteObject[] = [
  { path: "money", Component: MoneyPage, loader: moneyLoader, action: moneyAction },
];
