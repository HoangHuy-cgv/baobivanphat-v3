import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router";

import { apiFetch } from "../src/modules/platform/public.ts";

import "../src/modules/platform/public.css";

type ShellRoute = {
  Component: RouteObject["Component"];
  loader?: RouteObject["loader"];
  action?: RouteObject["action"];
};

type ScreenModule = {
  publicRoutes?: RouteObject[];
  shell?: ShellRoute;
  routes?: RouteObject[];
};

const modules = Object.entries(
  import.meta.glob<ScreenModule>("../src/modules/*/entry.tsx", { eager: true }),
)
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([, module]) => module);

const shell = modules.find((module) => module.shell !== undefined)?.shell;
if (shell === undefined) throw new Error("no module owns the shell route");

if (import.meta.env.DEV && location.pathname !== "/sign-in") {
  await apiFetch("/api/dev/session", { method: "POST" }).catch(() => null);
}

const router = createBrowserRouter([
  ...modules.flatMap((module) => module.publicRoutes ?? []),
  {
    path: "/",
    Component: shell.Component,
    loader: shell.loader,
    action: shell.action,
    children: modules.flatMap((module) => module.routes ?? []),
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
