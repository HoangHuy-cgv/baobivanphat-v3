import type { RouteObject } from "react-router";

import ChangePasswordPage, { changePasswordAction } from "./views/ChangePasswordPage.tsx";
import HomePage from "./views/HomePage.tsx";
import MePage from "./views/MePage.tsx";
import InventoryPage, { inventoryAction, inventoryLoader } from "./views/InventoryPage.tsx";
import ShellLayout, { shellLoader, signOutAction } from "./views/ShellLayout.tsx";
import SignInPage, { signInAction } from "./views/SignInPage.tsx";

export const publicRoutes: RouteObject[] = [
  { path: "/sign-in", Component: SignInPage, action: signInAction },
  { path: "/change-password", Component: ChangePasswordPage, action: changePasswordAction },
];

export const shell = {
  Component: ShellLayout,
  loader: shellLoader,
  action: signOutAction,
} satisfies RouteObject;

export const routes: RouteObject[] = [
  { index: true, Component: HomePage },
  { path: "luong", Component: MePage },
  { path: "inventory", Component: InventoryPage, loader: inventoryLoader, action: inventoryAction },
];
