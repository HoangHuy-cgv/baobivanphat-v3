import type { RouteObject } from "react-router";

import "./public.css";
import BlowingPage from "./views/BlowingPage.tsx";
import MoneyPage from "./views/MoneyPage.tsx";
import { blowingAction, blowingLoader, moneyAction, moneyLoader } from "./views/post.ts";

export const routes: RouteObject[] = [
  { path: "money", Component: MoneyPage, loader: moneyLoader, action: moneyAction },
  { path: "blowing", Component: BlowingPage, loader: blowingLoader, action: blowingAction },
];
