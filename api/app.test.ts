import { describe, expect, it } from "vitest";

import { createApp, type ModuleRoutes } from "./app.ts";

const discovered = import.meta.glob<ModuleRoutes>("../src/modules/*/routes.ts", { eager: true });

function mountedRoutes() {
  return createApp(Object.values(discovered)).routes
    .filter((route) => route.method !== "ALL")
    .map((route) => `${route.method} ${route.path}`);
}

describe("mounted routes", () => {
  it("hold no duplicate method and path pair", () => {
    const mounted = mountedRoutes();
    expect(new Set(mounted).size).toBe(mounted.length);
  });
});
