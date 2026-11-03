import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import {
  ChangePasswordPage,
  changePasswordAction,
  HomePage,
  InventoryPage,
  inventoryAction,
  inventoryLoader,
  ShellLayout,
  shellLoader,
  SignInPage,
  signInAction,
  signOutAction,
} from "../src/modules/access/public.ts";
import { CatalogPage, catalogAction, catalogLoader } from "../src/modules/catalog/public.ts";

const router = createBrowserRouter([
  { path: "/sign-in", Component: SignInPage, action: signInAction },
  { path: "/change-password", Component: ChangePasswordPage, action: changePasswordAction },
  {
    path: "/",
    Component: ShellLayout,
    loader: shellLoader,
    action: signOutAction,
    children: [
      { index: true, Component: HomePage },
      { path: "catalog", Component: CatalogPage, loader: catalogLoader, action: catalogAction },
      { path: "inventory", Component: InventoryPage, loader: inventoryLoader, action: inventoryAction },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
