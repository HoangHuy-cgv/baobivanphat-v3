import { describe, expect, it } from "vitest";

import { optionalText } from "../src/modules/catalog/public.ts";
import {
  isInputError,
  unauthorizedResponse,
} from "../src/modules/platform/public.ts";

import { createApp, type ModuleRoutes } from "./app.ts";

const discovered = import.meta.glob<ModuleRoutes>(
  "../src/modules/*/routes.ts",
  { eager: true },
);

function mountedRoutes() {
  return createApp(Object.values(discovered))
    .routes.filter((route) => route.method !== "ALL")
    .map((route) => `${route.method} ${route.path}`);
}

function coveredByGate(routePath: string, gatePaths: string[]): boolean {
  return gatePaths.some((gate) =>
    gate.endsWith("/*")
      ? routePath.startsWith(gate.slice(0, -1))
      : routePath === gate,
  );
}

describe("mounted routes", () => {
  it("hold no duplicate method and path pair", () => {
    const mounted = mountedRoutes();
    expect(new Set(mounted).size).toBe(mounted.length);
  });

  it("cover every employee route with a module password gate", () => {
    const modules = Object.values(discovered);
    const gatePaths = modules.flatMap((mod) =>
      (mod.gates ?? []).map((gate) => gate.path),
    );
    const uncovered = modules
      .flatMap((mod) => mod.routes ?? [])
      .filter(
        (route) =>
          route.access === "employee" && !coveredByGate(route.path, gatePaths),
      )
      .map((route) => `${route.method} ${route.path}`);
    expect(uncovered).toEqual([]);
  });
});

const expectedSecurityHeaders: Readonly<Record<string, string>> = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "content-security-policy":
    "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

function securityTestApp() {
  return createApp([
    {
      routes: [
        {
          method: "GET",
          path: "/api/open",
          access: "public",
          handler: () => Response.json({ ok: true }),
        },
        {
          method: "GET",
          path: "/api/denied",
          access: "public",
          handler: () => unauthorizedResponse(),
        },
        {
          method: "GET",
          path: "/api/preview",
          access: "public",
          handler: () =>
            new Response("bytes", {
              headers: {
                "content-type": "image/jpeg",
                "cache-control": "private, max-age=3600",
              },
            }),
        },
        {
          method: "GET",
          path: "/api/boom",
          access: "public",
          handler: () => {
            throw new Error("boom");
          },
        },
      ],
    },
  ]);
}

function expectSecurityHeaders(response: Response) {
  for (const [name, value] of Object.entries(expectedSecurityHeaders)) {
    expect(response.headers.get(name)).toBe(value);
  }
}

describe("csrf origin check", () => {
  const writeHandler = () => Response.json({ ok: true });

  function csrfTestApp() {
    return createApp([
      {
        routes: [
          {
            method: "GET",
            path: "/api/write",
            access: "public",
            handler: writeHandler,
          },
          {
            method: "POST",
            path: "/api/write",
            access: "public",
            handler: writeHandler,
          },
          {
            method: "PUT",
            path: "/api/write",
            access: "public",
            handler: writeHandler,
          },
          {
            method: "PATCH",
            path: "/api/write",
            access: "public",
            handler: writeHandler,
          },
          {
            method: "DELETE",
            path: "/api/write",
            access: "public",
            handler: writeHandler,
          },
        ],
      },
    ]);
  }

  async function unsafeRequest(
    method: string,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return csrfTestApp().request("/api/write", { method, headers });
  }

  it.each(["POST", "PUT", "PATCH", "DELETE"])(
    "rejects cross-origin %s with an evil Origin",
    async (method) => {
      const response = await unsafeRequest(method, {
        origin: "https://evil.example",
      });
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({
        error: "cross_origin_forbidden",
      });
      expectSecurityHeaders(response);
    },
  );

  it("rejects an evil Referer when Origin is absent", async () => {
    const response = await unsafeRequest("POST", {
      referer: "https://evil.example/page",
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "cross_origin_forbidden" });
    expectSecurityHeaders(response);
  });

  it("rejects cross-site Sec-Fetch-Site when Origin and Referer are absent", async () => {
    const response = await unsafeRequest("POST", {
      "sec-fetch-site": "cross-site",
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "cross_origin_forbidden" });
    expectSecurityHeaders(response);
  });

  it("lets a same-origin POST through", async () => {
    const response = await unsafeRequest("POST", {
      origin: "http://localhost",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("lets an Origin-less server-to-server POST through", async () => {
    const response = await unsafeRequest("POST");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it("lets a same-origin Sec-Fetch-Site POST without Origin through", async () => {
    const response = await unsafeRequest("POST", {
      "sec-fetch-site": "same-origin",
    });
    expect(response.status).toBe(200);
  });

  it("lets a safe cross-origin GET through", async () => {
    const response = await csrfTestApp().request("/api/write", {
      headers: { origin: "https://evil.example" },
    });
    expect(response.status).toBe(200);
  });
});

describe("security headers", () => {
  it("ride on a 200 JSON response", async () => {
    const response = await securityTestApp().request("/api/open");
    expect(response.status).toBe(200);
    expectSecurityHeaders(response);
  });

  it("ride on a 401 response", async () => {
    const response = await securityTestApp().request("/api/denied");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expectSecurityHeaders(response);
  });

  it("ride on a 404 response", async () => {
    const response = await securityTestApp().request("/api/missing");
    expect(response.status).toBe(404);
    expectSecurityHeaders(response);
  });

  it("ride on a thrown 500 response", async () => {
    const response = await securityTestApp().request("/api/boom");
    expect(response.status).toBe(500);
    expectSecurityHeaders(response);
  });

  it("keep a route cache-control and content-type", async () => {
    const response = await securityTestApp().request("/api/preview");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, max-age=3600");
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expectSecurityHeaders(response);
  });

  it("recognize the catalog text clone as an input error", () => {
    let caught: unknown = null;
    try {
      optionalText(12345);
    } catch (error) {
      caught = error;
    }
    expect(isInputError(caught)).toBe(true);
  });
});
