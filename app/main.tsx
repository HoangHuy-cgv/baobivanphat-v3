import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import {
  HomePage,
  homeLoader,
  InventoryPage,
  inventoryAction,
  SignInPage,
  signInAction,
  signOutAction,
} from "../src/modules/access/public.ts";

const router = createBrowserRouter([
  { path: "/", Component: HomePage, loader: homeLoader, action: signOutAction },
  { path: "/sign-in", Component: SignInPage, action: signInAction },
  { path: "/inventory", Component: InventoryPage, action: inventoryAction },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
