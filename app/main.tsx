import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import {
  HomePage,
  InventoryPage,
  inventoryAction,
  ShellLayout,
  shellLoader,
  SignInPage,
  signInAction,
  signOutAction,
} from "../src/modules/access/public.ts";

const router = createBrowserRouter([
  { path: "/sign-in", Component: SignInPage, action: signInAction },
  {
    path: "/",
    Component: ShellLayout,
    loader: shellLoader,
    action: signOutAction,
    children: [
      { index: true, Component: HomePage },
      { path: "inventory", Component: InventoryPage, action: inventoryAction },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
